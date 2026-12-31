import type { ColorModeSetting } from "../types";

type SkinId = "clasico" | "neon" | "retro";

export type ColorMode = "dark" | "light";

/** Aspecto de una figura. Sin `fill`, solo se ve el contorno. */
type Paint = { stroke: string; fill?: string };

/** Paleta de una skin en un modo. Aquí están todos los colores del canvas. */
export type Look = {
  background: string;
  ship: Paint;
  flame: Paint;
  asteroid: Paint;
  /** `icon` son los tres trazos del interior. */
  powerUp: Paint & { icon: string };
  bullet: string;
  /** Radio dibujado. No interviene en las colisiones. */
  bulletRadius: number;
  particle: string;
  /** Aviso TRIPLE. */
  text: string;
  /** Nombre de la skin. */
  label: string;
  lineWidth: number;
  /** `shadowBlur` de los objetos principales. 0 = sin resplandor. */
  glow: number;
  /**
   * Bloques macizos sin suavizado en lugar de trazos: `fill` es la cara
   * iluminada y `stroke`, la sombra.
   */
  blocks: boolean;
};

export type Skin = {
  id: SkinId;
  name: string;
  looks: Record<ColorMode, Look>;
};

const STORAGE_KEY = "av_rocas_skin";
/** Sin id de juego: el modo es una preferencia del jugador, no de ROCAS. */
const MODE_KEY = "av_color_mode";

/** En el orden en que se recorren. La primera es la de por defecto. */
export const SKINS: readonly Skin[] = [
  // Monitor vectorial: una sola tinta, líneas limpias y ningún resplandor.
  {
    id: "clasico",
    name: "CLÁSICO",
    looks: {
      dark: {
        background: "#000000",
        ship: { stroke: "#ffffff" },
        flame: { stroke: "#ffffff" },
        asteroid: { stroke: "#b4b9c4" },
        powerUp: { stroke: "#ffffff", fill: "#ffffff", icon: "#000000" },
        bullet: "#ffffff",
        bulletRadius: 2.5,
        particle: "#b4b9c4",
        text: "#ffffff",
        label: "#9a9fab",
        lineWidth: 2,
        glow: 0,
        blocks: false,
      },
      light: {
        background: "#eceff3",
        ship: { stroke: "#0b0d12" },
        flame: { stroke: "#0b0d12" },
        asteroid: { stroke: "#515866" },
        powerUp: { stroke: "#0b0d12", fill: "#0b0d12", icon: "#eceff3" },
        bullet: "#0b0d12",
        bulletRadius: 3,
        particle: "#515866",
        text: "#0b0d12",
        label: "#515866",
        lineWidth: 2.25,
        glow: 0,
        blocks: false,
      },
    },
  },
  // En oscuro, los tokens de app/globals.css (el canvas no lee variables CSS).
  // En claro, los mismos tonos como tinta fluorescente con contorno oscuro.
  {
    id: "neon",
    name: "NEÓN",
    looks: {
      dark: {
        background: "#000000",
        ship: { stroke: "#00f5ff" },
        flame: { stroke: "#ff006e" },
        asteroid: { stroke: "#f5ff00" },
        powerUp: { stroke: "#00ff88", icon: "#00ff88" },
        bullet: "#e6e9ff",
        bulletRadius: 2,
        particle: "#f5ff00",
        text: "#00ff88",
        label: "#8a8fb5",
        lineWidth: 1.5,
        glow: 8,
        blocks: false,
      },
      light: {
        background: "#f3f5ff",
        ship: { stroke: "#00616f", fill: "rgba(0, 245, 255, 0.5)" },
        flame: { stroke: "#d1005a", fill: "rgba(255, 0, 110, 0.3)" },
        asteroid: { stroke: "#756c00", fill: "rgba(245, 255, 0, 0.4)" },
        powerUp: {
          stroke: "#006b3a",
          fill: "rgba(0, 255, 136, 0.4)",
          icon: "#006b3a",
        },
        bullet: "#1b1650",
        bulletRadius: 3,
        particle: "#756c00",
        text: "#006b3a",
        label: "#555a80",
        lineWidth: 2.5,
        glow: 0,
        blocks: false,
      },
    },
  },
  // Consola doméstica: pocos colores apagados y siluetas de bloques.
  {
    id: "retro",
    name: "RETRO",
    looks: {
      dark: {
        background: "#1b2033",
        ship: { stroke: "#ddd5b8", fill: "#ddd5b8" },
        flame: { stroke: "#d98a3d", fill: "#d98a3d" },
        asteroid: { stroke: "#74463f", fill: "#b9745a" },
        powerUp: { stroke: "#6fae9c", fill: "#6fae9c", icon: "#1b2033" },
        bullet: "#ddd5b8",
        bulletRadius: 3,
        particle: "#b9745a",
        text: "#6fae9c",
        label: "#9a97a0",
        lineWidth: 0,
        glow: 0,
        blocks: true,
      },
      light: {
        background: "#cfceb8",
        ship: { stroke: "#1d2947", fill: "#1d2947" },
        flame: { stroke: "#8f3a12", fill: "#8f3a12" },
        asteroid: { stroke: "#6e3527", fill: "#9c5238" },
        powerUp: { stroke: "#1d5a4f", fill: "#1d5a4f", icon: "#cfceb8" },
        bullet: "#1d2947",
        bulletRadius: 3,
        particle: "#9c5238",
        text: "#1d5a4f",
        label: "#54533f",
        lineWidth: 0,
        glow: 0,
        blocks: true,
      },
    },
  },
];

