import { CELL, PALETTE } from "./constants";

type SkinId = "neon" | "retro" | "pastel" | "pixel";

export type Skin = {
  id: SkinId;
  /** Nombre que se muestra en el panel. */
  name: string;
  /** Resplandor en la pieza que cae y en la siguiente. */
  glow: boolean;
  grid: string;
  /** Colores por tipo de pieza. El índice 0 no se usa. */
  colors: readonly string[];
  /** `x` e `y` son la esquina de la celda. Respeta el `globalAlpha` activo. */
  drawBlock: (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    color: string,
  ) => void;
};

const STORAGE_KEY = "av_caida_skin";
const NEUTRAL_GRID = "#22222e";

/** Mezcla con blanco (`amount` > 0) o con negro (`amount` < 0). */
function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const target = amount < 0 ? 0 : 255;
  const mix = (channel: number) =>
    Math.round(channel + (target - channel) * Math.abs(amount));
  const red = mix(value >> 16);
  const green = mix((value >> 8) & 255);
  const blue = mix(value & 255);
  return `rgb(${red}, ${green}, ${blue})`;
}

// Tono de cada píxel: 0 = base, 1 = claro, 2 = oscuro, 3 = brillo.
const PIXEL_PATTERN: readonly (readonly number[])[] = [
  [3, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [1, 3, 1, 1, 1, 1, 1, 1, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 3, 0, 0, 0, 0, 2],
  [1, 1, 0, 3, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 3, 0, 2],
  [1, 1, 0, 0, 0, 0, 3, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 0, 0, 0, 0, 0, 0, 0, 2, 2],
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
];

/** Borde de un píxel, redondeado para que no queden costuras ni solapes. */
function pixelEdge(index: number): number {
  return Math.round((index * CELL) / PIXEL_PATTERN.length);
}

/** En el orden en que se recorren. La primera es la de por defecto. */
const SKINS: readonly Skin[] = [
  {
    id: "neon",
    name: "NEÓN",
    glow: true,
    grid: PALETTE.grid,
    colors: PALETTE.pieces,
    drawBlock(ctx, x, y, color) {
      const alpha = ctx.globalAlpha;
      ctx.globalAlpha = alpha * 0.22;
      ctx.fillStyle = color;
      ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
      ctx.fillStyle = "#fff";
      ctx.fillRect(x + 5, y + 5, 3, 3);
    },
  },
  {
    id: "retro",
    name: "RETRO",
    glow: false,
    grid: NEUTRAL_GRID,
    colors: [
      "",
      "#4dd0e1",
      "#ffd54f",
      "#ba68c8",
      "#81c784",
      "#e57373",
      "#90caf9",
      "#ffb74d",
    ],
    drawBlock(ctx, x, y, color) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.12)";
      ctx.fillRect(x + 1, y + 1, CELL - 2, 4);
    },
  },
  {
    id: "pastel",
    name: "PASTEL",
    glow: false,
    grid: NEUTRAL_GRID,
    colors: [
      "",
      "#a8e6ef",
      "#fff1a8",
      "#d7b8f3",
      "#b8e6c1",
      "#f7b2b7",
      "#b9d3f7",
      "#ffd3a8",
    ],
    drawBlock(ctx, x, y, color) {
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3, CELL / 4);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.strokeStyle = shade(color, -0.18);
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.beginPath();
      ctx.roundRect(x + 5, y + 4, CELL * 0.45, CELL * 0.18, CELL * 0.09);
      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fill();
    },
  },
  {
    id: "pixel",
    name: "PIXEL ART",
    glow: false,
    grid: NEUTRAL_GRID,
    colors: [
      "",
      "#00bcd4",
      "#fdd835",
      "#8e24aa",
      "#43a047",
      "#e53935",
      "#1e88e5",
      "#fb8c00",
    ],
    drawBlock(ctx, x, y, color) {
      const tones = [
        color,
        shade(color, 0.35),
        shade(color, -0.4),
        shade(color, 0.75),
      ];
      PIXEL_PATTERN.forEach((row, r) =>
        row.forEach((tone, c) => {
          const left = pixelEdge(c);
          const top = pixelEdge(r);
          ctx.fillStyle = tones[tone];
          ctx.fillRect(
            x + left,
            y + top,
            pixelEdge(c + 1) - left,
            pixelEdge(r + 1) - top,
          );
        }),
      );
    },
  },
];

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
