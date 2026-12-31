"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { AppearancePicker } from "@/components/appearance-picker";
import type {
  AppearanceControl,
  GameEngine,
  SoundControl,
} from "@/games/types";

/** Panel de inicio y de pausa: sustituye a los botones de juego en táctil. */
export function TouchPanel({
  phase,
  engine,
  readyOption,
  showCredit,
  exitHref,
  onResume,
  onEnd,
}: {
  phase: "ready" | "paused";
  /** `null` mientras carga, y siempre en los juegos simulados. */
  engine: GameEngine | null;
  readyOption?: string;
  /** La vista estrecha oculta el lateral donde el canvas lo dibuja. */
  showCredit: boolean;
  exitHref: string;
  onResume: () => void;
  onEnd: () => void;
}) {
  const tap = (code: string) => {
    engine?.press(code);
    engine?.release(code);
  };

  return (
    <div className="touch-panel">
      <div className="panel-row">
        {phase === "ready" ? (
          <button
            type="button"
            className="panel-key main"
            disabled={!engine}
            // Con `click`, y no `pointerdown`, el navegador deja iniciar el audio.
            onClick={() => tap("Space")}
          >
            EMPEZAR
          </button>
        ) : (
          <button type="button" className="panel-key main" onClick={onResume}>
            REANUDAR
          </button>
        )}
        {engine?.sound && <SoundKey control={engine.sound} />}
      </div>

      {phase === "ready" && readyOption && (
        <div className="panel-row" role="group" aria-label={readyOption}>
          <button
            type="button"
            className="panel-key arrow left"
            aria-label="Anterior"
            disabled={!engine}
            onClick={() => tap("ArrowLeft")}
          >
            <span />
          </button>
          <span className="panel-option" aria-hidden="true">
            {readyOption}
          </span>
          <button
            type="button"
            className="panel-key arrow right"
            aria-label="Siguiente"
            disabled={!engine}
            onClick={() => tap("ArrowRight")}
          >
            <span />
          </button>
        </div>
      )}

      {engine?.appearance && <AppearancePicker control={engine.appearance} />}

      <div className="panel-row">
        {phase === "paused" && (
          <button type="button" className="panel-key" onClick={onEnd}>
            FIN
          </button>
        )}
        <Link href={exitHref} className="panel-key">
          SALIR
        </Link>
      </div>

      {showCredit && engine?.appearance && (
        <Credit control={engine.appearance} />
      )}
    </div>
  );
}

function SoundKey({ control }: { control: SoundControl }) {
  const muted = useSyncExternalStore(
    control.subscribe,
    control.isMuted,
    control.isMuted,
  );
  return (
    <button type="button" className="panel-key" onClick={control.toggle}>
      SONIDO: {muted ? "NO" : "SÍ"}
    </button>
  );
}

function Credit({ control }: { control: AppearanceControl }) {
  const { skinId } = useSyncExternalStore(
    control.subscribe,
    control.get,
    control.get,
  );
  const credit = control.skins.find((skin) => skin.id === skinId)?.credit;
  return credit ? <p className="panel-credit">{credit}</p> : null;
}
