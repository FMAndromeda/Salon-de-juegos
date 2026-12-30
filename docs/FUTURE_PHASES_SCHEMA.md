# Esquema de Fases (Fases 1–4 activas, 16 juegos)

En las **Fases 1, 2, 3 y 4** están activos los 16 juegos de los 5 motores (*El Impostor*, *Quién soy*, *Wordle*, *Sudoku*, *Connections en carrera*, *Trivial*, *Pasapalabra*, *Ajedrez*, *La Oca*, *Parchís*, *Dominó*, *Hundir la flota*, *Conquista hexagonal*, *Atlas Cooperativo*, *Cronología Cooperativa* y *Cine Cooperativo*) junto con las colecciones `users`, `discordTables`, `rooms`, `rooms/{roomId}/secrets`, `rooms/{roomId}/serverState`, `contentPacks`, `matches`, `userStats`, `seasons` (con `gameRankings` y `standings`) y `groupRecords`.

## Colecciones (Fases 2–4)

Todas son de **acceso exclusivo vía backend (Admin SDK)** (`allow read, write: if false;`):

| Colección | Fase | Propósito | Campos principales |
| --- | --- | --- | --- |
| `contentPacks/{packId}` | Activa (Fase 2) | Mazos JSON personalizados (Impostor, Quién soy, Trivial, Pasapalabra) | `gameType`, `title`, `description`, `authorUid`, `authorName`, `itemCount`, `items[]`, `createdAtMs`, `updatedAtMs` |
| `matches/{matchId}` | Activa (Fase 2+) | Historial inmutable de partidas competitivas y cooperativas (`MatchResult`) | `roomCode`, `gameType`, `scoringCategory`, `seasonId`, `finishedAtMs`, `durationMs`, `participantUids[]`, `result` |
| `userStats/{userId}/games/{gameType}` | Activa (Fase 2+) | Estadísticas crudas por usuario Google y juego (incl. `elo` y `draws`) | `played`, `wins`, `podiums`, `losses`, `draws`, `elo`, `bestScore`, `bestTimeMs`, `bestAttempts`, `avgAccuracy`, `updatedAtMs` |
| `seasons/{seasonId}` (+ `gameRankings/{gameType}`, `standings/{userId}`) | Activa (Fase 2+) | Temporadas mensuales (`YYYY-MM`) + histórico `all-time` (Copa del Salón 5/3/1) | `label`, `isAllTime`, `totalMatches`, `rankings[]`, `medalPoints`, `goldCount`, `silverCount`, `bronzeCount` |
| `groupRecords/{gameType}` | Activa (Fase 3) | Muro de Récords Grupales (Geografía, Historia, Cine) | `totalRuns`, `bestTimeMs`, `bestCompletionPct`, `bestScore`, `currentStreak`, `longestStreak`, `perfectClears`, `badges[]`, `topRuns[]`, `updatedAtMs` |

## Bloques de `firestore.rules` (acceso exclusivo backend)

```cel
match /contentPacks/{packId} {
  allow read, write: if false;
}

match /matches/{matchId} {
  allow read, write: if false;
}

match /userStats/{userId}/games/{gameType} {
  allow read, write: if false;
}

match /seasons/{seasonId} {
  allow read, write: if false;

  match /gameRankings/{gameType} {
    allow read, write: if false;
  }

  match /standings/{userId} {
    allow read, write: if false;
  }
}

match /groupRecords/{gameType} {
  allow read, write: if false;
}
```

## Cómo añadir un nuevo juego (Fases 2, 3 y 4)

1. Crear `shared/src/games/<id>/types.ts` y `manifest.ts` (y `localValidator.ts` en Motor 2).
2. Añadir el manifiesto en `shared/src/games/catalog.ts`.
3. Crear `server/src/games/<id>/engine.ts` implementando `GameEngine<TConfig, TServerState, TPublicState, TPlayerSecret, TMove>` y registrarlo en `server/src/games/registry.ts`.
4. Crear `client/src/games/<id>/index.tsx` con `ConfigForm` y `GameView` (lazy-loaded) y registrarlo en `client/src/games/registry.ts`.
5. No es necesario tocar `roomService.ts`, `auth.ts`, `useRoom.ts` ni las reglas de salas/secretos.

## Limpieza de salas caducadas (0 €)

En lugar de activar políticas de borrado gestionado TTL de Firestore (facturadas aparte), el backend ejecuta una limpieza oportunista gratuita al crear una sala (`cleanupExpiredRooms()` en `roomService.ts`), eliminando lotes pequeños de hasta 5 salas con `expiresAt <= now` junto con sus documentos en `secrets` y `serverState`.

## Estadísticas (Fase 2)

En `server/src/services/statsHook.ts`, la función `onMatchFinished(matchResult)` ya recibe el `MatchResult` normalizado (tanto `competitive` como `cooperative`) tras cada partida terminada. En Fase 1 es un *no-op*.

## Secretos opcionales en Cloud Run (BYOP)

Cuando quieras activar `DISCORD_WEBHOOK_URL` o `SALON_ACCESS_CODE` en producción, guárdalos en **Cloud Secret Manager** y móntalos en Cloud Run con `--update-secrets` en lugar de variables de entorno en texto plano.
