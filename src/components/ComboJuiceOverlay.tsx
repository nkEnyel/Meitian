import { useEffect, useRef, useState } from 'react';
import { sfx } from '../lib/audio';
import { playBreakSfx, playComboSfx, playPerfectSfx, playStreakSfx } from '../lib/comboSfx';
import {
  JUICE_ASSETS,
  JUICE_I18N_KEY,
  JUICE_PARTICLES,
  freshRound,
  juiceDuration,
  planMatch,
  planMiss,
  planPerfect,
  type ComboRound,
  type FxAsset,
  type JuiceEvent,
  type JuiceKind,
} from '../lib/comboJuice';

const SPARKS = 10;
const SPARK_COLORS = ['#8EC9E8', '#FFF6E5', '#B9A7E6', '#FF8A7A', '#FFFDF8'];

/** URLs que ya fallaron en esta sesión: no se vuelven a pedir. */
const missingSrc = new Set<string>();

function FxImg({
  asset, className,
}: {
  asset: FxAsset;
  className?: string;
}) {
  const first = missingSrc.has(asset.src)
    ? (asset.fallback && !missingSrc.has(asset.fallback) ? asset.fallback : null)
    : asset.src;
  const [src, setSrc] = useState<string | null>(first);
  if (!src) return null;
  return (
    <img
      className={className}
      src={src}
      alt=""
      aria-hidden
      draggable={false}
      onError={() => {
        missingSrc.add(src);
        if (asset.fallback && src !== asset.fallback && !missingSrc.has(asset.fallback)) {
          setSrc(asset.fallback);
        } else {
          setSrc(null);
        }
      }}
    />
  );
}

/** Puff gris: PNG oficial si existe; si no, nubecita en paleta (lavanda + crema). */
function BreakMark({ asset }: { asset: FxAsset }) {
  const knownMissing = missingSrc.has(asset.src);
  const [mode, setMode] = useState<'pending' | 'img' | 'css'>(knownMissing ? 'css' : 'pending');
  return (
    <>
      {mode !== 'img' && <span className="juice-puff-css" aria-hidden />}
      {mode !== 'css' && (
        <img
          className="juice-base"
          src={asset.src}
          alt=""
          aria-hidden
          draggable={false}
          style={mode === 'pending' ? { position: 'absolute', width: 0, height: 0, opacity: 0 } : undefined}
          onLoad={() => setMode('img')}
          onError={() => { missingSrc.add(asset.src); setMode('css'); }}
        />
      )}
    </>
  );
}

function Sparkles() {
  return (
    <>
      {Array.from({ length: SPARKS }).map((_, i) => {
        const angle = (i / SPARKS) * Math.PI * 2;
        const dist = 36 + (i % 4) * 14;
        return (
          <span
            key={i}
            className="juice-spark"
            style={{
              ['--dx' as string]: `${Math.cos(angle) * dist}px`,
              ['--dy' as string]: `${Math.sin(angle) * dist}px`,
              background: SPARK_COLORS[i % SPARK_COLORS.length],
            }}
          />
        );
      })}
    </>
  );
}

