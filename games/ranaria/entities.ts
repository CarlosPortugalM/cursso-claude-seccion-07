import {
  BAY_HALF,
  BAYS,
  BLOCK,
  CELL,
  COLS,
  DIVE_BLINK_STEP,
  DIVE_CYCLE,
  DIVE_VISIBLE,
  DIVE_WARNING,
  FROG_H,
  FROG_HALF,
  FROG_W,
  GOAL_ROW,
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
import type { Look, Paint } from "./skins";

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

/**
 * Dibujos por bloques de `BLOCK` px, centrados en el origen y mirando hacia
 * arriba. `F` es el cuerpo; `X`, el detalle: ojos o cruz.
 */
const FROG_BLOCKS: readonly string[] = [
  "F.FFFF.F",
  "FFXFFXFF",
  ".FFFFFF.",
  "..FFFF..",
  "..FFFF..",
  "FFFFFFFF",
  "F.FFFF.F",
  "F......F",
];
const HOP_BLOCKS: readonly string[] = [
  "F......F",
  "F.FFFF.F",
  ".FXFFXF.",
  "..FFFF..",
  "..FFFF..",
  ".FFFFFF.",
  "F......F",
  "F......F",
];
const DEAD_BLOCKS: readonly string[] = [
  "F......F",
  "FFFFFFFF",
  ".FXFFXF.",
  ".FFXXFF.",
  ".FFXXFF.",
  ".FXFFXF.",
  "FFFFFFFF",
  "F......F",
];
const LILY_BLOCKS: readonly string[] = [
  ".FF..FF.",
  "F..FF..F",
  "F......F",
  "F......F",
  "F......F",
  "F......F",
  ".F....F.",
  "..FFFF..",
];

/** Pinta las celdas `mark`, ampliadas `grow` px por cada lado. */
function fillBlocks(
  ctx: CanvasRenderingContext2D,
  blocks: readonly string[],
  mark: string,
  color: string,
  grow = 0,
): void {
  ctx.fillStyle = color;
  const half = (blocks.length * BLOCK) / 2;
  const size = BLOCK + grow * 2;
  blocks.forEach((line, i) => {
    [...line].forEach((cell, j) => {
      if (cell !== mark) return;
      ctx.fillRect(
        j * BLOCK - half - grow,
        i * BLOCK - half - grow,
        size,
        size,
      );
    });
  });
}

/** Rellena y perfila por dentro el trazado actual. El resplandor es del trazo. */
function paintPath(
  ctx: CanvasRenderingContext2D,
  paint: Paint,
  glow: number,
): void {
  ctx.fillStyle = paint.fill;
  ctx.fill();
  ctx.strokeStyle = paint.stroke;
  ctx.lineWidth = 2;
  ctx.shadowColor = paint.stroke;
  ctx.shadowBlur = glow;
  ctx.stroke();
  ctx.shadowBlur = 0;
}

/** Cuerpo de un vehículo o de un tronco. El contorno no sale de sus medidas. */
function drawBox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: Paint,
  look: Look,
  radius: number,
): void {
  if (look.shape === "block") {
    ctx.fillStyle = paint.fill;
    ctx.fillRect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x + 1, y + 1, w - 2, h - 2, radius);
  paintPath(ctx, paint, look.glow);
}

/** Nenúfar de una boca libre: una hoja hueca, abierta por arriba. */
function drawLily(ctx: CanvasRenderingContext2D, x: number, look: Look): void {
  const y = (GOAL_ROW + 0.5) * CELL;
  if (look.shape === "block") {
    ctx.save();
    ctx.translate(x, y);
    fillBlocks(ctx, LILY_BLOCKS, "F", look.lily.stroke);
    ctx.restore();
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, 15, -Math.PI / 3, (-2 * Math.PI) / 3);
  ctx.closePath();
  paintPath(ctx, look.lily, 0);
}

