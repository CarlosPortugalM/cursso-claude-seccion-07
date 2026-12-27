import type { CreateEngine, EnginePhase, EngineState } from "../types";
import {
  BALL_SIZE,
  BLOCK_H,
  BLOCK_W,
  BORDER,
  DAMAGED_ALPHA,
  FIELD_RIGHT,
  FIELD_W,
  FIELD_X,
  GRAY_HITS,
  H,
  PADDLE_H,
  PADDLE_SPEED,
  PADDLE_START_X,
  PADDLE_W,
  PADDLE_Y,
  PALETTE,
  START_LIVES,
  W,
} from "./constants";
import { ballOnPaddle, buildLevel } from "./entities";
import type { Ball, Block } from "./entities";

const INITIAL_STATE: EngineState = {
  phase: "ready",
  score: 0,
  lives: START_LIVES,
  level: 1,
};

// Teclas que harían scroll en la página.
const SCROLL_KEYS: readonly string[] = [
  "Space",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
];

const LEFT_KEYS: readonly string[] = ["ArrowLeft", "KeyA"];
const RIGHT_KEYS: readonly string[] = ["ArrowRight", "KeyD"];

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  );
}

export const createBloqueBusterEngine: CreateEngine = (callbacks) => {
  // Partida
  let phase: EnginePhase = "ready";
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  let blocks: Block[] = buildLevel(1);
  let paddleX = PADDLE_START_X;
  let ball: Ball = ballOnPaddle(PADDLE_START_X);
  let lastEmitted = INITIAL_STATE;

  // Entrada
  const heldKeys = new Set<string>();

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let needsRedraw = false;

  function resetGame(): void {
    score = 0;
    lives = START_LIVES;
    level = 1;
    blocks = buildLevel(level);
    paddleX = PADDLE_START_X;
    ball = ballOnPaddle(paddleX);
  }

  function emit(): void {
    const state: EngineState = { phase, score, lives, level };
    if (
      state.phase === lastEmitted.phase &&
      state.score === lastEmitted.score &&
      state.lives === lastEmitted.lives &&
      state.level === lastEmitted.level
    ) {
      return;
    }
    lastEmitted = state;
    callbacks.onState(state);
  }

  // ── Reglas ────────────────────────────────────────────────────────────────

  function movePaddleTo(x: number): void {
    paddleX = Math.max(FIELD_X, Math.min(FIELD_RIGHT - PADDLE_W, x));
  }

  function updatePaddle(dt: number): void {
    const left = LEFT_KEYS.some((code) => heldKeys.has(code));
    const right = RIGHT_KEYS.some((code) => heldKeys.has(code));
    movePaddleTo(paddleX + (Number(right) - Number(left)) * PADDLE_SPEED * dt);
  }

  function update(dt: number): void {
    if (phase !== "playing") return;
    updatePaddle(dt);
    ball = ballOnPaddle(paddleX);
    emit();
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  function drawBlock(ctx: CanvasRenderingContext2D, block: Block): void {
    const damaged = block.color === "gray" && block.hits < GRAY_HITS;
    ctx.globalAlpha = damaged ? DAMAGED_ALPHA : 1;
    ctx.fillStyle = PALETTE.blocks[block.color];
    ctx.fillRect(block.x, block.y, BLOCK_W, BLOCK_H);
    ctx.globalAlpha = 1;
  }

  /** Sin línea abajo: por ahí cae la pelota. */
  function drawBorder(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.border;
    ctx.fillRect(FIELD_X, 0, BORDER, H);
    ctx.fillRect(FIELD_RIGHT - BORDER, 0, BORDER, H);
    ctx.fillRect(FIELD_X, 0, FIELD_W, BORDER);
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    drawBorder(ctx);
    for (const block of blocks) drawBlock(ctx, block);

    ctx.fillStyle = PALETTE.paddle;
    ctx.fillRect(paddleX, PADDLE_Y, PADDLE_W, PADDLE_H);
    ctx.fillStyle = PALETTE.ball;
    ctx.fillRect(ball.x, ball.y, BALL_SIZE, BALL_SIZE);
  }

  // ── Fases ─────────────────────────────────────────────────────────────────

  function start(): void {
    phase = "playing";
    lastTime = null;
    emit();
  }

  function pause(): void {
    if (phase !== "playing") return;
    phase = "paused";
    releaseKeys();
    emit();
  }

  function resume(): void {
    if (phase !== "paused") return;
    phase = "playing";
    lastTime = null;
    emit();
  }

  function end(): void {
    if (phase === "over") return;
    phase = "over";
    releaseKeys();
    emit();
    callbacks.onGameOver(score);
  }

  function restart(): void {
    resetGame();
    releaseKeys();
    phase = "ready";
    lastTime = null;
    emit();
  }

  // ── Teclado ───────────────────────────────────────────────────────────────

  function onKeydown(event: KeyboardEvent): void {
    if (phase === "over" || isTyping(event.target)) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (SCROLL_KEYS.includes(event.code)) event.preventDefault();
    if (event.repeat) return;

    if (event.code === "KeyP" || event.code === "Escape") {
      if (phase === "playing") pause();
      else resume();
      return;
    }
    if (phase === "ready") {
      if (event.code === "Space") start();
      return;
    }
    if (phase === "playing") heldKeys.add(event.code);
  }

  function onKeyup(event: KeyboardEvent): void {
    heldKeys.delete(event.code);
  }

  function releaseKeys(): void {
    heldKeys.clear();
  }

  function onVisibilityChange(): void {
    if (document.hidden) pause();
  }

  // ── Canvas ────────────────────────────────────────────────────────────────

  function resizeCanvas(): void {
    if (!canvas || !ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    needsRedraw = true;
  }

  // Si la ventana pasa a una pantalla con otra densidad, se rehace el buffer.
  function watchDpr(): void {
    unwatchDpr();
    dprQuery = window.matchMedia(
      `(resolution: ${window.devicePixelRatio || 1}dppx)`,
    );
    dprQuery.addEventListener("change", onDprChange);
  }

  function unwatchDpr(): void {
    dprQuery?.removeEventListener("change", onDprChange);
    dprQuery = null;
  }

  function onDprChange(): void {
    watchDpr();
    resizeCanvas();
  }

  function attach(target: HTMLCanvasElement): void {
    if (canvas === target) return;
    detach();

    ctx = target.getContext("2d");
    if (!ctx) return;
    canvas = target;
    resizeCanvas();

    window.addEventListener("keydown", onKeydown);
    window.addEventListener("keyup", onKeyup);
    // Sin foco no llega el keyup, y la tecla se quedaría pulsada.
    window.addEventListener("blur", releaseKeys);
    document.addEventListener("visibilitychange", onVisibilityChange);
    watchDpr();

    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function detach(): void {
    if (!canvas) return;
    pause();

    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;

    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("keyup", onKeyup);
    window.removeEventListener("blur", releaseKeys);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    unwatchDpr();

    canvas = null;
    ctx = null;
  }

  function loop(time: number): void {
    const dt = lastTime === null ? 0 : Math.min((time - lastTime) / 1000, 0.05);
    lastTime = time;

    update(dt);

    // En pausa la imagen queda congelada, salvo que se pida un dibujo.
    if (ctx && (phase !== "paused" || needsRedraw)) {
      draw(ctx);
      needsRedraw = false;
    }

    if (canvas) rafId = requestAnimationFrame(loop);
  }

  return { attach, detach, pause, resume, end, restart };
};
