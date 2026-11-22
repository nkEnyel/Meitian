import { createRouter, publicQuery } from "./middleware";
import { authRouter } from "./routers/auth";
import { syncRouter } from "./routers/sync";
import { billingRouter } from "./routers/billing";
import { elephantRouter } from "./routers/elephant";
import { ghostRouter } from "./routers/ghost";
import { leaderboardRouter } from "./routers/leaderboard";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  sync: syncRouter,
  billing: billingRouter,
  elephant: elephantRouter,
  ghost: ghostRouter,
  leaderboard: leaderboardRouter,
});

export type AppRouter = typeof appRouter;
