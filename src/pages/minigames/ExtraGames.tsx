import { useEffect, useMemo, useRef, useState } from 'react';
import { Volume2, Check, X, ShieldCheck } from 'lucide-react';
import { useGame } from '../../lib/store';
import { ALL_WORDS, wMeaning, wTarget } from '../../data/vocabulary';
import { speakTarget, sfx } from '../../lib/audio';
import { useI18n, targetCode } from '../../i18n';
import Pinyin from '../../components/Pinyin';
import { pickPool, GameHeader, ResultCard, resultDetail } from './shared';

/* ============================== MILLONARIO ============================== */
/* Escalera de premios en perlas con refugios seguros en los peldaños 3 y 6. */

const LADDER = [10, 20, 40, 70, 110, 160, 230, 320, 450, 600];
// Refugio asegurado con N aciertos: 0-2 → nada, 3-5 → 40, 6-9 → 160, los 10 → premio final
const SAFE = [0, 0, 0, 40, 40, 40, 160, 160, 160, 160];

export function MillionaireGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, addCoins, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const words = useMemo(() => pickPool(10, state.library), [state.library]);
  const questions = useMemo(() => words.map((w, i) => {
    const reverse = i % 2 === 1; // mitad: significado → palabra destino
    const others = ALL_WORDS.filter((x) => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
    return { word: w, reverse, options: [...others, w].sort(() => Math.random() - 0.5) };
  }), [words]);
  const [qIdx, setQIdx] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [earned, setEarned] = useState(0);
  const [finalStars, setFinalStars] = useState(0);
  const finished = useRef(false);

  const q = questions[qIdx];

  const finish = (rung: number) => { // rung = aciertos conseguidos
    if (finished.current) return;
    finished.current = true;
    const prize = rung >= LADDER.length ? LADDER[LADDER.length - 1] : SAFE[rung];
    const stars = rung >= 10 ? 3 : rung >= 6 ? 2 : rung >= 3 ? 1 : 0;
    setEarned(prize);
    setFinalStars(stars);
    // el refugio se cobra aunque no haya estrella (como en el Millonario clásico)
    if (stars > 0) { completeMinigame(`millionaire-${level}`, stars, prize); sfx.win(); }
    else { if (prize > 0) addCoins(prize); sfx.lose(); }
    setDone(true);
  };

  const answer = (id: string) => {
    if (picked || done) return;
    setPicked(id);
    const ok = id === q.word.id;
    if (ok) { sfx.match(); registerCorrect(q.word.id); } else { sfx.wrong(); registerError(q.word.id); }
    setTimeout(() => {
      setPicked(null);
      const rung = qIdx + 1;
      if (ok) {
        if (rung >= questions.length) finish(rung);
        else setQIdx(rung);
      } else finish(qIdx);
    }, 900);
  };

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.millionaire.name')} · ${t('mg.level', { n: level })}`} progress={`${Math.min(qIdx + 1, 10)}/10`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={qIdx}>
            {/* Escalera compacta */}
            <div className="card-float px-3 py-2 mb-4 flex items-center justify-between">
              {LADDER.map((_, i) => (
                <span key={i} className={`text-[9px] font-display font-bold rounded-full w-6 h-6 flex items-center justify-center ${
                  i < qIdx ? 'bg-candy-mint text-white'
                  : i === qIdx ? 'bg-candy-pink text-white anim-pulse-soft'
                  : 'bg-slate-100 text-candy-choco/40'
                }`}>
                  {i + 1}
                </span>
              ))}
            </div>

            <div className="card-float p-6 text-center mb-4">
              <p className="text-sm font-bold text-candy-choco/50 mb-2">
                {q.reverse ? t('mg.millionaire.qrev', { w: wMeaning(q.word, lang) }) : t('mg.millionaire.q')}
              </p>
              {!q.reverse && (
                <>
                  <p className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-5xl' : 'text-3xl'}`}>{wTarget(q.word, target)}</p>
                  {isZh && <Pinyin pinyin={q.word.pinyin} tones={q.word.tones} className="text-base mt-1" />}
                  <button onClick={() => speakTarget(wTarget(q.word, target), target)} aria-label={t('common.listen')}
                    className="mt-2 inline-flex items-center gap-1 text-candy-mint font-display font-bold text-xs cursor-pointer active:scale-95 transition-transform">
                    <Volume2 className="w-3.5 h-3.5" /> {t('common.listen')}
                  </button>
                </>
              )}
              <p className="mt-3 text-[11px] font-bold text-candy-choco/40 flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-candy-mint" /> {t('mg.millionaire.safe', { n: SAFE[qIdx] })}
              </p>
            </div>

            <div className="space-y-2.5">
              {q.options.map((w) => {
                const isRight = w.id === q.word.id;
                const stateCls = picked === null ? '' : isRight ? 'ok' : w.id === picked ? 'bad' : 'dim';
                return (
                  <button key={w.id} onClick={() => answer(w.id)}
                    className={`tile-3d w-full rounded-2xl py-3.5 px-4 font-display font-bold text-left cursor-pointer active:scale-[0.98] transition-all ${
                      stateCls === 'ok' ? 'bg-emerald-100 ring-4 ring-emerald-400 text-emerald-800'
                      : stateCls === 'bad' ? 'bg-slate-200 ring-4 ring-candy-pink text-candy-choco'
                      : stateCls === 'dim' ? 'bg-white/50 text-candy-choco/30'
                      : 'bg-white text-candy-choco'
                    } ${isZh && q.reverse ? 'text-xl' : 'text-sm'}`}>
                    {q.reverse ? wTarget(w, target) : wMeaning(w, lang)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <ResultCard ok={finalStars > 0}
            detail={`${t('mg.millionaire.name')} · ${t('mg.coinsPlus', { n: earned })}`}
            stars={finalStars} onExit={onExit} />
        )}
      </div>
    </div>
  );
}

/* ============================== VERDADERO / FALSO ============================== */

export function TrueFalseGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const rounds = useMemo(() => {
    const words = pickPool(10, state.library);
    return words.map((w) => {
      const truthful = Math.random() < 0.5;
      const other = ALL_WORDS.filter((x) => x.id !== w.id)[Math.floor(Math.random() * (ALL_WORDS.length - 1))];
      return { word: w, shown: truthful ? w : other, truthful };
    });
  }, [state.library]);
  const [rIdx, setRIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<'ok' | 'bad' | null>(null);
  const [timeLeft, setTimeLeft] = useState(6);
  const [done, setDone] = useState(false);
  const round = rounds[rIdx];
  const passScore = 7;

  useEffect(() => { setTimeLeft(6); }, [rIdx]);

  useEffect(() => {
    if (done || feedback) return;
    if (timeLeft <= 0) { answer(null); return; }
    const tmr = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(tmr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, done, feedback]);

  const answer = (verdict: boolean | null) => {
    if (feedback || done) return;
    const ok = verdict !== null && verdict === round.truthful;
    if (ok) { setScore((s) => s + 1); sfx.select(); registerCorrect(round.word.id); } else { sfx.wrong(); registerError(round.word.id); }
    setFeedback(ok ? 'ok' : 'bad');
    setTimeout(() => {
      setFeedback(null);
      if (rIdx + 1 >= rounds.length) {
        const final = score + (ok ? 1 : 0);
        const stars = final >= 10 ? 3 : final >= 8 ? 2 : final >= passScore ? 1 : 0;
        if (stars > 0) { completeMinigame(`truefalse-${level}`, stars, final * 5); sfx.win(); } else sfx.lose();
        setDone(true);
      } else setRIdx(rIdx + 1);
    }, 800);
  };

  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.truefalse.name')} · ${t('mg.level', { n: level })}`} progress={`${rIdx + 1}/10`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={rIdx}>
            <div className={`card-float p-6 text-center mb-5 transition-colors ${feedback === 'ok' ? 'ring-4 ring-emerald-400' : feedback === 'bad' ? 'ring-4 ring-candy-pink anim-shake' : ''}`}>
              <p className="text-sm font-bold text-candy-choco/50 mb-3">{t('mg.tf.q')}</p>
              <p className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-5xl' : 'text-3xl'}`}>{wTarget(round.word, target)}</p>
              {isZh && <Pinyin pinyin={round.word.pinyin} tones={round.word.tones} className="text-base mt-1" />}
              <p className="font-display font-bold text-xl text-candy-blueberry my-2">=</p>
              <p className="font-display font-extrabold text-2xl text-candy-choco/80">«{wMeaning(round.shown, lang)}»</p>
              <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-candy-mint to-candy-blueberry transition-all duration-1000 ease-linear" style={{ width: `${(timeLeft / 6) * 100}%` }} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button onClick={() => answer(true)}
                className="btn-candy rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-600 py-4 flex items-center justify-center gap-2 text-lg">
                <Check className="w-6 h-6" /> {t('mg.tf.true')}
              </button>
              <button onClick={() => answer(false)}
                className="btn-candy rounded-2xl bg-gradient-to-b from-slate-500 to-candy-choco py-4 flex items-center justify-center gap-2 text-lg">
                <X className="w-6 h-6" /> {t('mg.tf.false')}
              </button>
            </div>
          </div>
        ) : (
          <ResultCard ok={ok} detail={resultDetail(t, ok, final, 10, ok ? final * 5 : 0, passScore)}
            stars={final >= 10 ? 3 : final >= 8 ? 2 : ok ? 1 : 0} onExit={onExit} />
        )}
      </div>
    </div>
  );
}

