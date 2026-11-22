import { randomInt } from "node:crypto";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createRouter, publicQuery } from "../middleware";
import {
  attemptsFor,
  bumpPlays,
  findRecentRun,
  findRunByCode,
  insertAttempt,
  insertRun,
} from "../queries/ghost";
import { userForToken } from "../queries/users";
import type { GhostRunRow } from "@db/schema";
import {
  GHOST_CODE_ALPHABET,
  GHOST_CODE_LENGTH,
  GHOST_CREATE_IDEMPOTENT_MS,
  GHOST_MAX_DURATION_MS,
  GHOST_MAX_PAIRS,
  GHOST_MAX_TIMELINE,
  GHOST_NAME_MAX,
  GHOST_TTL_DAYS,
  type GhostAttemptPublic,
  type GhostPublic,
  type GhostTimelineEntry,
} from "@contracts/ghost";
import type { GhostAttemptRow } from "@db/schema";

/**
 * Router de retos por enlace. Público a propósito: el invitado juega sin
 * cuenta (identificado por installId); si hay sesión Bearer se enlaza userId.
 *
 * SEC-004 (auditoría v1.1): el intento del invitado ya no declara solo un
 * resultado — debe adjuntar su timeline de parejas resueltas, validado con la
 * MISMA función que la grabación del retador. Un cliente que manda
 * `pairs`/`won` inventados sin cronología coherente es rechazado.
 */

const langCode = z.string().trim().min(2).max(8);
const timelineEntry = z.tuple([
  z.number().int().min(0).max(GHOST_MAX_DURATION_MS),
  z.number().int().min(1).max(GHOST_MAX_PAIRS),
]);

const createInput = z.object({
  level: z.number().int().min(1).max(1000),
  seed: z.number().int().min(0).max(2 ** 31 - 1),
  pairs: z.number().int().min(1).max(GHOST_MAX_PAIRS),
  creatorPairs: z.number().int().min(0).max(GHOST_MAX_PAIRS),
  timeline: z.array(timelineEntry).max(GHOST_MAX_TIMELINE),
  durationMs: z.number().int().min(1000).max(GHOST_MAX_DURATION_MS),
  name: z.string().trim().min(1).max(GHOST_NAME_MAX),
  nativeLang: langCode,
  targetLang: langCode,
  installId: z.string().trim().min(8).max(40),
});

/** SEC-004: el intento lleva timeline, igual que la creación del reto. */
const attemptInput = z.object({
  code: z.string().trim().min(4).max(10),
  name: z.string().trim().min(1).max(GHOST_NAME_MAX),
  pairs: z.number().int().min(0).max(GHOST_MAX_PAIRS),
  won: z.boolean(),
  durationMs: z.number().int().min(500).max(GHOST_MAX_DURATION_MS),
  timeline: z.array(timelineEntry).max(GHOST_MAX_TIMELINE),
  installId: z.string().trim().min(8).max(40),
});

/** Sesión opcional: un Bearer inválido no bloquea el juego del invitado. */
async function optionalUser(req: Request) {
  const auth = req.headers.get("authorization");
  const token = auth?.startsWith("Bearer ") ? auth.slice(7) : null;
  if (!token) return null;
  return userForToken(token).catch(() => null);
}

function newCode(): string {
  let out = "";
  for (let i = 0; i < GHOST_CODE_LENGTH; i++) {
    out += GHOST_CODE_ALPHABET[randomInt(GHOST_CODE_ALPHABET.length)];
  }
  return out;
}

/** Coherencia anti-trampa de una cronología de parejas resueltas. */
function validTimeline(timeline: GhostTimelineEntry[], donePairs: number, pairs: number): boolean {
  if (donePairs > pairs) return false;
  if (donePairs === 0) return timeline.length === 0;
  if (timeline.length === 0) return false;
  let prevMs = -1;
  let prevPairs = 0;
  for (const [ms, p] of timeline) {
    if (ms < prevMs || p <= prevPairs || p > pairs) return false;
    prevMs = ms;
    prevPairs = p;
  }
  return prevPairs === donePairs;
}

