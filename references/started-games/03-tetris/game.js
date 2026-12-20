'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

// Paleta activa: se reasigna al cambiar de skin (ver SKINS / applySkin)
let COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#90caf9', // J - azul pálido
  '#ffb74d', // L - orange
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
];

const T_TYPE = 3;

const LINE_SCORES = [0, 100, 300, 500, 800];
const TSPIN_SCORES = [400, 800, 1200, 1600];   // T-spin sin líneas, single, double, triple
const PC_SCORES = [0, 800, 1200, 1800, 2000];  // bonus extra por Perfect Clear
const B2B_FACTOR = 1.5;                         // Tetris / T-spin consecutivos
const LINE_NAMES = ['', 'SINGLE', 'DOUBLE', 'TRIPLE', 'TETRIS'];

const BANNER_MS = 1400;
const FLASH_MS = 300;
const PARTICLE_MS = 900;
const WILD_MS = 500;

// ---- Power-ups ----
const POWERUP_EVERY = 5;        // cada N líneas la siguiente pieza trae un power-up
const FREEZE_MS = 5000;
const POWER_BLOCK_POINTS = 10;  // × nivel por cada bloque destruido (Bomba / Tinte)
const POWERS = ['bomb', 'ray', 'tint', 'gravity', 'freeze'];
const POWER_INFO = {
  bomb:    { name: 'BOMBA',     icon: '💣', color: '#ff7043' },
  ray:     { name: 'RAYO',      icon: '⚡', color: '#fff176' },
  tint:    { name: 'TINTE',     icon: '🎨', color: '#f06292' },
  gravity: { name: 'GRAVEDAD',  icon: '🌀', color: '#9575cd' },
  freeze:  { name: 'CONGELAR',  icon: '❄', color: '#81d4fa' },
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const comboEl = document.getElementById('combo');
const b2bEl = document.getElementById('b2b');
const powerEl = document.getElementById('power-info');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeBtn = document.getElementById('theme-btn');
const pauseMenu = document.getElementById('pause-menu');
const menuMain = document.getElementById('menu-main');
const menuControls = document.getElementById('menu-controls');
const startLevelEl = document.getElementById('start-level');
const skinSelect = document.getElementById('skin-select');
const recordMsg = document.getElementById('record-msg');
const nameForm = document.getElementById('name-form');
const nameInput = document.getElementById('name-input');
const recordsEl = document.getElementById('records');
const recordsBody = document.getElementById('records-body');
const bestComboEl = document.getElementById('best-combo');
const bestLinesEl = document.getElementById('best-lines');
const resetRecordsBtn = document.getElementById('reset-records-btn');
const THEME_KEY = 'tetris-theme';
const SKIN_KEY = 'tetris-skin';
const START_LEVEL_KEY = 'tetris-start-level';
const MAX_START_LEVEL = 15;
const RESUME_LOCK_MS = 200; // ignora inputs del juego justo después de cerrar el menú
let themeGrid = '#22222e'; // color de rejilla del tema claro/oscuro
let gridColor = themeGrid;  // rejilla efectiva (la skin puede sobrescribirla)

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
// Combo / bonus
let combo, b2b, lastRotate;
// Power-ups
let powerPending, freezeMs;
// Efectos visuales
let banner, flashes, particles, shake, wildFx;
// Menú de pausa / nivel inicial
let baseLevel;              // nivel con el que empezó la partida actual
let startLevel = 1;         // preferencia para la próxima partida (persistida, no se resetea en init)
let menuView = 'main';      // 'main' | 'controls'
let menuIndex = 0;
let inputLockUntil = 0;
const heldKeys = new Set(); // teclas pulsadas con el menú abierto: se ignoran hasta soltarlas

function speedFor(lvl) {
  return Math.max(100, 1000 - (lvl - 1) * 90);
}
// Récords: waiting = pantalla de inicio; maxCombo = mejor combo de la partida;
// recordEntry = entrada del top que corresponde a la partida actual; newBest = marcas superadas
let waiting = false, maxCombo, recordEntry, newBest;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function randomPiece() {
  const type = Math.floor(Math.random() * 7) + 1;
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      lastRotate = true;
      return;
    }
  }
}

// ---- T-spin (regla de las 3 esquinas) ----
function cellBlocked(x, y) {
  if (x < 0 || x >= COLS || y >= ROWS) return true; // paredes y suelo cuentan
  if (y < 0) return false;
  return board[y][x] !== 0;
}

