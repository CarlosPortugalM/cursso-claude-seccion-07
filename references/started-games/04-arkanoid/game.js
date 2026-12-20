// Arkanoid — MVP jugable (specs/01-mvp-jugable.md)
// Script clásico: no redeclarar los globales de assets/spritesheet.js
// (SPRITES, EXPLOSION_FRAMES, EXPLOSION_DURATION, ssImg, ssLoaded,
// ssCallbacks, loadSpritesheet, drawFrame, drawSprite).

// --- Constantes de diseño ---------------------------------------------------

const CANVAS_W = 480;
const CANVAS_H = 640;
const HUD_H = 40;                 // franja superior para puntos y vidas

const BLOCK_W = 48;               // sprite 32×16 escalado ×1.5
const BLOCK_H = 24;
const BLOCK_COLS = 9;
const BLOCK_ROWS = 6;
const BLOCK_TOP = 60;             // Y de la primera fila
const BLOCK_LEFT = 24;            // (480 - 9×48) / 2
const ROW_COLORS = ['red', 'yellow', 'cyan', 'magenta', 'hotpink', 'green'];
const BLOCK_POINTS = { default: 10, gray: 20 };
const GRAY_HITS = 2;              // golpes que aguanta un bloque gris

const PADDLE_W = 104;             // proporción del sprite 162×14
const PADDLE_H = 9;
const PADDLE_Y = 600;
const PADDLE_SPEED = 480;         // px/s con teclado

const BALL_SIZE = 12;
const BALL_SPEED = 360;           // px/s en el nivel 1
const LEVEL_SPEED_STEP = 0.1;     // +10% de velocidad de pelota por nivel
const MAX_BOUNCE_ANGLE = Math.PI / 3; // 60° respecto a la vertical

const START_LIVES = 3;
const MAX_DT = 1 / 30;            // tope del delta de tiempo por frame

// Duración total de la explosión (4 frames). EXPLOSION_DURATION está en ms.
const EXPLOSION_SECONDS = EXPLOSION_DURATION / 1000;

const SOUND_VOLUME = 0.5;
const SOUND_FILES = {
  bounce: 'assets/sounds/ball-bounce.mp3',
  break: 'assets/sounds/break-sound.mp3',
};

// --- Canvas -----------------------------------------------------------------

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// --- Estado -----------------------------------------------------------------

const game = {
  status: 'serve',      // 'serve' | 'playing' | 'clearing' | 'levelclear' | 'gameover' | 'won'
  score: 0,
  lives: START_LIVES,
  level: 1,             // nivel actual, de 1 a LEVELS.length
  paddle: { x: (CANVAS_W - PADDLE_W) / 2 }, // borde izquierdo; Y fija en PADDLE_Y
  ball: { x: 0, y: 0, vx: 0, vy: 0 },       // esquina superior izquierda, px/s
  blocks: [],           // { x, y, color, alive, hits } — hits: golpes que le quedan
  explosions: [],       // { x, y, color, elapsed } — solo visual
};

const input = { left: false, right: false, mouseX: null };

const sounds = {};      // { bounce: HTMLAudioElement, break: HTMLAudioElement }, precargados
const audio = { muted: false };

// --- Sonido -----------------------------------------------------------------

for (const [name, src] of Object.entries(SOUND_FILES)) {
  const sound = new Audio(src);
  sound.preload = 'auto';
  sounds[name] = sound;
}

// Reproduce un clon para que los sonidos puedan solaparse. Si el navegador
// bloquea la reproducción o falta el archivo, el juego sigue en silencio.
function playSound(name) {
  if (audio.muted) return;
  const sound = sounds[name].cloneNode();
  sound.volume = SOUND_VOLUME;
  sound.play().catch(() => {});
}

// --- Entrada ----------------------------------------------------------------

window.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.code === 'Space') {
    e.preventDefault();
  }
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = true;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = true;
  if (e.code === 'Space' && !e.repeat) handleAction();
  if ((e.key === 'm' || e.key === 'M') && !e.repeat) audio.muted = !audio.muted;
});

window.addEventListener('keyup', (e) => {
  if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') input.left = false;
  if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') input.right = false;
});

canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  input.mouseX = e.clientX - rect.left;
});

canvas.addEventListener('mousedown', () => {
  handleAction();
});

