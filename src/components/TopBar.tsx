import { Infinity as InfinityIcon, Cloud, CloudOff, Settings as SettingsIcon } from 'lucide-react';
import Pearl from './Pearl';
import ThemeIcon from './ThemeIcon';
import SettingsModal from './SettingsModal';
import { useEffect, useState } from 'react';
import { effectiveMaxHearts, effectiveRegenMs, msToNextHeart, useGame } from '../lib/store';
import { TARGET_LANGS } from '../game/levels';
import { petImage } from './PetCompanion';
import { useI18n, targetCode } from '../i18n';
import { getAuth, onAuthChange } from '../lib/auth';
import { onlineCapable } from '../lib/apiConfig';

function fmt(ms: number) {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function TopBar({ onHearts, onCoins, onProfile, onAccount }: { onHearts: () => void; onCoins: () => void; onProfile: () => void; onAccount: () => void }) {
  const { state } = useGame();
  const { t } = useI18n();
  const [, tick] = useState(0);
  const [authed, setAuthed] = useState(!!getAuth());
  const [settingsOpen, setSettingsOpen] = useState(false);
  useEffect(() => onAuthChange((a) => setAuthed(!!a)), []);
  const totalStars = Object.values(state.stars).reduce((a, b) => a + b, 0);
  const target = TARGET_LANGS.find((l) => l.code === targetCode(state.profile?.targetLang)) ?? TARGET_LANGS[0];
  const infinite = state.noAds; // Premium: vidas infinitas
  // Parte IV: la mascota equipada puede subir el máximo de vidas y acelerar la recarga
  const maxHearts = effectiveMaxHearts(state.pets);
  const regenMs = effectiveRegenMs(state.pets);

  useEffect(() => {
    if (infinite || state.hearts >= maxHearts) return;
    const tmr = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(tmr);
  }, [state.hearts, infinite, maxHearts]);

  const nextIn = msToNextHeart(state.hearts, state.lastHeartTs, maxHearts, regenMs);
  // TAREA-02 (Meitian3): el avatar del jugador ES la mascota equipada — ya no
  // existe un sistema de avatares paralelo (sin mascota: inicial del perfil).
  const petId = state.pets.equipped;

  return (
    <header className="fixed top-0 inset-x-0 z-40 mx-auto max-w-md px-3 pt-3">
      <div className="card-float flex items-center gap-2 px-3 py-2">
        <button onClick={onProfile} aria-label={t('pairs.title')} className="relative shrink-0 cursor-pointer active:scale-90 transition-transform min-w-[44px] min-h-[44px] flex items-center justify-center">
          <div className="w-10 h-10 rounded-full overflow-hidden bg-gradient-to-br from-candy-pink to-candy-orange flex items-center justify-center shadow-inner">
            {petId ? (
              <img src={petImage(petId)} alt={t(`pet.name.${petId}`)} className="w-full h-full object-cover" />
            ) : (
              <span className="text-white font-display font-bold text-lg">
                {state.profile?.email?.[0]?.toUpperCase() ?? 'L'}
              </span>
            )}
          </div>
          <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-white flex items-center justify-center text-[11px] font-display font-bold text-candy-choco shadow border border-sky-100">
            {target.glyph}
          </span>
        </button>

        <button onClick={onHearts} aria-label={infinite ? t('topbar.infinite') : `${state.hearts}`}
          className="flex items-center gap-1 bg-slate-50 rounded-full pl-2 pr-2.5 py-1.5 min-h-[44px] active:scale-95 transition-transform cursor-pointer">
          <ThemeIcon name="heart" className="w-4 h-4" />
          {infinite ? (
            <InfinityIcon className="w-4 h-4 text-candy-choco" strokeWidth={2.8} />
          ) : (
            <>
              <span className="font-display font-bold text-sm text-candy-choco">{state.hearts}</span>
              {state.hearts < maxHearts && (
                <span className="text-[10px] font-bold text-slate-400 tabular-nums">{fmt(nextIn)}</span>
              )}
            </>
          )}
        </button>

        <div className="flex items-center gap-1 bg-slate-50 rounded-full px-2.5 py-1.5">
          <ThemeIcon name="star" className="w-4 h-4" />
          <span className="font-display font-bold text-sm text-candy-choco tabular-nums">{totalStars}</span>
        </div>

        <button onClick={onCoins} aria-label={t('common.coins')}
          className="ml-auto flex items-center gap-1 bg-blue-50 rounded-full px-2.5 py-1.5 min-h-[44px] active:scale-95 transition-transform cursor-pointer">
          <Pearl className="w-4 h-4" />
          <span className="font-display font-bold text-sm text-candy-choco tabular-nums">{state.coins}</span>
        </button>

        <button onClick={onAccount} aria-label={t('account.title')}
          className="flex items-center justify-center w-11 h-11 rounded-full bg-slate-50 active:scale-90 transition-transform cursor-pointer">
          {onlineCapable()
            ? <Cloud className={`w-4 h-4 ${authed ? 'text-candy-mint' : 'text-candy-choco/40'}`} />
            : <CloudOff className="w-4 h-4 text-candy-choco/30" />}
        </button>

        <button onClick={() => setSettingsOpen(true)} aria-label={t('settings.title')}
          className="flex items-center justify-center w-11 h-11 rounded-full bg-slate-50 active:scale-90 transition-transform cursor-pointer">
          <SettingsIcon className="w-4 h-4 text-candy-choco/60" />
        </button>
      </div>
      <SettingsModal open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </header>
  );
}
