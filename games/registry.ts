import type { CreateEngine, EngineMeta } from "./types";

type EngineEntry = {
  load: () => Promise<CreateEngine>;
  meta: EngineMeta;
};

// Cada motor se carga con `import()` dinámico: los juegos sin motor no descargan
// su chunk y el servidor nunca evalúa código de canvas. `meta` sí viaja en el
// bundle común, porque el Reproductor la pinta antes de que cargue el motor.
const ENGINES: Readonly<Record<string, EngineEntry>> = {
  rocas: {
    load: () => import("./rocas/engine").then((m) => m.createRocasEngine),
    meta: {
      controls: "← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR · K SKIN",
      lives: 3,
      skins: true,
      touch: {
        buttons: [
          {
            code: "ArrowLeft",
            text: "◀",
            label: "Girar a la izquierda",
            zone: "left",
            col: 1,
            row: 2,
          },
          {
            code: "ArrowRight",
            text: "▶",
            label: "Girar a la derecha",
            zone: "left",
            col: 3,
            row: 2,
          },
          {
            code: "ArrowUp",
            text: "PROPULSAR",
            label: "Propulsar",
            zone: "right",
            col: 1,
            row: 2,
          },
          {
            code: "Space",
            text: "DISPARAR",
            label: "Disparar",
            zone: "right",
            col: 2,
            row: 1,
          },
        ],
      },
    },
  },
  caida: {
    load: () => import("./caida/engine").then((m) => m.createCaidaEngine),
    meta: {
      controls:
        "← → MOVER · ↑ Z GIRAR · ↓ BAJAR · ESPACIO SOLTAR · M SONIDO · K SKIN",
      lives: null,
      skins: true,
      touch: {
        buttons: [
          {
            code: "ArrowLeft",
            text: "◀",
            label: "Mover a la izquierda",
            zone: "left",
            col: 1,
            row: 2,
          },
          {
            code: "ArrowRight",
            text: "▶",
            label: "Mover a la derecha",
            zone: "left",
            col: 3,
            row: 2,
          },
          {
            code: "ArrowDown",
            text: "▼",
            label: "Bajar",
            zone: "left",
            col: 2,
            row: 3,
          },
          {
            code: "ArrowUp",
            text: "GIRAR",
            label: "Girar la pieza a la derecha",
            zone: "right",
            col: 1,
            row: 2,
          },
          {
            code: "Space",
            text: "SOLTAR",
            label: "Soltar la pieza",
            zone: "right",
            col: 2,
            row: 1,
          },
        ],
        // NARROW_VIEW: el tablero y el panel de la derecha.
        narrow: { w: 464, h: 568 },
      },
    },
  },
  "bloque-buster": {
    load: () =>
      import("./bloque-buster/engine").then((m) => m.createBloqueBusterEngine),
    meta: {
      controls: "← → O RATÓN MOVER · ESPACIO O CLIC SACAR · M SONIDO · K SKIN",
      lives: 3,
      skins: true,
      touch: {
        buttons: [
          {
            code: "ArrowLeft",
            text: "◀",
            label: "Mover la paleta a la izquierda",
            zone: "left",
            col: 1,
            row: 2,
          },
          {
            code: "ArrowRight",
            text: "▶",
            label: "Mover la paleta a la derecha",
            zone: "left",
            col: 3,
            row: 2,
          },
          {
            code: "Space",
            text: "SACAR",
            label: "Sacar la pelota o pasar de nivel",
            zone: "right",
            col: 2,
            row: 1,
          },
        ],
        // Solo el campo: FIELD_W × H.
        narrow: { w: 480, h: 600 },
      },
    },
  },
  serpentina: {
    load: () =>
      import("./serpentina/engine").then((m) => m.createSerpentinaEngine),
    meta: {
      controls:
        "FLECHAS O WASD GIRAR · ANTES DE EMPEZAR, ← → CAMBIAN LA FRUTA · K SKIN",
      lives: 3,
      skins: true,
      touch: {
        buttons: [
          {
            code: "ArrowUp",
            text: "▲",
            label: "Girar hacia arriba",
            zone: "left",
            col: 2,
            row: 1,
          },
          {
            code: "ArrowLeft",
            text: "◀",
            label: "Girar a la izquierda",
            zone: "left",
            col: 1,
            row: 2,
          },
          {
            code: "ArrowRight",
            text: "▶",
            label: "Girar a la derecha",
            zone: "left",
            col: 3,
            row: 2,
          },
          {
            code: "ArrowDown",
            text: "▼",
            label: "Girar hacia abajo",
            zone: "left",
            col: 2,
            row: 3,
          },
        ],
        readyOption: "FRUTA",
      },
    },
  },
  ranaria: {
    load: () => import("./ranaria/engine").then((m) => m.createRanariaEngine),
    meta: {
      controls: "FLECHAS O ESPACIO SALTAR · LLENA LOS 5 NENÚFARES · K SKIN",
      lives: 3,
      skins: true,
      touch: {
        buttons: [
          {
            code: "ArrowUp",
            text: "▲",
            label: "Saltar hacia arriba",
            zone: "left",
            col: 2,
            row: 1,
          },
          {
            code: "ArrowLeft",
            text: "◀",
            label: "Saltar a la izquierda",
            zone: "left",
            col: 1,
            row: 2,
          },
          {
            code: "ArrowRight",
            text: "▶",
            label: "Saltar a la derecha",
            zone: "left",
            col: 3,
            row: 2,
          },
          {
            code: "ArrowDown",
            text: "▼",
            label: "Saltar hacia abajo",
            zone: "left",
            col: 2,
            row: 3,
          },
        ],
        // NARROW_VIEW: el mapa y la barra de tiempo.
        narrow: { w: 640, h: 600 },
      },
    },
  },
};

export function hasEngine(id: string): boolean {
  return Object.hasOwn(ENGINES, id);
}

/** `null` si el juego no tiene motor registrado. */
export function getEngineMeta(id: string): EngineMeta | null {
  return hasEngine(id) ? ENGINES[id].meta : null;
}

/** `null` si el juego no tiene motor registrado. */
export function loadEngine(id: string): Promise<CreateEngine> | null {
  return hasEngine(id) ? ENGINES[id].load() : null;
}
