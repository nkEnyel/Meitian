# MEITIAN — TRABAJO RESTANTE tras parches Fase 0 + PET
**Estado (2026-11-22): v1.5.6 — historial de versiones al final del archivo.**
- Suite unitaria: **368/368 tests (35 archivos)** contra MySQL 8.4 real, incluidas
  las nuevas pruebas SEC-001/003/004 y las correcciones descritas abajo.
- `npm run build` OK. Smoke test de producción OK (`/api/time` 200;
  `billing.verifyPurchase` responde 401 sin token, montado y protegido).
- `db:migrate` OK: `0000_init`, `0001_ac03-leaderboard`, `0002_purchases`
  aplicadas en orden sobre MySQL 8.4 limpio.
- Falta solo lo humano (sección B) y las pruebas manuales de la sección C.

**Correcciones hechas al aplicar los parches (el parche original no compilaba):**
1. `db/schema.ts`: tabla `purchases` integrada (con `serial`/FK a `users` como el
   resto del schema) y migración Drizzle generada: `db/migrations/0002_purchases.sql`.
   Ya no hace falta el SQL manual de A.2.
2. `src/pages/Shop.tsx`: usaba un hook inexistente (`useApiCtx`) → cambiado a
   `trpcVanilla`, el patrón del repo.
3. `src/lib/billing.ts`: packs unificados a **500/1500/5000** (coinciden con la
   tienda y con los productos B1 de Play Console). El import del plugin nativo es
   ahora por variable (`PLUGIN_ID`) porque `@capacitor-community/in-app-purchases`
   **ya no existe en npm (404)**: el build web funciona sin plugin y, sin plugin,
   la compra se rechaza sin conceder nada. Ver B4.
4. `src/pages/GhostDuel.tsx`: el intento envía ahora su `timeline` (SEC-004);
   sin esto, TODOS los intentos ghost habrían sido rechazados.
5. Tests: `pets.test.ts` y `ghost-api.test.ts` actualizados a PET-002/003 y
   SEC-004; `auth-sync.test.ts` reescrito a la semántica SEC-003 (autoridad de
   servidor + rechazo de payloads inválidos); `leaderboard-api.test.ts`: corregidos
   dos fallos PRE-EXISTENTES sin relación con el parche (el test del Top 100 usaba
   el ranking `zh` contaminado por otros tests → aislado a `it`; `mkUser` imponía
   edad de adulto al caso "sin declarar" → ahora admite `birthYear: null`).
6. `PetCompanion.tsx`: eliminada la rama del booster `random` (ya no existe).

## A. Aplicar los parches (procedimiento) — HECHO

1. ~~Copiar cada archivo de `meitian_patches/` sobre su ruta equivalente en el repo.~~
2. **Migración DB** (obligatoria antes de desplegar el backend): ya existe
   `db/migrations/0002_purchases.sql`; basta ejecutar el workflow manual
   *"Migración de base de datos"* (ver DESPLIEGUE.md §3bis).
3. Variables de entorno del backend:
   - `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` — JSON del service account (Google Cloud → IAM → service account con rol **"Service Account User"** + en Play Console → Configuración → **Permisos de API**, enlazar la cuenta con acceso **"Ver datos financieros"**).
   - `GOOGLE_PLAY_PACKAGE_NAME` — el applicationId real.
   - `IOS_SHARED_SECRET` — solo cuando se active iOS.
   - **Nunca** subir estas variables al repo (SEC-002).

## B. Pasos que NADIE puede hacer por ti (humano/consola)

| # | Paso | Dónde |
|---|---|---|
| B1 | Crear productos en Play Console: `coins_500`, `coins_1500`, `coins_5000`, `premium_noads` (IDs ya unificados 1:1 con `BILLING_PRODUCTS` en `src/lib/billing.ts` y con la tienda) | Play Console → Monetizar → Productos |
| B2 | Activar **Play App Signing** y rotar upload key (la clave expuesta en el ZIP de distribución se considera comprometida) | Play Console → Configuración de app → Integridad |
| B3 | Crear cuenta AdMob y reemplazar los IDs de prueba en `src/lib/ads.ts` + instalar `@capacitor-community/admob` | admob.google.com |
| B4 | Elegir e instalar plugin de compras: `@capacitor-community/in-app-purchases` fue retirado de npm → alternativas: **RevenueCat** (`@revenuecat/purchases-capacitor`, gestión multi-plataforma) o `@capgo/capacitor-purchases`. Tras instalarlo, cambiar en `src/lib/billing.ts` el import dinámico por variable (`PLUGIN_ID`) a un import estático del plugin elegido y ajustar `startNativePurchase` a su API. Nota: la APK actual es TWA (Bubblewrap) — los plugins Capacitor requieren una shell nativa Capacitor para Android. | package.json |
| B5 | Decisión de diseño pendiente (marcada en config v2.1): ¿maneki con perk duplicado `hammer`? Alternativa: `repaso_diario` (más pedagógico). Y: minijuegos/multi-idioma tras Premium — validar contra PED-002 | tu criterio |
| B6 | ~~Subir `package.json` version a 1.5.0~~ (hecho) y alinear informe QA + consola | repo + Play Console |

