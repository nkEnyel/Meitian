import { useState } from 'react';
import { Wrench, Crown, Dna, Heart, Fan, Unlock, CalendarX, Trash2, Check, Brain } from 'lucide-react';
import Pearl from './Pearl';
import Modal from './Modal';
import { useGame } from '../lib/store';
import { sfx } from '../lib/audio';
import { useI18n } from '../i18n';
import { isAdaptiveEnabled, setAdaptiveOverride } from '../game/adaptive';

/** Panel oculto de depuración: se abre tocando 7 veces al elefante del lobby. */
export default function TesterModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, toggleTester, togglePremium, addCoins, addSpins, addHearts, fillBoosters, unlockAll, resetCalendar, resetAll } = useGame();
  const { t } = useI18n();
  const [doneKey, setDoneKey] = useState<string | null>(null);
  const [confirmWipe, setConfirmWipe] = useState(false);
  // §11.2: flag A/B local para activar/desactivar la dificultad adaptativa
  const [adaptiveOn, setAdaptiveOn] = useState(isAdaptiveEnabled());

  const run = (key: string, fn: () => void) => {
    fn();
    sfx.win();
    setDoneKey(key);
    window.setTimeout(() => setDoneKey((k) => (k === key ? null : k)), 1200);
  };

  const wipe = () => {
    if (!confirmWipe) {
      sfx.select();
      setConfirmWipe(true);
      window.setTimeout(() => setConfirmWipe(false), 3000);
      return;
    }
    resetAll();
    onClose();
  };

  const tools: { key: string; icon: React.ComponentType<{ className?: string }>; label: string; act: () => void; danger?: boolean }[] = [
    {
      key: 'tester',
      icon: Wrench,
      label: `${t('tester.mode')}: ${state.tester ? t('tester.on') : t('tester.off')}`,
      act: () => run('tester', toggleTester),
    },
    {
      key: 'premium',
      icon: Crown,
      label: `${t('tester.premium')}: ${state.noAds ? t('tester.on') : t('tester.off')}`,
      act: () => run('premium', togglePremium),
    },
    {
      key: 'adaptive',
      icon: Brain,
      label: `${t('tester.adaptive')}: ${adaptiveOn ? t('tester.on') : t('tester.off')}`,
      act: () => run('adaptive', () => {
        setAdaptiveOverride(adaptiveOn); // si estaba ON → escribe '0' (OFF) y viceversa
        setAdaptiveOn(!adaptiveOn);
      }),
    },
    { key: 'pearls', icon: Pearl, label: t('tester.pearls'), act: () => run('pearls', () => addCoins(9999)) },
    { key: 'spins', icon: Dna, label: t('tester.spins'), act: () => run('spins', () => addSpins(99)) },
    { key: 'hearts', icon: Heart, label: t('tester.hearts'), act: () => run('hearts', () => addHearts(5)) },
    { key: 'boosters', icon: Fan, label: t('tester.boosters'), act: () => run('boosters', fillBoosters) },
    { key: 'unlock', icon: Unlock, label: t('tester.unlock'), act: () => run('unlock', unlockAll) },
    { key: 'calendar', icon: CalendarX, label: t('tester.calendar'), act: () => run('calendar', resetCalendar) },
    {
      key: 'wipe',
      icon: Trash2,
      label: confirmWipe ? t('tester.wipeConfirm') : t('tester.wipe'),
      act: wipe,
      danger: true,
    },
  ];

  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-candy-grape to-candy-choco flex items-center justify-center tile-3d">
          <Wrench className="w-7 h-7 text-white" />
        </div>
        <h3 className="font-display font-extrabold text-2xl text-candy-choco mt-2">{t('tester.title')}</h3>
        <p className="text-xs font-semibold text-candy-choco/50 mt-0.5">{t('tester.subtitle')}</p>

        <div className="grid grid-cols-2 gap-2 mt-4">
          {tools.map(({ key, icon: Icon, label, act, danger }) => (
            <button
              key={key}
              onClick={act}
              className={`relative flex items-center gap-2 rounded-2xl px-3 py-2.5 text-left font-display font-bold text-xs cursor-pointer active:scale-95 transition-all tile-3d ${
                danger
                  ? confirmWipe
                    ? 'bg-gradient-to-br from-rose-500 to-rose-700 text-white'
                    : 'bg-slate-100 text-rose-600'
                  : 'bg-gradient-to-br from-candy-blueberry to-blue-600 text-white'
              } ${key === 'wipe' ? 'col-span-2' : ''}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="leading-tight">{label}</span>
              {doneKey === key && (
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-emerald-400 flex items-center justify-center anim-pop">
                  <Check className="w-3 h-3 text-white" />
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
    </Modal>
  );
}
