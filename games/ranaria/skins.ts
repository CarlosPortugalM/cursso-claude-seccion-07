import type { ColorModeSetting } from "../types";

type SkinId = "clasico" | "neon" | "retro";

export type ColorMode = "dark" | "light";

/** Relleno y contorno de un elemento. */
export type Paint = { fill: string; stroke: string };

/** Paleta de una skin en un modo. Aquí están todos los colores del canvas. */
export type Look = {
  /**
   * Forma de los elementos: siluetas redondeadas y planas, tubos luminosos o
   * bloques de 4 px. Las medidas de juego son las mismas en las tres.
   */
  shape: "flat" | "tube" | "block";
  /** Laterales y franja de la barra de tiempo. */
  background: string;
  road: string;
  /** Salida, mediana y orilla. */
  safe: string;
  water: string;
  /** Línea de la orilla y las bocas, y límite del mapa. */
  edge: string;
  /** Líneas decorativas entre los carriles de la autopista. */
  laneLine: string;
  frog: string;
  /** Borde de la rana: la separa de lo que tenga debajo. */
  frogOutline: string;
  eye: string;
  pupil: string;
  deadFrog: string;
  deadCross: string;
  /** Coches de las filas 8 y 12, de la 9 y de la 11. */
  cars: { red: Paint; blue: Paint; yellow: Paint };
  truck: Paint;
  /** Cristales de los vehículos y separación de la cabina del camión. */
  glass: string;
  wheel: string;
  log: Paint;
  /** Vetas del tronco. */
  grain: string;
  turtle: Paint;
  /** Dibujo del caparazón. */
  shell: string;
  /** Opacidad en la fase tenue del parpadeo de aviso. */
  warningAlpha: number;
  /** Opacidad del contorno de las tortugas sumergidas. */
  submergedAlpha: number;
  lily: Paint;
  /** `track`: hueco de la barra de tiempo. */
  time: { high: string; medium: string; low: string; track: string };
  text: string;
  /** Nombre de la skin. */
  label: string;
  /** `shadowBlur` de los elementos. 0 = sin él. */
  glow: number;
};

export type Skin = {
  id: SkinId;
  name: string;
  looks: Record<ColorMode, Look>;
};

const STORAGE_KEY = "av_ranaria_skin";
/** Sin id de juego: el modo es una preferencia del jugador, no del juego. */
const MODE_KEY = "av_color_mode";

