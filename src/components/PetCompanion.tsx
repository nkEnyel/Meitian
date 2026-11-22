/**
 * Compañero Mascota (Documento Maestro, Parte IV §7):
 * presencia en lobby/mapa (widget flotante), burbuja de estado al tocarla,
 * reclamo de regalos periódicos (hora del servidor §8.3) y repaso diario.
 * Vínculo máximo (Inseparables): marco dorado con brillo (piel dorada).
 */
import { useEffect, useMemo, useState } from 'react';
import { Gift, Sparkles } from 'lucide-react';
import Modal from './Modal';
import { useGame } from '../lib/store';
import { useI18n } from '../i18n';
import { sfx, speakTarget } from '../lib/audio';
import { nowServer, syncServerTime } from '../lib/serverTime';
import { track } from '../lib/analytics';
import {
  PETS_BY_ID, BOND, bondTier, petPerkValue, giftTick, giftNextAt,
  repasoWordsToday, repasoPending, BOND_TIER_KEY,
} from '../game/pets';
import { ALL_WORDS, wMeaning, wTarget, type Word } from '../data/vocabulary';
import { targetCode } from '../i18n';
import { baseWordDifficulty } from '../game/adaptive';

export const petImage = (id: string) => `/images/pets/pet-${id}.webp`;

const fmtHours = (ms: number): string => {
  const h = Math.ceil(ms / 3600_000);
  return `${h}h`;
};

/** Texto del perk con los números exactos del nivel de vínculo actual (§IV.9). */
export function usePerkText() {
  const { t } = useI18n();
  return (petId: string, tier: number): string => {
    const p = PETS_BY_ID[petId];
    if (!p) return '';
    const v = petPerkValue(p, tier);
    switch (p.perk.type) {
      case 'vidas_recarga': return t('pet.perk.vidas_recarga', { n: Math.round(v * 100) });
      case 'vidas_extra': return t('pet.perk.vidas_extra', { n: v });
      case 'economia_perlas': return t('pet.perk.economia_perlas', { n: Math.round(v * 100) });
      case 'booster_periodico': {
        // PET-002/003: el regalo ya no es aleatorio — siempre el booster físico del perk.
        const b = t(`booster.${p.perk.booster}`);
        return t('pet.perk.booster_periodico', { n: v, b });
      }
      case 'repaso_diario': return t('pet.perk.repaso_diario', { n: v });
    }
  };
}

/** Marco de la mascota: dorado brillante con vínculo máximo (§IV.6). */
export function PetAvatar({ id, size = 64, tier = 0 }: { id: string; size?: number; tier?: number }) {
  return (
    <div
      className={`relative rounded-full overflow-hidden shrink-0 ${
        tier >= 2 ? 'ring-4 ring-candy-gold shadow-[0_0_18px_rgba(255,200,60,0.65)]' : 'ring-2 ring-white/60'
      }`}
      style={{ width: size, height: size }}
    >
      <img src={petImage(id)} alt="" width={size} height={size} className="w-full h-full object-cover" draggable={false} />
      {tier >= 2 && <Sparkles className="absolute -top-1 -right-1 w-4 h-4 text-candy-gold fill-candy-gold" />}
    </div>
  );
}

/* ---------- Quiz de repaso diario (§IV.4: sin perlas, solo maestría) ---------- */

