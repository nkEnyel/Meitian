/**
 * Hora del servidor para los regalos de mascotas (Documento Maestro §IV.8.3,
 * anti-trampa). Online: /api/time. Offline: reloj monotónico anclado a la
 * última hora conocida del servidor (performance.now no se puede manipular
 * cambiando la hora del dispositivo).
 */
import { apiUrl } from './apiConfig';

let anchor: { server: number; perf: number } | null = null;

/** Hora "de servidor" actual (anclada si hubo sync; si no, la del dispositivo). */
export function nowServer(): number {
  if (anchor) return anchor.server + (performance.now() - anchor.perf);
  return Date.now();
}

/** Sincroniza con /api/time; devuelve la hora de referencia (nunca falla). */
export async function syncServerTime(): Promise<number> {
  try {
    const res = await fetch(apiUrl('/api/time'));
    if (res.ok) {
      const data = (await res.json()) as { now?: unknown };
      if (typeof data.now === 'number' && Number.isFinite(data.now)) {
        // Si el reloj del dispositivo va muy adelantado respecto al servidor,
        // el ancla monotónica corrige la deriva para los intervalos de regalo.
        anchor = { server: data.now, perf: performance.now() };
        return nowServer();
      }
    }
  } catch {
    /* offline: se usa el ancla previa o la hora local */
  }
  return nowServer();
}
