import {
  W,
  H,
  RADII,
  SPEEDS,
  BULLET_SPEED,
  BULLET_TTL,
  BULLET_RADIUS,
  TRIPLE_SPREAD,
  SHIP_RADIUS,
  SHIP_ROT,
  SHIP_THRUST,
  SHIP_DRAG,
  SHIP_NOSE,
  SHIP_SHOOT_COOLDOWN,
  SHIP_INVINCIBLE,
  SHIP_START_ANGLE,
  PARTICLE_SPEED_MIN,
  PARTICLE_SPEED_MAX,
  PARTICLE_LIFE_MIN,
  PARTICLE_LIFE_MAX,
  POWERUP_SPEED,
  POWERUP_RADIUS,
  POWERUP_SPIN,
  PICKUP_TTL_MIN,
  PICKUP_TTL_MAX,
} from "./constants";
import { drawPolygon, drawPowerUpBlock, type Look } from "./skins";

// ── Utilidades ──────────────────────────────────────────────────────────────
/** wrap(v, max) = ((v % max) + max) % max */
export function wrap(v: number, max: number): number {
  return ((v % max) + max) % max;
}

/** dist(a, b) = hypot(a.x - b.x, a.y - b.y) */
export function dist(
  a: { x: number; y: number },
  b: { x: number; y: number },
): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** rand(min, max) = min + Math.random() * (max - min) */
export function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

/** randInt(min, max) = Math.floor(rand(min, max + 1)) */
export function randInt(min: number, max: number): number {
  return Math.floor(rand(min, max + 1));
}

/** AsteroidSize: 1(chico), 2(mediano), 3(grande) */
export type AsteroidSize = 1 | 2 | 3;

/** Input de la nave: izquierda, derecha, propulsor */
export type ShipInput = { left: boolean; right: boolean; thrust: boolean };

// ── Bullet ────────────────────────────────────────────────────────────────────
export class Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  ttl: number;
  radius: number;
  dead = false;

  constructor(x: number, y: number, angle: number) {
    this.x = x;
    this.y = y;
    this.vx = Math.cos(angle) * BULLET_SPEED;
    this.vy = Math.sin(angle) * BULLET_SPEED;
    this.ttl = BULLET_TTL;
    this.radius = BULLET_RADIUS;
  }

  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, look: Look): void {
    const r = look.bulletRadius;
    ctx.save();
    ctx.fillStyle = look.bullet;
    if (look.blocks) {
      ctx.fillRect(this.x - r, this.y - r, r * 2, r * 2);
    } else {
      ctx.shadowBlur = look.glow;
      ctx.shadowColor = look.bullet;
      ctx.beginPath();
      ctx.arc(this.x, this.y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ── Asteroid ──────────────────────────────────────────────────────────────────
export class Asteroid {
  x: number;
  y: number;
  size: AsteroidSize;
  radius: number;
  dead = false;
  vx: number;
  vy: number;
  rotSpeed: number;
  rot: number;
  verts: [number, number][];

  constructor(x: number, y: number, size: AsteroidSize = 3 as AsteroidSize) {
    this.x = x;
    this.y = y;
    this.size = size;
    this.radius = RADII[size];
    this.dead = false;

    const angle = rand(0, Math.PI * 2);
    const speed = SPEEDS[size] + rand(-15, 15);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.rotSpeed = rand(-1.2, 1.2);
    this.rot = rand(0, Math.PI * 2);

    // Polígono irregular
    const n = randInt(8, 13);
    this.verts = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const r = this.radius * rand(0.6, 1.0);
      this.verts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
  }

  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += this.rotSpeed * dt;
  }

  split(): Asteroid[] {
    if (this.size <= 1) return [];
    return [
      new Asteroid(this.x, this.y, (this.size - 1) as AsteroidSize),
      new Asteroid(this.x, this.y, (this.size - 1) as AsteroidSize),
    ];
  }

  draw(ctx: CanvasRenderingContext2D, look: Look): void {
    drawPolygon(ctx, this.verts, this.x, this.y, this.rot, look.asteroid, look);
  }
}

// ── Ship ──────────────────────────────────────────────────────────────────────
// Silueta clásica: nariz, ala izquierda, muesca trasera y ala derecha.
const SHIP_SHAPE = [
  [20, 0],
  [-12, -9],
  [-7, 0],
  [-12, 9],
] as const;

export class Ship {
  x = 0;
  y = 0;
  angle = 0;
  vx = 0;
  vy = 0;
  radius = 0;
  thrusting = false;
  invincible = 0;
  shootCooldown = 0;
  dead = false;

  constructor() {
    this.reset();
  }

  reset(): void {
    this.x = W / 2;
    this.y = H / 2;
    this.angle = SHIP_START_ANGLE;
    this.vx = 0;
    this.vy = 0;
    this.radius = SHIP_RADIUS;
    this.thrusting = false;
    this.invincible = SHIP_INVINCIBLE;
    this.shootCooldown = 0;
    this.dead = false;
  }

  update(dt: number, input: ShipInput): void {
    if (this.dead) return;
    if (this.invincible > 0) this.invincible -= dt;
    if (this.shootCooldown > 0) this.shootCooldown -= dt;

    const ROT = SHIP_ROT; // rad/s
    const THRUST = SHIP_THRUST; // px/s²
    const DRAG = SHIP_DRAG;

    if (input.left) this.angle -= ROT * dt;
    if (input.right) this.angle += ROT * dt;

    this.thrusting = !!input.thrust;
    if (this.thrusting) {
      this.vx += Math.cos(this.angle) * THRUST * dt;
      this.vy += Math.sin(this.angle) * THRUST * dt;
    }

    this.vx *= DRAG;
    this.vy *= DRAG;
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
  }

  tryShoot(triple: boolean): Bullet[] {
    if (this.shootCooldown > 0 || this.dead) return [];
    this.shootCooldown = SHIP_SHOOT_COOLDOWN;
    const NOSE = SHIP_NOSE;
    const ox = this.x + Math.cos(this.angle) * NOSE;
    const oy = this.y + Math.sin(this.angle) * NOSE;
    if (triple) {
      return [-TRIPLE_SPREAD, 0, TRIPLE_SPREAD].map(
        (da) => new Bullet(ox, oy, this.angle + da),
      );
    }
    return [new Bullet(ox, oy, this.angle)];
  }

  draw(ctx: CanvasRenderingContext2D, look: Look): void {
    if (this.dead) return;
    // Parpadeo durante invencibilidad de reaparición
    if (this.invincible > 0 && Math.floor(this.invincible * 8) % 2 === 0)
      return;

    drawPolygon(ctx, SHIP_SHAPE, this.x, this.y, this.angle, look.ship, look);

    // Llama del propulsor
    if (this.thrusting && Math.random() > 0.35) {
      drawPolygon(
        ctx,
        [
          [-8, -4],
          [-8 - rand(6, 14), 0],
          [-8, 4],
        ],
        this.x,
        this.y,
        this.angle,
        look.flame,
        look,
        true,
      );
    }
  }
}

// ── Partículas (explosión) ────────────────────────────────────────────────────
export class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  ttl: number;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = rand(PARTICLE_SPEED_MIN, PARTICLE_SPEED_MAX);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = rand(PARTICLE_LIFE_MIN, PARTICLE_LIFE_MAX);
    this.ttl = this.life;
    this.dead = false;
  }

  update(dt: number): void {
    // Particle NO hace wrap: usa += como en game.js original
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, look: Look): void {
    const fade = Math.max(0, this.ttl / this.life);
    if (look.blocks) {
      // Sin transparencias: el bloque encoge en lugar de desvanecerse.
      const side = Math.ceil(fade * 4);
      ctx.fillStyle = look.particle;
      ctx.fillRect(this.x - side / 2, this.y - side / 2, side, side);
      return;
    }
    ctx.save();
    ctx.globalAlpha = fade;
    ctx.strokeStyle = look.particle;
    ctx.lineWidth = look.lineWidth / 1.5;
    ctx.beginPath();
    ctx.moveTo(this.x, this.y);
    ctx.lineTo(this.x - this.vx * 0.05, this.y - this.vy * 0.05);
    ctx.stroke();
    ctx.restore();
  }
}

