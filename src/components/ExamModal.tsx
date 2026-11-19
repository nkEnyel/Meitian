import { useMemo, useState } from 'react';
import { GraduationCap, Volume2, Check, X, Star } from 'lucide-react';
import { wordsForHsk, wMeaning, wTarget, type Word } from '../data/vocabulary';
import { useGame } from '../lib/store';
import { speakTarget, sfx } from '../lib/audio';
import { useI18n, targetCode } from '../i18n';
import Pinyin from './Pinyin';

type QType = 'h2m' | 'm2h' | 'tone';
interface Q { word: Word; type: QType; options: string[]; correct: number }

/** Genera 10 preguntas adaptadas al par de idiomas; los tonos solo aplican al chino. */
function buildQuestions(hsk: number, lang: string, target: string): Q[] {
  const pool = [...wordsForHsk(hsk)];
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const types: QType[] = target === 'zh' ? ['h2m', 'm2h', 'tone'] : ['h2m', 'm2h'];
  return pool.slice(0, 10).map((w, i) => {
    const type = types[i % types.length];
    const others = pool.filter((x) => x.id !== w.id);
    const shuffled = [...others].sort(() => Math.random() - 0.5).slice(0, 3);
    if (type === 'tone') {
      const correct = w.tones[0] || 3;
      return { word: w, type, options: ['1', '2', '3', '4'], correct: correct - 1 };
    }
    if (type === 'h2m') {
      const mine = wMeaning(w, lang);
      const options = [...new Set([...shuffled.map((x) => wMeaning(x, lang)), mine])];
      while (options.length < 4) options.push(mine + ' ');
      return { word: w, type, options: options.sort(() => Math.random() - 0.5), correct: 0 };
    }
    const mineT = wTarget(w, target);
    const options = [...new Set([...shuffled.map((x) => wTarget(x, target)), mineT])];
    while (options.length < 4) options.push(mineT + ' ');
    const opts = options.sort(() => Math.random() - 0.5);
    return { word: w, type: 'm2h' as QType, options: opts, correct: opts.indexOf(mineT) };
  }).map((q) => q.type === 'h2m'
    ? { ...q, correct: q.options.indexOf(wMeaning(q.word, lang)) }
    : q);
}