## C. Verificación obligatoria (pipeline con terminal)

1. ~~`npm run build` + `npm test`~~ — **HECHO (2026-11-21)**: 305/305 unitarias
   contra MySQL 8.4 real y build OK. CI debe repetirlo en cada push.
2. Test manual del fix sync: en dos dispositivos, editar progreso en ambos → ambos syncs aplican (antes: el segundo era ignorado si el primero tenía fecha futura).
3. ~~Test ghost: intento POST sin `timeline` → 400~~ — cubierto por test
   automatizado (`attempt exige cronología coherente (SEC-004)`).
4. Test offline: abrir app → modo avión → recargar → la app abre.
5. Test billing en **licencia de prueba** de Play: compra con tarjeta de prueba → el servidor valida con `androidpublisher` → grant aplicado; reintentar el mismo token → `duplicated:true` sin duplicar monedas.
6. E2E en dispositivo físico (CMP-003) antes de cualquier release.

## D. Fases que quedan (resumen ejecutable)

- **Fase 1** (corazón pedagógico): fichas oxidadas sobre memo-pairs (fuente: Biblioteca de Repaso), flag `aprendida_con_ayuda` (ampliar `store.tsx` + hint/reveal en `MatchGame.tsx`), taxonomía de boosters completa vs `meitian_config_v2` (hoy falta `shield`, `time`, `translator`, `slowaudio` como entidades; precios de tienda difieren del config: martillo 200 vs 80, pista 150 vs 60), multiplicadores FAM en `adaptive.ts`.
- **Fase 2** (contenido): manifiestos de vocabulario por par (`vocab/<l1>-<l2>.json`), eliminar fallback a español en `wGrammar/wMeaning` (`vocabulary.ts`), fase de escritura FAM-C, SKUs de curso de escritura.
- **Fase 3** (competencia): ligas semanales sobre `leaderboard` existente, torneos por enlace, minijuego "formar palabras" (S6+), chat prefabricado.
- **Fase 4** (live-ops): dashboards segmentados por par, eventos semanales con pase, A/B de precios de boosters.

## E. Deuda técnica registrada (no bloqueante)

- Caché antigua "linguamatch" se limpia al activar el nuevo SW; los usuarios con SW viejo lo recibirán en la próxima visita con red.
- Los intentos ghost validados no se almacenan aún (solo se validan) — considerar columna `timeline` en `ghost_attempts` para auditoría futura.
- `HEART_REGEN_MS` = 4 min en código vs 30 min en spec (ajuste de balance, decidir).
- Residuos "LinguaMatch" además del SW: solo queda la clave de migración de
  partidas antiguas en `src/lib/store.tsx` (intencional, no tocar).
- Clientes antiguos (APK pre-1.5.0) no envían `timeline` en `ghost.attempt`:
  sus intentos se rechazan (ver DESPLIEGUE.md §3bis). Publicar pronto la APK nueva.

---

## Actualización v1.5.1 (2026-11-21) — peticiones de la ronda 2

Aplicado y verificado (316/316 tests, build OK, sin nuevos errores de tipos):

1. **Perlas globales** (`src/lib/wallet.ts`, cableado en `store.tsx` y `sync.ts`):
   un solo saldo (`meitian-wallet-v1`) compartido por todos los pares de idiomas;
   al cambiar de par se ve la misma cantidad y se acumula en la misma cuenta.
   Fusión nube↔local por máximo: el saldo nunca baja al sincronizar.
2. **Ajustes con cuenta** (`SettingsModal.tsx`): cierre de sesión y borrado de
   cuenta (dos pasos, con aviso) junto a los conmutadores de sonido/vibración.
3. **Duelos a pantalla completa**: las vistas de duelo (carrera, quiz, fantasma)
   se montan con `fixed inset-0 z-50`, por encima del menú, que ya no tapa los
   boosters.
4. **Revancha sin salir de la sala** (carrera y quiz online + "jugar otra vez"
   contra el fantasma): la sala ya no se destruye al terminar; con los dos votos
   de revancha el servidor reparte una semilla nueva y reinicia marcadores.
   Mensajes nuevos: `rematch`, `rematchOffer` (compatibles hacia atrás).
5. **Emparejamiento aleatorio** (`quickmatch`): botón "Partida aleatoria" en los
   lobbies de carrera y quiz; el primero espera en cola, el segundo empareja.
   Cancelable. Mensaje nuevo: `queued`.

