/**
 * Activación controlada de funcionalidades (despliegue por fases).
 *
 * AC-03: el scoreboard se despliega en dos pasos — primero la migración y el
 * recálculo en servidor (siempre activos; los datos se acumulan en cuanto el
 * backend está desplegado) y después la interfaz. VITE_RANKING_ENABLED=0
 * oculta la pestaña Ranking sin tocar código ni el dato ya recalculado.
 * Por defecto: activada.
 */
export const RANKING_ENABLED =
  ((import.meta.env.VITE_RANKING_ENABLED as string | undefined) ?? '1') !== '0';
