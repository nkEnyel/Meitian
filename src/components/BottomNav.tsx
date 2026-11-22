import { useI18n } from '../i18n';
import { useGame } from '../lib/store';
import { RANKING_ENABLED } from '../lib/features';
import ThemeIcon from './ThemeIcon';

export type Tab = 'minigames' | 'shop' | 'map' | 'album' | 'library' | 'ranking';

const TABS: { id: Tab; key: string; icon: string }[] = [
  { id: 'minigames', key: 'nav.minigames', icon: 'nav-minigames' },
  { id: 'shop', key: 'nav.shop', icon: 'nav-shop' },
  { id: 'map', key: 'nav.home', icon: 'nav-map' },
  // AC-03: scoreboard global por idioma (activación controlada por feature flag)
  ...(RANKING_ENABLED ? [{ id: 'ranking' as Tab, key: 'nav.ranking', icon: 'nav-ranking' }] : []),
  { id: 'album', key: 'nav.album', icon: 'nav-album' },
  { id: 'library', key: 'nav.library', icon: 'nav-library' },
];

export default function BottomNav({ tab, onChange }: { tab: Tab; onChange: (t: Tab) => void }) {
  const { t } = useI18n();
  const { state } = useGame();
  // Alerta de repaso: errores acumulados o palabras complicadas pendientes
  const reviewCount = new Set([...Object.keys(state.errors), ...state.tricky]).size;
  return (
    <nav className="fixed bottom-0 inset-x-0 z-40 mx-auto max-w-md px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="card-float bottomnav-bar flex items-center justify-between px-1 py-1.5">
        {TABS.map(({ id, key, icon }) => {
          const active = tab === id;
          const alert = id === 'library' && reviewCount > 0;
          return (
            <button
              key={id}
              onClick={() => onChange(id)}
              aria-label={t(key)}
              className={`nav-tab relative flex flex-col items-center gap-0.5 rounded-2xl px-3 py-1.5 min-w-[56px] min-h-[48px] justify-center cursor-pointer transition-all duration-200 active:scale-90 ${
                active ? 'nav-tab-active bg-gradient-to-b from-candy-pink to-candy-pinkdark text-white shadow-md -translate-y-1' : 'text-slate-900/70'
              }`}
            >
              <ThemeIcon name={icon} className={`w-6 h-6 transition-all duration-200 ${active ? 'scale-110 drop-shadow' : 'opacity-75'}`} />
              <span className={`text-[10px] font-display font-bold leading-none ${active ? 'text-white' : ''}`}>{t(key)}</span>
              {alert && (
                <span className="absolute top-0.5 right-1.5 min-w-4 h-4 rounded-full bg-rose-500 text-white font-display font-extrabold text-[9px] flex items-center justify-center px-1 tabular-nums anim-pulse-soft">
                  {reviewCount}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
