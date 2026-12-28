# Esquema de Fases Futuras (Fases 2, 3 y 4)

En la **Fase 1** únicamente se crean y protegen en `firestore.rules` las 5 colecciones activas (`users`, `discordTables`, `rooms`, `rooms/{roomId}/secrets`, `rooms/{roomId}/serverState`). Este documento reserva el diseño exacto para ampliar a las Fases 2, 3 y 4 sin refactorizar el contrato de juegos ni las salas.

## Colecciones reservadas (Fases 2–4)

Todas serán de **escritura exclusiva vía backend (Admin SDK)** (`allow write: if false;`):

| Colección | Fase | Propósito | Campos principales |
| --- | --- | --- | --- |
| `contentPacks/{packId}` | Fase 2–3 | Mazos JSON personalizados (Impostor, Quién soy, Trivial, Pasapalabra, Cooperativos) | `gameType`, `title`, `description`, `authorUid`, `authorName`, `visibility`, `items[]`, `itemCount`, `updatedAt` |
| `matches/{matchId}` | Fase 2+ | Historial inmutable de partidas terminadas (`MatchResult`) | `roomId`, `gameType`, `scoringCategory`, `seasonId`, `finishedAt`, `durationMs`, `participantUids[]`, `result` |
| `userStats/{userId}/games/{gameType}` | Fase 2+ | Estadísticas crudas por usuario Google y juego | `played`, `wins`, `podiums`, `losses`, `draws`, `elo`, `bestScore`, `bestTimeMs`, `avgAccuracy`, `updatedAt` |
| `seasons/{seasonId}` (+ `gameRankings/{gameType}`, `standings/{userId}`) | Fase 2+ | Temporadas mensuales (`YYYY-MM`) + Copa del Salón (5/3/1 pts por puesto) | `status`, `startsAt`, `endsAt`, `rankings[]`, `medalPoints`, `goldCount`, `silverCount`, `bronzeCount` |
| `groupRecords/{gameType}` | Fase 3+ | Muro de Récords Grupales (Geografía, Historia, Cine) | `bestTimeMs`, `bestCompletionPct`, `longestStreak`, `perfectClears`, `badges[]`, `topRuns[]`, `updatedAt` |

## Bloques aditivos para `firestore.rules` (cuando se active cada fase)

```cel
match /contentPacks/{packId} {
  allow get, list: if isGoogleUser() && hasSalonUnlocked();
  allow write: if false;
}

match /matches/{matchId} {
  allow get, list: if isGoogleUser() && hasSalonUnlocked();
  allow write: if false;
}

match /userStats/{userId}/games/{gameType} {
  allow get, list: if isGoogleUser() && hasSalonUnlocked();
  allow write: if false;
}

match /seasons/{seasonId} {
  allow get, list: if isGoogleUser() && hasSalonUnlocked();
  allow write: if false;

  match /gameRankings/{gameType} {
    allow get, list: if isGoogleUser() && hasSalonUnlocked();
    allow write: if false;
  }

  match /standings/{userId} {
    allow get, list: if isGoogleUser() && hasSalonUnlocked();
    allow write: if false;
  }
}

match /groupRecords/{gameType} {
  allow get, list: if isGoogleUser() && hasSalonUnlocked();
  allow write: if false;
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