function toPublic(run: GhostRunRow, attempts: GhostAttemptRow[]): GhostPublic {
  const top: GhostAttemptPublic[] = attempts.slice(0, 3).map((a) => ({
    name: a.guestName,
    pairs: a.pairs,
    won: a.won,
    durationMs: a.durationMs,
  }));
  return {
    code: run.code,
    creatorName: run.creatorName,
    level: run.level,
    seed: Number(run.seed),
    pairs: run.pairs,
    creatorPairs: run.creatorPairs,
    timeline: run.timeline,
    durationMs: run.durationMs,
    nativeLang: run.nativeLang,
    targetLang: run.targetLang,
    plays: run.plays,
    expiresAt: run.expiresAt,
    attempts: top,
    attemptCount: attempts.length,
  };
}

function notFound(): never {
  throw new TRPCError({ code: "NOT_FOUND", message: "reto no encontrado o caducado" });
}

export const ghostRouter = createRouter({
  /** Crea un reto tras un duelo. Idempotente por installId+seed+nivel. */
  create: publicQuery.input(createInput).mutation(async ({ input, ctx }) => {
    if (!validTimeline(input.timeline, input.creatorPairs, input.pairs)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "grabación incoherente" });
    }
    const user = await optionalUser(ctx.req);

    const existing = await findRecentRun(
      input.installId,
      input.seed,
      input.level,
      GHOST_CREATE_IDEMPOTENT_MS,
    );
    if (existing) return { code: existing.code };

    const expiresAt = new Date(Date.now() + GHOST_TTL_DAYS * 24 * 3600 * 1000);
    for (let tries = 0; tries < 5; tries++) {
      const code = newCode();
      try {
        await insertRun({
          code,
          creatorName: input.name,
          creatorInstallId: input.installId,
          creatorUserId: user?.id ?? null,
          level: input.level,
          seed: input.seed,
          pairs: input.pairs,
          creatorPairs: input.creatorPairs,
          timeline: input.timeline,
          durationMs: input.durationMs,
          nativeLang: input.nativeLang,
          targetLang: input.targetLang,
          expiresAt,
        });
        return { code };
      } catch (err) {
        // Colisión de código UNIQUE: reintentar con otro; otro error → fuera
        if (tries === 4 || !(err instanceof Error) || !/duplicate|1062/i.test(err.message)) throw err;
      }
    }
    throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "no se pudo crear el reto" });
  }),

  /** Abrir el enlace: datos públicos del reto + marcador. Cuenta una jugada. */
  get: publicQuery
    .input(z.object({ code: z.string().trim().min(4).max(10) }))
    .query(async ({ input }) => {
      const run = await findRunByCode(input.code.toUpperCase());
      if (!run || run.expiresAt.getTime() < Date.now()) notFound();
      await bumpPlays(run.id);
      const attempts = await attemptsFor(run.id);
      return toPublic({ ...run, plays: run.plays + 1 }, attempts);
    }),

  /**
   * Registra el resultado del invitado y devuelve su puesto en el marcador.
   * SEC-004: sin timeline coherente no hay intento — el resultado declarado se
   * valida contra la cronología (monotónica, acotada, consistente con pairs).
   */
  attempt: publicQuery.input(attemptInput).mutation(async ({ input, ctx }) => {
    const run = await findRunByCode(input.code.toUpperCase());
    if (!run || run.expiresAt.getTime() < Date.now()) notFound();
    if (input.pairs > run.pairs) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "parejas imposibles" });
    }
    // SEC-004: la cronología debe demostrar el resultado, no solo declararlo.
    if (!validTimeline(input.timeline, input.pairs, run.pairs)) {
      throw new TRPCError({ code: "BAD_REQUEST", message: "cronología de partida incoherente" });
    }
    if (input.won && input.pairs < run.creatorPairs) {
      // Ganar explica superar (o igualar) la marca del retador.
      throw new TRPCError({ code: "BAD_REQUEST", message: "resultado incoherente con el reto" });
    }
    const user = await optionalUser(ctx.req);
    await insertAttempt({
      ghostId: run.id,
      guestName: input.name,
      guestInstallId: input.installId,
      guestUserId: user?.id ?? null,
      pairs: input.pairs,
      won: input.won,
      durationMs: input.durationMs,
    });
    const all = await attemptsFor(run.id);
    const rank =
      all.findIndex(
        (a) =>
          a.guestInstallId === input.installId &&
          a.pairs === input.pairs &&
          a.won === input.won &&
          a.durationMs === input.durationMs,
      ) + 1;
    return { rank: rank > 0 ? rank : all.length, attemptCount: all.length };
  }),
});