// ── Power-up (disparo triple) ─────────────────────────────────────────────────
export class PowerUp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rot: number;
  ttl: number;
  dead = false;

  constructor(x: number, y: number) {
    this.x = x;
    this.y = y;
    const angle = rand(0, Math.PI * 2);
    const speed = POWERUP_SPEED;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.radius = POWERUP_RADIUS;
    this.ttl = rand(PICKUP_TTL_MIN, PICKUP_TTL_MAX);
    this.rot = 0;
    this.dead = false;
  }

  update(dt: number): void {
    this.x = wrap(this.x + this.vx * dt, W);
    this.y = wrap(this.y + this.vy * dt, H);
    this.rot += POWERUP_SPIN * dt;
    this.ttl -= dt;
    if (this.ttl <= 0) this.dead = true;
  }

  draw(ctx: CanvasRenderingContext2D, look: Look): void {
    // Parpadeo cuando está por desaparecer
    if (this.ttl < 3 && Math.floor(this.ttl * 8) % 2 === 0) return;

    if (look.blocks) {
      drawPowerUpBlock(ctx, this.x, this.y, look);
      return;
    }

    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.strokeStyle = look.powerUp.stroke;
    ctx.lineWidth = look.lineWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.shadowBlur = look.glow;
    ctx.shadowColor = look.powerUp.stroke;

    // Círculo del power-up
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    if (look.powerUp.fill) {
      ctx.fillStyle = look.powerUp.fill;
      ctx.fill();
    }
    ctx.stroke();

    // Icono: tres trazos en abanico
    ctx.strokeStyle = look.powerUp.icon;
    ctx.lineWidth = 1.5;
    ctx.rotate(this.rot);
    ctx.beginPath();
    for (const da of [-0.5, 0, 0.5]) {
      ctx.moveTo(Math.cos(da) * -5, Math.sin(da) * -5);
      ctx.lineTo(Math.cos(da) * 6, Math.sin(da) * 6);
    }
    ctx.stroke();
    ctx.restore();
  }
}
