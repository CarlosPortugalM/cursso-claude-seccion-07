import type { ColorModeSetting } from "../types";
import { CELL } from "./constants";
import type { PieceType, Power } from "./entities";

type SkinId = "clasico" | "neon" | "retro" | "pastel" | "pixel";

export type ColorMode = "dark" | "light";

/** Textos con color propio. Los power-ups se llaman por su nombre. */
export type Tone =
  "value" | "label" | "four" | "chain" | "combo" | "clean" | "tSpin" | Power;

type Paint = {
  /** El que contrasta con el fondo: partículas, desvanecidos y resplandor. */
  color: string;
  fill: string;
  /** Contorno o sombra, según el dibujo del bloque. */
  edge: string;
  mark: string;
};

/** Dibuja un bloque sin su marca. Respeta el `globalAlpha` activo. */
type BlockStyle = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  paint: Paint,
) => void;

/** Paleta de una skin en un modo. Aquí están todos los colores del canvas. */
export type Look = {
  /** También es el contorno de los textos que se leen encima de los bloques. */
  background: string;
  grid: string;
  border: string;
  /** Grosor del borde, por fuera del tablero. */
  wall: number;
  /** Contorno de la pieza fantasma. */
  ghost: string;
  /** Destello de las filas completadas. */
  flash: string;
  tones: Record<Tone, string>;
  pieces: Record<PieceType, Paint>;
  block: BlockStyle;
  /** Lado de cada punto de la marca, en píxeles. */
  markUnit: number;
  /** `shadowBlur` de la pieza que cae y de la siguiente. 0 = sin él. */
  glow: number;
};

export type Skin = {
  id: SkinId;
  /** Nombre que se muestra en el panel. */
  name: string;
  looks: Record<ColorMode, Look>;
};

const STORAGE_KEY = "av_caida_skin";
/** Sin id de juego: el modo es una preferencia del jugador, no del juego. */
const MODE_KEY = "av_color_mode";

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

// ── Marcas ──────────────────────────────────────────────────────────────────

const MARK_SIZE = 5;

/**
 * Marca de cada tipo de pieza. Tinte destruye los bloques del tipo más
 * abundante: con la marca se cuentan sin depender del color.
 */
const MARKS: Record<PieceType, readonly string[]> = {
  1: ["..#..", "..#..", "..#..", "..#..", "..#.."],
  2: ["#####", "#...#", "#...#", "#...#", "#####"],
  3: ["..#..", "..#..", "#####", "..#..", "..#.."],
  4: ["....#", "...#.", "..#..", ".#...", "#...."],
  5: ["#....", ".#...", "..#..", "...#.", "....#"],
  6: [".....", ".###.", ".###.", ".###.", "....."],
  7: [".....", "#####", ".....", "#####", "....."],
};

function drawMark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: PieceType,
  unit: number,
): void {
  const offset = Math.floor((CELL - MARK_SIZE * unit) / 2);
  MARKS[type].forEach((row, r) => {
    for (let c = 0; c < MARK_SIZE; c++) {
      if (row[c] !== "#") continue;
      ctx.fillRect(x + offset + c * unit, y + offset + r * unit, unit, unit);
    }
  });
}

/** `x` e `y` son la esquina de la celda. Respeta el `globalAlpha` activo. */
export function drawBlock(
  ctx: CanvasRenderingContext2D,
  look: Look,
  x: number,
  y: number,
  type: PieceType,
): void {
  const paint = look.pieces[type];
  look.block(ctx, x, y, paint);
  ctx.fillStyle = paint.mark;
  drawMark(ctx, x, y, type, look.markUnit);
}

// ── Bloques ─────────────────────────────────────────────────────────────────

/** Cara plana con bisel: claro arriba y a la izquierda, oscuro enfrente. */
const bevelBlock: BlockStyle = (ctx, x, y, { fill }) => {
  const near = 1;
  const far = CELL - 1;
  const bevel = 4;
  ctx.fillStyle = shade(fill, 0.45);
  ctx.fillRect(x + near, y + near, CELL - 2, CELL - 2);
  ctx.fillStyle = shade(fill, -0.4);
  ctx.beginPath();
  ctx.moveTo(x + far, y + near);
  ctx.lineTo(x + far, y + far);
  ctx.lineTo(x + near, y + far);
  ctx.lineTo(x + near + bevel, y + far - bevel);
  ctx.lineTo(x + far - bevel, y + near + bevel);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.fillRect(
    x + near + bevel,
    y + near + bevel,
    CELL - 2 - 2 * bevel,
    CELL - 2 - 2 * bevel,
  );
};

