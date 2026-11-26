import { useEffect, useMemo, useRef, useState } from 'react';
import { Lock, Star, Volume2, ArrowLeft, Trash2, Gamepad2, PenLine, Zap, ChevronDown, Swords, Wifi, Users, Timer} from 'lucide-react';
import { useGame } from '../lib/store';
import { ALL_WORDS, wMeaning, wTarget, wExample, wExampleTarget } from '../data/vocabulary';
import { minigameLevelsUnlocked, MINIGAMES } from '../game/levels';
import { speakTarget, sfx } from '../lib/audio';
import { useI18n, targetCode } from '../i18n';
import { useTesterCheats } from '../lib/buildFlags';
import Pinyin from '../components/Pinyin';
import Elephant from '../components/Elephant';
import WritingScreen from './WritingScreen';
import DuelGame from './DuelGame';
import OnlineDuel from './OnlineDuel';
import QuizDuel from './QuizDuel';
import { pickPool, GameHeader, ResultCard, resultDetail } from './minigames/shared';
import { MillionaireGame, TrueFalseGame, PlacasGame, EspinasGame } from './minigames/ExtraGames';

type Screen = { view: 'list' } | { view: 'tone'; level: number } | { view: 'sentence'; level: number } | { view: 'memory'; level: number } | { view: 'blitz'; level: number } | { view: 'writing' }
  | { view: 'millionaire'; level: number } | { view: 'truefalse'; level: number } | { view: 'placas'; level: number } | { view: 'espinas'; level: number } | { view: 'duel' } | { view: 'online' } | { view: 'quiz' };

