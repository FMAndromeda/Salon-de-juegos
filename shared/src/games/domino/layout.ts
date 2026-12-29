import type { PlacedDominoTile } from './types.js';

export const DOMINO_TILE_L = 68;
export const DOMINO_TILE_W = 34;
export const DOMINO_GAP = 3;
export const DOMINO_ROW_LIMIT = 360;

export interface DominoPlacedRect {
  tile: PlacedDominoTile;
  cx: number;
  cy: number;
  w: number;
  h: number;
  vertical: boolean;
  /** Extremo izquierdo (horizontal) o superior (vertical) */
  firstPip: number;
  /** Extremo derecho (horizontal) o inferior (vertical) */
  secondPip: number;
  isTurn: boolean;
}

export interface DominoEndSlot {
  side: 'left' | 'right';
  cx: number;
  cy: number;
  w: number;
  h: number;
  vertical: boolean;
}

export interface DominoSnakeLayout {
  tiles: DominoPlacedRect[];
  leftSlot: DominoEndSlot;
  rightSlot: DominoEndSlot;
  viewBox: string;
  width: number;
  height: number;
}

export function computeDominoSnakeLayout(board: PlacedDominoTile[]): DominoSnakeLayout {
  const L = DOMINO_TILE_L;
  const W = DOMINO_TILE_W;
  const GAP = DOMINO_GAP;

  if (board.length === 0) {
    const width = 440;
    const height = 150;
    return {
      tiles: [],
      leftSlot: { side: 'left', cx: -L / 2 - 4, cy: 0, w: L, h: W, vertical: false },
      rightSlot: { side: 'right', cx: L / 2 + 4, cy: 0, w: L, h: W, vertical: false },
      viewBox: `${-width / 2} ${-height / 2} ${width} ${height}`,
      width,
      height,
    };
  }

  const placed: DominoPlacedRect[] = [];
  let dir: 1 | -1 = 1;
  let rowY = 0;
  let cursorX = 0;
  let rowMaxBottom = W / 2;

  for (let i = 0; i < board.length; i++) {
    const t = board[i]!;
    const prev = placed[placed.length - 1];
    const span = t.isDouble ? W : L;
    const wantsTurn =
      i > 0 &&
      prev !== undefined &&
      !prev.isTurn &&
      (dir === 1 ? cursorX + span > DOMINO_ROW_LIMIT : cursorX - span < 0);

    if (wantsTurn && prev) {
      const cx = prev.vertical ? prev.cx : prev.cx + dir * (L / 4);
      const top = prev.cy + prev.h / 2 + GAP;
      const cy = top + L / 2;
      const rect: DominoPlacedRect = {
        tile: t,
        cx,
        cy,
        w: W,
        h: L,
        vertical: true,
        firstPip: t.left,
        secondPip: t.right,
        isTurn: true,
      };
      placed.push(rect);

      dir = dir === 1 ? -1 : 1;
      rowY = Math.max(top + (3 * L) / 4, rowMaxBottom + GAP + L / 2);
      rowMaxBottom = Math.max(cy + L / 2, rowY + W / 2);
      cursorX = cx + dir * (W / 2 + GAP);
      continue;
    }

    if (t.isDouble) {
      const cx = cursorX + dir * (W / 2);
      const rect: DominoPlacedRect = {
        tile: t,
        cx,
        cy: rowY,
        w: W,
        h: L,
        vertical: true,
        firstPip: t.left,
        secondPip: t.right,
        isTurn: false,
      };
      placed.push(rect);
      rowMaxBottom = Math.max(rowMaxBottom, rowY + L / 2);
      cursorX += dir * (W + GAP);
    } else {
      const cx = cursorX + dir * (L / 2);
      const rect: DominoPlacedRect = {
        tile: t,
        cx,
        cy: rowY,
        w: L,
        h: W,
        vertical: false,
        firstPip: dir === 1 ? t.left : t.right,
        secondPip: dir === 1 ? t.right : t.left,
        isTurn: false,
      };
      placed.push(rect);
      rowMaxBottom = Math.max(rowMaxBottom, rowY + W / 2);
      cursorX += dir * (L + GAP);
    }
  }

  const first = placed[0]!;
  const leftSlot: DominoEndSlot = {
    side: 'left',
    cx: first.cx - first.w / 2 - GAP - L / 2,
    cy: first.cy,
    w: L,
    h: W,
    vertical: false,
  };

  const last = placed[placed.length - 1]!;
  const rightWantsTurn =
    !last.isTurn && (dir === 1 ? cursorX + L > DOMINO_ROW_LIMIT : cursorX - L < 0);
  const rightSlot: DominoEndSlot = rightWantsTurn
    ? {
        side: 'right',
        cx: last.vertical ? last.cx : last.cx + dir * (L / 4),
        cy: last.cy + last.h / 2 + GAP + L / 2,
        w: W,
        h: L,
        vertical: true,
      }
    : {
        side: 'right',
        cx: cursorX + dir * (L / 2),
        cy: rowY,
        w: L,
        h: W,
        vertical: false,
      };

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const includeBox = (cx: number, cy: number, w: number, h: number) => {
    minX = Math.min(minX, cx - w / 2);
    maxX = Math.max(maxX, cx + w / 2);
    minY = Math.min(minY, cy - h / 2);
    maxY = Math.max(maxY, cy + h / 2);
  };

  for (const r of placed) includeBox(r.cx, r.cy, r.w, r.h);
  includeBox(leftSlot.cx, leftSlot.cy, leftSlot.w, leftSlot.h);
  includeBox(rightSlot.cx, rightSlot.cy, rightSlot.w, rightSlot.h);

  const pad = 28;
  minX -= pad;
  maxX += pad;
  minY -= pad;
  maxY += pad;

  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const width = Math.max(440, rawW);
  const height = Math.max(150, rawH);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  return {
    tiles: placed,
    leftSlot,
    rightSlot,
    viewBox: `${(centerX - width / 2).toFixed(1)} ${(centerY - height / 2).toFixed(1)} ${width.toFixed(1)} ${height.toFixed(1)}`,
    width,
    height,
  };
}
