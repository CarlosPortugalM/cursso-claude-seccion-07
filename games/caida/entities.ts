import {
  COLS,
  DROP_MIN,
  DROP_START,
  DROP_STEP,
  KICKS,
  PIECES,
  ROWS,
} from "./constants";

// ── Tipos ───────────────────────────────────────────────────────────────────
export type PieceType = 1 | 2 | 3 | 4 | 5 | 6 | 7;
/** `0` es una celda vacía. */
export type Cell = 0 | PieceType;
export type Power = "bomb" | "ray" | "tint" | "gravity" | "freeze";
export type Piece = {
  type: PieceType;
  shape: Cell[][];
  x: number;
  y: number;
  power: Power | null;
};
/** ROWS filas por COLS columnas. */
export type Board = Cell[][];
/** Posición en celdas del tablero. */
export type Point = { x: number; y: number };

// Ninguna función de este archivo modifica sus argumentos.

// ── Piezas ──────────────────────────────────────────────────────────────────

/** Las 7 piezas barajadas (Fisher-Yates). */
export function createBag(): PieceType[] {
  const bag: PieceType[] = [1, 2, 3, 4, 5, 6, 7];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function createPiece(
  type: PieceType,
  power: Power | null = null,
): Piece {
  const matrix: readonly (readonly Cell[])[] = PIECES[type];
  const shape = matrix.map((row) => [...row]);
  return {
    type,
    shape,
    x: COLS / 2 - Math.floor(shape[0].length / 2),
    y: 0,
    power,
  };
}

/** Celdas del tablero que ocupa la pieza. */
export function pieceCells(piece: Piece): Point[] {
  return piece.shape.flatMap((row, r) =>
    row.flatMap((cell, c) =>
      cell === 0 ? [] : [{ x: piece.x + c, y: piece.y + r }],
    ),
  );
}

/** Gira 90° una matriz cuadrada: `1` a la derecha, `-1` a la izquierda. */
function rotateShape(shape: Cell[][], dir: 1 | -1): Cell[][] {
  const last = shape.length - 1;
  return shape.map((row, r) =>
    row.map((_, c) => (dir === 1 ? shape[last - c][r] : shape[c][last - r])),
  );
}

// ── Tablero ─────────────────────────────────────────────────────────────────

export function createBoard(): Board {
  return Array.from({ length: ROWS }, () => new Array<Cell>(COLS).fill(0));
}

/** Las paredes, el suelo y el techo cuentan como ocupados. */
export function isBlocked(board: Board, x: number, y: number): boolean {
  return x < 0 || x >= COLS || y < 0 || y >= ROWS || board[y][x] !== 0;
}

export function collides(board: Board, piece: Piece): boolean {
  return pieceCells(piece).some(({ x, y }) => isBlocked(board, x, y));
}

/** La pieza desplazada, o `null` si no cabe. */
export function movePiece(
  board: Board,
  piece: Piece,
  dx: number,
  dy: number,
): Piece | null {
  const moved = { ...piece, x: piece.x + dx, y: piece.y + dy };
  return collides(board, moved) ? null : moved;
}

/** La pieza girada, con el primer desplazamiento que quepa, o `null`. */
export function rotatePiece(
  board: Board,
  piece: Piece,
  dir: 1 | -1,
): Piece | null {
  const rotated = { ...piece, shape: rotateShape(piece.shape, dir) };
  for (const kick of KICKS) {
    const kicked = movePiece(board, rotated, kick, 0);
    if (kicked) return kicked;
  }
  return null;
}

/** Fila en la que quedaría la pieza si cayera ahora. */
export function ghostY(board: Board, piece: Piece): number {
  let y = piece.y;
  while (!collides(board, { ...piece, y: y + 1 })) y++;
  return y;
}

/** Copia del tablero con la pieza fijada. */
export function mergePiece(board: Board, piece: Piece): Board {
  const merged = board.map((row) => [...row]);
  for (const { x, y } of pieceCells(piece)) merged[y][x] = piece.type;
  return merged;
}

/** Índices de las filas completas, de arriba abajo. */
export function fullRows(board: Board): number[] {
  return board.flatMap((row, r) =>
    row.every((cell) => cell !== 0) ? [r] : [],
  );
}

/** Copia del tablero sin esas filas. Las de encima bajan. */
export function removeRows(board: Board, rows: number[]): Board {
  const kept = board.filter((_, r) => !rows.includes(r));
  const empty = createBoard().slice(0, rows.length);
  return [...empty, ...kept.map((row) => [...row])];
}

// ── Nivel ───────────────────────────────────────────────────────────────────

/** Segundos que tarda la pieza en bajar una fila. */
export function dropInterval(level: number): number {
  return Math.max(DROP_MIN, DROP_START - (level - 1) * DROP_STEP);
}
