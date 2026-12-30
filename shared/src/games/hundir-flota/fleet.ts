import type { HundirShipPlacement, HundirShipType } from './types.js';

export interface FleetShipSpec {
  type: HundirShipType;
  name: string;
  length: number;
}

export const SONAR_COST = 2;
export const SONAR_CD = 2;
export const SALVO_COST = 4;
export const SALVO_CD = 3;
export const REPAIR_COST = 3;
export const REPAIR_CD = 4;
export const MAX_REPAIRS = 2;
export const MAX_ENERGY = 6;
export const START_ENERGY = 2;

export const SHIP_LABELS: Record<HundirShipType, string> = {
  carrier: 'Portaaviones',
  battleship: 'Acorazado',
  cruiser: 'Crucero',
  submarine: 'Submarino',
  destroyer: 'Destructor',
};

export function getFleetSpec(boardSize: 8 | 10): FleetShipSpec[] {
  if (boardSize === 8) {
    return [
      { type: 'battleship', name: 'Acorazado', length: 4 },
      { type: 'cruiser', name: 'Crucero', length: 3 },
      { type: 'submarine', name: 'Submarino', length: 3 },
      { type: 'destroyer', name: 'Destructor', length: 2 },
    ];
  }
  return [
    { type: 'carrier', name: 'Portaaviones', length: 5 },
    { type: 'battleship', name: 'Acorazado', length: 4 },
    { type: 'cruiser', name: 'Crucero', length: 3 },
    { type: 'submarine', name: 'Submarino', length: 3 },
    { type: 'destroyer', name: 'Destructor', length: 2 },
  ];
}

export function getShipCells(
  placement: HundirShipPlacement,
  length: number
): Array<{ row: number; col: number }> {
  const cells: Array<{ row: number; col: number }> = [];
  for (let i = 0; i < length; i++) {
    cells.push({
      row: placement.orientation === 'v' ? placement.row + i : placement.row,
      col: placement.orientation === 'h' ? placement.col + i : placement.col,
    });
  }
  return cells;
}

export function validateFleetPlacement(
  placements: HundirShipPlacement[],
  boardSize: 8 | 10,
  noAdjacentShips: boolean
): { ok: true } | { ok: false; message: string } {
  const spec = getFleetSpec(boardSize);
  const specByType = new Map(spec.map((s) => [s.type, s]));

  if (placements.length !== spec.length) {
    return { ok: false, message: `Debes colocar exactamente ${spec.length} barcos.` };
  }

  const seenTypes = new Set<HundirShipType>();
  const occupied = new Map<string, HundirShipType>();

  for (const p of placements) {
    const info = specByType.get(p.type);
    if (!info) {
      return { ok: false, message: 'Tipo de barco no válido para este tamaño de tablero.' };
    }
    if (seenTypes.has(p.type)) {
      return { ok: false, message: `El barco ${info.name} está repetido.` };
    }
    seenTypes.add(p.type);

    const cells = getShipCells(p, info.length);
    for (const c of cells) {
      if (c.row < 0 || c.col < 0 || c.row >= boardSize || c.col >= boardSize) {
        return { ok: false, message: `${info.name} se sale del tablero.` };
      }
      const key = `${c.row},${c.col}`;
      if (occupied.has(key)) {
        return { ok: false, message: 'Dos barcos no pueden solaparse.' };
      }
      if (noAdjacentShips) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const owner = occupied.get(`${c.row + dr},${c.col + dc}`);
            if (owner && owner !== p.type) {
              return { ok: false, message: 'Los barcos no pueden tocarse entre sí.' };
            }
          }
        }
      }
      occupied.set(key, p.type);
    }
  }

  return { ok: true };
}

export function generateRandomFleet(
  boardSize: 8 | 10,
  noAdjacentShips: boolean,
  rng: () => number = Math.random
): HundirShipPlacement[] {
  const spec = getFleetSpec(boardSize);

  for (let fleetTry = 0; fleetTry < 80; fleetTry++) {
    const placed: HundirShipPlacement[] = [];
    const occupied = new Set<string>();
    let allOk = true;

    for (const ship of spec) {
      let ok = false;
      for (let attempt = 0; attempt < 120; attempt++) {
        const orientation: 'h' | 'v' = rng() < 0.5 ? 'h' : 'v';
        const maxR = orientation === 'v' ? boardSize - ship.length : boardSize - 1;
        const maxC = orientation === 'h' ? boardSize - ship.length : boardSize - 1;
        const row = Math.floor(rng() * (maxR + 1));
        const col = Math.floor(rng() * (maxC + 1));
        const cells = getShipCells({ type: ship.type, row, col, orientation }, ship.length);

        let blocked = false;
        for (const c of cells) {
          if (occupied.has(`${c.row},${c.col}`)) {
            blocked = true;
            break;
          }
          if (noAdjacentShips) {
            for (let dr = -1; dr <= 1 && !blocked; dr++) {
              for (let dc = -1; dc <= 1; dc++) {
                if (occupied.has(`${c.row + dr},${c.col + dc}`)) {
                  blocked = true;
                  break;
                }
              }
            }
          }
        }

        if (!blocked) {
          placed.push({ type: ship.type, row, col, orientation });
          for (const c of cells) occupied.add(`${c.row},${c.col}`);
          ok = true;
          break;
        }
      }
      if (!ok) {
        allOk = false;
        break;
      }
    }

    if (allOk && validateFleetPlacement(placed, boardSize, noAdjacentShips).ok) {
      return placed;
    }
  }

  // Respaldo determinista seguro separado por filas
  return spec.map((ship, idx) => ({
    type: ship.type,
    row: idx * 2 < boardSize ? idx * 2 : idx,
    col: 0,
    orientation: 'h' as const,
  }));
}
