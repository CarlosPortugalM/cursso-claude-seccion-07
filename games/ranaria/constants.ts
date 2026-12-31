import type { Lane } from "./entities";

// ── Mundo y mapa ────────────────────────────────────────────────────────────
export const W = 800;
export const H = 600;

export const CELL = 40;
export const COLS = 16;
export const ROWS = 14;
export const MAP_W = COLS * CELL;
export const MAP_H = ROWS * CELL;
/** Borde izquierdo del mapa en el mundo. Las demás X son relativas al mapa. */
export const MAP_X = (W - MAP_W) / 2;

/** Zona visible en vertical: el mapa y la barra de tiempo. */
export const NARROW_VIEW = { x: MAP_X, y: 0, w: MAP_W, h: H } as const;

// ── Filas ───────────────────────────────────────────────────────────────────
export const GOAL_ROW = 0;
export const RIVER_TOP = 1;
export const RIVER_BOTTOM = 6;
export const MEDIAN_ROW = 7;
export const ROAD_TOP = 8;
export const ROAD_BOTTOM = 12;
export const START_ROW = 13;

// ── Rana ────────────────────────────────────────────────────────────────────
/** Centro de la columna 7. */
export const START_X = 300;
export const HOP_TIME = 0.12;
/** Límites del centro de la rana al saltar hacia los lados. */
export const MIN_X = CELL / 2;
export const MAX_X = MAP_W - CELL / 2;

// ── Colisiones ──────────────────────────────────────────────────────────────
/** Media caja de la rana frente a los vehículos. */
export const FROG_HALF = 12;
/** Margen a cada lado de un tronco o de un grupo de tortugas. */
export const SUPPORT_MARGIN = 8;

// ── Metas ───────────────────────────────────────────────────────────────────
/** Centro de cada boca. */
export const BAYS: readonly number[] = [80, 200, 320, 440, 560];
/** Distancia máxima al centro para entrar en una boca. También es su medio ancho. */
export const BAY_HALF = 40;

// ── Tortugas ────────────────────────────────────────────────────────────────
export const DIVE_CYCLE = 4.5;
export const DIVE_VISIBLE = 3;
/** Segundos finales de la parte visible en los que el grupo parpadea. */
export const DIVE_WARNING = 0.6;
/** Segundos que dura cada fase del parpadeo. */
export const DIVE_BLINK_STEP = 0.1;

// ── Vidas, esperas y nivel ──────────────────────────────────────────────────
export const START_LIVES = 3;
export const ARRIVED_TIME = 0.4;
export const DEAD_TIME = 0.8;

/** Aumento de velocidad por nivel, sobre la del nivel 1. */
export const SPEED_STEP = 0.15;
export const MAX_SPEED_FACTOR = 2;
/** Segundos por travesía en el nivel 1. Se resta uno por nivel. */
export const START_TIME = 15;
export const MIN_TIME = 10;

// ── Puntos ──────────────────────────────────────────────────────────────────
export const ROW_POINTS = 10;
export const BAY_POINTS = 50;
export const SECOND_POINTS = 10;
export const ROUND_POINTS = 200;

// ── Carriles ────────────────────────────────────────────────────────────────
/** Desfase inicial de cada carril, por número de fila. */
export const LANE_OFFSET = 40;

/** `speed` en px/s en el nivel 1. `spacing` va de borde izquierdo a borde izquierdo. */
export const LANES: readonly Readonly<Lane>[] = [
  // Río
  {
    row: 1,
    kind: "log",
    dir: 1,
    speed: 80,
    length: 160,
    spacing: 280,
    count: 3,
  },
  {
    row: 2,
    kind: "log",
    dir: -1,
    speed: 110,
    length: 120,
    spacing: 260,
    count: 3,
  },
  {
    row: 3,
    kind: "turtle",
    dir: 1,
    speed: 90,
    length: 80,
    spacing: 200,
    count: 4,
  },
  {
    row: 4,
    kind: "log",
    dir: -1,
    speed: 100,
    length: 160,
    spacing: 280,
    count: 3,
  },
  {
    row: 5,
    kind: "log",
    dir: 1,
    speed: 60,
    length: 120,
    spacing: 260,
    count: 3,
  },
  {
    row: 6,
    kind: "turtle",
    dir: -1,
    speed: 70,
    length: 120,
    spacing: 260,
    count: 3,
  },
  // Autopista
  {
    row: 8,
    kind: "car",
    dir: -1,
    speed: 240,
    length: 40,
    spacing: 360,
    count: 2,
  },
  {
    row: 9,
    kind: "car",
    dir: 1,
    speed: 180,
    length: 80,
    spacing: 280,
    count: 3,
  },
  {
    row: 10,
    kind: "truck",
    dir: -1,
    speed: 100,
    length: 120,
    spacing: 280,
    count: 3,
  },
  {
    row: 11,
    kind: "car",
    dir: 1,
    speed: 120,
    length: 40,
    spacing: 240,
    count: 3,
  },
  {
    row: 12,
    kind: "car",
    dir: -1,
    speed: 90,
    length: 40,
    spacing: 240,
    count: 3,
  },
];

// ── Dibujo ──────────────────────────────────────────────────────────────────
/** Cuerpo de la rana mirando hacia arriba. */
export const FROG_W = 28;
export const FROG_H = 24;
export const VEHICLE_H = 28;
export const LOG_H = 30;
export const SHELL_SIZE = 30;
export const GLOW = 8;

/** Barra de tiempo, en coordenadas del mundo. */
export const TIME_BAR = { textX: 100, x: 220, y: 572, w: 440, h: 16 } as const;
/** Fracción de tiempo por debajo de la cual la barra cambia de color. */
export const TIME_MEDIUM = 0.5;
export const TIME_LOW = 0.25;

// ── Colores ─────────────────────────────────────────────────────────────────
// Repite los tokens de `app/globals.css`: el canvas no lee variables CSS.
export const PALETTE = {
  background: "#0a0a0f", // --bg
  laneLine: "#8a8fb5",
  safe: "#0d2a1c",
  water: "#001f2a",
  frog: "#00ff88",
  eye: "#ffffff",
  pupil: "#0a0a0f",
  deadFrog: "#8a8fb5",
  deadCross: "#ffffff",
  carMagenta: "#ff006e",
  carYellow: "#f5ff00",
  carCyan: "#00f5ff",
  truck: "#d040ff",
  wheel: "#8a8fb5",
  log: "#ff7700",
  turtle: "#00f5ff",
  lily: "#00ff88",
  timeHigh: "#00ff88",
  timeMedium: "#f5ff00",
  timeLow: "#ff006e",
  text: "#e6e9ff", // --ink
} as const;
