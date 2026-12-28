import type { GameType } from './game.js';

export interface ContentPackItem {
  id: string;
  prompt: string;
  answer?: string;
  aliases?: string[];
  category?: string;
  difficulty?: 1 | 2 | 3;
  metadata?: Record<string, unknown>;
}

/** Esquema común de mazos JSON reutilizable en Fases 1, 2 y 3 */
export interface ContentPack {
  id: string;
  gameType: GameType;
  title: string;
  description: string;
  authorUid: string;
  authorName: string;
  visibility: 'public' | 'private';
  items: ContentPackItem[];
  itemCount: number;
  updatedAtMs: number;
}
