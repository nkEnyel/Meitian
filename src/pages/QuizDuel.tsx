import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft, CloudOff, Check, Swords, Volume2, Share2, LogIn, Users, Zap, Shuffle,
} from 'lucide-react';
import Elephant from '../components/Elephant';
import Pearl from '../components/Pearl';
import Pinyin from '../components/Pinyin';
import AccountModal from '../components/AccountModal';
import { useGame } from '../lib/store';
import { useI18n } from '../i18n';
import { getWord, wMeaning, wTarget } from '../data/vocabulary';
import { sfx, speakTarget } from '../lib/audio';
import { track } from '../lib/analytics';
import { DuelSocket } from '../lib/online';
import { getAuth, onAuthChange } from '../lib/auth';
import { onlineCapable } from '../lib/apiConfig';
import { generateQuiz, type QuizQuestion } from '../game/quiz';
import {
  QUIZ_QUESTIONS, QUIZ_ANSWER_MS, QUIZ_REWARD_WIN, QUIZ_REWARD_DRAW, QUIZ_REWARD_LOSE,
  quizPoints,
  type ServerMsg,
} from '@contracts/duel';

type Phase = 'lobby' | 'waiting' | 'queued' | 'play' | 'waitingEnd' | 'end';
const FALLBACK_HINT_MS = 20_000; // a los 20s sin rival, ofrecer jugar contra la IA

/**
 * Duelo Relámpago — quiz 1v1 PvP cronometrado (Fase 3).
 * 5 preguntas de vocabulario generadas de forma DETERMINISTA a partir de la
 * semilla de la sala: ambos jugadores responden el mismo cuestionario, cada
 * uno en su propio par de idiomas. El servidor puntúa (acierto + velocidad)
 * y arbitra. Si nadie se une a la sala, se ofrece el duelo contra la IA.
 */
