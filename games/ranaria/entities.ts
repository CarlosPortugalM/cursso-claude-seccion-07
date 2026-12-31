import {
  BAY_HALF,
  BAYS,
  CELL,
  COLS,
  DIVE_CYCLE,
  DIVE_VISIBLE,
  DIVE_WARNING,
  FROG_HALF,
  MAP_W,
  MAX_SPEED_FACTOR,
  MIN_TIME,
  RIVER_BOTTOM,
  RIVER_TOP,
  SPEED_STEP,
  START_TIME,
  SUPPORT_MARGIN,
} from "./constants";

// ── Tipos ───────────────────────────────────────────────────────────────────

export type Lane = {
  row: number;
  kind: "car" | "truck" | "log" | "turtle";
  dir: 1 | -1;
  speed: number; // px/s en el nivel 1
  length: number;
  spacing: number;
  count: number;
};
export type Direction = "up" | "down" | "left" | "right";
export type Hop = {
  fromX: number;
  fromRow: number;
  toX: number;
  toRow: number;
  time: number;
};
export type Wait = { kind: "arrived" | "dead"; timeLeft: number };

/** Estado de un grupo de tortugas. `warning` aún sostiene a la rana. */
export type DiveState = "visible" | "warning" | "submerged";

// ── Carriles ────────────────────────────────────────────────────────────────

/** Módulo que nunca es negativo. */
export function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

/** Distancia tras la que el carril vuelve a su posición inicial. */
export function laneTravel(lane: Lane): number {
  return lane.spacing * lane.count;
}

/** Borde izquierdo del elemento `index`, de `-length` a `recorrido - length`. */
export function itemLeft(lane: Lane, offset: number, index: number): number {
  return mod(offset + index * lane.spacing, laneTravel(lane)) - lane.length;
}

// ── Tortugas ────────────────────────────────────────────────────────────────

/** `clock`: segundos de juego del ciclo, comunes a todos los grupos. */
export function diveState(lane: Lane, clock: number, index: number): DiveState {
  const time = mod(clock + (index * DIVE_CYCLE) / lane.count, DIVE_CYCLE);
  if (time >= DIVE_VISIBLE) return "submerged";
  return time >= DIVE_VISIBLE - DIVE_WARNING ? "warning" : "visible";
}

// ── Colisiones ──────────────────────────────────────────────────────────────
// `x` es el centro de la rana, relativo al mapa.

/** Si algún vehículo del carril toca a la rana. */
export function hitsVehicle(lane: Lane, offset: number, x: number): boolean {
  const reach = lane.length / 2 + FROG_HALF;
  for (let i = 0; i < lane.count; i++) {
    const center = itemLeft(lane, offset, i) + lane.length / 2;
    if (Math.abs(x - center) < reach) return true;
  }
  return false;
}

/** Si un tronco o un grupo de tortugas no sumergido sostiene a la rana. */
export function isSupported(
  lane: Lane,
  offset: number,
  clock: number,
  x: number,
): boolean {
  for (let i = 0; i < lane.count; i++) {
    if (lane.kind === "turtle" && diveState(lane, clock, i) === "submerged") {
      continue;
    }
    const left = itemLeft(lane, offset, i);
    if (
      x >= left - SUPPORT_MARGIN &&
      x <= left + lane.length + SUPPORT_MARGIN
    ) {
      return true;
    }
  }
  return false;
}

/** Si el arrastre ha sacado a la rana del mapa. */
export function isOutside(x: number): boolean {
  return x < 0 || x > MAP_W;
}

// ── Filas, columnas y metas ─────────────────────────────────────────────────

export function isRiver(row: number): boolean {
  return row >= RIVER_TOP && row <= RIVER_BOTTOM;
}

/** Centro de la columna en la que está `x`. */
export function snapToColumn(x: number): number {
  const col = Math.min(COLS - 1, Math.max(0, Math.floor(x / CELL)));
  return (col + 0.5) * CELL;
}

/** Índice de la boca en la que cae `x`, o `null` si es orilla. */
export function bayAt(x: number): number | null {
  const index = BAYS.findIndex((center) => Math.abs(x - center) < BAY_HALF);
  return index === -1 ? null : index;
}

// ── Nivel ───────────────────────────────────────────────────────────────────

/** Factor que multiplica la velocidad de todos los carriles. */
export function speedFactor(level: number): number {
  return Math.min(MAX_SPEED_FACTOR, 1 + SPEED_STEP * (level - 1));
}

/** Segundos para completar una travesía. */
export function crossingTime(level: number): number {
  return Math.max(MIN_TIME, START_TIME - (level - 1));
}
