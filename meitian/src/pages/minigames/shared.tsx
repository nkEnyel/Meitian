import { Star, ArrowLeft, Check } from 'lucide-react';
import { ALL_WORDS, type Word } from '../../data/vocabulary';
import { useI18n } from '../../i18n';

/** Pool de palabras: prioriza la biblioteca del jugador; si falta, todo el vocabulario. */
export function pickPool(count: number, library: string[]): Word[] {
  const lib = library.map((id) => ALL_WORDS.find((w) => w.id === id)).filter(Boolean) as Word[];
  const pool = lib.length >= count ? lib : ALL_WORDS;
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a.slice(0, count);
}

export function GameHeader({ title, progress, onExit }: { title: string; progress: string; onExit: () => void }) {
  return (
    <div className="card-float flex items-center gap-2 px-3 py-2 mb-6">
      <button onClick={onExit} aria-label="back"
        className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
        <ArrowLeft className="w-4 h-4 text-candy-choco" />
      </button>
      <span className="font-display font-extrabold text-candy-choco">{title}</span>
      <span className="ml-auto font-display font-bold text-sm text-candy-choco/60 tabular-nums">{progress}</span>
    </div>
  );
}

export function ResultCard({ ok, detail, stars, onExit }: {
  ok: boolean; detail: string; stars: number; onExit: () => void;
}) {
  const { t } = useI18n();
  return (
    <div className="card-float p-8 text-center anim-pop mt-10">
      <h3 className="font-display font-extrabold text-3xl text-candy-choco">{ok ? t('mg.passTitle') : t('mg.failTitle')}</h3>
      <div className="flex justify-center gap-2 my-4">
        {[1, 2, 3].map((s) => (
          <Star key={s} style={{ animationDelay: `${s * 0.15}s` }}
            className={`anim-star w-11 h-11 ${s <= stars ? 'text-candy-gold fill-candy-gold' : 'text-slate-200 fill-slate-100'}`} />
        ))}
      </div>
      <p className="font-semibold text-candy-choco/60">{detail}</p>
      <button onClick={onExit}
        className="btn-candy mt-6 w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2">
        <Check className="w-5 h-5" /> {t('common.back')}
      </button>
    </div>
  );
}

/** Detalle del resultado: "a de t" + perlas ganadas o mínimo necesario. */
export function resultDetail(t: (k: string, v?: Record<string, string | number>) => string, ok: boolean, correct: number, total: number, coins: number, need: number): string {
  return `${t('mg.result', { a: correct, t: total })}${ok && coins > 0 ? ` · ${t('mg.coinsPlus', { n: coins })}` : !ok ? ` (${t('mg.need', { n: need })})` : ''}`;
}
