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
  BALL_SIZE,
  BLOCK_POINTS,
  BORDER,
  EXPLOSION_TIME,
  FIELD_RIGHT,
  FIELD_W,
  FIELD_X,
  GRAY_POINTS,
  H,
  LEFT_X,
  MAX_STEP,
  PADDLE_SPEED,
  PADDLE_START_X,
  PADDLE_W,
  RIGHT_X,
  START_LIVES,
  W,
} from "./constants";
import {
  ballOnPaddle,
  ballSpeed,
  bounceOffPaddle,
  buildLevel,
  hitBlock,
  touchesPaddle,
} from "./entities";
import type { Ball, Block, Explosion, Stage } from "./entities";
import {
  SKINS,
  loadMode,
  loadSkin,
  nextSkin,
  saveMode,
  saveSkin,
  type Look,
  type Skin,
} from "./skins";
import { createSound } from "./sound";
import { createSprites } from "./sprites";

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
  let stage: Stage = "serve";
  let blocks: Block[] = buildLevel(1);
  let explosions: Explosion[] = [];
  let paddleX = PADDLE_START_X;
  let ball: Ball = ballOnPaddle(PADDLE_START_X);
  let lastEmitted = INITIAL_STATE;

  // Entrada
  const heldKeys = new Set<string>();
  /** Último movimiento del ratón sin aplicar, en coordenadas del mundo. */
  let pointerX: number | null = null;

  // Canvas
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let dprQuery: MediaQueryList | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let needsRedraw = false;
  let display: Display = { touch: false, narrow: false };

  // Aspecto
  let darkQuery: MediaQueryList | null = null;
  let skin = loadSkin();
  let mode = loadMode();
  let look: Look = skin.looks.dark; // `attach` lo ajusta al modo elegido
  let appearance: Appearance = { skinId: skin.id, mode };
  const appearanceListeners = new Set<() => void>();

  // Si la imagen llega en pausa, se pide un dibujo con ella.
  const sprites = createSprites(() => {
    needsRedraw = true;
  });

  const sound = createSound();

  function resetGame(): void {
    score = 0;
    lives = START_LIVES;
    level = 1;
    blocks = buildLevel(level);
    explosions = [];
    paddleX = PADDLE_START_X;
    serve();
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
    // Se aplica una sola vez: con el ratón quieto mandan las teclas.
    if (pointerX !== null) movePaddleTo(pointerX - PADDLE_W / 2);
    pointerX = null;
    const left = LEFT_KEYS.some((code) => heldKeys.has(code));
    const right = RIGHT_KEYS.some((code) => heldKeys.has(code));
    movePaddleTo(paddleX + (Number(right) - Number(left)) * PADDLE_SPEED * dt);
  }

  /** Deja la pelota pegada a la paleta, a la espera del saque. */
  function serve(): void {
    stage = "serve";
    ball = ballOnPaddle(paddleX);
  }

  /**
   * `Espacio` o clic: saca la pelota o pasa de nivel. Con la pelota en juego no
   * hace nada.
   */
  function act(): void {
    if (stage === "serve") {
      ball = { ...ball, vx: 0, vy: -ballSpeed(level) };
      stage = "rally";
    } else if (stage === "cleared") {
      level++;
      blocks = buildLevel(level);
      serve();
    }
  }

  /** Divide el avance del frame para que la pelota no atraviese nada. */
  function updateBall(dt: number): void {
    const steps = Math.max(1, Math.ceil((ballSpeed(level) * dt) / MAX_STEP));
    for (let i = 0; i < steps; i++) {
      stepBall(dt / steps);
      // Pelota perdida o nivel completado: se descartan los pasos que quedan.
      if (phase !== "playing" || stage !== "rally") return;
    }
  }

  function stepBall(dt: number): void {
    ball = { ...ball, x: ball.x + ball.vx * dt, y: ball.y + ball.vy * dt };
    bounceOffWalls();
    bounceOffBlocks();
    if (blocks.length === 0) {
      stage = "clearing";
      return;
    }
    if (touchesPaddle(ball, paddleX)) {
      ball = bounceOffPaddle(ball, paddleX, ballSpeed(level));
      sound.playBounce();
    }
    if (ball.y > H) loseBall();
  }

  function bounceOffWalls(): void {
    const maxX = FIELD_RIGHT - BALL_SIZE;
    const before = ball;
    if (ball.x < FIELD_X) {
      ball = { ...ball, x: FIELD_X, vx: Math.abs(ball.vx) };
    } else if (ball.x > maxX) {
      ball = { ...ball, x: maxX, vx: -Math.abs(ball.vx) };
    }
    if (ball.y < 0) ball = { ...ball, y: 0, vy: Math.abs(ball.vy) };
    // En una esquina rebota en dos bordes, pero suena una vez.
    if (ball !== before) sound.playBounce();
  }

  function bounceOffBlocks(): void {
    const hit = hitBlock(ball, blocks);
    if (!hit) return;
    ball = hit.ball;
    if (hit.block.hits > 0) {
      blocks = blocks.with(hit.index, hit.block);
      sound.playBounce();
      return;
    }
    blocks = blocks.toSpliced(hit.index, 1);
    sound.playBreak();
    const { x, y, color } = hit.block;
    explosions.push({ x, y, color, elapsed: 0 });
    addScore(color === "gray" ? GRAY_POINTS : BLOCK_POINTS);
  }

  function addScore(points: number): void {
    score = Math.min(MAX_SCORE, score + points);
  }

  function updateExplosions(dt: number): void {
    explosions = explosions
      .map((explosion) => ({ ...explosion, elapsed: explosion.elapsed + dt }))
      .filter((explosion) => explosion.elapsed < EXPLOSION_TIME);
  }

  function loseBall(): void {
    lives--;
    if (lives === 0) end();
    else serve();
  }

  function update(dt: number): void {
    // Al terminar la partida, las explosiones en curso acaban.
    if (phase === "playing" || phase === "over") updateExplosions(dt);
    if (phase !== "playing") return;
    // Al completar un nivel, la paleta y la pelota se quedan quietas.
    if (stage === "clearing" && explosions.length === 0) stage = "cleared";
    if (stage === "clearing" || stage === "cleared") return;
    updatePaddle(dt);
    if (stage === "serve") ball = ballOnPaddle(paddleX);
    else updateBall(dt);
    emit();
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  /** Sin línea abajo: por ahí cae la pelota. */
  function drawBorder(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = look.border;
    ctx.shadowBlur = look.glow;
    ctx.shadowColor = look.border;
    ctx.fillRect(FIELD_X - look.wall, 0, BORDER + look.wall, H);
    ctx.fillRect(FIELD_RIGHT - BORDER, 0, BORDER + look.wall, H);
    ctx.fillRect(FIELD_X, 0, FIELD_W, BORDER);
    ctx.shadowBlur = 0;
  }

  function drawLeftPanel(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = "right";
    ctx.font = "13px monospace";
    ctx.fillStyle = look.label;
    ctx.fillText("BLOQUES", LEFT_X, 44);
    ctx.font = "bold 34px monospace";
    ctx.fillStyle = look.value;
    ctx.fillText(String(blocks.length), LEFT_X, 80);
  }

  function drawRightPanel(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = "left";
    ctx.font = "13px monospace";
    ctx.fillStyle = look.label;
    if (!display.touch) {
      ctx.fillText(`SONIDO ${sound.isMuted() ? "NO" : "SÍ"} · M`, RIGHT_X, 44);
      ctx.fillText(`SKIN ${skin.name} · K`, RIGHT_X, 66);
    }
    if (!skin.credit) return;
    ctx.font = "12px monospace";
    ctx.fillText(skin.credit, RIGHT_X, 572);
  }

  /** Aviso de nivel completado. El velo cubre solo el campo. */
  function drawNotice(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = look.veil;
    ctx.fillRect(FIELD_X, 0, FIELD_W, H);
    ctx.textAlign = "center";
    ctx.font = "bold 28px monospace";
    ctx.fillStyle = look.notice;
    ctx.fillText(`NIVEL ${level} COMPLETADO`, W / 2, H / 2 - 10);
    ctx.font = "16px monospace";
    ctx.fillStyle = look.value;
    ctx.fillText(
      display.touch
        ? "PULSA SACAR PARA CONTINUAR"
        : "ESPACIO O CLIC PARA CONTINUAR",
      W / 2,
      H / 2 + 26,
    );
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = look.background;
    ctx.fillRect(0, 0, W, H);

    drawBorder(ctx);
    for (const block of blocks) sprites.drawBlock(ctx, block, look);
    for (const explosion of explosions) {
      sprites.drawExplosion(ctx, explosion, look);
    }
    sprites.drawPaddle(ctx, paddleX, look);
    sprites.drawBall(ctx, ball, look);
    drawLeftPanel(ctx);
    drawRightPanel(ctx);

    if (stage === "cleared") drawNotice(ctx);
  }

  // ── Fases ─────────────────────────────────────────────────────────────────

  function start(): void {
    phase = "playing";
    lastTime = null;
    sound.resume();
    emit();
  }

  function pause(): void {
    if (phase !== "playing") return;
    phase = "paused";
    releaseInput();
    sound.suspend();
    emit();
  }

  function resume(): void {
    if (phase !== "paused") return;
    phase = "playing";
    lastTime = null;
    sound.resume();
    emit();
  }

  function end(): void {
    if (phase === "over") return;
    phase = "over";
    releaseInput();
    emit();
    callbacks.onGameOver(score);
  }

  function restart(): void {
    resetGame();
    releaseInput();
    phase = "ready";
    lastTime = null;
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
    if (code === "KeyM") {
      toggleSound();
      return;
    }
    if (code === "KeyK") {
      changeSkin(nextSkin(skin));
      return;
    }
    if (phase === "ready") {
      if (code === "Space") start();
      return;
    }
    if (phase !== "playing") return;
    if (code === "Space") {
      act();
      emit();
    } else heldKeys.add(code);
  }

  function toggleSound(): void {
    sound.toggleMuted();
    // En pausa no se dibuja: se pide una imagen con el cambio.
    needsRedraw = true;
  }

  function onKeyup(event: KeyboardEvent): void {
    release(event.code);
  }

  function release(code: string): void {
    heldKeys.delete(code);
  }

  function releaseInput(): void {
    heldKeys.clear();
    pointerX = null;
  }

  // ── Puntero ─────────────────────────────────────────────────────────────────

  // Tocar el canvas no hace nada: en táctil se juega con los botones.
  function onPointerMove(event: PointerEvent): void {
    if (event.pointerType === "touch") return;
    if (!canvas || phase !== "playing") return;
    if (stage === "clearing" || stage === "cleared") return;
    const rect = canvas.getBoundingClientRect();
    const { x, w } = view();
    pointerX = x + ((event.clientX - rect.left) * w) / rect.width;
  }

  // Un doble clic seleccionaría texto de la página.
  function onMouseDown(event: MouseEvent): void {
    if (event.button === 0) event.preventDefault();
  }

  function onPointerDown(event: PointerEvent): void {
    if (event.pointerType === "touch" || event.button !== 0) return;
    if (phase !== "playing") return;
    act();
    emit();
  }

  function onVisibilityChange(): void {
    if (document.hidden) pause();
  }

  // ── Canvas ────────────────────────────────────────────────────────────────

  /** Parte del mundo que se ve: entero, o solo el campo en la vista estrecha. */
  function view(): { x: number; w: number } {
    return display.narrow ? { x: FIELD_X, w: FIELD_W } : { x: 0, w: W };
  }

  function setDisplay(next: Display): void {
    display = next;
    resizeCanvas();
  }

  function resizeCanvas(): void {
    if (!canvas || !ctx) return;
    const { x, w } = view();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = w * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, -x * dpr, 0);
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
    window.addEventListener("keyup", onKeyup);
    // Sin foco no llega el keyup, y la tecla se quedaría pulsada.
    window.addEventListener("blur", releaseInput);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("mousedown", onMouseDown);
    document.addEventListener("visibilitychange", onVisibilityChange);
    watchDpr();

    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function detach(): void {
    if (!canvas) return;
    pause();
    sound.close();

    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;

    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("keyup", onKeyup);
    window.removeEventListener("blur", releaseInput);
    canvas.removeEventListener("pointermove", onPointerMove);
    canvas.removeEventListener("pointerdown", onPointerDown);
    canvas.removeEventListener("mousedown", onMouseDown);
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
    sound: {
      isMuted: sound.isMuted,
      subscribe: sound.onMutedChange,
      toggle: toggleSound,
    },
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
