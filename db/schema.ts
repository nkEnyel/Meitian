import {
  mysqlTable,
  serial,
  varchar,
  json,
  timestamp,
  bigint,
  int,
  boolean,
  mysqlEnum,
  primaryKey,
  index,
  uniqueIndex,
} from "drizzle-orm/mysql-core";
import type { GhostTimelineEntry } from "../contracts/ghost";

/** Cuentas registradas por correo electrónico. */
export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  email: varchar("email", { length: 255 }).notNull().unique(),
  passwordHash: varchar("password_hash", { length: 255 }).notNull(),
  name: varchar("name", { length: 80 }).notNull(),
  /** AC-03: año de nacimiento declarado (null = sin declarar → oculto del ranking). */
  birthYear: int("birth_year"),
  /** AC-03: ocultarse del ranking global desde Ajustes. */
  hideFromRanking: boolean("hide_from_ranking").notNull().default(false),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Sesiones opacas: el cliente guarda el token y lo manda como Bearer. */
export const sessions = mysqlTable("sessions", {
  token: varchar("token", { length: 64 }).primaryKey(),
  userId: bigint("user_id", { mode: "number", unsigned: true })
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

/** Progreso en la nube por par de idiomas (última escritura gana por updatedAt). */
export const progress = mysqlTable(
  "progress",
  {
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    pairKey: varchar("pair_key", { length: 32 }).notNull(),
    data: json("data").notNull(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.pairKey] })],
);

export type User = typeof users.$inferSelect;
export type Session = typeof sessions.$inferSelect;
export type ProgressRow = typeof progress.$inferSelect;

/**
 * Eventos de analítica (anónimos por installId; userId opcional si hay sesión).
 * El cliente los manda en lotes; el embudo se consulta por name + created_at.
 */
