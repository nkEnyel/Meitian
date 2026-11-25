import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, CloudOff, Check, Swords, Volume2, Wifi,
  Snowflake, CloudFog, Shuffle, Share2, LogIn, Users,
} from 'lucide-react';
import Elephant from '../components/Elephant';
import ComboJuiceOverlay, { useComboJuice } from '../components/ComboJuiceOverlay';
import Pinyin from '../components/Pinyin';
import AccountModal from '../components/AccountModal';
import { useGame } from '../lib/store';
import { useI18n } from '../i18n';
import { wMeaning, wTarget, type Word } from '../data/vocabulary';
import { sfx, speakTarget } from '../lib/audio';
import { track } from '../lib/analytics';
import { duelConfig, duelWords, duelStars, duelCoins, SABOTAGE_ON_PLAYER_MS } from '../game/duel';
import { DuelSocket, mulberry32 } from '../lib/online';
import { getAuth, onAuthChange } from '../lib/auth';
import { onlineCapable } from '../lib/apiConfig';
import type { ServerMsg } from '@contracts/duel';

type Phase = 'lobby' | 'waiting' | 'queued' | 'play' | 'end';
type Tile = { key: string; wordId: string; kind: 'target' | 'native'; matched: boolean };

function shuffled<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Duelo Online: la misma carrera de velocidad pero contra un amigo real.
 * El servidor empareja la sala (código de invitación), reparte la misma
 * semilla de tablero a ambos y actúa de árbitro de progreso y sabotajes.
 */