function RepasoQuiz({ wordIds, onDone, onClose }: { wordIds: string[]; onDone: () => void; onClose: () => void }) {
  const { state } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const [idx, setIdx] = useState(0);
  const [wrong, setWrong] = useState<string | null>(null);
  const word: Word | undefined = ALL_WORDS.find((w) => w.id === wordIds[idx]);

  const options = useMemo(() => {
    if (!word) return [];
    const pool = ALL_WORDS.filter((w) => w.id !== word.id);
    const start = (idx * 7) % Math.max(1, pool.length);
    const distract: Word[] = [];
    for (let i = 0; distract.length < 3 && i < pool.length; i++) distract.push(pool[(start + i) % pool.length]);
    // Rotación determinista: la correcta cambia de posición en cada pregunta
    const all = [word, ...distract];
    const rot = idx % all.length;
    return [...all.slice(rot), ...all.slice(0, rot)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx, word?.id]);

  if (!word) { onDone(); return null; }

  const pick = (w: Word) => {
    if (w.id === word.id) {
      sfx.match();
      if (idx + 1 >= wordIds.length) { onDone(); } else { setIdx(idx + 1); setWrong(null); }
    } else {
      sfx.wrong();
      setWrong(w.id);
      setTimeout(() => setWrong(null), 500);
    }
  };

  return (
    <Modal open onClose={onClose}>
      <div className="text-center">
        <h3 className="font-display font-extrabold text-2xl text-candy-choco">
          {t('pet.repasoTitle', { name: t(`pet.name.${state.pets.equipped}`) })}
        </h3>
        <p className="text-sm font-semibold text-candy-choco/60 mt-1">{t('pet.repasoPick')}</p>
        <button onClick={() => speakTarget(wTarget(word, target), target)}
          className="mt-4 mx-auto block rounded-2xl bg-candy-gold/15 border-2 border-candy-gold/40 px-6 py-4 cursor-pointer active:scale-95 transition-transform">
          <span className="font-display text-3xl font-extrabold text-candy-choco">{wTarget(word, target)}</span>
          {target === 'zh' && <span className="block text-sm font-bold text-candy-choco/60 mt-1">{word.pinyin}</span>}
        </button>
        <div className="mt-4 grid grid-cols-1 gap-2">
          {options.map((w) => (
            <button key={w.id} onClick={() => pick(w)}
              className={`btn-candy rounded-2xl py-3 px-4 font-bold text-candy-choco ${
                wrong === w.id ? 'bg-rose-200 animate-pulse' : 'bg-white/80 border-2 border-candy-choco/10'
              }`}>
              {wMeaning(w, lang)}
            </button>
          ))}
        </div>
        <p className="mt-3 text-xs font-bold text-candy-choco/50">{idx + 1} / {wordIds.length}</p>
      </div>
    </Modal>
  );
}

/* ---------- Widget flotante + panel ---------- */

export default function PetCompanion() {
  const { state, tickPetGifts, claimPetGift, startRepaso, finishRepaso } = useGame();
  const { lang, t } = useI18n();
  const perkText = usePerkText();
  const [open, setOpen] = useState(false);
  const [quiz, setQuiz] = useState(false);
  const [giftWon, setGiftWon] = useState<string | null>(null);

  const petId = state.pets.equipped;
  const pet = petId ? PETS_BY_ID[petId] : null;

  // §IV.8.3: acumulación de regalos con hora del servidor (fallback monotónico offline)
  useEffect(() => {
    if (!pet || pet.perk.type !== 'booster_periodico') return;
    let alive = true;
    const sync = async () => {
      const now = await syncServerTime();
      if (alive) tickPetGifts(now);
    };
    void sync();
    const tmr = setInterval(() => tickPetGifts(nowServer()), 60_000);
    return () => { alive = false; clearInterval(tmr); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [petId]);

  if (!pet || !petId) return null;

  const tier = bondTier(state.pets.bond[petId] ?? 0);
  const bond = state.pets.bond[petId] ?? 0;
  const nextTierAt = tier === 0 ? BOND.TIER_AMIGOS : tier === 1 ? BOND.TIER_INSEPARABLES : null;
  const tick = giftTick(state.pets, nowServer());
  const stored = tick?.stored ?? 0;
  const nextAt = tick ? giftNextAt(tick, nowServer()) : null;
  const repasoPend = repasoPending(state.pets, nowServer());
  const premiumPause = state.noAds && (pet.perk.type === 'vidas_extra' || pet.perk.type === 'vidas_recarga');

  const claimGift = () => {
    const booster = claimPetGift(nowServer());
    if (booster) {
      sfx.coin();
      setGiftWon(booster);
      setTimeout(() => setGiftWon(null), 2600);
    }
  };

  const openRepaso = () => {
    // Palabras del Libro de Repaso priorizadas por dificultad (Elo §8.2)
    const n = repasoWordsToday(state.pets, nowServer());
    const pool = [...new Set([...Object.keys(state.errors), ...state.tricky])]
      .filter((id) => ALL_WORDS.some((w) => w.id === id))
      .sort((a, b) => (state.wordDiff[b] ?? baseWordDifficulty(b)) - (state.wordDiff[a] ?? baseWordDifficulty(a)));
    const fill = ALL_WORDS.filter((w) => state.library.includes(w.id) && !pool.includes(w.id)).slice(0, n);
    const ids = [...pool.slice(0, n), ...fill].slice(0, n);
    if (ids.length === 0) return;
    startRepaso(ids, nowServer());
    setQuiz(true);
  };

  return (
    <>
      {/* Presencia en lobby/mapa: botón flotante con animación de reposo */}
      <button
        onClick={() => { sfx.select(); setOpen(true); track('pet_tap', { pet: petId }); }}
        aria-label={t(`pet.name.${petId}`)}
        className="fixed bottom-20 right-3 z-40 cursor-pointer active:scale-90 transition-transform animate-[bounce_3s_ease-in-out_infinite]"
      >
        <PetAvatar id={petId} size={62} tier={tier} />
        {(stored > 0 || repasoPend) && (
          <span className="absolute -top-1 -left-1 w-6 h-6 rounded-full bg-candy-pink text-white text-xs font-extrabold flex items-center justify-center ring-2 ring-white">
            {stored > 0 ? <Gift className="w-3.5 h-3.5" /> : '📖'}
          </span>
        )}
      </button>

      {/* Burbuja/panel de estado al tocarla (§IV.7.1) */}
      <Modal open={open} onClose={() => setOpen(false)}>
        <div className="text-center">
          <div className="flex justify-center"><PetAvatar id={petId} size={88} tier={tier} /></div>
          <h3 className="mt-2 font-display font-extrabold text-2xl text-candy-choco">{t(`pet.name.${petId}`)}</h3>
          <p className="text-xs font-extrabold uppercase tracking-wide text-candy-choco/50">
            {t(`pet.rarity.${pet.rarity}`)} · {t(BOND_TIER_KEY[tier])}
          </p>
          <p className="mt-2 text-sm font-semibold text-candy-choco/70 italic">“{t(`pet.lore.${petId}`)}”</p>

          {/* Perk con números exactos (§IV.9) o pausa Premium */}
          {premiumPause ? (
            <p className="mt-3 rounded-2xl bg-candy-mint/15 border-2 border-candy-mint/40 px-4 py-2.5 text-sm font-bold text-candy-choco">
              {t('pet.premiumPause')}
            </p>
          ) : (
            <p className="mt-3 rounded-2xl bg-candy-gold/15 border-2 border-candy-gold/40 px-4 py-2.5 text-sm font-extrabold text-candy-choco">
              {perkText(petId, tier)}
              {nextTierAt !== null && (
                <span className="block text-xs font-bold text-candy-choco/50 mt-0.5">
                  {t('pet.nextBond', { tier: t(BOND_TIER_KEY[(tier + 1) as 1 | 2]), n: nextTierAt })}
                </span>
              )}
            </p>
          )}

          {/* Barra de vínculo */}
          <div className="mt-3">
            <div className="h-2.5 rounded-full bg-candy-choco/10 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-candy-gold to-candy-pink transition-all"
                style={{ width: `${nextTierAt ? Math.min(100, (bond / nextTierAt) * 100) : 100}%` }}
              />
            </div>
            <p className="mt-1 text-xs font-bold text-candy-choco/50">{t('pet.bondPts', { n: bond })}</p>
            {tier >= 2 && <p className="text-xs font-extrabold text-candy-gold">{t('pet.golden')}</p>}
          </div>

          {/* Regalo periódico */}
          {tick && !premiumPause && (
            <button onClick={claimGift} disabled={stored <= 0}
              className="btn-candy mt-3 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3 flex items-center justify-center gap-2 disabled:opacity-50">
              <Gift className="w-5 h-5" />
              {stored > 0
                ? `${t('pet.giftTitle', { name: t(`pet.name.${petId}`) })}`
                : nextAt ? t('pet.giftIn', { t: fmtHours(nextAt - nowServer()) }) : ''}
            </button>
          )}
          {giftWon && (
            <p className="mt-2 text-sm font-extrabold text-candy-mintdark">
              {t('pet.giftClaim')} +1 {t(`booster.${giftWon}`)}
            </p>
          )}

          {/* Repaso diario */}
          {repasoPend && (
            <button onClick={() => { setOpen(false); openRepaso(); }}
              className="btn-candy mt-2 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-3">
              📖 {t('pet.repasoCta')} · {t('pet.perk.repaso_diario', { n: repasoWordsToday(state.pets, nowServer()) })}
            </button>
          )}
        </div>
      </Modal>

      {quiz && state.pets.repaso.wordIds.length > 0 && (
        <RepasoQuiz
          wordIds={state.pets.repaso.wordIds}
          onDone={() => { finishRepaso(nowServer()); setQuiz(false); sfx.win(); }}
          onClose={() => setQuiz(false)}
        />
      )}
    </>
  );
}