function isTSpin() {
  if (current.type !== T_TYPE || !lastRotate) return false;
  const { x, y } = current; // la T vive en una matriz 3×3; su centro es (x+1, y+1)
  const corners = [[x, y], [x + 2, y], [x, y + 2], [x + 2, y + 2]];
  return corners.filter(([cx, cy]) => cellBlocked(cx, cy)).length >= 3;
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines(tspin) {
  const fullRows = [];
  for (let r = 0; r < ROWS; r++)
    if (board[r].every(v => v !== 0)) fullRows.push(r);
  const n = fullRows.length;

  if (!n) {
    combo = 0; // una pieza fijada sin limpiar rompe el combo (pero no el B2B)
    if (tspin) {
      const pts = TSPIN_SCORES[0] * level;
      score += pts;
      showBanner([{ text: 'T-SPIN', color: COLORS[T_TYPE], size: 30 }, { text: `+${pts}`, color: '#fff', size: 20 }]);
      sfx.tspin(0);
    }
    updateHUD();
    return;
  }

  spawnClearEffects(fullRows);
  board = board.filter(row => !row.every(v => v !== 0));
  while (board.length < ROWS) board.unshift(new Array(COLS).fill(0));

  combo++;
  maxCombo = Math.max(maxCombo, combo);
  const difficult = n === 4 || tspin;
  const b2bBonus = difficult && b2b;
  let base = tspin ? TSPIN_SCORES[n] : LINE_SCORES[n];
  if (b2bBonus) base *= B2B_FACTOR;
  let points = Math.round(base * level * combo);
  const perfect = board.every(row => row.every(v => v === 0));
  if (perfect) points += PC_SCORES[n] * level;
  b2b = difficult; // un clear "fácil" (1–3 líneas sin T-spin) rompe la cadena B2B

  score += points;
  if (Math.floor((lines + n) / POWERUP_EVERY) > Math.floor(lines / POWERUP_EVERY)) powerPending = true;
  lines += n;
  level = baseLevel + Math.floor(lines / 10);
  dropInterval = speedFor(level);

  // Texto del banner
  const msg = [];
  if (b2bBonus) msg.push({ text: 'BACK-TO-BACK', color: '#ff8a65', size: 18 });
  if (tspin) msg.push({ text: `T-SPIN ${LINE_NAMES[n]}`, color: COLORS[T_TYPE], size: 28 });
  else if (n === 4) msg.push({ text: 'TETRIS', color: COLORS[1], size: 34 });
  else msg.push({ text: LINE_NAMES[n], color: '#e0e0e0', size: 22 });
  if (combo >= 2) msg.push({ text: `COMBO x${combo}`, color: '#ffd54f', size: 22 + Math.min(combo, 8) * 2 });
  if (perfect) msg.push({ text: 'PERFECT CLEAR', color: '#f06292', size: 26 });
  msg.push({ text: `+${points.toLocaleString()}`, color: '#fff', size: 20 });
  showBanner(msg);

  // Sacudida proporcional a la jugada
  if (perfect) startShake(8, 500);
  else if (n === 4 || tspin) startShake(5, 300);
  else if (combo >= 3) startShake(2 + Math.min(combo, 6) * 0.5, 200);

  // Sonido
  if (perfect) sfx.perfect();
  else if (tspin) sfx.tspin(n);
  else if (n === 4) sfx.tetris();
  else sfx.clear(n);
  if (combo >= 2) sfx.combo(combo);
  if (b2bBonus) sfx.b2b();

  updateHUD();
  pulse(comboEl);
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  if (gy > current.y) lastRotate = false;
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const tspin = isTSpin(); // comprobar antes de fijar
  merge();
  if (current.power) applyPower(current); // muta el tablero antes de contar líneas
  clearLines(tspin);
  spawn();
}

function spawn() {
  current = next;
  next = randomPiece();
  if (powerPending) {
    next.power = POWERS[Math.floor(Math.random() * POWERS.length)];
    powerPending = false;
  }
  lastRotate = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
  updateHUD();
}

// ---- Power-ups ----
function pieceCells(piece) {
  const cells = [];
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c]) cells.push({ x: piece.x + c, y: piece.y + r });
  return cells;
}

function pieceCenter(cells) {
  const cx = cells.reduce((s, p) => s + p.x, 0) / cells.length;
  const cy = cells.reduce((s, p) => s + p.y, 0) / cells.length;
  return { cx, cy };
}

// Los bloques de cada columna caen al fondo eliminando huecos
function compactColumns() {
  for (let c = 0; c < COLS; c++) {
    const stack = [];
    for (let r = ROWS - 1; r >= 0; r--) if (board[r][c]) stack.push(board[r][c]);
    for (let r = ROWS - 1, i = 0; r >= 0; r--, i++) board[r][c] = stack[i] || 0;
  }
}

// Borra las celdas indicadas (con partículas) y devuelve cuántos bloques destruyó
function destroyCells(cells) {
  const hit = cells.filter(({ x, y }) => x >= 0 && x < COLS && y >= 0 && y < ROWS && board[y][x]);
  burstCells(hit.map(({ x, y }) => ({ x, y, color: COLORS[board[y][x]] })));
  for (const { x, y } of hit) board[y][x] = 0;
  return hit.length;
}

