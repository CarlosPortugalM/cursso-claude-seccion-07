import type { CreateEngine, EnginePhase, EngineState } from "../types";
import {
  BODY_ALPHA,
  CELL,
  COLS,
  EYE_FORWARD,
  EYE_SIDE,
  EYE_SIZE,
  GLOW,
  H,
  PALETTE,
  ROWS,
  SEGMENT_SIZE,
  W,
} from "./constants";
import { createSnake, STEPS } from "./entities";
import type { Cell, Direction } from "./entities";

// SERPENTINA no tiene vidas: siempre se emite 0.
const INITIAL_STATE: EngineState = {
  phase: "ready",
  score: 0,
  lives: 0,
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

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  );
}

export const createSerpentinaEngine: CreateEngine = (callbacks) => {
  // Partida
  let phase: EnginePhase = "ready";
  let score = 0;
  let level = 1;
  let snake: Cell[] = createSnake();
  let direction: Direction = "right";
  let lastEmitted = INITIAL_STATE;

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let needsRedraw = false;

  function resetGame(): void {
    score = 0;
    level = 1;
    snake = createSnake();
    direction = "right";
  }

  function emit(): void {
    const state: EngineState = { phase, score, lives: 0, level };
    if (
      state.phase === lastEmitted.phase &&
      state.score === lastEmitted.score &&
      state.level === lastEmitted.level
    ) {
      return;
    }
    lastEmitted = state;
    callbacks.onState(state);
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  function drawGrid(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.grid;
    for (let col = 1; col < COLS; col++) ctx.fillRect(col * CELL, 0, 1, H);
    for (let row = 1; row < ROWS; row++) ctx.fillRect(0, row * CELL, W, 1);
  }

  function drawSegment(ctx: CanvasRenderingContext2D, cell: Cell): void {
    const margin = (CELL - SEGMENT_SIZE) / 2;
    ctx.fillRect(
      cell.col * CELL + margin,
      cell.row * CELL + margin,
      SEGMENT_SIZE,
      SEGMENT_SIZE,
    );
  }

  /** Dos ojos en el lado de la cabeza que mira hacia la dirección actual. */
  function drawEyes(ctx: CanvasRenderingContext2D, head: Cell): void {
    const forward = STEPS[direction];
    const x = (head.col + 0.5) * CELL + forward.col * EYE_FORWARD;
    const y = (head.row + 0.5) * CELL + forward.row * EYE_FORWARD;
    ctx.fillStyle = PALETTE.eyes;
    for (const side of [-EYE_SIDE, EYE_SIDE]) {
      ctx.fillRect(
        x + forward.row * side - EYE_SIZE / 2,
        y + forward.col * side - EYE_SIZE / 2,
        EYE_SIZE,
        EYE_SIZE,
      );
    }
  }

  function drawSnake(ctx: CanvasRenderingContext2D): void {
    const [head, ...body] = snake;
    ctx.fillStyle = PALETTE.snake;
    ctx.globalAlpha = BODY_ALPHA;
    for (const segment of body) drawSegment(ctx, segment);
    ctx.globalAlpha = 1;

    ctx.shadowColor = PALETTE.snake;
    ctx.shadowBlur = GLOW;
    drawSegment(ctx, head);
    ctx.shadowBlur = 0;
    drawEyes(ctx, head);
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);
    drawGrid(ctx);
    drawSnake(ctx);
  }

  // ── Fases ─────────────────────────────────────────────────────────────────

  function start(): void {
    phase = "playing";
    emit();
  }

  function pause(): void {
    if (phase !== "playing") return;
    phase = "paused";
    emit();
  }

  function resume(): void {
    if (phase !== "paused") return;
    phase = "playing";
    emit();
  }

  function end(): void {
    if (phase === "over") return;
    phase = "over";
    emit();
    callbacks.onGameOver(score);
  }

  function restart(): void {
    resetGame();
    phase = "ready";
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
    if (phase === "ready" && event.code === "Space") start();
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
    document.addEventListener("visibilitychange", onVisibilityChange);
    watchDpr();

    rafId = requestAnimationFrame(loop);
  }

  function detach(): void {
    if (!canvas) return;
    pause();

    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;

    window.removeEventListener("keydown", onKeydown);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    unwatchDpr();

    canvas = null;
    ctx = null;
  }

  function loop(): void {
    // En pausa la imagen queda congelada, salvo que se pida un dibujo.
    if (ctx && (phase !== "paused" || needsRedraw)) {
      draw(ctx);
      needsRedraw = false;
    }

    if (canvas) rafId = requestAnimationFrame(loop);
  }

  return { attach, detach, pause, resume, end, restart };
};
