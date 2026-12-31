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
  BOARD_H,
  BOARD_W,
  BOARD_X,
  BOARD_Y,
  CELL,
  COLS,
  COMBO_SHAKE_BASE,
  COMBO_SHAKE_FROM,
  COMBO_SHAKE_MAX,
  COMBO_SHAKE_STEP,
  COMBO_SHAKE_TIME,
  DOWN_REPEAT,
  FREEZE_TIME,
  FREEZE_VEIL_ALPHA,
  GHOST_ALPHA,
  H,
  HARD_DROP_POINTS,
  LEFT_X,
  NARROW_VIEW,
  NARROW_X,
  LINES_PER_POWER,
  LOCK_DELAY,
  LOCK_RESETS,
  NEXT_CELLS,
  NEXT_Y,
  POWER_BLOCK_POINTS,
  POWER_INFO,
  PULSE_TIME,
  RIGHT_X,
  ROWS,
  SHAKES,
  SIDE_DELAY,
  SIDE_REPEAT,
  SOFT_DROP_POINTS,
  W,
} from "./constants";
import { createEffects, drawOutlinedText } from "./effects";
import type { BannerLine } from "./effects";
import {
  applyPower,
  clearPoints,
  collides,
  createBag,
  createBoard,
  createPiece,
  dropInterval,
  fillsTCorners,
  fullRows,
  ghostY,
  isEmpty,
  levelFor,
  mergePiece,
  movePiece,
  pieceCells,
  pieceCenter,
  randomPower,
  removeRows,
  rowBlocks,
  rotatePiece,
  tSpinPoints,
} from "./entities";
import type { Board, Clear, Piece, PieceType, Power } from "./entities";
import {
  drawBlock,
  loadMode,
  loadSkin,
  nextSkin,
  saveMode,
  saveSkin,
  SKINS,
} from "./skins";
import type { Look, Skin } from "./skins";
import { createSound } from "./sound";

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

/**
 * Borde y letra de una pieza con power-up. `x` e `y` son el origen en píxeles
 * de la rejilla en la que está la pieza. `pulse`, de -1 a 1, es el momento del
 * latido: cambia el tamaño y no la opacidad, para que siempre contraste.
 */
function drawPowerMark(
  ctx: CanvasRenderingContext2D,
  look: Look,
  piece: Piece,
  power: Power,
  x: number,
  y: number,
  pulse: number,
): void {
  const { letter } = POWER_INFO[power];
  ctx.save();
  ctx.strokeStyle = look.tones[power];
  ctx.lineWidth = 3 + pulse;
  for (const cell of pieceCells(piece)) {
    ctx.strokeRect(
      x + cell.x * CELL + 1.5,
      y + cell.y * CELL + 1.5,
      CELL - 3,
      CELL - 3,
    );
  }
  const center = pieceCenter(piece);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `bold ${26 + 3 * pulse}px monospace`;
  drawOutlinedText(
    ctx,
    letter,
    x + (center.x + 0.5) * CELL,
    y + (center.y + 0.5) * CELL,
    look,
    power,
  );
  ctx.restore();
}

/** Etiqueta con su valor debajo. `y` es la línea base de la etiqueta. */
function drawStat(
  ctx: CanvasRenderingContext2D,
  look: Look,
  label: string,
  value: string,
  x: number,
  y: number,
  size: number,
): void {
  ctx.font = "14px monospace";
  ctx.fillStyle = look.tones.label;
  ctx.fillText(label, x, y);
  ctx.font = `bold ${size}px monospace`;
  ctx.fillStyle = look.tones.value;
  ctx.fillText(value, x, y + size + 6);
}

/** Líneas de una rejilla de celdas, sin el borde exterior. */
function drawGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  cols: number,
  rows: number,
  color: string,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 1; c < cols; c++) {
    ctx.moveTo(x + c * CELL, y);
    ctx.lineTo(x + c * CELL, y + rows * CELL);
  }
  for (let r = 1; r < rows; r++) {
    ctx.moveTo(x, y + r * CELL);
    ctx.lineTo(x + cols * CELL, y + r * CELL);
  }
  ctx.stroke();
}