function Sticker({
  ev, t,
}: {
  ev: JuiceEvent;
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  const ms = juiceDuration(ev.kind);
  const elapsed = Math.min(ms, Math.max(0, Date.now() - ev.born));
  const style = {
    ['--juice-ms' as string]: `${ms}ms`,
    animationDuration: `${ms}ms`,
    animationDelay: `-${elapsed}ms`,
  };
  const asset = JUICE_ASSETS[ev.kind];
  const i18nKey = JUICE_I18N_KEY[ev.kind];

  if (!i18nKey) {
    return (
      <div className="juice-item juice-item--break" data-juice-kind="break" style={style}>
        <BreakMark asset={asset} />
      </div>
    );
  }

  const label = t(i18nKey);
  const long = label.replace(/[¡!！\s]/g, '').length >= 11;
  const showMult = ev.combo != null;
  return (
    <div
      className={`juice-item juice-item--${ev.kind}`}
      data-juice-kind={ev.kind}
      data-juice-combo={ev.combo ?? ''}
      style={style}
    >
      {JUICE_PARTICLES.map((p) => (
        <FxImg key={p.src} asset={p} className="juice-burst-img" />
      ))}
      <Sparkles />
      <div className="juice-sticker">
        <FxImg asset={asset} className="juice-base" />
        <div className={`juice-safe juice-safe--${ev.kind}`}>
          <span className={`juice-word font-display${long ? ' juice-word--long' : ''}`}>
            {label}
          </span>
          {showMult && (
            <span className="juice-mult font-display" dir="ltr">×{ev.combo}</span>
          )}
        </div>
      </div>
    </div>
  );
}

/** Overlay a pantalla completa. pointer-events: none: no bloquea el tablero. */
export default function ComboJuiceOverlay({
  events, t,
}: {
  events: JuiceEvent[];
  t: (key: string, vars?: Record<string, string | number>) => string;
}) {
  if (events.length === 0) return null;
  return (
    <div className="juice-overlay" aria-live="polite" data-testid="combo-juice-overlay">
      {events.map((ev) => (
        <Sticker key={ev.id} ev={ev} t={t} />
      ))}
    </div>
  );
}

export function useComboJuice() {
  const [events, setEvents] = useState<JuiceEvent[]>([]);
  const roundRef = useRef<ComboRound>(freshRound());
  const idRef = useRef(0);
  const timers = useRef<number[]>([]);

  useEffect(() => () => {
    timers.current.forEach((id) => clearTimeout(id));
    timers.current = [];
  }, []);

  const push = (kind: JuiceKind, combo?: number) => {
    const id = ++idRef.current;
    const born = Date.now();
    setEvents((es) => {
      const word = kind === 'great' || kind === 'unstoppable' || kind === 'legend';
      // Una sola palabra a la vez: el escalón nuevo sustituye al anterior.
      // Perfecto (el elefante) sustituye a esa palabra. La racha puede convivir
      // debajo. Romper la cadena se queda solo con el puff.
      if (kind === 'break') return [{ id, kind, combo, born }];
      const next = word || kind === 'perfect'
        ? es.filter((e) => e.kind !== 'great' && e.kind !== 'unstoppable' && e.kind !== 'legend' && e.kind !== 'perfect')
        : es;
      return [...next, { id, kind, combo, born }];
    });
    const timer = window.setTimeout(() => {
      setEvents((es) => es.filter((e) => e.id !== id));
    }, juiceDuration(kind));
    timers.current.push(timer);
  };

  const play = (plan: ReturnType<typeof planMatch>) => {
    roundRef.current = plan.round;
    if (plan.sound === 'match') sfx.match();
    else if (plan.sound === 'combo') playComboSfx(plan.round.combo);
    else if (plan.sound === 'break') playBreakSfx();
    if (plan.extras.includes('streak')) playStreakSfx();
    if (plan.extras.includes('perfect')) playPerfectSfx();
    for (const kind of plan.stickers) {
      const numbered = kind === 'great' || kind === 'unstoppable' || kind === 'legend';
      push(kind, numbered ? plan.round.combo : undefined);
    }
    return plan.round.combo;
  };

  const registerMatch = (opts?: { perfect?: boolean }) => play(planMatch(roundRef.current, opts));

  const registerMiss = () => {
    play(planMiss(roundRef.current));
  };

  /** Remate limpio que no es un acierto manual (martillo). */
  const showPerfect = () => {
    play(planPerfect(roundRef.current));
  };

  const resetRound = () => {
    roundRef.current = freshRound();
    timers.current.forEach((id) => clearTimeout(id));
    timers.current = [];
    setEvents([]);
  };

  return { events, registerMatch, registerMiss, showPerfect, resetRound };
}