function applyPower(piece) {
  const info = POWER_INFO[piece.power];
  const cells = pieceCells(piece);
  let destroyed = 0;

  switch (piece.power) {
    case 'bomb': {
      const { cx, cy } = pieceCenter(cells);
      const bx = Math.round(cx), by = Math.round(cy);
      const area = [];
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) area.push({ x: bx + dx, y: by + dy });
      destroyed = destroyCells(area);
      startShake(9, 450);
      sfx.bomb();
      break;
    }
    case 'ray': {
      const row = Math.max(...cells.map(p => p.y).filter(y => y >= 0 && y < ROWS));
      if (Number.isFinite(row)) board[row].fill(piece.type); // clearLines la cuenta como línea
      startShake(3, 200);
      sfx.ray();
      break;
    }
    case 'tint': {
      const counts = new Array(COLORS.length).fill(0);
      for (const row of board) for (const v of row) if (v) counts[v]++;
      const color = counts.indexOf(Math.max(...counts));
      const now = performance.now();
      const targets = [];
      for (let r = 0; r < ROWS; r++)
        for (let c = 0; c < COLS; c++)
          if (board[r][c] === color) targets.push({ x: c, y: r });
      wildFx = targets.map(p => ({ ...p, born: now }));
      destroyed = destroyCells(targets);
      compactColumns();
      sfx.tint();
      break;
    }
    case 'gravity':
      compactColumns();
      startShake(4, 300);
      sfx.gravity();
      break;
    case 'freeze':
      freezeMs = FREEZE_MS;
      sfx.freeze();
      break;
  }

  const msg = [{ text: `${info.icon} ${info.name}`, color: info.color, size: 28 }];
  if (destroyed) {
    const pts = destroyed * POWER_BLOCK_POINTS * level;
    score += pts;
    msg.push({ text: `+${pts.toLocaleString()}`, color: '#fff', size: 18 });
  }
  showBanner(msg);
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
  comboEl.textContent = combo >= 2 ? `x${combo}` : '—';
  comboEl.classList.toggle('active', combo >= 2);
  b2bEl.classList.toggle('hidden', !b2b);
  if (!next) return;
  let text, active = false;
  if (current && current.power) { const i = POWER_INFO[current.power]; text = `${i.icon} ${i.name}`; active = true; }
  else if (next.power) { const i = POWER_INFO[next.power]; text = `${i.icon} siguiente`; active = true; }
  else { const left = POWERUP_EVERY - (lines % POWERUP_EVERY); text = `en ${left} línea${left === 1 ? '' : 's'}`; }
  powerEl.textContent = text;
  powerEl.classList.toggle('active', active);
}

function pulse(el) {
  el.classList.remove('pulse');
  void el.offsetWidth; // forzar reflow para reiniciar la animación
  el.classList.add('pulse');
}

// ---- Efectos visuales ----
function showBanner(msgLines) {
  const now = performance.now();
  // si ya hay un banner de esta misma jugada (p. ej. power-up + líneas), se anexa
  if (banner && now - banner.born < 50) banner.lines.push(...msgLines);
  else banner = { lines: msgLines, born: now };
}

function burstCells(cells) {
  const now = performance.now();
  for (const { x, y, color } of cells) {
    particles.push({
      x: x * BLOCK + BLOCK / 2,
      y: y * BLOCK + BLOCK / 2,
      vx: (Math.random() - 0.5) * 0.5,
      vy: -Math.random() * 0.45 - 0.1,
      color,
      size: 3 + Math.random() * 4,
      born: now,
    });
  }
}

function startShake(mag, ms) {
  shake = { mag, until: performance.now() + ms, ms };
}

function spawnClearEffects(rows) {
  const now = performance.now();
  for (const r of rows) {
    flashes.push({ row: r, born: now });
    burstCells(board[r].map((v, c) => ({ x: c, y: r, color: COLORS[v] })));
  }
}

// Brillo + icono sobre una pieza con power-up.
// live = true en la pieza que cae (pulso animado y destellos); false en la vista previa (brillo fijo).
function drawPowerMark(context, piece, ox, oy, size, now, live) {
  const info = POWER_INFO[piece.power];
  const wave = live ? 0.5 + 0.5 * Math.sin(now / 140) : 1; // 0..1
  const cells = [];
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c]) cells.push([ox + c, oy + r]);
  const cx = (cells.reduce((s, p) => s + p[0], 0) / cells.length + 0.5) * size;
  const cy = (cells.reduce((s, p) => s + p[1], 0) / cells.length + 0.5) * size;

  context.save();
  context.shadowColor = info.color;

  // velo de color sobre los bloques
  context.fillStyle = info.color;
  context.globalAlpha = 0.18 + 0.22 * wave;
  for (const [x, y] of cells) context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);

  // borde luminoso
  context.strokeStyle = info.color;
  context.lineWidth = 3;
  context.shadowBlur = 12 + 12 * wave;
  context.globalAlpha = 0.75 + 0.25 * wave;
  for (const [x, y] of cells) context.strokeRect(x * size + 2.5, y * size + 2.5, size - 5, size - 5);

  // destellos alrededor de la pieza (solo en la que cae)
  if (live) {
    context.shadowBlur = 8;
    context.fillStyle = '#ffffff';
    const tick = Math.floor(now / 160);
    for (let i = 0; i < 5; i++) {
      const h = Math.sin((tick + i * 7.31) * 12.9898) * 43758.5453; // pseudoaleatorio estable por tick
      const rnd = h - Math.floor(h);
      const [x, y] = cells[Math.floor(rnd * cells.length)];
      const px = (x + ((rnd * 7.7) % 1)) * size;
      const py = (y + ((rnd * 13.3) % 1)) * size;
      const s = 2 + ((rnd * 31) % 1) * 3;
      context.globalAlpha = 0.5 + 0.5 * wave;
      context.fillRect(px - s, py - 0.75, s * 2, 1.5); // estrella de 4 puntas
      context.fillRect(px - 0.75, py - s, 1.5, s * 2);
    }
  }

  // icono con latido
  context.globalAlpha = 1;
  context.shadowBlur = 10;
  context.font = `${Math.round(size * (0.7 + 0.12 * wave))}px system-ui, sans-serif`;
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(info.icon, cx, cy);
  context.restore();
}

