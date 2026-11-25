import { useEffect, useRef, useState } from 'react';
import { Mail, Lock, Zap, Globe, ChevronRight, ChevronLeft, Sparkles } from 'lucide-react';
import { useGame } from '../lib/store';
import { NATIVE_LANGS, TARGET_LANGS } from '../game/levels';
import { sfx } from '../lib/audio';
import { detectLang, translate, type Lang } from '../i18n';
import { trpc } from '../providers/trpc';
import { setAuth } from '../lib/auth';
import { track } from '../lib/analytics';
import { onlineCapable } from '../lib/apiConfig';
import { restoreSessionFromCloud } from '../lib/sync';
import { isChildDirected } from '../lib/age';
import {
  availableProviders,
  renderGoogleButton,
  hasNativeGoogle,
  signInWithGoogleNative,
  signInWithFacebook,
  type SocialProvider,
} from '../lib/socialAuth';
import Elephant from '../components/Elephant';
import IntroStory from './IntroStory';

/** Logo oficial de Google (4 colores). */
function GoogleIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#4285F4" d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.39 3.62v3h3.87c2.26-2.09 3.57-5.16 3.57-8.81z"/>
      <path fill="#34A853" d="M12 24c3.24 0 5.96-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.1A12 12 0 0 0 12 24z"/>
      <path fill="#FBBC05" d="M5.29 14.29A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.29v-3.1H1.29a12 12 0 0 0 0 10.58l4-3.1z"/>
      <path fill="#EA4335" d="M12 4.76c1.76 0 3.34.61 4.59 1.8l3.44-3.44A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.6l4 3.1c.94-2.84 3.59-4.94 6.71-4.94z"/>
    </svg>
  );
}

/** Logo oficial de Facebook (f blanca sobre azul de marca). */
function FacebookIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path fill="#1877F2" d="M24 12a12 12 0 1 0-13.88 11.85v-8.38h-3.05V12h3.05V9.36c0-3.01 1.79-4.67 4.53-4.67 1.31 0 2.69.23 2.69.23v2.96h-1.52c-1.49 0-1.95.92-1.95 1.87V12h3.32l-.53 3.47h-2.79v8.38A12 12 0 0 0 24 12z"/>
      <path fill="#fff" d="M16.67 15.47 17.2 12h-3.32V9.75c0-.95.46-1.87 1.95-1.87h1.52V4.92s-1.38-.23-2.69-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.08v3.47h3.05v8.38a12.1 12.1 0 0 0 3.75 0v-8.38h2.79z"/>
    </svg>
  );
}

