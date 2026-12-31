import type {
  Appearance,
  ColorModeSetting,
  CreateEngine,
  Display,
  EnginePhase,
  EngineState,
} from "../types";
import {
  W,
  H,
  TRIPLE_CHANCE,
  TRIPLE_MIN,
  TRIPLE_MAX,
  POINTS,
} from "./constants";
import {
  Asteroid,
  Bullet,
  Ship,
  Particle,
  PowerUp,
  dist,
  rand,
} from "./entities";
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

// Estado inicial que se compara en emit()
const initialState: EngineState = {
  phase: "ready",
  score: 0,
  lives: 3,
  level: 1,
};

// ── createRocasEngine ────────────────────────────────────────────────

export const createRocasEngine: CreateEngine = (callbacks) => {
  // Estado mutable — TODO vivo dentro de esta función (sin let a nivel de módulo)
  let phase: EnginePhase = "ready";
  let ship: Ship = new Ship();
  let bullets: Bullet[] = [];
  let asteroids: Asteroid[] = [];
  let particles: Particle[] = [];
  let powerUp: PowerUp | null = null;
  let tripleTimer = 0;
  let powerUpSpawned = false;
  let score = 0;
  let lives = 3;
  let level = 1;
  let respawnTimer = 0; // 0 = no está reapareciendo
  let keys = new Set<string>();
  let shootRequested = false;
  let canvas: HTMLCanvasElement | null = null;
  let ctx: CanvasRenderingContext2D | null = null;
  let rafId: number | null = null;
  let lastTime: number | null = null;
  let dpr = 1;
  let display: Display = { touch: false, narrow: false };
  let needsRedraw = false;
  let lastEmitted: EngineState = initialState;
  let connectedToCanvas = false;
  let dprQuery: MediaQueryList | null = null;
  let darkQuery: MediaQueryList | null = null;
  let skin = loadSkin();
  let mode = loadMode();
  let look: Look = skin.looks.dark; // `attach` lo ajusta al modo elegido
  let appearance: Appearance = { skinId: skin.id, mode };
  const appearanceListeners = new Set<() => void>();

  // Partida inicial en fase "ready", con los asteroides ya colocados.
  resetGame();

  // ── resetGame ──────────────────────────────────────────────────────

  function resetGame(): void {
    ship = new Ship();
    bullets = [];
    asteroids = [];
    particles = [];
    score = 0;
    lives = 3;
    level = 1;
    powerUp = null;
    tripleTimer = 0;
    powerUpSpawned = false;
    respawnTimer = 0;

    // 4 asteroides de tamaño 3 a ≥130 px del centro
    const SAFE_DIST = 130;
    for (let i = 0; i < 4; i++) {
      let x, y;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (dist({ x, y }, { x: W / 2, y: H / 2 }) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  // ── nextLevel ───────────────────────────────────────────────────────

  function nextLevel(): void {
    level++;
    bullets = [];
    particles = [];
    powerUp = null;
    powerUpSpawned = false;
    ship.reset();
    // 3 + level asteroides a ≥130 px del centro
    const SAFE_DIST = 130;
    for (let i = 0; i < 3 + level; i++) {
      let x, y;
      do {
        x = rand(0, W);
        y = rand(0, H);
      } while (dist({ x, y }, { x: W / 2, y: H / 2 }) < SAFE_DIST);
      asteroids.push(new Asteroid(x, y, 3));
    }
  }

  // ── explode ─────────────────────────────────────────────────────────

  function explode(x: number, y: number, count: number = 8): void {
    for (let i = 0; i < count; i++) {
      particles.push(new Particle(x, y));
    }
  }

  // ── updatePowerUp ───────────────────────────────────────────────────

  function updatePowerUp(dt: number): void {
    if (!powerUp) return;
    powerUp.update(dt);
    if (powerUp.dead) powerUp = null;
  }

  // ── killShip ────────────────────────────────────────────────────────

  function killShip(): void {
    explode(ship.x, ship.y, 14);
    ship.dead = true;
    tripleTimer = 0;
    lives--;
    if (lives <= 0) {
      end();
    } else {
      respawnTimer = 2;
    }
  }

  // ── emit ────────────────────────────────────────────────────────────

  function emit(): void {
    const state: EngineState = {
      phase,
      score,
      lives,
      level,
    };
    // Solo si cambió algún campo
    const changed =
      state.phase !== lastEmitted.phase ||
      state.score !== lastEmitted.score ||
      state.lives !== lastEmitted.lives ||
      state.level !== lastEmitted.level;
    if (changed) {
      lastEmitted = state;
      callbacks.onState(state);
    }
  }

  // ── update ──────────────────────────────────────────────────────────

  function update(dt: number): void {
    // "ready" y "paused": no actualiza nada (solo dibujo después)
    if (phase === "ready" || phase === "paused") {
      return;
    }

    // "over": solo actualiza particles
    if (phase === "over") {
      particles.forEach((p) => p.update(dt));
      particles = particles.filter((p) => !p.dead);
      return;
    }

    // "playing" con respawnTimer > 0
    if (phase === "playing" && respawnTimer > 0) {
      respawnTimer = Math.max(0, respawnTimer - dt);
      particles.forEach((p) => p.update(dt));
      asteroids.forEach((a) => a.update(dt));
      updatePowerUp(dt);
      // Descartar shootRequested
      shootRequested = false;

      if (respawnTimer === 0) {
        ship.reset();
        respawnTimer = 0;
      }
      emit();
      return;
    }

    // "playing" normal
    // 1. baja tripleTimer
    if (tripleTimer > 0) {
      tripleTimer = Math.max(0, tripleTimer - dt);
    }

    // 2. si shootRequested, lo pone a false y añade ship.tryShoot(tripleTimer > 0)
    if (shootRequested) {
      shootRequested = false;
      const triple = tripleTimer > 0;
      const newBullets = ship.tryShoot(triple);
      bullets.push(...newBullets);
    }

    // 3. actualiza ship, bullets, asteroids, particles
    ship.update(dt, {
      left: keys.has("ArrowLeft"),
      right: keys.has("ArrowRight"),
      thrust: keys.has("ArrowUp"),
    });
    bullets.forEach((b) => b.update(dt));
    asteroids.forEach((a) => a.update(dt));
    particles.forEach((p) => p.update(dt));

    // 4. filtra muertos
    bullets = bullets.filter((b) => !b.dead);
    particles = particles.filter((p) => !p.dead);

    // 5. bala contra asteroide
    const newAsteroids: Asteroid[] = [];
    for (const b of bullets) {
      for (const a of asteroids) {
        if (!a.dead && !b.dead && dist(b, a) < a.radius) {
          b.dead = true;
          a.dead = true;
          score += POINTS[a.size];
          explode(a.x, a.y, a.size * 5);
          newAsteroids.push(...a.split());
          // TRIPLE_CHANCE solo si !powerUpSpawned
          if (!powerUpSpawned && Math.random() < TRIPLE_CHANCE) {
            powerUp = new PowerUp(a.x, a.y);
            powerUpSpawned = true;
          }
        }
      }
    }
    asteroids = asteroids.filter((a) => !a.dead).concat(newAsteroids);
    bullets = bullets.filter((b) => !b.dead);

    // 6. Power-up: mover, caducar y recoger
    updatePowerUp(dt);
    if (
      powerUp &&
      !ship.dead &&
      dist(ship, powerUp) < ship.radius + powerUp.radius
    ) {
      tripleTimer = rand(TRIPLE_MIN, TRIPLE_MAX);
      explode(powerUp.x, powerUp.y, 6);
      powerUp = null;
    }

    // 7. nave contra asteroide si ship.invincible <= 0
    if (ship.invincible <= 0) {
      for (const a of asteroids) {
        if (dist(ship, a) < ship.radius + a.radius * 0.82) {
          killShip();
          break;
        }
      }
    }

    // 8. si no quedan asteroides, nextLevel()
    if (asteroids.length === 0) {
      nextLevel();
    }

    emit();
  }

  // ── draw ────────────────────────────────────────────────────────────

  function draw(ctx: CanvasRenderingContext2D): void {
    // Fondo
    ctx.fillStyle = look.background;
    ctx.fillRect(0, 0, W, H);

    // Nombre de la skin, detrás de todo para no tapar la partida
    if (!display.touch) {
      ctx.fillStyle = look.label;
      ctx.font = "13px monospace";
      ctx.textAlign = "left";
      ctx.fillText(`SKIN ${skin.name} · K`, 18, H - 18);
    }

    // Partículas
    particles.forEach((p) => p.draw(ctx, look));

    // Asteroides
    asteroids.forEach((a) => a.draw(ctx, look));

    // Balas
    bullets.forEach((b) => b.draw(ctx, look));

    // Power-up
    if (powerUp) {
      powerUp.draw(ctx, look);
    }

    // Nave
    ship.draw(ctx, look);

    // Texto TRIPLE si corresponde
    if (tripleTimer > 0) {
      const text = `TRIPLE ${Math.ceil(tripleTimer)}s`;
      ctx.font = "15px monospace";
      ctx.textAlign = "left";
      if (look.asteroid.fill) {
        // Contorno del color del fondo: se lee aunque pase una roca maciza.
        ctx.strokeStyle = look.background;
        ctx.lineWidth = 5;
        ctx.lineJoin = "round";
        ctx.strokeText(text, 14, 48);
      }
      ctx.fillStyle = look.text;
      ctx.fillText(text, 14, 48);
    }
  }

  // ── pause ───────────────────────────────────────────────────────────

  function pause(): void {
    if (phase !== "playing") return;
    phase = "paused";
    // Vacía keys y shootRequested
    keys.clear();
    shootRequested = false;
    emit();
  }

  // ── resume ──────────────────────────────────────────────────────────

  function resume(): void {
    if (phase !== "paused") return;
    phase = "playing";
    lastTime = null;
    emit();
  }

  // ── end ─────────────────────────────────────────────────────────────

  function end(): void {
    if (phase === "over") return;
    phase = "over";
    keys.clear();
    shootRequested = false;
    emit();
    callbacks.onGameOver(score);
  }

  // ── restart ─────────────────────────────────────────────────────────

  function restart(): void {
    resetGame();
    phase = "ready";
    keys.clear();
    shootRequested = false;
    lastTime = null;
    emit();
  }

  // ── Skin y modo de color ────────────────────────────────────────────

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

  // ── Event handlers ──────────────────────────────────────────────────

  function onKeydown(event: KeyboardEvent): void {
    // 1. Ignorar si event.target es HTMLElement y es input, textarea o isContentEditable
    if (
      event.target instanceof HTMLElement &&
      (event.target.tagName === "INPUT" ||
        event.target.tagName === "TEXTAREA" ||
        event.target.isContentEditable)
    ) {
      return;
    }
    // 2. Ignorar si ctrlKey, metaKey o altKey
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    // 3. Ignorar si phase es "over"
    if (phase === "over") {
      return;
    }

    // 4. Si el código es Space, ArrowLeft, ArrowRight, ArrowUp o ArrowDown: preventDefault()
    if (
      ["Space", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(
        event.code,
      )
    ) {
      event.preventDefault();
    }

    // Solo las flechas atienden la repetición: si se mantienen al reanudar,
    // vuelven a contar como pulsadas.
    if (event.repeat && !event.code.startsWith("Arrow")) return;
    press(event.code);
  }

  function press(code: string): void {
    if (phase === "over") return;

    // KeyP o Escape: "playing" -> pause(); "paused" -> resume()
    if (code === "KeyP" || code === "Escape") {
      if (phase === "playing") pause();
      else resume();
      return;
    }

    // KeyK: siguiente skin, sin cambiar de fase
    if (code === "KeyK") {
      changeSkin(nextSkin(skin));
      return;
    }

    // Space: "ready" -> empieza y NO dispara; "playing" -> dispara; "paused" -> nada
    if (code === "Space") {
      if (phase === "ready") {
        phase = "playing";
        lastTime = null;
        emit();
      } else if (phase === "playing") {
        shootRequested = true;
      }
      return;
    }

    // Flechas: solo cuentan como pulsadas si phase es "playing"
    if (
      ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(code) &&
      phase === "playing"
    ) {
      keys.add(code);
    }
  }

  function onKeyup(event: KeyboardEvent): void {
    release(event.code);
  }

  function release(code: string): void {
    keys.delete(code);
  }

  function onVisibilityChange(): void {
    if (document.hidden) {
      pause();
    }
  }

  // ── attach ──────────────────────────────────────────────────────────

  function attach(atCanvas: HTMLCanvasElement): void {
    if (connectedToCanvas && canvas === atCanvas) {
      return; // ya conectado al mismo canvas
    }
    if (connectedToCanvas) {
      detach();
    }

    ctx = atCanvas.getContext("2d");
    if (ctx === null) {
      return; // no se pudo obtener el contexto
    }

    canvas = atCanvas;
    connectedToCanvas = true;
    keys = new Set();
    shootRequested = false;
    lastTime = null;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Ajustar tamaño
    resizeCanvas();

    // Modo claro u oscuro del sistema
    darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
    darkQuery.addEventListener("change", updateLook);
    updateLook();

    // Registrar listeners
    window.addEventListener("keydown", onKeydown);
    window.addEventListener("keyup", onKeyup);
    document.addEventListener("visibilitychange", onVisibilityChange);
    watchDpr();

    // Arrancar rAF
    lastTime = null;
    rafId = requestAnimationFrame(loop);
  }

  function setDisplay(next: Display): void {
    display = next;
    needsRedraw = true;
  }

  function resizeCanvas(): void {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas!.width = W * dpr;
    canvas!.height = H * dpr;
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Si la ventana pasa a una pantalla con otra densidad, redimensiona el buffer.
  function onDprChange(): void {
    watchDpr();
    resizeCanvas();
    needsRedraw = true;
  }

  function watchDpr(): void {
    dprQuery?.removeEventListener("change", onDprChange);
    dprQuery = window.matchMedia(
      `(resolution: ${window.devicePixelRatio || 1}dppx)`,
    );
    dprQuery.addEventListener("change", onDprChange);
  }

  function unwatchDpr(): void {
    dprQuery?.removeEventListener("change", onDprChange);
    dprQuery = null;
  }

  function detach(): void {
    if (!connectedToCanvas) {
      return;
    }

    // pause
    pause();

    // cancela rAF
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }

    // quita los listeners con las mismas referencias
    window.removeEventListener("keydown", onKeydown);
    window.removeEventListener("keyup", onKeyup);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    unwatchDpr();
    darkQuery?.removeEventListener("change", updateLook);
    darkQuery = null;

    // vacía keys
    keys.clear();
    shootRequested = false;

    // pone canvas y ctx a null
    canvas = null;
    ctx = null;
    connectedToCanvas = false;
  }

  // ── loop ────────────────────────────────────────────────────────────

  function loop(ts: number): void {
    const dt = lastTime === null ? 0 : Math.min((ts - lastTime) / 1000, 0.05);
    lastTime = ts;

    update(dt);

    // En pausa no se redibuja: la imagen queda congelada. Se fuerza un único
    // dibujo tras attach (por si el canvas se acaba de redimensionar/vaciar).
    if (ctx && (phase !== "paused" || needsRedraw)) {
      draw(ctx);
      needsRedraw = false;
    }

    // Siguiente frame SOLO si sigue conectado
    if (connectedToCanvas && ctx) {
      rafId = requestAnimationFrame(loop);
    }
  }

  // ── Exposición pública ──────────────────────────────────────────────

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
