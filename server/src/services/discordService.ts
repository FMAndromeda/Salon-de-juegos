import type { CreateRoomWebhookPayload, DiscordTable, DiscordTableInput, DiscordTableSnapshot } from '@salon/shared';
import { db } from '../config/firebase.js';
import { env } from '../config/env.js';
import { AppError } from '../middleware/errorHandler.js';

const DISCORD_TABLES_COL = 'discordTables';

function slugifyTableId(name: string): string {
  const base = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
  return base.length >= 2 ? base : `mesa-${Date.now().toString(36)}`;
}

export async function listDiscordTables(options?: { onlyActive?: boolean }): Promise<DiscordTable[]> {
  const snap = await db.collection(DISCORD_TABLES_COL).get();
  const tables = snap.docs.map((doc) => doc.data() as DiscordTable);
  const filtered = options?.onlyActive ? tables.filter((t) => t.active) : tables;
  filtered.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'));
  return filtered;
}

export async function getDiscordTableSnapshot(
  tableId: string | null | undefined
): Promise<DiscordTableSnapshot | null> {
  if (!tableId) return null;
  const snap = await db.collection(DISCORD_TABLES_COL).doc(tableId).get();
  if (!snap.exists) {
    throw new AppError(404, 'DISCORD_TABLE_NOT_FOUND', 'La mesa de voz seleccionada no existe.');
  }
  const table = snap.data() as DiscordTable;
  if (!table.active) {
    throw new AppError(400, 'DISCORD_TABLE_INACTIVE', 'Esa mesa de voz está desactivada.');
  }
  return {
    id: table.id,
    name: table.name,
    inviteUrl: table.inviteUrl,
  };
}

const ROOMS_COL = 'rooms';

async function syncRoomsForDiscordTable(
  tableId: string,
  nextSnapshot: DiscordTableSnapshot | null
): Promise<void> {
  const snap = await db.collection(ROOMS_COL).where('discordTableId', '==', tableId).get();
  if (snap.empty) return;

  const nowMs = Date.now();
  const docsToUpdate = snap.docs.filter((doc) => doc.data()?.status !== 'archived');
  if (docsToUpdate.length === 0) return;

  for (let i = 0; i < docsToUpdate.length; i += 400) {
    const batch = db.batch();
    for (const roomDoc of docsToUpdate.slice(i, i + 400)) {
      if (nextSnapshot === null) {
        batch.update(roomDoc.ref, {
          discordTableId: null,
          discordTableSnapshot: null,
          updatedAtMs: nowMs,
        });
      } else {
        batch.update(roomDoc.ref, {
          discordTableSnapshot: nextSnapshot,
          updatedAtMs: nowMs,
        });
      }
    }
    await batch.commit();
  }
}

export async function upsertDiscordTable(input: DiscordTableInput): Promise<DiscordTable> {
  const id = input.id || slugifyTableId(input.name);
  const table: DiscordTable = {
    id,
    name: input.name,
    inviteUrl: input.inviteUrl,
    order: input.order,
    active: input.active,
    updatedAtMs: Date.now(),
  };
  await db.collection(DISCORD_TABLES_COL).doc(id).set(table);
  await syncRoomsForDiscordTable(
    id,
    table.active ? { id: table.id, name: table.name, inviteUrl: table.inviteUrl } : null
  );
  return table;
}

export async function deleteDiscordTable(id: string): Promise<void> {
  await db.collection(DISCORD_TABLES_COL).doc(id).delete();
  await syncRoomsForDiscordTable(id, null);
}

/**
 * Envía un aviso opcional al Webhook de Discord configurado en el entorno del backend.
 * Siempre fail-safe: si falla o hay timeout, registra un aviso y nunca rompe la creación de sala.
 */
export async function notifyRoomCreatedInDiscord(
  payload: CreateRoomWebhookPayload
): Promise<boolean> {
  if (!env.discordWebhookUrl) return false;
  if (!/^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\//.test(env.discordWebhookUrl)) {
    console.warn('DISCORD_WEBHOOK_URL ignorada: formato inválido.');
    return false;
  }

  const lines = [
    `**${payload.hostName}** ha abierto una sala de **${payload.gameName}**.`,
    `Código de sala: \`${payload.roomCode}\``,
    payload.discordTableName ? `Mesa de voz: **${payload.discordTableName}**` : null,
    `[Unirse a la partida](${payload.roomUrl})`,
  ].filter(Boolean);

  try {
    const res = await fetch(env.discordWebhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(4000),
      body: JSON.stringify({
        embeds: [
          {
            title: `Nueva sala · ${payload.gameName}`,
            description: lines.join('\n'),
            color: 0xf59e0b,
          },
        ],
      }),
    });
    if (!res.ok) {
      console.warn(`Aviso a Discord devolvió HTTP ${res.status}`);
      return false;
    }
    return true;
  } catch (err) {
    console.warn('No se pudo enviar el aviso opcional a Discord:', err);
    return false;
  }
}