/** En el orden en que se recorren. La primera es la de por defecto. */
export const SKINS: readonly Skin[] = [
  // Recreativa: colores planos y siluetas redondeadas, sin resplandor.
  {
    id: "clasico",
    name: "CLÁSICO",
    looks: {
      dark: {
        shape: "flat",
        background: "#0a0a0f",
        road: "#0a0a0f",
        safe: "#0d2a1c",
        water: "#001f3d",
        edge: "#3f9a68",
        laneLine: "rgba(138, 143, 181, 0.3)",
        frog: "#00ff88",
        frogOutline: "#0a0a0f",
        eye: "#ffffff",
        pupil: "#0a0a0f",
        deadFrog: "#9a9eb8",
        deadCross: "#0a0a0f",
        cars: {
          red: { fill: "#ff2e63", stroke: "#ff2e63" },
          blue: { fill: "#00d5f0", stroke: "#00d5f0" },
          yellow: { fill: "#f5e800", stroke: "#f5e800" },
        },
        truck: { fill: "#d060ff", stroke: "#d060ff" },
        glass: "#0a0a0f",
        wheel: "#8a8fb5",
        log: { fill: "#e07a26", stroke: "#e07a26" },
        grain: "#8a4410",
        turtle: { fill: "#27c9dc", stroke: "#27c9dc" },
        shell: "#00495c",
        warningAlpha: 0.52,
        submergedAlpha: 0.3,
        lily: { fill: "#0b4a2c", stroke: "#35c878" },
        time: {
          high: "#00ff88",
          medium: "#f5e800",
          low: "#ff2e63",
          track: "#23252f",
        },
        text: "#e6e9ff",
        label: "#8a8fb5",
        glow: 0,
      },
      light: {
        shape: "flat",
        background: "#f1f4ee",
        road: "#e2e3e8",
        safe: "#cfe6bd",
        water: "#bfe0f5",
        edge: "#3f7a45",
        laneLine: "rgba(70, 74, 100, 0.3)",
        frog: "#0b5a2a",
        frogOutline: "#ffffff",
        eye: "#ffffff",
        pupil: "#0a0a0f",
        deadFrog: "#4c4f60",
        deadCross: "#ffffff",
        cars: {
          red: { fill: "#c8143f", stroke: "#c8143f" },
          blue: { fill: "#0a62a6", stroke: "#0a62a6" },
          yellow: { fill: "#946000", stroke: "#946000" },
        },
        truck: { fill: "#7b2ba8", stroke: "#7b2ba8" },
        glass: "#e2e3e8",
        wheel: "#33363f",
        log: { fill: "#94501a", stroke: "#94501a" },
        grain: "#d59a62",
        turtle: { fill: "#006a7c", stroke: "#006a7c" },
        shell: "#a5dbe6",
        warningAlpha: 0.78,
        submergedAlpha: 0.4,
        lily: { fill: "#8fce86", stroke: "#1f6b34" },
        time: {
          high: "#0d6b33",
          medium: "#8a5a00",
          low: "#c8143f",
          track: "#d3d8d0",
        },
        text: "#14201a",
        label: "#4f5b54",
        glow: 0,
      },
    },
  },
  // En oscuro, los tokens de app/globals.css (el canvas no lee variables CSS):
  // tubos de luz con el interior tenue. En claro, tinta fluorescente con
  // contorno oscuro.
  {
    id: "neon",
    name: "NEÓN",
    looks: {
      dark: {
        shape: "tube",
        background: "#0a0a0f",
        road: "#0a0a0f",
        safe: "#15151f",
        water: "#001a24",
        edge: "rgba(0, 245, 255, 0.5)",
        laneLine: "rgba(0, 245, 255, 0.18)",
        frog: "#00ff88",
        frogOutline: "#0a0a0f",
        eye: "#ffffff",
        pupil: "#0a0a0f",
        deadFrog: "#a3a8c8",
        deadCross: "#0a0a0f",
        cars: {
          red: { fill: "rgba(255, 0, 110, 0.22)", stroke: "#ff006e" },
          blue: { fill: "rgba(0, 245, 255, 0.18)", stroke: "#00f5ff" },
          yellow: { fill: "rgba(245, 255, 0, 0.16)", stroke: "#f5ff00" },
        },
        truck: { fill: "rgba(208, 64, 255, 0.22)", stroke: "#d040ff" },
        glass: "rgba(230, 233, 255, 0.55)",
        wheel: "#8a8fb5",
        log: { fill: "rgba(255, 119, 0, 0.24)", stroke: "#ff7700" },
        grain: "rgba(255, 119, 0, 0.6)",
        turtle: { fill: "rgba(0, 245, 255, 0.18)", stroke: "#00f5ff" },
        shell: "#00f5ff",
        warningAlpha: 0.45,
        submergedAlpha: 0.3,
        lily: { fill: "rgba(0, 255, 136, 0.12)", stroke: "#00ff88" },
        time: {
          high: "#00ff88",
          medium: "#f5ff00",
          low: "#ff006e",
          track: "#15151f",
        },
        text: "#e6e9ff",
        label: "#8a8fb5",
        glow: 8,
      },
      light: {
        shape: "tube",
        background: "#f3f5ff",
        road: "#f3f5ff",
        safe: "#e0e2f6",
        water: "#d3f4f8",
        edge: "#00616f",
        laneLine: "rgba(0, 97, 111, 0.25)",
        frog: "#006b3a",
        frogOutline: "#f3f5ff",
        eye: "#ffffff",
        pupil: "#0a0a0f",
        deadFrog: "#555a80",
        deadCross: "#ffffff",
        cars: {
          red: { fill: "rgba(255, 0, 110, 0.3)", stroke: "#b8004f" },
          blue: { fill: "rgba(0, 225, 240, 0.45)", stroke: "#00616f" },
          yellow: { fill: "rgba(245, 255, 0, 0.7)", stroke: "#665e00" },
        },
        truck: { fill: "rgba(208, 64, 255, 0.3)", stroke: "#7d10a5" },
        glass: "#1b1650",
        wheel: "#1b1650",
        log: { fill: "rgba(255, 119, 0, 0.45)", stroke: "#8f3f00" },
        grain: "#8f3f00",
        turtle: { fill: "rgba(0, 200, 220, 0.6)", stroke: "#00515e" },
        shell: "#00515e",
        warningAlpha: 0.65,
        submergedAlpha: 0.4,
        lily: { fill: "rgba(0, 255, 136, 0.4)", stroke: "#006b3a" },
        time: {
          high: "#006b3a",
          medium: "#756c00",
          low: "#d1005a",
          track: "#dde0f3",
        },
        text: "#1b1650",
        label: "#555a80",
        glow: 0,
      },
    },
  },
  // Consola doméstica antigua: pocos tonos terrosos y todo en bloques de 4 px.
  {
    id: "retro",
    name: "RETRO",
    looks: {
      dark: {
        shape: "block",
        background: "#1d1a17",
        road: "#2a2621",
        safe: "#3c4328",
        water: "#1f3540",
        edge: "#a39a72",
        laneLine: "#403a32",
        frog: "#c3cf74",
        frogOutline: "#14110f",
        eye: "#14110f",
        pupil: "#14110f",
        deadFrog: "#9b948a",
        deadCross: "#14110f",
        cars: {
          red: { fill: "#d0714f", stroke: "#d0714f" },
          blue: { fill: "#8faaa8", stroke: "#8faaa8" },
          yellow: { fill: "#d0a64a", stroke: "#d0a64a" },
        },
        truck: { fill: "#c9bd94", stroke: "#c9bd94" },
        glass: "#2a2621",
        wheel: "#857b68",
        log: { fill: "#b88552", stroke: "#b88552" },
        grain: "#6e4a28",
        turtle: { fill: "#e39a78", stroke: "#e39a78" },
        shell: "#6b2f1e",
        warningAlpha: 0.65,
        submergedAlpha: 0.4,
        lily: { fill: "#8fa05a", stroke: "#8fa05a" },
        time: {
          high: "#c3cf74",
          medium: "#d0a64a",
          low: "#d0714f",
          track: "#332e28",
        },
        text: "#e6dcb4",
        label: "#a39a72",
        glow: 0,
      },
      light: {
        shape: "block",
        background: "#d8cfae",
        road: "#cdc4a2",
        safe: "#b9c08c",
        water: "#a7bdb8",
        edge: "#4d4630",
        laneLine: "#b9b08e",
        frog: "#2c3d16",
        frogOutline: "#f0e9cc",
        eye: "#f0e9cc",
        pupil: "#f0e9cc",
        deadFrog: "#57524a",
        deadCross: "#f0e9cc",
        cars: {
          red: { fill: "#8a3324", stroke: "#8a3324" },
          blue: { fill: "#2f5560", stroke: "#2f5560" },
          yellow: { fill: "#6b4f0c", stroke: "#6b4f0c" },
        },
        truck: { fill: "#4a4436", stroke: "#4a4436" },
        glass: "#cdc4a2",
        wheel: "#2a261c",
        log: { fill: "#6a4220", stroke: "#6a4220" },
        grain: "#a67c4e",
        turtle: { fill: "#8a3324", stroke: "#8a3324" },
        shell: "#d99a80",
        warningAlpha: 0.78,
        submergedAlpha: 0.45,
        lily: { fill: "#3f5520", stroke: "#3f5520" },
        time: {
          high: "#2c3d16",
          medium: "#6b4f0c",
          low: "#8a3324",
          track: "#c2b994",
        },
        text: "#2a261c",
        label: "#4a4436",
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