export default function QuizDuel({ onExit, onFallback }: { onExit: () => void; onFallback: () => void }) {
  const { state, addCoins } = useGame();
  const { t } = useI18n();
  const native = state.profile?.nativeLang ?? 'es';
  const target = state.profile?.targetLang ?? 'zh';
  const isZh = target === 'zh';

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

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null); // wordId elegido (feedback)
  const [timeLeft, setTimeLeft] = useState(QUIZ_ANSWER_MS);
  const [myScore, setMyScore] = useState(0);
  const [rivalScore, setRivalScore] = useState(0);
  const [rivalQ, setRivalQ] = useState(0);
  const [result, setResult] = useState<{ won: boolean; draw: boolean; mine: number; theirs: number } | null>(null);
  const [showFallback, setShowFallback] = useState(false);
  const [rematchSent, setRematchSent] = useState(false);
  const [rematchOffer, setRematchOffer] = useState(false);

  const sockRef = useRef<DuelSocket | null>(null);
  const phaseRef = useRef<Phase>(phase);
  phaseRef.current = phase;
  const qStartRef = useRef(0);
  const advanceTimer = useRef<number | null>(null);
  const scoreRef = useRef(0);

  /* ---------- fin del duelo ---------- */
  const finish = useCallback((won: boolean, draw: boolean, mine: number, theirs: number) => {
    if (phaseRef.current === 'end') return;
    setResult({ won, draw, mine, theirs });
    const reward = draw ? QUIZ_REWARD_DRAW : won ? QUIZ_REWARD_WIN : QUIZ_REWARD_LOSE;
    addCoins(reward);
    track('quiz_end', { won, draw, score: mine, rival: theirs });
    if (won) sfx.win(); else if (draw) sfx.match(); else sfx.lose();
    setPhase('end');
    // El socket permanece abierto: la sala sigue viva para la revancha.
  }, [addCoins]);

  /* ---------- mensajes del servidor ---------- */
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
        setQuestions(generateQuiz(msg.seed, msg.level));
        setRivalName(msg.rival.name);
        setQIndex(0); setPicked(null); setMyScore(0); setRivalScore(0); setRivalQ(0);
        setRematchSent(false); setRematchOffer(false);
        scoreRef.current = 0;
        track('quiz_start', { level: msg.level });
        sfx.win();
        setPhase('play');
        qStartRef.current = Date.now();
        setTimeLeft(QUIZ_ANSWER_MS);
        break;
      }
      case 'quizRival':
        setRivalScore(msg.score);
        setRivalQ(msg.q + 1); // el rival ya respondió la pregunta q
        break;
      case 'quizEnd':
        finish(msg.youWon, msg.draw, msg.yourScore, msg.rivalScore);
        break;
      case 'rematchOffer':
        setRematchOffer(true);
        sfx.select();
        break;
      case 'rivalLeft': {
        // La sala se destruyó en el servidor: este socket ya no sirve.
        const sock = sockRef.current; sockRef.current = null; sock?.close();
        // En el quiz, si el rival se va a mitad, la victoria es para quien se queda
        if (phaseRef.current === 'play' || phaseRef.current === 'waitingEnd') {
          finish(true, false, scoreRef.current, rivalScore);
        } else {
          setPhase('lobby');
          setError(t('online.rivalLeft'));
        }
        break;
      }
      case 'error':
        if (msg.code === 'room_not_found' || msg.code === 'room_full') {
          setError(t(`online.error.${msg.code}` as 'online.error.room_not_found'));
          setPhase('lobby');
        } else if (msg.code !== 'bad_answer') { // bad_answer: el servidor ignoró un doble envío, sin drama
          setRematchSent(false); // p. ej. revancha rechazada: permite reintentar
          setError(t('online.error.generic'));
        }
        break;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finish, rivalScore, t]);

  const connect = async (action: 'create' | 'join' | 'quickmatch') => {
    setError('');
    const auth = getAuth();
    if (!auth) return;
    try {
      const sock = new DuelSocket();
      sock.onMessage(handleServerMsg);
      await sock.connect(auth.token);
      sockRef.current = sock;
      if (action === 'create') sock.createRoom(state.maxLevel, 'quiz');
      else if (action === 'join') sock.joinRoom(joinCode.trim().toUpperCase());
      else { setPhase('queued'); sock.quickmatch(state.maxLevel, 'quiz'); }
    } catch {
      setError(t('online.error.generic'));
    }
  };

  const cancelSearch = () => { sockRef.current?.close(); sockRef.current = null; setPhase('lobby'); };

  const askRematch = () => {
    if (rematchSent || !sockRef.current) return; // sin sala viva no hay revancha
    sockRef.current.rematch();
    setRematchSent(true);
    track('quiz_rematch');
  };

  // Limpieza al salir
  useEffect(() => () => {
    sockRef.current?.close();
    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
  }, []);
  const exit = () => { sockRef.current?.close(); onExit(); };

  // Pista de fallback a los 20s esperando rival
  useEffect(() => {
    if (phase !== 'waiting') { setShowFallback(false); return; }
    const id = window.setTimeout(() => setShowFallback(true), FALLBACK_HINT_MS);
    return () => window.clearTimeout(id);
  }, [phase]);

  /* ---------- responder ---------- */
  const answer = useCallback((wordId: string | null) => {
    if (phaseRef.current !== 'play' || picked !== null) return;
    const q = questions[qIndex];
    if (!q) return;
    const ms = Math.min(QUIZ_ANSWER_MS, Date.now() - qStartRef.current);
    const ok = wordId === q.wordId;
    setPicked(wordId ?? '__timeout__');
    if (ok) { sfx.match(); scoreRef.current += quizPoints(true, ms); setMyScore(scoreRef.current); }
    else sfx.wrong();
    sockRef.current?.sendAnswer(qIndex, ok, ms);

    advanceTimer.current = window.setTimeout(() => {
      setPicked(null);
      if (qIndex + 1 >= QUIZ_QUESTIONS) {
        setPhase('waitingEnd'); // terminé: esperando al rival
      } else {
        setQIndex(qIndex + 1);
        qStartRef.current = Date.now();
        setTimeLeft(QUIZ_ANSWER_MS);
      }
    }, 800);
  }, [picked, questions, qIndex]);

  // Cronómetro de la pregunta
  useEffect(() => {
    if (phase !== 'play' || picked !== null) return;
    const id = window.setInterval(() => {
      const left = QUIZ_ANSWER_MS - (Date.now() - qStartRef.current);
      setTimeLeft(Math.max(0, left));
      if (left <= 0) answer(null);
    }, 100);
    return () => window.clearInterval(id);
  }, [phase, picked, qIndex, answer]);

  const share = async () => {
    const text = t('online.shareText', { c: code });
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
    } catch { /* cancelado por el usuario */ }
    await navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  /* ---------- lobby / waiting / búsqueda ---------- */
  if (phase === 'lobby' || phase === 'waiting' || phase === 'queued') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <div className="flex items-center justify-center gap-4">
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-gold to-candy-orange flex items-center justify-center ring-4 ring-white shadow-lg">
              <Swords className="w-7 h-7 text-white" />
            </span>
            <Zap className="w-8 h-8 text-candy-gold fill-candy-gold anim-pulse-soft" />
            <span className="w-14 h-14 rounded-full bg-gradient-to-br from-candy-pink to-candy-orange flex items-center justify-center ring-4 ring-white shadow-lg">
              <Swords className="w-7 h-7 text-white" />
            </span>
          </div>
          <h2 className="mt-4 font-display font-extrabold text-3xl text-candy-choco">{t('quiz.title')}</h2>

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
              <p className="mt-3 text-sm font-semibold text-candy-choco/55">{t('quiz.cardDesc')}</p>
              <button onClick={() => connect('quickmatch')} data-testid="quiz-quickmatch"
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
              <p className="mt-3 font-display font-extrabold text-4xl tracking-[0.35em] text-candy-blueberry" data-testid="quiz-room-code">{code}</p>
              <button onClick={share}
                className="btn-candy mt-4 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-emerald-500 py-3.5 flex items-center justify-center gap-2">
                {copied ? <Check className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
                {copied ? t('online.copied') : t('online.share')}
              </button>
              {showFallback && (
                <div className="mt-4 bg-amber-50 rounded-2xl p-3 flex items-center gap-2">
                  <Elephant size={40} className="shrink-0" />
                  <div className="flex-1">
                    <p className="text-xs font-bold text-candy-choco/60 text-left">{t('quiz.ghostHint')}</p>
                    <button onClick={() => { sockRef.current?.close(); onFallback(); }}
                      className="btn-candy mt-2 w-full rounded-xl bg-gradient-to-b from-candy-gold to-candy-orange py-2.5 text-sm">
                      {t('quiz.ghostCta')}
                    </button>
                  </div>
                </div>
              )}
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
              <button onClick={cancelSearch} data-testid="quiz-cancel-search"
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
  if (phase === 'end' && result) {
    const reward = result.draw ? QUIZ_REWARD_DRAW : result.won ? QUIZ_REWARD_WIN : QUIZ_REWARD_LOSE;
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={84} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-3xl text-candy-choco">
            {result.draw ? t('quiz.draw') : result.won ? t('duel.win') : t('duel.lose')}
          </h2>
          <p className="mt-1 font-display font-bold text-sm text-candy-choco/55">{t('online.vs')} {rivalName}</p>
          <p className="mt-3 font-display font-extrabold text-2xl text-candy-blueberry tabular-nums" data-testid="quiz-final-score">
            {result.mine} — {result.theirs}
          </p>
          <p className="mt-2 font-display font-extrabold text-candy-gold text-xl flex items-center justify-center gap-1.5">
            <Pearl className="w-5 h-5" /> {t('duel.reward', { n: reward })}
          </p>

          {rematchOffer && !rematchSent && (
            <p role="status" className="mt-3 font-display font-bold text-sm text-candy-pink anim-pop">
              {t('online.rematchOffer')}
            </p>
          )}
          <button onClick={askRematch} disabled={rematchSent} data-testid="quiz-rematch"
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

  /* ---------- esperando al rival (ya respondí las 5) ---------- */
  if (phase === 'waitingEnd') {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col items-center justify-center px-6">
        <div className="card-float p-8 w-full max-w-md text-center anim-pop">
          <Elephant size={72} className="mx-auto anim-float" />
          <h2 className="mt-3 font-display font-extrabold text-2xl text-candy-choco">{t('quiz.waitingRival')}</h2>
          <p className="mt-2 font-display font-extrabold text-3xl text-candy-blueberry tabular-nums">{myScore} pts</p>
          <p className="mt-1 text-sm font-semibold text-candy-choco/55">
            {t('quiz.rivalProgress', { a: rivalQ, b: QUIZ_QUESTIONS })}
          </p>
        </div>
      </div>
    );
  }

  /* ---------- pregunta ---------- */
  const q = questions[qIndex];
  if (!q) return null;
  const answerWord = getWord(q.wordId);
  const promptText = q.direction === 'toNative' ? wTarget(answerWord, target) : wMeaning(answerWord, native);
  const timeRatio = timeLeft / QUIZ_ANSWER_MS;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-candy-sky flex flex-col">
      <div className="mx-auto w-full max-w-md px-3 pt-3 flex-1 flex flex-col">
        {/* HUD */}
        <div className="card-float flex items-center gap-2 px-3 py-2">
          <button onClick={exit} aria-label={t('common.back')}
            className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco">
            {t('quiz.questionOf', { a: qIndex + 1, b: QUIZ_QUESTIONS })}
          </span>
          <span className="ml-auto font-display font-bold text-sm text-candy-blueberry tabular-nums">{myScore} pts</span>
        </div>

        {/* Rival en vivo */}
        <div className="card-float mt-2 px-3 py-2 flex items-center gap-2" data-testid="quiz-rival-panel">
          <span className="w-7 h-7 rounded-full bg-gradient-to-br from-candy-pink to-rose-500 flex items-center justify-center font-display font-extrabold text-white text-xs ring-2 ring-white shadow">
            {(rivalName[0] ?? '?').toUpperCase()}
          </span>
          <span className="font-display font-bold text-xs text-candy-choco/70 truncate">{rivalName}</span>
          <span className="ml-auto font-display font-bold text-xs text-candy-pink tabular-nums">
            {t('quiz.rivalProgress', { a: rivalQ, b: QUIZ_QUESTIONS })} · {rivalScore} pts
          </span>
        </div>

        {/* Barra de tiempo */}
        <div className="mt-3 h-3 rounded-full bg-white/60 overflow-hidden shadow-inner">
          <div
            className={`h-full rounded-full transition-none ${timeRatio > 0.4 ? 'bg-gradient-to-r from-candy-mint to-emerald-400' : 'bg-gradient-to-r from-candy-pink to-rose-500'}`}
            style={{ width: `${timeRatio * 100}%` }}
          />
        </div>

        {/* Pregunta */}
        <div className="card-float mt-3 p-6 text-center">
          {q.direction === 'toNative' && isZh ? (
            <>
              <p className="font-display font-extrabold text-5xl text-candy-choco" lang="zh">{promptText}</p>
              <div className="mt-1 flex items-center justify-center gap-2">
                <Pinyin pinyin={answerWord.pinyin} tones={answerWord.tones} className="text-sm" />
                <button onClick={() => speakTarget(promptText, target)} aria-label={t('common.listen')} className="cursor-pointer">
                  <Volume2 className="w-4 h-4 text-candy-blueberry" />
                </button>
              </div>
            </>
          ) : (
            <p className="font-display font-extrabold text-3xl text-candy-choco leading-snug">{promptText}</p>
          )}
        </div>

        {/* Opciones */}
        <div className="grid grid-cols-1 gap-2.5 mt-3 pb-6">
          {q.options.map((id) => {
            const w = getWord(id);
            const label = q.direction === 'toNative' ? wMeaning(w, native) : wTarget(w, target);
            const isAnswer = id === q.wordId;
            const isPicked = picked === id;
            let cls = 'bg-white text-candy-choco';
            if (picked !== null) {
              if (isAnswer) cls = 'bg-gradient-to-b from-candy-mint to-emerald-500 text-white';
              else if (isPicked) cls = 'bg-gradient-to-b from-candy-pink to-rose-500 text-white';
              else cls = 'bg-white/50 text-candy-choco/40';
            }
            return (
              <button key={id} onClick={() => answer(id)} disabled={picked !== null}
                lang={q.direction === 'toHanzi' && isZh ? 'zh' : undefined}
                className={`card-float px-4 py-3.5 font-display font-bold text-lg text-left cursor-pointer active:scale-95 transition-all disabled:cursor-default ${cls}`}>
                {label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
