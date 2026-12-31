"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { GameEngine, TouchButton } from "@/games/types";

type Keys = Pick<GameEngine, "press" | "release">;

const ARMS = [
  { side: "up", col: 2, row: 1 },
  { side: "left", col: 1, row: 2 },
  { side: "right", col: 3, row: 2 },
  { side: "down", col: 2, row: 3 },
] as const;

/** Cruceta y botones redondos del modo táctil. Solo el CSS decide si se ven. */
export function TouchControls({
  buttons,
  engine,
}: {
  buttons: readonly TouchButton[];
  /** `null` mientras carga: los botones se ven, pero no hacen nada. */
  engine: Keys | null;
}) {
  return (
    <>
      <div className="dpad">
        <span className="dpad-hub" aria-hidden="true" />
        {ARMS.map(({ side, col, row }) => {
          const button = buttons.find(
            (b) => b.zone === "left" && b.col === col && b.row === row,
          );
          const className = `dpad-arm ${side}`;
          // Los brazos sin uso completan la cruz, sin flecha ni respuesta.
          return button ? (
            <TouchKey
              key={side}
              button={button}
              engine={engine}
              className={className}
            />
          ) : (
            <span key={side} className={className} aria-hidden="true" />
          );
        })}
      </div>
      <div className="rounds">
        {buttons
          .filter((button) => button.zone === "right")
          .map((button) => (
            <TouchKey
              key={button.code}
              button={button}
              engine={engine}
              className={`round c${button.col} r${button.row}`}
            />
          ))}
      </div>
    </>
  );
}

/** Mantener el botón equivale a mantener su tecla. */
function TouchKey({
  button,
  engine,
  className,
}: {
  button: TouchButton;
  engine: Keys | null;
  className: string;
}) {
  const { code, text, label } = button;
  // El dedo que lo pulsa: los demás se ignoran hasta que se levante.
  const pointer = useRef<number | null>(null);
  const [pressed, setPressed] = useState(false);

  // Si el botón desaparece pulsado, no llega ningún evento que lo suelte.
  useEffect(
    () => () => {
      if (pointer.current === null) return;
      pointer.current = null;
      setPressed(false);
      engine?.release(code);
    },
    [engine, code],
  );

  const down = (event: PointerEvent<HTMLButtonElement>) => {
    if (!engine || pointer.current !== null || event.button !== 0) return;
    pointer.current = event.pointerId;
    // Con la captura, levantar el dedo fuera del botón también lo suelta.
    event.currentTarget.setPointerCapture(event.pointerId);
    setPressed(true);
    // Safari no tiene la API, aunque los tipos la den por hecha.
    navigator.vibrate?.(10);
    engine.press(code);
  };

  const up = (event: PointerEvent<HTMLButtonElement>) => {
    if (pointer.current !== event.pointerId) return;
    pointer.current = null;
    setPressed(false);
    engine?.release(code);
  };

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      data-pressed={pressed || undefined}
      onPointerDown={down}
      onPointerUp={up}
      onPointerCancel={up}
      onLostPointerCapture={up}
      onContextMenu={(event) => event.preventDefault()}
    >
      <span>{text}</span>
    </button>
  );
}
