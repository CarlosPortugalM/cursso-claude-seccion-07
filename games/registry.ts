import type { CreateEngine } from "./types";

// Cada motor se carga con `import()` dinámico: los juegos sin motor no descargan
// su chunk y el servidor nunca evalúa código de canvas.
const ENGINES: Readonly<Record<string, () => Promise<CreateEngine>>> = {
  rocas: () => import("./rocas/engine").then((m) => m.createRocasEngine),
};

export function hasEngine(id: string): boolean {
  return Object.hasOwn(ENGINES, id);
}

/** `null` si el juego no tiene motor registrado. */
export function loadEngine(id: string): Promise<CreateEngine> | null {
  return hasEngine(id) ? ENGINES[id]() : null;
}