function pointsLine(points: number, size: number): BannerLine {
  return {
    text: `+${points.toLocaleString("es-ES")}`,
    tone: "value",
    size,
  };
}

const TSPIN_LINE: BannerLine = {
  text: "GIRO EN T",
  tone: "tSpin",
  size: 28,
};

/** Renglones del rótulo de una limpieza, en el orden en que se leen. */
function clearBanner(clear: Clear, points: number): BannerLine[] {
  const { lines, combo } = clear;
  const banner: BannerLine[] = [];
  if (clear.chained) {
    banner.push({ text: "ENCADENADO ×1,5", tone: "chain", size: 18 });
  }
  if (clear.tSpin) banner.push(TSPIN_LINE);
  banner.push({
    text: lines === 1 ? "1 LÍNEA" : `${lines} LÍNEAS`,
    tone: lines >= 4 ? "four" : "value",
    size: lines >= 4 ? 34 : 22,
  });
  if (combo >= 2) {
    const size = 22 + Math.min(combo, 8) * 2;
    banner.push({ text: `COMBO ×${combo}`, tone: "combo", size });
  }
  if (clear.clean) {
    banner.push({ text: "TABLERO LIMPIO", tone: "clean", size: 26 });
  }
  banner.push(pointsLine(points, 20));
  return banner;
}

