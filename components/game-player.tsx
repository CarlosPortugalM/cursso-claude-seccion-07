"use client";

import Link from "next/link";
import {
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
} from "react";
import { saveScore } from "@/app/games/actions";
import type { Game } from "@/lib/games";
import {
  createRunId,
  isValidPlayerName,
  normalizePlayerName,
} from "@/lib/scores";
import { useMediaQuery } from "@/lib/use-media-query";
import { useUser } from "@/lib/user";
import { getEngineMeta } from "@/games/registry";
import { AppearancePicker } from "@/components/appearance-picker";
import { TouchControls } from "@/components/touch-controls";
import { TouchPanel } from "@/components/touch-panel";
import { useGameEngine } from "@/games/use-game-engine";
import type { EngineCallbacks, EngineState } from "@/games/types";

type Run = { score: number; lives: number; level: number };

type RunAction = { type: "tick"; points: number } | { type: "reset" };

const INITIAL_RUN: Run = { score: 0, lives: 3, level: 1 };

function initialEngineState(lives: number): EngineState {
  return { phase: "ready", score: 0, lives, level: 1 };
}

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

/**
 * El teclado del móvil tapa la página sin cambiar su alto. Ajusta el fondo del
 * modal a lo que queda visible, para que el campo del nombre no quede debajo.
 */
function fitToVisibleArea(backdrop: HTMLDivElement): (() => void) | void {
  const visible = window.visualViewport;
  if (!visible || !window.matchMedia("(pointer: coarse)").matches) return;
  const fit = () => {
    backdrop.style.top = `${visible.offsetTop}px`;
    backdrop.style.height = `${visible.height}px`;
    const field = document.activeElement;
    if (field instanceof HTMLInputElement && backdrop.contains(field)) {
      field.scrollIntoView({ block: "nearest" });
    }
  };
  fit();
  visible.addEventListener("resize", fit);
  visible.addEventListener("scroll", fit);
  return () => {
    visible.removeEventListener("resize", fit);
    visible.removeEventListener("scroll", fit);
  };
}

