import {
  BALL_SIZE,
  BALL_SPEED,
  BLOCK_COLS,
  BLOCK_H,
  BLOCK_HITS,
  BLOCK_LEFT,
  BLOCK_ROWS,
  BLOCK_TOP,
  BLOCK_W,
  GRAY_HITS,
  LEVEL_SPEED_STEP,
  MAX_BOUNCE_ANGLE,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  ROW_COLORS,
} from "./constants";

// En todos los tipos, `x` e `y` son la esquina superior izquierda en
// coordenadas del mundo.

export type BlockColor =
  "red" | "yellow" | "cyan" | "magenta" | "hotpink" | "green" | "gray";

/** `hits` son los golpes que le quedan. */
export type Block = { x: number; y: number; color: BlockColor; hits: number };

/** Velocidades en px/s. */
export type Ball = { x: number; y: number; vx: number; vy: number };

export type Explosion = {
  x: number;
  y: number;
  color: BlockColor;
  elapsed: number;
};

/** Estados internos de la fase `playing`. */
export type Stage = "serve" | "rally" | "clearing" | "cleared";

// ── Niveles ─────────────────────────────────────────────────────────────────

/** Color del bloque en esa celda, o `null` si está vacía. */
type Pattern = (row: number, col: number) => BlockColor | null;

const rows: Pattern = (row) => ROW_COLORS[row];

/** Cada fila pierde un bloque por cada lado: 9, 7, 5, 3 y 1. */
const pyramid: Pattern = (row, col) =>
  col >= row && col < BLOCK_COLS - row ? ROW_COLORS[row] : null;

const checker: Pattern = (row, col) =>
  (row + col) % 2 === 0 ? "gray" : ROW_COLORS[row];

const PATTERNS: readonly Pattern[] = [rows, pyramid, checker];

/** Bloques del nivel, por filas y de izquierda a derecha. */
export function buildLevel(level: number): Block[] {
  const pattern = PATTERNS[(level - 1) % PATTERNS.length];
  const blocks: Block[] = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      const color = pattern(row, col);
      if (!color) continue;
      blocks.push({
        x: BLOCK_LEFT + col * BLOCK_W,
        y: BLOCK_TOP + row * BLOCK_H,
        color,
        hits: color === "gray" ? GRAY_HITS : BLOCK_HITS,
      });
    }
  }
  return blocks;
}

/** Velocidad de la pelota en px/s. No tiene tope. */
export function ballSpeed(level: number): number {
  return BALL_SPEED * (1 + LEVEL_SPEED_STEP * (level - 1));
}

// ── Colisión con bloques ────────────────────────────────────────────────────

export type BlockHit = {
  /** Posición del bloque golpeado en la lista recibida. */
  index: number;
  /** El bloque tras el golpe. Con `hits` a 0 está roto. */
  block: Block;
  /** La pelota tras el rebote. */
  ball: Ball;
};

/** Golpea el primer bloque que toca la pelota, o devuelve `null`. */
export function hitBlock(
  ball: Ball,
  blocks: readonly Block[],
): BlockHit | null {
  for (const [index, block] of blocks.entries()) {
    const overlapX =
      Math.min(ball.x + BALL_SIZE, block.x + BLOCK_W) -
      Math.max(ball.x, block.x);
    const overlapY =
      Math.min(ball.y + BALL_SIZE, block.y + BLOCK_H) -
      Math.max(ball.y, block.y);
    if (overlapX <= 0 || overlapY <= 0) continue;

    const hits = block.hits - 1;
    const bounced = { ...ball };
    // El signo sale del lado por el que entra la pelota, así que nunca rebota
    // hacia dentro. Si el bloque sigue en pie, la pelota se saca de él para que
    // el mismo contacto no cuente dos veces.
    if (overlapX < overlapY) {
      const side = ball.x + BALL_SIZE / 2 < block.x + BLOCK_W / 2 ? -1 : 1;
      bounced.vx = side * Math.abs(ball.vx);
      if (hits > 0) bounced.x += side * overlapX;
    } else {
      const side = ball.y + BALL_SIZE / 2 < block.y + BLOCK_H / 2 ? -1 : 1;
      bounced.vy = side * Math.abs(ball.vy);
      if (hits > 0) bounced.y += side * overlapY;
    }

    return { index, block: { ...block, hits }, ball: bounced };
  }
  return null;
}

// ── Paleta ──────────────────────────────────────────────────────────────────

/** Pelota quieta, pegada al centro de la paleta. */
export function ballOnPaddle(paddleX: number): Ball {
  return {
    x: paddleX + (PADDLE_W - BALL_SIZE) / 2,
    y: PADDLE_Y - BALL_SIZE,
    vx: 0,
    vy: 0,
  };
}

/** La paleta solo devuelve la pelota cuando baja. */
export function touchesPaddle(ball: Ball, paddleX: number): boolean {
  return (
    ball.vy > 0 &&
    ball.x < paddleX + PADDLE_W &&
    ball.x + BALL_SIZE > paddleX &&
    ball.y < PADDLE_Y + PADDLE_H &&
    ball.y + BALL_SIZE > PADDLE_Y
  );
}

/**
 * Rebote según el punto de impacto: vertical en el centro y a 60° en los
 * extremos. La pelota queda justo encima de la paleta.
 */
export function bounceOffPaddle(
  ball: Ball,
  paddleX: number,
  speed: number,
): Ball {
  const offset = ball.x + BALL_SIZE / 2 - (paddleX + PADDLE_W / 2);
  const hit = Math.max(-1, Math.min(1, offset / (PADDLE_W / 2)));
  const angle = hit * MAX_BOUNCE_ANGLE;
  return {
    x: ball.x,
    y: PADDLE_Y - BALL_SIZE,
    vx: speed * Math.sin(angle),
    vy: -speed * Math.cos(angle),
  };
}
