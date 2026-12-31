import {
  BALL_SIZE,
  BLOCK_H,
  BLOCK_W,
  DAMAGED_ALPHA,
  EXPLOSION_FRAMES,
  EXPLOSION_SPRITES,
  EXPLOSION_TIME,
  GRAY_HITS,
  PADDLE_H,
  PADDLE_W,
  PADDLE_Y,
  SPRITES,
} from "./constants";
import type { Ball, Block, Explosion } from "./entities";
import type { Look, Paint } from "./skins";

const SHEET_URL = "/games/bloque-buster/spritesheet-breakout.png";

type Clip = { sx: number; sy: number; sw: number; sh: number };

// ── Dibujo sin sprites ──────────────────────────────────────────────────────

/** Rectángulo con trazo interior, para que no exceda su tamaño de impacto. */
function outlineRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  paint: Paint,
  look: Look,
): void {
  const inset = look.lineWidth / 2;
  ctx.beginPath();
  ctx.roundRect(x + inset, y + inset, w - inset * 2, h - inset * 2, 2);
  ctx.fillStyle = paint.fill;
  ctx.fill();
  ctx.strokeStyle = paint.stroke;
  ctx.lineWidth = look.lineWidth;
  ctx.stroke();
}

/** Bloque macizo con la sombra debajo. */
function solidRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  shade: number,
  paint: Paint,
): void {
  ctx.fillStyle = paint.stroke;
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = paint.fill;
  ctx.fillRect(x, y, w, h - shade);
}

/**
 * Marco y grieta de un bloque gris con un golpe. Se distingue del entero por la
 * forma, no solo por el tono.
 */
function drawDamage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  look: Look,
): void {
  const line = look.style === "solid" ? 3 : 2;
  ctx.strokeStyle = look.damaged;
  ctx.fillStyle = look.damaged;
  ctx.lineWidth = line;
  ctx.strokeRect(
    x + 1 + line / 2,
    y + 1 + line / 2,
    BLOCK_W - 2 - line,
    BLOCK_H - 2 - line,
  );
  if (look.style === "solid") {
    for (const [dx, dy] of [
      [16, 4],
      [20, 8],
      [24, 12],
      [20, 16],
    ]) {
      ctx.fillRect(x + dx, y + dy, 8, 4);
    }
    return;
  }
  ctx.beginPath();
  ctx.moveTo(x + 18, y + 2);
  ctx.lineTo(x + 26, y + 9);
  ctx.lineTo(x + 20, y + 14);
  ctx.lineTo(x + 28, y + BLOCK_H - 2);
  ctx.moveTo(x + 26, y + 9);
  ctx.lineTo(x + 34, y + 6);
  ctx.stroke();
}

/** El gris intacto lleva una marca propia: vale más y aguanta dos golpes. */
function drawPlainBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: Block["color"],
  look: Look,
): void {
  const paint = look.blocks[color];
  if (look.style === "solid") {
    solidRect(ctx, x + 1, y + 1, BLOCK_W - 2, BLOCK_H - 2, 4, paint);
    if (color !== "gray") return;
    ctx.fillStyle = paint.stroke;
    for (const dx of [6, BLOCK_W - 10]) {
      ctx.fillRect(x + dx, y + 5, 4, 4);
      ctx.fillRect(x + dx, y + 12, 4, 4);
    }
    return;
  }

  if (look.glow > 0) {
    // Halo barato: `shadowBlur` en 54 bloques por frame sería lento.
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = paint.stroke;
    ctx.lineWidth = 5;
    ctx.strokeRect(x + 3, y + 3, BLOCK_W - 6, BLOCK_H - 6);
    ctx.globalAlpha = 1;
  }
  outlineRect(ctx, x + 2, y + 2, BLOCK_W - 4, BLOCK_H - 4, paint, look);
  if (color === "gray") {
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 8, y + 8, BLOCK_W - 16, BLOCK_H - 16);
  }
}

/** Sin sprites, el bloque se abre y se apaga, o se parte en trozos macizos. */
function drawPlainExplosion(
  ctx: CanvasRenderingContext2D,
  { x, y, color, elapsed }: Explosion,
  look: Look,
): void {
  const progress = Math.min(1, elapsed / EXPLOSION_TIME);
  const paint = look.blocks[color];
  if (look.style === "solid") {
    const size = Math.ceil((1 - progress) * 5) * 2;
    ctx.fillStyle = paint.fill;
    for (let i = 0; i < 8; i++) {
      const cx = x + 6 + (i % 4) * 12;
      const cy = y + (i < 4 ? 6 : 18);
      ctx.fillRect(cx - size / 2, cy - size / 2, size, size);
    }
    return;
  }
  const grow = progress * 6;
  ctx.globalAlpha = 1 - progress;
  outlineRect(
    ctx,
    x - grow,
    y - grow,
    BLOCK_W + grow * 2,
    BLOCK_H + grow * 2,
    paint,
    look,
  );
  ctx.globalAlpha = 1;
}