// Contorno de la sombra (ghost) con el color del power-up
function drawPowerGhost(piece, gy) {
  const info = POWER_INFO[piece.power];
  ctx.save();
  ctx.strokeStyle = info.color;
  ctx.globalAlpha = 0.6;
  ctx.lineWidth = 1.5;
  ctx.setLineDash([4, 3]);
  for (let r = 0; r < piece.shape.length; r++)
    for (let c = 0; c < piece.shape[r].length; c++)
      if (piece.shape[r][c])
        ctx.strokeRect((piece.x + c) * BLOCK + 2.5, (gy + r) * BLOCK + 2.5, BLOCK - 5, BLOCK - 5);
  ctx.restore();
}

function drawEffects(now) {
  // comodines del Tinte: bloques blancos que se desvanecen
  wildFx = wildFx.filter(w => now - w.born < WILD_MS);
  for (const w of wildFx) {
    const t = (now - w.born) / WILD_MS;
    ctx.globalAlpha = 0.9 * (1 - t);
    ctx.fillStyle = `hsl(${(w.x * 36 + w.y * 18 + now / 3) % 360}, 90%, 75%)`;
    ctx.fillRect(w.x * BLOCK + 1, w.y * BLOCK + 1, BLOCK - 2, BLOCK - 2);
  }
  ctx.globalAlpha = 1;

  // congelación activa: velo azul + cuenta atrás
  if (freezeMs > 0) {
    ctx.fillStyle = 'rgba(129, 212, 250, 0.12)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = '800 20px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    const label = `❄ ${(freezeMs / 1000).toFixed(1)}s`;
    ctx.strokeText(label, canvas.width / 2, 10);
    ctx.fillStyle = POWER_INFO.freeze.color;
    ctx.fillText(label, canvas.width / 2, 10);
  }

  // destello de filas eliminadas
  flashes = flashes.filter(f => now - f.born < FLASH_MS);
  for (const f of flashes) {
    ctx.globalAlpha = 0.7 * (1 - (now - f.born) / FLASH_MS);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, f.row * BLOCK, COLS * BLOCK, BLOCK);
  }

  // partículas (posición analítica: x0 + v·t, y0 + v·t + ½·g·t²)
  particles = particles.filter(p => now - p.born < PARTICLE_MS);
  for (const p of particles) {
    const t = now - p.born;
    ctx.globalAlpha = 1 - t / PARTICLE_MS;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x + p.vx * t, p.y + p.vy * t + 0.0008 * t * t, p.size, p.size);
  }
  ctx.globalAlpha = 1;

  // banner de texto
  if (banner) {
    const t = now - banner.born;
    if (t > BANNER_MS) { banner = null; return; }
    const k = t / BANNER_MS;
    const scale = t < 120 ? 0.6 + 0.4 * (t / 120) : 1;
    ctx.globalAlpha = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    const totalH = banner.lines.reduce((h, l) => h + l.size + 6, 0);
    let y = canvas.height * 0.4 - totalH / 2 - k * 30;
    for (const l of banner.lines) {
      const size = Math.round(l.size * scale);
      y += (l.size + 6) / 2;
      ctx.font = `800 ${size}px system-ui, -apple-system, sans-serif`;
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(l.text, canvas.width / 2, y);
      ctx.fillStyle = l.color;
      ctx.fillText(l.text, canvas.width / 2, y);
      y += (l.size + 6) / 2;
    }
    ctx.globalAlpha = 1;
  }
}

// ---- Sonido (Web Audio, sintetizado) ----
let audioCtx = null;
let muted = false;

function ensureAudio() {
  try {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume();
  } catch (e) { audioCtx = null; }
}

