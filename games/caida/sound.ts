import type { Clear, Power } from "./entities";

type Tone = {
  type: OscillatorType;
  volume: number;
  frequency: number;
  /** Segundos hasta que empieza. */
  delay: number;
  duration: number;
  /** Si existe, la nota se desliza hasta esta frecuencia. */
  endFrequency?: number;
};

const SILENCE = 0.0001;

/** Notas separadas `step` segundos, en semitonos sobre `base`. */
function notes(
  base: number,
  semitones: number[],
  step: number,
  tone: Pick<Tone, "type" | "volume" | "duration">,
  delay = 0,
): Tone[] {
  return semitones.map((semitone, i) => ({
    ...tone,
    frequency: base * 2 ** (semitone / 12),
    delay: delay + i * step,
  }));
}

const FOUR_LINES = notes(523, [0, 4, 7, 12], 0.07, {
  type: "square",
  volume: 0.06,
  duration: 0.22,
});

const CLEAN_BOARD = notes(523, [0, 4, 7, 12, 16, 19, 24], 0.08, {
  type: "triangle",
  volume: 0.08,
  duration: 0.3,
});

const CHAIN: readonly Tone[] = [
  { type: "sine", volume: 0.07, frequency: 1318, delay: 0.25, duration: 0.25 },
  { type: "sine", volume: 0.06, frequency: 1760, delay: 0.32, duration: 0.3 },
];

const POWER_TONES: Readonly<Record<Power, readonly Tone[]>> = {
  bomb: [
    {
      type: "sawtooth",
      volume: 0.09,
      frequency: 160,
      endFrequency: 40,
      delay: 0,
      duration: 0.45,
    },
    {
      type: "square",
      volume: 0.06,
      frequency: 90,
      endFrequency: 30,
      delay: 0.02,
      duration: 0.5,
    },
  ],
  ray: [
    {
      type: "sawtooth",
      volume: 0.05,
      frequency: 2000,
      endFrequency: 300,
      delay: 0,
      duration: 0.25,
    },
  ],
  tint: notes(587, [0, 3, 7, 10, 14], 0.04, {
    type: "sine",
    volume: 0.07,
    duration: 0.15,
  }),
  gravity: [
    {
      type: "triangle",
      volume: 0.08,
      frequency: 600,
      endFrequency: 120,
      delay: 0,
      duration: 0.4,
    },
  ],
  freeze: notes(523, [24, 19, 12], 0.09, {
    type: "sine",
    volume: 0.06,
    duration: 0.35,
  }),
};

function lineTones(lines: number): Tone[] {
  return notes(392, [0, 4, 8].slice(0, lines), 0.05, {
    type: "square",
    volume: 0.06,
    duration: 0.15,
  });
}

function tSpinTones(lines: number): Tone[] {
  const sweep: Tone = {
    type: "sawtooth",
    volume: 0.05,
    frequency: 300,
    endFrequency: 900,
    delay: 0,
    duration: 0.25,
  };
  const lineNotes = notes(
    660,
    [0, 5, 10].slice(0, lines),
    0.07,
    { type: "triangle", volume: 0.08, duration: 0.18 },
    0.15,
  );
  return [sweep, ...lineNotes];
}

function comboTones(combo: number): Tone[] {
  const semitone = Math.min(combo - 1, 12) * 2;
  return notes(
    440,
    [semitone],
    0,
    { type: "triangle", volume: 0.08, duration: 0.12 },
    0.12,
  );
}

/** De los sonidos de la limpieza suena uno solo, por prioridad. */
function clearTones(clear: Clear): readonly Tone[] {
  if (clear.clean) return CLEAN_BOARD;
  if (clear.tSpin) return tSpinTones(clear.lines);
  if (clear.lines >= 4) return FOUR_LINES;
  return lineTones(clear.lines);
}

/** Sonido de una partida. Si Web Audio falla, no suena nada y no hay errores. */
export function createSound() {
  let context: AudioContext | null = null;
  // Todas las notas pasan por aquí: silenciar corta también las que suenan.
  let master: GainNode | null = null;
  let muted = false;
  const mutedListeners = new Set<() => void>();

  /** Crea o reanuda el contexto. Se llama tras una tecla o un clic. */
  function resume(): void {
    try {
      if (!context) {
        context = new AudioContext();
        master = context.createGain();
        master.gain.value = muted ? 0 : 1;
        master.connect(context.destination);
      }
      context.resume().catch(() => {});
    } catch {
      context = null;
      master = null;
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
    if (master) master.gain.value = muted ? 0 : 1;
    mutedListeners.forEach((listener) => listener());
  }

  function onMutedChange(listener: () => void): () => void {
    mutedListeners.add(listener);
    return () => mutedListeners.delete(listener);
  }

  function play(tones: readonly Tone[]): void {
    if (!context || !master) return;
    try {
      for (const tone of tones) playTone(context, master, tone);
    } catch {
      // Una nota que no se puede crear no debe parar la partida.
    }
  }

  function playTone(
    context: AudioContext,
    output: AudioNode,
    tone: Tone,
  ): void {
    const start = context.currentTime + tone.delay;
    const end = start + tone.duration;

    const oscillator = context.createOscillator();
    oscillator.type = tone.type;
    oscillator.frequency.setValueAtTime(tone.frequency, start);
    if (tone.endFrequency) {
      oscillator.frequency.exponentialRampToValueAtTime(tone.endFrequency, end);
    }

    const gain = context.createGain();
    gain.gain.setValueAtTime(tone.volume, start);
    gain.gain.exponentialRampToValueAtTime(SILENCE, end);

    oscillator.connect(gain).connect(output);
    oscillator.start(start);
    oscillator.stop(end);
  }

  return {
    resume,
    suspend,
    close,
    toggleMuted,
    onMutedChange,
    isMuted: (): boolean => muted,
    playClear(clear: Clear): void {
      play(clearTones(clear));
      if (clear.combo >= 2) play(comboTones(clear.combo));
      if (clear.chained) play(CHAIN);
    },
    /** Giro en T que no completa ninguna línea. */
    playTSpin: (): void => play(tSpinTones(0)),
    playPower: (power: Power): void => play(POWER_TONES[power]),
  };
}
