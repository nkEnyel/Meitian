import { useState } from 'react';
import { CalendarCheck, Check, Lightbulb, Hammer, Fan, Dna, Flame } from 'lucide-react';
import Pearl from './Pearl';
import Modal from './Modal';
import Elephant from './Elephant';
import { useGame, DAILY_REWARDS, todayStr, type DailyReward } from '../lib/store';
import { sfx } from '../lib/audio';
import { useI18n } from '../i18n';

const REWARD_ICON = { hint: Lightbulb, hammer: Hammer, fan: Fan, spin: Dna } as const;

function rewardLabel(t: (k: string, v?: Record<string, string | number>) => string, r: DailyReward): string {
  return t(`cal.r.${r.type}`, { n: r.n });
}

/** Calendario de Recompensas Diarias: racha de 7 días con premios del Elefante Sabio. */
export default function DailyCalendar({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, claimDaily } = useGame();
  const { t } = useI18n();
  const [justClaimed, setJustClaimed] = useState<DailyReward | null>(null);

  const claimedToday = state.calendar.lastClaim === todayStr();
  // Día que toca reclamar ahora (o el que se acaba de reclamar)
  const activeDay = claimedToday
    ? ((state.calendar.streak - 1) % 7) + 1
    : (state.calendar.lastClaim ? (state.calendar.streak % 7) + 1 : 1);

  const claim = () => {
    const r = claimDaily();
    if (r) { sfx.win(); setJustClaimed(r); }
  };

  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <Elephant size={72} className="mx-auto anim-float" />
        <h3 className="font-display font-extrabold text-2xl text-candy-choco mt-2">{t('cal.title')}</h3>
        <p className="text-sm font-semibold text-candy-choco/55 mt-0.5">{t('cal.subtitle')}</p>

        <div className="inline-flex items-center gap-1.5 mt-3 rounded-full bg-blue-50 px-3.5 py-1.5">
          <Flame className="w-4 h-4 text-candy-pink" />
          <span className="font-display font-bold text-sm text-candy-choco">
            {t('cal.streak', { n: state.calendar.streak })}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-2 mt-4">
          {DAILY_REWARDS.map((r, i) => {
            const day = i + 1;
            const Icon = r.type === 'coins' ? null : REWARD_ICON[r.type];
            const isPast = day < activeDay || (day === activeDay && claimedToday);
            const isToday = day === activeDay && !claimedToday;
            return (
              <div
                key={day}
                className={`rounded-2xl p-2.5 flex flex-col items-center gap-1 border-2 transition-all ${
                  isToday
                    ? 'border-candy-pink bg-blue-50 anim-pulse-soft'
                    : isPast
                      ? 'border-transparent bg-slate-100 opacity-70'
                      : 'border-slate-100 bg-white'
                }`}
              >
                <span className="text-[10px] font-display font-bold text-candy-choco/45">{t('cal.day', { n: day })}</span>
                {isPast ? (
                  <Check className="w-5 h-5 text-candy-mint" />
                ) : Icon ? (
                  <Icon className={`w-5 h-5 ${isToday ? 'text-candy-pink' : 'text-candy-choco/50'}`} />
                ) : (
                  <Pearl className="w-5 h-5" />
                )}
                <span className="text-[9px] font-bold text-candy-choco/55 leading-tight">
                  {rewardLabel(t, r)}
                </span>
              </div>
            );
          })}
        </div>

        {claimedToday ? (
          <div className="mt-4">
            {justClaimed && (
              <p className="anim-pop font-display font-extrabold text-lg text-candy-mint mb-1">
                {rewardLabel(t, justClaimed)}
              </p>
            )}
            <p className="text-sm font-bold text-candy-choco/50 flex items-center justify-center gap-2">
              <CalendarCheck className="w-4 h-4" /> {t('cal.tomorrow')}
            </p>
          </div>
        ) : (
          <button
            onClick={claim}
            className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg"
          >
            {t('cal.claim')} · {rewardLabel(t, DAILY_REWARDS[activeDay - 1])}
          </button>
        )}
      </div>
    </Modal>
  );
}