function tone(freq, delay, dur, type = 'square', vol = 0.06, freqEnd) {
  if (!audioCtx || muted) return;
  const t0 = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (freqEnd) osc.frequency.exponentialRampToValueAtTime(freqEnd, t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

const semis = (base, s) => base * Math.pow(2, s / 12);

const sfx = {
  clear(n) {
    for (let i = 0; i < n; i++) tone(semis(392, i * 4), i * 0.05, 0.15);
  },
  tetris() {
    [0, 4, 7, 12].forEach((s, i) => tone(semis(523, s), i * 0.07, 0.22));
  },
  tspin(n) {
    tone(300, 0, 0.25, 'sawtooth', 0.05, 900);
    for (let i = 0; i < n; i++) tone(semis(660, i * 5), 0.15 + i * 0.07, 0.18, 'triangle', 0.08);
  },
  combo(c) {
    tone(semis(440, Math.min(c - 1, 12) * 2), 0.12, 0.12, 'triangle', 0.08);
  },
  b2b() {
    tone(1318, 0.25, 0.25, 'sine', 0.07);
    tone(1760, 0.32, 0.3, 'sine', 0.06);
  },
  perfect() {
    [0, 4, 7, 12, 16, 19, 24].forEach((s, i) => tone(semis(523, s), i * 0.08, 0.3, 'triangle', 0.08));
  },
  bomb() {
    tone(160, 0, 0.45, 'sawtooth', 0.09, 40);
    tone(90, 0.02, 0.5, 'square', 0.06, 30);
  },
  ray() {
    tone(2000, 0, 0.25, 'sawtooth', 0.05, 300);
  },
  tint() {
    [0, 3, 7, 10, 14].forEach((s, i) => tone(semis(587, s), i * 0.04, 0.15, 'sine', 0.07));
  },
  gravity() {
    tone(600, 0, 0.4, 'triangle', 0.08, 120);
  },
  freeze() {
    [24, 19, 12].forEach((s, i) => tone(semis(523, s), i * 0.09, 0.35, 'sine', 0.06));
  },
};

// ---- Skins (apariencia de los bloques) ----
// Mezcla un color hex con blanco (amt > 0) o negro (amt < 0); amt en [-1, 1]
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const target = amt < 0 ? 0 : 255;
  const k = Math.abs(amt);
  const mix = v => Math.round(v + (target - v) * k);
  return `rgb(${mix(n >> 16)}, ${mix((n >> 8) & 255)}, ${mix(n & 255)})`;
}

function roundRectPath(context, x, y, w, h, r) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

// Patrón 10×10 de la skin Pixel art: 0 = base, 1 = luz, 2 = sombra, 3 = brillo
const PIXEL_PATTERN = [
  '3111111112',
  '1311111102',
  '1100000002',
  '1100300002',
  '1103000002',
  '1100000302',
  '1100003002',
  '1100000002',
  '1000000022',
  '2222222222',
].map(row => [...row].map(Number));

const SKINS = {
  retro: {
    name: 'Retro',
    colors: [null, '#4dd0e1', '#ffd54f', '#ba68c8', '#81c784', '#e57373', '#90caf9', '#ffb74d'],
    drawBlock(context, px, py, size, color) {
      context.fillStyle = color;
      context.fillRect(px + 1, py + 1, size - 2, size - 2);
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(px + 1, py + 1, size - 2, 4);
    },
  },
  neon: {
    name: 'Neon',
    grid: '#0d1420',
    colors: [null, '#00f0ff', '#fff200', '#d040ff', '#39ff14', '#ff2050', '#3d7bff', '#ff8c00'],
    drawBlock(context, px, py, size, color) {
      const a = context.globalAlpha;
      context.shadowColor = color;
      context.shadowBlur = size * 0.5;
      context.globalAlpha = a * 0.22;
      context.fillStyle = color;
      context.fillRect(px + 3, py + 3, size - 6, size - 6);
      context.globalAlpha = a;
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(px + 3, py + 3, size - 6, size - 6);
      context.shadowBlur = 0;
      context.fillStyle = 'rgba(255,255,255,0.85)';
      context.fillRect(px + 5, py + 5, 3, 3); // reflejo
    },
  },
  pastel: {
    name: 'Pastel',
    colors: [null, '#a8e6ef', '#fff1a8', '#d7b8f3', '#b8e6c1', '#f7b2b7', '#b9d3f7', '#ffd3a8'],
    drawBlock(context, px, py, size, color) {
      const r = size * 0.25;
      roundRectPath(context, px + 1.5, py + 1.5, size - 3, size - 3, r);
      context.fillStyle = color;
      context.fill();
      context.lineWidth = 1.5;
      context.strokeStyle = shade(color, -0.18);
      context.stroke();
      // brillo suave en la esquina superior
      roundRectPath(context, px + 5, py + 4, size * 0.45, size * 0.18, size * 0.09);
      context.fillStyle = 'rgba(255,255,255,0.55)';
      context.fill();
    },
  },
  pixel: {
    name: 'Pixel art',
    colors: [null, '#00bcd4', '#fdd835', '#8e24aa', '#43a047', '#e53935', '#1e88e5', '#fb8c00'],
    drawBlock(context, px, py, size, color) {
      const tones = [color, shade(color, 0.35), shade(color, -0.4), shade(color, 0.75)];
      const p = size / PIXEL_PATTERN.length;
      // bordes redondeados a enteros: sin costuras ni solapes (importante con alpha en el ghost)
      const edge = i => Math.round(i * p);
      for (let r = 0; r < PIXEL_PATTERN.length; r++)
        for (let c = 0; c < PIXEL_PATTERN[r].length; c++) {
          context.fillStyle = tones[PIXEL_PATTERN[r][c]];
          context.fillRect(px + edge(c), py + edge(r), edge(c + 1) - edge(c), edge(r + 1) - edge(r));
        }
    },
  },
};

let skin = SKINS.retro;

// ---- Render ----
function drawBlock(context, x, y, colorIndex, size, alpha) {
  if (!colorIndex) return;
  context.save();
  context.globalAlpha = alpha ?? 1;
  skin.drawBlock(context, x * size, y * size, size, COLORS[colorIndex]);
  context.restore();
}

function drawGrid() {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  const now = performance.now();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  if (shake && now < shake.until) {
    const m = shake.mag * ((shake.until - now) / shake.ms);
    ctx.translate((Math.random() - 0.5) * 2 * m, (Math.random() - 0.5) * 2 * m);
  }
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);
  if (current.power) drawPowerGhost(current, gy);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);
  if (current.power) drawPowerMark(ctx, current, current.x, current.y, BLOCK, now, true);

  drawEffects(now);
  ctx.restore();
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
  if (next.power) drawPowerMark(nextCtx, next, offX, offY, NB, 0, false);
}