export default function OnlineDuel({ onExit }: { onExit: () => void }) {
  const { state, completeMinigame, addCoins } = useGame();
  const { lang, t } = useI18n();
  const juice = useComboJuice();
  const target = state.profile?.targetLang ?? 'zh';
  const isZh = target === 'zh';
  const showPinyin = isZh && state.maxLevel <= 50;
  const cfg = duelConfig(state.maxLevel);

  const [authed, setAuthed] = useState(!!getAuth());
  useEffect(() => onAuthChange((a) => setAuthed(!!a)), []);
  const [accountOpen, setAccountOpen] = useState(false);
  const capable = onlineCapable();

  const [phase, setPhase] = useState<Phase>('lobby');
  const [code, setCode] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [rivalName, setRivalName] = useState('');

  const [words, setWords] = useState<Word[]>([]);
  const [tiles, setTiles] = useState<Tile[]>([]);
  const tilesRef = useRef<Tile[]>([]);
  tilesRef.current = tiles;
  const [selected, setSelected] = useState<string | null>(null);
  const [myPairs, setMyPairs] = useState(0);
  const [rivalPairs, setRivalPairs] = useState(0);
  const myPairsRef = useRef(0);
  const [charge, setCharge] = useState(0);
  const chargeRef = useRef(0);
  const [frozenKeys, setFrozenKeys] = useState<Record<string, number>>({});
  const [fogUntil, setFogUntil] = useState(0);
  const [won, setWon] = useState(false);
  const [stars, setStars] = useState(0);
  const [coins, setCoins] = useState(0);
  const [log, setLog] = useState('');
  const [rematchSent, setRematchSent] = useState(false);
  const [rematchOffer, setRematchOffer] = useState(false);

  const sockRef = useRef<DuelSocket | null>(null);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;

  const say = (msg: string) => { setLog(msg); };

  /* ---------- conexión ---------- */
  const handleServerMsg = useCallback((msg: ServerMsg) => {
    switch (msg.t) {
      case 'created':
        setCode(msg.code);
        setPhase('waiting');
        break;
      case 'queued':
        setPhase('queued');
        break;
      case 'start': {
        const rng = mulberry32(msg.seed);
        const ws = duelWords(state.maxLevel, cfg.pairs, rng);
        setWords(ws);
        setTiles(shuffled(ws.flatMap((w) => [
          { key: `${w.id}-t`, wordId: w.id, kind: 'target' as const, matched: false },
          { key: `${w.id}-n`, wordId: w.id, kind: 'native' as const, matched: false },
        ])));
        setRivalName(msg.rival.name);
        setMyPairs(0); myPairsRef.current = 0;
        setRivalPairs(0);
        setCharge(0); chargeRef.current = 0;
        setFrozenKeys({}); setFogUntil(0); setSelected(null);
        setRematchSent(false); setRematchOffer(false);
        track('duel_online_start');
        juice.resetRound();
        setPhase('play');
        sfx.win();
        break;
      }
      case 'rival':
        setRivalPairs(msg.pairs);
        break;
      case 'sabotage': {
        const now = Date.now();
        if (msg.kind === 'freeze') {
          const candidates = tilesRef.current.filter((x) => !x.matched);
          const picks = shuffled(candidates).slice(0, 2).map((x) => x.key);
          setFrozenKeys((fk) => {
            const n = { ...fk };
            picks.forEach((k) => { n[k] = now + SABOTAGE_ON_PLAYER_MS.freeze; });
            return n;
          });
          say(t('duel.log.freeze.rival'));
        } else if (msg.kind === 'fog') {
          setFogUntil(now + SABOTAGE_ON_PLAYER_MS.fog);
          say(t('duel.log.fog.rival'));
        } else {
          setTiles((ts) => shuffled(ts));
          say(t('duel.log.shuffle.rival'));
        }
        sfx.shuffle();
        break;
      }
      case 'end':
        finish(msg.youWon, DUEL_PAIRS_REF.current - msg.rivalPairs);
        break;
      case 'rematchOffer':
        setRematchOffer(true);
        sfx.select();
        break;
      case 'rivalLeft': {
        // La sala se destruyó en el servidor: este socket ya no sirve.
        const sock = sockRef.current; sockRef.current = null; sock?.close();
        if (phaseRef.current === 'play') finish(true, DUEL_PAIRS_REF.current - rivalPairsRef.current);
        else { setPhase('lobby'); setError(t('online.rivalLeft')); }
        break;
      }
      case 'error':
        if (msg.code === 'room_not_found' || msg.code === 'room_full') {
          setError(t(`online.error.${msg.code}` as 'online.error.room_not_found'));
          setPhase('lobby');
        } else if (msg.code === 'charge_not_ready') {
          chargeRef.current = 0; setCharge(0); // el servidor es el árbitro
        } else {
          setRematchSent(false); // p. ej. revancha rechazada: permite reintentar
          setError(t('online.error.generic'));
        }
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.maxLevel, cfg.pairs, t]);

  const rivalPairsRef = useRef(0);
  rivalPairsRef.current = rivalPairs;
  const DUEL_PAIRS_REF = useRef(cfg.pairs);
  DUEL_PAIRS_REF.current = cfg.pairs;

  const finish = useCallback((iWon: boolean, rivalLeft: number) => {
    if (phaseRef.current === 'end') return;
    const s = duelStars(iWon, rivalLeft);
    const c = duelCoins(iWon, s);
    setWon(iWon); setStars(s); setCoins(c);
    addCoins(c);
    completeMinigame('duel-online-1', s, 0);
    track('duel_online_end', { won: iWon });
    if (iWon) sfx.win(); else sfx.lose();
    setPhase('end');
    // El socket permanece abierto: la sala sigue viva para la revancha.
  }, [addCoins, completeMinigame]);

  const connect = async (action: 'create' | 'join' | 'quickmatch') => {
    setError('');
    const auth = getAuth();
    if (!auth) return;
    try {
      const sock = new DuelSocket();
      sock.onMessage(handleServerMsg);
      await sock.connect(auth.token);
      sockRef.current = sock;
      if (action === 'create') sock.createRoom(state.maxLevel);
      else if (action === 'join') sock.joinRoom(joinCode.trim().toUpperCase());
      else { setPhase('queued'); sock.quickmatch(state.maxLevel); }
    } catch {
      setError(t('online.error.generic'));
    }
  };

  const cancelSearch = () => { sockRef.current?.close(); sockRef.current = null; setPhase('lobby'); };

  const askRematch = () => {
    if (rematchSent || !sockRef.current) return; // sin sala viva no hay revancha
    sockRef.current.rematch();
    setRematchSent(true);
    track('duel_online_rematch');
  };

  // Limpieza al salir
  useEffect(() => () => { sockRef.current?.close(); }, []);
  const exit = () => { sockRef.current?.close(); onExit(); };

  /* ---------- juego ---------- */
  const tapTile = (tile: Tile) => {
    if (phase !== 'play' || tile.matched) return;
    const now = Date.now();
    if ((frozenKeys[tile.key] ?? 0) > now) return;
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
      juice.registerMatch({ perfect: n >= cfg.pairs });
      setTiles((ts) => ts.map((x) => (x.key === first.key || x.key === tile.key) ? { ...x, matched: true } : x));
      myPairsRef.current = n;
      setMyPairs(n);
      const c = Math.min(400, chargeRef.current + 25);
      chargeRef.current = c; setCharge(c);
      sockRef.current?.reportProgress(n);
    } else {
      sfx.wrong();
      juice.registerMiss();
    }
  };

  const fire = (kind: 'freeze' | 'fog' | 'shuffle') => {
    if (chargeRef.current < 100) return;
    chargeRef.current -= 100;
    setCharge(chargeRef.current);
    sockRef.current?.fireSabotage(kind);
    sfx.shuffle();
    say(t(`duel.log.${kind}.you` as 'duel.log.fog.you'));
  };

  const share = async () => {
    const text = t('online.shareText', { c: code });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch { /* cancelado por el usuario */ }
    await navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const sabotageBtns = [
    { id: 'freeze' as const, icon: Snowflake, color: 'from-sky-300 to-candy-blueberry' },
    { id: 'fog' as const, icon: CloudFog, color: 'from-slate-400 to-slate-600' },
    { id: 'shuffle' as const, icon: Shuffle, color: 'from-candy-gold to-candy-orange' },
  ];
  const fogActive = fogUntil > Date.now();

  /* ---------- lobby / waiting / búsqueda ---------- */
  if (phase === 'lobby' || phase === 'waiting' || phase === 'queued') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <div className="flex items-center justify-center gap-4">
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-mint to-emerald-500 flex items-center justify-center ring-4 ring-white shadow-lg">
              <Wifi className="w-7 h-7 text-white" />
            </span>
            <Swords className="w-8 h-8 text-candy-pink" />
            <Elephant size={64} className="anim-float" />
          </div>
          <h2 className="mt-4 font-display font-extrabold text-3xl text-candy-choco">{t('online.title')}</h2>

          {!capable && (
            <p className="mt-3 text-sm font-semibold text-candy-choco/55 flex items-center justify-center gap-1.5">
              <CloudOff className="w-4 h-4" /> {t('online.offline')}
            </p>
          )}

          {capable && !authed && (
            <>
              <p className="mt-3 text-sm font-semibold text-candy-choco/55">{t('online.needAccount')}</p>
              <button onClick={() => setAccountOpen(true)}
                className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 text-lg flex items-center justify-center gap-2">
                <LogIn className="w-5 h-5" /> {t('online.openAccount')}
              </button>
            </>
          )}

          {capable && authed && phase === 'lobby' && (
            <>
              <p className="mt-3 text-sm font-semibold text-candy-choco/55">{t('online.cardDesc')}</p>
              <button onClick={() => connect('quickmatch')} data-testid="online-quickmatch"
                className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-rose-500 py-3.5 text-lg flex items-center justify-center gap-2">
                <Shuffle className="w-5 h-5" /> {t('online.quickmatch')}
              </button>
              <button onClick={() => connect('create')}
                className="btn-candy mt-2.5 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 py-3.5 text-lg flex items-center justify-center gap-2">
                <Users className="w-5 h-5" /> {t('online.create')}
              </button>
              <div className="mt-4 flex gap-2">
                <input value={joinCode} onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  maxLength={6} placeholder={t('online.codePlaceholder')}
                  className="flex-1 rounded-xl border-2 border-sky-100 bg-white px-3 py-2.5 font-display font-extrabold tracking-[0.3em] text-center text-candy-choco outline-none focus:border-candy-blueberry" />
                <button onClick={() => connect('join')} disabled={joinCode.trim().length !== 6}
                  className="btn-candy rounded-xl bg-gradient-to-b from-candy-blueberry to-blue-600 px-5 font-display font-bold disabled:opacity-50">
                  {t('online.join')}
                </button>
              </div>
              {error && <p role="alert" className="mt-2 text-sm font-bold text-candy-pink">{error}</p>}
            </>
          )}

          {capable && authed && phase === 'waiting' && (
            <>
              <p className="mt-3 text-sm font-semibold text-candy-choco/55">{t('online.waiting')}</p>
              <p className="mt-3 font-display font-extrabold text-4xl tracking-[0.35em] text-candy-blueberry" data-testid="online-room-code">{code}</p>
              <button onClick={share}
                className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 py-3.5 flex items-center justify-center gap-2">
                {copied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
                {copied ? t('online.copied') : t('online.share')}
              </button>
              <button onClick={exit} className="mt-2.5 w-full py-2 font-display font-bold text-sm text-candy-choco/50 cursor-pointer">
                {t('online.cancel')}
              </button>
            </>
          )}

          {capable && authed && phase === 'queued' && (
            <>
              <p className="mt-3 text-sm font-semibold text-candy-choco/55">{t('online.searching')}</p>
              <div className="mt-4 flex justify-center">
                <span className="w-10 h-10 rounded-full border-4 border-candy-pink/30 border-t-candy-pink animate-spin" />
              </div>
              <button onClick={cancelSearch} data-testid="online-cancel-search"
                className="mt-4 w-full py-2 font-display font-bold text-sm text-candy-choco/50 cursor-pointer">
                {t('online.cancel')}
              </button>
            </>
          )}

          {(phase === 'lobby' || !authed || !capable) && (
            <button onClick={exit} className="mt-3 w-full py-2 font-display font-bold text-candy-choco/50 cursor-pointer">
              {t('common.back')}
            </button>
          )}
        </div>
        <AccountModal open={accountOpen} onClose={() => setAccountOpen(false)} />
      </div>
    );
  }

  /* ---------- fin ---------- */
  if (phase === 'end') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <ComboJuiceOverlay events={juice.events} t={t} />
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={84} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-3xl text-candy-choco">
            {won ? t('duel.win') : t('duel.lose')}
          </h2>
          <p className="mt-1 font-display font-bold text-sm text-candy-choco/55">{t('online.vs')} {rivalName}</p>
          <div className="flex justify-center gap-2 my-4">
            {[1, 2, 3].map((s) => (
              <span key={s} style={{ animationDelay: `${s * 0.15}s` }}
                className={`anim-star text-4xl ${s <= stars ? '' : 'grayscale opacity-30'}`}>⭐</span>
            ))}
          </div>
          <p className="font-display font-bold text-candy-choco/70">
            {t('duel.score', { a: myPairs, b: cfg.pairs, r: rivalPairs })}
          </p>
          <p className="mt-2 font-display font-extrabold text-candy-gold text-xl">{t('duel.reward', { n: coins })}</p>

          {rematchOffer && !rematchSent && (
            <p role="status" className="mt-3 font-display font-bold text-sm text-candy-pink anim-pop">
              {t('online.rematchOffer')}
            </p>
          )}
          <button onClick={askRematch} disabled={rematchSent} data-testid="online-rematch"
            className={`btn-candy mt-4 w-full rounded-2xl py-3.5 text-lg flex items-center justify-center gap-2 disabled:opacity-60 ${
              rematchOffer && !rematchSent
                ? 'bg-gradient-to-b from-candy-pink to-rose-500'
                : 'bg-gradient-to-b from-candy-mint to-emerald-500'
            }`}>
            <Swords className="w-5 h-5" />
            {rematchSent ? t('online.rematchWait') : t('duel.rematch')}
          </button>
          <button onClick={exit}
            className="mt-2.5 w-full py-2 font-display font-bold text-sm text-candy-choco/50 cursor-pointer">
            {t('online.back')}
          </button>
        </div>
      </div>
    );
  }

  /* ---------- tablero ---------- */
  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col">
      <ComboJuiceOverlay events={juice.events} t={t} />
      <div className="mx-auto w-full max-w-md px-3 pt-3">
        <div className="card-float flex items-center gap-2 px-3 py-2">
          <button onClick={exit} aria-label={t('common.back')}
            className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco">{t('online.title')}</span>
          <span className="ml-auto font-display font-bold text-sm text-candy-choco tabular-nums">
            {myPairs}/{cfg.pairs}
          </span>
        </div>

        {/* Panel del rival (jugador real) */}
        <div className="card-float mt-2 px-3 py-2.5" data-testid="online-rival-panel">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-full bg-gradient-to-br from-candy-pink to-rose-500 flex items-center justify-center font-display font-extrabold text-white text-sm ring-2 ring-white shadow">
              {(rivalName[0] ?? '?').toUpperCase()}
            </span>
            <div className="flex-1 min-w-0">
              <div className="flex justify-between items-baseline">
                <span className="font-display font-bold text-xs text-candy-choco/70 truncate">{rivalName}</span>
                <span className="font-display font-extrabold text-xs text-candy-pink tabular-nums">{rivalPairs}/{cfg.pairs}</span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full rounded-full bg-gradient-to-r from-candy-pink to-candy-orange transition-all duration-300"
                  style={{ width: `${(rivalPairs / cfg.pairs) * 100}%` }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tablero */}
      <div className="mx-auto w-full max-w-md px-3 mt-2 flex-1">
        <div className="grid grid-cols-4 gap-2" data-testid="online-board">
          {tiles.map((tile) => {
            const w = words.find((x) => x.id === tile.wordId)!;
            const isFrozen = (frozenKeys[tile.key] ?? 0) > Date.now();
            return (
              <button key={tile.key} data-word-id={tile.wordId} data-kind={tile.kind}
                onClick={() => tapTile(tile)}
                disabled={tile.matched || isFrozen}
                aria-label={tile.kind === 'target' ? wTarget(w, target) : wMeaning(w, lang)}
                className={`relative aspect-[3/4] rounded-2xl p-1.5 flex flex-col items-center justify-center text-center transition-all duration-150 tile-3d ${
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

      {/* Registro de sabotajes + barra de carga */}
      <div className="mx-auto w-full max-w-md px-3 pb-28">
        <p role="status" aria-live="polite" className="h-6 text-center font-display font-bold text-xs text-candy-choco/60">{log}</p>
        <div className="card-float px-3 py-2.5">
          <div className="flex items-center gap-2">
            <Swords className="w-4 h-4 text-candy-pink shrink-0" />
            <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full bg-gradient-to-r from-candy-blueberry to-candy-mint transition-all duration-300"
                style={{ width: `${Math.min(100, charge)}%` }} />
            </div>
            <span className="font-display font-extrabold text-xs text-candy-choco tabular-nums w-9 text-end">{Math.min(100, charge)}%</span>
          </div>
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            {sabotageBtns.map(({ id, icon: Icon, color }) => (
              <button key={id} onClick={() => fire(id)} disabled={charge < 100}
                aria-label={t(`duel.${id}` as 'duel.fog')}
                className={`rounded-xl py-2.5 flex flex-col items-center gap-1 font-display font-bold text-[11px] transition-all ${
                  charge >= 100
                    ? `bg-gradient-to-b ${color} text-white shadow-md cursor-pointer active:scale-95`
                    : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                }`}>
                <Icon className="w-5 h-5" />
                {t(`duel.${id}` as 'duel.fog')}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
