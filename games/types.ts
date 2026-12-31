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
  /** `credit`: autoría de los gráficos de esa skin, si hay que mostrarla. */
  skins: readonly { id: string; name: string; credit?: string }[];
  /** Devuelve la misma referencia mientras no haya cambios. */
  get(): Appearance;
  /** Avisa de los cambios, también de los hechos con el teclado. */
  subscribe(listener: () => void): () => void;
  setSkin(id: string): void;
  setMode(mode: ColorModeSetting): void;
};

export type SoundControl = {
  isMuted(): boolean;
  /** Avisa también de los cambios hechos con el teclado. */
  subscribe(listener: () => void): () => void;
  toggle(): void;
};

export interface GameEngine {
  /** Solo en los juegos con selector de aspecto (`EngineMeta.skins`). */
  appearance?: AppearanceControl;
  /** Solo en los juegos con sonido. */
  sound?: SoundControl;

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
  /** Cambia textos y vista, y fuerza un dibujo. Se puede llamar antes de `attach`. */
  setDisplay?(display: Display): void;
}

export type CreateEngine = (callbacks: EngineCallbacks) => GameEngine;

export type TouchButton = {
  /** Código de tecla equivalente: "ArrowLeft", "Space"… */
  code: string;
  /** Flecha del brazo de la cruceta, o acción escrita bajo el botón redondo. */
  text: string;
  /** Acción, para `aria-label`. */
  label: string;
  /** `left`: cruceta de 3×3. `right`: botones redondos, en rejilla de 2×2. */
  zone: "left" | "right";
  /** Celda dentro de la rejilla de su zona, desde 1. */
  col: number;
  row: number;
};

export type TouchMeta = {
  buttons: readonly TouchButton[];
  /** Fila `◀ texto ▶` del panel de inicio. Envía ArrowLeft y ArrowRight. */
  readyOption?: string;
  /** Tamaño de la zona visible en vertical, si el motor sabe recortarla. */
  narrow?: { w: number; h: number };
};

/** Cómo se muestra el juego: textos sin teclas y zona visible recortada. */
export type Display = { touch: boolean; narrow: boolean };

/** Datos del juego que el Reproductor necesita sin cargar el motor. */
export type EngineMeta = {
  /** Línea de controles de la pantalla de inicio. */
  controls: string;
  /** Vidas iniciales. `null` si el juego no tiene vidas: el HUD las oculta. */
  lives: number | null;
  /** El motor expone `appearance`: el Reproductor reserva sitio al selector. */
  skins?: boolean;
  /** Controles táctiles. Obligatorio: todo juego debe poder jugarse en móvil. */
  touch: TouchMeta;
};
