import { MAX_SCORE } from "@/lib/scores";
import type { CreateEngine, EnginePhase, EngineState } from "../types";
import {
  BITE_TIME,
  BODY_ALPHA,
  BONUS_BLINK_STEP,
  BONUS_BLINK_TIME,
  BONUS_FRAME,
  BONUS_POINTS,
  BONUS_TIME,
  CELL,
  COLS,
  EYE_FORWARD,
  EYE_SIDE,
  EYE_SIZE,
  FRUIT_POINTS,
  FRUITS_PER_BONUS,
  GLOW,
  H,
  MAX_LENGTH,
  PALETTE,
  RESPAWN_TIME,
  ROWS,
  SEGMENT_SIZE,
  SELECTOR,
  START_LIVES,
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
import type { BonusFruit, Cell, Direction, Fruit } from "./entities";
import { createSprites, FRUIT_STYLES } from "./sprites";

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
  let lives = START_LIVES;
  let level = 1;
  let snake: Cell[] = createSnake();
  /**
   * Segmentos que aún no se ven tras reaparecer. Sale uno en cada avance, hasta
   * recuperar la longitud que tenía la serpiente.
   */
  let folded = 0;
  let direction: Direction = "right";
  let turns: readonly Direction[] = [];
  /** Segundos acumulados desde el último avance. */
  let elapsed = 0;
  /** Desde la mordida hasta que reaparece, la serpiente se ve magenta. */
  let bitten = false;
  /** Segundos que faltan para reaparecer o para volver a avanzar. */
  let wait = 0;
  /** Frutas normales comidas. Deciden el nivel. */
  let fruitsEaten = 0;
  /** Dibujo de la última fruta que apareció, para no repetirlo. */
  let lastSprite: number | null = null;
  /** Solo es `null` con el tablero lleno. */
  let fruit: Fruit | null = createFruit(snake);
  let bonus: BonusFruit | null = null;
  let lastEmitted = INITIAL_STATE;
  /** Índice en `FRUIT_STYLES`. Se conserva al reiniciar la partida. */
  let styleIndex = 0;

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let needsRedraw = false;

  // Si la imagen llega en pausa, se pide un dibujo con ella.
  const sprites = createSprites(() => {
    needsRedraw = true;
  });

  function resetGame(): void {
    score = 0;
    lives = START_LIVES;
    level = 1;
    snake = createSnake();
    folded = 0;
    direction = "right";
    turns = [];
    elapsed = 0;
    bitten = false;
    wait = 0;
    fruitsEaten = 0;
    fruit = createFruit(snake);
    bonus = null;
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
    placeFruit();
    if (fruitsEaten % FRUITS_PER_BONUS === 0) placeBonus();
  }

  /** Si solo queda libre la celda de la extra, la normal ocupa su lugar. */
  function placeFruit(): void {
    fruit = createFruit(bonus ? [...snake, bonus] : snake);
    if (fruit || !bonus) return;
    bonus = null;
    fruit = createFruit(snake);
  }

  /** Coloca la fruta extra. Si queda la anterior, solo renueva su tiempo. */
  function placeBonus(): void {
    const next = bonus ?? createFruit(fruit ? [...snake, fruit] : snake);
    bonus = next && { ...next, timeLeft: BONUS_TIME };
  }

  function updateBonus(dt: number): void {
    if (!bonus) return;
    const timeLeft = bonus.timeLeft - dt;
    bonus = timeLeft > 0 ? { ...bonus, timeLeft } : null;
  }

  function loseLife(): void {
    bitten = true;
    turns = [];
    lives--;
    if (lives === 0) {
      end();
      return;
    }
    wait = BITE_TIME;
    emit();
  }

  /** Vuelve a la salida con la misma longitud, puntos y nivel. */
  function respawn(): void {
    const length = snake.length + folded;
    snake = createSnake();
    folded = length - snake.length;
    direction = "right";
    elapsed = 0;
    bitten = false;
    wait = RESPAWN_TIME;
    clearStart();
  }

  /** Aparta las frutas que estén en las celdas de salida. */
  function clearStart(): void {
    if (fruit && isOnSnake(fruit)) {
      const cell = randomFreeCell(bonus ? [...snake, bonus] : snake);
      if (cell) fruit = { ...fruit, ...cell };
    }
    if (bonus && isOnSnake(bonus)) {
      const cell = randomFreeCell(fruit ? [...snake, fruit] : snake);
      if (cell) bonus = { ...bonus, ...cell };
    }
  }

  function isOnSnake(cell: Cell): boolean {
    return snake.some((segment) => sameCell(segment, cell));
  }

  /** Avanza una celda y gasta un giro de la cola, si lo hay. */
  function step(): void {
    direction = turns[0] ?? direction;
    turns = turns.slice(1);

    const target = nextCell(snake[0], direction);
    const eatsFruit = fruit !== null && sameCell(fruit, target);
    const eatsBonus = bonus !== null && sameCell(bonus, target);
    const eats = eatsFruit || eatsBonus;
    const grows = eats || folded > 0;
    if (bitesItself(snake, target, grows)) {
      loseLife();
      return;
    }
    snake = moveSnake(snake, target, grows);
    // Si come mientras se despliega, ese segmento también queda pendiente.
    if (grows && !eats) folded--;
    if (eatsFruit) eatFruit();
    if (eatsBonus) {
      addScore(BONUS_POINTS * level);
      bonus = null;
    }
    if (snake.length + folded >= MAX_LENGTH) end();
    else emit();
  }

  function update(dt: number): void {
    if (phase !== "playing") return;
    // Durante la espera no avanza nada, tampoco el tiempo de la fruta extra.
    if (wait > 0) {
      wait -= dt;
      if (wait <= 0 && bitten) respawn();
      return;
    }
    updateBonus(dt);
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

  function drawFruit(
    ctx: CanvasRenderingContext2D,
    { col, row, sprite }: Fruit,
    fallback: string,
  ): void {
    const x = (col + 0.5) * CELL;
    const y = (row + 0.5) * CELL;
    const { id } = FRUIT_STYLES[styleIndex];
    sprites.drawFruit(ctx, id, sprite, x, y, fallback);
  }

  /** Fruta extra con su marco. En los últimos segundos parpadea. */
  function drawBonus(ctx: CanvasRenderingContext2D, bonus: BonusFruit): void {
    const blinking = BONUS_BLINK_TIME - bonus.timeLeft;
    if (blinking > 0 && Math.floor(blinking / BONUS_BLINK_STEP) % 2 === 1) {
      return;
    }
    drawFruit(ctx, bonus, PALETTE.bonusFruit);
    ctx.strokeStyle = PALETTE.bonusFrame;
    ctx.lineWidth = BONUS_FRAME;
    ctx.shadowColor = PALETTE.bonusFrame;
    ctx.shadowBlur = GLOW;
    ctx.strokeRect(
      bonus.col * CELL + BONUS_FRAME / 2,
      bonus.row * CELL + BONUS_FRAME / 2,
      CELL - BONUS_FRAME,
      CELL - BONUS_FRAME,
    );
    ctx.shadowBlur = 0;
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

  /** Estilo activo y una muestra de sus frutas. */
  function drawSelector(ctx: CanvasRenderingContext2D): void {
    const { x, y, w, h, textY, fruitX, fruitY, fruitGap } = SELECTOR;
    const { id, label } = FRUIT_STYLES[styleIndex];
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = PALETTE.text;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`◀ ${label} ▶`, W / 2, textY);

    for (let i = 0; i < SELECTOR.fruitCount; i++) {
      sprites.drawFruit(
        ctx,
        id,
        i,
        fruitX + i * fruitGap,
        fruitY,
        PALETTE.fruit,
        SELECTOR.fruitScale,
      );
    }
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);
    drawGrid(ctx);
    if (fruit) drawFruit(ctx, fruit, PALETTE.fruit);
    if (bonus) drawBonus(ctx, bonus);
    drawSnake(ctx);
    if (phase === "ready") drawSelector(ctx);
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

  function changeStyle(offset: -1 | 1): void {
    const { length } = FRUIT_STYLES;
    styleIndex = (styleIndex + offset + length) % length;
  }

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
      else if (event.code === "ArrowLeft") changeStyle(-1);
      else if (event.code === "ArrowRight") changeStyle(1);
      return;
    }
    const turn = TURN_KEYS[event.code];
    if (phase === "playing" && !bitten && turn)
      turns = queueTurn(turns, direction, turn);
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
    sprites.load();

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
