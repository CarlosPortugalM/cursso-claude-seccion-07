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
    },
  },
  caida: {
    load: () => import("./caida/engine").then((m) => m.createCaidaEngine),
    meta: {
      controls:
        "← → MOVER · ↑ Z GIRAR · ↓ BAJAR · ESPACIO SOLTAR · M SONIDO · K SKIN",
      lives: null,
    },
  },
  "bloque-buster": {
    load: () =>
      import("./bloque-buster/engine").then((m) => m.createBloqueBusterEngine),
    meta: {
      controls: "← → O RATÓN MOVER · ESPACIO O CLIC SACAR · M SONIDO · K SKIN",
      lives: 3,
      skins: true,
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
