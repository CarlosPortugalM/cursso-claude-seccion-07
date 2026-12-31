import {
  BAY_HALF,
  BAYS,
  CELL,
  COLS,
  DIVE_CYCLE,
  DIVE_VISIBLE,
  DIVE_WARNING,
  FROG_HALF,
  GOAL_ROW,
  H,
  MAP_H,
  MAP_W,
  MAX_SPEED_FACTOR,
  MEDIAN_ROW,
  MIN_TIME,
  PALETTE,
  RIVER_BOTTOM,
  RIVER_TOP,
  ROAD_BOTTOM,
  ROAD_TOP,
  SPEED_STEP,
  START_ROW,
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

// ── Dibujo ──────────────────────────────────────────────────────────────────
// El origen del `ctx` es la esquina superior izquierda del mapa.

function fillRows(
  ctx: CanvasRenderingContext2D,
  from: number,
  to: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(0, from * CELL, MAP_W, (to - from + 1) * CELL);
}

/** Nenúfar de una boca libre: un círculo abierto por arriba. */
function drawLily(ctx: CanvasRenderingContext2D, x: number): void {
  const y = (GOAL_ROW + 0.5) * CELL;
  ctx.strokeStyle = PALETTE.lily;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 15, -Math.PI / 3, (-2 * Math.PI) / 3);
  ctx.closePath();
  ctx.stroke();
}

/** Todo lo que no se mueve: orilla, bocas, río, filas seguras y autopista. */
export function drawMap(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = PALETTE.background;
  ctx.fillRect(0, 0, MAP_W, H);

  fillRows(ctx, GOAL_ROW, GOAL_ROW, PALETTE.safe);
  fillRows(ctx, RIVER_TOP, RIVER_BOTTOM, PALETTE.water);
  fillRows(ctx, MEDIAN_ROW, MEDIAN_ROW, PALETTE.safe);
  fillRows(ctx, START_ROW, START_ROW, PALETTE.safe);

  for (const x of BAYS) {
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(x - BAY_HALF, GOAL_ROW * CELL, BAY_HALF * 2, CELL);
    drawLily(ctx, x);
  }

  // Líneas discontinuas entre los carriles de la autopista.
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = PALETTE.laneLine;
  for (let row = ROAD_TOP + 1; row <= ROAD_BOTTOM; row++) {
    for (let x = CELL / 4; x < MAP_W; x += CELL) {
      ctx.fillRect(x, row * CELL - 1, CELL / 2, 2);
    }
  }
  ctx.restore();
}

/** Limita el dibujo al mapa, para que nada asome por los laterales. */
export function clipToMap(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.rect(0, 0, MAP_W, MAP_H);
  ctx.clip();
}
