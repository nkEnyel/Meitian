# Lista de comprobación — validación de MEITIAN v1.5.6

Resultados marcados como **verificado** obtenidos el 2026-11-22 en el entorno de
integración (Linux, Node 20, MySQL 8.4 real). Lo demás requiere tu entorno o
credenciales. Estado funcional detallado: `TRABAJO_RESTANTE.md`.

## A. Compilación

- [ ] `npm ci` instala sin errores desde `package-lock.json`. **Verificado.**
- [ ] `npm run build` genera `dist/public/` (web) y `dist/boot.js` (servidor). **Verificado** (bundle JS ≈1,1 MB; aviso de chunk >500 kB, solo informativo).
- [ ] `npm run check` (`tsc -b`): 6 errores de tipos **preexistentes conocidos** en `PetCompanion.tsx` (2), `pets.ts` (2) y `store.tsx` (2). No bloquean el build. **Verificado: el código nuevo de v1.5.0–v1.5.6 no añade ningún error de tipos.** Cualquier error adicional es una regresión nueva.

## B. Tests

- [ ] `npm test`: **368/368 tests (35 archivos)** contra MySQL 8.4 real con las tres migraciones aplicadas. **Verificado.** Incluye las suites de SEC-001 (billing), SEC-003 (sync), SEC-004 (ghost), PET-002/003 (regalos de mascotas), wallet global de perlas y las nuevas de revancha/emparejamiento aleatorio en salas de duelo, el guardián de fichas por tema, el premio del objetivo por nivel, las fichas oxidadas del repaso (SRS visible) y los eventos semanales por tema (taxonomía del vocabulario, semana ISO, premio único semanal y fusión multi-dispositivo).
- [ ] `npm run test:e2e` (Playwright): **123 tests ejecutados el 2026-11-22: 122 verdes + 1 flaky conocido** (`themes.spec.ts` compra de tema: un modal efímero intercepta el clic; pasa siempre al reejecutarlo solo). **Verificado** en esta exportación. Incluye las capturas de regresión visual del objetivo, las fichas oxidadas, los 6 temas y el reto semanal. Nota: se corrigieron 3 tests obsoletos que no reflejaban cambios de diseño ya documentados (perlas globales v1.5.1 en `language-isolation`/`zh-native`; pestaña Ranking AC-03 en `tc-fix-002-theme`).

## C. Arranque en producción (smoke test)

Con variables de entorno de prueba (`APP_ID`, `APP_SECRET`, `DATABASE_URL`, `PORT`):

- [ ] `npm start` arranca (solo con `NODE_ENV=production`). **Verificado.**
- [ ] `GET /` → 200 (PWA). **Verificado.**
- [ ] `GET /api/time` → 200 `{ "now": ... }` (sonda de vida). **Verificado.**
- [ ] `GET /manifest.webmanifest` → 200 y `GET /sw.js` → 200 (PWA instalable). **Verificado.**
- [ ] `POST /api/trpc/billing.verifyPurchase` sin token → 401 `UNAUTHORIZED` (router montado y protegido; sin variables de billing toda compra se rechaza). **Verificado.**
- [ ] Sin `APP_ID`/`APP_SECRET`/`DATABASE_URL` en `NODE_ENV=production`, el servidor **falla al arrancar** (comportamiento esperado, fail-fast).

## D. Base de datos

- [ ] `npm run db:generate` no propone cambios nuevos (el esquema coincide con `db/migrations/`).
- [ ] `npm run db:migrate` aplica `0000_init`, `0001_ac03-leaderboard` y `0002_purchases` en orden sobre una base MySQL 8 vacía. **Verificado** (MySQL 8.4 limpio).
- [ ] Comparar `db/migrations/0000_init.sql` con el esquema real de producción (`SHOW CREATE TABLE`) antes de dar por equivalente esta base de código.
- [ ] **Nota de compatibilidad:** MariaDB 10.11 NO acepta el tipo `serial AUTO_INCREMENT` que genera Drizzle para MySQL 8. Usar MySQL 8.x real en CI/producción (Railway ya lo es).

## E. Seguridad y secretos

- [ ] `git ls-files | grep -E "\.env$|\.keystore|\.jks|\.p12|\.pem|google-services\.json"` no devuelve nada.
- [ ] Ningún archivo del repo contiene valores de secretos (revisar con el escáner de GitHub —secret scanning— tras el primer push).
- [ ] `.env.example` solo contiene nombres de variables, sin valores (incluidas las nuevas de billing: `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`, `GOOGLE_PLAY_PACKAGE_NAME`, `IOS_SHARED_SECRET` — SEC-002).
- [ ] Las claves de firma de Android (`MEITIAN-upload-key.zip`) **no** están en este repo; guardarlas en un gestor de secretos.
- [ ] Tras el incidente de seguridad de Railway de octubre de 2026: rotar `APP_SECRET` y las credenciales de MySQL si aún no se ha hecho (acción humana pendiente).

## F. Integración continua y despliegue

- [ ] CI ejecuta A + B en cada push a `main`; el despliegue a Railway solo se dispara con CI en verde.
- [ ] Healthcheck de Railway configurado contra `/api/time`.
- [ ] Tras el push de v1.5.0: ejecutar el workflow manual *"Migración de base de datos"* para aplicar `0002_purchases` en producción (ver `DESPLIEGUE.md` §3bis).
- [ ] Post-despliegue: comprobar login, progreso, duelo online (WebSocket `/api/duel`), IA, y que la tienda rechaza compras sin plugin/verificación.
- [ ] Plan de rollback ensayado al menos una vez (redeploy del despliegue anterior en Railway).

## G. Pendientes humanos (resumen; detalle en `TRABAJO_RESTANTE.md`)

- [ ] B1: productos en Play Console (`coins_500`, `coins_1500`, `coins_5000`, `premium_noads`).
- [ ] B2: Play App Signing + rotación de upload key.
- [ ] B3: AdMob real.
- [ ] B4: elegir plugin de compras (el original fue retirado de npm) y shell nativa Capacitor para Android.
- [ ] B5: decisiones de diseño (perk de maneki, HEART_REGEN_MS 4 min vs 30 min).
- [ ] AC-03: backfill de puntuaciones + `VITE_RANKING_ENABLED=1` (ver `DESPLIEGUE.md` §3).
- [ ] Pruebas manuales: sync en dos dispositivos, offline en avión, billing con licencia de prueba, E2E en dispositivo físico.
