"use client";

import Link from "next/link";
import { useEffect, useReducer, useState } from "react";
import type { Game } from "@/lib/games";
import { useUser } from "@/lib/user";

type Run = { score: number; lives: number; level: number };

type RunAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_RUN: Run = { score: 0, lives: 3, level: 1 };

// Puntuación y nivel en un mismo reducer: la subida de nivel se calcula con la
// puntuación nueva, como el efecto `[score]` de la plantilla, sin un setState en efecto.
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
  // null = el jugador no ha editado sus iniciales: se usa el nombre de la sesión.
  const [typedName, setTypedName] = useState<string | null>(null);
  const name = typedName ?? user?.name ?? "INVITADO";

  useEffect(() => {
    if (over || paused) return;
    const t = setInterval(() => {
      dispatch({ type: "tick", points: Math.floor(10 + Math.random() * 90) });
    }, 220);
    // También se ejecuta cuando <Activity> oculta la ruta al navegar fuera.
    return () => clearInterval(t);
  }, [over, paused]);

  const restart = () => {
    dispatch({ type: "reset" });
    setPaused(false);
    setOver(false);
    setSaved(false);
  };

  return (
    <div className="av-player fade-in">
      <div className="player-hud">
        <div className="flex flex-wrap gap-6">
          <div className="hud-stat">
            <div className="l">Jugador</div>
            {/* Inline: `.hud-stat .v` fija el color fuera de las capas de Tailwind. */}
            <div className="v" style={{ color: "var(--ink)" }}>
              {name}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{run.score.toLocaleString("es-ES")}</div>
          </div>
          <div className="hud-stat lives">
            <div className="l">Vidas</div>
            <div className="v">{"♥ ".repeat(run.lives).trim() || "—"}</div>
          </div>
          <div className="hud-stat level">
            <div className="l">Nivel</div>
            <div className="v">{String(run.level).padStart(2, "0")}</div>
          </div>
        </div>
        <div className="hud-actions">
          <button type="button" className="btn yellow" onClick={() => setPaused((p) => !p)}>
            {paused ? "REANUDAR" : "PAUSA"}
          </button>
          <button type="button" className="btn magenta" onClick={() => setOver(true)}>
            FIN
          </button>
          <Link href={`/juegos/${game.id}`} className="btn ghost">
            SALIR
          </Link>
        </div>
      </div>

      <div className="crt">
        <div className="crt-screen">
          <div className="game-arena" aria-hidden="true">
            <div className="grid-floor" />
            <div className="enemy e1" />
            <div className="enemy e2" />
            <div className="enemy e3" />
            <div className="player-ship" />
          </div>
          {paused && (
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
                {/* MVP: no persiste la puntuación; solo cambia el estado visual. */}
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
