import { MAX_SCORE } from "@/lib/scores";
import type {
  Appearance,
  ColorModeSetting,
  CreateEngine,
  Display,
  EnginePhase,
  EngineState,
} from "../types";
import {
  BITE_TIME,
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
  H,
  MAX_LENGTH,
  RESPAWN_TIME,
  ROWS,
  SEGMENT_LINE,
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
import {
  loadMode,
  loadSkin,
  nextSkin,
  saveMode,
  saveSkin,
  SKINS,
} from "./skins";
import type { Look, Skin } from "./skins";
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
  /** Desde la mordida hasta que reaparece, la serpiente se ve hueca y en otro color. */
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

  // Aspecto
  let skin = loadSkin();
  let mode = loadMode();
  let look: Look = skin.looks.dark; // `attach` lo ajusta al modo elegido
  let appearance: Appearance = { skinId: skin.id, mode };
  const appearanceListeners = new Set<() => void>();

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let darkQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let display: Display = { touch: false, narrow: false };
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
    const { style, color } = look.grid;
    ctx.fillStyle = color;
    if (style === "lines") {
      for (let col = 1; col < COLS; col++) ctx.fillRect(col * CELL, 0, 1, H);
      for (let row = 1; row < ROWS; row++) ctx.fillRect(0, row * CELL, W, 1);
      return;
    }
    for (let row = 0; row < ROWS; row++) {
      for (let col = 0; col < COLS; col++) {
        if (style === "cells") drawSegment(ctx, { col, row });
        else if ((col + row) % 2 === 1) {
          ctx.fillRect(col * CELL, row * CELL, CELL, CELL);
        }
      }
    }
  }

  /** Límite del tablero, discontinuo porque se puede atravesar. */
  function drawBorder(ctx: CanvasRenderingContext2D): void {
    const dash = CELL / 2;
    ctx.fillStyle = look.border;
    for (let x = dash / 2; x < W; x += CELL) {
      ctx.fillRect(x, 0, dash, 2);
      ctx.fillRect(x, H - 2, dash, 2);
    }
    for (let y = dash / 2; y < H; y += CELL) {
      ctx.fillRect(0, y, 2, dash);
      ctx.fillRect(W - 2, y, 2, dash);
    }
  }

  function drawFruit(
    ctx: CanvasRenderingContext2D,
    { col, row, sprite }: Fruit,
    outline: string,
  ): void {
    const x = (col + 0.5) * CELL;
    const y = (row + 0.5) * CELL;
    const { id } = FRUIT_STYLES[styleIndex];
    sprites.drawFruit(ctx, id, sprite, x, y, look, outline);
  }

  /** Fruta extra con su marco. En los últimos segundos parpadea. */
  function drawBonus(ctx: CanvasRenderingContext2D, bonus: BonusFruit): void {
    const blinking = BONUS_BLINK_TIME - bonus.timeLeft;
    if (blinking > 0 && Math.floor(blinking / BONUS_BLINK_STEP) % 2 === 1) {
      return;
    }
    drawFruit(ctx, bonus, look.bonus);
    ctx.shadowColor = look.bonus;
    ctx.shadowBlur = look.glow;
    strokeSquare(ctx, bonus, CELL, BONUS_FRAME, look.bonus);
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

  /** Marco centrado en la celda. `size` es su lado exterior. */
  function strokeSquare(
    ctx: CanvasRenderingContext2D,
    { col, row }: Cell,
    size: number,
    line: number,
    color: string,
  ): void {
    const margin = (CELL - size + line) / 2;
    ctx.strokeStyle = color;
    ctx.lineWidth = line;
    ctx.strokeRect(
      col * CELL + margin,
      row * CELL + margin,
      size - line,
      size - line,
    );
  }

  /** Une dos segmentos contiguos. No hace nada si el borde los separa. */
  function drawJoint(ctx: CanvasRenderingContext2D, a: Cell, b: Cell): void {
    if (Math.abs(a.col - b.col) + Math.abs(a.row - b.row) !== 1) return;
    const gap = CELL - SEGMENT_SIZE;
    const w = a.col === b.col ? SEGMENT_SIZE : gap;
    const h = a.row === b.row ? SEGMENT_SIZE : gap;
    ctx.fillRect(
      ((a.col + b.col + 1) * CELL - w) / 2,
      ((a.row + b.row + 1) * CELL - h) / 2,
      w,
      h,
    );
  }

  /**
   * Dos ojos en el lado de la cabeza que mira hacia la dirección actual. Al
   * morderse son dos aspas.
   */
  function drawEyes(ctx: CanvasRenderingContext2D, head: Cell): void {
    const forward = STEPS[direction];
    const x = (head.col + 0.5) * CELL + forward.col * EYE_FORWARD;
    const y = (head.row + 0.5) * CELL + forward.row * EYE_FORWARD;
    ctx.fillStyle = look.snake.eyes;
    ctx.strokeStyle = look.snake.eyes;
    ctx.lineWidth = 2.5;
    for (const side of [-EYE_SIDE, EYE_SIDE]) {
      const left = x + forward.row * side - EYE_SIZE / 2;
      const top = y + forward.col * side - EYE_SIZE / 2;
      if (!bitten) {
        ctx.fillRect(left, top, EYE_SIZE, EYE_SIZE);
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(left - 1, top - 1);
      ctx.lineTo(left + EYE_SIZE + 1, top + EYE_SIZE + 1);
      ctx.moveTo(left + EYE_SIZE + 1, top - 1);
      ctx.lineTo(left - 1, top + EYE_SIZE + 1);
      ctx.stroke();
    }
  }

  function drawBody(ctx: CanvasRenderingContext2D): void {
    const { body, outline } = look.snake;
    for (let i = 1; i < snake.length; i++) {
      const segment = snake[i];
      if (bitten) {
        strokeSquare(ctx, segment, SEGMENT_SIZE, SEGMENT_LINE, look.bitten);
        continue;
      }
      ctx.fillStyle = body;
      drawSegment(ctx, segment);
      if (look.segments === "ribbon") drawJoint(ctx, segment, snake[i - 1]);
      if (look.segments === "brick") {
        strokeSquare(
          ctx,
          segment,
          SEGMENT_SIZE - 12,
          SEGMENT_LINE,
          look.background,
        );
      }
      if (outline) {
        strokeSquare(ctx, segment, SEGMENT_SIZE, SEGMENT_LINE, outline);
      }
    }
  }

  function drawSnake(ctx: CanvasRenderingContext2D): void {
    drawBody(ctx);
    const color = bitten ? look.bitten : look.snake.head;
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = look.glow;
    drawSegment(ctx, snake[0]);
    ctx.shadowBlur = 0;
    drawEyes(ctx, snake[0]);
  }

  /** Estilo activo y una muestra de sus frutas. */
  function drawSelector(ctx: CanvasRenderingContext2D): void {
    const { x, y, w, h, textY, fruitX, fruitY, fruitGap } = SELECTOR;
    const { id, label } = FRUIT_STYLES[styleIndex];
    ctx.fillStyle = look.background;
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = look.border;
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);

    ctx.fillStyle = look.text;
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // En táctil, las flechas son botones del panel.
    ctx.fillText(display.touch ? label : `◀ ${label} ▶`, W / 2, textY);

    for (let i = 0; i < SELECTOR.fruitCount; i++) {
      sprites.drawFruit(
        ctx,
        id,
        i,
        fruitX + i * fruitGap,
        fruitY,
        look,
        look.fruit,
        SELECTOR.fruitScale,
      );
    }
  }

  /** Nombre de la skin, detrás de todo para no tapar la partida. */
  function drawSkinName(ctx: CanvasRenderingContext2D): void {
    if (display.touch) return;
    ctx.fillStyle = look.label;
    ctx.font = "13px monospace";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`SKIN ${skin.name} · K`, 18, H - CELL / 2);
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = look.background;
    ctx.fillRect(0, 0, W, H);
    drawGrid(ctx);
    drawBorder(ctx);
    drawSkinName(ctx);
    if (fruit) drawFruit(ctx, fruit, look.fruit);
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

  // ── Skin y modo de color ──────────────────────────────────────────────────

  function updateLook(): void {
    const system = darkQuery?.matches ? "dark" : "light";
    look = skin.looks[mode === "auto" ? system : mode];
    needsRedraw = true; // también en pausa
  }

  function notifyAppearance(): void {
    appearance = { skinId: skin.id, mode };
    updateLook();
    appearanceListeners.forEach((listener) => listener());
  }

  function changeSkin(next: Skin): void {
    skin = next;
    saveSkin(skin);
    notifyAppearance();
  }

  function changeMode(next: ColorModeSetting): void {
    mode = next;
    saveMode(mode);
    notifyAppearance();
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
    if (!event.repeat) press(event.code);
  }

  function press(code: string): void {
    if (phase === "over") return;

    if (code === "KeyP" || code === "Escape") {
      if (phase === "playing") pause();
      else resume();
      return;
    }
    if (code === "KeyK") {
      changeSkin(nextSkin(skin));
      return;
    }
    if (phase === "ready") {
      if (code === "Space") start();
      else if (code === "ArrowLeft") changeStyle(-1);
      else if (code === "ArrowRight") changeStyle(1);
      return;
    }
    const turn = TURN_KEYS[code];
    if (phase === "playing" && !bitten && turn)
      turns = queueTurn(turns, direction, turn);
  }

  // Los giros son de un solo golpe: no hay nada que soltar.
  function release(): void {}

  function onVisibilityChange(): void {
    if (document.hidden) pause();
  }

  // ── Canvas ────────────────────────────────────────────────────────────────

  function setDisplay(next: Display): void {
    display = next;
    needsRedraw = true;
  }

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

    darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    darkQuery.addEventListener("change", updateLook);
    updateLook();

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
    darkQuery?.removeEventListener("change", updateLook);
    darkQuery = null;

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

  return {
    attach,
    detach,
    pause,
    resume,
    end,
    restart,
    press,
    release,
    setDisplay,
    appearance: {
      skins: SKINS,
      get: () => appearance,
      subscribe(listener) {
        appearanceListeners.add(listener);
        return () => appearanceListeners.delete(listener);
      },
      setSkin(id) {
        const next = SKINS.find((candidate) => candidate.id === id);
        if (next) changeSkin(next);
      },
      setMode: changeMode,
    },
  };
};