/* ============================== PLACAS (tablero dinámico) ============================== */

export function PlacasGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const rounds = useMemo(() => {
    const words = pickPool(8, state.library);
    return words.map((w) => {
      const others = ALL_WORDS.filter((x) => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 5);
      return { word: w, plaques: [...others, w].sort(() => Math.random() - 0.5) };
    });
  }, [state.library]);
  const [rIdx, setRIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(40);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [done, setDone] = useState(false);
  const finished = useRef(false);
  const round = rounds[rIdx];
  const passScore = 6;

  useEffect(() => {
    if (done) return;
    const tmr = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(tmr);
  }, [done]);

  const finish = (final: number) => {
    if (finished.current) return;
    finished.current = true;
    const stars = final >= 8 ? 3 : final >= 7 ? 2 : final >= passScore ? 1 : 0;
    if (stars > 0) { completeMinigame(`placas-${level}`, stars, final * 6); sfx.win(); } else sfx.lose();
    setDone(true);
  };

  useEffect(() => { if (timeLeft === 0) finish(score); }, [timeLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const answer = (id: string) => {
    if (flash || done) return;
    const ok = id === round.word.id;
    if (ok) { setScore((s) => s + 1); sfx.match(); registerCorrect(round.word.id); } else { sfx.wrong(); registerError(round.word.id); setTimeLeft((s) => Math.max(0, s - 3)); }
    setFlash(ok ? 'ok' : 'bad');
    setTimeout(() => {
      setFlash(null);
      if (rIdx + 1 >= rounds.length) finish(score + (ok ? 1 : 0));
      else setRIdx(rIdx + 1);
    }, 350);
  };

  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.placas.name')} · ${t('mg.level', { n: level })}`} progress={`${timeLeft}s`} onExit={onExit} />

        {!done ? (
          <div key={rIdx}>
            <div className={`card-float p-5 text-center mb-5 transition-colors ${flash === 'ok' ? 'ring-4 ring-emerald-400' : flash === 'bad' ? 'ring-4 ring-candy-pink anim-shake' : ''}`}>
              <p className="text-sm font-bold text-candy-choco/50">{t('mg.placas.prompt')}</p>
              <p className="font-display font-extrabold text-3xl text-candy-choco text-balance">«{wMeaning(round.word, lang)}»</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {round.plaques.map((w, i) => (
                <button key={`${rIdx}-${w.id}`} onClick={() => answer(w.id)}
                  style={{ animationDelay: `${i * 0.05}s` }}
                  className={`anim-pop tile-3d rounded-2xl py-5 px-2 font-display font-extrabold cursor-pointer active:scale-90 transition-transform bg-white text-candy-choco ${isZh ? 'text-3xl' : 'text-base'}`}>
                  {wTarget(w, target)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ResultCard ok={ok} detail={resultDetail(t, ok, final, 8, ok ? final * 6 : 0, passScore)}
            stars={final >= 8 ? 3 : final >= 7 ? 2 : ok ? 1 : 0} onExit={onExit} />
        )}
      </div>
    </div>
  );
}

/* ============================== ESPINAS (esquivar bloques trampa) ============================== */

export function EspinasGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const rounds = useMemo(() => {
    const words = pickPool(10, state.library);
    return words.map((w) => {
      const thorns = ALL_WORDS.filter((x) => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 2);
      return { word: w, blocks: [...thorns.map((x) => ({ w: x, thorn: true })), { w, thorn: false }].sort(() => Math.random() - 0.5) };
    });
  }, [state.library]);
  const [rIdx, setRIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [timeLeft, setTimeLeft] = useState(5);
  const [done, setDone] = useState(false);
  const round = rounds[rIdx];
  const passScore = 7;

  useEffect(() => { setTimeLeft(5); }, [rIdx]);

  useEffect(() => {
    if (done || picked !== null) return;
    if (timeLeft <= 0) { advance(false, -1); return; }
    const tmr = setTimeout(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearTimeout(tmr);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, done, picked]);

  const advance = (ok: boolean, idx: number) => {
    setPicked(idx);
    if (ok) { setScore((s) => s + 1); sfx.match(); registerCorrect(round.word.id); }
    else { setScore((s) => Math.max(0, s - 1)); sfx.wrong(); registerError(round.word.id); }
    setTimeout(() => {
      setPicked(null);
      if (rIdx + 1 >= rounds.length) {
        const final = score + (ok ? 1 : -1);
        const stars = final >= 10 ? 3 : final >= 8 ? 2 : final >= passScore ? 1 : 0;
        if (stars > 0) { completeMinigame(`espinas-${level}`, stars, Math.max(0, final) * 5); sfx.win(); } else sfx.lose();
        setDone(true);
      } else setRIdx(rIdx + 1);
    }, 850);
  };

  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.espinas.name')} · ${t('mg.level', { n: level })}`} progress={`${rIdx + 1}/10`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={rIdx}>
            <div className="card-float p-6 text-center mb-5">
              <p className="text-sm font-bold text-candy-choco/50 mb-2">{t('mg.espinas.prompt')}</p>
              <p className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-6xl' : 'text-4xl'}`}>{wTarget(round.word, target)}</p>
              {isZh && <Pinyin pinyin={round.word.pinyin} tones={round.word.tones} className="text-base mt-1" />}
              <button onClick={() => speakTarget(wTarget(round.word, target), target)} aria-label={t('common.listen')}
                className="mt-2 inline-flex items-center gap-1 text-candy-mint font-display font-bold text-xs cursor-pointer active:scale-95 transition-transform">
                <Volume2 className="w-3.5 h-3.5" /> {t('common.listen')}
              </button>
              <div className="mt-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                <div className="h-full bg-gradient-to-r from-candy-pink to-candy-grape transition-all duration-1000 ease-linear" style={{ width: `${(timeLeft / 5) * 100}%` }} />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2.5">
              {round.blocks.map((b, i) => {
                const revealed = picked !== null;
                const isPicked = picked === i;
                return (
                  <button key={`${rIdx}-${i}`} onClick={() => { if (picked === null) advance(!b.thorn, i); }}
                    style={{ animationDelay: `${i * 0.08}s` }}
                    className={`anim-pop tile-3d rounded-2xl py-4 px-1.5 font-display font-bold text-xs cursor-pointer active:scale-90 transition-all min-h-[72px] flex items-center justify-center text-center ${
                      revealed && b.thorn
                        ? `${isPicked ? 'ring-4 ring-candy-pink anim-shake' : ''} bg-gradient-to-b from-slate-700 to-candy-choco text-white`
                        : revealed && !b.thorn
                          ? 'bg-emerald-100 ring-4 ring-emerald-400 text-emerald-800'
                          : 'bg-white text-candy-choco'
                    }`}>
                    {revealed && b.thorn && <span className="absolute -top-1.5 text-[10px]">🌵</span>}
                    {wMeaning(b.w, lang)}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <ResultCard ok={ok} detail={resultDetail(t, ok, Math.max(0, final), 10, ok ? Math.max(0, final) * 5 : 0, passScore)}
            stars={final >= 10 ? 3 : final >= 8 ? 2 : ok ? 1 : 0} onExit={onExit} />
        )}
      </div>
    </div>
  );
}
