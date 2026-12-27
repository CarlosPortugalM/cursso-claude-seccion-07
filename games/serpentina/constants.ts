// ── Mundo y tablero ─────────────────────────────────────────────────────────
export const W = 800;
export const H = 600;

export const CELL = 40;
export const COLS = 20;
export const ROWS = 15;

// ── Serpiente ───────────────────────────────────────────────────────────────
export const START_LENGTH = 3;
/** Celda inicial de la cabeza. El cuerpo queda a su izquierda. */
export const START_COL = 9;
export const START_ROW = 7;
/** Al llegar a esta longitud, el tablero está lleno y termina la partida. */
export const MAX_LENGTH = COLS * ROWS;
export const MAX_QUEUED_TURNS = 2;

export const SEGMENT_SIZE = 36;
export const EYE_SIZE = 6;
/** Distancia del centro de la cabeza a los ojos, hacia delante y a cada lado. */
export const EYE_FORWARD = 10;
export const EYE_SIDE = 9;
export const BODY_ALPHA = 0.75;

// ── Vidas ───────────────────────────────────────────────────────────────────
export const START_LIVES = 3;
/** Segundos que se ve la mordida antes de reaparecer. */
export const BITE_TIME = 0.8;
/** Segundos quieta en la salida, para reaccionar antes de avanzar. */
export const RESPAWN_TIME = 1;

// ── Velocidad y nivel ───────────────────────────────────────────────────────
/** Segundos por celda en el nivel 1. */
export const START_INTERVAL = 0.22;
/** Segundos que se restan en cada nivel. */
export const INTERVAL_STEP = 0.015;
export const MIN_INTERVAL = 0.06;
/** Frutas normales por nivel. */
export const FRUITS_PER_LEVEL = 5;

// ── Frutas ──────────────────────────────────────────────────────────────────
export const FRUIT_POINTS = 10;
export const BONUS_POINTS = 50;
/** Frutas normales entre una fruta extra y la siguiente. */
export const FRUITS_PER_BONUS = 5;

/** Duración de la fruta extra, en segundos. */
export const BONUS_TIME = 6;
/** Segundos finales en los que la fruta extra parpadea. */
export const BONUS_BLINK_TIME = 2;
/** Segundos que dura cada fase del parpadeo, visible u oculta. */
export const BONUS_BLINK_STEP = 0.2;

/** Dibujos distintos en cada estilo de fruta. */
export const FRUIT_COUNT = 22;
/** Radio del círculo que sustituye a la fruta si no hay imagen. */
export const FALLBACK_RADIUS = 12;
export const BONUS_FRAME = 2;

export const GLOW = 8;

// ── Selector de estilo ──────────────────────────────────────────────────────
/** Franja que se dibuja sobre el tablero antes de empezar. */
export const SELECTOR = {
  x: 160,
  y: 440,
  w: 480,
  h: 140,
  textY: 470,
  /** Centro de la primera fruta y separación entre centros. */
  fruitX: 204,
  fruitY: 530,
  fruitGap: 56,
  fruitCount: 8,
  /** Tamaño de las frutas respecto al del tablero. */
  fruitScale: 1.5,
} as const;

// ── Paleta de colores ───────────────────────────────────────────────────────
/**
 * Repite los hex de los tokens de `app/globals.css`, porque el canvas no lee
 * variables CSS.
 */
export const PALETTE = {
  background: "#0a0a0f",
  grid: "rgba(0, 245, 255, 0.06)",
  snake: "#00ff88",
  eyes: "#0a0a0f",
  bitten: "#ff006e",
  bonusFrame: "#f5ff00",
  text: "#ffffff",
  fruit: "#ff006e",
  bonusFruit: "#f5ff00",
} as const;