// Espacio o clic: lanza la pelota desde 'serve', pasa de nivel desde
// 'levelclear' o reinicia desde el final. En 'playing' y 'clearing' no hace nada.
function handleAction() {
  if (game.status === 'serve') {
    launchBall();
  } else if (game.status === 'levelclear') {
    startNextLevel();
  } else if (game.status === 'gameover' || game.status === 'won') {
    resetGame();
  }
}

// --- Lógica -----------------------------------------------------------------

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function updatePaddle(dt) {
  const paddle = game.paddle;

  // El ratón coloca el centro de la paleta en su X. Se consume el valor
  // para que el teclado siga funcionando mientras el ratón está quieto.
  if (input.mouseX !== null) {
    paddle.x = input.mouseX - PADDLE_W / 2;
    input.mouseX = null;
  }

  let dir = 0;
  if (input.left) dir -= 1;
  if (input.right) dir += 1;
  paddle.x += dir * PADDLE_SPEED * dt;

  paddle.x = clamp(paddle.x, 0, CANVAS_W - PADDLE_W);
}

// Coloca la pelota centrada sobre la paleta.
function stickBallToPaddle() {
  const ball = game.ball;
  ball.x = game.paddle.x + PADDLE_W / 2 - BALL_SIZE / 2;
  ball.y = PADDLE_Y - BALL_SIZE;
  ball.vx = 0;
  ball.vy = 0;
}

// Módulo de la velocidad de la pelota en el nivel en curso, en px/s.
function ballSpeed() {
  return BALL_SPEED * (1 + LEVEL_SPEED_STEP * (game.level - 1));
}

function launchBall() {
  game.ball.vx = 0;
  game.ball.vy = -ballSpeed();
  game.status = 'playing';
}

function makeBlock(x, y, color) {
  const hits = color === 'gray' ? GRAY_HITS : 1;
  return { x, y, color, alive: true, hits };
}

function buildRowsLevel() {
  const blocks = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      blocks.push(makeBlock(
        BLOCK_LEFT + col * BLOCK_W,
        BLOCK_TOP + row * BLOCK_H,
        ROW_COLORS[row],
      ));
    }
  }
  return blocks;
}

// Pirámide invertida centrada: cada fila pierde un bloque por cada lado.
function buildPyramidLevel() {
  const blocks = [];
  const rows = Math.ceil(BLOCK_COLS / 2); // 9, 7, 5, 3 y 1 bloques
  for (let row = 0; row < rows; row++) {
    for (let col = row; col < BLOCK_COLS - row; col++) {
      blocks.push(makeBlock(
        BLOCK_LEFT + col * BLOCK_W,
        BLOCK_TOP + row * BLOCK_H,
        ROW_COLORS[row],
      ));
    }
  }
  return blocks;
}

// Tablero de ajedrez: alterna bloques grises con bloques del color de su fila.
function buildCheckerLevel() {
  const blocks = [];
  for (let row = 0; row < BLOCK_ROWS; row++) {
    for (let col = 0; col < BLOCK_COLS; col++) {
      blocks.push(makeBlock(
        BLOCK_LEFT + col * BLOCK_W,
        BLOCK_TOP + row * BLOCK_H,
        (row + col) % 2 === 0 ? 'gray' : ROW_COLORS[row],
      ));
    }
  }
  return blocks;
}

// Generadores de layout, en orden.
const LEVELS = [buildRowsLevel, buildPyramidLevel, buildCheckerLevel];

function buildLevel(n) {
  return LEVELS[n - 1]();
}