/** Línea entre el agua, la autopista y las filas seguras, con las bocas. */
function drawEdges(ctx: CanvasRenderingContext2D, look: Look): void {
  ctx.strokeStyle = look.edge;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, CELL);
  for (const x of BAYS) {
    ctx.lineTo(x - BAY_HALF, CELL);
    ctx.lineTo(x - BAY_HALF, 0);
    ctx.moveTo(x + BAY_HALF, 0);
    ctx.lineTo(x + BAY_HALF, CELL);
  }
  ctx.lineTo(MAP_W, CELL);
  for (const row of [MEDIAN_ROW, ROAD_TOP, START_ROW]) {
    ctx.moveTo(0, row * CELL);
    ctx.lineTo(MAP_W, row * CELL);
  }
  ctx.stroke();
}

/** Todo lo que no se mueve, con una rana en cada boca ocupada: orilla, bocas, río, filas seguras y autopista. */
export function drawMap(
  ctx: CanvasRenderingContext2D,
  filled: readonly boolean[],
  look: Look,
): void {
  fillRows(ctx, GOAL_ROW, GOAL_ROW, look.safe);
  fillRows(ctx, RIVER_TOP, RIVER_BOTTOM, look.water);
  fillRows(ctx, MEDIAN_ROW, MEDIAN_ROW, look.safe);
  fillRows(ctx, ROAD_TOP, ROAD_BOTTOM, look.road);
  fillRows(ctx, START_ROW, START_ROW, look.safe);

  ctx.fillStyle = look.water;
  for (const x of BAYS) {
    ctx.fillRect(x - BAY_HALF, GOAL_ROW * CELL, BAY_HALF * 2, CELL);
  }
  drawEdges(ctx, look);
  BAYS.forEach((x, i) => {
    if (filled[i]) drawFrog(ctx, x, GOAL_ROW, "up", null, false, look);
    else drawLily(ctx, x, look);
  });

  // Líneas discontinuas entre los carriles de la autopista.
  const thickness = look.shape === "block" ? BLOCK : 2;
  ctx.fillStyle = look.laneLine;
  for (let row = ROAD_TOP + 1; row <= ROAD_BOTTOM; row++) {
    for (let x = CELL / 4; x < MAP_W; x += CELL) {
      ctx.fillRect(x, row * CELL - thickness / 2, CELL / 2, thickness);
    }
  }
}

/** Límites laterales e inferior, por fuera del mapa. */
export function drawBorder(ctx: CanvasRenderingContext2D, look: Look): void {
  ctx.fillStyle = look.edge;
  ctx.fillRect(-2, 0, 2, MAP_H);
  ctx.fillRect(MAP_W, 0, 2, MAP_H);
  ctx.fillRect(-2, MAP_H, MAP_W + 4, 2);
}

/** Limita el dibujo al mapa, para que nada asome por los laterales. */
export function clipToMap(ctx: CanvasRenderingContext2D): void {
  ctx.beginPath();
  ctx.rect(0, 0, MAP_W, MAP_H);
  ctx.clip();
}

function vehiclePaint(lane: Lane, look: Look): Paint {
  if (lane.kind === "truck") return look.truck;
  if (lane.row === 9) return look.cars.blue;
  return lane.row === 11 ? look.cars.yellow : look.cars.red;
}

function drawVehicle(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
  look: Look,
): void {
  const { dir, length, row } = lane;
  const top = row * CELL + (CELL - VEHICLE_H) / 2;
  const front = dir === 1 ? left + length : left;
  /** Rectángulo a `from` px del morro hacia atrás. */
  const fromFront = (from: number, w: number, y: number, h: number) =>
    ctx.fillRect(dir === 1 ? front - from - w : front + from, y, w, h);

  // Ruedas: asoman 3 px por arriba y por abajo.
  ctx.fillStyle = look.wheel;
  for (const from of [6, length - 14]) {
    fromFront(from, 8, top - 3, 3);
    fromFront(from, 8, top + VEHICLE_H, 3);
  }

  const paint = vehiclePaint(lane, look);
  drawBox(ctx, left + 1, top, length - 2, VEHICLE_H, paint, look, 5);

  ctx.fillStyle = look.glass;
  fromFront(9, 6, top + 4, VEHICLE_H - 8); // parabrisas
  // Separación entre la cabina y la caja del camión, o luna trasera del coche.
  if (lane.kind === "truck") fromFront(28, 4, top, VEHICLE_H);
  else fromFront(length - 9, 4, top + 5, VEHICLE_H - 10);
}

