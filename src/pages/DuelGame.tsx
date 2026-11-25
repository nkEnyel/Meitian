import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Snowflake, CloudFog, Shuffle, Swords, Volume2, Zap, Play } from 'lucide-react';
import { useGame } from '../lib/store';
import { wMeaning, wTarget, type Word } from '../data/vocabulary';
import { useI18n, targetCode } from '../i18n';
import { sfx, speakTarget } from '../lib/audio';
import { track } from '../lib/analytics';
import {
  duelConfig, duelWords, nextRivalMatchMs, pickSabotage, duelStars, duelCoins,
  SABOTAGE_ON_PLAYER_MS, type Sabotage,
} from '../game/duel';
import Elephant from '../components/Elephant';
import ComboJuiceOverlay, { useComboJuice } from '../components/ComboJuiceOverlay';
import Pinyin from '../components/Pinyin';
import ElephantBubble from '../components/ElephantBubble';
import GhostShareModal from '../components/GhostShareModal';
import { onlineCapable } from '../lib/apiConfig';
import { mulberry32 } from '../lib/online';
import { trpcVanilla } from '../providers/trpc';
import type { ElephantContext } from '@contracts/elephant';
import type { GhostTimelineEntry } from '@contracts/ghost';

interface Tile {
  key: string;
  wordId: string;
  kind: 'target' | 'native';
  matched: boolean;
}

type Phase = 'intro' | 'play' | 'end';

function shuffled<T>(arr: T[], rng: () => number = Math.random): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Duelo del Elefante: tú contra el Elefante Sabio (IA).
 * Carrera de velocidad sobre el MISMO tablero; tus matches cargan sabotajes
 * (congelar / niebla / terremoto) que interrumpen al rival… y él te los devuelve.
 * Base del modo PvP online: la lógica de sabotajes y sincronía vive en game/duel.ts.
 */