export const events = mysqlTable(
  "events",
  {
    id: serial("id").primaryKey(),
    installId: varchar("install_id", { length: 40 }).notNull(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .references(() => users.id, { onDelete: "set null" }),
    name: varchar("name", { length: 48 }).notNull(),
    props: json("props"),
    pairKey: varchar("pair_key", { length: 32 }),
    clientTs: timestamp("client_ts").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_events_name_ts").on(t.name, t.createdAt)],
);

/**
 * Pool de frases del Elefante generadas por IA: se generan una vez por
 * (contexto, idioma) y se sirven aleatorias — el LLM no se invoca por jugada.
 */
export const elephantLines = mysqlTable(
  "elephant_lines",
  {
    id: serial("id").primaryKey(),
    context: varchar("context", { length: 24 }).notNull(),
    lang: varchar("lang", { length: 8 }).notNull(),
    text: varchar("text", { length: 140 }).notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_elephant_ctx_lang").on(t.context, t.lang)],
);

/**
 * Retos por enlace (duelo fantasma): el tablero completo (semilla + nivel) y
 * la grabación de parejas del retador. El invitado juega sin cuenta.
 */
export const ghostRuns = mysqlTable(
  "ghost_runs",
  {
    id: serial("id").primaryKey(),
    code: varchar("code", { length: 10 }).notNull().unique(),
    creatorName: varchar("creator_name", { length: 80 }).notNull(),
    creatorInstallId: varchar("creator_install_id", { length: 40 }).notNull(),
    creatorUserId: bigint("creator_user_id", { mode: "number", unsigned: true })
      .references(() => users.id, { onDelete: "set null" }),
    level: int("level").notNull(),
    seed: bigint("seed", { mode: "number" }).notNull(),
    pairs: int("pairs").notNull(),
    creatorPairs: int("creator_pairs").notNull(),
    timeline: json("timeline").$type<GhostTimelineEntry[]>().notNull(),
    durationMs: int("duration_ms").notNull(),
    nativeLang: varchar("native_lang", { length: 8 }).notNull(),
    targetLang: varchar("target_lang", { length: 8 }).notNull(),
    plays: int("plays").notNull().default(0),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (t) => [index("idx_ghost_expires").on(t.expiresAt)],
);

/** Intentos de los invitados sobre un reto (marcador + ranking). */
export const ghostAttempts = mysqlTable(
  "ghost_attempts",
  {
    id: serial("id").primaryKey(),
    ghostId: bigint("ghost_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => ghostRuns.id, { onDelete: "cascade" }),
    guestName: varchar("guest_name", { length: 80 }).notNull(),
    guestInstallId: varchar("guest_install_id", { length: 40 }).notNull(),
    guestUserId: bigint("guest_user_id", { mode: "number", unsigned: true })
      .references(() => users.id, { onDelete: "set null" }),
    pairs: int("pairs").notNull(),
    won: boolean("won").notNull(),
    durationMs: int("duration_ms").notNull(),
    createdAt: timestamp("created_at").notNull().defaultNow(),
  },
  (t) => [index("idx_attempt_ghost").on(t.ghostId)],
);

export type EventRow = typeof events.$inferSelect;
export type ElephantLine = typeof elephantLines.$inferSelect;
export type GhostRunRow = typeof ghostRuns.$inferSelect;
export type GhostAttemptRow = typeof ghostAttempts.$inferSelect;

/**
 * AC-03 — Scoreboard global por idioma estudiado (target_lang).
 *
 * La fila es una PROYECCIÓN derivada del progreso sincronizado: se recalcula
 * en servidor (nunca se acepta una puntuación del cliente) y el recálculo es
 * idempotente — mismo progreso → misma fila, sin duplicar puntos.
 *
 * - PK (user_id, target_lang): una puntuación por usuario e idioma.
 * - achieved_at: cuándo alcanzó la puntuación ACTUAL (desempate: primero en
 *   llegar gana). Solo se actualiza cuando cambia la puntuación.
 * - Índice (target_lang, score) para el Top 100.
 */
export const leaderboardScores = mysqlTable(
  "leaderboard_scores",
  {
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    targetLang: varchar("target_lang", { length: 8 }).notNull(),
    score: int("score").notNull().default(0),
    maxLevel: int("max_level").notNull().default(0), // máximo completado SIN boosters
    masteredWords: int("mastered_words").notNull().default(0),
    stars: int("stars").notNull().default(0), // estrellas de niveles limpios
    skill: int("skill").notNull().default(0), // nivel_habilidad ×1000 (desempate)
    avatar: varchar("avatar", { length: 40 }).notNull().default("default"),
    achievedAt: timestamp("achieved_at").notNull().defaultNow(),
    computedAt: timestamp("computed_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.targetLang] }),
    index("idx_lb_lang_score").on(t.targetLang, t.score),
  ],
);

export type LeaderboardScoreRow = typeof leaderboardScores.$inferSelect;

/**
 * SEC-001 — Registro inmutable e idempotente de compras verificadas.
 *
 * El servidor concede beneficios (monedas, Premium sin anuncios) SOLO tras
 * validar el recibo con Google Play / App Store, y solo una vez por
 * purchaseToken (UNIQUE → idempotencia y protección de doble gasto).
 * El cliente nunca persiste grants por sí mismo.
 */
export const purchases = mysqlTable(
  "purchases",
  {
    id: serial("id").primaryKey(),
    userId: bigint("user_id", { mode: "number", unsigned: true })
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** productId de la tienda ("coins_500", "premium_noads"...). */
    productId: varchar("product_id", { length: 64 }).notNull(),
    /** Token opaco original de la plataforma. UNIQUE → idempotencia. */
    purchaseToken: varchar("purchase_token", { length: 512 }).notNull(),
    platform: mysqlEnum("platform", ["android", "ios", "web"]).notNull(),
    /** Qué se concedió: "coins" o "noads". */
    grantKind: mysqlEnum("grant_kind", ["coins", "noads"]).notNull(),
    grantAmount: int("grant_amount").notNull().default(0),
    verifiedAt: timestamp("verified_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("uq_purchase_token").on(t.purchaseToken),
    index("idx_purchases_user").on(t.userId),
  ],
);

export type PurchaseRow = typeof purchases.$inferSelect;