export function GamePlayer({ game }: { game: Game }) {
  const user = useUser();
  const [run, dispatch] = useReducer(runReducer, INITIAL_RUN);
  const [paused, setPaused] = useState(false);
  const [over, setOver] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<
    "idle" | "saving" | "saved" | "failed"
  >("idle");

  // El HUD no sigue lo que se escribe en el modal: muestra la sesión o INVITADO.
  const hudName = user?.name ?? "INVITADO";
  const accountName = user ? normalizePlayerName(user.name) : "";
  const defaultName = isValidPlayerName(accountName) ? accountName : "";
  const nameValue = nameDraft ?? defaultName;

  const engineMeta = getEngineMeta(game.id);
  const hasRealEngine = engineMeta !== null;
  // Los juegos simulados siempre muestran vidas; los que tienen motor lo deciden.
  const showLives = !engineMeta || engineMeta.lives !== null;
  const initialLives = engineMeta?.lives ?? 0;
  const [engineState, setEngineState] = useState<EngineState>(() =>
    initialEngineState(initialLives),
  );
  const [finalScore, setFinalScore] = useState(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const engineCallbacks = useMemo<EngineCallbacks>(
    () => ({
      onState: (state) => setEngineState(state),
      onGameOver: (score) => {
        setFinalScore(score);
        setRunId(createRunId());
        setOver(true);
      },
    }),
    [],
  );

  const touch = useMediaQuery("(pointer: coarse)");
  const portrait = useMediaQuery("(orientation: portrait)");
  const narrowView = engineMeta?.touch.narrow;
  const narrow = touch && portrait && narrowView !== undefined;

  const engine = useGameEngine(game.id, canvasRef, engineCallbacks, {
    touch,
    narrow,
  });

  // Para el fondo animado de la web mientras se ve el Reproductor (SPEC 12).
  // Al salir, `<Activity>` no desmonta la ruta, pero sí limpia este efecto.
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute("data-player-open", "");
    return () => root.removeAttribute("data-player-open");
  }, []);

  // Al girar el dispositivo, los botones cambian de sitio: se pausa para que el
  // jugador recoloque los dedos. Fuera de la partida, `pause()` no hace nada.
  useEffect(() => {
    if (!touch) return;
    const orientation = window.matchMedia("(orientation: portrait)");
    const onTurn = () => {
      if (hasRealEngine) engine?.pause();
      else setPaused(true);
    };
    orientation.addEventListener("change", onTurn);
    return () => orientation.removeEventListener("change", onTurn);
  }, [touch, engine, hasRealEngine]);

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
    setRunId(null);
    setNameDraft(null);
    setNameError(null);
    setSaveStatus("idle");
    setFinalScore(0);
    setEngineState(initialEngineState(initialLives));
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
  const simulatedPhase = over ? "over" : paused ? "paused" : "playing";
  const phase = hasRealEngine ? engineState.phase : simulatedPhase;
  const modalScore = hasRealEngine ? finalScore : run.score;

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (saveStatus === "saving" || saveStatus === "saved") return;

    const normalized = normalizePlayerName(nameValue);

    if (!isValidPlayerName(normalized)) {
      setNameError(
        normalized === "INVITADO"
          ? "ELIGE UN NOMBRE PROPIO"
          : "USA DE 3 A 10 CARACTERES: A-Z, 0-9 Y _",
      );
      return;
    }

    setNameError(null);

    // Sin runId no hay partida terminada que guardar; el formulario solo se
    // muestra tras `onGameOver`, que es quien lo genera.
    if (!runId) return;

    setSaveStatus("saving");

    try {
      const result = await saveScore({
        runId,
        gameId: game.id,
        name: normalized,
        score: modalScore,
      });

      if (result.status === "saved") {
        setSaveStatus("saved");
      } else if (result.status === "invalid" && result.field === "name") {
        setSaveStatus("idle");
        setNameError(
          normalized === "INVITADO"
            ? "ELIGE UN NOMBRE PROPIO"
            : "USA DE 3 A 10 CARACTERES: A-Z, 0-9 Y _",
        );
      } else {
        setSaveStatus("failed");
      }
    } catch {
      setSaveStatus("failed");
    }
  };

  return (
    <div
      className="av-player fade-in"
      data-phase={phase}
      style={
        // La usa el CSS del modo táctil en vertical, ya antes de hidratar.
        narrowView &&
        ({
          "--narrow-ratio": `${narrowView.w} / ${narrowView.h}`,
        } as CSSProperties)
      }
    >
      <div className="player-hud">
        <div className="hud-stats">
          <div className="hud-stat hud-name">
            <div className="l">Jugador</div>
            <div className="v" style={{ color: "var(--ink)" }}>
              {hudName}
            </div>
          </div>
          <div className="hud-stat">
            <div className="l">Puntuación</div>
            <div className="v">{displayScore.toLocaleString("es-ES")}</div>
          </div>
          {showLives && (
            <div className="hud-stat lives">
              <div className="l">Vidas</div>
              <div className="v">{"♥ ".repeat(displayLives).trim() || "—"}</div>
            </div>
          )}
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

      {engineMeta?.skins && (
        <div className="player-look">
          {engine?.appearance && (
            <AppearancePicker control={engine.appearance} />
          )}
        </div>
      )}

      <div className="crt">
        <div className="handheld-label" aria-hidden="true">
          <span>{game.title}</span>
        </div>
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
          {engineMeta && engineState.phase === "ready" && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-cyan text-[26px]">{game.title}</div>
                <div className="key-hint mono mt-3 text-[11px] tracking-[0.16em] text-ink-dim">
                  {engineMeta.controls}
                </div>
                <div className="key-hint pixel neon-yellow mt-4 text-[12px]">
                  PULSA ESPACIO PARA EMPEZAR
                </div>
              </div>
            </div>
          )}
          {hasRealEngine && engineState.phase === "paused" && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="key-hint mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
                  PULSA REANUDAR O P PARA CONTINUAR
                </div>
              </div>
            </div>
          )}
          {!hasRealEngine && paused && (
            <div className="crt-content z-5 bg-black/60">
              <div>
                <div className="pixel neon-yellow text-[22px]">EN PAUSA</div>
                <div className="key-hint mono mt-2.5 text-[11px] tracking-[0.16em] text-ink-dim">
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

      {/* Solo se ven en modo táctil: ver "consola portátil" en globals.css. */}
      <div className="handheld-brand" aria-hidden="true">
        ARCADE VAULT
      </div>
      <div className="touch-zone">
        {phase === "ready" || phase === "paused" ? (
          <TouchPanel
            phase={phase}
            engine={engine}
            readyOption={engineMeta?.touch.readyOption}
            showCredit={narrow}
            exitHref={`/games/${game.id}`}
            onResume={togglePause}
            onEnd={finish}
          />
        ) : (
          engineMeta && (
            <TouchControls buttons={engineMeta.touch.buttons} engine={engine} />
          )
        )}
      </div>

      {over && (
        <div className="modal-bd" ref={fitToVisibleArea}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="game-over-title"
          >
            <h2 id="game-over-title">FIN DEL JUEGO</h2>
            <div className="final-label">PUNTUACIÓN FINAL</div>
            <div className="final">{modalScore.toLocaleString("es-ES")}</div>
            {!hasRealEngine ? (
              <p className="pixel mt-5 text-[10px] leading-relaxed tracking-[0.14em] text-ink-dim">
                ESTE JUEGO AÚN NO GUARDA PUNTUACIONES
              </p>
            ) : modalScore < 1 ? (
              <p className="pixel mt-5 text-[10px] leading-relaxed tracking-[0.14em] text-ink-dim">
                CONSIGUE AL MENOS 1 PUNTO PARA GUARDAR
              </p>
            ) : saveStatus === "saved" ? (
              <div className="toast-saved">▸ PUNTUACIÓN GUARDADA_</div>
            ) : (
              <form onSubmit={handleSave} noValidate>
                <div className="input-row">
                  <input
                    value={nameValue}
                    onChange={(e) => {
                      setNameDraft(e.target.value.toUpperCase().slice(0, 10));
                      if (nameError) setNameError(null);
                    }}
                    placeholder="TUS INICIALES"
                    aria-label="Tu nombre para el ranking"
                    aria-invalid={nameError ? true : undefined}
                    autoComplete="off"
                    spellCheck={false}
                  />
                  <button
                    type="submit"
                    className="btn yellow disabled:opacity-60"
                    disabled={saveStatus === "saving"}
                  >
                    {saveStatus === "saving"
                      ? "GUARDANDO…"
                      : "GUARDAR PUNTUACIÓN"}
                  </button>
                </div>
                {nameError && (
                  <div className="field-error text-left" role="alert">
                    {nameError}
                  </div>
                )}
                {saveStatus === "failed" && (
                  <div className="field-error" role="alert">
                    NO SE PUDO GUARDAR. INTÉNTALO DE NUEVO.
                  </div>
                )}
              </form>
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
