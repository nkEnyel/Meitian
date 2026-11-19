import { relations } from "drizzle-orm";
import { users, sessions, progress, events } from "./schema";

export const usersRelations = relations(users, ({ many }) => ({
  sessions: many(sessions),
  progress: many(progress),
  events: many(events),
}));

export const sessionsRelations = relations(sessions, ({ one }) => ({
  user: one(users, { fields: [sessions.userId], references: [users.id] }),
}));

export const progressRelations = relations(progress, ({ one }) => ({
  user: one(users, { fields: [progress.userId], references: [users.id] }),
}));

export const eventsRelations = relations(events, ({ one }) => ({
  user: one(users, { fields: [events.userId], references: [users.id] }),
}));