// ---- Récords (localStorage) ----
const RECORDS_KEY = 'tetris-records';
const PLAYER_KEY = 'tetris-player';
const TOP_N = 5;
const NAME_MAX = 12;
const DEFAULT_NAME = 'Jugador';

function emptyRecords() {
  return { top: [], bestCombo: 0, maxLines: 0 };
}

function loadRecords() {
  try {
    const data = JSON.parse(localStorage.getItem(RECORDS_KEY));
    if (data && Array.isArray(data.top)) {
      return {
        top: data.top
          .filter(e => e && Number.isFinite(e.score))
          .map(e => ({ name: cleanName(String(e.name ?? '')), score: e.score, lines: Number(e.lines) || 0, combo: Number(e.combo) || 0 }))
          .sort((a, b) => b.score - a.score)
          .slice(0, TOP_N),
        bestCombo: Number(data.bestCombo) || 0,
        maxLines: Number(data.maxLines) || 0,
      };
    }
  } catch (e) { /* datos corruptos o sin almacenamiento */ }
  return emptyRecords();
}

function saveRecords() {
  try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) { /* sin almacenamiento */ }
}

function cleanName(s) {
  return s.trim().slice(0, NAME_MAX) || DEFAULT_NAME;
}

function lastPlayerName() {
  try { return cleanName(localStorage.getItem(PLAYER_KEY) || ''); } catch (e) { return DEFAULT_NAME; }
}

let records = loadRecords();

// Registra la partida terminada: mejores marcas y, si entra, una entrada en el top
function registerGame() {
  newBest = { combo: maxCombo >= 2 && maxCombo > records.bestCombo, lines: lines > 0 && lines > records.maxLines };
  records.bestCombo = Math.max(records.bestCombo, maxCombo);
  records.maxLines = Math.max(records.maxLines, lines);
  recordEntry = null;
  const top = records.top;
  if (score > 0 && (top.length < TOP_N || score > top[top.length - 1].score)) {
    recordEntry = { name: lastPlayerName(), score, lines, combo: maxCombo };
    let i = top.findIndex(e => e.score < score); // a igual puntuación, la más antigua queda arriba
    if (i === -1) i = top.length;
    top.splice(i, 0, recordEntry);
    top.length = Math.min(top.length, TOP_N);
  }
  saveRecords();
}

function setEntryName(raw) {
  if (!recordEntry) return;
  recordEntry.name = cleanName(raw);
  saveRecords();
  try { localStorage.setItem(PLAYER_KEY, recordEntry.name); } catch (e) { /* ignorar */ }
  renderRecords();
}

function renderRecords() {
  recordsBody.replaceChildren();
  for (let i = 0; i < TOP_N; i++) {
    const e = records.top[i];
    const tr = document.createElement('tr');
    if (!e) tr.className = 'empty';
    else if (e === recordEntry) tr.className = 'highlight';
    const cells = e
      ? [i + 1, e.name, e.score.toLocaleString(), e.lines, e.combo >= 2 ? `x${e.combo}` : '—']
      : [i + 1, '—', '—', '—', '—'];
    for (const v of cells) {
      const td = document.createElement('td');
      td.textContent = v; // textContent: el nombre nunca se interpreta como HTML
      tr.appendChild(td);
    }
    recordsBody.appendChild(tr);
  }
  bestComboEl.textContent = records.bestCombo >= 2 ? `x${records.bestCombo}` : '—';
  bestLinesEl.textContent = records.maxLines;
  bestComboEl.classList.toggle('new', gameOver && newBest.combo);
  bestLinesEl.classList.toggle('new', gameOver && newBest.lines);
}

