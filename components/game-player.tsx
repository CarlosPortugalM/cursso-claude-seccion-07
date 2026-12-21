"use client";

import Link from "next/link";
import { useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { Game } from "@/lib/games";
import { useUser } from "@/lib/user";
import { hasEngine } from "@/games/registry";
import { useGameEngine } from "@/games/use-game-engine";
import type { EngineCallbacks, EngineState } from "@/games/types";

type Run = { score: number; lives: number; level: number };

type RunAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_RUN: Run = { score: 0, lives: 3, level: 1 };

const INITIAL_ENGINE_STATE: EngineState = {
  phase: "ready",
  score: 0,
  lives: 3,
  level: 1,
};

function runReducer(run: Run, action: RunAction): Run {
  switch (action.type) {
    case "tick": {
      const score = run.score + action.points;
      const levelUp = score > 0 && score % 2500 < 100;
      return { ...run, score, level: levelUp ? run.level + 1 : run.level };
    }
    case "reset":
      return INITIAL_RUN;
  }
}

export function GamePlayer({ game }: { game: Game }) {
  const user = useUser();
  const [run, dispatch] = useReducer(runReducer, INITIAL_RUN);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [saved, setSaved] = useState(false);
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? user?.name ?? "INVITADO";

  const hasRealEngine = hasEngine(game.id);
  const [engineState, setEngineState] =
    useState<EngineState>(INITIAL_ENGINE_STATE);
  const [finalScore, setFinalScore] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const engineCallbacks = useMemo<EngineCallbacks>(
    () => ({
      onState: (state) => setEngineState(state),
      onGameOver: (score) => {
        setFinalScore(score);
        setOver(true);
      },
    }),
    [],
  );

  const engine = useGameEngine(game.id, canvasRef, engineCallbacks);

  // Simulación de SPEC 01 para los juegos sin motor registrado.
  useEffect(() => {
    if (hasRealEngine || over || paused) return;
    const t = setInterval(() => {
      dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) });
    }, 220);
    return () => clearInterval(t);
  }, [hasRealEngine, over, paused]);

  const restart = () => {
    dispatch({ type: "reset" });
    setPaused(false);
    setOver(false);
    setSaved(false);
    setFinalScore(0);
    setEngineState(INITIAL_ENGINE_STATE);
    engine?.restart();
  };

  const togglePause = () => {
    if (hasRealEngine) {
      // La pausa de los juegos con motor vive en el propio motor.
      if (!engine) return;
      if (engineState.phase === "paused") engine.resume();
      else engine.pause();
    } else {
      setPaused((p) => !p);
    }
  };

  const finish = () => {
    if (hasRealEngine) {
      // Si el motor aún está cargando, ignorar FIN (evita abrir el modal con
      // el motor todavía en "ready" y que Espacio inicie la partida detrás).
      engine?.end();
    } else {
      setOver(true);
    }
  };

  // HUD: estado del motor si lo hay, simulación si no.
  const displayScore = hasRealEngine ? engineState.score : run.score;
  const displayLives = hasRealEngine ? engineState.lives : run.lives;
  const displayLevel = hasRealEngine ? engineState.level : run.level;
  const isPaused = hasRealEngine ? engineState.phase === "paused" : paused;
  const modalScore = hasRealEngine ? finalScore : run.score;

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{displayScore.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(displayLives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(displayLevel).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button
            type="button"
            className="btn yellow"
            onClick={(event) => {
              event.currentTarget.blur();
              togglePause();
            }}
          >
            {isPaused ? "REANUDAR" : "PAUSA"}
          </button>
          <button
            type="button"
            className="btn magenta"
            onClick={(event) => {
              event.currentTarget.blur();
              finish();
            }}
          >
            FIN
          </button>
          <Link href={`/games/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {hasRealEngine ? (
            <canvas
              ref={canvasRef}
              className="absolute inset-0 block h-full w-full"
              aria-hidden="true"
            />
          ) : (
            <div className="game-arena" aria-hidden="true">
              <div className="grid-floor" />
              <div className="enemy e1" />
              <div className="enemy e2" />
              <div className="enemy e3" />
              <div className="player-ship" />
            </div>
          )}
          {hasRealEngine && engineState.phase === "ready" && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-cyan text-[26px]">ROCAS</div>
                <div className="mono mt-3 text-[11px] tracking-[0.16em] text-ink-dim">
                  ← → ROTAR · ↑ PROPULSAR · ESPACIO DISPARAR
                </div>
                <div className="pixel neon-yellow mt-4 text-[12px]">
                  PULSA ESPACIO PARA EMPEZAR
                </div>
              </div>
            </div>
          )}
          {hasRealEngine && engineState.phase === "paused" && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR O P PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
          {!hasRealEngine && paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>
            {game.title} · CRT-83 · 60 HZ
          </span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{modalScore.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) =>
                    setTypedName(e.target.value.toUpperCase().slice(0, 10))
                  }
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                <button
                  type="button"
                  className="btn yellow"
                  onClick={() => setSaved(true)}
                >
                  GUARDAR PUNTUACIÓN
                </button>
              </div>
            ) : (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            )}
            <div className="actions">
              <button type="button" className="btn" onClick={restart}>
                JUGAR DE NUEVO
              </button>
              <Link href="/games" className="btn magenta">
                VOLVER AL VAULT
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
