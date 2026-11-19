import { defineConfig } from '@playwright/test';

/**
 * Suite E2E de MEITIAN — flujos críticos sobre el build de producción (dist/).
 * Servidor estático efímero en :8777 levantado por el propio runner.
 * Requisito: `npm run build` antes de `npm run test:e2e` (el script ya lo hace).
 */
export default defineConfig({
  testDir: './tests/e2e',
  timeout: 30_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:8777',
    // La app es una PWA móvil: viewport de teléfono (sobre Chromium)
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  },
  webServer: {
    // /mnt/agents (FUSE) pierde archivos recién escritos de forma aleatoria,
    // en escritura Y en lectura: la copia a /tmp se reintenta hasta que el
    // bundle JS/CSS referenciado por index.html exista y el nº de archivos
    // coincida con la fuente. Con E2E_SRC se puede apuntar a un build ya
    // verificado en tmpfs (p. ej. E2E_SRC=/tmp/mt-dist/public).
    command:
      "bash -c 'SRC=${E2E_SRC:-dist/public}; for i in 1 2 3 4 5 6 7 8; do rm -rf /tmp/meitian-e2e-dist; cp -r \"$SRC\" /tmp/meitian-e2e-dist; JS=$(grep -o \"assets/index-[^\\\"]*\\.js\" /tmp/meitian-e2e-dist/index.html | head -1); CSS=$(grep -o \"assets/index-[^\\\"]*\\.css\" /tmp/meitian-e2e-dist/index.html | head -1); SC=$(find \"$SRC\" -type f | wc -l); DC=$(find /tmp/meitian-e2e-dist -type f | wc -l); [ -n \"$JS\" ] && [ -f \"/tmp/meitian-e2e-dist/$JS\" ] && [ -n \"$CSS\" ] && [ -f \"/tmp/meitian-e2e-dist/$CSS\" ] && [ \"$SC\" = \"$DC\" ] && break; sleep 1; done; exec python3 -m http.server 8777 --directory /tmp/meitian-e2e-dist --bind 127.0.0.1'",
    url: 'http://127.0.0.1:8777',
    reuseExistingServer: false,
    timeout: 30_000,
  },
});
