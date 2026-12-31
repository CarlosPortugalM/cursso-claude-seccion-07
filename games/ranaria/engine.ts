import { MAX_SCORE } from "@/lib/scores";
import type { CreateEngine, Display, EnginePhase, EngineState } from "../types";
import {
  ARRIVED_TIME,
  BAY_POINTS,
  BAYS,
  DEAD_TIME,
  GOAL_ROW,
  H,
  MAP_X,
  HOP_TIME,
  NARROW_VIEW,
  PALETTE,
  ROUND_POINTS,
  ROW_POINTS,
  SECOND_POINTS,
  START_LIVES,
  START_ROW,
  START_X,
  W,
} from "./constants";
import {
  bayAt,
  clipToMap,
  createHop,
  crossingTime,
  drawFrog,
  drawLanes,
  drawMap,
  drawTimeBar,
  isDeadly,
  riverDrift,
  initialOffsets,
  moveLanes,
  speedFactor,
} from "./entities";
import type { Direction, Hop, Wait } from "./entities";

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

const HOP_KEYS: Readonly<Partial<Record<string, Direction>>> = {
  ArrowUp: "up",
  ArrowDown: "down",
  ArrowLeft: "left",
  ArrowRight: "right",
};

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.tagName === "INPUT" ||
      target.tagName === "TEXTAREA" ||
      target.isContentEditable)
  );
}

