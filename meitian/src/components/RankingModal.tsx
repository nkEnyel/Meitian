import { useEffect, useState } from 'react';
import { Trophy, Users } from 'lucide-react';
import Pearl from './Pearl';
import Modal from './Modal';
import { useGame } from '../lib/store';
import { leaderboard, syncContactNames } from '../lib/social';
import { useI18n } from '../i18n';

const MEDALS = ['🥇', '🥈', '🥉'];

/** Ranking global de Perlas: contactos sincronizados (nativo) o rivales simulados (web). */
export default function RankingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useGame();
  const { t } = useI18n();
  const [contacts, setContacts] = useState<string[]>([]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    syncContactNames().then((names) => { if (alive) setContacts(names); });
    return () => { alive = false; };
  }, [open]);

  const rows = leaderboard(state, contacts);

  return (
    <Modal open={open} onClose={onClose}>
      <div className="text-center">
        <Trophy className="w-12 h-12 mx-auto text-candy-gold fill-candy-gold/30" />
        <h3 className="mt-2 font-display font-extrabold text-2xl text-candy-choco">{t('rank.title')}</h3>
        <p className="mt-1 flex items-center justify-center gap-1.5 text-xs font-semibold text-candy-choco/55">
          <Users className="w-3.5 h-3.5" /> {t('rank.subtitle')}
        </p>

        <ol className="mt-4 space-y-1.5">
          {rows.map((r, i) => (
            <li
              key={`${r.name}-${i}`}
              className={`flex items-center gap-2.5 rounded-2xl px-3 py-2 ${
                r.you ? 'bg-gradient-to-r from-candy-pink/15 to-candy-orange/15 ring-2 ring-candy-pink/40' : 'bg-slate-50'
              }`}
            >
              <span className="w-7 text-center font-display font-extrabold text-sm text-candy-choco/70 tabular-nums">
                {MEDALS[i] ?? i + 1}
              </span>
              <span className="text-xl leading-none" aria-hidden="true">{r.you ? '🐘' : r.flag}</span>
              <span className={`flex-1 text-left font-display font-bold text-sm truncate ${
                r.you ? 'text-candy-pink' : 'text-candy-choco/80'
              }`}>
                {r.you ? t('rank.you') : r.name}
              </span>
              <span className="flex items-center gap-1 font-display font-extrabold text-sm text-candy-choco tabular-nums">
                <Pearl className="w-3.5 h-3.5" /> {r.pearls}
              </span>
            </li>
          ))}
        </ol>
      </div>
    </Modal>
  );
}
