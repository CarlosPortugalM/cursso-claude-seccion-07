import type { ColorModeSetting } from "../types";
import type { BlockColor } from "./entities";

type SkinId = "clasico" | "neon" | "retro";

export type ColorMode = "dark" | "light";

/** Cómo usa cada color `sprites.ts` depende del `style` de la paleta. */
export type Paint = { fill: string; stroke: string };

/** Paleta de una skin en un modo. Aquí están todos los colores del canvas. */
export type Look = {
  /**
   * - `sprites`: hoja de sprites. `fill` es el respaldo mientras no carga y
   *   `stroke`, el contorno de la paleta y la pelota.
   * - `outline`: `stroke` es el trazo y `fill`, el relleno tenue.
   * - `solid`: `fill` es la cara y `stroke`, la sombra. Sin curvas.
   */
  style: "sprites" | "outline" | "solid";
  background: string;
  border: string;
  /** Grosor de los bordes laterales por fuera del campo. */
  wall: number;
  label: string;
  value: string;
  notice: string;
  veil: string;
  paddle: Paint;
  ball: Paint;
  blocks: Record<BlockColor, Paint>;
  /** Marco y grieta de un bloque gris con un golpe. */
  damaged: string;
  lineWidth: number;
  /** Resplandor. 0 = ninguno. */
  glow: number;
};

export type Skin = {
  id: SkinId;
  name: string;
  /** Acompaña a los sprites: las demás skins no los usan. */
  credit?: string;
  looks: Record<ColorMode, Look>;
};

/** Paleta de bloques sin sombra propia: solo se ve si faltan los sprites. */
function flat(colors: Record<BlockColor, string>): Look["blocks"] {
  const paint = (color: string): Paint => ({ fill: color, stroke: color });
  return {
    red: paint(colors.red),
    yellow: paint(colors.yellow),
    cyan: paint(colors.cyan),
    magenta: paint(colors.magenta),
    hotpink: paint(colors.hotpink),
    green: paint(colors.green),
    gray: paint(colors.gray),
  };
}

/** Las seis filas van en tres parejas de color, de arriba abajo. */
function pairs(
  top: Paint,
  middle: Paint,
  bottom: Paint,
  gray: Paint,
): Look["blocks"] {
  return {
    red: top,
    yellow: top,
    cyan: middle,
    magenta: middle,
    hotpink: bottom,
    green: bottom,
    gray,
  };
}

const STORAGE_KEY = "av_bloque-buster_skin";
/** Sin id de juego: el modo es una preferencia del jugador, no del juego. */
const MODE_KEY = "av_color_mode";

