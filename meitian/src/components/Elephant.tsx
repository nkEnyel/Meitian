import { useGame } from '../lib/store';
import { isThemeId, THEME_DEFAULT } from '../themes/themes';

/**
 * Mascota oficial de MEITIAN (每天): Meitian, el elefante erudito.
 * Cada tema tiene su variante ilustrada (regla de oro de los temas: lo cambian
 * todo menos la Perla): Cielo = erudito clásico · Biblioteca = mago con vela ·
 * Neón = ciber-erudito holográfico. Retratos en /images/themes/mascot-<tema>.webp.
 */
export default function Elephant({ size = 96, className = '' }: { size?: number; className?: string }) {
  const { state } = useGame();
  const theme = isThemeId(state.theme) ? state.theme : THEME_DEFAULT;
  return (
    <img
      src={`/images/themes/mascot-${theme}.webp`}
      width={size}
      height={size}
      className={`select-none object-contain ${className}`}
      role="img"
      aria-label="Meitian, el elefante erudito"
      draggable={false}
    />
  );
}