export const createRanariaEngine: CreateEngine = (callbacks) => {
  // Partida
  let phase: EnginePhase = "ready";
  let score = 0;
  let lives = START_LIVES;
  let level = 1;
  /** Desfase de cada carril, en el orden de `LANES`. */
  let offsets = initialOffsets();
  /** Segundos de juego del ciclo de inmersión de las tortugas. */
  let diveClock = 0;
  /** Centro de la rana, relativo al mapa. Durante un salto, el del origen. */
  let x = START_X;
  let row = START_ROW;
  /** Fila más alta de esta travesía. Solo puntúa superarla. */
  let bestRow = START_ROW;
  /** Bocas ocupadas en esta ronda, en el orden de `BAYS`. */
  let filled: readonly boolean[] = BAYS.map(() => false);
  /** Dirección del último salto. */
  let facing: Direction = "up";
  let hop: Hop | null = null;
  /** Última pulsación sin ejecutar. */
  let pending: Direction | null = null;
  /** Segundos que quedan para completar la travesía. */
  let timeLeft = crossingTime(level);
  /** Pausa interna tras llegar o morir. Hacia fuera, la fase sigue igual. */
  let wait: Wait | null = null;
  /** Desde el golpe hasta que vuelve a la salida, o hasta otra partida. */
  let dead = false;
  let lastEmitted = INITIAL_STATE;

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let display: Display = { touch: false, narrow: false };
  let needsRedraw = false;

  function resetGame(): void {
    score = 0;
    lives = START_LIVES;
    level = 1;
    offsets = initialOffsets();
    diveClock = 0;
    filled = BAYS.map(() => false);
    placeAtStart();
  }

  function placeAtStart(): void {
    x = START_X;
    row = START_ROW;
    bestRow = START_ROW;
    facing = "up";
    hop = null;
    pending = null;
    timeLeft = crossingTime(level);
    wait = null;
    dead = false;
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

  function update(dt: number): void {
    if (phase !== "playing") return;
    if (wait) {
      updateWait(wait, dt);
      return;
    }
    const factor = speedFactor(level);
    offsets = moveLanes(offsets, dt, factor);
    diveClock += dt;
    drag(dt, factor);
    updateHop(dt);
    if (row === GOAL_ROW) {
      reachGoal();
      return;
    }
    timeLeft = Math.max(0, timeLeft - dt);
    // En pleno salto no se comprueba nada: se resuelve al caer.
    if (hop) return;
    scoreAdvance();
    if (timeLeft === 0 || isDeadly(row, x, offsets, diveClock)) loseLife();
    else emit();
  }

  function updateWait({ kind, timeLeft }: Wait, dt: number): void {
    wait = { kind, timeLeft: timeLeft - dt };
    if (wait.timeLeft > 0) return;
    if (kind === "arrived" && filled.every(Boolean)) {
      filled = BAYS.map(() => false);
      level++;
    }
    placeAtStart(); // con el tiempo del nivel nuevo
    emit();
  }

  function addScore(points: number): void {
    score = Math.min(MAX_SCORE, score + points);
  }

  /** Puntúa la fila si es la más alta de la travesía. */
  function scoreAdvance(): void {
    if (row >= bestRow) return;
    addScore(ROW_POINTS * (bestRow - row));
    bestRow = row;
  }

  /** La rana ha caído en la fila 0: ocupa una boca libre o pierde una vida. */
  function reachGoal(): void {
    const bay = bayAt(x);
    if (bay === null || filled[bay]) {
      loseLife();
      return;
    }
    scoreAdvance();
    addScore(BAY_POINTS + SECOND_POINTS * Math.ceil(timeLeft));
    filled = filled.map((value, i) => value || i === bay);
    if (filled.every(Boolean)) addScore(ROUND_POINTS);
    pending = null;
    wait = { kind: "arrived", timeLeft: ARRIVED_TIME };
    emit();
  }

  /** El río mueve a la rana, salvo en un salto vertical, que conserva la X. */
  function drag(dt: number, factor: number): void {
    const dx = riverDrift(row, dt, factor);
    if (!hop) x += dx;
    else if (hop.toRow === hop.fromRow) {
      hop = { ...hop, fromX: hop.fromX + dx, toX: hop.toX + dx };
    }
  }

  function loseLife(): void {
    dead = true;
    pending = null;
    lives--;
    if (lives === 0) {
      end();
      return;
    }
    wait = { kind: "dead", timeLeft: DEAD_TIME };
    emit();
  }

  /** Avanza el salto en curso o empieza el pendiente. */
  function updateHop(dt: number): void {
    if (hop) {
      hop = { ...hop, time: hop.time + dt };
      if (hop.time < HOP_TIME) return;
      x = hop.toX;
      row = hop.toRow;
      hop = null;
      return;
    }
    if (!pending) return;
    hop = createHop(x, row, pending);
    if (hop) facing = pending;
    pending = null;
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = PALETTE.background;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(MAP_X, 0);
    clipToMap(ctx);
    drawMap(ctx, filled);
    drawLanes(ctx, offsets, diveClock);
    // Al llegar, la rana ya se ve dentro de su boca.
    if (wait?.kind !== "arrived") drawFrog(ctx, x, row, facing, hop, dead);
    ctx.restore();

    drawTimeBar(ctx, timeLeft / crossingTime(level));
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
    pending = null;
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
    if (!event.repeat) press(event.code);
  }

  function press(code: string): void {
    if (phase === "over") return;

    if (code === "KeyP" || code === "Escape") {
      if (phase === "playing") pause();
      else resume();
      return;
    }
    if (phase === "ready") {
      if (code === "Space") start();
      return;
    }
    const direction = HOP_KEYS[code];
    if (phase === "playing" && !wait && direction) pending = direction;
  }

  // Los saltos son de un solo golpe: no hay nada que soltar.
  function release(): void {}

  function onVisibilityChange(): void {
    if (document.hidden) pause();
  }

  // ── Canvas ────────────────────────────────────────────────────────────────

  function setDisplay(next: Display): void {
    display = next;
    resizeCanvas();
  }

  function resizeCanvas(): void {
    if (!canvas || !ctx) return;
    const view = display.narrow ? NARROW_VIEW : { x: 0, y: 0, w: W, h: H };
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = view.w * dpr;
    canvas.height = view.h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, -view.x * dpr, -view.y * dpr);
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
  };
};