/** En el orden en que se recorren. La primera es la de por defecto. */
export const SKINS: readonly Skin[] = [
  // Máquina recreativa: los sprites, sin resplandor.
  {
    id: "clasico",
    name: "CLÁSICO",
    credit: "SPRITES: PETRAHEIM",
    looks: {
      dark: {
        style: "sprites",
        background: "#000000",
        border: "#00f5ff",
        wall: 0,
        label: "#8a8fb5",
        value: "#e6e9ff",
        notice: "#f5ff00",
        veil: "rgba(0, 0, 0, 0.7)",
        paddle: { fill: "#e6e9ff", stroke: "#000000" },
        ball: { fill: "#e6e9ff", stroke: "#000000" },
        blocks: flat({
          red: "#ff4d5e",
          yellow: "#f5ff00",
          cyan: "#00f5ff",
          magenta: "#d040ff",
          hotpink: "#ff7700",
          green: "#00ff88",
          gray: "#8a8fb5",
        }),
        damaged: "#b4b3c4",
        lineWidth: 2,
        glow: 0,
      },
      light: {
        style: "sprites",
        background: "#e8ebf2",
        border: "#006775",
        wall: 0,
        label: "#4d526e",
        value: "#14162a",
        notice: "#8a1233",
        veil: "rgba(232, 235, 242, 0.8)",
        paddle: { fill: "#14162a", stroke: "#14162a" },
        ball: { fill: "#14162a", stroke: "#14162a" },
        blocks: flat({
          red: "#c02a3e",
          yellow: "#8a6500",
          cyan: "#0a7a5c",
          magenta: "#632ff4",
          hotpink: "#c04a00",
          green: "#1f62c8",
          gray: "#565566",
        }),
        damaged: "#323142",
        lineWidth: 2,
        glow: 0,
      },
    },
  },
  // En oscuro, los tokens de app/globals.css (el canvas no lee variables CSS);
  // el violeta y el naranja son propios. En claro, los mismos tonos como tinta
  // fluorescente con contorno oscuro.
  {
    id: "neon",
    name: "NEÓN",
    looks: {
      dark: {
        style: "outline",
        background: "#0a0a0f",
        border: "#00f5ff",
        wall: 0,
        label: "#8a8fb5",
        value: "#00f5ff",
        notice: "#f5ff00",
        veil: "rgba(10, 10, 15, 0.7)",
        paddle: { fill: "rgba(0, 245, 255, 0.35)", stroke: "#00f5ff" },
        ball: { fill: "#e6e9ff", stroke: "#e6e9ff" },
        blocks: {
          red: { fill: "rgba(255, 0, 110, 0.2)", stroke: "#ff006e" },
          yellow: { fill: "rgba(245, 255, 0, 0.14)", stroke: "#f5ff00" },
          cyan: { fill: "rgba(0, 245, 255, 0.16)", stroke: "#00f5ff" },
          magenta: { fill: "rgba(176, 107, 255, 0.2)", stroke: "#b06bff" },
          hotpink: { fill: "rgba(255, 140, 50, 0.18)", stroke: "#ff8c32" },
          green: { fill: "rgba(0, 255, 136, 0.16)", stroke: "#00ff88" },
          gray: { fill: "rgba(230, 233, 255, 0.22)", stroke: "#e6e9ff" },
        },
        damaged: "#8a8fb5",
        lineWidth: 1.5,
        glow: 8,
      },
      light: {
        style: "outline",
        background: "#f3f5ff",
        border: "#00616f",
        wall: 2,
        label: "#555a80",
        value: "#00616f",
        notice: "#b0004c",
        veil: "rgba(243, 245, 255, 0.8)",
        paddle: { fill: "rgba(0, 245, 255, 0.6)", stroke: "#00616f" },
        ball: { fill: "#1b1650", stroke: "#1b1650" },
        blocks: {
          red: { fill: "rgba(255, 0, 110, 0.35)", stroke: "#c00054" },
          yellow: { fill: "rgba(245, 255, 0, 0.6)", stroke: "#756c00" },
          cyan: { fill: "rgba(0, 245, 255, 0.45)", stroke: "#00616f" },
          magenta: { fill: "rgba(176, 107, 255, 0.4)", stroke: "#6a22c9" },
          hotpink: { fill: "rgba(255, 140, 50, 0.45)", stroke: "#9c4600" },
          green: { fill: "rgba(0, 255, 136, 0.45)", stroke: "#006b3a" },
          gray: { fill: "rgba(27, 22, 80, 0.3)", stroke: "#1b1650" },
        },
        damaged: "#555a80",
        lineWidth: 2.5,
        glow: 0,
      },
    },
  },
  // Consola doméstica: tres colores apagados por parejas de filas, muros
  // gruesos, paleta recta y pelota cuadrada.
  {
    id: "retro",
    name: "RETRO",
    looks: {
      dark: {
        style: "solid",
        background: "#1b2033",
        border: "#9a97a0",
        wall: 8,
        label: "#9a97a0",
        value: "#ddd5b8",
        notice: "#e09a50",
        veil: "rgba(27, 32, 51, 0.8)",
        paddle: { fill: "#ddd5b8", stroke: "#a39b80" },
        ball: { fill: "#ddd5b8", stroke: "#ddd5b8" },
        blocks: pairs(
          { fill: "#c07a60", stroke: "#74463f" },
          { fill: "#d9a04a", stroke: "#8a5f2c" },
          { fill: "#6fae9c", stroke: "#3f6b66" },
          { fill: "#b9b6b4", stroke: "#5f6072" },
        ),
        damaged: "#b9b6b4",
        lineWidth: 4,
        glow: 0,
      },
      light: {
        style: "solid",
        background: "#cfceb8",
        border: "#54533f",
        wall: 8,
        label: "#45442f",
        value: "#1d2947",
        notice: "#7d2f0d",
        veil: "rgba(207, 206, 184, 0.8)",
        paddle: { fill: "#1d2947", stroke: "#0f1730" },
        ball: { fill: "#1d2947", stroke: "#1d2947" },
        blocks: pairs(
          { fill: "#96472f", stroke: "#5e2a1c" },
          { fill: "#8a5a0c", stroke: "#573605" },
          { fill: "#2a6b5e", stroke: "#123f37" },
          { fill: "#5a5a60", stroke: "#2c2c34" },
        ),
        damaged: "#5a5a60",
        lineWidth: 4,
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
