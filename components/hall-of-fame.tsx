"use client";

import Link from "next/link";
import { seededScores, type Game } from "@/lib/games";
import { useUser } from "@/lib/user";

const TOP_CLASS = [" top1", " top2", " top3"];

const fmt = (n: number) => n.toLocaleString("es-ES");

/** Pestañas por juego. Sin `activeId` (fallback de carga) ninguna queda marcada. */
export function HallTabs({ games, activeId }: { games: Game[]; activeId?: string }) {
  return (
    <div className="hall-tabs">
      {games.map((g) => (
        <Link
          key={g.id}
          href={`/salon?juego=${g.id}`}
          scroll={false}
          className={"chip" + (activeId === g.id ? " active" : "")}
          aria-current={activeId === g.id ? "page" : undefined}
        >
          {g.title}
        </Link>
      ))}
    </div>
  );
}

export function HallOfFame({ game, games }: { game: Game; games: Game[] }) {
  const user = useUser();
  const rows = seededScores(game.id.length * 23 + 7, 12);
  const youRank = 8 + (game.id.length % 4);
  const youScore = rows[5].score - 2400;

  return (
    <>
      <HallTabs games={games} activeId={game.id} />

      <div className="podium">
        <div className="podium-slot silver">
          <div className="rank-num">02</div>
          <div className="name">{rows[1].name}</div>
          <div className="score">{fmt(rows[1].score)}</div>
          <div className="date">{rows[1].date}</div>
        </div>
        <div className="podium-slot gold">
          <div className="pixel text-[9px] tracking-[0.18em]! text-gold">CAMPEÓN</div>
          {/* Inline: `.podium-slot .rank-num/.score` fijan el tamaño fuera de las capas de Tailwind. */}
          <div className="rank-num" style={{ fontSize: 36, marginTop: 4 }}>
            01
          </div>
          <div className="name">{rows[0].name}</div>
          <div className="score" style={{ fontSize: 20 }}>
            {fmt(rows[0].score)}
          </div>
          <div className="date">{rows[0].date}</div>
        </div>
        <div className="podium-slot bronze">
          <div className="rank-num">03</div>
          <div className="name">{rows[2].name}</div>
          <div className="score">{fmt(rows[2].score)}</div>
          <div className="date">{rows[2].date}</div>
        </div>
      </div>

      <div className="hall-table">
        <div className="th">
          <div>RANGO</div>
          <div>JUGADOR</div>
          <div>PUNTUACIÓN</div>
          <div>FECHA</div>
        </div>
        {rows.map((r, i) => (
          <div
            key={r.name + i}
            className={"tr" + (TOP_CLASS[i] ?? "")}
            style={{ animationDelay: `${i * 50}ms` }}
          >
            <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
            <div className="pl">{r.name}</div>
            <div className="sc">{fmt(r.score)}</div>
            <div className="dt">{r.date}</div>
          </div>
        ))}
        {user && (
          <>
            <div className="tr you-label">▸ TU MEJOR MARCA EN {game.title}</div>
            <div className="tr you" style={{ animationDelay: `${rows.length * 50 + 50}ms` }}>
              {/* Inline: `.hall-table .tr .rk/.pl/.sc` fijan el color fuera de las capas de Tailwind. */}
              <div className="rk" style={{ color: "var(--yellow)" }}>
                #{String(youRank).padStart(2, "0")}
              </div>
              <div className="pl" style={{ color: "var(--yellow)" }}>
                {user.name}
              </div>
              <div
                className="sc"
                style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}
              >
                {fmt(youScore)}
              </div>
              <div className="dt">11/05/2026</div>
            </div>
          </>
        )}
      </div>
    </>
  );
}
