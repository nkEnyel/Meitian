# Guía de despliegue — MEITIAN

Backend y PWA se despliegan juntos en **Railway** desde este repositorio. La app nativa (APK/AAB) consume la misma API; sus actualizaciones siguen reglas distintas (ver más abajo).

## 1. Verificación inicial del servicio Railway

Reutilizar el **servicio y dominio existentes**; no crear un servicio nuevo ni duplicar el proyecto. Antes del primer despliegue desde GitHub, comprobar en el panel de Railway:

- [ ] **Repositorio y rama:** el servicio apunta a este repo, rama `main`, con auto-deploy configurado según la política del equipo (recomendado: solo tras CI en verde).
- [ ] **Build:** sin Dockerfile en el repo, Railway usa Nixpacks. Comandos equivalentes: build → `npm ci && npm run build`; start → `npm start`.
- [ ] **Start:** `npm start` (equivale a `NODE_ENV=production node dist/boot.js`). El servidor escucha en `process.env.PORT`, que Railway inyecta automáticamente.
- [ ] **Base de datos:** servicio MySQL de Railway vinculado; variable `DATABASE_URL` referenciada en el servicio web.
- [ ] **Variables:** `APP_ID`, `APP_SECRET`, `DATABASE_URL` son obligatorias en producción (el arranque falla si faltan). Opcionales según funcionalidad: `GOOGLE_CLIENT_IDS`, `FB_APP_ID`, `FB_APP_SECRET` (login social), `KIMI_AGENTGW_API_KEY`, `KIMI_AGENTGW_BASE_URL` (IA), `KIMI_LOG_DIR`, `KIMI_LOG_FILE`. Las `VITE_*` se definen en **build-time**, no en runtime.
- [ ] **Healthcheck:** no existe ruta `/health` dedicada; usar `GET /api/time` (devuelve `{ now }` sin tocar la base de datos) o `/` como sonda. Si se configura healthcheck en Railway, apuntarlo a `/api/time`.

## 2. Orden de despliegue (con cambios de base de datos)

1. **Migraciones primero:** aplicar `npm run db:migrate` contra la base de destino (local con `DATABASE_URL` de staging/producción, o como paso de release). Validar `db/migrations/0001_ac03-leaderboard.sql` antes de aplicarla cuando exista.
2. **Backend/PWA después:** desplegar la rama `main` solo cuando las pruebas hayan pasado (unitarias, E2E y las de integración con MySQL en CI/staging).
3. **Verificación post-despliegue:** revisar logs del servicio y comprobar login, sincronización de progreso, PvP (duelo online WebSocket en `/api/duel`) y respuesta de la IA.
4. **Compatibilidad:** esta exportación es la base **previa a AC-03/AC-04**; no requiere migración por sí misma.

## 3. Despliegue de AC-03 (ranking global) por fases

AC-03 trae la migración `db/migrations/0001_ac03-leaderboard.sql` y el flag
`VITE_RANKING_ENABLED` (build-time; `0` = pestaña de ranking oculta). Orden:

1. **Merge a `main` del código AC-03** (el workflow de CI corre los tests solo).
2. **Migración**: Actions → workflow *"Migración de base de datos (manual)"* →
   Run workflow. Aplica `0001` contra producción vía `railway run` (usa las
   variables del servicio sin exponer valores).
3. **Despliegue con ranking oculto**: el deploy automático tras el push deja el
   backend del leaderboard activo pero la pestaña oculta (flag `0` o ausente).
4. **Backfill de puntuaciones** de usuarios existentes: Actions → workflow
   *"Activar ranking AC-03 (manual)"* → Run workflow con `paso = backfill`.
   Ejecuta `npm run backfill:leaderboard` contra producción por lotes de 200
   usuarios vía `railway run`. Es **idempotente** (probado: dos pasadas, misma
   fila, sin duplicar puntos); se puede repetir sin riesgo. Al terminar, entra
   a la app y comprueba en la pestaña Ranking que hay clasificación con datos
   reales y que los menores no aparecen.
5. **Activar el flag**: mismo workflow con `paso = activar` — fija
   `VITE_RANKING_ENABLED=1` en el servicio y redespliega (las `VITE_*` se
   incrustan en build, Railway las inyecta al compilar). Si el paso de variables
   fallara por permisos del token, fíjala a mano en el servicio `app` →
   Variables → `VITE_RANKING_ENABLED=1` y repite el deploy.