/** Tubo: relleno tenue y trazo. En oscuro, con un reflejo blanco. */
function tubeBlock(lineWidth: number, shine: string | null): BlockStyle {
  return (ctx, x, y, { fill, edge }) => {
    ctx.fillStyle = fill;
    ctx.fillRect(x + 3, y + 3, CELL - 6, CELL - 6);
    ctx.strokeStyle = edge;
    ctx.lineWidth = lineWidth;
    ctx.strokeRect(x + 3, y + 3, CELL - 6, CELL - 6);
    if (!shine) return;
    ctx.fillStyle = shine;
    ctx.fillRect(x + 5, y + 5, 3, 3);
  };
}

/** Macizo, a celda completa, con la sombra dura abajo y a la derecha. */
const solidBlock: BlockStyle = (ctx, x, y, { fill, edge }) => {
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, CELL, CELL);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, CELL - 3, CELL - 3);
};

function candyBlock(lineWidth: number): BlockStyle {
  return (ctx, x, y, { fill, edge }) => {
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, CELL - 3, CELL - 3, CELL / 4);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 4, CELL * 0.45, CELL * 0.18, CELL * 0.09);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    ctx.fill();
  };
}

// Tono de cada píxel: 0 = base, 1 = claro, 2 = oscuro, 3 = brillo. El centro
// queda liso para la marca.
const PIXEL_PATTERN: readonly (readonly number[])[] = [
  [3, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [1, 3, 1, 1, 1, 1, 1, 1, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 1, 0, 0, 0, 0, 0, 0, 0, 2],
  [1, 0, 0, 0, 0, 0, 0, 0, 2, 2],
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
];

/** Borde de un píxel, redondeado para que no queden costuras ni solapes. */
function pixelEdge(index: number): number {
  return Math.round((index * CELL) / PIXEL_PATTERN.length);
}

const pixelBlock: BlockStyle = (ctx, x, y, { fill }) => {
  const tones = [fill, shade(fill, 0.35), shade(fill, -0.4), shade(fill, 0.75)];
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
};

// ── Paletas ─────────────────────────────────────────────────────────────────

/** Un color por tipo, en el orden I, O, T, S, Z, J, L. */
type Seven = readonly [string, string, string, string, string, string, string];

function paints(
  colors: Seven,
  toPaint: (color: string, index: number) => Paint,
): Look["pieces"] {
  const [i, o, t, s, z, j, l] = colors.map(toPaint);
  return { 1: i, 2: o, 3: t, 4: s, 5: z, 6: j, 7: l };
}

/** Relleno opaco, que contrasta por sí mismo con el fondo. */
function solids(colors: Seven, mark: string): Look["pieces"] {
  return paints(colors, (color) => ({
    color,
    fill: color,
    edge: shade(color, -0.45),
    mark,
  }));
}

/** El relleno no contrasta con el fondo: lo hace su contorno. */
function outlined(edges: Seven, fills: Seven): Look["pieces"] {
  return paints(edges, (edge, index) => ({
    color: edge,
    fill: fills[index],
    edge,
    mark: edge,
  }));
}

const PASTELS: Seven = [
  "#a8e6ef",
  "#fff1a8",
  "#d7b8f3",
  "#b8e6c1",
  "#f7b2b7",
  "#b9d3f7",
  "#ffd3a8",
];

/** En el orden en que se recorren. La primera es la de por defecto. */
export const SKINS: readonly Skin[] = [
  // Recreativa: bloques planos con bisel dentro de un foso de paredes grises.
  {
    id: "clasico",
    name: "CLÁSICO",
    looks: {
      dark: {
        background: "#000000",
        grid: "#17191f",
        border: "#9aa0aa",
        wall: 4,
        ghost: "#8b919c",
        flash: "#ffffff",
        tones: {
          value: "#ffffff",
          label: "#a3a8b3",
          four: "#5fd8ef",
          chain: "#f0872a",
          combo: "#f2c81e",
          clean: "#6fd67a",
          tSpin: "#c58bf0",
          bomb: "#f0872a",
          ray: "#f2c81e",
          tint: "#ff7a70",
          gravity: "#c58bf0",
          freeze: "#5fd8ef",
        },
        pieces: solids(
          [
            "#29b6d1",
            "#f2c81e",
            "#a050d8",
            "#3fae49",
            "#dc3a2e",
            "#3b6be0",
            "#f0872a",
          ],
          "#000000",
        ),
        block: bevelBlock,
        markUnit: 2,
        glow: 0,
      },
      light: {
        background: "#e9ecf1",
        grid: "#d9dde5",
        border: "#4c525e",
        wall: 4,
        ghost: "#6d7380",
        flash: "#6d7380",
        tones: {
          value: "#14171d",
          label: "#4f5561",
          four: "#00667a",
          chain: "#9c3f00",
          combo: "#735700",
          clean: "#1a6927",
          tSpin: "#7a2bb5",
          bomb: "#9c3f00",
          ray: "#735700",
          tint: "#b3261e",
          gravity: "#7a2bb5",
          freeze: "#00667a",
        },
        pieces: solids(
          [
            "#007a90",
            "#8a6a00",
            "#7a2bb5",
            "#1f7a2e",
            "#b3261e",
            "#1f49b8",
            "#b84a00",
          ],
          "#ffffff",
        ),
        block: bevelBlock,
        markUnit: 2,
        glow: 0,
      },
    },
  },
  // En oscuro, los tokens de app/globals.css (el canvas no lee variables CSS);
  // el azul, el violeta y el naranja son propios. En claro, los mismos tonos
  // como tinta fluorescente con contorno oscuro.
  {
    id: "neon",
    name: "NEÓN",
    looks: {
      dark: {
        background: "#000000",
        grid: "#0d1420",
        border: "#00f5ff",
        wall: 2,
        ghost: "#8a8fb5",
        flash: "#ffffff",
        tones: {
          value: "#e6e9ff",
          label: "#8a8fb5",
          four: "#00f5ff",
          chain: "#ff7700",
          combo: "#f5ff00",
          clean: "#ff006e",
          tSpin: "#d040ff",
          bomb: "#ff7700",
          ray: "#f5ff00",
          tint: "#ff006e",
          gravity: "#d040ff",
          freeze: "#00f5ff",
        },
        pieces: outlined(
          [
            "#00f5ff",
            "#f5ff00",
            "#d040ff",
            "#00ff88",
            "#ff006e",
            "#3d7bff",
            "#ff7700",
          ],
          [
            "rgba(0, 245, 255, 0.22)",
            "rgba(245, 255, 0, 0.22)",
            "rgba(208, 64, 255, 0.22)",
            "rgba(0, 255, 136, 0.22)",
            "rgba(255, 0, 110, 0.22)",
            "rgba(61, 123, 255, 0.22)",
            "rgba(255, 119, 0, 0.22)",
          ],
        ),
        block: tubeBlock(2, "#ffffff"),
        markUnit: 2,
        glow: 8,
      },
      light: {
        background: "#f3f5ff",
        grid: "#dfe6f3",
        border: "#00616f",
        wall: 3,
        ghost: "#6c7197",
        flash: "#00f5ff",
        tones: {
          value: "#1b1650",
          label: "#555a80",
          four: "#00616f",
          chain: "#9c4600",
          combo: "#6b6200",
          clean: "#c00054",
          tSpin: "#7f1fb0",
          bomb: "#9c4600",
          ray: "#6b6200",
          tint: "#c00054",
          gravity: "#7f1fb0",
          freeze: "#00616f",
        },
        pieces: outlined(
          [
            "#00616f",
            "#6b6200",
            "#7f1fb0",
            "#006b3a",
            "#c00054",
            "#1f3fc4",
            "#9c4600",
          ],
          [
            "rgba(0, 245, 255, 0.45)",
            "rgba(245, 255, 0, 0.6)",
            "rgba(208, 64, 255, 0.3)",
            "rgba(0, 255, 136, 0.45)",
            "rgba(255, 0, 110, 0.28)",
            "rgba(61, 123, 255, 0.35)",
            "rgba(255, 119, 0, 0.4)",
          ],
        ),
        block: tubeBlock(2.5, null),
        markUnit: 2,
        glow: 0,
      },
    },
  },
  // Ordenador doméstico de 8 bits: fondo añil, tonos apagados y bloques
  // macizos a celda completa, con marcas grandes.
  {
    id: "retro",
    name: "RETRO",
    looks: {
      dark: {
        background: "#24223f",
        grid: "#2d2a4e",
        border: "#8f8bc4",
        wall: 4,
        ghost: "#8f8bc4",
        flash: "#d8cf98",
        tones: {
          value: "#e2dcb8",
          label: "#a5a1d0",
          four: "#a5d0d8",
          chain: "#d6a566",
          combo: "#d8cf98",
          clean: "#9cc896",
          tSpin: "#c9aed8",
          bomb: "#d6a566",
          ray: "#d8cf98",
          tint: "#e0988b",
          gravity: "#c9aed8",
          freeze: "#a5d0d8",
        },
        pieces: solids(
          [
            "#a5d0d8",
            "#d8cf98",
            "#b094c0",
            "#8dbb86",
            "#cf8072",
            "#8088d8",
            "#c99a58",
          ],
          "#24223f",
        ),
        block: solidBlock,
        markUnit: 3,
        glow: 0,
      },
      light: {
        background: "#c6c3dd",
        grid: "#bbb7d6",
        border: "#3a3566",
        wall: 4,
        ghost: "#5d5890",
        flash: "#5d5890",
        tones: {
          value: "#1f1b42",
          label: "#443f70",
          four: "#1d4f5c",
          chain: "#6d390c",
          combo: "#514600",
          clean: "#1a4f2e",
          tSpin: "#5c2c71",
          bomb: "#6d390c",
          ray: "#514600",
          tint: "#7f2420",
          gravity: "#5c2c71",
          freeze: "#1d4f5c",
        },
        pieces: solids(
          [
            "#1d5a68",
            "#5f5200",
            "#633079",
            "#1f5a35",
            "#8c2a26",
            "#3a3a9a",
            "#7c4210",
          ],
          "#c6c3dd",
        ),
        block: solidBlock,
        markUnit: 3,
        glow: 0,
      },
    },
  },
  // Caramelos: esquinas redondas. En claro, los mismos rellenos con contorno.
  {
    id: "pastel",
    name: "PASTEL",
    looks: {
      dark: {
        background: "#14121c",
        grid: "#24212f",
        border: "#d7b8f3",
        wall: 2,
        ghost: "#a59cb8",
        flash: "#ffffff",
        tones: {
          value: "#f6f0fb",
          label: "#a59cb8",
          four: "#a8e6ef",
          chain: "#ffd3a8",
          combo: "#fff1a8",
          clean: "#b8e6c1",
          tSpin: "#d7b8f3",
          bomb: "#ffb676",
          ray: "#fff1a8",
          tint: "#f7a0c0",
          gravity: "#d7b8f3",
          freeze: "#a8e6ef",
        },
        pieces: paints(PASTELS, (color) => ({
          color,
          fill: color,
          edge: shade(color, -0.18),
          mark: "#4a4260",
        })),
        block: candyBlock(1.5),
        markUnit: 2,
        glow: 0,
      },
      light: {
        background: "#fbf7ff",
        grid: "#ece5f3",
        border: "#7d5aa6",
        wall: 2,
        ghost: "#85799a",
        flash: "#d7b8f3",
        tones: {
          value: "#3a3050",
          label: "#6a5f80",
          four: "#1f6f80",
          chain: "#96511a",
          combo: "#776010",
          clean: "#2f7042",
          tSpin: "#7d4aa8",
          bomb: "#96511a",
          ray: "#776010",
          tint: "#b03468",
          gravity: "#7d4aa8",
          freeze: "#1f6f80",
        },
        pieces: outlined(
          [
            "#24788a",
            "#7d6512",
            "#7d4aa8",
            "#357a49",
            "#b2404a",
            "#3f66ab",
            "#a35a20",
          ],
          PASTELS,
        ),
        block: candyBlock(2),
        markUnit: 2,
        glow: 0,
      },
    },
  },
  {
    id: "pixel",
    name: "PIXEL ART",
    looks: {
      dark: {
        background: "#000000",
        grid: "#22222e",
        border: "#5b9bd5",
        wall: 4,
        ghost: "#8c93a8",
        flash: "#ffffff",
        tones: {
          value: "#ffffff",
          label: "#9aa3ba",
          four: "#26c6da",
          chain: "#fb8c00",
          combo: "#fdd835",
          clean: "#66bb6a",
          tSpin: "#ce7be0",
          bomb: "#fb8c00",
          ray: "#fdd835",
          tint: "#ff6f6c",
          gravity: "#ce7be0",
          freeze: "#26c6da",
        },
        pieces: solids(
          [
            "#00bcd4",
            "#fdd835",
            "#a035ba",
            "#43a047",
            "#e53935",
            "#1e88e5",
            "#fb8c00",
          ],
          "#000000",
        ),
        block: pixelBlock,
        markUnit: 3,
        glow: 0,
      },
      light: {
        background: "#dcebf7",
        grid: "#c9ddec",
        border: "#1f4e79",
        wall: 4,
        ghost: "#5b6b80",
        flash: "#1f4e79",
        tones: {
          value: "#10243a",
          label: "#3f5570",
          four: "#00606d",
          chain: "#8f4000",
          combo: "#665000",
          clean: "#25662a",
          tSpin: "#8e24aa",
          bomb: "#8f4000",
          ray: "#665000",
          tint: "#b71c1c",
          gravity: "#8e24aa",
          freeze: "#00606d",
        },
        pieces: solids(
          [
            "#007a88",
            "#846600",
            "#8e24aa",
            "#2e7d32",
            "#c62828",
            "#1565c0",
            "#b04f00",
          ],
          "#ffffff",
        ),
        block: pixelBlock,
        markUnit: 3,
        glow: 0,
      },
    },
  },
];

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
