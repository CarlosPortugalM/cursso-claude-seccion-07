// Re-export hasEngine from registry so consumers can check if a game has a motor
export { hasEngine } from "./registry";

// Types already exported from ./types can be re-exported here if needed
export type { EnginePhase, EngineState, EngineCallbacks, GameEngine, CreateEngine } from "./types";

// Hook function - exported so consumers can use it
import { useEffect, useRef } from "react";
import { loadEngine } from "./registry";
import type { EngineCallbacks } from "./types";
import { RefObject } from "react";

export function useGameEngine(
  id: string,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  callbacks: EngineCallbacks,
): GameEngine | null {
  const engineRef = useRef<GameEngine | null>(null);
  const cancelled = useRef<boolean>(false);

  useEffect(() => {
    cancelled.current = false;

    let mounted = true;

    if (!hasEngine(id)) {
      if (mounted) callbacks.onState({ phase: "ready", score: 0, lives: 3, level: 1 });
      return;
    }

    loadEngine(id).then((createEngine) => {
      if (cancelled.current || !mounted) return;

      const engine: GameEngine = createEngine(callbacks);

      if (canvasRef.current) {
        engine.attach(canvasRef.current);
      }

      engineRef.current = engine;

      return () => {
        cancelled.current = true;
        if (engine) {
          engine.detach();
        }
        engineRef.current = null;
      };
    });

    return () => {
      cancelled.current = true;
    };
  }, [id, canvasRef, callbacks]);

  return engineRef.current ?? null;
}
