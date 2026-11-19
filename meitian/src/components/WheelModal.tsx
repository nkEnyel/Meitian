import { useMemo, useState } from 'react';
import { Dna, Play } from 'lucide-react';
import Pearl from './Pearl';
import Modal from './Modal';
import Elephant from './Elephant';
import { useGame } from '../lib/store';
import { useAds } from '../lib/ads';
import { sfx } from '../lib/audio';
import { useI18n } from '../i18n';

/** Segmentos de la rueda: multiplicadores de X1 a X2.5 sobre el premio base. */
const SEGMENTS = [1, 1.5, 1.2, 2, 1, 2.5, 1.2, 1.5];
const BASE_PRIZE = 20; // perlas
const SEG_COLORS = ['#2563eb', '#334155', '#38bdf8', '#0f172a', '#3b82f6', '#94a3b8', '#1e40af', '#64748b'];

function polar(cx: number, cy: number, r: number, deg: number) {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

/** Rueda de la Fortuna: 1 giro consume 1 spin y multiplica el premio base de perlas. */
export default function WheelModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state, spendSpin, addSpins, addCoins } = useGame();
  const { t } = useI18n();
  const ads = useAds();
  const [deg, setDeg] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<{ mult: number; prize: number } | null>(null);

  const size = 260;
  const c = size / 2;
  const r = size / 2 - 6;
  const segAngle = 360 / SEGMENTS.length;

  const slices = useMemo(() => SEGMENTS.map((mult, i) => {
    const a0 = i * segAngle;
    const a1 = a0 + segAngle;
    const p0 = polar(c, c, r, a0);
    const p1 = polar(c, c, r, a1);
    const mid = polar(c, c, r * 0.62, a0 + segAngle / 2);
    return { mult, d: `M ${c} ${c} L ${p0.x} ${p0.y} A ${r} ${r} 0 0 1 ${p1.x} ${p1.y} Z`, mid, fill: SEG_COLORS[i] };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), []);

  const spin = () => {
    if (spinning || !spendSpin()) { if (!spinning) sfx.wrong(); return; }
    sfx.select();
    setResult(null);
    setSpinning(true);
    const idx = Math.floor(Math.random() * SEGMENTS.length);
    // apuntar el centro del segmento al puntero superior
    const target = 360 * 6 + (360 - (idx * segAngle + segAngle / 2));
    setDeg((d) => d - (d % 360) + target);
    setTimeout(() => {
      const mult = SEGMENTS[idx];
      const prize = Math.round(BASE_PRIZE * mult);
      addCoins(prize);
      sfx.win();
      setResult({ mult, prize });
      setSpinning(false);
    }, 3600);
  };

  const watchForSpin = async () => {
    const earned = await ads.rewarded(t('wheel.watchForSpin'));
    if (earned) { addSpins(1); sfx.unlock(); }
  };

  return (
    <Modal open={open} onClose={onClose} dismissible={!spinning}>
      <div className="text-center">
        <div className="flex items-center justify-center gap-3">
          <Elephant size={56} />
          <div className="text-left">
            <h3 className="font-display font-extrabold text-2xl text-candy-choco">{t('wheel.title')}</h3>
            <p className="text-xs font-semibold text-candy-choco/55">{t('wheel.subtitle')}</p>
          </div>
        </div>

        {/* Rueda */}
        <div className="relative mx-auto my-5" style={{ width: size, height: size }}>
          {/* puntero */}
          <div className="absolute left-1/2 -translate-x-1/2 -top-1.5 z-10 w-0 h-0 border-x-[12px] border-x-transparent border-t-[18px] border-t-candy-choco drop-shadow" />
          <svg
            width={size}
            height={size}
            className="transition-transform ease-[cubic-bezier(0.15,0.9,0.25,1)]"
            style={{ transform: `rotate(${deg}deg)`, transitionDuration: spinning ? '3.5s' : '0s' }}
          >
            {slices.map((s, i) => (
              <g key={i}>
                <path d={s.d} fill={s.fill} stroke="#f8fafc" strokeWidth="2" />
                <text
                  x={s.mid.x}
                  y={s.mid.y}
                  textAnchor="middle"
                  dominantBaseline="middle"
                  fill="#ffffff"
                  fontSize="15"
                  fontWeight="800"
                  fontFamily="'Baloo 2', sans-serif"
                >
                  X{s.mult}
                </text>
              </g>
            ))}
            <circle cx={c} cy={c} r="26" fill="#f8fafc" stroke="#94a3b8" strokeWidth="3" />
          </svg>
          <Pearl className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-7 h-7 pointer-events-none" />
        </div>

        {result && (
          <p className="anim-pop font-display font-extrabold text-xl text-candy-mint mb-2">
            {t('wheel.win', { m: result.mult, n: result.prize })}
          </p>
        )}

        <p className="text-xs font-bold text-candy-choco/50 mb-3 flex items-center justify-center gap-1.5">
          <Dna className="w-4 h-4 text-candy-grape" />
          {t('wheel.spinsLeft', { n: state.spins })} · {t('wheel.base', { n: BASE_PRIZE })}
        </p>

        {state.spins > 0 ? (
          <button
            onClick={spin}
            disabled={spinning}
            className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-pink to-candy-pinkdark py-3.5 text-lg flex items-center justify-center gap-2"
          >
            <Dna className="w-5 h-5" /> {spinning ? t('wheel.spinning') : t('wheel.spin')}
          </button>
        ) : (
          <div className="space-y-2.5">
            <p className="text-sm font-bold text-candy-choco/60">{t('wheel.noSpins')}</p>
            {ads.enabled && (
              <button
                onClick={watchForSpin}
                className="btn-candy w-full rounded-2xl bg-gradient-to-b from-candy-blueberry to-blue-600 py-3.5 flex items-center justify-center gap-2"
              >
                <Play className="w-5 h-5" /> {t('wheel.watchForSpin')}
              </button>
            )}
          </div>
        )}
      </div>
    </Modal>
  );
}
