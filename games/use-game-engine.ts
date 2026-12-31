"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { loadEngine } from "./registry";
import type { Display, EngineCallbacks, GameEngine } from "./types";

/**
 * Carga el motor del juego (si lo tiene) y lo conecta al canvas.
 *
 * El motor se crea una sola vez por montaje y vive en un `ref`, de modo que
 * `<Activity>` pueda ocultar y volver a mostrar la ruta sin perder la partida:
 * el efecto solo vuelve a llamar a `attach()` y el cleanup llama a `detach()`.
 */
export function useGameEngine(
  id: string,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  callbacks: EngineCallbacks,
  { touch, narrow }: Display,
): GameEngine | null {
  // Los callbacks se leen desde un ref para no recrear el motor en cada render.
  const callbacksRef = useRef(callbacks);
  // Igual con la vista: el motor la recibe antes de dibujar su primer frame.
  const displayRef = useRef<Display>({ touch, narrow });
  const engineRef = useRef<GameEngine | null>(null);
  const engineIdRef = useRef<string | null>(null);
  // Espejo del ref para que el consumidor reciba un re-render cuando el motor
  // termina de cargar.
  const [engine, setEngine] = useState<GameEngine | null>(null);

  useEffect(() => {
    callbacksRef.current = callbacks;
    displayRef.current = { touch, narrow };
  });

  useEffect(() => {
    // Si cambia el id, el motor anterior ya no sirve.
    if (engineIdRef.current !== id) {
      engineRef.current?.detach();
      engineRef.current = null;
      engineIdRef.current = id;
      setEngine(null);
    }

    let cancelled = false;

    const connect = (target: GameEngine) => {
      const canvas = canvasRef.current;
      if (!cancelled && canvas) target.attach(canvas);
    };

    const current = engineRef.current;
    if (current) {
      // Vuelta desde <Activity>: se conserva el motor y solo se reconecta.
      connect(current);
    } else {
      const loading = loadEngine(id);
      if (loading) {
        loading
          .then((createEngine) => {
            // El cleanup pudo ejecutarse antes de que terminara el import().
            if (cancelled || engineRef.current) return;
            const created = createEngine({
              onState: (state) => callbacksRef.current.onState(state),
              onGameOver: (score) => callbacksRef.current.onGameOver(score),
            });
            engineRef.current = created;
            created.setDisplay(displayRef.current);
            setEngine(created);
            connect(created);
          })
          .catch((error: unknown) => {
            console.error(
              `No se pudo cargar el motor del juego "${id}".`,
              error,
            );
          });
      }
    }

    return () => {
      cancelled = true;
      engineRef.current?.detach();
    };
  }, [id, canvasRef]);

  useEffect(() => {
    engine?.setDisplay({ touch, narrow });
  }, [engine, touch, narrow]);

  return engine;
}