// Golpea como mucho un bloque por frame. Invierte vx o vy según el eje
// de menor solapamiento; el signo se toma del lado por el que entra la
// pelota, para que nunca se invierta "hacia dentro" del bloque.
function collideBlocks(ball) {
  for (const block of game.blocks) {
    if (!block.alive) continue;

    const overlapX = Math.min(ball.x + BALL_SIZE, block.x + BLOCK_W) - Math.max(ball.x, block.x);
    const overlapY = Math.min(ball.y + BALL_SIZE, block.y + BLOCK_H) - Math.max(ball.y, block.y);
    if (overlapX <= 0 || overlapY <= 0) continue;

    const ballCenterX = ball.x + BALL_SIZE / 2;
    const ballCenterY = ball.y + BALL_SIZE / 2;
    const blockCenterX = block.x + BLOCK_W / 2;
    const blockCenterY = block.y + BLOCK_H / 2;

    const horizontal = overlapX < overlapY;
    const sideX = ballCenterX < blockCenterX ? -1 : 1;
    const sideY = ballCenterY < blockCenterY ? -1 : 1;

    if (horizontal) {
      ball.vx = sideX * Math.abs(ball.vx);
    } else {
      ball.vy = sideY * Math.abs(ball.vy);
    }

    block.hits -= 1;
    if (block.hits > 0) {
      // El bloque sigue en pie: sacar la pelota para que el mismo contacto
      // no cuente como un segundo golpe en el frame siguiente.
      if (horizontal) {
        ball.x += sideX * overlapX;
      } else {
        ball.y += sideY * overlapY;
      }
      playSound('bounce');
      return;
    }

    block.alive = false;
    playSound('break');
    game.explosions.push({ x: block.x, y: block.y, color: block.color, elapsed: 0 });
    game.score += BLOCK_POINTS[block.color] ?? BLOCK_POINTS.default;
    return;
  }
}

function overlapsPaddle(ball) {
  const px = game.paddle.x;
  return ball.x < px + PADDLE_W &&
         ball.x + BALL_SIZE > px &&
         ball.y < PADDLE_Y + PADDLE_H &&
         ball.y + BALL_SIZE > PADDLE_Y;
}

// El ángulo depende del punto de impacto: centro = vertical,
// extremos = ±MAX_BOUNCE_ANGLE. El módulo de la velocidad es siempre ballSpeed().
function bounceOffPaddle(ball) {
  const ballCenter = ball.x + BALL_SIZE / 2;
  const paddleCenter = game.paddle.x + PADDLE_W / 2;
  const hit = clamp((ballCenter - paddleCenter) / (PADDLE_W / 2), -1, 1);
  const angle = hit * MAX_BOUNCE_ANGLE;

  const speed = ballSpeed();
  ball.vx = speed * Math.sin(angle);
  ball.vy = -speed * Math.cos(angle);
  ball.y = PADDLE_Y - BALL_SIZE; // recolocar encima de la paleta
}

function updateBall(dt) {
  const ball = game.ball;

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  // Paredes izquierda y derecha.
  if (ball.x < 0) {
    ball.x = 0;
    ball.vx = Math.abs(ball.vx);
    playSound('bounce');
  } else if (ball.x + BALL_SIZE > CANVAS_W) {
    ball.x = CANVAS_W - BALL_SIZE;
    ball.vx = -Math.abs(ball.vx);
    playSound('bounce');
  }

  // Techo: el borde inferior del HUD.
  if (ball.y < HUD_H) {
    ball.y = HUD_H;
    ball.vy = Math.abs(ball.vy);
    playSound('bounce');
  }

  collideBlocks(ball);
  if (!game.blocks.some((block) => block.alive)) {
    // Se espera a que termine la última explosión antes de mostrar el overlay.
    game.status = 'clearing';
    return;
  }

  // Paleta: solo cuando la pelota baja.
  if (ball.vy > 0 && overlapsPaddle(ball)) {
    bounceOffPaddle(ball);
    playSound('bounce');
  }

  // Cae por debajo del canvas: se pierde una vida.
  if (ball.y > CANVAS_H) {
    game.lives -= 1;
    if (game.lives <= 0) {
      game.lives = 0;
      game.status = 'gameover';
    } else {
      game.status = 'serve';
      stickBallToPaddle();
    }
  }
}

function resetGame() {
  game.score = 0;
  game.lives = START_LIVES;
  game.level = 1;
  game.blocks = buildLevel(game.level);
  game.explosions = [];
  game.status = 'serve';
  stickBallToPaddle();
}

// Carga el nivel siguiente. Puntos, vidas y posición de la paleta se conservan.
function startNextLevel() {
  game.level += 1;
  game.blocks = buildLevel(game.level);
  game.explosions = [];
  game.status = 'serve';
  stickBallToPaddle();
}

// Avanza las explosiones y elimina las que ya han terminado.
function updateExplosions(dt) {
  for (const explosion of game.explosions) {
    explosion.elapsed += dt;
  }
  game.explosions = game.explosions.filter((explosion) => explosion.elapsed < EXPLOSION_SECONDS);
}