6. **Verificación**: ranking visible, orden correcto, menores ocultos.

Rollback: si algo falla antes del paso 5, basta con no activar el flag; la
migración `0001` es aditiva (tabla nueva), no rompe la versión anterior.

## 3bis. Despliegue de v1.5.0 (Fase 0: SEC-001/003/004/005 + PET)

v1.5.0 trae la migración `db/migrations/0002_purchases.sql` (tabla `purchases`
para billing verificado en servidor) y **no** cambia el comportamiento visible
por defecto: sin las variables de billing configuradas, cualquier intento de
compra se rechaza con un mensaje claro (la tienda ya no concede nada en local).

Orden:

1. **Merge a `main`** (CI corre tests + build).
2. **Migración**: Actions → *"Migración de base de datos (manual)"* → Run
   workflow. Aplica `0002` (además de `0001` si aún no estaba).
3. **Despliegue automático** tras el push. Sin pasos extra: SEC-003 (sync con
   autoridad de servidor), SEC-004 (intentos ghost con cronología) y SEC-005
   (service worker offline) quedan activos en cuanto se despliega.
4. **Billing real (cuando toque)**: completar los pasos humanos B1–B4 de
   `TRABAJO_RESTANTE.md` (productos en Play Console, service account, plugin
   nativo) y definir en Railway las variables `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`
   y `GOOGLE_PLAY_PACKAGE_NAME` (nunca en el repo — SEC-002).

Compatibilidad con clientes antiguos (APK ya publicada):

- `sync.push` acepta aún el campo `updatedAt` heredado: el esquema nuevo lo
  ignora y escribe con hora de servidor. Los clientes viejos siguen sincronizando.
- `ghost.attempt` exige `timeline`: los clientes viejos que no la envían verán
  rechazado el registro de su intento (el marcador del invitado deja de anotar,
  sin romper la partida). Publicar pronto la APK/TWA con el cliente v1.5.0.
- El SW nuevo reemplaza la caché `linguamatch-*` por `meitian-v1` en la primera
  visita con red; hasta entonces el cliente viejo sigue funcionando online.

Rollback: la migración `0002` es aditiva (tabla nueva); revertir el despliegue
devuelve el comportamiento anterior sin tocar datos.

## 4. Rollback

- **Railway:** redeploy del despliegue anterior desde el panel (Deployments → ⋮ → Redeploy). Es la vía rápida y no requiere tocar git.
- **Git:** `git revert` del commit problemático y push a `main` si se prefiere dejar constancia en el historial.
- **Base de datos:** las migraciones Drizzle son solo hacia adelante (no hay `down`). Antes de aplicar una migración destructiva, hacer copia de seguridad de la base (snapshot en Railway o `mysqldump`) y preparar el SQL de reversión manual.

## 5. Actualizaciones de la app nativa (APK/AAB)

| Tipo de cambio | ¿Cómo llega al usuario? |
|---|---|
| Web compatible (UI, textos, lógica cliente) en APK que carga la web remota | Automático al desplegar en Railway |
| Web en APK con frontend empaquetado en local | Requiere OTA compatible o nueva compilación |
| Cambio nativo (plugin Capacitor, permisos, configuración) | Nueva APK/AAB firmada con `versionCode` superior |

Reglas operativas:

- Mantener **compatibilidad temporal con APKs antiguas**: la API no debe romper clientes publicados (versionar contratos en `contracts/` cuando haga falta).
- Controlar el **service worker y la caché** (`public/sw.js`): un despliegue web con caché agresiva mal versionada puede dejar clientes sirviendo una versión vieja o mezclada. Revisar la estrategia de actualización del SW en cada release que toque assets.
- `/.well-known/assetlinks.json` (TWA de Android) ya se sirve desde el backend con la huella de la upload key; si se activa Play App Signing, añadir también la huella del certificado de la tienda (Play Console → Integridad).

## 6. Acceso

El despliegue requiere acceso al proyecto Railway del equipo (cuenta con permisos sobre el servicio existente) o un `RAILWAY_TOKEN` configurado en CI. No compartir claves por chat; gestionarlas como secretos del repositorio/CI.
