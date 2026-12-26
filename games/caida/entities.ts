import {
  CHAIN_FACTOR,
  CLEAN_BOARD_SCORES,
  COLS,
  DROP_MIN,
  DROP_START,
  DROP_STEP,
  KICKS,
  LINE_SCORES,
  LINES_PER_LEVEL,
  PIECES,
  POWERS,
  ROWS,
  T_TYPE,
  TSPIN_SCORES,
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

/** Bloques de esas filas. */
export function rowBlocks(board: Board, rows: number[]): Destroyed[] {
  return rows.flatMap((y) =>
    board[y].flatMap((type, x) => (type === 0 ? [] : [{ x, y, type }])),
  );
}

/** Copia del tablero sin esas filas. Las de encima bajan. */
export function removeRows(board: Board, rows: number[]): Board {
  const kept = board.filter((_, r) => !rows.includes(r));
  const empty = createBoard().slice(0, rows.length);
  return [...empty, ...kept.map((row) => [...row])];
}

export function isEmpty(board: Board): boolean {
  return board.every((row) => row.every((cell) => cell === 0));
}

// ── Power-ups ───────────────────────────────────────────────────────────────

export function randomPower(): Power {
  return POWERS[Math.floor(Math.random() * POWERS.length)];
}

/** Bloque quitado del tablero, con la posición que ocupaba. */
export type Destroyed = Point & { type: PieceType };

type PowerResult = { board: Board; destroyed: Destroyed[] };

/** Media de las celdas de la pieza, sin redondear. */
export function pieceCenter(piece: Piece): Point {
  const cells = pieceCells(piece);
  return {
    x: cells.reduce((sum, cell) => sum + cell.x, 0) / cells.length,
    y: cells.reduce((sum, cell) => sum + cell.y, 0) / cells.length,
  };
}

/** Quita los bloques que cumplan la condición. Nada cae después. */
function destroyBlocks(
  board: Board,
  matches: (x: number, y: number, type: PieceType) => boolean,
): PowerResult {
  const destroyed: Destroyed[] = [];
  const left = board.map((row, y) =>
    row.map((cell, x) => {
      if (cell === 0 || !matches(x, y, cell)) return cell;
      destroyed.push({ x, y, type: cell });
      return 0;
    }),
  );
  return { board: left, destroyed };
}

/** Cada columna cae y cierra sus huecos. */
function compactColumns(board: Board): Board {
  const compacted = createBoard();
  for (let x = 0; x < COLS; x++) {
    let floor = ROWS - 1;
    for (let y = ROWS - 1; y >= 0; y--) {
      if (board[y][x] !== 0) compacted[floor--][x] = board[y][x];
    }
  }
  return compacted;
}

/** Tipo con más bloques. En caso de empate, el de índice menor. */
function mostCommonType(board: Board): PieceType {
  const counts = new Array<number>(PIECES.length).fill(0);
  for (const cell of board.flat()) if (cell !== 0) counts[cell]++;
  return counts.indexOf(Math.max(...counts)) as PieceType;
}

/**
 * Efecto en el tablero del power-up de una pieza recién fijada. Congelar no lo
 * cambia: su contador es del motor.
 */
export function applyPower(board: Board, piece: Piece): PowerResult {
  switch (piece.power) {
    case "bomb": {
      const center = pieceCenter(piece);
      const cx = Math.round(center.x);
      const cy = Math.round(center.y);
      return destroyBlocks(
        board,
        (x, y) => Math.abs(x - cx) <= 1 && Math.abs(y - cy) <= 1,
      );
    }
    case "ray": {
      const lowest = Math.max(...pieceCells(piece).map(({ y }) => y));
      const filled = board.map((row, y) =>
        row.map((cell) => (y === lowest ? piece.type : cell)),
      );
      return { board: filled, destroyed: [] };
    }
    case "tint": {
      const target = mostCommonType(board);
      const result = destroyBlocks(board, (_x, _y, type) => type === target);
      return { ...result, board: compactColumns(result.board) };
    }
    case "gravity":
      return { board: compactColumns(board), destroyed: [] };
    default:
      return { board, destroyed: [] };
  }
}

// ── Puntuación ──────────────────────────────────────────────────────────────

/**
 * Regla de las 3 esquinas: la T tiene ocupadas al menos 3 de las 4 esquinas de
 * su matriz. Quien llama comprueba que la última acción fue un giro.
 */
export function fillsTCorners(board: Board, piece: Piece): boolean {
  if (piece.type !== T_TYPE) return false;
  const { x, y } = piece;
  const corners = [
    [x, y],
    [x + 2, y],
    [x, y + 2],
    [x + 2, y + 2],
  ];
  return corners.filter(([cx, cy]) => isBlocked(board, cx, cy)).length >= 3;
}

/** Con más líneas de las que cubre la tabla se usa su último valor. */
function scoreFor(table: readonly number[], lines: number): number {
  return table[Math.min(lines, table.length - 1)];
}

export function tSpinPoints(level: number): number {
  return TSPIN_SCORES[0] * level;
}

export type Clear = {
  lines: number;
  tSpin: boolean;
  /** Limpieza difícil justo después de otra difícil. */
  chained: boolean;
  /** El tablero ha quedado vacío. */
  clean: boolean;
  combo: number;
};

/** Puntos de una limpieza. `level` es el nivel anterior a quitar las líneas. */
export function clearPoints(clear: Clear, level: number): number {
  const table = clear.tSpin ? TSPIN_SCORES : LINE_SCORES;
  const chain = clear.chained ? CHAIN_FACTOR : 1;
  const points = Math.round(
    scoreFor(table, clear.lines) * chain * level * clear.combo,
  );
  const bonus = clear.clean
    ? scoreFor(CLEAN_BOARD_SCORES, clear.lines) * level
    : 0;
  return points + bonus;
}

// ── Nivel ───────────────────────────────────────────────────────────────────

export function levelFor(lines: number): number {
  return 1 + Math.floor(lines / LINES_PER_LEVEL);
}

/** Segundos que tarda la pieza en bajar una fila. */
export function dropInterval(level: number): number {
  return Math.max(DROP_MIN, DROP_START - (level - 1) * DROP_STEP);
}
