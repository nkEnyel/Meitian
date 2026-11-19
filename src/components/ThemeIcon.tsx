import { useGame } from '../lib/store';
import { isThemeId, THEME_DEFAULT } from '../themes/themes';

/**
 * Icono temático: cada tema tiene su set ilustrado propio en
 * /public/images/themes/icons/<tema>/<nombre>.png (Cielo = pegatinas glossy,
 * Biblioteca = madera/oro, Neón = wireframe holográfico). Es la pieza que hace
 * que un tema cambie la UI de verdad y no solo la paleta.
 */
export default function ThemeIcon({
  name, className = '', alt = '', style,
}: {
  name: string; className?: string; alt?: string; style?: React.CSSProperties;
}) {
  const { state } = useGame();
  const theme = isThemeId(state.theme) ? state.theme : THEME_DEFAULT;
  return (
    <img
      src={`/images/themes/icons/${theme}/${name}.png`}
      alt={alt}
      draggable={false}
      style={style}
      className={`select-none ${className}`}
    />
  );
}