function update(dt) {
  // Las explosiones avanzan en todos los estados, para que ninguna
  // quede congelada bajo un overlay.
  updateExplosions(dt);

  // En 'clearing' paleta y pelota quedan quietas hasta que acaban las explosiones.
  if (game.status === 'clearing') {
    if (game.explosions.length === 0) {
      game.status = game.level < LEVELS.length ? 'levelclear' : 'won';
    }
    return;
  }

  // En 'levelclear', 'gameover' y 'won' el juego queda detenido.
  if (game.status !== 'serve' && game.status !== 'playing') return;

  updatePaddle(dt);

  if (game.status === 'serve') {
    stickBallToPaddle();
  } else if (game.status === 'playing') {
    updateBall(dt);
  }
}

// --- Render -----------------------------------------------------------------

function renderHud() {
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 18px sans-serif';
  ctx.textBaseline = 'middle';

  ctx.textAlign = 'left';
  ctx.fillText('Puntos: ' + game.score, 12, HUD_H / 2);

  ctx.textAlign = 'center';
  ctx.fillText('Nivel ' + game.level, CANVAS_W / 2, HUD_H / 2);

  const livesText = 'Vidas: ' + game.lives;
  ctx.textAlign = 'right';
  ctx.fillText(livesText, CANVAS_W - 12, HUD_H / 2);

  if (audio.muted) {
    // A la izquierda de "Vidas", dejando una separación fija.
    const mutedRight = CANVAS_W - 12 - ctx.measureText(livesText).width - 16;
    ctx.fillStyle = '#888';
    ctx.fillText('Silencio', mutedRight, HUD_H / 2);
  }

  // Separador entre el HUD y la zona de juego.
  ctx.fillStyle = '#444';
  ctx.fillRect(0, HUD_H - 1, CANVAS_W, 1);
}

function renderOverlay() {
  let title = 'Game Over';
  let hint = 'Pulsa Espacio o haz clic para reiniciar';
  if (game.status === 'won') {
    title = '¡Ganaste!';
  } else if (game.status === 'levelclear') {
    title = '¡Nivel ' + game.level + ' completado!';
    hint = 'Pulsa Espacio o haz clic para continuar';
  }

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(title, CANVAS_W / 2, CANVAS_H / 2 - 50);

  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Puntuación: ' + game.score, CANVAS_W / 2, CANVAS_H / 2);

  ctx.font = '16px sans-serif';
  ctx.fillText(hint, CANVAS_W / 2, CANVAS_H / 2 + 50);
}

// Dibuja cada explosión con el frame del spritesheet que le toca.
function renderExplosions() {
  for (const explosion of game.explosions) {
    const frameIndex = Math.min(3, Math.floor(explosion.elapsed / EXPLOSION_SECONDS * 4));
    const sprite = EXPLOSION_FRAMES[explosion.color][frameIndex];
    drawFrame(ctx, sprite, explosion.x, explosion.y, BLOCK_W, BLOCK_H);
  }
}

function render() {
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  for (const block of game.blocks) {
    if (block.alive) {
      // Un gris dañado se dibuja semitransparente.
      const damaged = block.color === 'gray' && block.hits < GRAY_HITS;
      if (damaged) ctx.globalAlpha = 0.5;
      drawSprite(ctx, 'block_' + block.color, block.x, block.y, BLOCK_W, BLOCK_H);
      if (damaged) ctx.globalAlpha = 1;
    }
  }

  renderExplosions();

  drawSprite(ctx, 'paddle', game.paddle.x, PADDLE_Y, PADDLE_W, PADDLE_H);
  drawSprite(ctx, 'ball', game.ball.x, game.ball.y, BALL_SIZE, BALL_SIZE);

  renderHud();

  if (game.status === 'levelclear' || game.status === 'gameover' || game.status === 'won') {
    renderOverlay();
  }
}

// --- Bucle principal --------------------------------------------------------

let lastTime = null;

function frame(now) {
  if (lastTime === null) lastTime = now;
  const dt = Math.min((now - lastTime) / 1000, MAX_DT);
  lastTime = now;

  update(dt);
  render();

  requestAnimationFrame(frame);
}

game.blocks = buildLevel(game.level);

loadSpritesheet(() => {
  requestAnimationFrame(frame);
});
