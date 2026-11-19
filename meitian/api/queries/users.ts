import { eq, and, gt } from "drizzle-orm";
import { getDb } from "./connection";
import { users, sessions, progress, type User, type ProgressRow } from "@db/schema";
import { newSessionToken } from "../auth/password";

const SESSION_DAYS = 90;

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

/** Upsert last-write-wins: solo escribe si clientTs es más nuevo que lo guardado. */
export async function putProgress(
  userId: number,
  pairKey: string,
  data: unknown,
  clientTs: Date,
): Promise<ProgressRow | undefined> {
  const db = getDb();
  const existing = await db.query.progress.findFirst({
    where: and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)),
  });
  if (existing && existing.updatedAt >= clientTs) return existing;
  if (existing) {
    await db
      .update(progress)
      .set({ data, updatedAt: clientTs })
      .where(and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)));
  } else {
    await db.insert(progress).values({ userId, pairKey, data, updatedAt: clientTs });
  }
  return db.query.progress.findFirst({
    where: and(eq(progress.userId, userId), eq(progress.pairKey, pairKey)),
  });
}