export const createCaidaEngine: CreateEngine = (callbacks) => {
  // ── Partida ───────────────────────────────────────────────────────────────
  let phase: EnginePhase = "ready";
  let score = 0;
  let level = 1;
  let lines = 0;
  let combo = 0;
  // La última limpieza fue difícil: 4 líneas o más, o un giro en T.
  let chainActive = false;
  let board: Board = createBoard();
  let bag: PieceType[] = createBag();
  let current: Piece = drawPiece();
  let next: Piece = drawPiece();
  let dropTimer = 0;
  let lockTimer = 0;
  let lockResets = 0;
  // La última acción de la pieza fue un giro.
  let justRotated = false;
  // La próxima pieza que entre en "SIGUIENTE" llevará un power-up.
  let powerPending = false;
  let freezeTimer = 0;
  let pulseTimer = 0;
  const effects = createEffects();

  // ── Preferencias ──────────────────────────────────────────────────────────
  // No se reinician con la partida.
  let skin = loadSkin();
  let mode = loadMode();
  let look: Look = skin.looks.dark; // `attach` lo ajusta al modo elegido
  let appearance: Appearance = { skinId: skin.id, mode };
  const appearanceListeners = new Set<() => void>();
  const sound = createSound();

  // ── Teclas mantenidas ─────────────────────────────────────────────────────
  // Direcciones laterales pulsadas, en orden: manda la última.
  let sides: (-1 | 1)[] = [];
  let sideTimer = 0;
  let downHeld = false;
  let downTimer = 0;

  // ── Conexión con el canvas ────────────────────────────────────────────────
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let needsRedraw = false;
  let display: Display = { touch: false, narrow: false };
  let dprQuery: MediaQueryList | null = null;
  let darkQuery: MediaQueryList | null = null;
  let lastEmitted: EngineState = INITIAL_STATE;

  function drawPiece(power: Power | null = null): Piece {
    if (bag.length === 0) bag = createBag();
    return createPiece(bag.pop()!, power);
  }

  function resetGame(): void {
    score = 0;
    level = 1;
    lines = 0;
    combo = 0;
    chainActive = false;
    powerPending = false;
    freezeTimer = 0;
    pulseTimer = 0;
    effects.clear();
    board = createBoard();
    bag = createBag();
    current = drawPiece();
    next = drawPiece();
    resetPieceState();
  }

  function resetPieceState(): void {
    dropTimer = 0;
    lockTimer = 0;
    lockResets = 0;
    justRotated = false;
  }

  function releaseKeys(): void {
    sides = [];
    downHeld = false;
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

  function spawn(): void {
    current = next;
    next = drawPiece(powerPending ? randomPower() : null);
    powerPending = false;
    resetPieceState();
    if (collides(board, current)) end();
  }

  function lockPiece(): void {
    const tSpin = justRotated && fillsTCorners(board, current);
    board = mergePiece(board, current);
    // Los textos de una misma pieza van juntos en un solo rótulo.
    const banner = current.power ? triggerPower(current, current.power) : [];
    banner.push(...clearLines(tSpin));
    effects.showBanner(banner);
    spawn();
  }

  /** Aplica el power-up y devuelve sus renglones del rótulo. */
  function triggerPower(piece: Piece, power: Power): BannerLine[] {
    const result = applyPower(board, piece);
    board = result.board;
    if (power === "freeze") freezeTimer = FREEZE_TIME;

    sound.playPower(power);
    const blocks = result.destroyed;
    effects.burst(blocks);
    if (power === "tint") effects.fadeBlocks(blocks);
    if (power === "bomb" || power === "gravity" || power === "ray") {
      effects.startShake(SHAKES[power].amplitude, SHAKES[power].time);
    }

    const { name } = POWER_INFO[power];
    const banner: BannerLine[] = [{ text: name, tone: power, size: 28 }];
    if (blocks.length > 0) {
      const points = blocks.length * POWER_BLOCK_POINTS * level;
      addScore(points);
      banner.push(pointsLine(points, 18));
    }
    return banner;
  }

  /** Quita las filas completas y devuelve los renglones del rótulo. */
  function clearLines(tSpin: boolean): BannerLine[] {
    const rows = fullRows(board);
    if (rows.length === 0) {
      combo = 0;
      if (!tSpin) return [];
      const points = tSpinPoints(level);
      addScore(points);
      sound.playTSpin();
      return [TSPIN_LINE, pointsLine(points, 20)];
    }

    effects.flashRows(rows);
    effects.burst(rowBlocks(board, rows));
    board = removeRows(board, rows);
    combo++;
    const hard = tSpin || rows.length >= 4;
    const clear: Clear = {
      lines: rows.length,
      tSpin,
      chained: hard && chainActive,
      clean: isEmpty(board),
      combo,
    };
    chainActive = hard;
    shakeForClear(clear, hard);
    sound.playClear(clear);

    // El nivel aplicado es el de antes de sumar las líneas.
    const points = clearPoints(clear, level);
    addScore(points);
    const powersBefore = Math.floor(lines / LINES_PER_POWER);
    lines += rows.length;
    if (Math.floor(lines / LINES_PER_POWER) > powersBefore) powerPending = true;
    level = levelFor(lines);
    return clearBanner(clear, points);
  }

  function shakeForClear(clear: Clear, hard: boolean): void {
    if (clear.clean) {
      effects.startShake(SHAKES.clean.amplitude, SHAKES.clean.time);
    } else if (hard) {
      effects.startShake(SHAKES.hard.amplitude, SHAKES.hard.time);
    } else if (clear.combo >= COMBO_SHAKE_FROM) {
      const steps = Math.min(clear.combo, COMBO_SHAKE_MAX);
      effects.startShake(
        COMBO_SHAKE_BASE + steps * COMBO_SHAKE_STEP,
        COMBO_SHAKE_TIME,
      );
    }
  }

  function addScore(points: number): void {
    score = Math.min(MAX_SCORE, score + points);
  }

  function isGrounded(): boolean {
    return movePiece(board, current, 0, 1) === null;
  }

  /** Baja una fila si puede. Bajar pone a 0 la caída y el margen de fijado. */
  function stepDown(): boolean {
    const fallen = movePiece(board, current, 0, 1);
    if (!fallen) return false;
    current = fallen;
    dropTimer = 0;
    lockTimer = 0;
    justRotated = false;
    return true;
  }

  /** Aplica un movimiento lateral o un giro. `null` si no cabía. */
  function shiftTo(moved: Piece | null, rotated: boolean): void {
    if (!moved) return;
    // Cuenta si estaba apoyada antes de moverse.
    if (isGrounded() && lockResets < LOCK_RESETS) {
      lockTimer = 0;
      lockResets++;
    }
    current = moved;
    justRotated = rotated;
  }

  function moveSide(dir: -1 | 1): void {
    shiftTo(movePiece(board, current, dir, 0), false);
  }

  function rotate(dir: 1 | -1): void {
    shiftTo(rotatePiece(board, current, dir), true);
  }

  function softDrop(): void {
    if (stepDown()) addScore(SOFT_DROP_POINTS);
  }

  function hardDrop(): void {
    const landing = ghostY(board, current);
    if (landing > current.y) justRotated = false;
    addScore((landing - current.y) * HARD_DROP_POINTS);
    current = { ...current, y: landing };
    lockPiece();
  }

  function updateHeldKeys(dt: number): void {
    const side = sides.at(-1);
    if (side) {
      sideTimer -= dt;
      while (sideTimer <= 0) {
        sideTimer += SIDE_REPEAT;
        moveSide(side);
      }
    }
    if (downHeld) {
      downTimer -= dt;
      while (downTimer <= 0) {
        downTimer += DOWN_REPEAT;
        softDrop();
      }
    }
  }

  function updateFall(dt: number): void {
    if (isGrounded()) {
      dropTimer = 0;
      lockTimer += dt;
      if (lockTimer >= LOCK_DELAY) lockPiece();
      return;
    }
    dropTimer += dt;
    const interval = dropInterval(level);
    if (dropTimer >= interval) {
      const rest = dropTimer - interval;
      stepDown();
      dropTimer = rest;
    }
  }

  function update(dt: number): void {
    // Al terminar la partida, los efectos en curso acaban.
    if (phase === "playing" || phase === "over") effects.update(dt);
    if (phase !== "playing") return;
    pulseTimer = (pulseTimer + dt) % PULSE_TIME;
    updateHeldKeys(dt);
    // Congelar detiene la caída y el margen de fijado.
    if (freezeTimer > 0) freezeTimer = Math.max(0, freezeTimer - dt);
    else updateFall(dt);
    emit();
  }

  // ── Dibujo ────────────────────────────────────────────────────────────────

  function setGlow(ctx: CanvasRenderingContext2D, type: PieceType): void {
    if (look.glow === 0) return;
    ctx.shadowColor = look.pieces[type].color;
    ctx.shadowBlur = look.glow;
  }

  function drawPieceCells(ctx: CanvasRenderingContext2D, piece: Piece): void {
    for (const { x, y } of pieceCells(piece)) {
      drawBlock(ctx, look, BOARD_X + x * CELL, BOARD_Y + y * CELL, piece.type);
    }
  }

  /** Silueta del fantasma, solo por los lados que dan al exterior. */
  function drawGhostOutline(ctx: CanvasRenderingContext2D, ghost: Piece): void {
    const cells = pieceCells(ghost);
    const has = (x: number, y: number) =>
      cells.some((cell) => cell.x === x && cell.y === y);
    ctx.strokeStyle = look.ghost;
    ctx.lineWidth = 2;
    ctx.lineCap = "square";
    ctx.beginPath();
    for (const { x, y } of cells) {
      // Un píxel hacia dentro, para no pisar los bloques vecinos.
      const open = {
        left: has(x - 1, y) ? 0 : 1,
        right: has(x + 1, y) ? 0 : 1,
        top: has(x, y - 1) ? 0 : 1,
        bottom: has(x, y + 1) ? 0 : 1,
      };
      const left = BOARD_X + x * CELL + open.left;
      const right = BOARD_X + (x + 1) * CELL - open.right;
      const top = BOARD_Y + y * CELL + open.top;
      const bottom = BOARD_Y + (y + 1) * CELL - open.bottom;
      if (open.left) {
        ctx.moveTo(left, top);
        ctx.lineTo(left, bottom);
      }
      if (open.right) {
        ctx.moveTo(right, top);
        ctx.lineTo(right, bottom);
      }
      if (open.top) {
        ctx.moveTo(left, top);
        ctx.lineTo(right, top);
      }
      if (open.bottom) {
        ctx.moveTo(left, bottom);
        ctx.lineTo(right, bottom);
      }
    }
    ctx.stroke();
  }

  function drawPowerGhost(
    ctx: CanvasRenderingContext2D,
    ghost: Piece,
    power: Power,
  ): void {
    ctx.strokeStyle = look.tones[power];
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    for (const { x, y } of pieceCells(ghost)) {
      ctx.strokeRect(
        BOARD_X + x * CELL + 2.5,
        BOARD_Y + y * CELL + 2.5,
        CELL - 5,
        CELL - 5,
      );
    }
  }

  function drawFreeze(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.globalAlpha = FREEZE_VEIL_ALPHA;
    ctx.fillStyle = look.tones.freeze;
    ctx.fillRect(BOARD_X, BOARD_Y, BOARD_W, BOARD_H);
    ctx.globalAlpha = 1;
    ctx.textAlign = "center";
    ctx.font = "bold 20px monospace";
    drawOutlinedText(
      ctx,
      `CONGELADO ${freezeTimer.toFixed(1)}s`,
      BOARD_X + BOARD_W / 2,
      BOARD_Y + 28,
      look,
      "freeze",
    );
    ctx.restore();
  }

  /** Líneas, combo y encadenado, con la alineación de texto que haya puesta. */
  function drawLinesPanel(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
  ): void {
    drawStat(ctx, look, "LÍNEAS", String(lines), x, y, 34);
    const comboText = combo >= 2 ? `×${combo}` : "—";
    drawStat(ctx, look, "COMBO", comboText, x, y + 80, 34);
    if (!chainActive) return;
    ctx.font = "bold 18px monospace";
    ctx.fillStyle = look.tones.value;
    ctx.fillText("ENCADENADO", x, y + 162);
  }

  function drawLeftPanel(ctx: CanvasRenderingContext2D): void {
    ctx.textAlign = "right";
    drawLinesPanel(ctx, LEFT_X, 44);
    if (display.touch) return;
    ctx.font = "14px monospace";
    ctx.fillStyle = look.tones.label;
    const soundState = sound.isMuted() ? "NO" : "SÍ";
    ctx.fillText(`SONIDO ${soundState} · M`, LEFT_X, 548);
    ctx.fillText(`SKIN ${skin.name} · K`, LEFT_X, 572);
  }

  /** Texto de "CARGA", en los renglones que caben en el panel. */
  function chargeText(): string[] {
    if (current.power) {
      const { name } = POWER_INFO[current.power];
      return display.narrow
        ? ["HABILIDAD", name, "ACTIVA"]
        : [`HABILIDAD ${name}`, "ACTIVA"];
    }
    if (next.power) {
      const { name } = POWER_INFO[next.power];
      return display.narrow ? [name, "SIGUIENTE"] : [`${name} SIGUIENTE`];
    }
    const left = LINES_PER_POWER - (lines % LINES_PER_POWER);
    return [left === 1 ? "EN 1 LÍNEA" : `EN ${left} LÍNEAS`];
  }

  /** Pieza siguiente y carga, desde `left`. */
  function drawNextPanel(ctx: CanvasRenderingContext2D, left: number): void {
    ctx.textAlign = "left";
    ctx.font = "14px monospace";
    ctx.fillStyle = look.tones.label;
    ctx.fillText("SIGUIENTE", left, 44);

    const side = NEXT_CELLS * CELL;
    drawGrid(ctx, left, NEXT_Y, NEXT_CELLS, NEXT_CELLS, look.grid);
    ctx.strokeStyle = look.grid;
    ctx.lineWidth = 2;
    ctx.strokeRect(left, NEXT_Y, side, side);

    // Encajada en la rejilla y lo más centrada posible.
    const free = NEXT_CELLS - next.shape.length;
    const placed = { ...next, x: Math.floor(free / 2), y: Math.ceil(free / 2) };
    ctx.save();
    setGlow(ctx, next.type);
    for (const { x, y } of pieceCells(placed)) {
      drawBlock(ctx, look, left + x * CELL, NEXT_Y + y * CELL, next.type);
    }
    ctx.restore();
    if (next.power) {
      drawPowerMark(ctx, look, placed, next.power, left, NEXT_Y, 0);
    }

    const [charge, ...rest] = chargeText();
    drawStat(ctx, look, "CARGA", charge, left, 206, 18);
    rest.forEach((text, i) => ctx.fillText(text, left, 254 + i * 24));
  }

  function draw(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = look.background;
    ctx.fillRect(0, 0, W, H);

    // La sacudida mueve el tablero, no los paneles.
    const shake = effects.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    drawBoard(ctx);
    ctx.restore();

    if (display.narrow) {
      drawNextPanel(ctx, NARROW_X);
      drawLinesPanel(ctx, NARROW_X, 330);
    } else {
      drawLeftPanel(ctx);
      drawNextPanel(ctx, RIGHT_X);
    }
  }

  function drawBoard(ctx: CanvasRenderingContext2D): void {
    drawGrid(ctx, BOARD_X, BOARD_Y, COLS, ROWS, look.grid);

    board.forEach((row, r) =>
      row.forEach((cell, c) => {
        if (cell !== 0) {
          drawBlock(ctx, look, BOARD_X + c * CELL, BOARD_Y + r * CELL, cell);
        }
      }),
    );

    const landing = ghostY(board, current);
    if (landing !== current.y) {
      ctx.save();
      ctx.globalAlpha = GHOST_ALPHA;
      const ghost = { ...current, y: landing };
      drawPieceCells(ctx, ghost);
      ctx.globalAlpha = 1;
      if (current.power) drawPowerGhost(ctx, ghost, current.power);
      else drawGhostOutline(ctx, ghost);
      ctx.restore();
    }

    ctx.save();
    setGlow(ctx, current.type);
    drawPieceCells(ctx, current);
    ctx.restore();
    if (current.power) {
      const wave = Math.sin((pulseTimer / PULSE_TIME) * Math.PI * 2);
      drawPowerMark(ctx, look, current, current.power, BOARD_X, BOARD_Y, wave);
    }

    effects.drawBlocks(ctx, look);
    if (freezeTimer > 0) drawFreeze(ctx);

    // Por fuera de las celdas, para no tapar los bloques de los bordes.
    const { wall } = look;
    ctx.strokeStyle = look.border;
    ctx.lineWidth = wall;
    ctx.strokeRect(
      BOARD_X - wall / 2,
      BOARD_Y - wall / 2,
      BOARD_W + wall,
      BOARD_H + wall,
    );

    effects.drawBanner(ctx, look);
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
    releaseKeys();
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
    if (code === "KeyK") {
      changeSkin(nextSkin(skin));
      return;
    }
    if (code === "KeyM") {
      toggleSound();
      return;
    }
    if (phase === "ready") {
      if (code === "Space") start();
      return;
    }
    if (phase === "playing") {
      onGameKey(code);
      emit();
    }
  }

  function toggleSound(): void {
    sound.toggleMuted();
    // En pausa no se dibuja: se pide una imagen con el cambio.
    needsRedraw = true;
  }

  function onGameKey(code: string): void {
    switch (code) {
      case "ArrowLeft":
        pressSide(-1);
        break;
      case "ArrowRight":
        pressSide(1);
        break;
      case "ArrowDown":
        downHeld = true;
        downTimer = DOWN_REPEAT;
        softDrop();
        break;
      case "ArrowUp":
      case "KeyX":
        rotate(1);
        break;
      case "KeyZ":
        rotate(-1);
        break;
      case "Space":
        hardDrop();
        break;
    }
  }

  function pressSide(dir: -1 | 1): void {
    sides = [...sides.filter((side) => side !== dir), dir];
    sideTimer = SIDE_DELAY;
    moveSide(dir);
  }

  function releaseSide(dir: -1 | 1): void {
    // Al soltar la que manda, la otra vuelve a esperar antes de repetir.
    if (sides.at(-1) === dir) sideTimer = SIDE_DELAY;
    sides = sides.filter((side) => side !== dir);
  }

  function onKeyup(event: KeyboardEvent): void {
    release(event.code);
  }

  function release(code: string): void {
    if (code === "ArrowLeft") releaseSide(-1);
    else if (code === "ArrowRight") releaseSide(1);
    else if (code === "ArrowDown") downHeld = false;
  }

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

    darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    darkQuery.addEventListener("change", updateLook);
    updateLook();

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
    sound.close();

    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;

    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("keyup", onKeyup);
    window.removeEventListener("blur", releaseKeys);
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
