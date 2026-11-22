# MEITIAN

App de idiomas con IA, duelos PvP y matchmaking. Monorepo con PWA (React), backend (Hono + tRPC + MySQL) y proyecto nativo iOS vía Capacitor.

> **Estado de esta exportación:** v1.5.6 — Eventos semanales: cada semana ISO rota un tema determinista (comida, naturaleza, viajes, familia, escuela, tiempo, vida diaria, esencial, conceptos) sobre la nueva taxonomía de las 152 palabras (`src/data/vocab-topics.ts`); emparejar palabras del tema de la semana suma hacia una meta de 15 y paga **25 perlas** una vez por semana y par de idiomas, con chip en el HUD, fila en la intro del nivel e insignia en la victoria. Es un premio puramente aditivo: no cambia qué palabras aparecen (dificultad adaptativa intacta), ni puntuación, ni ligas. Se reinicia solo cada lunes (semana ISO) y se fusiona entre dispositivos por máximo de progreso + premio reclamado en cualquiera. Además, v1.5.5 — Fichas oxidadas (SRS visible): las palabras con fallos pendientes de redimir en la Biblioteca de Repaso aparecen oxidadas en el tablero, con 3 intensidades de corrosión según los fallos (1–3) y compatible con los 6 temas. Solo identidad visual: no cambia puntuación, dificultad ni recompensas. Además, v1.5.4: Objetivo con premio por nivel: meta visible en intro y HUD ("supera el nivel sin boosters") que paga **10 + parejas** perlas en el primer completado limpio (3 en repeticiones, anti-farming), con insignia en la victoria y la misma noción de "limpio" que el ranking AC-03. Además, v1.5.3: las fichas del tablero juegan con los 6 temas visuales (antes solo Cielo las decoraba): fondo, borde, símbolo de esquina y contraste AA por tema, con test guardián y capturas e2e. Además, v1.5.2: añade el backfill del ranking AC-03 (script `scripts/backfill-leaderboard.ts` + workflow manual "Activar ranking AC-03") para activar el scoreboard sin tocar claves a mano. Además, v1.5.1: añade perlas globales entre pares de idiomas, ajustes con cierre de sesión y borrado de cuenta, duelos a pantalla completa (el menú ya no tapa los boosters), revancha en sala sin salir de ella (carrera, quiz y fantasma) y emparejamiento aleatorio en los duelos online. Además, lo ya incluido en v1.5.0: incluye AC-03 (ranking global, con flag `VITE_RANKING_ENABLED`), ajustes de sonido/vibración, y la Fase 0 del Plan Maestro v2: billing con verificación en servidor (SEC-001), sincronización con autoridad de servidor (SEC-003), intentos ghost con cronología validada (SEC-004), service worker offline (SEC-005) y depuración de regalos de mascotas (PET-002/003). Verificación: `CHECKLIST.md`; trabajo pendiente: `TRABAJO_RESTANTE.md`; despliegue: `DESPLIEGUE.md`. La configuración de producto vive en `meitian_config_v2.json` (fuente de verdad tabular del Plan Maestro v2).

## Stack

- **Frontend / PWA:** React 19, TypeScript, Vite 7, Tailwind CSS 3, shadcn/ui, TanStack Query, service worker propio (`public/sw.js`), `manifest.webmanifest`.
- **Backend:** Hono (HTTP) + tRPC 11, WebSocket (`ws`) para duelos online, Drizzle ORM + MySQL 8.
- **IA:** cliente de gateway de IA en `api/ai/` (claves solo en servidor).
- **Nativo:** Capacitor (`capacitor.config.json`, carpeta `ios/`). Android se genera con `npx cap add android`.
- **Tests:** Vitest (unitarios e integración), Playwright (E2E).

## Estructura

