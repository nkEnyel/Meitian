# Lista de comprobación — validación de la exportación MEITIAN

Ejecutar tras clonar el repositorio. Los resultados marcados como **verificado** se obtuvieron en el entorno de exportación (Linux, Node 20, sin MySQL) el 2026-11-19; los demás requieren tu entorno o credenciales.

## A. Compilación

- [ ] `npm ci` instala sin errores desde `package-lock.json`. **Verificado.**
- [ ] `npm run build` genera `dist/public/` (web) y `dist/boot.js` (servidor). **Verificado** (bundle JS ≈1,1 MB; aviso de chunk >500 kB, solo informativo).
- [ ] `npm run check` (`tsc -b`): 6 errores de tipos **preexistentes conocidos** en `PetCompanion.tsx`, `pets.ts` y `store.tsx`. No bloquean el build. Cualquier error adicional es una regresión nueva.

## B. Tests

- [ ] `npm test`: 246 tests pasan, 20 archivos OK. **Verificado.**
- [ ] Los 17 fallos restantes corresponden exclusivamente a `auth-sync`, `duel-ws`, `elephant-api` y `ghost-api` por falta de MySQL (`ECONNREFUSED`). **Verificado.** Con `DATABASE_URL` apuntando a un MySQL 8 deben pasar o marcarse como integración en CI.
- [ ] `npm run test:e2e` (Playwright): requiere `npx playwright install` la primera vez. No verificado en esta exportación; ejecutar en CI o local.

## C. Arranque en producción (smoke test)

Con variables de entorno de prueba (`APP_ID`, `APP_SECRET`, `DATABASE_URL` con cualquier valor, `PORT=8899`):

- [ ] `npm start` arranca y registra `Server running on http://localhost:8899/`. **Verificado.**
- [ ] `GET /` → 200 (PWA). **Verificado.**
- [ ] `GET /api/time` → 200 `{ "now": ... }` (sonda de vida). **Verificado.**
- [ ] `GET /manifest.webmanifest` → 200 y `GET /sw.js` → 200 (PWA instalable). **Verificado.**
- [ ] `GET /ruta-inexistente` bajo `/api/` → 404 JSON. **Verificado.**
- [ ] Sin `APP_ID`/`APP_SECRET`/`DATABASE_URL` en `NODE_ENV=production`, el servidor **falla al arrancar** (comportamiento esperado, fail-fast).

## D. Base de datos

- [ ] `npm run db:generate` no propone cambios nuevos (el esquema coincide con `db/migrations/`). Si propone alguno, la exportación diverge del esquema: investigar antes de desplegar.
- [ ] `npm run db:migrate` aplica `0000_init` sobre una base MySQL 8 vacía sin errores. **No verificado** (sin MySQL en el entorno de exportación).
- [ ] Comparar `db/migrations/0000_init.sql` con el esquema real de producción (`SHOW CREATE TABLE`) antes de dar por equivalente esta base de código.

## E. Seguridad y secretos

- [ ] `git ls-files | grep -E "\.env$|\.keystore|\.jks|\.p12|\.pem|google-services\.json"` no devuelve nada.
- [ ] Ningún archivo del repo contiene valores de secretos (revisar con el escáner de GitHub —secret scanning— tras el primer push).
- [ ] `.env.example` solo contiene nombres de variables, sin valores.
- [ ] Las claves de firma de Android (`MEITIAN-upload-key.zip`) **no** están en este repo; guardarlas en un gestor de secretos.

## F. Integración continua y despliegue

- [ ] CI ejecuta A + B en cada push a `main`; el despliegue a Railway solo se dispara con CI en verde.
- [ ] Healthcheck de Railway configurado contra `/api/time`.
- [ ] Post-despliegue: comprobar login, progreso, duelo online (WebSocket `/api/duel`) e IA en el dominio real.
- [ ] Plan de rollback ensayado al menos una vez (redeploy del despliegue anterior en Railway).

## G. Equivalencia con producción (pendiente por definición)

Esta exportación procede del paquete fuente entregado el 2026-11-19, **anterior a AC-03/AC-04**. No se ha podido contrastar contra el servicio Railway en ejecución. Antes de tratarla como base de producción:

- [ ] Comparar el comportamiento de login, progreso, PvP e IA entre un despliegue de staging de este repo y el dominio en producción.
- [ ] Confirmar que las variables de entorno documentadas en `.env.example` coinciden con las configuradas en Railway (nombres, no valores).
