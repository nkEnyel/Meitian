import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Home, RotateCcw, Swords, Trophy, Users, Zap } from 'lucide-react';
import { useGame } from '../lib/store';
import { wMeaning, wTarget, type Word } from '../data/vocabulary';
import { useI18n, targetCode, type Lang } from '../i18n';
import { sfx, speakTarget } from '../lib/audio';
import { installId, track } from '../lib/analytics';
import { getAuth } from '../lib/auth';
import { duelWords } from '../game/duel';
import { NATIVE_LANGS, TARGET_LANGS } from '../game/levels';
import { mulberry32 } from '../lib/online';
import { trpcVanilla } from '../providers/trpc';
import Elephant from '../components/Elephant';
import ComboJuiceOverlay, { useComboJuice } from '../components/ComboJuiceOverlay';
import Pinyin from '../components/Pinyin';
import GhostShareModal from '../components/GhostShareModal';
import type { GhostPublic, GhostTimelineEntry } from '@contracts/ghost';

interface Tile {
  key: string;
  wordId: string;
  kind: 'target' | 'native';
  matched: boolean;
}

type Phase = 'loading' | 'missing' | 'intro' | 'play' | 'end';

function shuffled<T>(arr: T[], rng: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const flagOf = (list: readonly { code: string; flag?: string }[], code: string) =>
  list.find((l) => l.code === code)?.flag ?? '🏳️';

/**
 * Duelo fantasma por enlace (/reto/CODIGO). El invitado juega SIN cuenta el
 * MISMO tablero del retador (misma semilla → mismas palabras y posiciones)
 * contra la grabación de sus parejas. Gana quien llegue antes al total del
 * retador; si se agota el tiempo del fantasma, pierde.
 */
export default function GhostDuel({ code }: { code: string }) {
  const { state } = useGame();
  const { t } = useI18n();
  const juice = useComboJuice();

  const [phase, setPhase] = useState<Phase>('loading');
  const [run, setRun] = useState<GhostPublic | null>(null);
  const [guestName, setGuestName] = useState(() => getAuth()?.user.name ?? '');
  const [words, setWords] = useState<Word[]>([]);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [myPairs, setMyPairs] = useState(0);
  const [ghostPairs, setGhostPairs] = useState(0);
  const [won, setWon] = useState(false);
  const [rank, setRank] = useState<{ rank: number; count: number } | null>(null);
  const [shareOpen, setShareOpen] = useState(false);

  const tilesRef = useRef(tiles); tilesRef.current = tiles;
  const myPairsRef = useRef(myPairs); myPairsRef.current = myPairs;
  const phaseRef = useRef(phase); phaseRef.current = phase;
  const startedAtRef = useRef(0);
  const timelineRef = useRef<GhostTimelineEntry[]>([]);
  const sentRef = useRef(false);

  const target = targetCode(run?.targetLang);
  const isZh = target === 'zh';
  // Significados en el idioma del invitado si tiene perfil; si no, el del retador
  const guestNative = useMemo<Lang>(
    () => ((state.profile?.nativeLang ?? run?.nativeLang ?? 'es') as Lang),
    [state.profile?.nativeLang, run?.nativeLang],
  );

  /* ---------- carga del reto ---------- */
  useEffect(() => {
    let alive = true;
    trpcVanilla.ghost.get
      .query({ code })
      .then((r) => {
        if (!alive) return;
        setRun(r);
        setPhase('intro');
        track('ghost_open', { code });
      })
      .catch(() => { if (alive) setPhase('missing'); });
    return () => { alive = false; };
  }, [code]);

  const finish = useCallback((iWon: boolean) => {
    if (phaseRef.current === 'end' || !run) return;
    const durationMs = Math.max(500, Date.now() - startedAtRef.current);
    setWon(iWon);
    setPhase('end');
    if (iWon) sfx.win(); else sfx.lose();
    track('ghost_finish', { won: iWon, pairs: myPairsRef.current });
    if (!sentRef.current) {
      sentRef.current = true;
      trpcVanilla.ghost.attempt
        .mutate({
          code: run.code,
          name: guestName.trim() || '???',
          pairs: myPairsRef.current,
          won: iWon,
          durationMs,
          installId: installId(),
          // SEC-004: la cronología demuestra el resultado; el servidor la valida.
          timeline: timelineRef.current,
        })
        .then((r) => setRank({ rank: r.rank, count: r.attemptCount }))
        .catch(() => { /* sin conexión: el marcador no es crítico */ });
    }
  }, [run, guestName]);

  /* ---------- replay del fantasma ---------- */
  useEffect(() => {
    if (phase !== 'play' || !run) return;
    const tmr = setInterval(() => {
      const elapsed = Date.now() - startedAtRef.current;
      let gp = 0;
      for (const [ms, p] of run.timeline) {
        if (ms <= elapsed) gp = p; else break;
      }
      setGhostPairs(gp);
      if (elapsed >= run.durationMs && phaseRef.current === 'play') {
        // Al fantasma se le acabó su tiempo: si aún no le superaste, pierdes
        if (myPairsRef.current < run.creatorPairs) finish(false);
        else finish(true);
      }
    }, 120);
    return () => clearInterval(tmr);
  }, [phase, run, finish]);

  const accept = () => {
    if (!run) return;
    // MISMA secuencia de rng que el retador → tablero idéntico
    const rng = mulberry32(Number(run.seed));
    const ws = duelWords(run.level, run.pairs, rng);
    setWords(ws);
    setTiles(shuffled(ws.flatMap((w) => [
      { key: `${w.id}-t`, wordId: w.id, kind: 'target' as const, matched: false },
      { key: `${w.id}-n`, wordId: w.id, kind: 'native' as const, matched: false },
    ]), rng));
    setSelected(null);
    setMyPairs(0);
    myPairsRef.current = 0;
    setGhostPairs(0);
    timelineRef.current = [];
    startedAtRef.current = Date.now();
    track('ghost_start', { code: run.code });
    juice.resetRound();
    setPhase('play');
    sfx.select();
  };

  const tapTile = (tile: Tile) => {
    if (phase !== 'play' || tile.matched || !run) return;
    if (tile.kind === 'target') {
      const w = words.find((x) => x.id === tile.wordId);
      if (w) speakTarget(wTarget(w, target), target);
    }
    if (!selected) { setSelected(tile.key); sfx.select(); return; }
    if (selected === tile.key) { setSelected(null); return; }
    const first = tilesRef.current.find((x) => x.key === selected);
    setSelected(null);
    if (!first) return;
    if (first.wordId === tile.wordId && first.kind !== tile.kind) {
      const n = myPairsRef.current + 1;
      juice.registerMatch({ perfect: n >= run.creatorPairs || n >= run.pairs });
      setTiles((ts) => ts.map((x) => (x.key === first.key || x.key === tile.key) ? { ...x, matched: true } : x));
      myPairsRef.current = n;
      setMyPairs(n);
      timelineRef.current.push([Date.now() - startedAtRef.current, n]);
      // ¿Ya superaste al retador? (su total era creatorPairs)
      if (n >= run.creatorPairs || n >= run.pairs) finish(true);
    } else {
      sfx.wrong();
      juice.registerMiss();
    }
  };

  const goHome = () => {
    track('ghost_cta_home');
    location.href = '/';
  };

  /* ---------- carga ---------- */
  if (phase === 'loading') {
    return (
      <div className="min-h-dvh bg-candy-sky flex items-center justify-center">
        <Elephant size={72} className="anim-float" />
      </div>
    );
  }

  /* ---------- reto no encontrado / caducado ---------- */
  if (phase === 'missing' || !run) {
    return (
      <div className="min-h-dvh bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={84} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-2xl text-candy-choco">{t('ghost.missing')}</h2>
          <p className="mt-2 text-sm font-semibold text-candy-choco/60">{t('ghost.missingHint')}</p>
          <button onClick={goHome}
            className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 text-lg flex items-center justify-center gap-2">
            <Home className="w-5 h-5" /> {t('ghost.playFree')}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- intro: "X te ha retado" ---------- */
  if (phase === 'intro') {
    return (
      <div className="min-h-dvh bg-candy-sky flex flex-col items-center justify-center px-6 py-8">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <div className="flex items-center justify-center gap-4">
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-pink to-candy-pinkdark flex items-center justify-center font-display font-extrabold text-white text-xl ring-4 ring-white shadow-lg">
              {run.creatorName.charAt(0).toUpperCase()}
            </span>
            <Swords className="w-8 h-8 text-candy-pink" />
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-blueberry to-blue-600 flex items-center justify-center font-display font-extrabold text-white text-xl ring-4 ring-white shadow-lg">
              {t('duel.youInitial')}
            </span>
          </div>
          <h2 className="mt-4 font-display font-extrabold text-3xl text-candy-choco">
            {t('ghost.challengedBy', { name: run.creatorName })}
          </h2>
          <p className="mt-2 text-sm font-semibold text-candy-choco/60">
            {flagOf(NATIVE_LANGS, run.nativeLang)} → {flagOf(TARGET_LANGS, target)}
            {' · '}{t('ghost.boardInfo', { n: run.pairs, score: run.creatorPairs })}
          </p>
          <p className="mt-1 text-xs font-bold text-candy-choco/40 flex items-center justify-center gap-1">
            <Users className="w-3.5 h-3.5" /> {t('ghost.plays', { n: run.plays })}
          </p>

          {run.attempts.length > 0 && (
            <div className="mt-4 rounded-2xl bg-sky-50 px-4 py-3 text-left">
              {run.attempts.map((a, i) => (
                <div key={i} className="flex items-center justify-between py-1 text-sm">
                  <span className="font-display font-bold text-candy-choco/80">
                    {i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'} {a.name}
                  </span>
                  <span className={`font-display font-extrabold ${a.won ? 'text-emerald-500' : 'text-candy-choco/40'}`}>
                    {a.won ? t('ghost.attemptWon') : `${a.pairs}/${run.pairs}`}
                  </span>
                </div>
              ))}
            </div>
          )}

          <label className="block mt-4 text-left">
            <span className="font-display font-bold text-xs text-candy-choco/70">{t('ghost.yourName')}</span>
            <input
              value={guestName}
              onChange={(e) => setGuestName(e.target.value)}
              maxLength={24}
              placeholder={t('ghost.namePlaceholder')}
              className="mt-1 w-full rounded-2xl border-2 border-slate-200 focus:border-candy-blueberry outline-none px-4 py-3 font-semibold text-candy-choco bg-white"
            />
          </label>
          <button onClick={accept} disabled={!guestName.trim()}
            className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2 disabled:opacity-50">
            <Zap className="w-5 h-5" /> {t('ghost.accept')}
          </button>
          <button onClick={goHome} className="mt-2 w-full py-2 font-display font-bold text-candy-choco/50 cursor-pointer">
            {t('ghost.playFree')}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- resultado ---------- */
  if (phase === 'end') {
    const elephantKey = won ? `elephant.lose.${Math.random() < 0.5 ? 1 : 2}` : `elephant.win.${Math.random() < 0.5 ? 1 : 2}`;
    return (
      <div className="min-h-dvh bg-candy-sky flex flex-col items-center justify-center px-6">
        <ComboJuiceOverlay events={juice.events} t={t} />
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={84} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-3xl text-candy-choco">
            {won ? t('ghost.youWon', { name: run.creatorName }) : t('ghost.youLost', { name: run.creatorName })}
          </h2>
          <p className="mt-1 text-sm font-semibold text-candy-choco/50 italic">{t(elephantKey)}</p>
          <p className="mt-3 font-display font-bold text-candy-choco/70 text-lg">
            {myPairsRef.current} — {run.creatorPairs}
          </p>
          {rank && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-candy-gold/15 px-4 py-1.5 font-display font-extrabold text-candy-gold">
              <Trophy className="w-4 h-4" /> {t('ghost.rank', { rank: rank.rank, count: rank.count })}
            </p>
          )}
          <button onClick={accept} data-testid="ghost-play-again"
            className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 py-3.5 text-lg flex items-center justify-center gap-2">
            <RotateCcw className="w-5 h-5" /> {t('ghost.playAgain')}
          </button>
          <button onClick={() => setShareOpen(true)}
            className="btn-candy mt-3 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2">
            <Swords className="w-5 h-5" /> {t('ghost.chain')}
          </button>
          <button onClick={goHome}
            className="btn-candy mt-3 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 text-lg flex items-center justify-center gap-2">
            <Home className="w-5 h-5" /> {t('ghost.playFree')}
          </button>
        </div>
        {shareOpen && (
          <GhostShareModal
            initialName={guestName.trim()}
            payload={{
              level: run.level,
              seed: Number(run.seed),
              pairs: run.pairs,
              creatorPairs: myPairsRef.current,
              timeline: timelineRef.current,
              durationMs: Math.max(1000, Date.now() - startedAtRef.current),
              nativeLang: run.nativeLang,
              targetLang: run.targetLang,
            }}
            onClose={() => setShareOpen(false)}
          />
        )}
      </div>
    );
  }

  /* ---------- tablero ---------- */
  return (
    <div className="min-h-dvh bg-candy-sky flex flex-col">
      <ComboJuiceOverlay events={juice.events} t={t} />
      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <div className="card-float flex items-center gap-2 px-3 py-2">
          <span className="font-display font-extrabold text-candy-choco truncate">
            {t('ghost.vsTitle', { name: run.creatorName })}
          </span>
          <span className="ml-auto font-display font-bold text-sm text-candy-choco tabular-nums">
            {myPairs}/{run.pairs}
          </span>
        </div>

        {/* Panel del fantasma */}
        <div className="card-float mt-2 px-3 py-2.5" data-testid="ghost-rival-panel">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-gradient-to-br from-candy-pink to-candy-pinkdark flex items-center justify-center font-display font-extrabold text-white text-sm ring-2 ring-white shadow">
              {run.creatorName.charAt(0).toUpperCase()}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline">
                <span className="font-display font-bold text-xs text-candy-choco/70 truncate">{run.creatorName}</span>
                <span className="font-display font-extrabold text-xs text-candy-pink tabular-nums" data-testid="ghost-rival-pairs">
                  {ghostPairs}/{run.creatorPairs}
                </span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-candy-pink to-candy-orange transition-all duration-300"
                  style={{ width: `${run.creatorPairs > 0 ? (ghostPairs / run.creatorPairs) * 100 : 0}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tablero (idéntico al del retador) */}
      <div className="mx-auto w-full max-w-md px-3 mt-2 flex-1 pb-8">
        <div className="grid grid-cols-4 gap-2" data-testid="ghost-board">
          {tiles.map((tile) => {
            const w = words.find((x) => x.id === tile.wordId)!;
            return (
              <button key={tile.key} data-word-id={tile.wordId} data-kind={tile.kind}
                onClick={() => tapTile(tile)}
                disabled={tile.matched}
                aria-label={tile.kind === 'target' ? wTarget(w, target) : wMeaning(w, guestNative)}
                className={`relative aspect-[3/4] rounded-2xl p-1.5 flex flex-col items-center justify-center text-center transition-all duration-150 tile-3d outline-none ${
                  tile.matched
                    ? 'opacity-0 scale-75 pointer-events-none'
                    : selected === tile.key
                      ? 'bg-gradient-to-b from-candy-gold to-candy-orange text-white ring-4 ring-candy-gold/40'
                      : tile.kind === 'target'
                        ? 'bg-white text-candy-choco'
                        : 'bg-gradient-to-b from-sky-50 to-blue-100 text-candy-choco'
                } cursor-pointer active:scale-95`}>
                {tile.kind === 'target' ? (
                  <>
                    <span className={`font-display font-extrabold leading-tight ${isZh ? 'text-xl' : 'text-sm'}`}>
                      {wTarget(w, target)}
                    </span>
                    {isZh && run.level <= 50 && <Pinyin pinyin={w.pinyin} tones={w.tones} className="mt-0.5 text-[10px]" />}
                  </>
                ) : (
                  <span className="font-display font-bold leading-tight text-[13px]">
                    {wMeaning(w, guestNative)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
