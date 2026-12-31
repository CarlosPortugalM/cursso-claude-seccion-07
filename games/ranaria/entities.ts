import {
  BAY_HALF,
  BAYS,
  CELL,
  COLS,
  DIVE_BLINK_STEP,
  DIVE_CYCLE,
  DIVE_VISIBLE,
  DIVE_WARNING,
  FROG_H,
  FROG_HALF,
  FROG_W,
  GLOW,
  GOAL_ROW,
  H,
  HOP_TIME,
  LANE_OFFSET,
  LANES,
  LOG_H,
  MAP_H,
  MAP_W,
  MAX_SPEED_FACTOR,
  MAX_X,
  MEDIAN_ROW,
  MIN_TIME,
  MIN_X,
  PALETTE,
  RIVER_BOTTOM,
  RIVER_TOP,
  ROAD_BOTTOM,
  ROAD_TOP,
  SHELL_SIZE,
  SPEED_STEP,
  START_ROW,
  START_TIME,
  SUPPORT_MARGIN,
  TIME_BAR,
  TIME_LOW,
  TIME_MEDIUM,
  VEHICLE_H,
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

/** Desfases al empezar la partida, en el orden de `LANES`. */
export function initialOffsets(): number[] {
  return LANES.map((lane) => lane.row * LANE_OFFSET);
}

/** Desfases tras `dt` segundos, con las velocidades multiplicadas por `factor`. */
export function moveLanes(
  offsets: readonly number[],
  dt: number,
  factor: number,
): number[] {
  return LANES.map((lane, i) =>
    mod(offsets[i] + lane.dir * lane.speed * factor * dt, laneTravel(lane)),
  );
}

// ── Tortugas ────────────────────────────────────────────────────────────────

/** Segundos del grupo dentro de su ciclo. `clock` es común a todos los grupos. */
function diveTime(lane: Lane, clock: number, index: number): number {
  return mod(clock + (index * DIVE_CYCLE) / lane.count, DIVE_CYCLE);
}

export function diveState(lane: Lane, clock: number, index: number): DiveState {
  const time = diveTime(lane, clock, index);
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

/** Carril de esa fila, con su índice en `LANES`, o `null` si es segura. */
function laneAt(row: number): { lane: Lane; index: number } | null {
  const index = LANES.findIndex((lane) => lane.row === row);
  return index === -1 ? null : { lane: LANES[index], index };
}

/** Px que el río arrastra a la rana en `dt` segundos. Fuera del río, 0. */
export function riverDrift(row: number, dt: number, factor: number): number {
  const found = isRiver(row) ? laneAt(row) : null;
  return found ? found.lane.dir * found.lane.speed * factor * dt : 0;
}

/** Si la rana, ya caída en esa fila, pierde una vida por lo que hay en ella. */
export function isDeadly(
  row: number,
  x: number,
  offsets: readonly number[],
  clock: number,
): boolean {
  const found = laneAt(row);
  if (!found) return false;
  const { lane, index } = found;
  if (!isRiver(row)) return hitsVehicle(lane, offsets[index], x);
  return isOutside(x) || !isSupported(lane, offsets[index], clock, x);
}

// ── Saltos ──────────────────────────────────────────────────────────────────

/** Salto desde esa posición, o `null` si no se puede saltar hacia ese lado. */
export function createHop(
  x: number,
  row: number,
  direction: Direction,
): Hop | null {
  if (direction === "left" || direction === "right") {
    const toX = x + (direction === "left" ? -CELL : CELL);
    if (toX < MIN_X || toX > MAX_X) return null;
    return { fromX: x, fromRow: row, toX, toRow: row, time: 0 };
  }
  const toRow = row + (direction === "up" ? -1 : 1);
  if (toRow < GOAL_ROW || toRow > START_ROW) return null;
  // En el río y en las metas la X es continua; en el resto, la de la columna.
  const keepsX = isRiver(toRow) || toRow === GOAL_ROW;
  const toX = keepsX ? x : snapToColumn(x);
  return { fromX: x, fromRow: row, toX, toRow, time: 0 };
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

/** Todo lo que no se mueve, con una rana en cada boca ocupada: orilla, bocas, río, filas seguras y autopista. */
export function drawMap(
  ctx: CanvasRenderingContext2D,
  filled: readonly boolean[],
): void {
  ctx.fillStyle = PALETTE.background;
  ctx.fillRect(0, 0, MAP_W, H);

  fillRows(ctx, GOAL_ROW, GOAL_ROW, PALETTE.safe);
  fillRows(ctx, RIVER_TOP, RIVER_BOTTOM, PALETTE.water);
  fillRows(ctx, MEDIAN_ROW, MEDIAN_ROW, PALETTE.safe);
  fillRows(ctx, START_ROW, START_ROW, PALETTE.safe);

  BAYS.forEach((x, i) => {
    ctx.fillStyle = PALETTE.water;
    ctx.fillRect(x - BAY_HALF, GOAL_ROW * CELL, BAY_HALF * 2, CELL);
    if (filled[i]) drawFrog(ctx, x, GOAL_ROW, "up", null, false);
    else drawLily(ctx, x);
  });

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

function vehicleColor(lane: Lane): string {
  if (lane.kind === "truck") return PALETTE.truck;
  if (lane.row === 9) return PALETTE.carCyan;
  return lane.row === 11 ? PALETTE.carYellow : PALETTE.carMagenta;
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
): void {
  const { dir, length, row } = lane;
  const top = row * CELL + (CELL - VEHICLE_H) / 2;
  const front = dir === 1 ? left + length : left;
  /** Rectángulo a `from` px del morro hacia atrás. */
  const fromFront = (from: number, w: number, y: number, h: number) =>
    ctx.fillRect(dir === 1 ? front - from - w : front + from, y, w, h);

  // Ruedas: asoman 3 px por arriba y por abajo.
  ctx.fillStyle = PALETTE.wheel;
  for (const from of [6, length - 14]) {
    fromFront(from, 8, top - 3, VEHICLE_H + 6);
  }

  const color = vehicleColor(lane);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = GLOW;
  ctx.fillRect(left + 1, top, length - 2, VEHICLE_H);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.background;
  fromFront(9, 6, top + 4, VEHICLE_H - 8); // parabrisas
  // Separación entre la cabina y la caja del camión, o luna trasera del coche.
  if (lane.kind === "truck") fromFront(28, 4, top, VEHICLE_H);
  else fromFront(length - 9, 4, top + 5, VEHICLE_H - 10);
}

function drawLog(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
): void {
  const top = lane.row * CELL + (CELL - LOG_H) / 2;
  ctx.fillStyle = PALETTE.log;
  ctx.fillRect(left, top, lane.length, LOG_H);

  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = PALETTE.background;
  // Vetas alternas y el corte del extremo derecho.
  for (let x = 10; x + 26 < lane.length; x += 36) {
    ctx.fillRect(left + x, top + 7, 22, 2);
    ctx.fillRect(left + x + 8, top + 14, 22, 2);
    ctx.fillRect(left + x, top + 21, 22, 2);
  }
  ctx.fillRect(left + lane.length - 5, top, 2, LOG_H);
  ctx.restore();
}

function drawTurtles(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
  clock: number,
  index: number,
): void {
  const state = diveState(lane, clock, index);
  const y = (lane.row + 0.5) * CELL;
  const blink = Math.floor(diveTime(lane, clock, index) / DIVE_BLINK_STEP) % 2;

  ctx.save();
  if (state === "submerged") ctx.globalAlpha = 0.25;
  else if (state === "warning" && blink === 1) ctx.globalAlpha = 0.45;
  ctx.fillStyle = PALETTE.turtle;
  ctx.strokeStyle = PALETTE.turtle;
  ctx.lineWidth = 2;
  for (let x = left + CELL / 2; x < left + lane.length; x += CELL) {
    ctx.beginPath();
    if (state === "submerged") {
      ctx.arc(x, y, SHELL_SIZE / 2 - 1, 0, Math.PI * 2);
      ctx.stroke();
      continue;
    }
    ctx.arc(x, y, SHELL_SIZE / 2, 0, Math.PI * 2);
    ctx.fill();
    // Cabeza, hacia donde nada.
    ctx.fillRect(x + lane.dir * 16 - 3, y - 3, 6, 6);
    ctx.beginPath();
    ctx.arc(x, y, SHELL_SIZE / 4, 0, Math.PI * 2);
    ctx.save();
    ctx.strokeStyle = PALETTE.water;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/** Todos los elementos de los carriles. `offsets` sigue el orden de `LANES`. */
export function drawLanes(
  ctx: CanvasRenderingContext2D,
  offsets: readonly number[],
  clock: number,
): void {
  LANES.forEach((lane, laneIndex) => {
    for (let i = 0; i < lane.count; i++) {
      const left = itemLeft(lane, offsets[laneIndex], i);
      if (left >= MAP_W) continue;
      if (lane.kind === "log") drawLog(ctx, lane, left);
      else if (lane.kind === "turtle") drawTurtles(ctx, lane, left, clock, i);
      else drawVehicle(ctx, lane, left);
    }
  });
}

/** Giro del dibujo, que mira hacia arriba. */
const ANGLES: Readonly<Record<Direction, number>> = {
  up: 0,
  right: Math.PI / 2,
  down: Math.PI,
  left: -Math.PI / 2,
};

/** Rana quieta o en pleno salto, con las patas extendidas. Muerta, gris y con cruz. */
export function drawFrog(
  ctx: CanvasRenderingContext2D,
  x: number,
  row: number,
  facing: Direction,
  hop: Hop | null,
  dead: boolean,
): void {
  const color = dead ? PALETTE.deadFrog : PALETTE.frog;
  const progress = hop ? Math.min(1, hop.time / HOP_TIME) : 0;
  const drawX = hop ? hop.fromX + (hop.toX - hop.fromX) * progress : x;
  const drawRow = hop
    ? hop.fromRow + (hop.toRow - hop.fromRow) * progress
    : row;

  ctx.save();
  ctx.translate(drawX, (drawRow + 0.5) * CELL);
  ctx.rotate(ANGLES[facing]);

  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  const reach = hop ? 17 : 13;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    // Delantera y trasera.
    ctx.moveTo(side * 9, -5);
    ctx.lineTo(side * 15, -reach);
    ctx.moveTo(side * 9, 5);
    ctx.lineTo(side * 15, reach);
  }
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = dead ? 0 : GLOW;
  ctx.beginPath();
  ctx.ellipse(0, 0, FROG_W / 2, FROG_H / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;

  if (dead) {
    ctx.strokeStyle = PALETTE.deadCross;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, 6);
    ctx.moveTo(6, -6);
    ctx.lineTo(-6, 6);
    ctx.stroke();
    ctx.restore();
    return;
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = PALETTE.eye;
    ctx.beginPath();
    ctx.arc(side * 6, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.pupil;
    ctx.beginPath();
    ctx.arc(side * 6, -9, 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function timeColor(fraction: number): string {
  if (fraction < TIME_LOW) return PALETTE.timeLow;
  return fraction < TIME_MEDIUM ? PALETTE.timeMedium : PALETTE.timeHigh;
}

/** Usa coordenadas del mundo. `fraction` es el tiempo restante, de 0 a 1. */
export function drawTimeBar(
  ctx: CanvasRenderingContext2D,
  fraction: number,
): void {
  const { textX, x, y, w, h } = TIME_BAR;
  ctx.fillStyle = PALETTE.text;
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TIEMPO", textX, y + h / 2);

  // Hueco de la barra, para ver cuánto se ha gastado.
  ctx.save();
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = PALETTE.laneLine;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  ctx.fillStyle = timeColor(fraction);
  ctx.fillRect(x, y, w * fraction, h);
}
