import { useEffect } from 'react';

/**
 * Burbuja de diálogo del Elefante Sabio: aparece con animación sobre el tablero
 * y se autodestruye a los ~3,4 s. pointer-events-none: nunca bloquea una jugada.
 */
export default function ElephantBubble({ text, onDone }: { text: string; onDone?: () => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDone?.(), 3400);
    return () => clearTimeout(timer);
  }, [onDone, text]);

  return (
    <div className="anim-pop pointer-events-none flex items-start gap-2" data-testid="elephant-bubble">
      <span className="text-2xl leading-none drop-shadow-sm" aria-hidden>🐘</span>
      <div className="relative rounded-2xl rounded-tl-sm bg-white/95 px-3 py-2 shadow-lg ring-1 ring-candy-choco/10 max-w-[85%]">
        <p className="font-display font-bold text-[13px] text-candy-choco leading-snug">{text}</p>
      </div>
    </div>
  );
}
