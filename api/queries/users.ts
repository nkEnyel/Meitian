import { eq, and, gt } from "drizzle-orm";
import { getDb } from "./connection";
import { users, sessions, progress, type User, type ProgressRow } from "@db/schema";
import { newSessionToken } from "../auth/password";

const SESSION_DAYS = 90;

/** Tamaño máximo del blob de progreso (JSON). 256 KB sobra para el estado del juego. */
export const MAX_PROGRESS_BYTES = 256 * 1024;

/**
 * SEC-003 (auditoría v1.1): validación estructural estricta del progreso.
 * El cliente ya no puede persistir `unknown`: se exige un objeto JSON puro
 * (sin funciones/símbolos, profundidad acotada, arrays y primitivos) y un
 * tope de tamaño. No se valida el schema de GameState campo a campo (eso lo
 * hace el merge del cliente), pero se bloquea cualquier payload que no sea
 * datos serializables legítimos.
 */
export function sanitizeProgressData(data: unknown): Record<string, unknown> {
  const seen = new WeakSet<object>();
  const walk = (v: unknown, depth: number): unknown => {
    if (depth > 12) throw new Error("progreso demasiado anidado");
    if (v === null) return null;
    switch (typeof v) {
      case "string": {
        if (v.length > 4096) throw new Error("cadena demasiado larga");
        return v;
      }
      case "number": {
        if (!Number.isFinite(v)) throw new Error("número no finito");
        return v;
      }
      case "boolean":
        return v;
      case "object": {
        if (seen.has(v as object)) throw new Error("referencia circular");
        seen.add(v as object);
        if (Array.isArray(v)) {
          if (v.length > 5000) throw new Error("array demasiado grande");
          return v.map((x) => walk(x, depth + 1));
        }
        const out: Record<string, unknown> = {};
        for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
          if (k.length > 64) throw new Error("clave demasiado larga");
          out[k] = walk(val, depth + 1);
        }
        return out;
      }
      default:
        throw new Error(`tipo no permitido: ${typeof v}`);
    }
  };
  const sanitized = walk(data, 0);
  const json = JSON.stringify(sanitized);
  if (json.length > MAX_PROGRESS_BYTES) throw new Error("progreso excede el tamaño máximo");
  return sanitized as Record<string, unknown>;
}

export async function findUserByEmail(email: string): Promise<User | undefined> {
  return getDb().query.users.findFirst({ where: eq(users.email, email.toLowerCase()) });
}

export async function createUser(input: {
  email: string;
  passwordHash: string;
  name: string;
}): Promise<User> {
  const db = getDb();
  await db.insert(users).values({
    email: input.email.toLowerCase(),
    passwordHash: input.passwordHash,
    name: input.name,
  });
  const created = await findUserByEmail(input.email);
  if (!created) throw new Error("user creation failed");
  return created;
}

export async function createSession(userId: number): Promise<{ token: string; expiresAt: Date }> {
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await getDb().insert(sessions).values({ token, userId, expiresAt });
  return { token, expiresAt };
}

/** Resuelve un Bearer token a su usuario (null si no existe o expiró). */
export async function userForToken(token: string): Promise<User | null> {
  const row = await getDb().query.sessions.findFirst({
    where: and(eq(sessions.token, token), gt(sessions.expiresAt, new Date())),
    with: { user: true },
  });
  return row?.user ?? null;
}

export async function deleteSession(token: string): Promise<void> {
  await getDb().delete(sessions).where(eq(sessions.token, token));
}

/**
 * Elimina la cuenta (requisito de Google Play para apps con registro).
 * sessions y progress caen por ON DELETE CASCADE; events y ghost_runs/
 * ghost_attempts quedan anonimizados por ON DELETE SET NULL.
 */
export async function deleteUser(userId: number): Promise<void> {
  await getDb().delete(users).where(eq(users.id, userId));
}

export async function progressForUser(userId: number): Promise<ProgressRow[]> {
  return getDb().query.progress.findMany({ where: eq(progress.userId, userId) });
}

/**
 * Upsert del progreso con autoridad de SERVIDOR (SEC-003).
 *
 * El last-write-wins ya NO compara contra un timestamp enviado por el cliente
 * (un cliente manipulado podía enviar una fecha futura y bloquear
 * actualizaciones legítimas de otros dispositivos). La hora de escritura la
 * pone siempre el servidor; el orden real de llegada es la verdad. La fusión
 * de dispositivos sigue ocurriendo, pero en el CLIENTE (progressMerge) antes
 * de subir, así que ningún dato se pierde: cada sync sube el máximo conocido.
 *
 * `clientUpdatedAt` se acepta solo como metadato informativo; se descarta.
 */
export async function putProgress(
  userId: number,
  pairKey: string,
  data: unknown,
  _clientUpdatedAt?: Date,
): Promise<ProgressRow | undefined> {
  const db = getDb();
  const clean = sanitizeProgressData(data);
  const serverNow = new Date();
  const existing = await db.query.progress.findFirst({
    where: and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)),
  });
  if (existing) {
    await db
      .update(progress)
      .set({ data: clean, updatedAt: serverNow })
      .where(and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)));
  } else {
    await db.insert(progress).values({ userId, pairKey, data: clean, updatedAt: serverNow });
  }
  return db.query.progress.findFirst({
    where: and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)),
  });
}
