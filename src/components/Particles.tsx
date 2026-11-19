import { useEffect, useState } from 'react';

const COLORS = ['#2563eb', '#38bdf8', '#94a3b8', '#0ea5e9', '#3b82f6', '#334155'];

/** Estallido de partículas al hacer match. Se posiciona absoluto dentro del contenedor padre. */
export default function Particles({ burstKey }: { burstKey: number }) {
  const [bursts, setBursts] = useState<number[]>([]);

  useEffect(() => {
    if (!burstKey) return;
    setBursts((b) => [...b, burstKey]);
    const t = setTimeout(() => setBursts((b) => b.filter((k) => k !== burstKey)), 750);
    return () => clearTimeout(t);
  }, [burstKey]);

  return (
    <>
      {bursts.map((k) => (
        <span key={k} className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          {Array.from({ length: 14 }).map((_, i) => {
            const angle = (i / 14) * Math.PI * 2;
            const dist = 34 + (i % 3) * 16;
            return (
              <span
                key={i}
                className="particle absolute w-2 h-2 rounded-full"
                style={{
                  background: COLORS[i % COLORS.length],
                  ['--dx' as string]: `${Math.cos(angle) * dist}px`,
                  ['--dy' as string]: `${Math.sin(angle) * dist}px`,
                }}
              />
            );
          })}
        </span>
      ))}
    </>
  );
}