Pendiente (requiere tu acceso): activar el marcador AC-03 — ya automatizado en
v1.5.2 con el workflow manual "Activar ranking AC-03" (`paso = backfill`,
verificar en la app, luego `paso = activar`); B1–B6 del Plan Maestro;
rotación de credenciales Railway (APP_SECRET/MySQL).

---

## Actualización v1.5.2 (2026-11-21) — activación del ranking sin claves

- `scripts/backfill-leaderboard.ts`: rellena la tabla del marcador AC-03 por
  lotes de 200 usuarios (`recalculateUserScores`), idempotente, con logs JSON.
  Verificado de extremo a extremo contra MySQL 8.4 (matemática de puntaje
  correcta y segunda pasada sin cambios).
- Workflow manual `.github/workflows/activate-ranking.yml`: `paso = backfill`
  y `paso = activar` (esta última pone `VITE_RANKING_ENABLED=1` en Railway con
  el token ya guardado en los secretos de GitHub). Sin claves por chat.
- `DESPLIEGUE.md` §3 documenta el procedimiento.

## Actualización v1.5.3 (2026-11-21) — las fichas juegan con los 6 temas

- Solo el tema Cielo decoraba las fichas del tablero; los 5 temas de pago
  (Playa, Dolce, Sakura, Caramelo, Mares) mostraban fichas blancas genéricas.
- `src/index.css`: bloques `.match-tile` por tema (fondo, borde de acento,
  símbolo de esquina rotatorio ×4, contraste AA en los tonos y en la ficha
  seleccionada). CSS puro: cero cambios de mecánica.
- Guardián `tests/unit/themed-tiles.test.ts` (24 tests): todo tema del catálogo
  debe tener regla base, variante nativa, 4 símbolos y 5 tonos.
- Evidencia: `qa-evidencias/tablero-6-temas.png` (6 capturas e2e).

## Actualización v1.5.4 (2026-11-22) — Objetivo con premio por nivel

Mecánica de retención inspirada en la competencia: meta visible por nivel con
bonus de perlas al completarla limpia (sin boosters).

- `src/game/objective.ts`: `cleanObjectivePrize(pairs, firstClean)` →
  primer completado limpio = **10 + parejas del nivel** (14–22 perlas, crece
  con la dificultad); repetición limpia = **3** plano (anti-farming).
  Misma noción de "limpio" que el ranking AC-03 y `cleanLevels` del store:
  boosters (incluidos los tácticos de tienda) rompen el objetivo; revivir no.
- `src/pages/MatchGame.tsx`: fila ámbar en la intro del nivel, tira en el HUD
  (se tacha en caliente al usar un booster) e insignia en la pantalla de
  victoria con las perlas cobradas (`addCoins` + evento `objective_claimed`).
- i18n: `match.objective.intro/hud/lost/won` en los 9 idiomas (paridad en verde).
- Tests: `tests/unit/objective.test.ts` (escalado por parejas, anti-farming,
  valores degenerados) y captura e2e `tests/e2e/objective-capture.spec.ts`.
- Evidencia: `qa-evidencias/objetivo-premio-intro-hud-victoria.png`
  (intro +15, HUD vivo y victoria limpia con +15 sobre el premio base).

Nota técnica del solver e2e: una ficha emparejada **pierde la clase `tile-3d`**
(queda `scale-0`), así que los índices del DOM se desplazan tras cada acierto —
el test re-lee el tablero en cada ronda y empareja por wordId usando el
vocabulario real (`aria-label` nativa/destino).

---

## Actualización v1.5.5 (2026-11-22) — Fichas oxidadas (SRS visible)

Las palabras con fallos pendientes de redimir en la Biblioteca de Repaso
(`state.errors[id]` 1–3) aparecen **oxidadas** en el tablero: el SRS por fin
se ve dentro de la partida, no solo en el Libro de Repaso.

- `src/game/rusted.ts` (nuevo): `rustLevel(wordId, errors)` → 0–3 (tope
  `RUST_MAX` = 3, el mismo cap que `registerError` en el store) y
  `rustClass()` para la clase de intensidad. Las "complicadas" manuales
  (tricky) NO oxidan: óxido = fallada y pendiente de redimir.
- `src/pages/MatchGame.tsx`: la ficha suma `match-tile-rusted rust-N` y una
  capa hija `.rust-overlay` (igual que el anillo de pista TC-FIX-001, para no
  pelear con el fondo de cada tema). La veladura se oculta al seleccionar la
  ficha y desaparece al redimir la palabra. `data-testid="tile-rust-N"`.
- `src/index.css`: bloque de óxido al final del archivo (gana el empate de
  especificidad a los 6 temas): borde marrón + sombra interior en la ficha y
  veladura de manchas cálidas translúcidas en 3 intensidades (legible sobre
  temas claros y sobre Mares oscuro).