// mode: 'start' | 'pause' | 'over'
function showOverlay(mode) {
  const over = mode === 'over';
  const start = mode === 'start';
  overlay.dataset.mode = mode;
  overlayTitle.textContent = start ? 'TETRIS' : over ? 'GAME OVER' : 'PAUSA';
  overlayScore.textContent = over
    ? `Puntuación: ${score.toLocaleString()}`
    : start ? 'Pulsa Enter o «Jugar» para empezar' : '';
  restartBtn.textContent = start ? 'Jugar' : 'Reiniciar';

  const isRecord = over && !!recordEntry;
  recordMsg.classList.toggle('hidden', !isRecord);
  nameForm.classList.toggle('hidden', !isRecord);
  if (isRecord) recordMsg.textContent = `¡NUEVO RÉCORD! Puesto #${records.top.indexOf(recordEntry) + 1}`;
  recordsEl.classList.toggle('hidden', mode === 'pause');
  // En pausa se muestra el menú (título y opciones) en lugar del botón Reiniciar
  pauseMenu.classList.toggle('hidden', mode !== 'pause');
  restartBtn.classList.toggle('hidden', mode === 'pause');
  if (mode === 'pause') setMenuView('main');
  renderRecords();
  overlay.classList.remove('hidden');

  if (isRecord) {
    nameInput.value = recordEntry.name;
    nameInput.focus();
    nameInput.select();
  }
}

nameInput.addEventListener('input', () => setEntryName(nameInput.value));

nameForm.addEventListener('submit', e => {
  e.preventDefault();
  if (!recordEntry) return;
  setEntryName(nameInput.value);
  nameInput.blur();
  nameForm.classList.add('hidden');
  recordMsg.textContent = `¡NUEVO RÉCORD! Guardado como ${recordEntry.name}`;
});

resetRecordsBtn.addEventListener('click', () => {
  resetRecordsBtn.blur();
  if (!confirm('¿Borrar todos los récords?')) return;
  records = emptyRecords();
  recordEntry = null;
  newBest = { combo: false, lines: false };
  try { localStorage.removeItem(RECORDS_KEY); } catch (e) { /* ignorar */ }
  recordMsg.classList.add('hidden');
  nameForm.classList.add('hidden');
  renderRecords();
});

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  registerGame();
  showOverlay('over');
}

// ---- Menú de pausa ----
function menuItems() {
  return Array.from((menuView === 'main' ? menuMain : menuControls).querySelectorAll('.menu-item'));
}

function renderMenu() {
  menuMain.classList.toggle('hidden', menuView !== 'main');
  menuControls.classList.toggle('hidden', menuView !== 'controls');
  overlayTitle.textContent = menuView === 'main' ? 'PAUSA' : 'CONTROLES';
  menuItems().forEach((el, i) => el.classList.toggle('selected', i === menuIndex));
  startLevelEl.textContent = startLevel;
  const [down, up] = menuMain.querySelectorAll('.level-arrow');
  down.disabled = startLevel <= 1;
  up.disabled = startLevel >= MAX_START_LEVEL;
}

function setMenuView(view) {
  menuView = view;
  menuIndex = 0;
  renderMenu();
}

function changeStartLevel(delta) {
  const v = Math.min(MAX_START_LEVEL, Math.max(1, startLevel + delta));
  if (v === startLevel) return;
  startLevel = v;
  try { localStorage.setItem(START_LEVEL_KEY, String(v)); } catch (e) { /* sin almacenamiento */ }
  renderMenu();
}

function lockInputs() {
  inputLockUntil = performance.now() + RESUME_LOCK_MS;
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
}

function runMenuAction(action) {
  switch (action) {
    case 'resume':   togglePause(); break;
    case 'restart':  init(); lockInputs(); break;
    case 'controls': setMenuView('controls'); break;
    case 'back':     setMenuView('main'); break;
    case 'level':    changeStartLevel(1); break;
  }
}

function closePauseMenu() {
  overlay.classList.add('hidden');
  pauseMenu.classList.add('hidden');
  restartBtn.classList.remove('hidden');
}

function togglePause() {
  if (gameOver || waiting) return;
  paused = !paused;
  if (!paused) {
    closePauseMenu();
    lockInputs();
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    showOverlay('pause');
  }
}

function handleMenuKey(e) {
  const items = menuItems();
  switch (e.code) {
    case 'KeyP':
      togglePause();
      break;
    case 'Escape':
      if (menuView === 'controls') setMenuView('main');
      else togglePause();
      break;
    case 'ArrowUp':
      menuIndex = (menuIndex - 1 + items.length) % items.length;
      renderMenu();
      break;
    case 'ArrowDown':
      menuIndex = (menuIndex + 1) % items.length;
      renderMenu();
      break;
    case 'ArrowLeft':
    case 'ArrowRight':
      if (items[menuIndex] && items[menuIndex].dataset.action === 'level')
        changeStartLevel(e.code === 'ArrowLeft' ? -1 : 1);
      break;
    case 'Enter':
    case 'Space':
      if (items[menuIndex]) runMenuAction(items[menuIndex].dataset.action);
      break;
    default:
      return;
  }
  e.preventDefault();
}

function loop(ts) {
  if (gameOver || paused || waiting) return;
  const dt = ts - lastTime;
  lastTime = ts;
  if (freezeMs > 0) {
    freezeMs = Math.max(0, freezeMs - dt); // caída en pausa; soft/hard drop siguen activos
  } else {
    dropAccum += dt;
  }
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastRotate = false;
    } else {
      lockPiece();
    }
  }
  draw();
  if (gameOver) return;
  animId = requestAnimationFrame(loop);
}

