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
  PALETTE,
  SPRITES,
} from "./constants";
import type { Ball, Block, Explosion } from "./entities";

const SHEET_URL = "/games/bloque-buster/spritesheet-breakout.png";

type Clip = { sx: number; sy: number; sw: number; sh: number };

/**
 * Dibujo con la hoja de sprites. Mientras no está lista, o si falla, cada
 * elemento es un rectángulo plano y no hay explosiones.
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

  function drawBlock(ctx: CanvasRenderingContext2D, block: Block): void {
    const { x, y, color, hits } = block;
    const damaged = color === "gray" && hits < GRAY_HITS;
    ctx.globalAlpha = damaged ? DAMAGED_ALPHA : 1;
    const clip = SPRITES.blocks[color];
    drawClip(ctx, clip, PALETTE.blocks[color], x, y, BLOCK_W, BLOCK_H);
    ctx.globalAlpha = 1;
  }

  function drawExplosion(
    ctx: CanvasRenderingContext2D,
    explosion: Explosion,
  ): void {
    if (!sheet || !ready) return;
    const { x, y, color, elapsed } = explosion;
    const { sx, sy, sw, sh } = EXPLOSION_SPRITES[color];
    const frame = Math.min(
      EXPLOSION_FRAMES - 1,
      Math.floor((elapsed / EXPLOSION_TIME) * EXPLOSION_FRAMES),
    );
    ctx.drawImage(sheet, sx + frame * sw, sy, sw, sh, x, y, BLOCK_W, BLOCK_H);
  }

  function drawPaddle(ctx: CanvasRenderingContext2D, x: number): void {
    const { paddle } = SPRITES;
    drawClip(ctx, paddle, PALETTE.paddle, x, PADDLE_Y, PADDLE_W, PADDLE_H);
  }

  function drawBall(ctx: CanvasRenderingContext2D, { x, y }: Ball): void {
    drawClip(ctx, SPRITES.ball, PALETTE.ball, x, y, BALL_SIZE, BALL_SIZE);
  }

  return { load, drawBlock, drawExplosion, drawPaddle, drawBall };
}