- **Solo identidad visual**: cero cambios en puntuación, dificultad
  adaptativa, limpio del objetivo ni ranking.
- Tests: `tests/unit/rusted.test.ts` (predicado 0–3, cap, degenerados,
  guardián CSS: regla tras los temas + 3 niveles). Captura e2e
  `tests/e2e/rusted-tiles-capture.spec.ts` en el nivel 10 (Desafío: tablero
  construido desde el repaso) con óxido 1/2/3 a la vez.
- Evidencia: `qa-evidencias/fichas-oxidadas-desafio.png`.

Pendiente siguiente corte: **eventos semanales** (bloqueado por contenido:
el vocabulario no tiene campo `topic`/`tags`; requiere decisión tuya sobre
taxonomía de temas — ver auditoría de mecánicas de v1.5.3).

---

## Actualización v1.5.6 (2026-11-22) — Eventos semanales (taxonomía de temas)

El "pendiente siguiente corte" de v1.5.5, desbloqueado con la taxonomía
aprobada: las 152 palabras del vocabulario tienen ahora un `topic` y cada
semana ISO rota un reto temático con premio en perlas.

- `src/data/vocab-topics.ts` (nuevo): 9 temas (`basico`, `comida`, `familia`,
  `escuela`, `tiempo`, `naturaleza`, `viajes`, `vida`, `mente`) y el mapa
  completo `WORD_TOPICS` de las 152 palabras + `topicOf()`. Test guardián
  `tests/unit/vocab-topics.test.ts`: ninguna palabra huérfana, cobertura
  total y ningún tema vacío — si se añade vocabulario sin tema, el test
  falla.
- `src/game/events.ts` (nuevo): semana ISO con inicio en lunes
  (`isoWeekId`), rotación determinista por índice de semana
  (`WEEKLY_ROTATION`: comida → naturaleza → viajes → familia → escuela →
  tiempo → vida → básico → mente), meta `WEEKLY_GOAL` = 15 parejas del tema
  y premio `WEEKLY_PRIZE` = 25 perlas **una vez por semana** (por par de
  idiomas). `normalizeWeeklyEvent` reinicia el contador al cambiar de
  semana; `applyWeeklyMatch` solo cuenta palabras del tema vigente.
- **Puramente aditivo**: no cambia qué palabras aparecen en el tablero
  (dificultad adaptativa y niveles intactos), ni la puntuación, ni las
  ligas, ni `nivel_habilidad`. Es solo una recompensa extra por jugar.
- Store/sync: nuevo campo `progress.weeklyEvent` con fusión
  multi-dispositivo en `progressMerge.ts` (misma semana: máximo de
  progreso + premio reclamado en cualquiera; semanas distintas: gana la más
  reciente). Evento de analítica `weekly_event_claimed`.
- UI (`MatchGame.tsx`): fila del reto en la intro del nivel, chip con
  progreso en el HUD (check al completar) e insignia `+25` en la victoria.
  i18n: 12 claves nuevas × 9 idiomas (600 × 9, paridad verificada).
- Tests: `tests/unit/weekly-events.test.ts` (11: semana ISO y sus bordes,
  determinismo de la rotación, solo cuentan las del tema, premio único y
  tope, premio disponible de nuevo la semana siguiente, fusión
  idempotente/conmutativa). Capturas e2e
  `tests/e2e/weekly-event-capture.spec.ts` (intro + HUD a mitad de camino y
  HUD completado con check).
- Evidencia: `qa-evidencias/reto-semanal-intro-hud.png`,
  `reto-semanal-hud-tablero.png`, `reto-semanal-completado.png`.

### Mantenimiento de tests e2e (misma sesión)

Tres tests e2e fallaban por estar **obsoletos respecto a diseño ya
documentado**, no por regresiones de la app (verificado por bisección con
los ZIPs v1.5.0–v1.5.5: la app se comporta igual en todos):

- `language-isolation.spec.ts` y `zh-native.spec.ts` esperaban que un par
  nuevo mostrara 120 perlas; desde v1.5.1 las perlas son un **monedero
  global de cuenta** (decisión documentada en la sección v1.5.1), así que
  muestran el saldo compartido. El aislamiento por par (nivel, estrellas,
  palabras) sigue verificándose igual.
- `tc-fix-002-theme.spec.ts` navegaba por índices fijos del menú inferior;
  la pestaña **Ranking** (AC-03) desplazó Álbum/Biblioteca. Ahora navega
  por nombre accesible (`Inicio`, `Álbum`, …), robusto ante futuras
  pestañas.

Flaky conocido pendiente: `themes.spec.ts` (compra de tema) falla de forma
intermitente en la suite completa porque un modal efímero intercepta el
clic en "Tienda"; pasa siempre al ejecutarlo solo. Candidato a espera
explícita de cierre de modales en una próxima ronda.