```
api/          Backend: boot, routers tRPC, auth (contraseña + social), duelos WS, IA
contracts/    Tipos y contratos compartidos cliente-servidor
db/           schema.ts (Drizzle), migrations/ (SQL + meta), seed.ts
src/          PWA: páginas, componentes, juego, i18n, store, temas
public/       Assets estáticos, manifest PWA, service worker
ios/          Proyecto Capacitor iOS (ios/App/App/public se regenera con cap sync)
tests/        unit/ (Vitest) y e2e/ (Playwright)
```

## Requisitos

- Node.js 20 (ver `.nvmrc`)
- npm 10+
- MySQL 8 (para backend con persistencia, migraciones y tests de integración)

## Instalación

```bash
npm ci
```

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo Vite (frontend + API en el mismo proceso) |
| `npm run build` | Build de producción: `dist/public/` (web) + `dist/boot.js` (servidor) |
| `npm start` | Arranca el servidor de producción (`NODE_ENV=production node dist/boot.js`) |
| `npm test` / `npm run test:unit` | Tests unitarios y de integración (Vitest) |
| `npm run test:e2e` | Build + tests E2E con Playwright |
| `npm run check` | Verificación de tipos (`tsc -b`) |
| `npm run lint` | ESLint |
| `npm run db:generate` | Genera migración SQL desde `db/schema.ts` (requiere `DATABASE_URL`) |
| `npm run db:migrate` | Aplica migraciones pendientes (requiere `DATABASE_URL`) |
| `npm run db:push` | Sincroniza el esquema sin migración (solo desarrollo) |

## Variables de entorno

Solo se documentan los **nombres**; los valores van en `.env` (local, ignorado por git) o en las variables del servicio de hosting. Plantilla completa en `.env.example`.

**Backend:** `APP_ID`, `APP_SECRET`, `DATABASE_URL`, `PORT`, `NODE_ENV`, `GOOGLE_CLIENT_IDS`, `FB_APP_ID`, `FB_APP_SECRET`, `KIMI_AGENTGW_API_KEY`, `KIMI_AGENTGW_BASE_URL`, `KIMI_LOG_DIR`, `KIMI_LOG_FILE`.

**Frontend (build-time, prefijo `VITE_`; se incrustan en el bundle, no son secretas):** `VITE_API_URL`, `VITE_GOOGLE_CLIENT_ID`, `VITE_FB_APP_ID`.

En `NODE_ENV=production` el servidor exige `APP_ID`, `APP_SECRET` y `DATABASE_URL` al arrancar (falla rápido si faltan). El login social y la IA se desactivan de forma controlada si sus variables no están configuradas.

## Base de datos

- El esquema vive en `db/schema.ts`; las migraciones en `db/migrations/`.
- `db/migrations/0000_init.sql` fue **regenerada desde `db/schema.ts`** durante esta exportación (el SQL original no estaba en el paquete fuente; el snapshot Drizzle coincide). Valídala contra la base real antes de aplicarla.
- `db/seed.ts` es una plantilla aún sin datos semilla.

## PWA y app nativa

- La PWA se sirve desde el propio backend en producción (mismo dominio para web y API).
- El service worker (`public/sw.js`) controla caché y modo offline; al desplegar cambios web hay que revisar versionado de caché para no romper clientes antiguos.
- iOS: tras `npm run build`, ejecutar `npx cap sync ios` para regenerar `ios/App/App/public/`. Los cambios nativos (plugins, configuración de Capacitor) exigen nueva compilación firmada con versión superior.

## Problemas conocidos (preexistentes a esta exportación)

- `npm run check` reporta 6 errores de tipos menores en `src/components/PetCompanion.tsx`, `src/game/pets.ts` y `src/lib/store.tsx` (variables sin usar y una conversión `string | Word`). No bloquean el build (Vite/esbuild no hacen typecheck).
- 4 archivos de tests de integración (`auth-sync`, `duel-ws`, `elephant-api`, `ghost-api`) requieren una base MySQL accesible vía `DATABASE_URL`; sin ella fallan por conexión rechazada.

## Despliegue

Ver `DESPLIEGUE.md` (Railway, migraciones, rollback y política de actualización de APK/PWA) y `CHECKLIST.md` (validación de compilación y funcionamiento).
