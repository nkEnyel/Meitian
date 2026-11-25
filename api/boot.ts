import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { cors } from "hono/cors";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { log } from "./lib/logger";
import { handleClientLog } from "./lib/clientlog";
import { REQUEST_ID_HEADER, runWithRequestId } from "./lib/requestcontext";
import { eventsRoutes } from "./routes/events";

const app = new Hono<{ Bindings: HttpBindings }>();

// One middleware for both halves of request observability, because they need the
// same scope and the same id:
//   - G3 correlation: mint a request id, echo it on the response header (what the
//     browser logger reads), and run the rest of the request inside it so every
//     server log line carries it.
//   - G4 access log: one line per request with method/path/status/duration, so
//     "who called what and how long did it take" is answerable. Until now only
//     failures were logged at all, and success left no trace.
// /api/log is skipped: it is the browser's log sink, and an access line per
// POSTed batch would be self-amplifying noise in the very file it writes.
app.use("*", async (c, next) => {
  const requestId = crypto.randomUUID();
  if (c.req.path === "/api/log") {
    await next();
    return;
  }
  const start = Date.now();
  await runWithRequestId(requestId, async () => {
    await next();
    // Set the header AFTER next(): the tRPC route hands Hono a raw Response
    // built by fetchRequestHandler, which carries its own headers, so a
    // c.header() called before dispatch is dropped on that path. Setting it on
    // the resolved c.res covers every route, including the tRPC one.
    c.res.headers.set(REQUEST_ID_HEADER, requestId);
    // Only /api/* is logged. In production serveStaticFiles() registers a
    // catch-all AFTER this middleware, so a page load pulls in every asset as
    // its own request — logging those would bury the API calls the agent reads
    // this file for, and inflate the log for no diagnostic gain.
    if (!c.req.path.startsWith("/api/")) return;
    log.info("request", {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      durationMs: Date.now() - start,
    });
  });
});

// CORS para el APK: el WebView sirve la app desde https://appassets.meitian y
// llama la API cross-origin (VITE_API_URL). La auth es Bearer en header (sin
// cookies), así que origin "*" no expone credenciales; la API pública es la
// misma que ya sirve la web. El WebSocket /api/duel no pasa por aquí (upgrade).
app.use(
  "/api/*",
  cors({
    origin: "*",
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "OPTIONS"],
    maxAge: 86400,
  }),
);

// Scoped to the tRPC route, NOT global: on the dev server (@hono/vite-dev-server)
// a global bodyLimit breaks bodyless requests. Hono's bodyLimit reads any truthy
// request stream to the end and then rebuilds the Request with `new Request(raw,
// { body, duplex: "half" })`; the dev server's Response/Request class makes that
// rebuild throw `TypeError: Cannot read private member #state ...`, so every
// bodyless request (DELETE/PATCH on the app's own REST routes) 500s at dispatch.
// /api/log keeps its own 64KB caps in lib/clientlog.ts, so it needs no middleware.
app.use("/api/trpc/*", bodyLimit({ maxSize: 50 * 1024 * 1024 }));
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});
// Browser-side log sink (see lib/clientlog.ts). Must be registered before the
// /api/* 404 catch-all below. bodyLimit guards it too: lib/clientlog.ts caps the
// body itself, but only AFTER Hono has read it into memory, and this route sits
// on the public preview URL — the cap has to bite before the read.
app.post(
  "/api/log",
  bodyLimit({ maxSize: 64 * 1024, onError: (c) => c.body(null, 413) }),
  handleClientLog,
);
// Analítica (REST, sendBeacon-friendly). Antes del 404 catch-all, siempre.
app.route("/api/events", eventsRoutes);
// Parte IV §8.3: hora del servidor para los regalos de mascotas (anti-trampa).
app.get("/api/time", (c) => c.json({ now: Date.now() }));
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

// Unhandled request errors must reach /tmp/kimi-logs/app.log, not just stdout:
// that file is what the building agent reads when a preview 500s, and without
// this the log looks clean while the request actually failed. Response stays a
// generic 500 (no stack leaked to the caller); the detail goes to the log only.
app.onError((err, c) => {
  log.error("unhandled request error", {
    method: c.req.method,
    path: c.req.path,
    error: err instanceof Error ? err.message : String(err),
    stack: err instanceof Error ? err.stack : undefined,
  });
  return c.json({ error: "Internal Server Error" }, 500);
});

// Digital Asset Links para la TWA de Android (Google Play). Verifica que la
// app firmada con la upload key puede abrir este dominio a pantalla completa.
// La huella es la del certificado de la upload key (keytool -list -v); cuando
// Play App Signing esté activo hay que AÑADIR aquí también la huella del
// certificado de firma de la tienda (Play Console → Configuración → Integridad).
// Registrado ANTES del estático de producción para que esta ruta gane.
const TWA_PACKAGE = "com.meitian.app";
const TWA_FINGERPRINTS = [
  "A3:72:3D:36:36:0D:EF:78:86:FC:98:AD:23:E2:16:DC:0A:67:41:B6:74:F6:5D:18:E6:A5:4F:2E:DA:88:1D:06",
];
app.get("/.well-known/assetlinks.json", (c) =>
  c.json(
    [
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: TWA_PACKAGE,
          sha256_cert_fingerprints: TWA_FINGERPRINTS,
        },
      },
    ],
    200,
    { "Cache-Control": "public, max-age=3600" },
  ),
);

// app-ads.txt must be at the site root for AdMob. Registered before the static
// files so crawlers (Accept: */*) get the line even when the SPA fallback is on.
const APP_ADS_TXT = "google.com, pub-8321358262163540, DIRECT, f08c47fec0942fa0\n";
app.get("/app-ads.txt", (c) =>
  c.text(APP_ADS_TXT, 200, {
    "Content-Type": "text/plain; charset=utf-8",
    "Cache-Control": "public, max-age=3600",
  }),
);

// URLs públicas exigidas por Google Play: política de privacidad (incluye la
// sección de borrado de cuenta). La SPA renderiza PrivacyPolicy al detectar la
// ruta, pero el fallback estático solo devuelve index.html cuando el cliente
// pide text/html — los validadores de Play y los crawlers (Accept: */*)
// recibían 404. Estas rutas explícitas siempre responden 200 + la SPA.
// Registradas ANTES del estático de producción para que ganen, igual que
// assetlinks. Solo en producción: en dev Vite ya sirve la SPA en cualquier ruta.
if (env.isProduction) {
  app.on(
    "GET",
    ["/privacidad", "/privacidad/", "/eliminar-cuenta", "/delete-account"],
    async (c) => {
      const { readFileSync } = await import("node:fs");
      const { resolve } = await import("node:path");
      const html = readFileSync(
        resolve(import.meta.dirname, "public", "index.html"),
        "utf-8",
      );
      return c.html(html, 200, { "Cache-Control": "public, max-age=300" });
    },
  );
}

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  const { attachDuelSocket } = await import("./duel/socket");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  const server = serve({ fetch: app.fetch, port }, () => {
    log.info(`Server running on http://localhost:${port}/`);
  });
  attachDuelSocket(server); // Duelo Online: WebSocket en /api/duel
}
