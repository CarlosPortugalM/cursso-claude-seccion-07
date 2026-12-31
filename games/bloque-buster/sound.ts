import { SOUND_VOLUME } from "./constants";

const SOUND_URLS = {
  bounce: "/games/bloque-buster/ball-bounce.mp3",
  break: "/games/bloque-buster/break-sound.mp3",
} as const;

type SoundName = keyof typeof SOUND_URLS;

/** Sonido de una partida. Si Web Audio falla, no suena nada y no hay errores. */
export function createSound() {
  let context: AudioContext | null = null;
  // Todo pasa por aquí: silenciar corta también lo que está sonando.
  let master: GainNode | null = null;
  let muted = false;
  const mutedListeners = new Set<() => void>();
  /** Se conservan al cerrar el contexto: sirven para los siguientes. */
  const buffers = new Map<SoundName, AudioBuffer>();

  function volume(): number {
    return muted ? 0 : SOUND_VOLUME;
  }

  /** Crea o reanuda el contexto. Se llama tras una tecla o un clic. */
  function resume(): void {
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = volume();
        master.connect(context.destination);
        void load(context, "bounce");
        void load(context, "break");
      }
      context.resume().catch(() => {});
    } catch {
      context = null;
      master = null;
    }
  }

  async function load(context: AudioContext, name: SoundName): Promise<void> {
    if (buffers.has(name)) return;
    try {
      const response = await fetch(SOUND_URLS[name]);
      if (!response.ok) return;
      const data = await response.arrayBuffer();
      buffers.set(name, await context.decodeAudioData(data));
    } catch {
      // Sin este archivo, el juego sigue en silencio.
    }
  }

  function suspend(): void {
    context?.suspend().catch(() => {});
  }

  /** Libera el contexto. `resume` crea otro si hace falta. */
  function close(): void {
    context?.close().catch(() => {});
    context = null;
    master = null;
  }

  function toggleMuted(): void {
    muted = !muted;
    if (master) master.gain.value = volume();
    mutedListeners.forEach((listener) => listener());
  }

  function onMutedChange(listener: () => void): () => void {
    mutedListeners.add(listener);
    return () => mutedListeners.delete(listener);
  }

  function play(name: SoundName): void {
    const buffer = buffers.get(name);
    if (!context || !master || !buffer) return;
    try {
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(master);
      source.start();
    } catch {
      // Un sonido que no se puede crear no debe parar la partida.
    }
  }

  return {
    resume,
    suspend,
    close,
    toggleMuted,
    onMutedChange,
    isMuted: (): boolean => muted,
    playBounce: (): void => play("bounce"),
    playBreak: (): void => play("break"),
  };
}
