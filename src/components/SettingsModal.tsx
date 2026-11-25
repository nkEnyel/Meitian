import { useEffect, useState } from 'react';
import { LogOut, Music, Shield, Trash2, Volume2, Vibrate } from 'lucide-react';
import Modal from './Modal';
import { useI18n } from '../i18n';
import { getSettings, onSettingsChange, setSetting, type Settings } from '../lib/settings';
import { sfx, syncMusicWithSettings } from '../lib/audio';
import { clearAuth, getAuth } from '../lib/auth';
import { onlineCapable } from '../lib/apiConfig';
import { trpc } from '../providers/trpc';
import { track } from '../lib/analytics';
import { openPrivacyOptions, useAdsConsent } from '../lib/ads';

function Toggle({ on, onToggle, label }: { on: boolean; onToggle: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onToggle}
      className={`relative w-14 h-8 rounded-full transition-colors cursor-pointer shrink-0 min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-candy-pink ${
        on ? 'bg-candy-mint/70' : 'bg-slate-200'
      }`}
    >
      <span
        className={`absolute w-6 h-6 rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-7' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export default function SettingsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const consent = useAdsConsent();
  const [settings, setSettings] = useState<Settings>(getSettings());
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState('');
  const logoutMut = trpc.auth.logout.useMutation();
  const deleteMut = trpc.auth.deleteAccount.useMutation();
  const auth = getAuth();
  const capable = onlineCapable();
  useEffect(() => onSettingsChange(setSettings), []);

  const update = <K extends keyof Settings>(key: K, value: Settings[K]) => {
    setSetting(key, value);
    if (key === 'music') syncMusicWithSettings();
  };

  const logout = async () => {
    try { await logoutMut.mutateAsync(); } catch { /* la sesión local se cierra igual */ }
    clearAuth();
    sfx.select();
    onClose();
  };

  // Borrado de cuenta (requisito Google Play): irreversible, confirmación en
  // dos pasos. La partida local del dispositivo se conserva.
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

  const rows = [
    { key: 'music' as const, icon: <Music className="w-5 h-5 text-candy-choco/70" />, label: t('settings.music') },
    { key: 'sfx' as const, icon: <Volume2 className="w-5 h-5 text-candy-choco/70" />, label: t('settings.sfx') },
    { key: 'vibration' as const, icon: <Vibrate className="w-5 h-5 text-candy-choco/70" />, label: t('settings.vibration') },
  ];

  return (
    <Modal open={open} onClose={onClose}>
      <h2 className="font-display font-bold text-lg text-candy-choco mb-4">{t('settings.title')}</h2>
      <ul className="flex flex-col gap-1">
        {rows.map((row) => (
          <li key={row.key} className="flex items-center gap-3 py-2 min-h-[44px]">
            {row.icon}
            <span className="flex-1 font-body font-semibold text-candy-choco">{row.label}</span>
            <Toggle
              on={settings[row.key]}
              onToggle={() => update(row.key, !settings[row.key])}
              label={row.label}
            />
          </li>
        ))}
      </ul>

      {consent.privacyOptionsRequired && (
        <button
          type="button"
          onClick={() => { sfx.select(); void openPrivacyOptions(); }}
          className="mt-3 w-full min-h-[44px] rounded-2xl border-2 border-sky-100 bg-sky-50 py-3 font-display font-bold text-sm text-candy-choco flex items-center justify-center gap-2"
        >
          <Shield className="w-4 h-4" /> {t('settings.adPrivacy')}
        </button>
      )}

      {capable && auth && (
        <div className="mt-5 border-t border-candy-choco/10 pt-4">
          <h3 className="font-display font-bold text-sm text-candy-choco/60 mb-2">{t('account.title')}</h3>
          <button onClick={logout} disabled={logoutMut.isPending}
            className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3 flex items-center justify-center gap-2 disabled:opacity-50">
            <LogOut className="w-4 h-4" /> {t('account.logout')}
          </button>

          {!confirmDelete ? (
            <button onClick={() => { setConfirmDelete(true); setError(''); }}
              className="mt-2 w-full py-2.5 font-display font-bold text-red-400 flex items-center justify-center gap-2 cursor-pointer">
              <Trash2 className="w-4 h-4" /> {t('account.delete')}
            </button>
          ) : (
            <div className="mt-3 rounded-2xl bg-red-50 p-3" role="alert">
              <p className="text-xs font-semibold text-red-500">{t('account.deleteWarn')}</p>
              <div className="mt-2.5 flex gap-2">
                <button onClick={() => setConfirmDelete(false)}
                  className="flex-1 rounded-xl bg-white py-2.5 font-display font-bold text-candy-choco text-sm">
                  {t('account.deleteKeep')}
                </button>
                <button onClick={() => void deleteAccount()} disabled={deleteMut.isPending}
                  className="flex-1 rounded-xl bg-gradient-to-b from-red-400 to-red-600 py-2.5 font-display font-bold text-white text-sm disabled:opacity-50">
                  {t('account.deleteConfirm')}
                </button>
              </div>
            </div>
          )}
          {error && <p className="mt-2 text-center text-xs font-bold text-red-400" role="alert">{error}</p>}
        </div>
      )}
    </Modal>
  );
}
