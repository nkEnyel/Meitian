import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Timer, Footprints, Lightbulb, Hammer, Star, Gift, Gamepad2, Volume2, Play, Check, Swords, Crown, Shield, Eye, Lock, Target, CalendarDays } from 'lucide-react';
import Pearl from '../components/Pearl';
import ThemeIcon from '../components/ThemeIcon';
import { hskOfLevel, ALBUM_ITEMS, BOOSTER_UNLOCK } from '../game/levels';
import { cleanObjectivePrize } from '../game/objective';
import { rustClass, rustLevel } from '../game/rusted';
import { normalizeWeeklyEvent, WEEKLY_GOAL } from '../game/events';
import { adaptiveLevelConfig, antiFrustrationAction, shouldGrantFreeBooster, ADAPTIVE } from '../game/adaptive';
import { BOND, bondTier } from '../game/pets';
import { PetAvatar } from '../components/PetCompanion';
import { ALL_WORDS, getWord, wMeaning, wTarget, wordsForHsk, type Word } from '../data/vocabulary';
import { useGame } from '../lib/store';
import { speakTarget, sfx } from '../lib/audio';
import { track } from '../lib/analytics';
import { useAds } from '../lib/ads';
import { useI18n, targetCode } from '../i18n';
import Pinyin from '../components/Pinyin';
import Particles from '../components/Particles';
import Elephant from '../components/Elephant';
import Modal from '../components/Modal';
import ComboJuiceOverlay, { useComboJuice } from '../components/ComboJuiceOverlay';

interface Tile {
  key: string;
  wordId: string;
  kind: 'hanzi' | 'es';
  matched: boolean;
  frozen: number;
  chained: number;
  trap?: boolean;   // Ficha Trampa (boss): señuelo sin pareja
}

type Phase = 'intro' | 'play' | 'win' | 'lose';

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ficha de significado: UN solo color consistente (blanco = palabra a aprender).
 *  Antes había 6 pasteles por palabra que no significaban nada y confundían. */
const NATIVE_TILE = 'from-sky-100 to-blue-100';

/** Economía de niveles difíciles: precios en Perlas de Sabiduría. */
const REVIVE_COST = 50;           // revivir en Boss/Desafío sin ver video
const TACTICAL_PRICE = { hammer: 30, reveal: 40, shield: 40, time: 30 } as const;
const REVIVE_TIME_BONUS = 30;     // segundos extra al revivir en modo tiempo
const REVIVE_MOVES_BONUS = 6;     // jugadas extra al revivir en modo movimientos
type TacticalItem = keyof typeof TACTICAL_PRICE;

