export const COOP_PLAYER_COLORS = [
  '#f59e0b', // ámbar
  '#3b82f6', // azul
  '#10b981', // esmeralda
  '#ef4444', // rojo
  '#a855f7', // violeta
  '#ec4899', // rosa
  '#06b6d4', // cian
  '#84cc16', // lima
] as const;

export function assignCoopColors(playerUids: string[]): Record<string, string> {
  const map: Record<string, string> = {};
  playerUids.forEach((uid, idx) => {
    map[uid] = COOP_PLAYER_COLORS[idx % COOP_PLAYER_COLORS.length]!;
  });
  return map;
}
