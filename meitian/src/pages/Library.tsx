import { useState } from 'react';
import { BookOpen, Volume2, GraduationCap, MessageSquareQuote, Bookmark, BookmarkCheck, TriangleAlert, Flame } from 'lucide-react';
import { useGame } from '../lib/store';
import { getWord, wMeaning, wGrammar, wExample, wTarget, wExampleTarget, type Word } from '../data/vocabulary';
import { speakTarget, sfx } from '../lib/audio';
import { track } from '../lib/analytics';
import { useI18n, targetCode } from '../i18n';
import Pinyin from '../components/Pinyin';
import Modal from '../components/Modal';

/** Botón para marcar/desmarcar una palabra como "complicada". */
function TrickyButton({ id, active, onToggle, label, className = '' }: {
  id: string; active: boolean; onToggle: (id: string) => void; label: string; className?: string;
}) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); sfx.select(); onToggle(id); }}
      aria-label={label}
      aria-pressed={active}
      className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer active:scale-90 transition-all shadow-sm ${
        active ? 'bg-candy-pink text-white' : 'bg-slate-100 text-candy-choco/40 hover:bg-slate-200'
      } ${className}`}
    >
      {active ? <BookmarkCheck className="w-3.5 h-3.5" /> : <Bookmark className="w-3.5 h-3.5" />}
    </button>
  );
}

export default function Library() {
  const { state, toggleTricky } = useGame();
  const { lang, t } = useI18n();
  const target = targetCode(state.profile?.targetLang);
  const isZh = target === 'zh';
  const [openId, setOpenId] = useState<string | null>(null);
  const [tab, setTab] = useState<'all' | 'review'>('all'); // Biblioteca General vs Repaso Inteligente
  const word = openId ? getWord(openId) : null;

  // Repaso inteligente: errores automáticos + palabras marcadas como complicadas
  const reviewIds = [...new Set([...Object.keys(state.errors), ...state.tricky])];

  const card = (id: string, opts: { errors?: number } = {}) => {
    const w: Word = getWord(id);
    const isTricky = state.tricky.includes(id);
    return (
      <button
        key={`${id}-${opts.errors ?? ''}`}
        data-word-id={id}
        onClick={() => { sfx.select(); setOpenId(id); track('dict_open', { wordId: id, review: tab === 'review' }); }}
        aria-label={wTarget(w, target)}
        className="card-float relative p-3 flex flex-col items-center gap-1 cursor-pointer active:scale-95 transition-transform hover:-translate-y-0.5"
      >
        <span className={`font-display font-extrabold text-candy-choco ${isZh ? 'text-2xl' : 'text-sm text-center leading-tight min-h-8 flex items-center'}`}>
          {wTarget(w, target)}
        </span>
        {isZh && <Pinyin pinyin={w.pinyin} tones={w.tones} className="text-[10px]" />}
        <span className="text-[10px] font-bold text-candy-choco/50 text-center leading-tight">{wMeaning(w, lang)}</span>
        <TrickyButton id={id} active={isTricky} onToggle={toggleTricky}
          label={isTricky ? t('lib.trickyOff') : t('lib.trickyOn')} className="absolute top-1.5 right-1.5" />
        {(opts.errors ?? 0) > 0 && (
          <span className="absolute top-1.5 left-1.5 flex items-center gap-0.5 rounded-full bg-rose-100 text-rose-600 px-1.5 py-0.5 font-display font-extrabold text-[9px]">
            <Flame className="w-2.5 h-2.5" />{opts.errors}
          </span>
        )}
      </button>
    );
  };

  return (
    <div className="h-full overflow-y-auto pb-32 pt-20 bg-candy-sky">
      <div className="mx-auto max-w-md px-4">
        <h2 className="font-display font-extrabold text-2xl text-onbg text-center">{t('lib.title')}</h2>
        <p className="text-center text-sm font-semibold text-onbg/50 mt-1 mb-4">
          {t('lib.count', { n: state.library.length })}
        </p>

        {/* Pestañas: Biblioteca General vs Repaso Inteligente */}
        <div className="grid grid-cols-2 gap-2 mb-5" role="tablist">
          {([
            { id: 'all' as const, icon: BookOpen, label: t('lib.tabAll'), count: state.library.length, activeCls: 'from-candy-blueberry to-blue-500' },
            { id: 'review' as const, icon: TriangleAlert, label: t('lib.tabReview'), count: reviewIds.length, activeCls: 'from-rose-400 to-rose-600' },
          ]).map(({ id, icon: Icon, label, count, activeCls }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => { sfx.select(); setTab(id); }}
              className={`rounded-2xl px-3 py-2.5 flex items-center justify-center gap-2 font-display font-extrabold text-sm transition-all cursor-pointer active:scale-95 ${
                tab === id
                  ? `bg-gradient-to-b ${activeCls} text-white tile-3d shadow`
                  : 'bg-white/70 text-candy-choco/55 ring-1 ring-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" /> {label}
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] tabular-nums ${
                tab === id ? 'bg-white/25 text-white' : 'bg-slate-100 text-candy-choco/50'
              }`}>
                {count}
              </span>
            </button>
          ))}
        </div>

        {tab === 'review' ? (
          /* Repaso Inteligente: errores automáticos + palabras marcadas como complicadas */
          reviewIds.length === 0 ? (
            <div className="card-float p-8 text-center">
              <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-candy-mint to-candy-mintdark flex items-center justify-center mb-4 anim-float">
                <BookmarkCheck className="w-8 h-8 text-white" />
              </div>
              <h3 className="font-display font-extrabold text-xl text-candy-choco">{t('lib.reviewEmpty')}</h3>
            </div>
          ) : (
            <>
              {/* Fase 3 — economía desacoplada: el repaso devuelve vidas */}
              <p className="text-xs font-bold text-candy-choco/55 mb-2.5 flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-candy-pink" /> {t('lib.reviewHint')}
              </p>
              <div className="grid grid-cols-3 gap-2.5">
                {reviewIds.map((id) => card(id, { errors: state.errors[id] ?? 0 }))}
              </div>
            </>
          )
        ) : state.library.length === 0 ? (
          <div className="card-float p-8 text-center">
            <div className="w-16 h-16 mx-auto rounded-3xl bg-gradient-to-br from-candy-blueberry to-blue-400 flex items-center justify-center mb-4 anim-float">
              <BookOpen className="w-8 h-8 text-white" />
            </div>
            <h3 className="font-display font-extrabold text-xl text-candy-choco">{t('lib.empty')}</h3>
            <p className="text-sm font-semibold text-candy-choco/55 mt-2 leading-relaxed">
              {t('lib.emptyCta')}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-2.5">
            {state.library.map((id) => card(id, { errors: state.errors[id] ?? 0 }))}
          </div>
        )}
      </div>

      {/* Flashcard detallada: adaptada al par de idiomas elegido */}
      <Modal open={!!word} onClose={() => setOpenId(null)}>
        {word && (
          <div>
            <div className="text-center pb-4 border-b-2 border-dashed border-sky-100">
              <p className={`font-display font-extrabold text-candy-choco leading-tight py-3 ${isZh ? 'text-7xl' : 'text-4xl'}`}>
                {wTarget(word, target)}
              </p>
              {isZh && <div className="block"><Pinyin pinyin={word.pinyin} tones={word.tones} className="text-2xl" /></div>}
              {isZh && (
                <p className="mt-1.5 text-[10px] font-bold text-candy-choco/50">
                  {t('lib.tones')}: <span className="tone-1">1ˉ</span> <span className="tone-2">2ˊ</span>{' '}
                  <span className="tone-3">3ˇ</span> <span className="tone-4">4ˋ</span> <span className="tone-0">5·</span>
                </p>
              )}
              <div className="mt-4 flex items-center justify-center gap-2.5">
                <button
                  onClick={() => speakTarget(wTarget(word, target), target)}
                  className="btn-candy rounded-full bg-gradient-to-b from-candy-mint to-candy-mintdark px-6 py-2.5 inline-flex items-center gap-2"
                >
                  <Volume2 className="w-5 h-5" /> {t('common.listen')}
                </button>
                <button
                  onClick={() => { sfx.select(); toggleTricky(word.id); }}
                  aria-pressed={state.tricky.includes(word.id)}
                  className={`rounded-full px-4 py-2.5 inline-flex items-center gap-1.5 font-display font-bold text-sm cursor-pointer active:scale-95 transition-all tile-3d ${
                    state.tricky.includes(word.id)
                      ? 'bg-gradient-to-b from-candy-pink to-candy-pinkdark text-white'
                      : 'bg-slate-100 text-candy-choco/70'
                  }`}
                >
                  {state.tricky.includes(word.id) ? <BookmarkCheck className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                  {state.tricky.includes(word.id) ? t('lib.trickyOff') : t('lib.trickyOn')}
                </button>
              </div>
            </div>

            <div className="pt-4 space-y-4">
              <div>
                <p className="font-display font-extrabold text-lg text-candy-choco">{wMeaning(word, lang)}</p>
              </div>
              <div className="bg-sky-50 rounded-2xl p-3.5 flex gap-2.5">
                <GraduationCap className="w-5 h-5 text-candy-orange shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-display font-bold text-candy-orange uppercase tracking-wide">{t('lib.usage')}</p>
                  <p className="text-sm font-semibold text-candy-choco/75 mt-0.5 leading-relaxed">{wGrammar(word, lang)}</p>
                </div>
              </div>
              <div className="bg-emerald-50 rounded-2xl p-3.5 flex gap-2.5">
                <MessageSquareQuote className="w-5 h-5 text-candy-mint shrink-0 mt-0.5" />
                <div className="flex-1">
                  <p className="text-xs font-display font-bold text-candy-mintdark uppercase tracking-wide">{t('lib.example')}</p>
                  <p className="font-display font-bold text-lg text-candy-choco mt-1">{wExampleTarget(word, target)}</p>
                  {isZh && <p data-pinyin="true" className="text-xs font-semibold text-candy-choco/50">{word.example.pinyin}</p>}
                  <p className="text-sm font-semibold text-candy-choco/75 mt-0.5">{wExample(word, lang)}</p>
                </div>
                <button onClick={() => speakTarget(wExampleTarget(word, target), target)} aria-label={t('common.listen')}
                  className="self-start w-9 h-9 rounded-full bg-white flex items-center justify-center cursor-pointer active:scale-90 transition-transform shadow-sm shrink-0">
                  <Volume2 className="w-4 h-4 text-candy-mint" />
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
