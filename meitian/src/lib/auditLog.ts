/**
 * Registro auditable de economía (Meitian3 — REGLA DURA: "todo cambio de
 * economía/compensación se registra en log auditable").
 *
 * Append-only en localStorage del dispositivo; cada entrada lleva timestamp
 * ISO, tipo de evento y detalle estructurado. Si hay cuenta conectada, el
 * save (y por tanto la evidencia) se sincroniza con la nube por los cauces
 * habituales del juego.
 */

export interface AuditEntry {
  ts: string;                    // ISO 8601
  type: string;                  // p. ej. 'legacy_theme_compensation'
  detail: Record<string, unknown>;
}

const AUDIT_KEY = 'meitian-audit-log';
const MAX_ENTRIES = 500; // tope defensivo: el log no debe crecer sin límite

/** Añade una entrada al log auditable. Nunca lanza (best-effort local). */
export function auditLog(type: string, detail: Record<string, unknown>): void {
  try {
    const arr: AuditEntry[] = JSON.parse(localStorage.getItem(AUDIT_KEY) ?? '[]');
    arr.push({ ts: new Date().toISOString(), type, detail });
    localStorage.setItem(AUDIT_KEY, JSON.stringify(arr.slice(-MAX_ENTRIES)));
  } catch {
    /* storage lleno o modo privado: la app sigue funcionando */
  }
}

/** Lee el log completo (diagnóstico, soporte y tests). */
export function readAuditLog(): AuditEntry[] {
  try {
    return JSON.parse(localStorage.getItem(AUDIT_KEY) ?? '[]');
  } catch {
    return [];
  }
}
