import {
  BANNER_TIME,
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  FLASH_ALPHA,
  FLASH_TIME,
  PALETTE,
  PARTICLE_GRAVITY,
  PARTICLE_LIFE,
  PARTICLE_SIZE_MAX,
  PARTICLE_SIZE_MIN,
  PARTICLE_VX_MAX,
  PARTICLE_VX_MIN,
  PARTICLE_VY_MAX,
  PARTICLE_VY_MIN,
  TINT_FADE_TIME,
} from "./constants";
import type { Point } from "./entities";

// ── Tipos ───────────────────────────────────────────────────────────────────

/** Bloque eliminado, con el color que tenía al desaparecer. */
export type ColoredBlock = Point & { color: string };
export type BannerLine = { text: string; color: string; size: number };

// `age` son los segundos transcurridos desde que empezó el efecto.
type Flash = { row: number; age: number };
type Fade = ColoredBlock & { age: number };
type Particle = ColoredBlock & {
  vx: number;
  vy: number;
  size: number;
  age: number;
};
type Banner = { lines: BannerLine[]; age: number };
type Shake = { amplitude: number; time: number; age: number };

// Animación del rótulo: aparece creciendo, sube un poco y se desvanece.
const BANNER_POP_TIME = 0.12;
const BANNER_FADE_FROM = 0.7;
const BANNER_RISE = 30;
const BANNER_LINE_GAP = 6;

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** Suma `dt` a la edad de cada efecto y quita los que han terminado. */
function advance<T extends { age: number }>(
  items: T[],
  dt: number,
  life: number,
): T[] {
  return items
    .map((item) => ({ ...item, age: item.age + dt }))
    .filter((item) => item.age < life);
}

/** Texto con contorno negro, para que se lea encima de los bloques. */
export function drawOutlinedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string,
): void {
  ctx.lineWidth = 6;
  ctx.lineJoin = "round";
  ctx.strokeStyle = PALETTE.background;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ── Efectos ─────────────────────────────────────────────────────────────────

/** Efectos visuales de una partida. Solo avanzan al llamar a `update`. */
export function createEffects() {
  let flashes: Flash[] = [];
  let fades: Fade[] = [];
  let particles: Particle[] = [];
  let banner: Banner | null = null;
  let shake: Shake | null = null;
  let offset: Point = { x: 0, y: 0 };

  function clear(): void {
    flashes = [];
    fades = [];
    particles = [];
    banner = null;
    shake = null;
    offset = { x: 0, y: 0 };
  }

  function flashRows(rows: number[]): void {
    flashes.push(...rows.map((row) => ({ row, age: 0 })));
  }

  function fadeBlocks(blocks: ColoredBlock[]): void {
    fades.push(...blocks.map((block) => ({ ...block, age: 0 })));
  }

  /** Cada bloque suelta una partícula de su color desde su centro. */
  function burst(blocks: ColoredBlock[]): void {
    for (const { x, y, color } of blocks) {
      particles.push({
        x: BOARD_X + (x + 0.5) * CELL,
        y: BOARD_Y + (y + 0.5) * CELL,
        color,
        vx: rand(PARTICLE_VX_MIN, PARTICLE_VX_MAX),
        vy: rand(PARTICLE_VY_MIN, PARTICLE_VY_MAX),
        size: rand(PARTICLE_SIZE_MIN, PARTICLE_SIZE_MAX),
        age: 0,
      });
    }
  }

  /** Sustituye a la sacudida anterior. */
  function startShake(amplitude: number, time: number): void {
    shake = { amplitude, time, age: 0 };
  }

  /** Sustituye al rótulo anterior. Sin renglones no hace nada. */
  function showBanner(lines: BannerLine[]): void {
    if (lines.length > 0) banner = { lines, age: 0 };
  }

  function updateShake(dt: number): void {
    offset = { x: 0, y: 0 };
    if (!shake) return;
    shake.age += dt;
    if (shake.age >= shake.time) {
      shake = null;
      return;
    }
    const amplitude = shake.amplitude * (1 - shake.age / shake.time);
    offset = {
      x: rand(-amplitude, amplitude),
      y: rand(-amplitude, amplitude),
    };
  }

  function update(dt: number): void {
    flashes = advance(flashes, dt, FLASH_TIME);
    fades = advance(fades, dt, TINT_FADE_TIME);
    particles = advance(particles, dt, PARTICLE_LIFE);
    if (banner) {
      banner.age += dt;
      if (banner.age >= BANNER_TIME) banner = null;
    }
    updateShake(dt);
  }

  /** Destellos, desvanecidos y partículas, recortados al tablero. */
  function drawBlocks(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.beginPath();
    ctx.rect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.clip();

    for (const { x, y, color, age } of fades) {
      ctx.globalAlpha = 1 - age / TINT_FADE_TIME;
      ctx.fillStyle = color;
      ctx.fillRect(
        BOARD_X + x * CELL + 1,
        BOARD_Y + y * CELL + 1,
        CELL - 2,
        CELL - 2,
      );
    }

    ctx.fillStyle = PALETTE.flash;
    for (const { row, age } of flashes) {
      ctx.globalAlpha = FLASH_ALPHA * (1 - age / FLASH_TIME);
      ctx.fillRect(BOARD_X, BOARD_Y + row * CELL, BOARD_W, CELL);
    }

    for (const { x, y, vx, vy, size, color, age } of particles) {
      ctx.globalAlpha = 1 - age / PARTICLE_LIFE;
      ctx.fillStyle = color;
      ctx.fillRect(
        x + vx * age - size / 2,
        y + vy * age + (PARTICLE_GRAVITY * age * age) / 2 - size / 2,
        size,
        size,
      );
    }
    ctx.restore();
  }

  function drawBanner(ctx: CanvasRenderingContext2D): void {
    if (!banner) return;
    const progress = banner.age / BANNER_TIME;
    const scale = 0.6 + 0.4 * Math.min(1, banner.age / BANNER_POP_TIME);
    const height = banner.lines.reduce(
      (sum, line) => sum + line.size + BANNER_LINE_GAP,
      0,
    );
    let y = BOARD_Y + BOARD_H * 0.4 - height / 2 - progress * BANNER_RISE;

    ctx.save();
    ctx.globalAlpha = Math.min(1, (1 - progress) / (1 - BANNER_FADE_FROM));
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const { text, color, size } of banner.lines) {
      const lineHeight = size + BANNER_LINE_GAP;
      ctx.font = `bold ${Math.round(size * scale)}px monospace`;
      const centerX = BOARD_X + BOARD_W / 2;
      drawOutlinedText(ctx, text, centerX, y + lineHeight / 2, color);
      y += lineHeight;
    }
    ctx.restore();
  }

  return {
    clear,
    flashRows,
    fadeBlocks,
    burst,
    startShake,
    showBanner,
    update,
    drawBlocks,
    drawBanner,
    /** Desplazamiento actual del tablero, en píxeles. */
    shakeOffset: (): Point => offset,
  };
}