function drawLog(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
  look: Look,
): void {
  const top = lane.row * CELL + (CELL - LOG_H) / 2;
  drawBox(ctx, left, top, lane.length, LOG_H, look.log, look, 6);

  // Vetas alternas y el corte del extremo derecho.
  const h = look.shape === "block" ? BLOCK : 2;
  ctx.fillStyle = look.grain;
  for (let x = 10; x + 26 < lane.length; x += 36) {
    ctx.fillRect(left + x, top + 6, 22, h);
    ctx.fillRect(left + x + 8, top + 13, 22, h);
    ctx.fillRect(left + x, top + 20, 22, h);
  }
  ctx.fillRect(left + lane.length - 7, top + 3, h, LOG_H - 6);
}

/** Caparazón y cabeza, hacia donde nada. */
function drawTurtle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: Lane["dir"],
  look: Look,
): void {
  const half = SHELL_SIZE / 2;
  ctx.fillStyle = look.turtle.stroke;
  ctx.fillRect(x + dir * 16 - 3, y - 3, 6, 6);

  if (look.shape === "block") {
    ctx.fillRect(x - half, y - half + BLOCK, half * 2, (half - BLOCK) * 2);
    ctx.fillRect(x - half + BLOCK, y - half, (half - BLOCK) * 2, half * 2);
    ctx.fillStyle = look.shell;
    ctx.fillRect(x - 2, y - 10, BLOCK, 20);
    ctx.fillRect(x - 10, y - 2, 20, BLOCK);
    return;
  }

  ctx.beginPath();
  ctx.arc(x, y, half - 1, 0, Math.PI * 2);
  paintPath(ctx, look.turtle, look.glow);
  ctx.beginPath();
  ctx.arc(x, y, SHELL_SIZE / 4, 0, Math.PI * 2);
  ctx.strokeStyle = look.shell;
  ctx.stroke();
}

/** Rastro de una tortuga sumergida: un contorno discontinuo, sin cabeza. */
function drawSubmerged(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  look: Look,
): void {
  const radius = SHELL_SIZE / 2 - 3;
  ctx.strokeStyle = look.turtle.stroke;
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  if (look.shape === "block") {
    ctx.rect(x - radius, y - radius, radius * 2, radius * 2);
  } else {
    ctx.arc(x, y, radius, 0, Math.PI * 2);
  }
  ctx.stroke();
}

function drawTurtles(
  ctx: CanvasRenderingContext2D,
  lane: Lane,
  left: number,
  clock: number,
  index: number,
  look: Look,
): void {
  const state = diveState(lane, clock, index);
  const y = (lane.row + 0.5) * CELL;
  const blink = Math.floor(diveTime(lane, clock, index) / DIVE_BLINK_STEP) % 2;

  ctx.save();
  if (state === "submerged") ctx.globalAlpha = look.submergedAlpha;
  else if (state === "warning" && blink === 1) {
    ctx.globalAlpha = look.warningAlpha;
  }
  for (let x = left + CELL / 2; x < left + lane.length; x += CELL) {
    if (state === "submerged") drawSubmerged(ctx, x, y, look);
    else drawTurtle(ctx, x, y, lane.dir, look);
  }
  ctx.restore();
}