export default function Onboarding() {
  const { setProfile } = useGame();
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [error, setError] = useState('');
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [authBusy, setAuthBusy] = useState(false);
  const child = isChildDirected();
  const registerMut = trpc.auth.register.useMutation();
  const loginMut = trpc.auth.login.useMutation();
  const socialMut = trpc.auth.social.useMutation();
  // La UI del onboarding ya se muestra en el idioma del navegador…
  const [nativeLang, setNativeLang] = useState<Lang>(detectLang());
  const [targetLang, setTargetLang] = useState('zh');
  const t = (key: string) => translate(nativeLang, key);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  // Cruce total: el idioma destino nunca puede ser el nativo elegido
  const targetOptions = TARGET_LANGS.filter((l) => l.code !== nativeLang);
  const effectiveTarget = targetOptions.some((l) => l.code === targetLang) ? targetLang : targetOptions[0].code;

  const pickNative = (code: Lang) => {
    setNativeLang(code);
    sfx.select();
    if (code === targetLang) setTargetLang(TARGET_LANGS.find((l) => l.code !== code)!.code);
  };

  const continueAsGuest = () => {
    setError('');
    sfx.coin();
    setStep(1);
  };

  /** Correo y contraseña crean o abren una cuenta real. El invitado no llama al API. */
  const submitAccount = async () => {
    if (child) return;
    if (!validEmail) { setError(t('ob.errEmail')); return; }
    if (pass.length < 6) { setError(t('ob.errPass')); return; }
    if (!onlineCapable()) { setError(t('account.offline')); return; }
    setError('');
    setAuthBusy(true);
    try {
      const payload = authMode === 'login'
        ? await loginMut.mutateAsync({ email, password: pass })
        : await registerMut.mutateAsync({ email, password: pass, name: email.split('@')[0] || 'Meitian' });
      track(authMode === 'login' ? 'auth_login' : 'auth_register', { origin: 'onboarding' });
      setAuth(payload);
      sfx.win();
      const restored = await restoreSessionFromCloud();
      if (!restored) setStep(1);
    } catch (e) {
      const code = (e as { data?: { code?: string } })?.data?.code;
      if (code === 'CONFLICT') setAuthMode('login');
      setError(t(code === 'CONFLICT' ? 'account.error.exists' : code === 'UNAUTHORIZED' ? 'account.error.credentials' : 'account.error.generic'));
      sfx.wrong();
    } finally {
      setAuthBusy(false);
    }
  };

  /**
   * Login social REAL (doc «Agente de Login Social» §5): el token se verifica
   * en el backend (auth.social) y la sesión que se guarda es la de MEITIAN.
   * Los botones solo se muestran si el proveedor está configurado (credenciales
   * de build o puente nativo del APK); nunca se simula un login.
   */
  const [socialBusy, setSocialBusy] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement>(null);
  const providers = onlineCapable() ? availableProviders() : [];

  // Botón oficial de Google (web): brand-compliant por construcción.
  useEffect(() => {
    if (!providers.includes('google') || hasNativeGoogle()) return;
    const el = googleBtnRef.current;
    if (!el) return;
    el.innerHTML = '';
    void renderGoogleButton(el, (idToken) => void socialSignIn('google', idToken), nativeLang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [nativeLang]);

  const socialSignIn = async (provider: SocialProvider, token: string) => {
    if (socialBusy) return; // TC-AUTH-005: doble toque = un solo flujo
    setError('');
    setSocialBusy(true);
    try {
      const payload = await socialMut.mutateAsync({ provider, token });
      track('auth_social', { provider, origin: 'onboarding' });
      setAuth(payload);
      sfx.win();
      // Cuenta existente con progreso en la nube → se restaura y la app sale
      // del onboarding sola. Cuenta nueva → seguimos con el email verificado.
      const restored = await restoreSessionFromCloud();
      if (!restored) {
        setEmail(payload.user.email);
        setStep(1);
      }
    } catch {
      setError(t('account.error.social'));
      sfx.wrong();
    } finally {
      setSocialBusy(false);
    }
  };

  const googleNative = async () => {
    const token = await signInWithGoogleNative();
    if (token) await socialSignIn('google', token);
    else { setError(t('account.error.social')); sfx.wrong(); }
  };

  const facebookSignIn = async () => {
    const token = await signInWithFacebook(nativeLang);
    if (token) await socialSignIn('facebook', token);
    // null = el usuario canceló el diálogo: no es error
  };

  const finish = () => {
    sfx.unlock();
    setProfile({ email: email || 'explorador@meitian.app', nativeLang, targetLang: effectiveTarget, createdAt: Date.now() });
  };

  return (
    <div className="min-h-dvh bg-candy-sky flex flex-col items-center justify-center p-5">
      {/* Paso 1: Login */}
      {step === 0 && (
        <div className="w-full max-w-sm anim-pop">
          <div className="text-center mb-6">
            <div className="inline-block anim-float">
              <Elephant size={104} className="mx-auto drop-shadow-lg" />
            </div>
            <h1 className="font-display font-extrabold text-4xl text-candy-choco mt-4">MEITIAN</h1>
            <p className="font-display font-extrabold text-lg text-candy-pink tracking-widest">每天</p>
            <p className="text-candy-choco/60 font-semibold mt-1">{t('ob.tagline')}</p>
          </div>

          <div className="card-float p-6 space-y-3">
            {child && (
              <p className="text-sm font-semibold text-candy-choco/70 leading-relaxed">{t('age.childNote')}</p>
            )}
            {/* Login social REAL: solo si el proveedor está configurado y hay cuenta permitida */}
            {!child && providers.includes('google') && (
              hasNativeGoogle() ? (
                <button type="button" onClick={googleNative} disabled={socialBusy}
                  className="tile-3d w-full rounded-2xl bg-white py-3 min-h-[44px] flex items-center justify-center gap-3 font-display font-bold text-[15px] text-candy-choco cursor-pointer active:scale-95 transition-transform border border-slate-200 disabled:opacity-50">
                  <GoogleIcon /> {t('ob.google')}
                </button>
              ) : (
                <div ref={googleBtnRef} className="flex justify-center min-h-[44px]" />
              )
            )}
            {!child && providers.includes('facebook') && (
              <button type="button" onClick={facebookSignIn} disabled={socialBusy}
                className="tile-3d w-full rounded-2xl bg-[#1877F2] py-3 min-h-[44px] flex items-center justify-center gap-3 font-display font-bold text-[15px] text-white cursor-pointer active:scale-95 transition-transform disabled:opacity-50">
                <FacebookIcon /> {t('ob.facebook')}
              </button>
            )}

            {!child && providers.length > 0 && (
              <div className="flex items-center gap-3 py-1" aria-hidden="true">
                <span className="flex-1 border-t-2 border-dashed border-slate-200" />
                <span className="text-xs font-bold text-candy-choco/40">{t('ob.orEmail')}</span>
                <span className="flex-1 border-t-2 border-dashed border-slate-200" />
              </div>
            )}

            {!child && (
            <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void submitAccount(); }}>
              <label className="block">
                <span className="text-sm font-bold text-candy-choco/70">{t('ob.email')}</span>
                <div className="mt-1.5 flex items-center gap-2 rounded-2xl border-2 border-sky-100 bg-sky-50/40 px-4 focus-within:border-candy-pink transition-colors">
                  <Mail className="w-4 h-4 text-candy-pink shrink-0" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={t('ob.emailPh')}
                    autoComplete="email"
                    className="w-full bg-transparent py-3 text-[15px] font-semibold outline-none placeholder:text-candy-choco/30"
                  />
                </div>
              </label>
              <label className="block">
                <span className="text-sm font-bold text-candy-choco/70">{t('ob.password')}</span>
                <div className="mt-1.5 flex items-center gap-2 rounded-2xl border-2 border-sky-100 bg-sky-50/40 px-4 focus-within:border-candy-pink transition-colors">
                  <Lock className="w-4 h-4 text-candy-pink shrink-0" />
                  <input
                    type="password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                    placeholder="••••••••"
                    autoComplete={authMode === 'login' ? 'current-password' : 'new-password'}
                    className="w-full bg-transparent py-3 text-[15px] font-semibold outline-none placeholder:text-candy-choco/30"
                  />
                </div>
              </label>

              {error && <p className="text-sm font-bold text-candy-pink anim-shake">{error}</p>}

              <button type="submit" disabled={authBusy}
                className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg disabled:opacity-60">
                {authMode === 'login' ? t('account.login') : t('account.register')}
              </button>
              <button type="button" onClick={() => { setAuthMode(authMode === 'login' ? 'register' : 'login'); setError(''); }}
                className="w-full py-1 font-display font-bold text-sm text-candy-blueberry/80 underline decoration-candy-blueberry/30">
                {authMode === 'login' ? t('account.register') : t('ob.haveAccount')}
              </button>
            </form>
            )}
            {child && error && <p className="text-sm font-bold text-candy-pink anim-shake">{error}</p>}
            <button type="button" onClick={continueAsGuest}
              className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3 text-base flex items-center justify-center gap-2">
              <Zap className="w-4 h-4" /> {t('ob.guest')}
            </button>
            <p className="text-center text-[11px] font-semibold text-candy-choco/45 leading-snug">{t('ob.guestHint')}</p>
          </div>
        </div>
      )}

      {/* Paso 2: idioma nativo — la UI cambia EN VIVO al elegir */}
      {step === 1 && (
        <div className="w-full max-w-sm anim-pop" key={nativeLang}>
          <div className="card-float p-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-candy-blueberry to-blue-400 flex items-center justify-center mb-4">
              <Globe className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-display font-extrabold text-2xl text-candy-choco text-balance">{t('ob.nativeQ')}</h2>
            <p className="text-sm text-candy-choco/55 font-semibold mt-1 mb-5">{t('ob.nativeD')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {NATIVE_LANGS.map((l) => (
                <button key={l.code} onClick={() => pickNative(l.code as Lang)}
                  className={`tile-3d rounded-2xl py-3 px-2 font-display font-bold text-[14px] cursor-pointer transition-all active:translate-y-0.5 flex items-center justify-center gap-2 ${
                    nativeLang === l.code ? 'bg-gradient-to-b from-candy-blueberry to-blue-500 text-white' : 'bg-sky-50 text-candy-choco/70'
                  }`}>
                  <span className="text-xl leading-none">{l.flag}</span> {l.name}
                </button>
              ))}
            </div>
            <button onClick={() => { sfx.coin(); setStep(2); }}
              className="btn-candy mt-6 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-1.5">
              {t('common.continue')} <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>
      )}

      {/* Paso 3: idioma a aprender */}
      {step === 2 && (
        <div className="w-full max-w-sm anim-pop">
          <div className="card-float p-6">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-candy-gold to-candy-orange flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6 text-white" />
            </div>
            <h2 className="font-display font-extrabold text-2xl text-candy-choco text-balance">{t('ob.targetQ')}</h2>
            <p className="text-sm text-candy-choco/55 font-semibold mt-1 mb-5">{t('ob.targetD')}</p>
            <div className="space-y-2.5">
              {targetOptions.map((l) => (
                <button key={l.code} onClick={() => { setTargetLang(l.code); sfx.select(); }}
                  className={`tile-3d w-full rounded-2xl py-3 px-4 flex items-center gap-3 cursor-pointer transition-all active:translate-y-0.5 ${
                    effectiveTarget === l.code ? 'bg-gradient-to-r from-candy-pink to-candy-orange text-white' : 'bg-sky-50 text-candy-choco/75'
                  }`}>
                  <span className={`w-9 h-9 rounded-xl flex items-center justify-center text-xl ${effectiveTarget === l.code ? 'bg-white/25' : 'bg-white'}`}>
                    {l.flag}
                  </span>
                  <span className="font-display font-bold text-[15px]">{l.name}</span>
                  {l.code === 'zh' && (
                    <span className={`ml-auto text-[10px] font-bold rounded-full px-2 py-0.5 ${effectiveTarget === l.code ? 'bg-white/25' : 'bg-candy-gold/30 text-slate-700'}`}>
                      {t('ob.recommended')}
                    </span>
                  )}
                </button>
              ))}
            </div>
            <div className="flex gap-2.5 mt-6">
              <button onClick={() => setStep(1)} aria-label={t('common.back')}
                className="btn-candy rounded-2xl bg-gradient-to-b from-slate-300 to-slate-400 px-4 py-3.5">
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button onClick={() => { sfx.coin(); setStep(3); }}
                className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5 text-lg">
                {t('ob.play')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paso 4: historieta de Meitian (una sola vez, saltable) */}
      {step === 3 && <IntroStory lang={nativeLang} onDone={finish} />}
    </div>
  );
}
