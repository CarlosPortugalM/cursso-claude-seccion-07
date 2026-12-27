// ── Mundo y tablero ─────────────────────────────────────────────────────────
export const W = 800;
export const H = 600;

export const COLS = 10;
export const ROWS = 20;
export const CELL = 28;
export const BOARD_X = 260;
export const BOARD_Y = 20;
export const BOARD_W = COLS * CELL;
export const BOARD_H = ROWS * CELL;

// Los paneles se alinean hacia el tablero: el izquierdo termina en LEFT_X y el
// derecho empieza en RIGHT_X.
export const LEFT_X = 236;
export const RIGHT_X = 564;
/** Lado de la rejilla de "SIGUIENTE", en celdas. */
export const NEXT_CELLS = 4;
export const NEXT_Y = 56;

// ── Piezas ──────────────────────────────────────────────────────────────────
/** Matrices por tipo de pieza. El índice 0 no se usa: es la celda vacía. */
export const PIECES = [
  [],
  // I
  [
    [0, 0, 0, 0],
    [1, 1, 1, 1],
    [0, 0, 0, 0],
    [0, 0, 0, 0],
  ],
  // O
  [
    [2, 2],
    [2, 2],
  ],
  // T
  [
    [0, 3, 0],
    [3, 3, 3],
    [0, 0, 0],
  ],
  // S
  [
    [0, 4, 4],
    [4, 4, 0],
    [0, 0, 0],
  ],
  // Z
  [
    [5, 5, 0],
    [0, 5, 5],
    [0, 0, 0],
  ],
  // J
  [
    [6, 0, 0],
    [6, 6, 6],
    [0, 0, 0],
  ],
  // L
  [
    [0, 0, 7],
    [7, 7, 7],
    [0, 0, 0],
  ],
] as const;

export const T_TYPE = 3;

/** Desplazamientos horizontales que se prueban, en orden, al girar. */
export const KICKS = [0, -1, 1, -2, 2] as const;

export const GHOST_ALPHA = 0.2;

// ── Tiempos (segundos) ──────────────────────────────────────────────────────
export const DROP_START = 1;
export const DROP_STEP = 0.09;
export const DROP_MIN = 0.1;

export const SIDE_DELAY = 0.17;
export const SIDE_REPEAT = 0.05;
export const DOWN_REPEAT = 0.05;

export const LOCK_DELAY = 0.5;
export const LOCK_RESETS = 15;

// ── Puntuación ──────────────────────────────────────────────────────────────
export const SOFT_DROP_POINTS = 1;
export const HARD_DROP_POINTS = 2;

// El índice es el número de líneas. Con más líneas de las que cubre una tabla
// (Gravedad y Tinte pueden completar 5 o más) se usa su último valor.
export const LINE_SCORES = [0, 100, 300, 500, 800] as const;
export const TSPIN_SCORES = [400, 800, 1200, 1600] as const;
export const CLEAN_BOARD_SCORES = [0, 800, 1200, 1800, 2000] as const;

export const CHAIN_FACTOR = 1.5;
export const LINES_PER_LEVEL = 10;

// ── Power-ups ───────────────────────────────────────────────────────────────
export const LINES_PER_POWER = 5;
export const POWER_BLOCK_POINTS = 10;
export const FREEZE_TIME = 5;
export const FREEZE_VEIL_ALPHA = 0.12;
/** Duración de un latido de la pieza con power-up. */
export const PULSE_TIME = 0.9;

export const POWERS = ["bomb", "ray", "tint", "gravity", "freeze"] as const;

export const POWER_INFO = {
  bomb: { name: "BOMBA", letter: "B", color: "#ff7700" },
  ray: { name: "RAYO", letter: "R", color: "#f5ff00" },
  tint: { name: "TINTE", letter: "T", color: "#ff006e" },
  gravity: { name: "GRAVEDAD", letter: "G", color: "#d040ff" },
  freeze: { name: "CONGELAR", letter: "C", color: "#00f5ff" },
} as const;

// ── Efectos ─────────────────────────────────────────────────────────────────
export const BANNER_TIME = 1.4;
export const FLASH_TIME = 0.3;
export const FLASH_ALPHA = 0.7;
export const TINT_FADE_TIME = 0.5;

export const PARTICLE_LIFE = 0.9;
export const PARTICLE_SIZE_MIN = 2.8;
export const PARTICLE_SIZE_MAX = 6.5;
export const PARTICLE_VX_MIN = -233;
export const PARTICLE_VX_MAX = 233;
export const PARTICLE_VY_MIN = -513;
export const PARTICLE_VY_MAX = -93;
export const PARTICLE_GRAVITY = 1493;

/** Amplitud en píxeles y duración en segundos. */
export const SHAKES = {
  clean: { amplitude: 8, time: 0.5 },
  hard: { amplitude: 5, time: 0.3 },
  bomb: { amplitude: 9, time: 0.45 },
  gravity: { amplitude: 4, time: 0.3 },
  ray: { amplitude: 3, time: 0.2 },
} as const;

// Sacudida por combo: 2 + min(combo, 6) × 0,5 px, desde combo 3.
export const COMBO_SHAKE_FROM = 3;
export const COMBO_SHAKE_BASE = 2;
export const COMBO_SHAKE_STEP = 0.5;
export const COMBO_SHAKE_MAX = 6;
export const COMBO_SHAKE_TIME = 0.2;

export const GLOW = 8;

// ── Paleta ──────────────────────────────────────────────────────────────────
/**
 * Repite los hex de los tokens de `app/globals.css`, porque el canvas no lee
 * variables CSS. El azul, el violeta, el naranja y la rejilla son propios del
 * juego. `pieces` se indexa por tipo de pieza; el 0 no se usa.
 */
export const PALETTE = {
  background: "#000",
  grid: "#0d1420",
  border: "#00f5ff",
  label: "#8a8fb5",
  value: "#e6e9ff",
  flash: "#fff",
  freeze: "#00f5ff",
  // Rótulos
  chain: "#ff7700",
  combo: "#f5ff00",
  clean: "#ff006e",
  pieces: [
    "",
    "#00f5ff", // I
    "#f5ff00", // O
    "#d040ff", // T
    "#00ff88", // S
    "#ff006e", // Z
    "#3d7bff", // J
    "#ff7700", // L
  ],
} as const;
