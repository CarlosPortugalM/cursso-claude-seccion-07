// ── Mundo y campo ───────────────────────────────────────────────────────────
export const W = 800;
export const H = 600;

export const FIELD_X = 160;
export const FIELD_W = 480;
export const FIELD_RIGHT = FIELD_X + FIELD_W;
export const BORDER = 2;

// Los textos se alinean hacia el campo: los del lateral izquierdo terminan en
// LEFT_X y los del derecho empiezan en RIGHT_X.
export const LEFT_X = 144;
export const RIGHT_X = 656;

// ── Bloques ─────────────────────────────────────────────────────────────────
export const BLOCK_W = 48;
export const BLOCK_H = 24;
export const BLOCK_COLS = 9;
export const BLOCK_ROWS = 6;
/** Esquina superior izquierda del primer bloque. */
export const BLOCK_LEFT = 184;
export const BLOCK_TOP = 20;

/** Color de cada fila, de arriba abajo. */
export const ROW_COLORS = [
  "red",
  "yellow",
  "cyan",
  "magenta",
  "hotpink",
  "green",
] as const;

export const BLOCK_HITS = 1;
export const GRAY_HITS = 2;
/** Opacidad de un bloque gris con un golpe. */
export const DAMAGED_ALPHA = 0.5;

// ── Paleta ──────────────────────────────────────────────────────────────────
export const PADDLE_W = 104;
export const PADDLE_H = 9;
export const PADDLE_Y = 560;
/** Borde izquierdo inicial: centrada en el campo. */
export const PADDLE_START_X = 348;
/** px/s con teclado. */
export const PADDLE_SPEED = 480;

// ── Pelota ──────────────────────────────────────────────────────────────────
export const BALL_SIZE = 12;
/** px/s en el nivel 1. */
export const BALL_SPEED = 360;
/** Aumento por nivel, como fracción de la velocidad inicial. */
export const LEVEL_SPEED_STEP = 0.1;
/** 60° medidos desde la vertical. */
export const MAX_BOUNCE_ANGLE = Math.PI / 3;
/** Avance máximo de la pelota en cada paso, en px. */
export const MAX_STEP = 6;

// ── Partida ─────────────────────────────────────────────────────────────────
export const START_LIVES = 3;
export const BLOCK_POINTS = 10;
export const GRAY_POINTS = 20;

/** Duración total de la explosión, en segundos. */
export const EXPLOSION_TIME = 0.15;

export const SOUND_VOLUME = 0.5;

// ── Sprites ─────────────────────────────────────────────────────────────────
/** Recortes de la hoja de sprites, en píxeles de la imagen. */
export const SPRITES = {
  paddle: { sx: 32, sy: 112, sw: 162, sh: 14 },
  ball: { sx: 32, sy: 32, sw: 16, sh: 16 },
  blocks: {
    red: { sx: 32, sy: 176, sw: 32, sh: 16 },
    yellow: { sx: 32, sy: 240, sw: 32, sh: 16 },
    cyan: { sx: 32, sy: 192, sw: 32, sh: 16 },
    magenta: { sx: 32, sy: 224, sw: 32, sh: 16 },
    hotpink: { sx: 32, sy: 256, sw: 32, sh: 16 },
    green: { sx: 32, sy: 208, sw: 32, sh: 16 },
    gray: { sx: 32, sy: 288, sw: 32, sh: 16 },
  },
} as const;

/**
 * Los 4 frames de cada explosión están seguidos en horizontal: el frame `i`
 * empieza en `sx + i × sw`. El gris usa los de `red`.
 */
export const EXPLOSION_FRAMES = 4;
export const EXPLOSION_SPRITES = {
  red: { sx: 256, sy: 176, sw: 32, sh: 16 },
  yellow: { sx: 256, sy: 240, sw: 32, sh: 16 },
  cyan: { sx: 256, sy: 192, sw: 32, sh: 16 },
  magenta: { sx: 256, sy: 224, sw: 32, sh: 16 },
  hotpink: { sx: 256, sy: 256, sw: 32, sh: 16 },
  green: { sx: 256, sy: 208, sw: 32, sh: 16 },
  gray: { sx: 256, sy: 176, sw: 32, sh: 16 },
} as const;

// ── Paleta de colores ───────────────────────────────────────────────────────
/**
 * Repite los hex de los tokens de `app/globals.css`, porque el canvas no lee
 * variables CSS. El rojo, el violeta y el naranja son propios del juego.
 * `blocks`, `paddle` y `ball` solo se ven mientras no hay hoja de sprites.
 */
export const PALETTE = {
  background: "#000",
  border: "#00f5ff",
  label: "#8a8fb5",
  value: "#e6e9ff",
  notice: "#f5ff00",
  veil: "rgba(0, 0, 0, 0.7)",
  paddle: "#e6e9ff",
  ball: "#e6e9ff",
  blocks: {
    red: "#ff4d5e",
    yellow: "#f5ff00",
    cyan: "#00f5ff",
    magenta: "#d040ff",
    hotpink: "#ff7700",
    green: "#00ff88",
    gray: "#8a8fb5",
  },
} as const;