export default function ExamModal({ hsk, onPass, onClose }: { hsk: number; onPass: () => void; onClose: () => void }) {
  const { state, passExam } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const [runId, setRunId] = useState(0);
  const questions = useMemo(() => buildQuestions(hsk, lang, target), [hsk, runId, lang, target]); // eslint-disable-line react-hooks/exhaustive-deps
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);
  const q = questions[idx];
  const passed = score >= 8;
  const toneLabels = [1, 2, 3, 4].map((n) => t(`tone.${n}`));

  const answer = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    const ok = i === q.correct;
    if (ok) { setScore((s) => s + 1); sfx.match(); } else sfx.wrong();
    setTimeout(() => {
      setPicked(null);
      if (idx + 1 >= questions.length) {
        const final = score + (ok ? 1 : 0);
        if (final >= 8) { passExam(hsk); sfx.win(); } else sfx.lose();
        setFinished(true);
      } else setIdx(idx + 1);
    }, 750);
  };

  const retry = () => { setRunId((r) => r + 1); setIdx(0); setScore(0); setPicked(null); setFinished(false); };

  return (
    <div className="fixed inset-0 z-50 bg-candy-choco/50 backdrop-blur-[2px] flex items-center justify-center p-5" role="dialog" aria-modal="true">
      <div className="anim-pop card-float w-full max-w-sm p-6 max-h-[85dvh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
        {!finished ? (
          <>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-candy-grape to-slate-500 flex items-center justify-center shrink-0">
                <GraduationCap className="w-6 h-6 text-white" />
              </div>
              <div>
                <h3 className="font-display font-extrabold text-lg text-candy-choco leading-tight">
                  {t(isZh ? 'exam.title' : 'exam.titleGen', { n: hsk })}
                </h3>
                <p className="text-xs font-bold text-candy-choco/50">{t('exam.progress', { i: idx + 1, t: 10, m: 8 })}</p>
              </div>
              <span className="ml-auto font-display font-extrabold text-candy-mint tabular-nums">{score}✓</span>
            </div>

            <div className="bg-sky-50 rounded-2xl p-4 text-center mb-4">
              {q.type === 'h2m' && (
                <>
                  <p className="text-xs font-bold text-candy-choco/50 mb-1">{t('exam.qH2m')}</p>
                  <p className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-4xl' : 'text-2xl'}`}>{wTarget(q.word, target)}</p>
                  {isZh && <Pinyin pinyin={q.word.pinyin} tones={q.word.tones} className="text-sm" />}
                  <button onClick={() => speakTarget(wTarget(q.word, target), target)} aria-label={t('common.listen')}
                    className="mt-2 inline-flex items-center gap-1.5 text-candy-mint font-display font-bold text-sm cursor-pointer active:scale-95 transition-transform">
                    <Volume2 className="w-4 h-4" /> {t('common.listen')}
                  </button>
                </>
              )}
              {q.type === 'm2h' && (
                <>
                  <p className="text-xs font-bold text-candy-choco/50 mb-1">{t('exam.qM2h')}</p>
                  <p className="font-display font-extrabold text-2xl text-candy-choco">«{wMeaning(q.word, lang)}»</p>
                </>
              )}
              {q.type === 'tone' && (
                <>
                  <p className="text-xs font-bold text-candy-choco/50 mb-1">{t('exam.qTone')}</p>
                  <p className="font-display font-extrabold text-4xl text-candy-choco">{q.word.hanzi}</p>
                  <button onClick={() => speakTarget(q.word.hanzi, 'zh')} aria-label={t('common.listen')}
                    className="mt-2 inline-flex items-center gap-1.5 text-candy-mint font-display font-bold text-sm cursor-pointer active:scale-95 transition-transform">
                    <Volume2 className="w-4 h-4" /> {t('common.listen')}
                  </button>
                </>
              )}
            </div>

            <div className="space-y-2">
              {q.options.map((opt, i) => {
                const st = picked === null ? '' : i === q.correct ? 'ok' : i === picked ? 'bad' : 'dim';
                return (
                  <button key={i} onClick={() => answer(i)}
                    className={`tile-3d w-full rounded-2xl py-3 px-4 font-display font-bold text-[15px] text-left cursor-pointer active:scale-[0.98] transition-all flex items-center gap-2 ${
                      st === 'ok' ? 'bg-emerald-100 ring-2 ring-emerald-400 text-emerald-800'
                      : st === 'bad' ? 'bg-slate-100 ring-2 ring-candy-pink text-slate-700'
                      : st === 'dim' ? 'bg-sky-50/50 text-candy-choco/40'
                      : 'bg-sky-50 text-candy-choco'
                    }`}>
                    {st === 'ok' && <Check className="w-4 h-4 shrink-0" />}
                    {st === 'bad' && <X className="w-4 h-4 shrink-0" />}
                    <span className={q.type === 'm2h' && isZh ? 'font-display text-xl' : ''}>
                      {q.type === 'tone' ? toneLabels[i] : opt}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <div className="text-center">
            <div className={`w-16 h-16 mx-auto rounded-3xl flex items-center justify-center mb-3 ${
              passed ? 'bg-gradient-to-br from-candy-mint to-emerald-500' : 'bg-gradient-to-br from-slate-300 to-slate-400'
            }`}>
              <GraduationCap className="w-8 h-8 text-white" />
            </div>
            <h3 className="font-display font-extrabold text-2xl text-candy-choco">
              {passed ? t('exam.passTitle', { n: hsk }) : t('exam.failTitle')}
            </h3>
            {passed && (
              <div className="flex justify-center gap-1.5 my-3">
                {[1, 2, 3].map((s) => (
                  <Star key={s} style={{ animationDelay: `${s * 0.15}s` }} className="anim-star w-9 h-9 text-candy-gold fill-candy-gold" />
                ))}
              </div>
            )}
            <p className="font-semibold text-candy-choco/60 text-sm mt-1">
              {passed
                ? t('exam.passDesc', { a: score, t: 10, h: Math.min(5, hsk + 1) })
                : t('exam.failDesc', { a: score, t: 10, m: 8 })}
            </p>
            {passed ? (
              <button onClick={onPass}
                className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5 text-lg">
                {t('common.continue')}
              </button>
            ) : (
              <div className="flex gap-2.5 mt-5">
                <button onClick={onClose}
                  className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-slate-300 to-slate-400 py-3">
                  {t('exam.toMap')}
                </button>
                <button onClick={retry}
                  className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3">
                  {t('exam.retry')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
