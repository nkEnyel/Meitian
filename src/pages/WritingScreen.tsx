import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Volume2, Eraser, Check, ChevronRight, Star, PenLine } from 'lucide-react';
import { useGame } from '../lib/store';
import { ALL_WORDS, getWord, wMeaning } from '../data/vocabulary';
import { speakTarget, sfx } from '../lib/audio';
import { useI18n } from '../i18n';
import Pinyin from '../components/Pinyin';
import Modal from '../components/Modal';

const SIZE = 600; // resolución interna del canvas

export default function WritingScreen({ onExit }: { onExit: () => void }) {
  const { state, addCoins } = useGame();
  const { lang, t } = useI18n();
  const pool = state.library.length >= 3 ? state.library.map(getWord) : ALL_WORDS.slice(0, 12);
  const [wordIdx, setWordIdx] = useState(0);
  const word = pool[wordIdx % pool.length];
  const char = word.hanzi.slice(0, 1); // practicamos el primer carácter

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const hasInk = useRef(false);
  const [result, setResult] = useState<{ coverage: number; stars: number; coins: number } | null>(null);

  const setup = useCallback(() => {
    const c = canvasRef.current;
    if (!c) return;
    c.width = SIZE;
    c.height = SIZE;
    const ctx = c.getContext('2d')!;
    ctx.clearRect(0, 0, SIZE, SIZE);
    // Rejilla 米字格
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(SIZE / 2, 0); ctx.lineTo(SIZE / 2, SIZE);
    ctx.moveTo(0, SIZE / 2); ctx.lineTo(SIZE, SIZE / 2);
    ctx.moveTo(0, 0); ctx.lineTo(SIZE, SIZE);
    ctx.moveTo(SIZE, 0); ctx.lineTo(0, SIZE);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255, 77, 109, 0.3)';
    ctx.lineWidth = 3;
    ctx.strokeRect(2, 2, SIZE - 4, SIZE - 4);
    // Carácter guía
    ctx.font = `${SIZE * 0.62}px "Kaiti SC", "STKaiti", "KaiTi", "PingFang SC", "Microsoft YaHei", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(74, 44, 58, 0.10)';
    ctx.fillText(char, SIZE / 2, SIZE / 2 + SIZE * 0.03);
    hasInk.current = false;
  }, [char]);

  useEffect(setup, [setup]);

  const pos = (e: React.PointerEvent) => {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * SIZE, y: ((e.clientY - r.top) / r.height) * SIZE };
  };

  const start = (e: React.PointerEvent) => {
    drawing.current = true;
    last.current = pos(e);
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const move = (e: React.PointerEvent) => {
    if (!drawing.current || !last.current) return;
    const ctx = canvasRef.current!.getContext('2d')!;
    const p = pos(e);
    ctx.strokeStyle = '#2563eb';
    ctx.lineWidth = 26;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
    hasInk.current = true;
  };

  const end = () => { drawing.current = false; last.current = null; };

  /** Evaluación: cobertura del glifo guía frente a tinta del usuario + penalización por salirse. */
  const evaluate = () => {
    if (!hasInk.current) { sfx.wrong(); return; }
    const guide = document.createElement('canvas');
    guide.width = SIZE; guide.height = SIZE;
    const g = guide.getContext('2d')!;
    g.font = `${SIZE * 0.62}px "Kaiti SC", "STKaiti", "KaiTi", "PingFang SC", "Microsoft YaHei", serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#000';
    g.fillText(char, SIZE / 2, SIZE / 2 + SIZE * 0.03);
    const gData = g.getImageData(0, 0, SIZE, SIZE).data;

    const uCtx = canvasRef.current!.getContext('2d')!;
    const uData = uCtx.getImageData(0, 0, SIZE, SIZE).data;

    let glyph = 0, hit = 0, ink = 0;
    for (let i = 3; i < gData.length; i += 16) { // muestreo 1 de cada 4 píxeles
      const gOn = gData[i] > 60;
      // el usuario pinta en azul #2563eb: canal azul alto, rojo bajo
      const uOn = uData[i] > 150 && uData[i - 1] > 180 && uData[i - 3] < 120;
      if (gOn) glyph++;
      if (uOn) { ink++; if (gOn) hit++; }
    }
    const coverage = glyph ? hit / glyph : 0;
    const spill = ink ? 1 - hit / ink : 0;
    const score = Math.max(0, Math.round(coverage * 100 - spill * 45));
    const stars = score >= 80 ? 3 : score >= 62 ? 2 : score >= 45 ? 1 : 0;
    const coins = stars * 15;
    if (coins > 0) { addCoins(coins); sfx.win(); } else sfx.wrong();
    setResult({ coverage: score, stars, coins });
  };

  const next = () => {
    setResult(null);
    setWordIdx((i) => i + 1);
  };

  return (
    <div className="min-h-dvh bg-candy-sky">
      <div className="mx-auto max-w-md px-4 pt-20 pb-8">
        <div className="card-float flex items-center gap-2 px-3 py-2 mb-5">
          <button onClick={onExit} aria-label={t('common.back')}
            className="w-9 h-9 rounded-full bg-slate-50 flex items-center justify-center cursor-pointer active:scale-90 transition-transform">
            <ArrowLeft className="w-4 h-4 text-candy-choco" />
          </button>
          <span className="font-display font-extrabold text-candy-choco flex items-center gap-2">
            <PenLine className="w-4 h-4 text-candy-pink" /> {t('wr.title')}
          </span>
          <span className="ml-auto font-display font-bold text-sm text-candy-choco/50">{wMeaning(word, lang)}</span>
        </div>

        <div className="text-center mb-3">
          <span className="font-display font-extrabold text-3xl text-candy-choco">{word.hanzi}</span>
          <Pinyin pinyin={word.pinyin} tones={word.tones} className="text-base ml-2" />
          <p className="text-xs font-semibold text-candy-choco/50 mt-1">{t('wr.instruction')}</p>
        </div>

        <div className="card-float p-3">
          <canvas
            ref={canvasRef}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
            className="w-full aspect-square rounded-2xl touch-none cursor-crosshair bg-white"
            aria-label={`Lienzo de escritura del carácter ${char}`}
          />
        </div>

        <div className="flex gap-2.5 mt-4">
          <button onClick={setup}
            className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-slate-300 to-slate-400 py-3 flex items-center justify-center gap-1.5">
            <Eraser className="w-4 h-4" /> {t('wr.clear')}
          </button>
          <button onClick={() => speakTarget(word.hanzi, 'zh')}
            className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3 flex items-center justify-center gap-1.5">
            <Volume2 className="w-4 h-4" /> {t('common.listen')}
          </button>
          <button onClick={evaluate}
            className="btn-candy flex-1 rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3 flex items-center justify-center gap-1.5">
            <Check className="w-4 h-4" /> {t('wr.evaluate')}
          </button>
        </div>

        <button onClick={next}
          className="btn-candy mt-2.5 w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-500 py-3 flex items-center justify-center gap-1.5">
          {t('wr.next')} <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <Modal open={!!result} onClose={() => setResult(null)}>
        {result && (
          <div className="text-center">
            <h3 className="font-display font-extrabold text-2xl text-candy-choco">
              {result.stars >= 2 ? t('wr.great') : result.stars === 1 ? t('wr.good') : t('wr.practice')}
            </h3>
            <div className="flex justify-center gap-2 my-3">
              {[1, 2, 3].map((s) => (
                <Star key={s} style={{ animationDelay: `${s * 0.15}s` }}
                  className={`anim-star w-10 h-10 ${s <= result.stars ? 'text-candy-gold fill-candy-gold' : 'text-slate-100 fill-slate-100'}`} />
              ))}
            </div>
            <p className="font-semibold text-candy-choco/60 text-sm">
              {t('wr.precision', { n: result.coverage })}{result.coins > 0 ? ` · ${t('mg.coinsPlus', { n: result.coins })}` : ` · ${t('wr.coverMore')}`}
            </p>
            <button onClick={() => { setResult(null); setup(); }}
              className="btn-candy mt-5 w-full rounded-2xl bg-gradient-to-b from-candy-mint to-candy-mintdark py-3.5">
              {t('wr.retry')}
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}
