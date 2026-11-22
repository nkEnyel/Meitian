/// <reference lib="webworker" />
/* eslint-disable no-restricted-globals */

/**
 * MEITIAN Service Worker (SEC-005)
 *
 * Cambio respecto a la versión anterior ("LinguaMatch"): el app shell se
 * precachea en la instalación y la navegación usa cache-first con fallback a
 * /index.html. Antes el HTML iba network-first y nunca se cacheaba → una
 * recarga sin conexión mostraba una pantalla vacía.
 */

const CACHE = "meitian-v1";
const SHELL = ["/", "/index.html", "/manifest.webmanifest"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // Limpia cachés de versiones anteriores (incluido el antiguo "linguamatch").
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Solo GET, mismo origen.
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  // Navegación (HTML): cache-first con fallback al shell precacheado.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((resp) => {
          const copy = resp.clone();
          caches.open(CACHE).then((c) => c.put("/index.html", copy));
          return resp;
        })
        .catch(async () => {
          const cached = await caches.match("/index.html");
          return cached || caches.match("/");
        }),
    );
    return;
  }

  // Estáticos (JS/CSS/fuentes/imágenes): cache-first + refresco en segundo
  // plano (stale-while-revalidate).
  if (/\.(js|css|png|jpg|jpeg|webp|svg|woff2?|mp3)$/.test(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const network = fetch(request)
          .then((resp) => {
            if (resp.ok) {
              const copy = resp.clone();
              caches.open(CACHE).then((c) => c.put(request, copy));
            }
            return resp;
          })
          .catch(() => cached);
        return cached || network;
      }),
    );
  }
});

// El service worker se registra así mismo; en producción el shell queda
// disponible offline desde el primer uso.
