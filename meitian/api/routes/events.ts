import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { insertEvents } from "../queries/events";
import { userForToken } from "../queries/users";

/**
 * Ingesta de analítica — REST (no tRPC): el cliente usa fetch keepalive /
 * sendBeacon, que van mejor contra un endpoint plano. Anónimo por installId;
 * si llega un Bearer válido se asocia el userId (opcional, nunca exigido).
 */
const eventItem = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_.]{1,47}$/),
  props: z.record(z.string(), z.unknown()).optional(),
  pairKey: z.string().regex(/^[a-z]{2}-[a-z]{2}$/).optional(),
  ts: z.coerce.date(),
});

const batchSchema = z.object({
  installId: z.string().min(8).max(40),
  events: z.array(eventItem).min(1).max(100),
});

export const eventsRoutes = new Hono();

eventsRoutes.post(
  "/",
  bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) }),
  async (c) => {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.body(null, 400);
    }
    const parsed = batchSchema.safeParse(body);
    if (!parsed.success) return c.body(null, 422);

    // userId opcional: solo si el Bearer es válido; un token malo no bloquea la analítica
    let userId: number | null = null;
    const auth = c.req.header("authorization");
    if (auth?.startsWith("Bearer ")) {
      const found = await userForToken(auth.slice(7));
      userId = found?.id ?? null;
    }

    await insertEvents(
      parsed.data.events.map((e) => ({
        installId: parsed.data.installId,
        userId,
        name: e.name,
        props: e.props ?? null,
        pairKey: e.pairKey ?? null,
        clientTs: e.ts,
      })),
    );
    return c.body(null, 204);
  },
);
