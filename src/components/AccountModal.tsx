import { useEffect, useRef, useState } from 'react';
import { Cloud, CloudOff, LogOut, Mail, RefreshCw, Trash2, User as UserIcon } from 'lucide-react';
import Modal from './Modal';
import { trpc } from '../providers/trpc';
import { getAuth, setAuth, clearAuth, onAuthChange, type StoredAuth } from '../lib/auth';
import { track } from '../lib/analytics';
import { onlineCapable } from '../lib/apiConfig';
import { syncNow, restoreSessionFromCloud } from '../lib/sync';
import { useGame } from '../lib/store';
import { sfx } from '../lib/audio';
import { useI18n } from '../i18n';
import { isChildDirected } from '../lib/age';
import { DELETE_ACCOUNT_URL, PRIVACY_URL, openPublicUrl } from '../lib/legal';
import {
  availableProviders,
  renderGoogleButton,
  hasNativeGoogle,
  signInWithGoogleNative,
  signInWithFacebook,
  type SocialProvider,
} from '../lib/socialAuth';

/**
 * Cuenta MEITIAN: registro/inicio de sesión por correo y sincronización
 * del progreso en la nube. El juego funciona sin cuenta (invitado).
 */
export default function AccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useGame();
  const { t, lang } = useI18n();
  const [auth, setAuthState] = useState<StoredAuth | null>(getAuth());
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [syncState, setSyncState] = useState<'idle' | 'syncing' | 'ok' | 'error'>('idle');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => onAuthChange(setAuthState), []);

  // Al cerrar el modal, cualquier confirmación pendiente de borrado se resetea.
  useEffect(() => { if (!open) setConfirmDelete(false); }, [open]);

  const capable = onlineCapable();
  const child = isChildDirected();
  const activePair = state.profile ? `${state.profile.nativeLang}-${state.profile.targetLang}` : undefined;

  const loginMut = trpc.auth.login.useMutation();
  const registerMut = trpc.auth.register.useMutation();
  const logoutMut = trpc.auth.logout.useMutation();
  const deleteMut = trpc.auth.deleteAccount.useMutation();
  const socialMut = trpc.auth.social.useMutation();
  const busy = loginMut.isPending || registerMut.isPending || socialMut.isPending;

  // AC-03: privacidad del ranking global (año de nacimiento + ocultarse).
  const privacyQ = trpc.leaderboard.getPrivacy.useQuery(undefined, {
    enabled: !!auth && capable && open,
  });
  const setPrivacyMut = trpc.leaderboard.setPrivacy.useMutation({
    onSuccess: () => void privacyQ.refetch(),
  });
  const savePrivacy = (input: { birthYear?: number; hideFromRanking?: boolean }) => {
    setPrivacyMut.mutate(input, { onError: () => setError(t('account.error.generic')) });
  };
  const currentYear = new Date().getFullYear();

  // Login social: el botón oficial de Google se renderiza en este contenedor.
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const providers = capable && !auth ? availableProviders() : [];

  useEffect(() => {
    if (!open || !providers.includes('google') || hasNativeGoogle()) return;
    const el = googleBtnRef.current;
    if (!el) return;
    el.innerHTML = '';
    void renderGoogleButton(el, (idToken) => void socialSignIn('google', idToken), lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, auth, capable, lang]);

  const socialSignIn = async (provider: SocialProvider, token: string) => {
    setError('');
    try {
      const payload = await socialMut.mutateAsync({ provider, token });
      track('auth_social', { provider });
      setAuth(payload);
      sfx.win();
      void afterLogin();
    } catch {
      setError(t('account.error.social'));
      sfx.wrong();
    }
  };

  const googleNative = async () => {
    const token = await signInWithGoogleNative();
    if (token) await socialSignIn('google', token);
    else { setError(t('account.error.social')); sfx.wrong(); }
  };

  const facebookSignIn = async () => {
    const token = await signInWithFacebook(lang);
    if (token) await socialSignIn('facebook', token);
    // null = usuario canceló el diálogo: sin error
  };

  const doSync = async () => {
    setSyncState('syncing');
    const res = await syncNow(activePair);
    setSyncState(res === 'ok' ? 'ok' : 'error');
  };

  // Tras login: en un dispositivo sin perfil local, primero intenta bajar
  // la partida de la nube (evita caer en la selección de idioma teniendo
  // progreso guardado); luego sincroniza normal.
  const afterLogin = async () => {
    await restoreSessionFromCloud();
    await doSync();
  };

  const submit = async () => {
    setError('');
    try {
      const payload = mode === 'login'
        ? await loginMut.mutateAsync({ email, password })
        : await registerMut.mutateAsync({ email, password, name: name.trim() || email.split('@')[0] });
      track(mode === 'login' ? 'auth_login' : 'auth_register');
      setAuth(payload);
      sfx.win();
      void afterLogin();
    } catch (e) {
      const code = (e as { data?: { code?: string } })?.data?.code;
      setError(t(code === 'CONFLICT' ? 'account.error.exists' : code === 'UNAUTHORIZED' ? 'account.error.credentials' : 'account.error.generic'));
      sfx.wrong();
    }
  };

  const logout = async () => {
    try { await logoutMut.mutateAsync(); } catch { /* la sesión local se cierra igual */ }
    clearAuth();
    sfx.select();
  };

  // Borrado de cuenta (requisito Google Play): irreversible, pide confirmación
  // explícita en dos pasos. La partida local del dispositivo se conserva.
  const deleteAccount = async () => {
    try {
      await deleteMut.mutateAsync();
      track('auth_delete_account');
      clearAuth();
      sfx.select();
      onClose();
    } catch {
      setError(t('account.error.generic'));
      sfx.wrong();
    } finally {
      setConfirmDelete(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <div className={`mx-auto w-14 h-14 rounded-full flex items-center justify-center ${auth ? 'bg-gradient-to-br from-candy-mint to-emerald-500' : 'bg-gradient-to-br from-candy-blueberry to-blue-600'}`}>
          {auth ? <Cloud className="w-7 h-7 text-white" /> : <Mail className="w-7 h-7 text-white" />}
        </div>
        <h3 className="font-display font-extrabold text-2xl text-candy-choco mt-3">{t('account.title')}</h3>

        {!capable && (
          <p className="mt-2 text-sm font-semibold text-candy-choco/55 flex items-center justify-center gap-1.5">
            <CloudOff className="w-4 h-4" /> {t('account.offline')}
          </p>
        )}

        {capable && !auth && child && (
          <p className="mt-3 text-sm font-semibold text-candy-choco/70 leading-relaxed">{t('account.childBlocked')}</p>
        )}

        {capable && !auth && !child && (
          <>
            <p className="mt-1 text-sm font-semibold text-candy-choco/55">{t('account.desc')}</p>
            <div className="mt-4 space-y-2.5 text-start">
              {mode === 'register' && (
                <label className="block">
                  <span className="text-xs font-display font-bold text-candy-choco/60">{t('account.name')}</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80}
                    className="mt-1 w-full rounded-xl border-2 border-sky-100 bg-white px-3 py-2.5 font-semibold text-candy-choco outline-none focus:border-candy-blueberry"
                    placeholder="Elefantito" autoComplete="nickname" />
                </label>
              )}
              <label className="block">
                <span className="text-xs font-display font-bold text-candy-choco/60">{t('account.email')}</span>
                <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" required
                  className="mt-1 w-full rounded-xl border-2 border-sky-100 bg-white px-3 py-2.5 font-semibold text-candy-choco outline-none focus:border-candy-blueberry"
                  placeholder="tu@correo.com" autoComplete="email" />
              </label>
              <label className="block">
                <span className="text-xs font-display font-bold text-candy-choco/60">{t('account.password')}</span>
                <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" required minLength={6}
                  className="mt-1 w-full rounded-xl border-2 border-sky-100 bg-white px-3 py-2.5 font-semibold text-candy-choco outline-none focus:border-candy-blueberry"
                  placeholder="••••••••" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              </label>
            </div>
            {error && <p role="alert" className="mt-2 text-sm font-bold text-candy-pink">{error}</p>}
            <button onClick={submit} disabled={busy || !email || password.length < 6}
              className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 text-lg disabled:opacity-50">
              {t(mode === 'login' ? 'account.login' : 'account.register')}
            </button>

            {providers.length > 0 && (
              <>
                <div className="mt-4 flex items-center gap-3" aria-hidden="true">
                  <span className="h-px flex-1 bg-candy-choco/15" />
                  <span className="text-xs font-bold text-candy-choco/45">{t('account.social.or')}</span>
                  <span className="h-px flex-1 bg-candy-choco/15" />
                </div>
                <div className="mt-3 space-y-2.5">
                  {providers.includes('google') && (
                    hasNativeGoogle() ? (
                      <button onClick={() => void googleNative()} disabled={busy}
                        className="w-full rounded-2xl border-2 border-sky-100 bg-white py-3 font-display font-bold text-sm text-candy-choco cursor-pointer active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-50">
                        <span className="font-extrabold text-[15px] text-[#4285F4]">G</span> {t('account.social.google')}
                      </button>
                    ) : (
                      <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />
                    )
                  )}
                  {providers.includes('facebook') && (
                    <button onClick={() => void facebookSignIn()} disabled={busy}
                      className="w-full rounded-2xl bg-[#1877F2] py-3 font-display font-bold text-sm text-white cursor-pointer active:scale-95 transition-transform flex items-center justify-center gap-2 disabled:opacity-50">
                      <svg viewBox="0 0 24 24" className="w-4 h-4 fill-current" aria-hidden="true"><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5.02 3.66 9.18 8.44 9.94v-7.03H7.9v-2.9h2.54V9.85c0-2.52 1.5-3.9 3.77-3.9 1.09 0 2.24.2 2.24.2v2.46h-1.26c-1.24 0-1.63.78-1.63 1.57v1.88h2.78l-.45 2.9h-2.33V22c4.78-.76 8.44-4.92 8.44-9.94Z"/></svg>
                      {t('account.social.facebook')}
                    </button>
                  )}
                </div>
              </>
            )}
            <button onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); sfx.select(); }}
              className="mt-2.5 w-full py-2 font-display font-bold text-sm text-candy-blueberry cursor-pointer active:scale-95 transition-transform">
              {t(mode === 'login' ? 'account.noAccount' : 'account.haveAccount')}
            </button>
          </>
        )}

        {capable && auth && (
          <>
            <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3 text-start flex items-center gap-3">
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-candy-blueberry to-blue-600 flex items-center justify-center">
                <UserIcon className="w-5 h-5 text-white" />
              </span>
              <div className="min-w-0">
                <p className="font-display font-extrabold text-candy-choco truncate">{auth.user.name}</p>
                <p className="text-xs font-semibold text-candy-choco/55 truncate">{auth.user.email}</p>
              </div>
            </div>
            <button onClick={doSync} disabled={syncState === 'syncing'}
              className="btn-candy mt-3 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 py-3 flex items-center justify-center gap-2 disabled:opacity-60">
              <RefreshCw className={`w-5 h-5 ${syncState === 'syncing' ? 'animate-spin' : ''}`} />
              {syncState === 'ok' ? t('account.synced') : syncState === 'error' ? t('account.syncError') : t('account.syncNow')}
            </button>
            {/* AC-03: privacidad del ranking global */}
            {capable && privacyQ.data && (
              <section className="mt-3 rounded-2xl bg-slate-50 p-3.5 text-left" aria-label={t('account.rankSection')}>
                <p className="font-display font-extrabold text-sm text-candy-choco">{t('account.rankSection')}</p>
                <label className="mt-2.5 block">
                  <span className="text-xs font-bold text-candy-choco/60">{t('account.birthYear')}</span>
                  <select
                    value={privacyQ.data.birthYear ?? ''}
                    disabled={setPrivacyMut.isPending}
                    onChange={(e) => {
                      const y = Number(e.target.value);
                      if (y) savePrivacy({ birthYear: y });
                    }}
                    className="mt-1 w-full rounded-xl border-2 border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-candy-choco outline-none focus:border-candy-pink"
                  >
                    <option value="" disabled>{t('account.birthYearPh')}</option>
                    {Array.from({ length: currentYear - 1900 + 1 }, (_, i) => currentYear - i).map((y) => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </label>
                <p className="mt-1 text-[11px] font-semibold text-candy-choco/45">{t('account.birthYearWhy')}</p>
                {privacyQ.data.isMinor ? (
                  <p className="mt-2 text-xs font-bold text-candy-choco/60">{t('ranking.minorHidden')}</p>
                ) : (
                  <label className="mt-2.5 flex items-center justify-between gap-3">
                    <span className="text-xs font-bold text-candy-choco/70">{t('account.hideRanking')}</span>
                    <input
                      type="checkbox"
                      checked={privacyQ.data.hideFromRanking}
                      disabled={setPrivacyMut.isPending}
                      onChange={(e) => savePrivacy({ hideFromRanking: e.target.checked })}
                      className="h-5 w-5 accent-candy-pink"
                    />
                  </label>
                )}
              </section>
            )}
            <button onClick={logout}
              className="mt-2.5 w-full rounded-2xl py-3 font-display font-bold text-sm text-candy-pink bg-rose-50 cursor-pointer active:scale-95 transition-transform flex items-center justify-center gap-2">
              <LogOut className="w-4 h-4" /> {t('account.logout')}
            </button>
            {error && auth && <p role="alert" className="mt-2 text-sm font-bold text-candy-pink">{error}</p>}
            {!confirmDelete ? (
              <button onClick={() => { setConfirmDelete(true); setError(''); sfx.select(); }}
                className="mt-4 w-full py-2 font-display font-bold text-xs text-candy-choco/40 cursor-pointer active:scale-95 transition-transform flex items-center justify-center gap-1.5">
                <Trash2 className="w-3.5 h-3.5" /> {t('account.delete')}
              </button>
            ) : (
              <div className="mt-4 rounded-2xl border-2 border-rose-200 bg-rose-50 p-3.5">
                <p className="text-xs font-semibold text-candy-choco/70 leading-snug">{t('account.deleteWarn')}</p>
                <button onClick={() => void deleteAccount()} disabled={deleteMut.isPending}
                  className="mt-2.5 w-full rounded-xl bg-gradient-to-b from-rose-500 to-rose-600 py-2.5 font-display font-bold text-sm text-white cursor-pointer active:scale-95 transition-transform disabled:opacity-60">
                  {t('account.deleteConfirm')}
                </button>
                <button onClick={() => { setConfirmDelete(false); sfx.select(); }}
                  className="mt-1.5 w-full py-2 font-display font-bold text-sm text-candy-choco/60 cursor-pointer active:scale-95 transition-transform">
                  {t('account.deleteKeep')}
                </button>
              </div>
            )}
          </>
        )}

        <div className="mt-4 flex flex-col items-center gap-2">
          <a href={PRIVACY_URL} target="_blank" rel="noopener noreferrer"
            onClick={(e) => { e.preventDefault(); openPublicUrl(PRIVACY_URL); }}
            className="font-display font-bold text-xs text-candy-blueberry/70 underline decoration-candy-blueberry/30 underline-offset-2">
            {t('account.privacy')}
          </a>
          <a href={DELETE_ACCOUNT_URL} target="_blank" rel="noopener noreferrer"
            onClick={(e) => { e.preventDefault(); openPublicUrl(DELETE_ACCOUNT_URL); }}
            className="font-display font-bold text-xs text-candy-blueberry/70 underline decoration-candy-blueberry/30 underline-offset-2">
            {t('account.deleteLink')}
          </a>
        </div>
      </div>
    </Modal>
  );
}
