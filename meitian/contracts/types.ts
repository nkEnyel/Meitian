import type { User } from "@db/schema";

/** Usuario sin datos sensibles, seguro para devolver al cliente. */
export type SafeUser = {
  id: number;
  email: string;
  name: string;
  createdAt: Date;
};

export function toSafeUser(user: User): SafeUser {
  return { id: user.id, email: user.email, name: user.name, createdAt: user.createdAt };
}

/** Respuesta de register/login. */
export type AuthPayload = { user: SafeUser; token: string };

/** Fila de progreso tal como viaja al cliente. */
export type ProgressSyncRow = { pairKey: string; data: unknown; updatedAt: Date };

export * from "./errors";