// ── Bloques (skin retro) ────────────────────────────────────────────────────

/** Lado de cada bloque, en píxeles del mundo. */
const BLOCK = 3;

type Point = readonly [number, number];

/**
 * Rellena el polígono con bloques. Cada fila se muestrea tres veces: con una
 * sola, las puntas y las alas de la nave quedarían sueltas.
 */
function fillBlocks(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  color: string,
): void {
  const ys = points.map(([, y]) => y);
  const step = BLOCK / 3;
  const first = Math.ceil(Math.min(...ys) / step);
  const last = Math.floor(Math.max(...ys) / step);
  ctx.fillStyle = color;
  for (let line = first; line <= last; line++) {
    const y = line * step;
    const row = Math.round(line / 3);
    const crossings: number[] = [];
    points.forEach(([x1, y1], i) => {
      const [x2, y2] = points[(i + 1) % points.length];
      if (y1 <= y !== y2 <= y) {
        crossings.push(x1 + ((y - y1) / (y2 - y1)) * (x2 - x1));
      }
    });
    crossings.sort((a, b) => a - b);
    for (let i = 0; i + 1 < crossings.length; i += 2) {
      let from = Math.ceil(crossings[i] / BLOCK);
      let to = Math.floor(crossings[i + 1] / BLOCK);
      if (to < from) {
        // Tramo más estrecho que un bloque: se pinta uno para no perder puntas.
        from = Math.round((crossings[i] + crossings[i + 1]) / 2 / BLOCK);
        to = from;
      }
      ctx.fillRect(
        (from - 0.5) * BLOCK,
        (row - 0.5) * BLOCK,
        (to - from + 1) * BLOCK,
        BLOCK,
      );
    }
  }
}

/**
 * Dibuja un polígono cerrado con el estilo de la skin. `points` son relativos a
 * (`x`, `y`) y se giran `angle` radianes.
 */
export function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly Point[],
  x: number,
  y: number,
  angle: number,
  paint: Paint,
  look: Look,
  open = false,
): void {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotated = points.map(([px, py]): Point => [
    px * cos - py * sin,
    px * sin + py * cos,
  ]);

  ctx.save();
  ctx.translate(x, y);
  if (look.blocks) {
    fillBlocks(ctx, rotated, paint.stroke);
    if (paint.fill && paint.fill !== paint.stroke) {
      // La cara iluminada es la misma silueta, menor y desplazada hacia la luz.
      const size = Math.max(...points.map(([px, py]) => Math.hypot(px, py)));
      const shift = size * 0.08;
      fillBlocks(
        ctx,
        rotated.map(([px, py]) => [px * 0.8 - shift, py * 0.8 - shift]),
        paint.fill,
      );
    }
  } else {
    ctx.beginPath();
    rotated.forEach(([px, py]) => ctx.lineTo(px, py));
    if (!open) ctx.closePath();
    if (paint.fill) {
      ctx.fillStyle = paint.fill;
      ctx.fill();
    }
    ctx.strokeStyle = paint.stroke;
    ctx.lineWidth = look.lineWidth;
    ctx.lineJoin = "round";
    ctx.shadowBlur = look.glow;
    ctx.shadowColor = paint.stroke;
    ctx.stroke();
  }
  ctx.restore();
}

/** Bloque cuadrado con tres barras, la versión retro del disparo triple. */
export function drawPowerUpBlock(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  look: Look,
): void {
  ctx.save();
  ctx.translate(x - 3.5 * BLOCK, y - 3.5 * BLOCK);
  ctx.fillStyle = look.powerUp.stroke;
  ctx.fillRect(0, 0, 7 * BLOCK, 7 * BLOCK);
  ctx.fillStyle = look.powerUp.icon;
  ctx.fillRect(BLOCK, 2 * BLOCK, BLOCK, 4 * BLOCK);
  ctx.fillRect(3 * BLOCK, BLOCK, BLOCK, 5 * BLOCK);
  ctx.fillRect(5 * BLOCK, 2 * BLOCK, BLOCK, 4 * BLOCK);
  ctx.restore();
}

// ── Selección ───────────────────────────────────────────────────────────────

export function nextSkin(skin: Skin): Skin {
  return SKINS[(SKINS.indexOf(skin) + 1) % SKINS.length];
}

/** Última skin elegida en este navegador, o la de por defecto. */
export function loadSkin(): Skin {
  try {
    const id = window.localStorage.getItem(STORAGE_KEY);
    return SKINS.find((skin) => skin.id === id) ?? SKINS[0];
  } catch {
    // Almacenamiento bloqueado por el navegador.
    return SKINS[0];
  }
}

export function saveSkin(skin: Skin): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, skin.id);
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la página.
  }
}

/** Último modo elegido en este navegador, o el del sistema. */
export function loadMode(): ColorModeSetting {
  try {
    const mode = window.localStorage.getItem(MODE_KEY);
    return mode === "dark" || mode === "light" ? mode : "auto";
  } catch {
    return "auto";
  }
}

export function saveMode(mode: ColorModeSetting): void {
  try {
    window.localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Sin almacenamiento, la elección dura lo que dure la página.
  }
}