export default function MatchGame({ level, onExit }: { level: number; onExit: (won: boolean) => void }) {
  const { state, completeLevel, addToLibrary, useBooster, spendHeart, addBooster, addCoins, addHearts, spendCoins, registerError, registerCorrect, registerWeeklyMatches, recordLevelResult, registerFirstTry, markBossSeen, addBond } = useGame();
  const { lang, t } = useI18n();
  const juice = useComboJuice();
  const ads = useAds();
  // Repaso inteligente: errores acumulados + palabras complicadas tienen prioridad en el tablero
  const priorityIds = useMemo(
    () => [...Object.keys(state.errors), ...state.tricky.filter((id) => !(id in state.errors))],
    [state.errors, state.tricky],
  );
  // §8 Dificultad Adaptativa: config del nivel + vocabulario según el perfil de
  // habilidad del jugador (si el flag A/B la desactiva, es levelConfig puro).
  const cfg = useMemo(() => adaptiveLevelConfig(level, priorityIds, {
    step: state.adaptive.step,
    reviewIds: priorityIds,
    wordDiff: state.wordDiff,
    seenIds: state.library,
    failsOnLevel: state.adaptive.failsOnLevel,
    lastPlayedAt: state.adaptive.lastPlayedAt,
  }), [level, priorityIds, state.adaptive.step, state.wordDiff, state.library, state.adaptive.failsOnLevel, state.adaptive.lastPlayedAt]);
  // Regla de pinyin: visible niveles 1-50; a partir del 51 se lee solo el carácter (Hanzi)
  const showPinyin = level <= 50;
  // Idioma a aprender: chino (hanzi+pinyin) u otro (palabra traducida)
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';

  /* ---------- Desafío al Elefante (cada 10 niveles) ----------
   * Duelo contra la mascota con las palabras falladas/complicadas del Repaso
   * Inteligente; si no hay errores pendientes, vocabulario avanzado de bonus. */
  const challengePool = useMemo((): { words: Word[]; fromReview: boolean } | null => {
    if (!cfg.challenge) return null;
    const review = priorityIds
      .map((id) => ALL_WORDS.find((w) => w.id === id))
      .filter((w): w is Word => !!w);
    const picked: Word[] = [];
    if (review.length > 0) {
      const rot = level % review.length;
      for (let k = 0; k < Math.min(cfg.pairs, review.length); k++) picked.push(review[(rot + k) % review.length]);
    }
    const missing = cfg.pairs - picked.length;
    if (missing > 0) {
      const bonus = wordsForHsk(Math.min(5, hskOfLevel(level) + 1)).filter((w) => !picked.some((p) => p.id === w.id));
      const start = (level * 5) % Math.max(1, bonus.length);
      for (let k = 0; k < missing && bonus.length > 0; k++) picked.push(bonus[(start + k) % bonus.length]);
    }
    return { words: picked, fromReview: review.length > 0 };
  }, [cfg.challenge, cfg.pairs, priorityIds, level]);

  const boardWords = challengePool?.words ?? cfg.words;

  const buildBoard = useCallback((): Tile[] => {
    const tiles: Tile[] = boardWords.flatMap((w) => [
      { key: `${w.id}-h`, wordId: w.id, kind: 'hanzi' as const, matched: false, frozen: 0, chained: 0 },
      { key: `${w.id}-e`, wordId: w.id, kind: 'es' as const, matched: false, frozen: 0, chained: 0 },
    ]);
    // Boss "Fichas Trampa": señuelos sin pareja que castigan al tocarlos
    if (cfg.traps > 0) {
      const decoys = ALL_WORDS.filter((w) => !boardWords.some((b) => b.id === w.id));
      const start = (level * 7) % decoys.length;
      for (let i = 0; i < cfg.traps; i++) {
        const d = decoys[(start + i * 13) % decoys.length];
        tiles.push({ key: `trap-${i}`, wordId: d.id, kind: 'es', matched: false, frozen: 0, chained: 0, trap: true });
      }
    }
    const mixed = shuffled(tiles);
    // obstáculos sobre posiciones aleatorias
    const idxs = shuffled(mixed.map((_, i) => i));
    idxs.slice(0, cfg.frozen).forEach((i) => { mixed[i].frozen = 1; });
    idxs.slice(cfg.frozen, cfg.frozen + cfg.chained).forEach((i) => { mixed[i].chained = 2; });
    return mixed;
  }, [cfg, boardWords, level]);

  const [tiles, setTiles] = useState<Tile[]>(buildBoard);
  const [selected, setSelected] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [movesLeft, setMovesLeft] = useState(cfg.movesLimit);
  const [timeLeft, setTimeLeft] = useState(cfg.timeLimit);
  const [shakeKeys, setShakeKeys] = useState<string[]>([]);
  const [hintKeys, setHintKeys] = useState<string[]>([]);
  const [revealed, setRevealed] = useState<string[]>([]); // Boss "Palabras Ocultas": traducciones ya reveladas
  const [bursts, setBursts] = useState<Record<string, number>>({});
  const [hammerArmed, setHammerArmed] = useState(false);
  const [starsWon, setStarsWon] = useState(0);
  const [coinsWon, setCoinsWon] = useState(0);
  const [doubled, setDoubled] = useState(false); // recompensa ×2 ya reclamada
  const [doubling, setDoubling] = useState(false);
  const [newAlbum, setNewAlbum] = useState<string | null>(null);
  /* Monetización de niveles difíciles: boosters tácticos comprados en el intro
   * del Boss y revivir tras la derrota (video recompensado, perlas o Premium). */
  const [tactical, setTactical] = useState<TacticalItem[]>([]);
  const [revived, setRevived] = useState(false);
  const [reviving, setReviving] = useState(false);
  const heartSpent = useRef(false);
  const loseTimer = useRef<number | null>(null); // derrota programada: se cancela al revivir
  const tilesRef = useRef(tiles);
  tilesRef.current = tiles;
  // §8.1: estadísticas del intento para el perfil de habilidad (tasa de aciertos,
  // velocidad relativa, persistencia si reintenta un nivel fallado antes)
  const statsRef = useRef({ attempts: 0, hits: 0, failedWords: new Set<string>(), boosters: false });
  const retriedRef = useRef((state.adaptive.failsOnLevel[level] ?? 0) > 0);
  // Objetivo con premio: nivel superado SIN boosters = perlas extra.
  // cleanLevelsRef lee el estado limpio ANTES de esta victoria (1ª vez = premio grande).
  const cleanLevelsRef = useRef(state.cleanLevels);
  cleanLevelsRef.current = state.cleanLevels;
  const [objectiveLost, setObjectiveLost] = useState(false);
  const [weeklyPrize, setWeeklyPrize] = useState(0);
  const [objectivePrize, setObjectivePrize] = useState(0);
  const objectiveShown = cleanObjectivePrize(cfg.pairs, !state.cleanLevels[level]);
  // Reto semanal vigente (rotación determinista por semana ISO)
  const weekly = normalizeWeeklyEvent(state.weeklyEvent);
  const weeklyDone = weekly.count >= WEEKLY_GOAL;
  // §8.5: booster anti-frustración regalado en esta sesión de derrota
  const [freeBooster, setFreeBooster] = useState<string | null>(null);
  const [suggestReview, setSuggestReview] = useState(false);

  // ---------- Tutorial guiado (stages 1-5, solo la primera vez) ----------
  const tutorial = level <= 5 && level === state.maxLevel ? level : 0;
  const [tutStep, setTutStep] = useState(0);
  const [boardLocked, setBoardLocked] = useState(false);
  const boosterGranted = useRef(false);

  useEffect(() => {
    if (phase === 'play' && !boosterGranted.current) {
      boosterGranted.current = true;
      if (tutorial === 3) { addBooster('hint', 1); setBoardLocked(true); }
      if (tutorial === 5) { addBooster('hammer', 1); setBoardLocked(true); }
    }
  }, [phase, tutorial, addBooster]);

  const matchedPairs = tiles.filter((t) => t.matched && t.kind === 'hanzi').length;

  // ---------- temporizador ----------
  useEffect(() => {
    if (phase !== 'play' || cfg.mode !== 'time') return;
    const tmr = setInterval(() => {
      setTimeLeft((s) => {
        if (s <= 1) { clearInterval(tmr); return 0; }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(tmr);
  }, [phase, cfg.mode]);

  useEffect(() => {
    if (phase === 'play' && cfg.mode === 'time' && timeLeft === 0 && matchedPairs < cfg.pairs) {
      doLose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, phase]);

  // ---------- victoria / derrota ----------
  // Telemetría Fase 3: duración real del intento (desde que entra en juego).
  const playStartTs = useRef<number>(Date.now());
  const playSeconds = () => Math.round((Date.now() - playStartTs.current) / 1000);

  const doWin = useCallback(() => {
    const ratio = cfg.mode === 'moves' ? movesLeft / cfg.movesLimit : timeLeft / cfg.timeLimit;
    const stars = ratio >= 0.45 ? 3 : ratio >= 0.2 ? 2 : 1;
    setStarsWon(stars);
    const coins = 15 + stars * 10 + Math.min(level, 30);
    setCoinsWon(coins);
    // Álbum de Acuarelas: una ilustración nueva cada 25 niveles superados
    const albumId = ALBUM_ITEMS.find((a) => a.unlockAt === level)?.id;
    if (albumId) setNewAlbum(albumId);
    completeLevel(level, stars, coins, albumId, { boostersUsed: statsRef.current.boosters });
    // Objetivo con premio: victoria limpia → perlas extra (el premio grande solo
    // la primera vez que el nivel se supera limpio; rejuegos = premio fijo).
    if (!statsRef.current.boosters) {
      const prize = cleanObjectivePrize(cfg.pairs, !cleanLevelsRef.current[level]);
      addCoins(prize);
      setObjectivePrize(prize);
      track('objective_claimed', { level, prize, first: !cleanLevelsRef.current[level] });
    } else {
      setObjectivePrize(0);
    }
    // Parte IV §6: ronda perfecta (sin fallos) = +10 de vínculo con la mascota
    if (statsRef.current.failedWords.size === 0) addBond(BOND.PERFECT_RUN);
    recordLevelResult({
      level, won: true, pairs: cfg.pairs,
      hits: statsRef.current.hits, attempts: statsRef.current.attempts,
      seconds: playSeconds(), retried: retriedRef.current,
      boostersUsed: statsRef.current.boosters,
    });
    // §9: errores_por_nivel en el evento de victoria
    track('level_win', { level, stars, secs: playSeconds(), boss: cfg.boss ?? undefined, errors: statsRef.current.failedWords.size, boosters: statsRef.current.boosters });
    sfx.win();
    setPhase('win');
  }, [cfg, movesLeft, timeLeft, level, completeLevel, recordLevelResult, addBond, addCoins]);

  const doLose = useCallback(() => {
    if (!heartSpent.current) { spendHeart(); heartSpent.current = true; }
    recordLevelResult({
      level, won: false, pairs: cfg.pairs,
      hits: statsRef.current.hits, attempts: statsRef.current.attempts,
      seconds: playSeconds(), retried: retriedRef.current,
      boostersUsed: statsRef.current.boosters,
    });
    track('level_lose', { level, secs: playSeconds(), boss: cfg.boss ?? undefined, errors: statsRef.current.failedWords.size, boosters: statsRef.current.boosters });
    // §8.5 Anti-frustración: el fallo ya quedó registrado en el store
    const fails = (state.adaptive.failsOnLevel[level] ?? 0) + 1;
    if (shouldGrantFreeBooster(fails)) {
      const b = ADAPTIVE.antiFrustration.freeBooster as 'fan' | 'hint' | 'hammer';
      addBooster(b, 1);
      setFreeBooster(b);
      track('booster_used', { type: b, level, origin: 'antifrustracion' });
    }
    if (antiFrustrationAction(fails) === 'suggestReview') setSuggestReview(true);
    sfx.lose();
    setPhase('lose');
  }, [spendHeart, level, cfg, recordLevelResult, state.adaptive.failsOnLevel, addBooster]);

  // ---------- bonus ×2 post-stage (video recompensado) ----------
  const claimDouble = async () => {
    if (doubled || doubling) return;
    setDoubling(true);
    const earned = await ads.rewarded(t('ad.rewardCoins', { n: coinsWon }));
    setDoubling(false);
    if (earned) {
      addCoins(coinsWon); // duplica la recompensa del nivel
      setDoubled(true);
      sfx.coin();
    }
  };

  // ---------- boosters tácticos (tienda previa al Boss Stage, en perlas) ----------
  const buyTactical = (item: TacticalItem) => {
    if (tactical.includes(item) || !spendCoins(TACTICAL_PRICE[item])) return;
    sfx.coin();
    setTactical((t) => [...t, item]);
    markBooster(item, 'tactico'); // §8.7: los objetos tácticos también son boosters
    if (item === 'hammer') addBooster('hammer', 1);                       // Martillo anti-hielo
    if (item === 'time') setTimeLeft((s) => s + 15);                      // Cronómetro extra
    if (item === 'reveal') {                                              // Revelador de Ocultas
      setRevealed(tilesRef.current.filter((x) => x.kind === 'es' && !x.trap).map((x) => x.key));
    }
    // 'shield' se consulta en tapTile: los señuelos quedan desenmascarados y sin castigo
  };

  // ---------- revivir tras perder un Boss / Desafío ----------
  const revive = async (mode: 'video' | 'pearls' | 'free') => {
    if (revived || reviving) return;
    setReviving(true);
    let ok = true;
    if (mode === 'video') ok = await ads.rewarded(t('lose.reviveVideo'));
    if (mode === 'pearls') ok = spendCoins(REVIVE_COST);
    setReviving(false);
    if (!ok) return;
    if (loseTimer.current) { clearTimeout(loseTimer.current); loseTimer.current = null; } // anula derrotas programadas
    addHearts(1); // repone el corazón perdido en la derrota
    if (cfg.mode === 'time') setTimeLeft((s) => s + REVIVE_TIME_BONUS);
    else setMovesLeft((m) => m + REVIVE_MOVES_BONUS);
    setRevived(true);
    sfx.coin();
    setPhase('play');
  };

  // ---------- agrietar obstáculos adyacentes ----------
  const crackAdjacent = useCallback((current: Tile[], keys: string[]): Tile[] => {
    const cols = cfg.cols;
    const adjacent = new Set<number>();
    keys.map((key) => current.findIndex((t) => t.key === key)).forEach((p) => {
      const r = Math.floor(p / cols), c = p % cols;
      [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].forEach(([rr, cc]) => {
        if (rr >= 0 && cc >= 0 && cc < cols) adjacent.add(rr * cols + cc);
      });
    });
    let cracked = false;
    const next = current.map((t, i) => {
      if (!adjacent.has(i) || t.matched) return t;
      if (t.frozen > 0) { cracked = true; return { ...t, frozen: t.frozen - 1 }; }
      if (t.chained > 0) { cracked = true; return { ...t, chained: t.chained - 1 }; }
      return t;
    });
    if (cracked) sfx.crack();
    return next;
  }, [cfg.cols]);

  // ---------- lógica de toque ----------
  const tapTile = (key: string) => {
    if (phase !== 'play') return;
    const tile = tilesRef.current.find((t) => t.key === key);
    if (!tile || tile.matched) return;

    // Modo martillo: rompe la ficha elegida y su pareja
    if (hammerArmed) {
      const partnerKey = `${tile.wordId}-${tile.kind === 'hanzi' ? 'e' : 'h'}`;
      sfx.hammer();
      const hanziWillMatch = tilesRef.current.some((t) => t.wordId === tile.wordId && t.kind === 'hanzi' && !t.matched);
      const willFinish = hanziWillMatch
        && tilesRef.current.filter((t) => t.matched && t.kind === 'hanzi').length + 1 === cfg.pairs;
      if (willFinish) juice.showPerfect();
      setBursts((b) => ({ ...b, [key]: (b[key] ?? 0) + 1, [partnerKey]: (b[partnerKey] ?? 0) + 1 }));
      // TC-FIX-001: el martillo también apaga la pista del par destruido
      setHintKeys((ks) => ks.filter((k) => !k.startsWith(`${tile.wordId}-`)));
      setTiles((ts) => {
        const next = ts.map((t) =>
          t.wordId === tile.wordId ? { ...t, matched: true, frozen: 0, chained: 0 } : t,
        );
        const cracked = crackAdjacent(next, [key, partnerKey]);
        // Bug v22: el martillo también puede cerrar el tablero → misma comprobación
        // de victoria que en el emparejamiento normal.
        if (cracked.filter((t) => t.matched && t.kind === 'hanzi').length === cfg.pairs) {
          setTimeout(doWin, 600);
        }
        return cracked;
      });
      addToLibrary([tile.wordId]);
      setHammerArmed(false);
      setSelected(null);
      if (tutorial === 5) setBoardLocked(false); // tutorial: martillo usado
      return;
    }

    if (boardLocked) return; // tutorial fuerza usar primero el comodín

    if (tile.frozen > 0 || tile.chained > 0) {
      setShakeKeys([key]);
      setTimeout(() => setShakeKeys([]), 450);
      sfx.wrong();
      return;
    }

    // Ficha Trampa (boss): señuelo sin pareja → castigo de tiempo/jugada
    // (el Escudo anti-trampas lo neutraliza y desenmascara el señuelo)
    if (tile.trap) {
      if (tactical.includes('shield')) {
        sfx.select();
        setShakeKeys([key]);
        setTimeout(() => setShakeKeys([]), 300);
        return;
      }
      sfx.wrong();
      juice.registerMiss();
      registerError(tile.wordId); // te la coló: la palabra señuelo pasa al repaso
      statsRef.current.failedWords.add(tile.wordId);
      setShakeKeys([key]);
      setTimeout(() => setShakeKeys([]), 450);
      if (cfg.mode === 'time') setTimeLeft((s) => Math.max(0, s - 3));
      else setMovesLeft((m) => Math.max(0, m - 1));
      setSelected(null);
      return;
    }

    // Boss "Palabras Ocultas": el primer toque solo revela la traducción
    if (cfg.hiddenMeanings && tile.kind === 'es' && !revealed.includes(key)) {
      sfx.select();
      setRevealed((r) => [...r, key]);
      return;
    }

    const word = getWord(tile.wordId);
    if (tile.kind === 'hanzi') {
      speakTarget(wTarget(word, target), target); // audio SOLO en la ficha del idioma de destino
      if (tutorial === 1 && tutStep === 0) setTutStep(1);
    }

    if (selected === key) { setSelected(null); return; }

    const sel = selected ? tilesRef.current.find((t) => t.key === selected) : null;

    // Primera selección o cambio de selección dentro del mismo tipo
    if (!sel || sel.kind === tile.kind) {
      setSelected(key);
      sfx.select();
      return;
    }

    // Intento de pareja (cuesta 1 jugada en modo movimientos)
    const hanziKey = tile.kind === 'hanzi' ? key : sel.key;
    const esKey = tile.kind === 'es' ? key : sel.key;

    if (cfg.mode === 'moves') {
      const left = movesLeft - 1;
      setMovesLeft(left);
      if (left <= 0 && tile.wordId !== sel.wordId) {
        registerError(tile.wordId);
        registerError(sel.wordId);
        juice.registerMiss();
        statsRef.current.attempts += 1;
        statsRef.current.failedWords.add(tile.wordId);
        statsRef.current.failedWords.add(sel.wordId);
        setSelected(null);
        setShakeKeys([hanziKey, esKey]);
        loseTimer.current = window.setTimeout(() => { setShakeKeys([]); doLose(); }, 500);
        return;
      }
    }

    if (tile.wordId === sel.wordId) {
      const finishing = tilesRef.current.filter((t) => t.matched && t.kind === 'hanzi').length + 1 === cfg.pairs;
      juice.registerMatch({ perfect: finishing });
      registerCorrect(tile.wordId); // acierto: redime un fallo pendiente del repaso
      statsRef.current.attempts += 1;
      statsRef.current.hits += 1;
      // §8.2: acierto a la primera (sin fallos previos de esta palabra en el nivel)
      if (!statsRef.current.failedWords.has(tile.wordId)) registerFirstTry(tile.wordId);
      if (tutorial === 1 && tutStep === 1) setTutStep(2);
      setBursts((b) => ({ ...b, [hanziKey]: (b[hanziKey] ?? 0) + 1, [esKey]: (b[esKey] ?? 0) + 1 }));
      addToLibrary([tile.wordId]);
      // Reto semanal: suma si la palabra es del tema de la semana
      const wPrize = registerWeeklyMatches([tile.wordId]);
      if (wPrize > 0) {
        addCoins(wPrize);
        setWeeklyPrize(wPrize);
        sfx.coin();
      }
      // TC-FIX-001: el resaltado de la pista se apaga cuando el par se completa
      setHintKeys((ks) => ks.filter((k) => !k.startsWith(`${tile.wordId}-`)));
      setTiles((ts) => {
        const next = ts.map((t) => (t.key === hanziKey || t.key === esKey ? { ...t, matched: true } : t));
        const cracked = crackAdjacent(next, [hanziKey, esKey]);
        if (cracked.filter((t) => t.matched && t.kind === 'hanzi').length === cfg.pairs) {
          setTimeout(doWin, 600);
        }
        return cracked;
      });
    } else {
      sfx.wrong();
      juice.registerMiss();
      // Fallo de pareja: ambas palabras pasan a la Biblioteca de Repaso
      registerError(tile.wordId);
      registerError(sel.wordId);
      statsRef.current.attempts += 1;
      statsRef.current.failedWords.add(tile.wordId);
      statsRef.current.failedWords.add(sel.wordId);
      setShakeKeys([hanziKey, esKey]);
      setTimeout(() => setShakeKeys([]), 450);
    }
    setSelected(null);
  };

  // ---------- boosters ----------
  // §8.7/§9: todo uso de booster marca el intento (excluido de las métricas de
  // habilidad) y emite evento de tasa de uso.
  const markBooster = (type: string, origin: string) => {
    statsRef.current.boosters = true;
    setObjectiveLost(true); // el Objetivo con premio se pierde en caliente (HUD)
    track('booster_used', { type, level, origin });
  };

  const useFan = () => {
    if (phase !== 'play' || !useBooster('fan')) return;
    markBooster('fan', 'inventario');
    sfx.shuffle();
    setTiles((ts) => {
      const unmatchedIdx = ts.map((t, i) => (t.matched ? -1 : i)).filter((i) => i >= 0);
      const shuffledIdx = shuffled(unmatchedIdx);
      const next = [...ts];
      unmatchedIdx.forEach((pos, i) => { next[shuffledIdx[i]] = ts[pos]; });
      return next;
    });
    setSelected(null);
  };

  const useHint = () => {
    if (phase !== 'play') return;
    // TC-FIX-001: la pista resuelve el par por IDENTIDAD (wordId) leyendo el
    // estado actual del tablero; nunca posiciones cacheadas. Señala fichas
    // congeladas/encadenadas igualmente (informa, no desbloquea).
    const ts = tilesRef.current;
    const hanziTiles = ts.filter((t) => !t.matched && t.kind === 'hanzi');
    const ordered = [
      ...hanziTiles.filter((t) => t.frozen === 0 && t.chained === 0),
      ...hanziTiles.filter((t) => t.frozen > 0 || t.chained > 0),
    ];
    let pair: [Tile, Tile] | null = null;
    for (const h of ordered) {
      const partner = ts.find((t) => !t.matched && !t.trap && t.kind !== 'hanzi' && t.wordId === h.wordId);
      if (partner) { pair = [h, partner]; break; }
    }
    if (!pair) return; // no hay par completo visible: NO consumir el booster
    if (!useBooster('hint')) return;
    markBooster('hint', 'inventario');
    if (tutorial === 3) { setBoardLocked(false); setTutStep(1); }
    sfx.select();
    setHintKeys([pair[0].key, pair[1].key]);
    setTimeout(() => setHintKeys([]), 2400); // dos pulsos completos del anillo
  };

  const armHammer = () => {
    if (phase !== 'play' || hammerArmed || !useBooster('hammer')) return;
    markBooster('hammer', 'inventario');
    sfx.select();
    setHammerArmed(true);
  };

  const wordOf = (t: Tile): Word => getWord(t.wordId);

  return (
    <div className="min-h-dvh bg-candy-sky flex flex-col">
      {/* HUD superior */}
      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <div className="card-float flex items-center gap-2 px-3 py-2">
          <button onClick={() => {
            // Telemetría Fase 3: abandono a mitad de intento (clave en Boss Stages).
            if (phase === 'play') track('level_abandon', { level, secs: playSeconds(), boss: cfg.boss ?? undefined });
            onExit(false);
          }} aria-label={t('match.toMap')}
            className="w-11 h-11 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco">{t('map.level', { n: level })}</span>
          <div className="ml-auto flex items-center gap-2">
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 font-display font-bold text-sm ${
              cfg.mode === 'time' ? 'bg-blue-50 text-blue-600' : 'bg-slate-50 text-slate-600'
            }`}>
              {cfg.mode === 'time' ? <Timer className="w-4 h-4" /> : <Footprints className="w-4 h-4" />}
              <span className="tabular-nums">{cfg.mode === 'time' ? `${timeLeft}s` : movesLeft}</span>
            </span>
            <span className="rounded-full bg-slate-50 px-3 py-1.5 font-display font-bold text-sm text-candy-choco tabular-nums">
              {matchedPairs}/{cfg.pairs}
            </span>
          </div>
        </div>

        {/* Objetivo con premio: visible en caliente; se pierde al usar un booster */}
        <div data-testid="objective-hud"
          className={`card-float mt-2 flex items-center gap-2 px-3 py-1.5 transition-opacity ${objectiveLost ? 'opacity-50' : ''}`}>
          <Target className={`w-4 h-4 shrink-0 ${objectiveLost ? 'text-candy-choco/40' : 'text-candy-pink'}`} />
          <span className={`font-display font-bold text-xs ${objectiveLost ? 'text-candy-choco/45 line-through' : 'text-candy-choco/75'}`}>
            {objectiveLost ? t('match.objective.lost') : t('match.objective.hud')}
          </span>
          {!objectiveLost && (
            <span className="ml-auto flex items-center gap-1 font-display font-extrabold text-xs text-candy-gold">
              <Pearl className="w-3.5 h-3.5" /> +{objectiveShown}
            </span>
          )}
        </div>

        {/* Reto semanal: progreso del tema de la semana */}
        <div data-testid="weekly-hud"
          className={`card-float mt-2 flex items-center gap-2 px-3 py-1.5 ${weeklyDone ? 'opacity-70' : ''}`}>
          <CalendarDays className={`w-4 h-4 shrink-0 ${weeklyDone ? 'text-candy-mintdark' : 'text-candy-blueberry'}`} />
          <span className={`font-display font-bold text-xs ${weeklyDone ? 'text-candy-mintdark' : 'text-candy-choco/75'}`}>
            {t(`event.topic.${weekly.topic}`)}
          </span>
          <span className="ml-auto flex items-center gap-1 font-display font-extrabold text-xs text-candy-blueberry tabular-nums">
            {weeklyDone ? <Check className="w-3.5 h-3.5" /> : null}
            {weekly.count}/{WEEKLY_GOAL}
          </span>
        </div>
      </div>

      {/* Tablero */}
      <div className="flex-1 mx-auto w-full max-w-md px-3 py-4 flex items-center">
        <div
          className="grid gap-2 w-full"
          style={{ gridTemplateColumns: `repeat(${cfg.cols}, minmax(0,1fr))` }}
        >
          {tiles.map((tile) => {
            const w = wordOf(tile);
            const isSel = selected === tile.key;
            const covered = cfg.hiddenMeanings && tile.kind === 'es' && !tile.trap && !revealed.includes(tile.key);
            // Fichas oxidadas: palabra con fallos pendientes en el Repaso (SRS visible)
            const rust = rustLevel(tile.wordId, state.errors);
            return (
              <button
                key={tile.key}
                onClick={() => tapTile(tile.key)}
                disabled={tile.matched}
                aria-label={covered ? '?' : tile.kind === 'hanzi' ? wTarget(w, target) : wMeaning(w, lang)}
                data-testid={rust > 0 ? `tile-rust-${rust}` : undefined}
                className={`relative aspect-[3/4] rounded-2xl font-bold transition-all duration-200 ${
                  tile.matched
                    ? 'scale-0 opacity-0 pointer-events-none'
                    : isSel
                      ? 'scale-105 ring-4 ring-candy-gold bg-gradient-to-b from-candy-gold to-candy-orange text-white tile-3d match-tile match-tile-sel'
                      : tile.kind === 'hanzi'
                        ? `bg-white tile-3d match-tile cursor-pointer active:scale-95 ${rustClass(rust)}`
                        : `bg-gradient-to-b ${NATIVE_TILE} tile-3d match-tile match-tile-native cursor-pointer active:scale-95 ${rustClass(rust)}`
                } outline-none ${shakeKeys.includes(tile.key) ? 'anim-shake' : ''} ${hintKeys.includes(tile.key) ? 'anim-hint' : ''} ${
                  hammerArmed && !tile.matched ? 'ring-2 ring-candy-pink/60 cursor-crosshair' : ''
                } ${tile.trap && tactical.includes('shield') ? 'ring-2 ring-rose-400/80' : ''}`}
              >
                <Particles burstKey={bursts[tile.key] ?? 0} />
                {/* Óxido SRS: veladura marrón que crece con los fallos
                    pendientes; capa hija para no pelear con el fondo del tema */}
                {rust > 0 && !tile.matched && !isSel && (
                  <span aria-hidden
                    className={`rust-overlay rust-${rust} absolute inset-0 rounded-2xl pointer-events-none z-[5]`} />
                )}
                {/* TC-FIX-001: anillo de pista como capa hija (sobrevive a
                    animaciones/overlays y repinta fiable en WebView) */}
                {hintKeys.includes(tile.key) && !tile.matched && (
                  <span aria-hidden
                    className="hint-ring absolute -inset-1 rounded-[1.2rem] border-4 border-blue-500 bg-blue-400/25 pointer-events-none z-20" />
                )}
                {tile.trap && tactical.includes('shield') && (
                  <span className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-rose-400 flex items-center justify-center z-10">
                    <Shield className="w-2.5 h-2.5 text-white fill-white/40" />
                  </span>
                )}
                {tile.kind === 'hanzi' ? (
                  isZh ? (
                    <span className="flex flex-col items-center justify-center h-full px-0.5">
                      <span className={`font-display font-extrabold ${cfg.cols >= 6 ? 'text-xl' : 'text-2xl'} ${isSel ? 'text-white' : 'text-candy-choco'}`}>
                        {w.hanzi}
                      </span>
                      {showPinyin && <Pinyin pinyin={w.pinyin} tones={w.tones} className={cfg.cols >= 6 ? 'text-[9px]' : 'text-[11px]'} />}
                      <Volume2 className={`w-3 h-3 mt-0.5 ${isSel ? 'text-white/80' : 'text-candy-choco/25'}`} />
                    </span>
                  ) : (
                    <span className="flex flex-col items-center justify-center h-full px-1">
                      <span className={`font-display font-extrabold text-center leading-tight ${cfg.cols >= 6 ? 'text-[11px]' : 'text-[13px]'} ${isSel ? 'text-white' : 'text-candy-choco'}`}>
                        {wTarget(w, target)}
                      </span>
                      <Volume2 className={`w-3 h-3 mt-1 ${isSel ? 'text-white/80' : 'text-candy-choco/25'}`} />
                    </span>
                  )
                ) : covered ? (
                  <span className="flex items-center justify-center h-full">
                    <span className={`font-display font-extrabold ${isSel ? 'text-white' : 'text-candy-choco/50'} ${cfg.cols >= 6 ? 'text-xl' : 'text-2xl'}`}>?</span>
                  </span>
                ) : (
                  <span className={`flex items-center justify-center h-full px-1 text-center leading-tight ${cfg.cols >= 6 ? 'text-[10px]' : 'text-[12px]'} font-display font-bold ${
                    isSel ? 'text-white' : 'text-candy-choco/80'
                  }`}>
                    {wMeaning(w, lang)}
                  </span>
                )}

                {/* Obstáculos */}
                {tile.frozen > 0 && (
                  <span className="absolute inset-0 rounded-2xl bg-sky-200/70 backdrop-blur-[1px] flex flex-col items-center justify-center border-2 border-sky-300/80">
                    <span className="text-sky-500 font-display font-extrabold text-[10px]">{t('match.ice')}</span>
                  </span>
                )}
                {tile.chained > 0 && !tile.frozen && (
                  <span className="absolute inset-0 rounded-2xl border-[3px] border-slate-400/80 bg-slate-300/30 flex items-end justify-center pb-1">
                    <span className="text-slate-600 font-display font-extrabold text-[10px]">{t('match.chain', { n: tile.chained })}</span>
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Boosters */}
      <div className="mx-auto w-full max-w-md px-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <div className="card-float flex items-center justify-around px-2 py-2.5">
          {([
            { k: 'fan' as const, icon: 'booster-fan', key: 'booster.fan', fn: useFan },
            { k: 'hint' as const, icon: 'booster-hint', key: 'booster.hint', fn: useHint },
            { k: 'hammer' as const, icon: 'booster-hammer', key: 'booster.hammer', fn: armHammer },
          ]).map(({ k, icon, key, fn }) => {
            // Booster bloqueado hasta el stage que lo introduce (progresión del jugador)
            const locked = state.maxLevel < BOOSTER_UNLOCK[k];
            return (
            <button key={k} onClick={fn} disabled={locked || (state.boosters[k] <= 0 && !hammerArmed)}
              className={`relative flex flex-col items-center gap-1 cursor-pointer disabled:opacity-40 active:scale-90 transition-transform ${
                hammerArmed && k === 'hammer' ? 'anim-pulse-soft' : ''
              }`}
              aria-label={locked ? `${t(key)} · ${t('booster.unlockAt', { n: BOOSTER_UNLOCK[k] })}` : t(key)}>
              <span className={`w-12 h-12 rounded-2xl ${locked ? 'bg-gradient-to-b from-slate-300 to-slate-400' : 'bg-white booster-chip'} tile-3d flex items-center justify-center`}>
                {locked ? <Lock className="w-5 h-5 text-white" /> : <ThemeIcon name={icon} className="w-9 h-9" />}
              </span>
              <span className="text-[10px] font-display font-bold text-candy-choco/60">{t(key)}</span>
              <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-candy-choco text-white text-[11px] font-display font-bold flex items-center justify-center">
                {locked ? `Nv${BOOSTER_UNLOCK[k]}` : state.boosters[k]}
              </span>
            </button>
            );
          })}
        </div>
        {hammerArmed && (
          <p className="text-center text-xs font-bold text-candy-pink mt-2 anim-pulse-soft">{t('match.hammerTip')}</p>
        )}

        {/* Burbuja del tutorial (niveles 1-5) */}
        {tutorial > 0 && phase === 'play' && tutStep < 2 && (
          <button
            onClick={() => { if (tutorial === 2 || tutorial === 4) setTutStep(2); }}
            className={`mt-3 w-full card-float px-4 py-3 flex items-center gap-3 text-left cursor-pointer ${
              boardLocked ? 'ring-2 ring-candy-gold anim-pulse-soft' : ''
            }`}
            aria-label={t('tut.ok')}
          >
            <span className="w-9 h-9 rounded-full bg-gradient-to-br from-candy-gold to-candy-orange flex items-center justify-center shrink-0">
              {boardLocked ? <Lightbulb className="w-4 h-4 text-white" /> : <Star className="w-4 h-4 text-white fill-white" />}
            </span>
            <span className="font-display font-bold text-sm text-candy-choco leading-snug">
              {tutorial === 1 && (tutStep === 0 ? t('tut.1a') : t('tut.1b'))}
              {tutorial === 2 && t('tut.2')}
              {tutorial === 3 && (boardLocked ? t('tut.3') : t('tut.3b'))}
              {tutorial === 4 && t('tut.4')}
              {tutorial === 5 && (boardLocked ? t('tut.5') : t('tut.5b'))}
            </span>
          </button>
        )}
      </div>

      {/* Intro del nivel: tutorial obligatorio de Boss / Desafío del Elefante */}
      <Modal open={phase === 'intro'} dismissible={false}>
        <div className="text-center">
          {cfg.doubleBoss && cfg.boss ? (
            <>
              <div className="relative w-fit mx-auto">
                <Elephant size={72} className="mx-auto anim-float" />
                <Crown className="absolute -right-7 -top-2 w-7 h-7 text-candy-gold fill-candy-gold/40 rotate-12" />
              </div>
              {!state.seenBosses.includes(cfg.boss) && (
                <span className="inline-block mt-2 rounded-full bg-candy-pink/10 text-candy-pink font-display font-extrabold text-[11px] px-3 py-1 uppercase tracking-wide">
                  {t('boss.new')}
                </span>
              )}
              <h3 className="mt-1 font-display font-extrabold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-candy-pink to-candy-gold">
                {t('boss.double')}
              </h3>
              <p className="mt-1 font-semibold text-candy-choco/65 text-sm leading-snug">
                {t('boss.doubleDesc')}
              </p>
              <p className="mt-2 font-display font-extrabold text-sm text-candy-choco bg-sky-50 rounded-xl px-3 py-2">
                {t(`boss.${cfg.boss}.name`)} — <span className="font-semibold text-candy-choco/65">{t(`boss.${cfg.boss}.desc`)}</span>
              </p>
            </>
          ) : cfg.boss ? (
            <>
              <Crown className="w-14 h-14 mx-auto text-candy-gold fill-candy-gold/30 anim-float" />
              {!state.seenBosses.includes(cfg.boss) && (
                <span className="inline-block mt-2 rounded-full bg-candy-pink/10 text-candy-pink font-display font-extrabold text-[11px] px-3 py-1 uppercase tracking-wide">
                  {t('boss.new')}
                </span>
              )}
              <h3 className="mt-1 font-display font-extrabold text-2xl text-candy-choco">
                {t(`boss.${cfg.boss}.name`)}
              </h3>
              <p className="mt-1 font-semibold text-candy-choco/65 text-sm leading-snug">
                {t(`boss.${cfg.boss}.desc`)}
              </p>
            </>
          ) : cfg.challenge ? (
            <>
              <div className="relative w-fit mx-auto">
                <Elephant size={72} className="mx-auto anim-float" />
                <Swords className="absolute -right-6 top-1 w-6 h-6 text-candy-pink" />
              </div>
              <h3 className="mt-2 font-display font-extrabold text-2xl text-candy-choco">{t('ch.title')}</h3>
              <p className="mt-1 font-semibold text-candy-choco/65 text-sm leading-snug">
                {challengePool?.fromReview ? t('ch.desc') : t('ch.bonus')}
              </p>
            </>
          ) : (
            <h3 className="font-display font-extrabold text-3xl text-candy-choco">{t('map.level', { n: level })}</h3>
          )}
          <div className="mt-4 space-y-2 text-left">
            <p className="flex items-center gap-2 font-semibold text-candy-choco/75 text-sm bg-sky-50 rounded-xl px-3 py-2.5">
              {cfg.mode === 'time' ? <Timer className="w-4 h-4 text-candy-blueberry" /> : <Footprints className="w-4 h-4 text-candy-blueberry" />}
              {cfg.mode === 'time' ? t('match.introTime', { s: cfg.timeLimit }) : t('match.introMoves', { n: cfg.movesLimit })}
            </p>
            <p className="flex items-center gap-2 font-semibold text-candy-choco/75 text-sm bg-sky-50 rounded-xl px-3 py-2.5">
              <ThemeIcon name="star" className="w-4 h-4" /> {t('match.introPairs', { n: cfg.pairs })}
            </p>
            {cfg.frozen > 0 && (
              <p className="flex items-center gap-2 font-semibold text-candy-choco/75 text-sm bg-sky-50 rounded-xl px-3 py-2.5">
                {t('match.introFrozen')}
              </p>
            )}
            {cfg.chained > 0 && (
              <p className="flex items-center gap-2 font-semibold text-candy-choco/75 text-sm bg-slate-50 rounded-xl px-3 py-2.5">
                {t('match.introChained')}
              </p>
            )}
            <p className="flex items-center gap-2 font-semibold text-candy-choco/75 text-sm bg-emerald-50 rounded-xl px-3 py-2.5">
              <Volume2 className="w-4 h-4 text-candy-mint" /> {t('match.introAudio')}
            </p>
            <p className="flex items-center gap-2 font-semibold text-amber-800 text-sm bg-amber-50 rounded-xl px-3 py-2.5" data-testid="objective-intro">
              <Target className="w-4 h-4 text-candy-pink shrink-0" />
              <span className="flex-1">{t('match.objective.intro')}</span>
              <span className="flex items-center gap-1 font-display font-extrabold text-candy-gold">
                <Pearl className="w-4 h-4" /> +{objectiveShown}
              </span>
            </p>
            <p className="flex items-center gap-2 font-semibold text-indigo-800 text-sm bg-indigo-50 rounded-xl px-3 py-2.5" data-testid="weekly-intro">
              <CalendarDays className="w-4 h-4 text-candy-blueberry shrink-0" />
              <span className="flex-1">{t('event.intro', { topic: t(`event.topic.${weekly.topic}`), goal: WEEKLY_GOAL })}</span>
              <span className="flex items-center gap-1 font-display font-extrabold text-candy-blueberry tabular-nums">
                {weekly.count}/{WEEKLY_GOAL}
              </span>
            </p>
          </div>
          {/* Tienda de Boosters Tácticos: solo antes de un Hard Stage, pagando con perlas */}
          {cfg.boss && (
            <div className="mt-4">
              <p className="font-display font-extrabold text-xs text-candy-choco/60 uppercase tracking-wide mb-2">
                {t('boss.shop')}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {([
                  cfg.frozen > 0 && { item: 'hammer' as const, icon: Hammer },
                  cfg.hiddenMeanings && { item: 'reveal' as const, icon: Eye },
                  cfg.traps > 0 && { item: 'shield' as const, icon: Shield },
                  cfg.mode === 'time' && { item: 'time' as const, icon: Timer },
                ]).filter(Boolean).map((x) => {
                  const { item, icon: Icon } = x as { item: TacticalItem; icon: typeof Hammer };
                  const bought = tactical.includes(item);
                  const afford = state.coins >= TACTICAL_PRICE[item];
                  return (
                    <button key={item} onClick={() => buyTactical(item)} disabled={bought || !afford}
                      className={`rounded-2xl px-2.5 py-2 flex items-center gap-2 text-left transition-all ${
                        bought
                          ? 'bg-emerald-50 ring-2 ring-emerald-300'
                          : afford
                            ? 'bg-gradient-to-b from-slate-50 to-sky-50 ring-1 ring-slate-200 cursor-pointer active:scale-95'
                            : 'bg-slate-50 opacity-50 cursor-not-allowed'
                      }`}
                      aria-label={t(`boss.buy.${item}`)}>
                      <span className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        bought ? 'bg-emerald-400' : 'bg-gradient-to-b from-candy-blueberry to-blue-500'
                      }`}>
                        {bought ? <Check className="w-4 h-4 text-white" /> : <Icon className="w-4 h-4 text-white" />}
                      </span>
                      <span className="min-w-0">
                        <span className="block font-display font-bold text-[11px] text-candy-choco leading-tight truncate">
                          {bought ? t('boss.bought') : t(`boss.buy.${item}`)}
                        </span>
                        {!bought && (
                          <span className="flex items-center gap-0.5 text-[10px] font-display font-bold text-candy-pink">
                            <Pearl className="w-3 h-3" /> {TACTICAL_PRICE[item]}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button onClick={() => { sfx.coin(); juice.resetRound(); if (cfg.boss) markBossSeen(cfg.boss); track('level_start', { level, boss: cfg.boss ?? undefined }); playStartTs.current = Date.now(); setPhase('play'); }}
            className="btn-candy mt-6 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg">
            {t('match.play')}
          </button>
        </div>
      </Modal>

      {/* Victoria + bonus ×2 por video recompensado */}
      <Modal open={phase === 'win'} dismissible={false}>
        <div className="text-center">
          <div className="flex items-end justify-center gap-2 -mt-2">
            <Elephant size={88} className="anim-float" />
            {/* Parte IV §7: la mascota celebra la victoria contigo */}
            {state.pets.equipped && (
              <PetAvatar id={state.pets.equipped} size={56} tier={bondTier(state.pets.bond[state.pets.equipped] ?? 0)} />
            )}
          </div>
          <h3 className="font-display font-extrabold text-3xl text-transparent bg-clip-text bg-gradient-to-r from-candy-pink to-candy-orange">
            {t('match.winTitle')}
          </h3>
          <div className="flex justify-center gap-2 my-4">
            {[1, 2, 3].map((s) => (
              <ThemeIcon key={s} name="star" style={{ animationDelay: `${s * 0.15}s` }}
                className={`anim-star w-12 h-12 ${s <= starsWon ? '' : 'grayscale opacity-30'}`} />
            ))}
          </div>
          <p className="font-display font-bold text-candy-choco/70 flex items-center justify-center gap-1.5">
            <Pearl className="w-5 h-5" />
            {t('match.winCoins', { n: doubled ? coinsWon * 2 : coinsWon })}
          </p>
          {objectivePrize > 0 && (
            <p data-testid="objective-won"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-amber-50 border-2 border-amber-200 px-4 py-1.5 font-display font-extrabold text-sm text-amber-700">
              <Target className="w-4 h-4 text-candy-pink" />
              {t('match.objective.won', { n: objectivePrize })}
            </p>
          )}
          {weeklyPrize > 0 && (
            <p data-testid="weekly-won"
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-indigo-50 border-2 border-indigo-200 px-4 py-1.5 font-display font-extrabold text-sm text-indigo-700">
              <CalendarDays className="w-4 h-4 text-candy-blueberry" />
              {t('event.won', { n: weeklyPrize })}
            </p>
          )}
          {newAlbum && (
            <div className="mt-3 bg-slate-50 rounded-2xl p-3 flex items-center gap-3">
              <Gift className="w-6 h-6 text-candy-gold shrink-0" />
              <p className="text-sm font-bold text-slate-700 text-left">{t('match.albumNew')}</p>
            </div>
          )}
          {cfg.unlocksMinigames && (
            <div className="mt-3 bg-blue-50 rounded-2xl p-3 flex items-center gap-3">
              <Gamepad2 className="w-6 h-6 text-candy-blueberry shrink-0" />
              <p className="text-sm font-bold text-blue-700 text-left">{t('match.mgNew')}</p>
            </div>
          )}

          {/* Bonus ×2: modal de recompensa obligatorio al superar el stage */}
          {ads.enabled && !doubled && (
            <div className="mt-4 rounded-2xl bg-gradient-to-br from-blue-50 to-slate-50 border-2 border-blue-100 p-3.5">
              <p className="font-display font-extrabold text-candy-choco text-sm">{t('match.doubleQ')}</p>
              <button onClick={claimDouble} disabled={doubling}
                className="btn-candy mt-2.5 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-3 flex items-center justify-center gap-2 disabled:opacity-60">
                <Play className="w-5 h-5" /> {t('match.doubleCta', { n: coinsWon })}
              </button>
            </div>
          )}
          {doubled && (
            <div className="mt-4 rounded-2xl bg-emerald-50 border-2 border-emerald-200 p-3 flex items-center justify-center gap-2">
              <Check className="w-5 h-5 text-emerald-500" />
              <p className="font-display font-extrabold text-emerald-600 text-sm">{t('match.doubled')}</p>
            </div>
          )}

          <button onClick={() => onExit(true)}
            className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5 text-lg">
            {t('common.continue')}
          </button>
        </div>
      </Modal>

      {/* Derrota: en Boss/Desafío ofrece revivir (video recompensado, perlas o Premium) */}
      <Modal open={phase === 'lose'} dismissible={false}>
        <div className="text-center">
          {(cfg.boss || cfg.challenge) && !revived ? (
            <>
              <div className="relative w-fit mx-auto">
                <Elephant size={72} className="mx-auto" />
                {cfg.boss && <Crown className="absolute -right-6 -top-2 w-6 h-6 text-candy-gold fill-candy-gold/40 rotate-12" />}
              </div>
              <h3 className="mt-1 font-display font-extrabold text-2xl text-candy-choco">{t('lose.special')}</h3>
              <p className="font-semibold text-candy-choco/60 mt-1 text-sm">{t('match.loseDesc')}</p>
              {freeBooster && (
                <div className="mt-3 rounded-2xl bg-candy-gold/15 border-2 border-candy-gold/40 px-4 py-3 text-sm font-bold text-candy-choco">
                  🐘 {t('antifru.booster')}
                </div>
              )}
              {suggestReview && (
                <div className="mt-3 rounded-2xl bg-candy-blueberry/10 border-2 border-candy-blueberry/30 px-4 py-3 text-sm font-bold text-candy-choco">
                  📖 {t('antifru.review')}
                </div>
              )}

              <div className="mt-4 space-y-2.5">
                {ads.enabled ? (
                  <button onClick={() => revive('video')} disabled={reviving}
                    className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-3 flex items-center justify-center gap-2 disabled:opacity-60">
                    <Play className="w-5 h-5" /> {t('lose.reviveVideo')}
                    <span className="text-white/80 text-xs font-bold">
                      +{cfg.mode === 'time' ? `${REVIVE_TIME_BONUS}s` : REVIVE_MOVES_BONUS}
                    </span>
                  </button>
                ) : (
                  <button onClick={() => revive('free')}
                    className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3 flex items-center justify-center gap-2">
                    <Crown className="w-5 h-5" /> {t('lose.reviveFree')}
                  </button>
                )}
                <button onClick={() => revive('pearls')} disabled={reviving || state.coins < REVIVE_COST}
                  className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-gold to-candy-orange py-3 flex items-center justify-center gap-2 disabled:opacity-50">
                  <Pearl className="w-5 h-5" /> {t('lose.revivePearls', { n: REVIVE_COST })}
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="font-display font-extrabold text-3xl text-candy-choco">{t('match.loseTitle')}</h3>
              <p className="font-semibold text-candy-choco/60 mt-2">{t('match.loseDesc')}</p>
              <div className="my-4 text-candy-pink flex justify-center">
                <Footprints className="w-12 h-12 opacity-40" />
              </div>
              {/* §8.5 Anti-frustración: booster de regalo y sugerencia de repaso */}
              {freeBooster && (
                <div className="mb-3 rounded-2xl bg-candy-gold/15 border-2 border-candy-gold/40 px-4 py-3 text-sm font-bold text-candy-choco">
                  🐘 {t('antifru.booster')}
                </div>
              )}
              {suggestReview && (
                <div className="mb-3 rounded-2xl bg-candy-blueberry/10 border-2 border-candy-blueberry/30 px-4 py-3 text-sm font-bold text-candy-choco">
                  📖 {t('antifru.review')}
                </div>
              )}
            </>
          )}
          <button onClick={() => onExit(false)}
            className="btn-candy mt-3 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg">
            {t('match.toMap')}
          </button>
        </div>
      </Modal>
      <ComboJuiceOverlay events={juice.events} t={t} />
    </div>
  );
}