export default function DuelGame({ onExit }: { onExit: () => void }) {
  const { state, addCoins, completeMinigame } = useGame();
  const { t, lang } = useI18n();
  const juice = useComboJuice();
  const cfg = useMemo(() => duelConfig(state.maxLevel), [state.maxLevel]);
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const showPinyin = state.maxLevel <= 50;

  const [phase, setPhase] = useState<Phase>('intro');
  const [words, setWords] = useState<Word[]>([]);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [myPairs, setMyPairs] = useState(0);
  const [charge, setCharge] = useState(0);
  // Rival (IA): progreso y estados de sabotaje recibido
  const [rivalPairs, setRivalPairs] = useState(0);
  const [rivalFrozenUntil, setRivalFrozenUntil] = useState(0);
  // Sabotajes DEL rival sobre tu tablero
  const [frozenKeys, setFrozenKeys] = useState<Record<string, number>>({});
  const [fogUntil, setFogUntil] = useState(0);
  const [rivalFogUntil, setRivalFogUntil] = useState(0);
  const [log, setLog] = useState<string>('');
  const [won, setWon] = useState(false);
  const [stars, setStars] = useState(0);
  const [coins, setCoins] = useState(0);

  const tilesRef = useRef(tiles); tilesRef.current = tiles;
  const myPairsRef = useRef(myPairs); myPairsRef.current = myPairs;
  const rivalPairsRef = useRef(rivalPairs); rivalPairsRef.current = rivalPairs;
  const rivalFrozenRef = useRef(rivalFrozenUntil); rivalFrozenRef.current = rivalFrozenUntil;
  const chargeRef = useRef(charge); chargeRef.current = charge;
  const phaseRef = useRef(phase); phaseRef.current = phase;

  /* ---------- Elefante con personalidad (IA → pool → estático) ---------- */
  const [taunt, setTaunt] = useState<{ id: number; text: string } | null>(null);
  const lastTauntAt = useRef(0);
  const sayTaunt = useCallback((ctx: ElephantContext, force = false) => {
    const now = Date.now();
    if (!force && now - lastTauntAt.current < 6000) return; // anti-spam
    lastTauntAt.current = now;
    const fallback = () => t(`elephant.${ctx}.${Math.random() < 0.5 ? 1 : 2}`);
    const show = (text: string) => setTaunt({ id: now + Math.random(), text });
    if (!onlineCapable()) { show(fallback()); return; }
    trpcVanilla.elephant.comment
      .query({ context: ctx, lang })
      .then((r) => show(r.text ?? fallback()))
      .catch(() => show(fallback()));
  }, [lang, t]);
  const nextMatchAt = useRef(0);   // timestamp de la próxima pareja del rival
  const nextSabotageAt = useRef(0); // timestamp del próximo sabotaje del rival
  const logTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /* ---------- Reto por enlace: tablero con semilla + grabación de parejas ---------- */
  const [shareOpen, setShareOpen] = useState(false);
  const seedRef = useRef(0);
  const startedAtRef = useRef(0);
  const durationRef = useRef(0);
  const timelineRef = useRef<GhostTimelineEntry[]>([]);

  const say = useCallback((msg: string) => {
    setLog(msg);
    if (logTimer.current) clearTimeout(logTimer.current);
    logTimer.current = setTimeout(() => setLog(''), 2600);
  }, []);

  const buildBoard = useCallback((ws: Word[], rng?: () => number): Tile[] =>
    shuffled(ws.flatMap((w) => [
      { key: `${w.id}-t`, wordId: w.id, kind: 'target' as const, matched: false },
      { key: `${w.id}-n`, wordId: w.id, kind: 'native' as const, matched: false },
    ]), rng), []);

  const start = () => {
    // Semilla propia: el mismo tablero se puede replicar en el reto por enlace
    const seed = Math.floor(Math.random() * 2 ** 31);
    const rng = mulberry32(seed);
    seedRef.current = seed;
    timelineRef.current = [];
    startedAtRef.current = Date.now();
    const ws = duelWords(state.maxLevel, cfg.pairs, rng);
    setWords(ws);
    setTiles(buildBoard(ws, rng));
    setSelected(null);
    setMyPairs(0);
    setRivalPairs(0);
    setCharge(0);
    setFrozenKeys({});
    setFogUntil(0);
    setRivalFogUntil(0);
    setRivalFrozenUntil(0);
    setWon(false);
    nextMatchAt.current = Date.now() + nextRivalMatchMs(cfg) + 1500; // margen de arranque
    nextSabotageAt.current = Date.now() + cfg.rivalFirstMs;
    track('duel_ai_start');
    juice.resetRound();
    setTaunt(null);
    sayTaunt('start', true);
    setPhase('play');
    sfx.select();
  };

  const finish = useCallback((iWon: boolean) => {
    if (phaseRef.current === 'end') return;
    durationRef.current = Math.max(1000, Date.now() - startedAtRef.current);
    const s = duelStars(iWon, cfg.pairs - rivalPairsRef.current);
    const c = duelCoins(iWon, s);
    setWon(iWon);
    setStars(s);
    setCoins(c);
    addCoins(c);
    completeMinigame('duel-1', s, 0); // estrellas persistidas; monedas ya sumadas arriba
    track('duel_ai_end', { won: iWon });
    sayTaunt(iWon ? 'lose' : 'win', true);
    if (iWon) sfx.win(); else sfx.lose();
    setPhase('end');
  }, [addCoins, completeMinigame, cfg.pairs, sayTaunt]);

  /* ---------- Motor del rival (IA): avanza a su ritmo salvo sabotaje ---------- */
  useEffect(() => {
    if (phase !== 'play') return;
    const tmr = setInterval(() => {
      const now = Date.now();
      // rival empareja cuando llega su turno y no está congelado
      if (now >= nextMatchAt.current) {
        if (now < rivalFrozenRef.current) {
          nextMatchAt.current = rivalFrozenRef.current + 300; // retoma tras el hielo
        } else {
          const next = rivalPairsRef.current + 1;
          rivalPairsRef.current = next;
          setRivalPairs(next);
          nextMatchAt.current = now + nextRivalMatchMs(cfg);
          if (next >= cfg.pairs) { clearInterval(tmr); finish(false); return; }
        }
      }
      // sabotaje del rival hacia tu tablero
      if (now >= nextSabotageAt.current) {
        nextSabotageAt.current = now + cfg.rivalSabotageEveryMs + Math.random() * 2000;
        const sab = pickSabotage();
        if (sab === 'freeze') {
          const candidates = tilesRef.current.filter((x) => !x.matched).slice(0, 6);
          const picks = shuffled(candidates).slice(0, 2).map((x) => x.key);
          setFrozenKeys((fk) => {
            const n = { ...fk };
            picks.forEach((k) => { n[k] = now + SABOTAGE_ON_PLAYER_MS.freeze; });
            return n;
          });
          say(t('duel.log.freeze.rival'));
        } else if (sab === 'fog') {
          setFogUntil(now + SABOTAGE_ON_PLAYER_MS.fog);
          say(t('duel.log.fog.rival'));
        } else {
          setTiles((ts) => shuffled(ts));
          say(t('duel.log.shuffle.rival'));
        }
        sfx.shuffle();
        sayTaunt('hit');
      }
    }, 120);
    return () => clearInterval(tmr);
  }, [phase, cfg, finish, say, t, sayTaunt]);

  /* ---------- toque en ficha ---------- */
  const tapTile = (tile: Tile) => {
    if (phase !== 'play' || tile.matched) return;
    const now = Date.now();
    if ((frozenKeys[tile.key] ?? 0) > now) return; // congelada por el rival
    if (tile.kind === 'target') {
      const w = words.find((x) => x.id === tile.wordId);
      if (w) speakTarget(wTarget(w, target), target); // audio SOLO en la ficha del idioma de destino
    }
    if (!selected) { setSelected(tile.key); sfx.select(); return; }
    if (selected === tile.key) { setSelected(null); return; }
    const first = tilesRef.current.find((x) => x.key === selected);
    setSelected(null);
    if (!first) return;
    if (first.wordId === tile.wordId && first.kind !== tile.kind) {
      const n = myPairsRef.current + 1;
      juice.registerMatch({ perfect: n >= cfg.pairs });
      setTiles((ts) => ts.map((x) => (x.key === first.key || x.key === tile.key) ? { ...x, matched: true } : x));
      myPairsRef.current = n;
      setMyPairs(n);
      timelineRef.current.push([Date.now() - startedAtRef.current, n]);
      setCharge((c) => Math.min(100, c + cfg.chargePerMatch));
      if (n >= cfg.pairs) finish(true);
    } else {
      sfx.wrong();
      juice.registerMiss();
    }
  };

  /* ---------- tus sabotajes contra el rival ---------- */
  const fireSabotage = (sab: Sabotage) => {
    if (phase !== 'play' || chargeRef.current < 100) return;
    setCharge(0);
    sfx.shuffle();
    sayTaunt('sabotage');
    const now = Date.now();
    if (sab === 'freeze') {
      const until = now + cfg.rivalFreezeMs;
      rivalFrozenRef.current = until;
      setRivalFrozenUntil(until);
      say(t('duel.log.freeze.you'));
    } else if (sab === 'fog') {
      const back = Math.max(0, rivalPairsRef.current - cfg.rivalFogPenalty);
      rivalPairsRef.current = back;
      setRivalPairs(back);
      setRivalFogUntil(now + 4000); // niebla visible SOBRE el rival
      say(t('duel.log.fog.you'));
    } else {
      const until = now + cfg.rivalShuffleMs;
      rivalFrozenRef.current = until;
      setRivalFrozenUntil(until);
      say(t('duel.log.shuffle.you'));
    }
  };

  /* Ventaja en el marcador → el Elefante se crece o se pone nervioso */
  useEffect(() => {
    if (phase !== 'play' || myPairs + rivalPairs < 2) return;
    if (rivalPairs >= myPairs + 2) sayTaunt('ahead');
    else if (myPairs >= rivalPairs + 2) sayTaunt('behind');
  }, [myPairs, rivalPairs, phase, sayTaunt]);

  const fogActive = fogUntil > Date.now();
  const rivalFog = rivalFogUntil > Date.now();
  const rivalFrozen = rivalFrozenUntil > Date.now();
  const sabotageBtns: { id: Sabotage; icon: typeof Snowflake; color: string }[] = [
    { id: 'freeze', icon: Snowflake, color: 'from-sky-300 to-candy-blueberry' },
    { id: 'fog', icon: CloudFog, color: 'from-slate-400 to-slate-600' },
    { id: 'shuffle', icon: Shuffle, color: 'from-candy-gold to-candy-orange' },
  ];

  /* ---------- intro ---------- */
  if (phase === 'intro') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <div className="flex items-center justify-center gap-4">
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-blueberry to-blue-600 flex items-center justify-center font-display font-extrabold text-white text-xl ring-4 ring-white shadow-lg">
              {t('duel.youInitial')}
            </span>
            <span className="font-display font-extrabold text-candy-pink text-lg">VS</span>
            <Elephant size={64} className="anim-float" />
          </div>
          <h2 className="mt-4 font-display font-extrabold text-3xl text-candy-choco">{t('duel.title')}</h2>
          <p className="mt-1 font-semibold text-candy-choco/60 text-sm">{t('duel.vs')}</p>
          <p className="mt-3 text-sm font-semibold text-candy-choco/70 bg-sky-50 rounded-xl px-3 py-2 leading-snug">
            {t('duel.howto', { n: cfg.pairs })}
          </p>
          <button onClick={start}
            className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2">
            <Play className="w-5 h-5" /> {t('duel.play')}
          </button>
          <button onClick={onExit} className="mt-3 w-full py-2 font-display font-bold text-candy-choco/50 cursor-pointer">
            {t('common.back')}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- resultado ---------- */
  if (phase === 'end') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <ComboJuiceOverlay events={juice.events} t={t} />
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={84} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-3xl text-candy-choco">
            {won ? t('duel.win') : t('duel.lose')}
          </h2>
          <div className="flex justify-center gap-2 my-4">
            {[1, 2, 3].map((s) => (
              <span key={s} style={{ animationDelay: `${s * 0.15}s` }}
                className={`anim-star text-4xl ${s <= stars ? '' : 'grayscale opacity-30'}`}>⭐</span>
            ))}
          </div>
          <p className="font-display font-bold text-candy-choco/70">
            {t('duel.score', { a: won ? cfg.pairs : myPairsRef.current, b: cfg.pairs, r: won ? rivalPairsRef.current : cfg.pairs })}
          </p>
          <p className="mt-2 font-display font-extrabold text-candy-gold text-xl">{t('duel.reward', { n: coins })}</p>
          {onlineCapable() && (
            <button onClick={() => setShareOpen(true)}
              className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2">
              <Swords className="w-5 h-5" /> {t('ghost.challenge')}
            </button>
          )}
          <button onClick={start}
            className={`btn-candy ${onlineCapable() ? 'mt-3' : 'mt-5'} w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 text-lg`}>
            {t('duel.rematch')}
          </button>
          <button onClick={onExit} className="mt-3 w-full py-2 font-display font-bold text-candy-choco/50 cursor-pointer">
            {t('duel.exit')}
          </button>
        </div>
        {shareOpen && (
          <GhostShareModal
            payload={{
              level: state.maxLevel,
              seed: seedRef.current,
              pairs: cfg.pairs,
              creatorPairs: myPairsRef.current,
              timeline: timelineRef.current,
              durationMs: durationRef.current,
              nativeLang: state.profile?.nativeLang ?? 'es',
              targetLang: state.profile?.targetLang ?? 'zh',
            }}
            onClose={() => setShareOpen(false)}
          />
        )}
      </div>
    );
  }

  /* ---------- tablero ---------- */
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col">
      <ComboJuiceOverlay events={juice.events} t={t} />
      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <div className="card-float flex items-center gap-2 px-3 py-2">
          <button onClick={onExit} aria-label={t('common.back')}
            className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco">{t('duel.title')}</span>
          <span className="ml-auto font-display font-bold text-sm text-candy-choco tabular-nums">
            {myPairs}/{cfg.pairs}
          </span>
        </div>

        {/* Panel del rival */}
        <div className="card-float mt-2 px-3 py-2.5 relative overflow-hidden" data-testid="duel-rival-panel">
          <div className={`flex items-center gap-2.5 transition-all duration-300 ${rivalFog ? 'blur-[3px] opacity-50 saturate-50' : ''}`}>
            <Elephant size={34} className={rivalFrozen ? 'opacity-60 saturate-50' : ''} />
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline">
                <span className="font-display font-bold text-xs text-candy-choco/70">{t('duel.rival')}</span>
                <span className="font-display font-extrabold text-xs text-candy-pink tabular-nums">{rivalPairs}/{cfg.pairs}</span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-candy-pink to-candy-orange transition-all duration-300"
                  style={{ width: `${(rivalPairs / cfg.pairs) * 100}%` }} />
              </div>
            </div>
          </div>
          {rivalFog && (
            <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-slate-200/40" data-testid="duel-rival-fog">
              <CloudFog className="w-5 h-5 text-slate-600" />
              <span className="font-display font-extrabold text-[11px] text-slate-600">{t('duel.rivalFogged')}</span>
            </span>
          )}
          {rivalFrozen && !rivalFog && (
            <p className="mt-1.5 text-[11px] font-display font-extrabold text-sky-500 anim-pulse-soft">{t('duel.rivalFrozen')}</p>
          )}
        </div>
      </div>

      {/* Burbuja del Elefante (overlay, no roba toques ni desplaza el tablero) */}
      <div className="relative h-0 mx-auto w-full max-w-md px-3 z-30">
        <div className="absolute left-4 right-4 top-1.5">
          {taunt && <ElephantBubble key={taunt.id} text={taunt.text} onDone={() => setTaunt(null)} />}
        </div>
      </div>

      {/* Tablero */}
      <div className="mx-auto w-full max-w-md px-3 mt-2 flex-1">
        <div className="grid grid-cols-4 gap-2" data-testid="duel-board">
          {tiles.map((tile) => {
            const w = words.find((x) => x.id === tile.wordId)!;
            const isFrozen = (frozenKeys[tile.key] ?? 0) > Date.now();
            return (
              <button key={tile.key} data-word-id={tile.wordId} data-kind={tile.kind}
                onClick={() => tapTile(tile)}
                disabled={tile.matched || isFrozen}
                aria-label={tile.kind === 'target' ? wTarget(w, target) : wMeaning(w, lang)}
                className={`relative aspect-[3/4] rounded-2xl p-1.5 flex flex-col items-center justify-center text-center transition-all duration-150 tile-3d outline-none ${
                  tile.matched
                    ? 'opacity-0 scale-75 pointer-events-none'
                    : selected === tile.key
                      ? 'bg-gradient-to-b from-candy-gold to-candy-orange text-white ring-4 ring-candy-gold/40'
                      : tile.kind === 'target'
                        ? 'bg-white text-candy-choco'
                        : 'bg-gradient-to-b from-sky-50 to-blue-100 text-candy-choco'
                } ${isFrozen ? 'cursor-not-allowed' : 'cursor-pointer active:scale-95'}`}>
                {tile.kind === 'target' ? (
                  <>
                    <span className={`font-display font-extrabold leading-tight ${isZh ? 'text-xl' : 'text-sm'}`}>
                      {wTarget(w, target)}
                    </span>
                    {isZh && showPinyin && <Pinyin pinyin={w.pinyin} tones={w.tones} className="mt-0.5 text-[10px]" />}
                    <Volume2 className="w-3 h-3 mt-0.5 opacity-30" />
                  </>
                ) : (
                  <span className={`font-display font-bold leading-tight text-[13px] ${fogActive && selected !== tile.key ? 'blur-sm select-none' : ''}`}>
                    {wMeaning(w, lang)}
                  </span>
                )}
                {isFrozen && (
                  <span className="absolute inset-0 rounded-2xl bg-sky-200/80 backdrop-blur-[1px] flex items-center justify-center border-2 border-sky-300">
                    <Snowflake className="w-5 h-5 text-sky-500" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Sabotajes (con margen sobre la barra de navegación inferior) */}
      <div className="mx-auto w-full max-w-md px-3 pb-28">
        {log && (
          <p className="card-float mb-2 px-3 py-2 text-center font-display font-extrabold text-sm text-candy-choco anim-pop" role="status">
            {log}
          </p>
        )}
        <div className="card-float px-3 py-2.5">
          <div className="flex items-center gap-2 mb-2">
            <Zap className={`w-4 h-4 ${charge >= 100 ? 'text-candy-gold fill-candy-gold' : 'text-slate-300'}`} />
            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div className={`h-full rounded-full transition-all duration-300 ${charge >= 100 ? 'bg-gradient-to-r from-candy-gold to-candy-orange anim-pulse-soft' : 'bg-candy-blueberry'}`}
                style={{ width: `${charge}%` }} />
            </div>
            <span className="font-display font-extrabold text-xs text-candy-choco/60 tabular-nums">{charge}%</span>
          </div>
          <div className="flex justify-around">
            {sabotageBtns.map(({ id, icon: Icon, color }) => (
              <button key={id} onClick={() => fireSabotage(id)} disabled={charge < 100}
                aria-label={t(`duel.${id}`)}
                className="flex flex-col items-center gap-1 cursor-pointer disabled:opacity-40 active:scale-90 transition-transform">
                <span className={`w-12 h-12 rounded-2xl bg-gradient-to-b ${color} tile-3d flex items-center justify-center`}>
                  <Icon className="w-5 h-5 text-white" />
                </span>
                <span className="text-[10px] font-display font-bold text-candy-choco/60">{t(`duel.${id}`)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
