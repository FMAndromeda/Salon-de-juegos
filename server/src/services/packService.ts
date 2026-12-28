import crypto from 'node:crypto';
import type {
  ContentPack,
  ContentPackDoc,
  ContentPackInput,
  ContentPackItem,
  ContentPackSummary,
  PackGameType,
  PasapalabraEntry,
  TrivialQuestion,
  WordListItem,
} from '@salon/shared';
import { db } from '../config/firebase.js';
import type { AuthContext } from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';

const PACKS_COL = 'contentPacks';

function toSummary(doc: ContentPackDoc): ContentPackSummary {
  return {
    id: doc.id,
    gameType: doc.gameType,
    title: doc.title,
    description: doc.description,
    authorUid: doc.authorUid,
    authorName: doc.authorName,
    itemCount: doc.itemCount,
    createdAtMs: doc.createdAtMs,
    updatedAtMs: doc.updatedAtMs,
  };
}

function toEngineContentPack(doc: ContentPackDoc): ContentPack {
  let items: ContentPackItem[] = [];

  if (doc.gameType === 'trivial') {
    items = (doc.items as TrivialQuestion[]).map((q, idx) => ({
      id: q.id || `q-${idx + 1}`,
      prompt: q.prompt,
      category: q.category,
      metadata: {
        options: q.options,
        correctIndex: q.correctIndex,
        explanation: q.explanation,
      },
    }));
  } else if (doc.gameType === 'pasapalabra') {
    items = (doc.items as PasapalabraEntry[]).map((e, idx) => ({
      id: `l-${idx + 1}-${e.letter}`,
      prompt: e.clue,
      answer: e.answer,
      aliases: e.aliases,
      category: e.letter,
      metadata: {
        letter: e.letter,
        mode: e.mode,
      },
    }));
  } else {
    items = (doc.items as WordListItem[]).map((w, idx) => ({
      id: `w-${idx + 1}`,
      prompt: w.word,
      answer: w.word,
      aliases: w.aliases,
      category: w.category,
    }));
  }

  return {
    id: doc.id,
    gameType: doc.gameType,
    title: doc.title,
    description: doc.description,
    authorUid: doc.authorUid,
    authorName: doc.authorName,
    visibility: 'public',
    items,
    itemCount: items.length,
    updatedAtMs: doc.updatedAtMs,
  };
}

export async function listPackSummaries(gameType?: PackGameType): Promise<ContentPackSummary[]> {
  const ref = gameType
    ? db.collection(PACKS_COL).where('gameType', '==', gameType)
    : db.collection(PACKS_COL);
  const snap = await ref.get();
  return snap.docs
    .map((d) => toSummary(d.data() as ContentPackDoc))
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
}

export async function getPackDoc(packId: string): Promise<ContentPackDoc | null> {
  const snap = await db.collection(PACKS_COL).doc(packId).get();
  if (!snap.exists) return null;
  return snap.data() as ContentPackDoc;
}

export async function getPackForEngine(packId: string): Promise<ContentPack | null> {
  const doc = await getPackDoc(packId);
  if (!doc) return null;
  return toEngineContentPack(doc);
}

export async function createPack(auth: AuthContext, input: ContentPackInput): Promise<ContentPackDoc> {
  const nowMs = Date.now();
  const id = `pack-${crypto.randomBytes(6).toString('hex')}`;
  const doc: ContentPackDoc = {
    id,
    gameType: input.gameType,
    title: input.title,
    description: input.description ?? '',
    authorUid: auth.uid,
    authorName: auth.name,
    itemCount: input.items.length,
    items: input.items,
    createdAtMs: nowMs,
    updatedAtMs: nowMs,
  };
  await db.collection(PACKS_COL).doc(id).set(doc);
  return doc;
}

export async function updatePack(
  auth: AuthContext,
  packId: string,
  input: ContentPackInput
): Promise<ContentPackDoc> {
  const ref = db.collection(PACKS_COL).doc(packId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AppError(404, 'PACK_NOT_FOUND', 'No se encontró ese banco de preguntas.');
  }
  const existing = snap.data() as ContentPackDoc;
  if (existing.authorUid !== auth.uid && !auth.isAdmin) {
    throw new AppError(403, 'FORBIDDEN', 'Solo el autor o un administrador pueden editar este banco.');
  }
  if (existing.gameType !== input.gameType) {
    throw new AppError(400, 'GAME_TYPE_MISMATCH', 'No se puede cambiar el juego de un banco ya creado.');
  }

  const updated: ContentPackDoc = {
    ...existing,
    title: input.title,
    description: input.description ?? '',
    itemCount: input.items.length,
    items: input.items,
    updatedAtMs: Date.now(),
  };
  await ref.set(updated);
  return updated;
}

export async function deletePack(auth: AuthContext, packId: string): Promise<void> {
  const ref = db.collection(PACKS_COL).doc(packId);
  const snap = await ref.get();
  if (!snap.exists) {
    throw new AppError(404, 'PACK_NOT_FOUND', 'No se encontró ese banco de preguntas.');
  }
  const existing = snap.data() as ContentPackDoc;
  if (existing.authorUid !== auth.uid && !auth.isAdmin) {
    throw new AppError(403, 'FORBIDDEN', 'Solo el autor o un administrador pueden eliminar este banco.');
  }
  await ref.delete();
}
