import {
  COLS,
  FRUIT_COUNT,
  FRUITS_PER_LEVEL,
  INTERVAL_STEP,
  MAX_QUEUED_TURNS,
  MIN_INTERVAL,
  ROWS,
  START_COL,
  START_INTERVAL,
  START_LENGTH,
  START_ROW,
} from "./constants";

// ── Tipos ───────────────────────────────────────────────────────────────────

export type Cell = { col: number; row: number };
export type Direction = "up" | "down" | "left" | "right";
/** `sprite` es un índice de 0 a 21, común a los 3 estilos. */
export type Fruit = Cell & { sprite: number };
/** `timeLeft` en segundos. */
export type BonusFruit = Fruit & { timeLeft: number };
export type FruitStyle = "pixel" | "flat" | "real";

/** Avance de una celda en cada dirección. */
export const STEPS: Readonly<Record<Direction, Readonly<Cell>>> = {
  up: { col: 0, row: -1 },
  down: { col: 0, row: 1 },
  left: { col: -1, row: 0 },
  right: { col: 1, row: 0 },
};

const OPPOSITE: Readonly<Record<Direction, Direction>> = {
  up: "down",
  down: "up",
  left: "right",
  right: "left",
};

export function sameCell(a: Cell, b: Cell): boolean {
  return a.col === b.col && a.row === b.row;
}

// ── Serpiente ───────────────────────────────────────────────────────────────

/** Serpiente inicial, en horizontal y mirando a la derecha. La cabeza es la 0. */
export function createSnake(): Cell[] {
  return Array.from({ length: START_LENGTH }, (_, i) => ({
    col: START_COL - i,
    row: START_ROW,
  }));
}

/** Celda contigua en esa dirección. Los bordes se atraviesan. */
export function nextCell(from: Cell, direction: Direction): Cell {
  const step = STEPS[direction];
  return {
    col: (from.col + step.col + COLS) % COLS,
    row: (from.row + step.row + ROWS) % ROWS,
  };
}

/**
 * Si la cabeza se muerde al entrar en `target`. El último segmento solo cuenta
 * si la serpiente crece: si no, deja libre su celda en ese mismo avance.
 */
export function bitesItself(
  snake: readonly Cell[],
  target: Cell,
  grows: boolean,
): boolean {
  const body = grows ? snake : snake.slice(0, -1);
  return body.some((segment) => sameCell(segment, target));
}

/** Serpiente con la cabeza en `target`. Si crece, conserva el último segmento. */
export function moveSnake(
  snake: readonly Cell[],
  target: Cell,
  grows: boolean,
): Cell[] {
  return [target, ...(grows ? snake : snake.slice(0, -1))];
}

// ── Giros ───────────────────────────────────────────────────────────────────

/**
 * Cola con el giro añadido. Se descarta si la cola está llena, o si repite o
 * invierte la última dirección pedida (la actual, con la cola vacía).
 */
export function queueTurn(
  queue: readonly Direction[],
  current: Direction,
  turn: Direction,
): readonly Direction[] {
  const last = queue.at(-1) ?? current;
  if (
    queue.length >= MAX_QUEUED_TURNS ||
    turn === last ||
    turn === OPPOSITE[last]
  ) {
    return queue;
  }
  return [...queue, turn];
}

// ── Celdas libres ───────────────────────────────────────────────────────────

/**
 * Celda al azar que no está en `occupied`, o `null` si no queda ninguna. Elige
 * de la lista de libres: con el tablero casi lleno, probar al azar sería lento.
 */
export function randomFreeCell(occupied: readonly Cell[]): Cell | null {
  const taken = new Set(occupied.map(({ col, row }) => row * COLS + col));
  const free: number[] = [];
  for (let i = 0; i < COLS * ROWS; i++) {
    if (!taken.has(i)) free.push(i);
  }
  if (free.length === 0) return null;
  const index = free[Math.floor(Math.random() * free.length)];
  return { col: index % COLS, row: Math.floor(index / COLS) };
}

// ── Frutas ──────────────────────────────────────────────────────────────────

/** Dibujo al azar, distinto de `previous`. */
export function randomSprite(previous: number | null): number {
  if (previous === null) return Math.floor(Math.random() * FRUIT_COUNT);
  const offset = 1 + Math.floor(Math.random() * (FRUIT_COUNT - 1));
  return (previous + offset) % FRUIT_COUNT;
}

// ── Nivel y velocidad ───────────────────────────────────────────────────────

/** Nivel según las frutas normales comidas. Las extra no cuentan. */
export function levelFor(fruitsEaten: number): number {
  return Math.floor(fruitsEaten / FRUITS_PER_LEVEL) + 1;
}

/** Segundos por celda en ese nivel. */
export function intervalFor(level: number): number {
  return Math.max(MIN_INTERVAL, START_INTERVAL - (level - 1) * INTERVAL_STEP);
}
