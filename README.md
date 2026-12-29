# Salón de Juegos

Salón privado multijugador online diseñado *mobile-first* (PWA con altura dinámica `100dvh`, tema oscuro por defecto y modo claro opcional) para grupos de amigos sobre **Google Cloud Run + Cloud Firestore + Firebase Auth**.

## Fase 1 (implementada)

- **Lobby común multi-sala:** *Mis partidas activas*, *Salas abiertas* (para cuentas Google verificadas con acceso al salón) y entrada rápida por código de 6 caracteres.
- **Acceso:** Google Sign-In para miembros y acceso rápido con apodo y código de sala para invitados (Firebase Anonymous Auth).
- **Mesas de voz de Discord:** enlaces HTTPS permanentes (`https://discord.gg/...`) con estado libre/ocupada en vivo, gestión para administradores y soporte para Webhook opcional al crear sala.
- **Juegos disponibles (carga perezosa *lazy*):**
  - **El Impostor (3–12 jugadores):** modo voz o pistas escritas, 1–2 impostores (2 desde 6+), votación secreta simultánea, rondas eliminatorias o voto único y última oportunidad con tolerancia a tildes y erratas.
  - **Quién soy (2–10 jugadores):** mazos automáticos por categoría (incluyendo cifras y años) o modo *Post-it entre amigos*, confirmación por voz del anfitrión/grupo, intento escrito opcional, bloc de notas local (`sessionStorage`) y podio completo o muerte súbita.

## Fase 2 (implementada)

- **Motor 2 (carrera con semilla compartida):**
  - **Wordle en carrera (`wordle-race`):** diccionario español de 5 letras (sin tildes, conservando `Ñ`), teclado táctil + físico, mini-cuadrículas rivales solo con colores (sin letras) y reto diario opcional (`Europe/Madrid`).
  - **Sudoku en carrera (`sudoku-race`):** generador determinista Mulberry32 con poda MRV y verificación de solución única (`easy` / `medium` / `hard`), notas de lápiz locales, detección de conflictos, checkpoints automáticos cada 5 casillas y barras de progreso en vivo.
- **Motor 3 (bancos JSON, equipos y modo presentador/automático):**
  - **Trivial (`trivial`):** modo **Tablero con quesitos** (rueda de 73 casillas, 2–4 equipos de 1–3 jugadores con control rotatorio, casillas *Vuelve a tirar*, 6 quesitos y pregunta final en el centro) + modo **Quiz rápido**, 180 preguntas integradas en 6 categorías y soporte para bancos personalizados.
  - **Pasapalabra (`pasapalabra`):** formato TV con **2 equipos (Azul y Naranja, 1–3 personas)**, selección de **0 a 4 pruebas previas** (*Una de Cuatro*, *La Pista*, *¿Dónde Están?* y *Palabras Cruzadas*) con control rotatorio para sumar segundos, **2 roscos independientes** para los capitanes (6 roscos integrados + bancos propios) y pausa configurable con botón *Pausar/Reanudar* entre turnos (modos **Automático** y **Presentador**).
- **Editor e importador de bancos JSON (`/packs`):** CRUD completo sobre `contentPacks` con editor visual, importación pegando JSON o subiendo `.json`, exportación y botón de ejemplo para los 4 juegos compatibles (**Trivial**, **Pasapalabra**, **El Impostor** y **Quién soy**).
- **Ranking híbrido «Copa del Salón» (`/rankings`):** temporadas mensuales (`YYYY-MM`, zona `Europe/Madrid`) + histórico `all-time`, medallero 5/3/1 por podio de juego y tablas por juego con métricas justas por género (etiqueta *Provisional* si `< 3` partidas en *party games*).
- **Puesta a punto y endurecimiento de API:** control de acceso de salón y filtrado de mesas activas en `GET /api/discord/tables`, limitación de peticiones en lecturas de `/api/packs` y `/api/rankings`, validación estricta de `packId`, ocultación de `inviteUrl` en vistas previas sin sesión y eliminación de `rawByUser` en las respuestas de ranking.

## Estructura del monorepo

```text
Salon-de-juegos/
├── shared/          # @salon/shared — Contratos de juegos, DTOs Zod, normalizador español y códigos de sala
├── server/          # @salon/server — API Express autoritativa + Firebase Admin SDK + motores puros
├── client/          # @salon/client — PWA React 19 + Vite + Tailwind CSS v4 (chunks lazy por juego)
├── docs/            # Diseño de colecciones reservadas para Fases 3 y 4
├── firestore.rules  # Reglas de seguridad (cliente solo lectura en Fase 1; Fase 2 mediada por backend)
└── firebase-blueprint.json
```

### Aislamiento en 3 capas en Firestore

Todas las mutaciones pasan por transacciones del backend (`server/src/services/roomService.ts`) y proyectan cada sala en:

1. `rooms/{roomId}` — estado público seguro.
2. `rooms/{roomId}/secrets/{userId}` — vista privada proyectada por jugador miembro (ej. palabra o ausencia de ella en *El Impostor*, tarjetas de los demás en *Quién soy*, feedback privado en *Pasapalabra* automático y tablero guardado en *Sudoku*).
3. `rooms/{roomId}/serverState/main` — verdad completa del servidor (inaccesible desde clientes).

Los clientes son 100 % solo lectura mediante `onSnapshot` (`allow create, update, delete: if false;`). Las colecciones de Fase 2 (`contentPacks`, `matches`, `userStats`, `seasons`) son solo-servidor y se exponen únicamente mediante `/api/packs` y `/api/rankings`.

## Añadir juegos de Fases 3 y 4

Consulta [docs/FUTURE_PHASES_SCHEMA.md](docs/FUTURE_PHASES_SCHEMA.md) para ver el esquema reservado (`groupRecords`, modo asíncrono) y los 3 pasos para incorporar un nuevo juego sin refactorizar el núcleo de salas:

1. Crear `shared/src/games/<id>/types.ts` y `manifest.ts`, y registrarlo en `shared/src/games/catalog.ts`.
2. Crear `server/src/games/<id>/engine.ts` implementando `GameEngine` y registrarlo en `server/src/games/registry.ts`.
3. Crear `client/src/games/<id>/index.tsx` (*lazy-loaded*) y registrarlo en `client/src/games/registry.ts`.

## Comandos locales

```bash
npm install
npm run typecheck    # Valida shared, server y client
npm test             # Ejecuta los tests unitarios (Vitest)
npm run lint:rules   # Valida firestore.rules con ESLint
npm run build        # Compila shared/dist, client/dist y server/dist
npm start            # Arranca el servidor Node.js con los bundles compilados
```

## Variables de entorno y secretos opcionales

Consulta `.env.example`. En producción sobre Cloud Run (`europe-west1`, `--max=1`, escalado a cero y despliegue directo `--no-build`):

- `ADMIN_EMAILS`: correos con acceso a la gestión de Mesas de voz de Discord.
- `DISCORD_WEBHOOK_URL` *(opcional)*: aviso automático al crear una sala. Guardar en **Cloud Secret Manager** y montar con `--update-secrets`.
- `SALON_ACCESS_CODE` *(opcional)*: clave de acceso para cerrar el lobby solo a tu grupo. Guardar en **Cloud Secret Manager** y montar con `--update-secrets`.

Las salas caducadas se eliminan mediante limpieza oportunista gratuita al crear nuevas salas, evitando costes de borrado gestionado TTL.
