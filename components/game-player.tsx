"use client";

import Link from "next/link";
import { useEffect, useReducer, useState, useRef } from "react";
import type { Game } from "@/lib/games";
import { useUser } from "@/lib/user";
import { useGameEngine, hasEngine } from "@/games/use-game-engine";
import { EnginePhase } from "@/games/types";

type Run = { score: number; lives: number; level: number };

type RunAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_RUN: Run = { score: 0, lives: 3, level: 1 };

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

  // Engine integration for games with a registered motor (e.g., ROCAS)
  const engineRef = useRef<GameEngine | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dprRef = useRef<number>(1);

  // Callbacks del motor - se conectan al engine cuando está listo
  const engineCallbacks = useRef({
    onState: (state: EngineState) => {
      // Actualizar HUD reactivo solo cuando cambian campos relevantes
      if (state.score !== run.score) dispatch({ type: "tick", points: state.score - run.score });
      if (state.lives !== run.lives) dispatch({ type: "reset" }); // re-set para actualizar vidas
      if (state.level !== Number(String(run.level).padStart(2, "0"))) dispatch({ type: "reset" });
    },
    onGameOver: (finalScore: number) => {
      setOver(true);
      // Guardar puntuación final antes de reset
      dispatch({ type: "reset" });
    },
  });

  useEffect(() => {
    if (!hasEngine(game.id)) {
      // Branch de simulación para juegos sin motor (SPEC 01)
      if (over || paused) return;
      const t = setInterval(() => {
        dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) });
      }, 220);
      return () => clearInterval(t);
    }

    // Branch de motor para juegos con engine registrado
    const engine = useGameEngine(game.id, canvasRef, engineCallbacks.current);
    engineRef.current = engine;

    // Limpiar intervalo de simulación cuando hay motor
    return () => {
      engineRef.current = null;
    };
  }, [hasEngine(game.id), over, paused, game.id]);

  const restart = () => {
    dispatch({ type: "reset" });
    setPaused(false);
    setOver(false);
    setSaved(false);
    if (engineRef.current) {
      engineRef.current.restart();
    }
  };

  // Manejo de fase del motor
  const phase = engineRef.current?.phase;
  const engineLives = engineRef.current?.lives ?? run.lives;
  const engineScore = engineRef.current?.score ?? run.score;
  const engineLevel = engineRef.current?.level ?? Number(String(run.level).padStart(2, "0"));

  // HUD - usa estado del engine si está disponible, sino usa simulación
  const displayScore = engineRef.current ? engineScore : run.score;
  const displayLives = engineRef.current ? engineLives : run.lives;
  const displayLevel = engineRef.current ? engineLevel : Number(String(run.level).padStart(2, "0"));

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
          <button type="button" className="btn yellow" onClick={() => engineRef.current ? engineRef.current.pause() : setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={() => engineRef.current ? engineRef.current.end() : setOver(true)}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          {hasEngine(game.id) ? (
            <canvas
              ref={canvasRef}
              className="cnv"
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
        </div>
        <div className="crt-bottom">
          <span className="led">SEÑAL OK</span>
          <span>{game.title} · CRT-83 · 60 HZ</span>
          <span>CARGA · 1MB</span>
        </div>
      </div>

      {over && (
        <div className="modal-bd">
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="game-over-title">
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{run.score.toLocaleString("es-ES")}</div>
            {!saved ? (
              <div className="input-row">
                <input
                  value={name}
                  onChange={(e) => setTypedName(e.target.value.toUpperCase().slice(0, 10))}
                  placeholder="TUS INICIALES"
                  aria-label="Tus iniciales"
                />
                <button type="button" className="btn yellow" onClick={() => setSaved(true)}>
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