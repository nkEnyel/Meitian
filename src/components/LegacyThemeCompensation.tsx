import { useState } from 'react';
import { Check } from 'lucide-react';
import Modal from './Modal';
import Pearl from './Pearl';
import { useGame } from '../lib/store';
import { useI18n } from '../i18n';
import { sfx } from '../lib/audio';
import { THEMES, isLegacyTheme } from '../themes/themes';
import { LEGACY_THEME_BY_ID } from '../themes/_archived/legacyThemes';

/**
 * TAREA-01 (Meitian3): oferta de compensación a dueños de temas legacy.
 * Nadie pierde algo que compró: el tema sigue funcionando hasta que el
 * jugador elige — cambio gratis por un tema actual de igual o menor precio,
 * o reembolso del 100 % en perlas. Cada operación queda en el log auditable.
 * "Más tarde" cierra el aviso por esta sesión (reaparece en el próximo arranque).
 */
export default function LegacyThemeCompensation() {
  const { state, compensateLegacyTheme } = useGame();
  const { t } = useI18n();
  const [dismissed, setDismissed] = useState(false);
  const [picking, setPicking] = useState<string | null>(null); // legacyId en modo "elegir tema"
  const [done, setDone] = useState('');

  const pending = state.themesOwned.filter(isLegacyTheme);
  const open = pending.length > 0 && !dismissed;

  const legacy = picking ? LEGACY_THEME_BY_ID[picking] : null;
  const swapOptions = legacy ? THEMES.filter((th) => th.id !== 'cielo' && th.price <= legacy.price) : [];

  const doRefund = (legacyId: string) => {
    const price = LEGACY_THEME_BY_ID[legacyId]?.price ?? 0;
    if (compensateLegacyTheme(legacyId, { kind: 'refund' })) {
      sfx.coin();
      setDone(t('legacy.refunded', { n: price }));
      setTimeout(() => setDone(''), 2200);
    }
  };

  const doSwap = (legacyId: string, to: string) => {
    if (compensateLegacyTheme(legacyId, { kind: 'swap', to })) {
      sfx.unlock();
      setPicking(null);
      setDone(t('legacy.swapped', { name: t(`theme.${to}.name`) }));
      setTimeout(() => setDone(''), 2200);
    }
  };

  return (
    <>
      <Modal open={open} onClose={() => { setDismissed(true); setPicking(null); }}>
        <div className="text-center">
          <h3 className="font-display font-extrabold text-xl text-candy-choco">{t('legacy.title')}</h3>
          <p className="text-xs font-semibold text-candy-choco/60 mt-2 leading-relaxed">{t('legacy.desc')}</p>
        </div>

        {!legacy ? (
          <div className="mt-4 flex flex-col gap-3">
            {pending.map((id) => {
              const th = LEGACY_THEME_BY_ID[id];
              if (!th) return null;
              return (
                <div key={id} className="rounded-2xl bg-sky-50/60 p-3 flex items-center gap-3">
                  <img src={th.preview} alt={t(`theme.${id}.name`)} className="w-11 h-16 rounded-xl object-cover tile-3d shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="font-display font-extrabold text-sm text-candy-choco leading-tight">{t(`theme.${id}.name`)}</p>
                    <div className="flex flex-wrap gap-1.5 mt-1.5">
                      <button
                        onClick={() => { setPicking(id); sfx.select(); }}
                        className="text-[11px] font-bold text-candy-mintdark bg-candy-mint/15 rounded-full px-2.5 py-1 min-h-[44px] inline-flex items-center cursor-pointer active:scale-95"
                      >
                        {t('legacy.swap')}
                      </button>
                      <button
                        onClick={() => doRefund(id)}
                        className="flex items-center gap-1 text-[11px] font-bold text-white bg-gradient-to-b from-candy-gold to-candy-orange rounded-full px-2.5 py-1 min-h-[44px] cursor-pointer active:scale-95"
                      >
                        {t('legacy.refund', { n: th.price })} <Pearl className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
            <button
              onClick={() => setDismissed(true)}
              className="mt-1 text-xs font-bold text-candy-choco/50 min-h-[44px] cursor-pointer"
            >
              {t('legacy.later')}
            </button>
          </div>
        ) : (
          <div className="mt-4">
            <p className="font-display font-extrabold text-sm text-candy-choco mb-2">{t('legacy.pick')}</p>
            <div className="grid grid-cols-2 gap-2.5">
              {swapOptions.map((th) => (
                <button
                  key={th.id}
                  onClick={() => doSwap(legacy.id, th.id)}
                  className="rounded-2xl bg-sky-50/60 p-2 flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-transform"
                >
                  <img src={th.preview} alt={t(`theme.${th.id}.name`)} className="w-full h-16 rounded-xl object-cover tile-3d" />
                  <span className="font-display font-bold text-[11px] text-candy-choco leading-tight">{t(`theme.${th.id}.name`)}</span>
                </button>
              ))}
            </div>
            <button
              onClick={() => setPicking(null)}
              className="mt-3 w-full text-xs font-bold text-candy-choco/50 min-h-[44px] cursor-pointer"
            >
              {t('common.back')}
            </button>
          </div>
        )}
      </Modal>

      {done && (
        <div className="fixed bottom-40 inset-x-0 z-[60] flex justify-center pointer-events-none">
          <span className="anim-pop bg-candy-choco text-white font-display font-bold text-sm rounded-full px-5 py-2.5 shadow-xl flex items-center gap-1.5">
            <Check className="w-4 h-4 text-candy-mint" /> {done}
          </span>
        </div>
      )}
    </>
  );
}