// ── Dibujo ──────────────────────────────────────────────────────────────────

/**
 * Dibuja los objetos con el estilo de la skin. En `sprites`, mientras la hoja
 * no está lista, o si falla, cada elemento es un rectángulo plano y no hay
 * explosiones.
 */
export function createSprites(onReady: () => void) {
  let sheet: HTMLImageElement | null = null;
  let ready = false;

  /** Pide la imagen la primera vez. Después no hace nada. */
  function load(): void {
    if (sheet) return;
    sheet = new Image();
    sheet.onload = () => {
      ready = true;
      onReady();
    };
    sheet.src = SHEET_URL;
  }

  function drawClip(
    ctx: CanvasRenderingContext2D,
    clip: Clip,
    fallback: string,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    if (sheet && ready) {
      ctx.drawImage(sheet, clip.sx, clip.sy, clip.sw, clip.sh, x, y, w, h);
      return;
    }
    ctx.fillStyle = fallback;
    ctx.fillRect(x, y, w, h);
  }

  function drawBlock(
    ctx: CanvasRenderingContext2D,
    block: Block,
    look: Look,
  ): void {
    const { x, y, color, hits } = block;
    const damaged = color === "gray" && hits < GRAY_HITS;
    if (look.style === "sprites") {
      const clip = SPRITES.blocks[color];
      ctx.globalAlpha = damaged ? DAMAGED_ALPHA : 1;
      drawClip(ctx, clip, look.blocks[color].fill, x, y, BLOCK_W, BLOCK_H);
      ctx.globalAlpha = 1;
    } else if (!damaged) {
      drawPlainBlock(ctx, x, y, color, look);
    }
    if (damaged) drawDamage(ctx, x, y, look);
  }

  function drawExplosion(
    ctx: CanvasRenderingContext2D,
    explosion: Explosion,
    look: Look,
  ): void {
    if (look.style !== "sprites") {
      drawPlainExplosion(ctx, explosion, look);
      return;
    }
    if (!sheet || !ready) return;
    const { x, y, color, elapsed } = explosion;
    const { sx, sy, sw, sh } = EXPLOSION_SPRITES[color];
    const frame = Math.min(
      EXPLOSION_FRAMES - 1,
      Math.floor((elapsed / EXPLOSION_TIME) * EXPLOSION_FRAMES),
    );
    ctx.drawImage(sheet, sx + frame * sw, sy, sw, sh, x, y, BLOCK_W, BLOCK_H);
  }

  function drawPaddle(
    ctx: CanvasRenderingContext2D,
    x: number,
    look: Look,
  ): void {
    const { paddle } = look;
    if (look.style === "solid") {
      solidRect(ctx, x, PADDLE_Y, PADDLE_W, PADDLE_H, 3, paddle);
      return;
    }
    if (look.style === "outline") {
      ctx.shadowBlur = look.glow;
      ctx.shadowColor = paddle.stroke;
      outlineRect(ctx, x, PADDLE_Y, PADDLE_W, PADDLE_H, paddle, look);
      ctx.shadowBlur = 0;
      return;
    }
    // El contorno del sprite se pierde al reducirlo: se refuerza por fuera.
    ctx.fillStyle = paddle.stroke;
    ctx.fillRect(x, PADDLE_Y - 1, PADDLE_W, PADDLE_H + 2);
    const clip = SPRITES.paddle;
    drawClip(ctx, clip, paddle.fill, x, PADDLE_Y, PADDLE_W, PADDLE_H);
  }

  function drawBall(
    ctx: CanvasRenderingContext2D,
    { x, y }: Ball,
    look: Look,
  ): void {
    const { ball } = look;
    if (look.style === "solid") {
      ctx.fillStyle = ball.fill;
      ctx.fillRect(x, y, BALL_SIZE, BALL_SIZE);
      return;
    }
    const radius = BALL_SIZE / 2;
    const sprites = look.style === "sprites";
    ctx.fillStyle = sprites ? ball.stroke : ball.fill;
    ctx.shadowBlur = look.glow;
    ctx.shadowColor = ball.stroke;
    ctx.beginPath();
    ctx.arc(x + radius, y + radius, radius + (sprites ? 1 : 0), 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    if (sprites) {
      drawClip(ctx, SPRITES.ball, ball.fill, x, y, BALL_SIZE, BALL_SIZE);
    }
  }

  return { load, drawBlock, drawExplosion, drawPaddle, drawBall };
}
