import type { ColorModeSetting } from "../types";

type SkinId = "clasico" | "neon" | "retro";

export type ColorMode = "dark" | "light";

/** Paleta de una skin en un modo. Aquí están todos los colores del canvas. */
export type Look = {
  background: string;
  /**
   * Rejilla decorativa: líneas entre celdas, damero o la huella de cada celda,
   * como los segmentos apagados de una pantalla LCD.
   */
  grid: { style: "lines" | "checker" | "cells"; color: string };
  /** Límite del tablero y del selector de frutas. */
  border: string;
  snake: { head: string; body: string; eyes: string; outline?: string };
  /**
   * Forma del cuerpo: cuadrados sueltos, una cinta continua o ladrillos con una
   * ranura del color del fondo.
   */
  segments: "square" | "ribbon" | "brick";
  /** Serpiente al morderse. El cuerpo, además, queda hueco. */
  bitten: string;
  /** Contorno de la fruta normal. Sin imagen, el color de su círculo. */
  fruit: string;
  /** Contorno y marco de la fruta extra. */
  bonus: string;
  /**
   * Tonos de oscuro a claro a los que se reduce el dibujo de la fruta. Sin
   * ellos, conserva sus colores.
   */
  fruitTones?: readonly [string, string, string];
  /** Texto del selector de frutas. */
  text: string;
  /** Nombre de la skin. */
  label: string;
  /** `shadowBlur` de la cabeza y del marco de la fruta extra. 0 = sin él. */
  glow: number;
};

export type Skin = {
  id: SkinId;
  name: string;
  looks: Record<ColorMode, Look>;
};

const STORAGE_KEY = "av_serpentina_skin";
/** Sin id de juego: el modo es una preferencia del jugador, no del juego. */
const MODE_KEY = "av_color_mode";

/** En el orden en que se recorren. La primera es la de por defecto. */
export const SKINS: readonly Skin[] = [
  // Recreativa: damero, colores planos y una serpiente de una sola pieza.
  {
    id: "clasico",
    name: "CLÁSICO",
    looks: {
      dark: {
        background: "#000000",
        grid: { style: "checker", color: "#0f130f" },
        border: "#7d877d",
        snake: { head: "#8fe36b", body: "#3fae49", eyes: "#000000" },
        segments: "ribbon",
        bitten: "#ff6a55",
        fruit: "#e4e8df",
        bonus: "#ffd23f",
        text: "#ffffff",
        label: "#99a399",
        glow: 0,
      },
      light: {
        background: "#eef2ea",
        grid: { style: "checker", color: "#e1e8dc" },
        border: "#6a7568",
        snake: { head: "#0f4a20", body: "#2a7f3b", eyes: "#eef2ea" },
        segments: "ribbon",
        bitten: "#b8261b",
        fruit: "#20261f",
        bonus: "#8f5600",
        text: "#141a13",
        label: "#566153",
        glow: 0,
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
        background: "#0a0a0f",
        grid: { style: "lines", color: "rgba(0, 245, 255, 0.06)" },
        border: "rgba(0, 245, 255, 0.55)",
        snake: {
          head: "#00ff88",
          body: "rgba(0, 255, 136, 0.75)",
          eyes: "#0a0a0f",
        },
        segments: "square",
        bitten: "#ff006e",
        fruit: "#ff006e",
        bonus: "#f5ff00",
        text: "#ffffff",
        label: "#8a8fb5",
        glow: 8,
      },
      light: {
        background: "#f3f5ff",
        grid: { style: "lines", color: "rgba(0, 97, 111, 0.12)" },
        border: "#00616f",
        snake: {
          head: "#006b3a",
          body: "rgba(0, 255, 136, 0.45)",
          eyes: "#f3f5ff",
          outline: "#006b3a",
        },
        segments: "square",
        bitten: "#d1005a",
        fruit: "#d1005a",
        bonus: "#756c00",
        text: "#1b1650",
        label: "#555a80",
        glow: 0,
      },
    },
  },
  // Consola de bolsillo: pantalla LCD de tonos oliva con las celdas apagadas a
  // la vista. En oscuro, la misma pantalla de noche.
  {
    id: "retro",
    name: "RETRO",
    looks: {
      dark: {
        background: "#252d1f",
        grid: { style: "cells", color: "#2d3626" },
        border: "#8c9868",
        snake: { head: "#d3d9a7", body: "#a6b27a", eyes: "#252d1f" },
        segments: "brick",
        bitten: "#e08a62",
        fruit: "#d3d9a7",
        bonus: "#e3b04f",
        fruitTones: ["#3f4b2e", "#6f7e4e", "#a6b27a"],
        text: "#d3d9a7",
        label: "#a6b27a",
        glow: 0,
      },
      light: {
        background: "#c2c99d",
        grid: { style: "cells", color: "#b8c092" },
        border: "#5c683d",
        snake: { head: "#232b17", body: "#3f4b2a", eyes: "#c2c99d" },
        segments: "brick",
        bitten: "#8a2c12",
        fruit: "#232b17",
        bonus: "#74440a",
        fruitTones: ["#2f3b1f", "#5c693a", "#8b9663"],
        text: "#232b17",
        label: "#3f4b2a",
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
