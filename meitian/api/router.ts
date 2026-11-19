import { createRouter, publicQuery } from "./middleware";
import { authRouter } from "./routers/auth";
import { syncRouter } from "./routers/sync";
import { elephantRouter } from "./routers/elephant";
import { ghostRouter } from "./routers/ghost";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  sync: syncRouter,
  elephant: elephantRouter,
  ghost: ghostRouter,
});

export type AppRouter = typeof appRouter;
