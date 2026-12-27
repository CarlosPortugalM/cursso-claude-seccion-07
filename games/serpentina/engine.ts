import { MAX_SCORE } from "@/lib/scores";
import type { CreateEngine, EnginePhase, EngineState } from "../types";
import {
  BODY_ALPHA,
  CELL,
  COLS,
  EYE_FORWARD,
  EYE_SIDE,
  EYE_SIZE,
  FALLBACK_RADIUS,
  FRUIT_POINTS,
  GLOW,
  H,
  MAX_LENGTH,
  PALETTE,
  ROWS,
  SEGMENT_SIZE,
  W,
} from "./constants";
import {
  bitesItself,
  createSnake,
  intervalFor,
  levelFor,
  moveSnake,
  nextCell,
  queueTurn,
  randomFreeCell,
  randomSprite,
  sameCell,
  STEPS,
} from "./entities";
import type { Cell, Direction, Fruit } from "./entities";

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

const TURN_KEYS: Readonly<Partial<Record<string, Direction>>> = {
  ArrowUp: "up",
  KeyW: "up",
  ArrowDown: "down",
  KeyS: "down",
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
};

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
  let turns: readonly Direction[] = [];
  /** Segundos acumulados desde el último avance. */
  let elapsed = 0;
  /** Si la partida terminó con una mordida: la serpiente se ve magenta. */
  let bitten = false;
  /** Frutas normales comidas. Deciden el nivel. */
  let fruitsEaten = 0;
  /** Dibujo de la última fruta que apareció, para no repetirlo. */
  let lastSprite: number | null = null;
  /** Solo es `null` con el tablero lleno. */
  let fruit: Fruit | null = createFruit(snake);
  let lastEmitted = INITIAL_STATE;

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let needsRedraw = false;

  function resetGame(): void {
    score = 0;
    level = 1;
    snake = createSnake();
    direction = "right";
    turns = [];
    elapsed = 0;
    bitten = false;
    fruitsEaten = 0;
    fruit = createFruit(snake);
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

  // ── Reglas ────────────────────────────────────────────────────────────────

  /** Fruta en una celda libre al azar, o `null` si no queda ninguna. */
  function createFruit(occupied: readonly Cell[]): Fruit | null {
    const cell = randomFreeCell(occupied);
    if (!cell) return null;
    lastSprite = randomSprite(lastSprite);
    return { ...cell, sprite: lastSprite };
  }

  function addScore(points: number): void {
    score = Math.min(MAX_SCORE, score + points);
  }

  /** Suma los puntos con el nivel anterior al bocado y coloca otra fruta. */
  function eatFruit(): void {
    addScore(FRUIT_POINTS * level);
    fruitsEaten++;
    level = levelFor(fruitsEaten);
    fruit = createFruit(snake);
  }

  /** Avanza una celda y gasta un giro de la cola, si lo hay. */
  function step(): void {
    direction = turns[0] ?? direction;
    turns = turns.slice(1);

    const target = nextCell(snake[0], direction);
    if (bitesItself(snake, target)) {
      bitten = true;
      end();
      return;
    }
    const eatsFruit = fruit !== null && sameCell(fruit, target);
    snake = moveSnake(snake, target, eatsFruit);
    if (eatsFruit) eatFruit();
    if (snake.length >= MAX_LENGTH) end();
    else emit();
  }

  function update(dt: number): void {
    if (phase !== "playing") return;
    elapsed += dt;
    // `dt` es menor que el intervalo mínimo: basta un avance por frame.
    const interval = intervalFor(level);
    if (elapsed >= interval) {
      elapsed -= interval;
      step();
    }
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  function drawGrid(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.grid;
    for (let col = 1; col < COLS; col++) ctx.fillRect(col * CELL, 0, 1, H);
    for (let row = 1; row < ROWS; row++) ctx.fillRect(0, row * CELL, W, 1);
  }

  function drawFruit(ctx: CanvasRenderingContext2D, { col, row }: Fruit): void {
    ctx.fillStyle = PALETTE.fruit;
    ctx.beginPath();
    ctx.arc(
      (col + 0.5) * CELL,
      (row + 0.5) * CELL,
      FALLBACK_RADIUS,
      0,
      Math.PI * 2,
    );
    ctx.fill();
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
    const color = bitten ? PALETTE.bitten : PALETTE.snake;
    ctx.fillStyle = color;
    ctx.globalAlpha = BODY_ALPHA;
    for (const segment of body) drawSegment(ctx, segment);
    ctx.globalAlpha = 1;

    ctx.shadowColor = color;
    ctx.shadowBlur = GLOW;
    drawSegment(ctx, head);
    ctx.shadowBlur = 0;
    drawEyes(ctx, head);
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);
    drawGrid(ctx);
    if (fruit) drawFruit(ctx, fruit);
    drawSnake(ctx);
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
    turns = [];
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
    if (phase === "ready") {
      if (event.code === "Space") start();
      return;
    }
    const turn = TURN_KEYS[event.code];
    if (phase === "playing" && turn) turns = queueTurn(turns, direction, turn);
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

    lastTime = null;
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