// autostart = false → deja el tablero listo y muestra la pantalla de inicio
function init(autostart = true) {
  waiting = !autostart;
  board = createBoard();
  score = 0;
  lines = 0;
  baseLevel = startLevel;
  level = baseLevel;
  paused = false;
  gameOver = false;
  dropInterval = speedFor(level);
  dropAccum = 0;
  combo = 0;
  b2b = false;
  lastRotate = false;
  banner = null;
  flashes = [];
  particles = [];
  shake = null;
  wildFx = [];
  powerPending = false;
  freezeMs = 0;
  maxCombo = 0;
  recordEntry = null;
  newBest = { combo: false, lines: false };
  current = null;
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  updateHUD();
  menuView = 'main';
  menuIndex = 0;
  inputLockUntil = 0;
  closePauseMenu();
  cancelAnimationFrame(animId);
  if (autostart) {
    animId = requestAnimationFrame(loop);
  } else {
    draw();
    showOverlay('start');
  }
}

document.addEventListener('keydown', e => {
  ensureAudio(); // el navegador exige un gesto del usuario para activar el audio
  if (e.target instanceof HTMLInputElement) return; // escribiendo el nombre del récord
  if (e.code === 'KeyM') { muted = !muted; return; }
  if (e.code === 'KeyK') { cycleSkin(); return; }
  if (waiting || gameOver) {   // pantalla de inicio / Game Over
    if (e.code === 'Enter' || (waiting && e.code === 'Space')) { e.preventDefault(); init(); lockInputs(); }
    return;
  }
  if (paused) {               // menú abierto: el juego no recibe ningún input
    heldKeys.add(e.code);
    handleMenuKey(e);
    return;
  }
  if (e.code === 'KeyP' || e.code === 'Escape') { togglePause(); return; }
  // Evita movimientos accidentales al volver del menú
  if (heldKeys.has(e.code) || performance.now() < inputLockUntil) {
    if (e.code === 'Space') e.preventDefault();
    return;
  }
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) { current.x--; lastRotate = false; }
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) { current.x++; lastRotate = false; }
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
  }
  updateHUD();
});

document.addEventListener('keyup', e => heldKeys.delete(e.code));
window.addEventListener('blur', () => heldKeys.clear());

restartBtn.addEventListener('click', () => {
  restartBtn.blur();
  init();
  lockInputs();
});

pauseMenu.querySelectorAll('.menu-item').forEach(el => el.addEventListener('mouseenter', () => {
  const i = menuItems().indexOf(el);
  if (i !== -1) { menuIndex = i; renderMenu(); }
}));
pauseMenu.addEventListener('click', e => {
  const arrow = e.target.closest('.level-arrow');
  if (arrow) { changeStartLevel(Number(arrow.dataset.dir)); arrow.blur(); return; }
  const item = e.target.closest('.menu-item');
  if (!item || item.dataset.action === 'level') return;
  item.blur();
  runMenuAction(item.dataset.action);
});

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem(THEME_KEY, theme); } catch (e) { /* sin almacenamiento */ }
  themeBtn.textContent = theme === 'dark' ? '☀ Modo claro' : '🌙 Modo oscuro';
  themeGrid = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || themeGrid;
  gridColor = skin.grid || themeGrid;
  if (current) draw(); // repintar si el juego está en pausa o terminado
}

// Cambia paleta + función de dibujo sin recargar; la preferencia persiste en localStorage
function applySkin(id) {
  if (!SKINS[id]) id = 'retro';
  skin = SKINS[id];
  COLORS = skin.colors;
  gridColor = skin.grid || themeGrid;
  document.documentElement.dataset.skin = id; // estilos CSS específicos (p. ej. fondo negro en Neon)
  skinSelect.value = id;
  try { localStorage.setItem(SKIN_KEY, id); } catch (e) { /* sin almacenamiento */ }
  if (current) { draw(); drawNext(); }
}

function cycleSkin() {
  const ids = Object.keys(SKINS);
  applySkin(ids[(ids.indexOf(skinSelect.value) + 1) % ids.length]);
}

themeBtn.addEventListener('click', () => {
  applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
  themeBtn.blur(); // no robar el foco al teclado (Espacio)
});

for (const [id, s] of Object.entries(SKINS)) skinSelect.add(new Option(s.name, id));
skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
  skinSelect.blur(); // las flechas deben volver a mover la pieza
});
skinSelect.addEventListener('keydown', e => e.preventDefault()); // el teclado es del juego, no del select
try {
  const saved = parseInt(localStorage.getItem(START_LEVEL_KEY), 10);
  if (saved >= 1 && saved <= MAX_START_LEVEL) startLevel = saved;
} catch (e) { /* ignorar */ }

let savedTheme = null, savedSkin = null;
try {
  savedTheme = localStorage.getItem(THEME_KEY);
  savedSkin = localStorage.getItem(SKIN_KEY);
} catch (e) { /* ignorar */ }

applySkin(savedSkin);
init(false); // pantalla de inicio con la tabla de récords
applyTheme(savedTheme === 'light' ? 'light' : 'dark');
