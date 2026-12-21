// ── Constants ─────────────────────────────────────────────────────────────────
export const W = 800;
export const H = 600;

// Radii por tamaño de asteroide (índice 0 unused), velocidades, puntos
export const RADII = [0, 16, 30, 50];
export const SPEEDS = [0, 85, 55, 32];
export const POINTS = [0, 100, 50, 20];

// Triple shot
export const TRIPLE_CHANCE = 0.06;
export const TRIPLE_MIN = 5;
export const TRIPLE_MAX = 10;
export const TRIPLE_SPREAD = 0.2;
export const PICKUP_TTL_MIN = 5;
export const PICKUP_TTL_MAX = 10;

// Glow factor para sombra
export const GLOW = 8;

// Nave, balas, partículas y power-up
export const BULLET_SPEED = 520;
export const BULLET_TTL = 1.1;
export const BULLET_RADIUS = 2;

export const SHIP_RADIUS = 12;
export const SHIP_ROT = 3.5;
export const SHIP_THRUST = 260;
export const SHIP_DRAG = 0.987;
export const SHIP_NOSE = 21;
export const SHIP_SHOOT_COOLDOWN = 0.2;
export const SHIP_INVINCIBLE = 3;
export const SHIP_START_ANGLE = -Math.PI / 2;

// Partículas
export const PARTICLE_SPEED_MIN = 30;
export const PARTICLE_SPEED_MAX = 130;
export const PARTICLE_LIFE_MIN = 0.4;
export const PARTICLE_LIFE_MAX = 1.1;

// Power-up
export const POWERUP_SPEED = 40;
export const POWERUP_RADIUS = 11;
export const POWERUP_SPIN = 1.5;

// ── Paleta (iguales a los tokens de app/globals.css) ────────────────────────
/**
 * Colores exactos de los tokens de `app/globals.css`.
 * El canvas no lee variables CSS, por eso usamos valores hex directos.
 */
export const PALETTE = {
  background: "#000",
  ship: "#00f5ff",
  flame: "#ff006e",
  asteroid: "#f5ff00",
  bullet: "#e6e9ff",
  powerUp: "#00ff88",
  particle: "#f5ff00",
} as const;
