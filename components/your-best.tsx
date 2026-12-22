"use client";

import { useEffect, useState } from "react";
import type { BestResponse, LeaderboardRow } from "@/lib/scores";
import { useUser } from "@/lib/user";

const fmt = (n: number) => n.toLocaleString("es-ES");

/**
 * Fila "TU MEJOR MARCA" del Salón.
 *
 * El nombre vive en `localStorage` (`av_user`), así que se consulta a
 * `/api/best` tras hidratar. Sin sesión, sin marca o si la petición falla, no
 * pinta nada.
 */
export function YourBest({
  gameId,
  gameTitle,
  delayMs = 0,
}: {
  gameId: string;
  gameTitle: string;
  delayMs?: number;
}) {
  const user = useUser();
  const [entry, setEntry] = useState<{
    player: string;
    gameId: string;
    best: LeaderboardRow | null;
  } | null>(null);

  useEffect(() => {
    if (!user) return;

    const player = user.name;
    const controller = new AbortController();

    const load = async () => {
      try {
        const response = await fetch(
          `/api/best?game=${encodeURIComponent(gameId)}&player=${encodeURIComponent(player)}`,
          { cache: "no-store", signal: controller.signal },
        );

        if (!response.ok) {
          setEntry(null);
          return;
        }

        const data = (await response.json()) as BestResponse;
        setEntry({ player, gameId, best: data.ok ? data.best : null });
      } catch {
        if (!controller.signal.aborted) setEntry(null);
      }
    };

    void load();

    return () => controller.abort();
  }, [gameId, user]);

  // Solo vale la respuesta pedida para el usuario y el juego actuales: al
  // cambiar de sesión o de pestaña no se enseña una marca vieja.
  const best =
    user && entry && entry.player === user.name && entry.gameId === gameId
      ? entry.best
      : null;

  if (!user || !best) return null;

  return (
    <>
      <div className="tr you-label">▸ TU MEJOR MARCA EN {gameTitle}</div>
      <div className="tr you" style={{ animationDelay: `${delayMs}ms` }}>
        {/* Inline: `.hall-table .tr .rk/.pl/.sc` fijan el color fuera de las capas de Tailwind. */}
        <div className="rk" style={{ color: "var(--yellow)" }}>
          #{String(best.rank).padStart(2, "0")}
        </div>
        <div className="pl" style={{ color: "var(--yellow)" }}>
          {best.name}
        </div>
        <div
          className="sc"
          style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}
        >
          {fmt(best.score)}
        </div>
        <div className="dt">{best.date}</div>
      </div>
    </>
  );
}
