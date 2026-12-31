export type EnginePhase = "ready" | "playing" | "paused" | "over";

export type EngineState = {
  phase: EnginePhase;
  score: number;
  lives: number;
  level: number;
};

export type EngineCallbacks = {
  /** Solo se llama cuando cambia algún campo, nunca por frame. */
  onState: (state: EngineState) => void;
  onGameOver: (finalScore: number) => void;
};

/** Modo de color del canvas. `auto` sigue la preferencia del sistema. */
export type ColorModeSetting = "auto" | "dark" | "light";

export type Appearance = { skinId: string; mode: ColorModeSetting };

/** Skins y modo de color que el Reproductor ofrece en su selector. */
export type AppearanceControl = {
  skins: readonly { id: string; name: string }[];
  /** Devuelve la misma referencia mientras no haya cambios. */
  get(): Appearance;
  /** Avisa de los cambios, también de los hechos con el teclado. */
  subscribe(listener: () => void): () => void;
  setSkin(id: string): void;
  setMode(mode: ColorModeSetting): void;
};

export interface GameEngine {
  /** Solo en los juegos con selector de aspecto (`EngineMeta.skins`). */
  appearance?: AppearanceControl;

  /** Registra los listeners y arranca el rAF. Idempotente. */
  attach(canvas: HTMLCanvasElement): void;
  /** Pausa si está en "playing", cancela el rAF y quita los listeners. Idempotente. */
  detach(): void;
  /** "playing" → "paused" */
  pause(): void;
  /** "paused" → "playing" */
  resume(): void;
  /** Cualquier fase salvo "over" → "over" + onGameOver */
  end(): void;
  /** Reinicia la partida y vuelve a "ready". */
  restart(): void;
  /** Equivale a pulsar la tecla `code`. No hace nada en "over". */
  press(code: string): void;
  /** Equivale a soltarla. Sin pulsación previa no hace nada. */
  release(code: string): void;
}

export type CreateEngine = (callbacks: EngineCallbacks) => GameEngine;

/** Datos del juego que el Reproductor necesita sin cargar el motor. */
export type EngineMeta = {
  /** Línea de controles de la pantalla de inicio. */
  controls: string;
  /** Vidas iniciales. `null` si el juego no tiene vidas: el HUD las oculta. */
  lives: number | null;
  /** El motor expone `appearance`: el Reproductor reserva sitio al selector. */
  skins?: boolean;
};
