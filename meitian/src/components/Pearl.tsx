import { useId } from 'react';

/**
 * Perla de Sabiduría — la moneda de MEITIAN.
 * Decisión de marca (CEO): la moneda se llama "perlas" y su icono ES una perla
 * (nunca un diamante; colmillos descartados por su connotación de marfil).
 * Es el ÚNICO elemento visual constante entre temas: los temas lo cambian todo
 * excepto este icono. Misma API que un icono lucide (`className` con w-/h-).
 */
export default function Pearl({ className = '' }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const body = `pearl-body-${uid}`;
  const glow = `pearl-glow-${uid}`;
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={body} cx="36%" cy="30%" r="78%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="38%" stopColor="#f6f0ff" />
          <stop offset="72%" stopColor="#d9c8f2" />
          <stop offset="100%" stopColor="#a98fd6" />
        </radialGradient>
        <radialGradient id={glow} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* sombra suave bajo la perla */}
      <ellipse cx="12" cy="20.4" rx="6.4" ry="1.6" fill="#6d5a9e" opacity="0.28" />
      {/* cuerpo */}
      <circle cx="12" cy="12" r="8.6" fill={`url(#${body})`} />
      {/* borde nacarado */}
      <circle cx="12" cy="12" r="8.6" fill="none" stroke="#8f76c2" strokeOpacity="0.45" strokeWidth="0.7" />
      {/* brillo principal */}
      <ellipse cx="8.9" cy="8.2" rx="3.1" ry="2" fill="#ffffff" opacity="0.95" transform="rotate(-24 8.9 8.2)" />
      {/* contraluz rosado (iridiscencia) */}
      <ellipse cx="15.6" cy="15.8" rx="2.6" ry="1.6" fill="#ffd9ec" opacity="0.55" transform="rotate(-24 15.6 15.8)" />
      {/* halo superior */}
      <circle cx="9.5" cy="7.5" r="4.5" fill={`url(#${glow})`} opacity="0.7" />
      {/* destellos */}
      <path d="M18.2 5.2l0.7 1.8 1.8 0.7-1.8 0.7-0.7 1.8-0.7-1.8-1.8-0.7 1.8-0.7z" fill="#ffffff" opacity="0.9" />
      <circle cx="5.4" cy="15.9" r="0.8" fill="#ffffff" opacity="0.7" />
    </svg>
  );
}
