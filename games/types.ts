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

export interface GameEngine {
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
}

export type CreateEngine = (callbacks: EngineCallbacks) => GameEngine;

/** Datos del juego que el Reproductor necesita sin cargar el motor. */
export type EngineMeta = {
  /** Línea de controles de la pantalla de inicio. */
  controls: string;
  /** Vidas iniciales. `null` si el juego no tiene vidas: el HUD las oculta. */
  lives: number | null;
};
