import { TRPCError } from "@trpc/server";
import { publicQuery } from "./middleware";
import { userForToken } from "./queries/users";
import type { User } from "@db/schema";

/**
 * Procedimiento autenticado: exige `Authorization: Bearer <token>`.
 * Construido sobre publicQuery sin tocar api/middleware.ts (interno del graft).
 */
export const authedProcedure = publicQuery.use(async ({ ctx, next }) => {
  const header = ctx.req.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  if (!token) throw new TRPCError({ code: "UNAUTHORIZED", message: "missing token" });
  const user: User | null = await userForToken(token);
  if (!user) throw new TRPCError({ code: "UNAUTHORIZED", message: "invalid token" });
  return next({ ctx: { ...ctx, user, token } });
});