export default function Minigames() {
  const { state } = useGame();
  const { t } = useI18n();
  const cheats = useTesterCheats();
  const [screen, setScreen] = useState<Screen>({ view: 'list' });
  const [openId, setOpenId] = useState<string | null>(null); // tarjeta de categoría desplegada
  const unlocked = minigameLevelsUnlocked(state.maxLevel - 1);
  const nextUnlockIn = 20 - ((state.maxLevel - 1) % 20 || 20) + (state.maxLevel - 1);
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  // Qué juegos aplican al idioma de destino elegido
  const available = (id: string) =>
    id === 'tone' ? isZh : id === 'sentence' ? ['zh', 'en', 'es'].includes(target) : true;

  if (screen.view === 'tone') return <ToneGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'sentence') return <SentenceGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'memory') return <MemoryGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'blitz') return <BlitzGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'writing') return <WritingScreen onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'millionaire') return <MillionaireGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'truefalse') return <TrueFalseGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'placas') return <PlacasGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'espinas') return <EspinasGame level={screen.level} onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'duel') return <DuelGame onExit={() => setScreen({ view: 'list' })} />;
  if (screen.view === 'online') return <OnlineDuel onExit={() => setScreen({ view: 'list' })} />;
  // Duelo Relámpago (quiz 1v1 PvP): si nadie se une a la sala, fallback al duelo contra la IA
  if (screen.view === 'quiz') return <QuizDuel onExit={() => setScreen({ view: 'list' })} onFallback={() => setScreen({ view: 'duel' })} />;

  return (
    <div className="h-full overflow-y-auto pb-32 pt-20 bg-candy-sky">
      <div className="mx-auto max-w-md px-4">
        <h2 className="font-display font-extrabold text-2xl text-onbg text-center">{t('mg.title')}</h2>
        <p className="text-center text-sm font-semibold text-onbg/50 mt-1 mb-5">
          {t('mg.subtitle')}
        </p>

        {state.noAds && (
          <p className="card-float p-3 mb-5 text-center text-xs font-bold text-candy-blueberry">{t('mg.premiumAll')}</p>
        )}

        {unlocked === 0 && !state.noAds && (
          <div className="card-float p-5 mb-5 flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-300 to-slate-400 flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-white" />
            </div>
            <p className="text-sm font-bold text-candy-choco/70">
              {t('mg.lockedIntro', { n: 20 })}
            </p>
          </div>
        )}

        {/* Duelo del Elefante: carrera de velocidad contra la IA (Meitian,
            el Elefante Sabio), con sabotajes. Siempre disponible. */}
        <button
          onClick={() => { sfx.select(); setScreen({ view: 'duel' }); }}
          aria-label={t('duel.title')}
          className="card-float w-full p-5 mb-6 flex items-center gap-4 text-left cursor-pointer active:scale-[0.98] transition-transform ring-2 ring-candy-pink/40"
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-100 to-indigo-100 flex items-center justify-center shrink-0 tile-3d">
            <Elephant size={40} />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-extrabold text-lg text-candy-choco">{t('duel.title')}</h3>
              <span className="rounded-full bg-candy-pink/10 text-candy-pink font-display font-extrabold text-[10px] px-2 py-0.5 uppercase tracking-wide">
                {t('duel.badge')}
              </span>
            </div>
            <p className="text-xs font-semibold text-candy-choco/55 leading-snug mt-0.5">{t('duel.cardDesc')}</p>
            <p className="text-xs font-bold text-candy-gold mt-1 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-candy-gold" /> {t('mg.starsTotal', { n: state.minigameStars['duel-1'] ?? 0 })}
            </p>
          </div>
          <Timer className="w-5 h-5 text-candy-pink/60 shrink-0" />
        </button>

        {/* Duelo Online: invita a un amigo con código de sala y compite en
            tiempo real con sabotajes (WebSocket). */}
        <button
          onClick={() => { sfx.select(); setScreen({ view: 'online' }); }}
          aria-label={t('online.title')}
          className="card-float w-full p-5 mb-6 flex items-center gap-4 text-left cursor-pointer active:scale-[0.98] transition-transform ring-2 ring-candy-mint/50"
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-candy-mint to-emerald-500 flex items-center justify-center shrink-0 tile-3d">
            <Wifi className="w-7 h-7 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-extrabold text-lg text-candy-choco">{t('online.title')}</h3>
              <span className="rounded-full bg-emerald-500/10 text-emerald-600 font-display font-extrabold text-[10px] px-2 py-0.5 uppercase tracking-wide">
                {t('online.badge')}
              </span>
            </div>
            <p className="text-xs font-semibold text-candy-choco/55 leading-snug mt-0.5">{t('online.cardDesc')}</p>
            <p className="text-xs font-bold text-candy-gold mt-1 flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-candy-gold" /> {t('mg.starsTotal', { n: state.minigameStars['duel-online-1'] ?? 0 })}
            </p>
          </div>
          <Users className="w-5 h-5 text-candy-mint shrink-0 anim-pulse-soft" />
        </button>

        {/* Duelo Relámpago: PvP — quiz 1v1 cronometrado (5 preguntas) con
            código de sala. La respuesta correcta y la rapidez puntúan. */}
        <button
          onClick={() => { sfx.select(); setScreen({ view: 'quiz' }); }}
          aria-label={t('quiz.title')}
          className="card-float w-full p-5 mb-6 flex items-center gap-4 text-left cursor-pointer active:scale-[0.98] transition-transform ring-2 ring-candy-gold/50"
        >
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-candy-gold to-candy-orange flex items-center justify-center shrink-0 tile-3d">
            <Swords className="w-7 h-7 text-white" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h3 className="font-display font-extrabold text-lg text-candy-choco">{t('quiz.title')}</h3>
              <span className="rounded-full bg-candy-gold/15 text-candy-orange font-display font-extrabold text-[10px] px-2 py-0.5 uppercase tracking-wide">
                {t('quiz.badge')}
              </span>
            </div>
            <p className="text-xs font-semibold text-candy-choco/55 leading-snug mt-0.5">{t('quiz.cardDesc')}</p>
          </div>
          <Zap className="w-5 h-5 text-candy-gold fill-candy-gold shrink-0 anim-pulse-soft" />
        </button>

        {MINIGAMES.map((mg) => {
          const starsTotal = Object.entries(state.minigameStars)
            .filter(([k]) => k.startsWith(mg.id))
            .reduce((a, [, v]) => a + v, 0);
          const canPlay = available(mg.id);
          const expanded = openId === mg.id;
          return (
            <div key={mg.id} className={`card-float p-5 mb-4 ${canPlay ? '' : 'opacity-70'}`}>
              {/* Tarjeta grande de categoría: los stages se despliegan al tocarla */}
              <button
                onClick={() => { if (canPlay) { sfx.select(); setOpenId(expanded ? null : mg.id); } }}
                aria-expanded={expanded}
                aria-label={t(`mg.${mg.id}.name`)}
                className={`w-full flex items-start gap-3 text-left ${canPlay ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${mg.color} flex items-center justify-center shrink-0 tile-3d`}>
                  <Gamepad2 className="w-6 h-6 text-white" />
                </div>
                <div className="flex-1">
                  <h3 className="font-display font-extrabold text-lg text-candy-choco">{t(`mg.${mg.id}.name`)}</h3>
                  <p className="text-xs font-semibold text-candy-choco/55 leading-snug">{t(`mg.${mg.id}.desc`)}</p>
                  <p className="text-xs font-bold text-candy-gold mt-1 flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-candy-gold" /> {t('mg.starsTotal', { n: starsTotal })}
                  </p>
                </div>
                {canPlay && (
                  <ChevronDown className={`w-5 h-5 text-candy-choco/40 shrink-0 mt-1 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`} />
                )}
              </button>
              {!canPlay ? (
                <p className="mt-4 flex items-center gap-2 text-xs font-bold text-candy-choco/45 bg-sky-50 rounded-xl px-3 py-2.5">
                  <Lock className="w-3.5 h-3.5 shrink-0" /> {t('mg.zhOnly')}
                </p>
              ) : expanded && (
                <div className="anim-pop">
                  <div className="flex flex-wrap gap-2 mt-4">
                    {Array.from({ length: Math.max(unlocked, 10) }, (_, i) => i + 1).map((n) => {
                      const open = state.noAds || (cheats && state.tester) || n <= unlocked;
                      const st = state.minigameStars[`${mg.id}-${n}`] ?? 0;
                      return (
                        <button
                          key={n}
                          disabled={!open}
                          onClick={() => { sfx.select(); setScreen({ view: mg.id as Exclude<Screen['view'], 'list' | 'writing'>, level: n }); }}
                          aria-label={`${t(`mg.${mg.id}.name`)} ${t('mg.level', { n })}`}
                          className={`relative w-12 h-12 rounded-xl font-display font-extrabold text-sm flex flex-col items-center justify-center transition-all ${
                            open
                              ? `bg-gradient-to-b ${mg.color} text-white tile-3d cursor-pointer active:scale-90`
                              : 'bg-slate-100/70 text-slate-300 cursor-default'
                          }`}
                        >
                          {open ? n : <Lock className="w-4 h-4" />}
                          {st > 0 && (
                            <span className="absolute -bottom-1.5 flex gap-px">
                              {[1, 2, 3].map((s) => (
                                <Star key={s} className={`w-2.5 h-2.5 ${s <= st ? 'text-candy-gold fill-candy-gold' : 'text-slate-200 fill-slate-100'}`} />
                              ))}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {unlocked > 0 && !state.noAds && (
                    <p className="text-[11px] font-bold text-candy-choco/40 mt-3">
                      {t('mg.levelsNext', { a: unlocked + 1, b: unlocked + 10, n: nextUnlockIn })}
                    </p>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Módulo de Escritura: solo para chino (caracteres) */}
        {isZh ? (
          <button
            onClick={() => { sfx.select(); setScreen({ view: 'writing' }); }}
            className="card-float w-full p-5 mb-4 flex items-center gap-4 cursor-pointer active:scale-[0.98] transition-transform text-left"
          >
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-candy-pink to-slate-500 flex items-center justify-center shrink-0 tile-3d">
              <PenLine className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-display font-extrabold text-lg text-candy-choco">{t('mg.writing')}</h3>
              <p className="text-xs font-semibold text-candy-choco/55 leading-snug">{t('mg.writingDesc')}</p>
            </div>
            <Zap className="w-5 h-5 text-candy-gold shrink-0" />
          </button>
        ) : (
          <div className="card-float w-full p-5 mb-4 flex items-center gap-4 text-left opacity-70">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-slate-300 to-slate-400 flex items-center justify-center shrink-0">
              <PenLine className="w-6 h-6 text-white" />
            </div>
            <div className="flex-1">
              <h3 className="font-display font-extrabold text-lg text-candy-choco">{t('mg.writing')}</h3>
              <p className="text-xs font-bold text-candy-choco/45 leading-snug flex items-center gap-1.5 mt-0.5">
                <Lock className="w-3.5 h-3.5 shrink-0" /> {t('mg.zhOnly')}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ================== helpers compartidos en ./minigames/shared.tsx ================== */

/* ============================== GOLPEA EL TONO (solo chino) ============================== */

function ToneGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { t } = useI18n();
  const questions = useMemo(() => pickPool(10, state.library), [state.library]);
  const [qIdx, setQIdx] = useState(0);
  const [sylIdx, setSylIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [feedback, setFeedback] = useState<'ok' | 'bad' | null>(null);
  const [done, setDone] = useState(false);

  const q = questions[qIdx];
  const passScore = 7;

  useEffect(() => {
    setSylIdx(Math.floor(Math.random() * q.tones.length));
  }, [qIdx, q.tones.length]);

  useEffect(() => {
    if (!done) speakTarget(q.hanzi, 'zh');
  }, [qIdx, done, q.hanzi]);

  const answer = (tone: number) => {
    if (feedback) return;
    const correct = q.tones[sylIdx] === tone || (q.tones[sylIdx] === 0 && tone === 3);
    if (correct) { setScore((s) => s + 1); sfx.match(); setFeedback('ok'); registerCorrect(q.id); }
    else { sfx.wrong(); setFeedback('bad'); registerError(q.id); }
    setTimeout(() => {
      setFeedback(null);
      if (qIdx + 1 >= questions.length) {
        const final = score + (correct ? 1 : 0);
        const stars = final >= 10 ? 3 : final >= 8 ? 2 : final >= passScore ? 1 : 0;
        if (stars > 0) { completeMinigame(`tone-${level}`, stars, final * 5); sfx.win(); } else sfx.lose();
        setDone(true);
      } else setQIdx(qIdx + 1);
    }, 800);
  };

  const syllables = q.hanzi.split('');
  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.tone.name')} · ${t('mg.level', { n: level })}`} progress={`${qIdx + 1}/10`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={qIdx}>
            <div className="card-float p-6 text-center mb-5">
              <p className="text-sm font-bold text-candy-choco/50 mb-2">{t('mg.tone.q')}</p>
              <div className="flex items-center justify-center gap-1">
                {syllables.map((ch, i) => (
                  <span key={i} className={`font-display font-extrabold text-5xl px-1 rounded-xl ${
                    i === sylIdx ? 'text-candy-pink bg-slate-50 ring-2 ring-candy-pink/40' : 'text-candy-choco/35'
                  }`}>
                    {ch}
                  </span>
                ))}
              </div>
              {/* Sin pinyin ni marcas de tono: la respuesta se deduce SOLO del audio neuronal */}
              <button onClick={() => speakTarget(q.hanzi, 'zh')} aria-label={t('common.listen')}
                className="btn-candy mt-4 rounded-full bg-gradient-to-b from-candy-mint to-candy-mintdark px-6 py-2.5 flex items-center gap-2 mx-auto">
                <Volume2 className="w-5 h-5" /> {t('common.listen')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[1, 2, 3, 4].map((tone) => (
                <button key={tone} onClick={() => answer(tone)}
                  className={`tile-3d rounded-2xl py-4 px-3 font-display font-bold text-sm cursor-pointer active:scale-95 transition-all bg-white text-left ${
                    feedback === 'ok' && q.tones[sylIdx] === tone ? 'ring-4 ring-emerald-400' : ''
                  } ${feedback === 'bad' && q.tones[sylIdx] !== tone ? 'opacity-60' : ''}`}>
                  <span className="block w-8 h-8 rounded-lg mb-1.5 flex items-center justify-center text-lg font-extrabold text-white"
                    style={{ background: ['', '#e5484d', '#f76b15', '#30a46c', '#3e63dd'][tone] }}>
                    {tone}
                  </span>
                  <span className="text-candy-choco/80">{t(`tone.${tone}`)}</span>
                </button>
              ))}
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

/* ========================== CONSTRUCTOR DE FRASES (zh/en/es) ========================== */

function SentenceGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const sentences = useMemo(() => pickPool(5, state.library), [state.library]);
  const [sIdx, setSIdx] = useState(0);
  const [picked, setPicked] = useState<number[]>([]);
  const [wrong, setWrong] = useState(false);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const w = sentences[sIdx];
  const sentenceTarget = wExampleTarget(w, target); // frase en el idioma a aprender
  const sentenceNative = wExample(w, lang);         // traducción al idioma nativo
  const splitUnits = (s: string) =>
    isZh ? s.replace(/[，。！？!?,.\s]/g, '').split('') : s.replace(/[，。！？!?,.\s]+/g, ' ').trim().split(' ').filter(Boolean);

  const units = useMemo(() => {
    const arr = splitUnits(sentenceTarget).map((c, i) => ({ c, i }));
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    return arr;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [w, target]);
  const targetUnits = splitUnits(sentenceTarget);
  const passScore = 4;

  const pick = (ci: number) => {
    if (picked.includes(ci)) return;
    const next = [...picked, ci];
    const pos = next.length - 1;
    if (units[ci].c !== targetUnits[pos]) {
      sfx.wrong(); setWrong(true); registerError(w.id);
      setTimeout(() => { setWrong(false); setPicked([]); }, 500);
      return;
    }
    sfx.select();
    setPicked(next);
    if (next.length === targetUnits.length) {
      registerCorrect(w.id);
      setScore((s) => s + 1);
      sfx.match();
      speakTarget(sentenceTarget, target);
      setTimeout(() => {
        setPicked([]);
        if (sIdx + 1 >= sentences.length) {
          const final = score + 1;
          const stars = final >= 5 ? 3 : final >= 4 ? 2 : 0;
          if (final >= passScore) { completeMinigame(`sentence-${level}`, Math.max(stars, 1), final * 8); sfx.win(); } else sfx.lose();
          setDone(true);
        } else setSIdx(sIdx + 1);
      }, 900);
    }
  };

  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.sentence.name')} · ${t('mg.level', { n: level })}`} progress={`${sIdx + 1}/5`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={sIdx}>
            <div className="card-float p-6 mb-5">
              <p className="text-sm font-bold text-candy-choco/50">{t('mg.sentence.prompt')}</p>
              <p className="font-display font-extrabold text-xl text-candy-choco mt-1 text-balance">«{sentenceNative}»</p>
              <div className={`mt-4 min-h-14 rounded-2xl border-2 border-dashed ${wrong ? 'border-candy-pink bg-slate-50 anim-shake' : 'border-sky-200 bg-sky-50/50'} flex flex-wrap items-center gap-1.5 p-2.5`}>
                {picked.map((ci) => (
                  <span key={ci} className={`font-display font-extrabold text-candy-choco bg-white rounded-lg px-2 py-0.5 shadow-sm anim-pop ${isZh ? 'text-2xl' : 'text-lg'}`}>
                    {units[ci].c}
                  </span>
                ))}
                {picked.length === 0 && <span className="text-sm font-semibold text-candy-choco/35">{t('mg.sentence.placeholder')}</span>}
              </div>
              <div className="flex gap-2 mt-3">
                <button onClick={() => setPicked((p) => p.slice(0, -1))} disabled={picked.length === 0}
                  className="btn-candy rounded-xl bg-gradient-to-b from-slate-300 to-slate-400 px-4 py-2 flex items-center gap-1.5 text-sm disabled:opacity-40">
                  <Trash2 className="w-4 h-4" /> {t('mg.sentence.reset')}
                </button>
                <button onClick={() => speakTarget(sentenceTarget, target)}
                  className="btn-candy rounded-xl bg-gradient-to-b from-candy-mint to-candy-mintdark px-4 py-2 flex items-center gap-1.5 text-sm">
                  <Volume2 className="w-4 h-4" /> {t('mg.memory.replay')}
                </button>
              </div>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5">
              {units.map(({ c, i }) => (
                <button key={i} onClick={() => pick(i)} disabled={picked.includes(i)}
                  className={`tile-3d rounded-2xl font-display font-extrabold cursor-pointer active:scale-90 transition-all ${
                    isZh ? 'w-14 h-14 text-2xl' : 'px-4 h-12 text-base'
                  } ${picked.includes(i) ? 'opacity-20 scale-90 bg-white' : 'bg-white text-candy-choco'}`}>
                  {c}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ResultCard ok={ok} detail={resultDetail(t, ok, final, 5, ok ? final * 8 : 0, passScore)}
            stars={final >= 5 ? 3 : ok ? 2 : 0} onExit={onExit} />
        )}
      </div>
    </div>
  );
}

/* ========================== MEMORIA AUDITIVA (todos los idiomas) ========================== */

function MemoryGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const rounds = useMemo(() => {
    const words = pickPool(10, state.library);
    return words.map((w) => {
      const others = ALL_WORDS.filter((x) => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
      const options = [...others, w].sort(() => Math.random() - 0.5);
      return { word: w, options };
    });
  }, [state.library]);
  const [rIdx, setRIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const round = rounds[rIdx];
  const passScore = 7;

  useEffect(() => {
    if (!done) {
      const tmr = setTimeout(() => speakTarget(wTarget(round.word, target), target), 400);
      return () => clearTimeout(tmr);
    }
  }, [rIdx, done, round.word, target]);

  const answer = (id: string) => {
    if (picked) return;
    setPicked(id);
    const okId = id === round.word.id;
    if (okId) { setScore((s) => s + 1); sfx.match(); registerCorrect(round.word.id); } else { sfx.wrong(); registerError(round.word.id); }
    setTimeout(() => {
      setPicked(null);
      if (rIdx + 1 >= rounds.length) {
        const final = score + (okId ? 1 : 0);
        const stars = final >= 10 ? 3 : final >= 8 ? 2 : final >= passScore ? 1 : 0;
        if (stars > 0) { completeMinigame(`memory-${level}`, stars, final * 5); sfx.win(); } else sfx.lose();
        setDone(true);
      } else setRIdx(rIdx + 1);
    }, 850);
  };

  const final = score;
  const ok = final >= passScore;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <GameHeader title={`${t('mg.memory.name')} · ${t('mg.level', { n: level })}`} progress={`${rIdx + 1}/10`} onExit={onExit} />

        {!done ? (
          <div className="anim-pop" key={rIdx}>
            <div className="card-float p-6 text-center mb-5">
              <p className="text-sm font-bold text-candy-choco/50 mb-3">{t('mg.memory.prompt')}</p>
              <button onClick={() => speakTarget(wTarget(round.word, target), target)} aria-label={t('mg.memory.replay')}
                className="btn-candy rounded-full bg-gradient-to-b from-candy-grape to-slate-600 w-20 h-20 inline-flex items-center justify-center">
                <Volume2 className="w-9 h-9" />
              </button>
              <p className="text-[11px] font-bold text-candy-choco/40 mt-3">{t('mg.memory.noText')}</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {round.options.map((w) => {
                const stateCls = picked === null ? '' : w.id === round.word.id ? 'ok' : w.id === picked ? 'bad' : 'dim';
                return (
                  <button key={w.id} onClick={() => answer(w.id)}
                    className={`tile-3d rounded-2xl py-5 px-2 font-display font-extrabold cursor-pointer active:scale-95 transition-all ${
                      isZh ? 'text-3xl' : 'text-lg'
                    } ${
                      stateCls === 'ok' ? 'bg-emerald-100 ring-4 ring-emerald-400 text-emerald-800'
                      : stateCls === 'bad' ? 'bg-slate-100 ring-4 ring-candy-pink text-slate-700'
                      : stateCls === 'dim' ? 'bg-white/50 text-candy-choco/30'
                      : 'bg-white text-candy-choco'
                    }`}>
                    {wTarget(w, target)}
                  </button>
                );
              })}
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

/* =========================== RETO RELÁMPAGO (todos los idiomas) =========================== */

function BlitzGame({ level, onExit }: { level: number; onExit: () => void }) {
  const { state, completeMinigame, registerError, registerCorrect } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const pool = useMemo(() => pickPool(30, state.library), [state.library]);
  const [timeLeft, setTimeLeft] = useState(60);
  const [qIdx, setQIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [done, setDone] = useState(false);
  const finished = useRef(false);

  const question = useMemo(() => {
    const w = pool[qIdx % pool.length];
    const others = ALL_WORDS.filter((x) => x.id !== w.id).sort(() => Math.random() - 0.5).slice(0, 3);
    return { word: w, options: [...others, w].sort(() => Math.random() - 0.5) };
  }, [qIdx, pool]);

  useEffect(() => {
    if (done) return;
    const tmr = setInterval(() => setTimeLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(tmr);
  }, [done]);

  useEffect(() => {
    if (timeLeft === 0 && !finished.current) {
      finished.current = true;
      const stars = score >= 15 ? 3 : score >= 10 ? 2 : score >= 6 ? 1 : 0;
      if (stars > 0) { completeMinigame(`blitz-${level}`, stars, score * 3); sfx.win(); } else sfx.lose();
      setDone(true);
    }
  }, [timeLeft, score, level, completeMinigame]);

  const answer = (id: string) => {
    if (flash || done) return;
    const okId = id === question.word.id;
    if (okId) { setScore((s) => s + 1); setStreak((s) => s + 1); sfx.select(); registerCorrect(question.word.id); }
    else { setStreak(0); sfx.wrong(); registerError(question.word.id); }
    setFlash(okId ? 'ok' : 'bad');
    setTimeout(() => { setFlash(null); setQIdx((i) => i + 1); }, 280);
  };

  const stars = score >= 15 ? 3 : score >= 10 ? 2 : score >= 6 ? 1 : 0;
  const ok = stars > 0;

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <div className="card-float flex items-center gap-2 px-3 py-2 mb-6">
          <button onClick={onExit} aria-label="back"
            className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco">{t('mg.blitz.name')} · {t('mg.level', { n: level })}</span>
          <span className={`ml-auto font-display font-extrabold tabular-nums ${timeLeft <= 10 ? 'text-candy-pink anim-pulse-soft' : 'text-candy-choco'}`}>
            {timeLeft}s
          </span>
        </div>

        {!done ? (
          <div key={qIdx}>
            <div className={`card-float p-6 text-center mb-5 transition-colors ${flash === 'ok' ? 'ring-4 ring-emerald-400' : flash === 'bad' ? 'ring-4 ring-candy-pink anim-shake' : ''}`}>
              <div className="flex items-center justify-center gap-2 mb-1">
                <Zap className={`w-4 h-4 ${streak >= 3 ? 'text-candy-gold fill-candy-gold' : 'text-candy-choco/25'}`} />
                <span className="font-display font-bold text-sm text-candy-choco/60">
                  {t('mg.blitz.hits', { n: score })}{streak >= 3 ? ` · ${t('mg.blitz.streak', { n: streak })}` : ''}
                </span>
              </div>
              <p className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-6xl' : 'text-4xl'}`}>{wTarget(question.word, target)}</p>
              {isZh && <Pinyin pinyin={question.word.pinyin} tones={question.word.tones} className="text-base mt-1" />}
              <button onClick={() => speakTarget(wTarget(question.word, target), target)} aria-label={t('common.listen')}
                className="mt-1 inline-flex items-center gap-1 text-candy-mint font-display font-bold text-xs cursor-pointer active:scale-95 transition-transform">
                <Volume2 className="w-3.5 h-3.5" /> {t('common.listen')}
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {question.options.map((w) => (
                <button key={w.id} onClick={() => answer(w.id)}
                  className="tile-3d rounded-2xl py-4 px-3 bg-white font-display font-bold text-sm text-candy-choco cursor-pointer active:scale-95 transition-transform">
                  {wMeaning(w, lang)}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <ResultCard ok={ok}
            detail={`${t('mg.blitz.hits', { n: score })} · 60s${ok ? ` · ${t('mg.coinsPlus', { n: score * 3 })}` : ` (${t('mg.need', { n: 6 })})`}`}
            stars={stars} onExit={onExit} />
        )}
      </div>
    </div>
  );
}