/** Todos los elementos de los carriles. `offsets` sigue el orden de `LANES`. */
export function drawLanes(
  ctx: CanvasRenderingContext2D,
  offsets: readonly number[],
  clock: number,
  look: Look,
): void {
  LANES.forEach((lane, laneIndex) => {
    for (let i = 0; i < lane.count; i++) {
      const left = itemLeft(lane, offsets[laneIndex], i);
      if (left >= MAP_W) continue;
      if (lane.kind === "log") drawLog(ctx, lane, left, look);
      else if (lane.kind === "turtle")
        drawTurtles(ctx, lane, left, clock, i, look);
      else drawVehicle(ctx, lane, left, look);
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
  look: Look,
): void {
  const progress = hop ? Math.min(1, hop.time / HOP_TIME) : 0;
  const drawX = hop ? hop.fromX + (hop.toX - hop.fromX) * progress : x;
  const drawRow = hop
    ? hop.fromRow + (hop.toRow - hop.fromRow) * progress
    : row;

  ctx.save();
  ctx.translate(drawX, (drawRow + 0.5) * CELL);
  ctx.rotate(ANGLES[facing]);
  if (look.shape === "block") drawBlockFrog(ctx, hop !== null, dead, look);
  else drawRoundFrog(ctx, hop !== null, dead, look);
  ctx.restore();
}

function drawBlockFrog(
  ctx: CanvasRenderingContext2D,
  hopping: boolean,
  dead: boolean,
  look: Look,
): void {
  const alive = hopping ? HOP_BLOCKS : FROG_BLOCKS;
  const blocks = dead ? DEAD_BLOCKS : alive;
  fillBlocks(ctx, blocks, "F", look.frogOutline, 2);
  fillBlocks(ctx, blocks, "F", dead ? look.deadFrog : look.frog);
  fillBlocks(ctx, blocks, "X", dead ? look.deadCross : look.eye);
}

function drawRoundFrog(
  ctx: CanvasRenderingContext2D,
  hopping: boolean,
  dead: boolean,
  look: Look,
): void {
  const color = dead ? look.deadFrog : look.frog;
  const reach = hopping ? 17 : 13;
  const legs = new Path2D();
  for (const side of [-1, 1]) {
    // Delantera y trasera.
    legs.moveTo(side * 9, -5);
    legs.lineTo(side * 15, -reach);
    legs.moveTo(side * 9, 5);
    legs.lineTo(side * 15, reach);
  }
  const body = new Path2D();
  body.ellipse(0, 0, FROG_W / 2, FROG_H / 2, 0, 0, Math.PI * 2);

  ctx.lineCap = "round";
  ctx.strokeStyle = look.frogOutline;
  ctx.lineWidth = 8;
  ctx.stroke(legs);
  ctx.lineWidth = 4;
  ctx.stroke(body);

  ctx.strokeStyle = color;
  ctx.stroke(legs);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = dead ? 0 : look.glow;
  ctx.fill(body);
  ctx.shadowBlur = 0;

  if (dead) {
    ctx.strokeStyle = look.deadCross;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-6, -6);
    ctx.lineTo(6, 6);
    ctx.moveTo(6, -6);
    ctx.lineTo(-6, 6);
    ctx.stroke();
    return;
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = look.eye;
    ctx.beginPath();
    ctx.arc(side * 6, -8, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = look.pupil;
    ctx.beginPath();
    ctx.arc(side * 6, -9, 2, 0, Math.PI * 2);
    ctx.fill();
  }
}

function timeColor(fraction: number, { time }: Look): string {
  if (fraction < TIME_LOW) return time.low;
  return fraction < TIME_MEDIUM ? time.medium : time.high;
}

/** Usa coordenadas del mundo. `fraction` es el tiempo restante, de 0 a 1. */
export function drawTimeBar(
  ctx: CanvasRenderingContext2D,
  fraction: number,
  look: Look,
): void {
  const { textX, x, y, w, h } = TIME_BAR;
  ctx.fillStyle = look.text;
  ctx.font = "bold 18px monospace";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText("TIEMPO", textX, y + h / 2);

  // Hueco de la barra, para ver cuánto se ha gastado.
  ctx.fillStyle = look.edge;
  ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = look.time.track;
  ctx.fillRect(x, y, w, h);

  ctx.fillStyle = timeColor(fraction, look);
  ctx.fillRect(x, y, w * fraction, h);

  // Marcas donde la barra cambia de color, para no depender solo del tono.
  for (const mark of [TIME_LOW, TIME_MEDIUM]) {
    ctx.fillStyle = fraction > mark ? look.background : look.edge;
    ctx.fillRect(x + w * mark - 1, y, 2, h);
  }
}
