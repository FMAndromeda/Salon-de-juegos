# Salón de Juegos

Salón privado multijugador online diseñado *mobile-first* (PWA con altura dinámica `100dvh`, tema oscuro por defecto y modo claro opcional) para grupos de amigos sobre **Google Cloud Run + Cloud Firestore + Firebase Auth**.

## Fase 1 (implementada)

- **Lobby común multi-sala:** *Mis partidas activas*, *Salas abiertas* (para cuentas Google verificadas con acceso al salón) y entrada rápida por código de 6 caracteres.
- **Acceso:** Google Sign-In para miembros y acceso rápido con apodo y código de sala para invitados (Firebase Anonymous Auth).
- **Mesas de voz de Discord:** enlaces HTTPS permanentes (`https://discord.gg/...`) con estado libre/ocupada en vivo, gestión para administradores y soporte para Webhook opcional al crear sala.
- **Juegos disponibles (carga perezosa *lazy*):**
  - **El Impostor (3–12 jugadores):** modo voz o pistas escritas, 1–2 impostores (2 desde 6+), votación secreta simultánea, rondas eliminatorias o voto único y última oportunidad con tolerancia a tildes y erratas.
  - **Quién soy (2–10 jugadores):** mazos automáticos por categoría (incluyendo cifras y años) o modo *Post-it entre amigos*, confirmación por voz del anfitrión/grupo, intento escrito opcional, bloc de notas local (`sessionStorage`) y podio completo o muerte súbita.

## Estructura del monorepo

```text
Salon-de-juegos/
├── shared/          # @salon/shared — Contratos de juegos, DTOs Zod, normalizador español y códigos de sala
├── server/          # @salon/server — API Express autoritativa + Firebase Admin SDK + motores puros
├── client/          # @salon/client — PWA React 19 + Vite + Tailwind CSS v4 (chunks lazy por juego)
├── docs/            # Diseño de colecciones reservadas para Fases 2, 3 y 4
├── firestore.rules  # Reglas de seguridad (cliente solo lectura; escrituras vía backend)
└── firebase-blueprint.json
```

### Aislamiento en 3 capas en Firestore

Todas las mutaciones pasan por transacciones del backend (`server/src/services/roomService.ts`) y proyectan cada sala en:

1. `rooms/{roomId}` — estado público seguro.
2. `rooms/{roomId}/secrets/{userId}` — vista privada proyectada por jugador miembro (ej. palabra o ausencia de ella en *El Impostor*, y tarjetas de todos los demás menos la propia en *Quién soy*).
3. `rooms/{roomId}/serverState/main` — verdad completa del servidor (inaccesible desde clientes).

Los clientes son 100 % solo lectura mediante `onSnapshot` (`allow create, update, delete: if false;`).

## Añadir juegos de Fases 2, 3 y 4

Consulta [docs/FUTURE_PHASES_SCHEMA.md](docs/FUTURE_PHASES_SCHEMA.md) para ver el esquema reservado (`contentPacks`, `matches`, `userStats`, `seasons`, `groupRecords`) y los 5 pasos para incorporar un nuevo juego sin refactorizar el núcleo de salas:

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
