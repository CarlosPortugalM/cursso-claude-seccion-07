import Link from "next/link";
import { ScoreStatus } from "@/components/score-status";
import { YourBest } from "@/components/your-best";
import { hasEngine } from "@/games/registry";
import type { Game } from "@/lib/games";
import type { LeaderboardRow, ScoresResult } from "@/lib/scores";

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

export function HallOfFame({
  game,
  games,
  leaderboard,
}: {
  game: Game;
  games: Game[];
  leaderboard: ScoresResult<LeaderboardRow[]>;
}) {
  const rows = leaderboard.ok ? leaderboard.data : [];
  const [gold, silver, bronze] = rows;

  return (
    <>
      <HallTabs games={games} activeId={game.id} />

      {!leaderboard.ok ? (
        <div className="hall-table">
          <ScoreStatus kind="unavailable" />
        </div>
      ) : rows.length === 0 ? (
        <div className="hall-table">
          <ScoreStatus kind={hasEngine(game.id) ? "empty" : "no-engine"} />
        </div>
      ) : (
        <>
          <div className="podium">
            <div className="podium-slot silver">
              <div className="rank-num">02</div>
              <div className="name">{silver?.name ?? "—"}</div>
              <div className="score">{silver ? fmt(silver.score) : "—"}</div>
              <div className="date">{silver?.date ?? "—"}</div>
            </div>
            <div className="podium-slot gold">
              <div className="pixel text-[9px] tracking-[0.18em]! text-gold">CAMPEÓN</div>
              {/* Inline: `.podium-slot .rank-num/.score` fijan el tamaño fuera de las capas de Tailwind. */}
              <div className="rank-num" style={{ fontSize: 36, marginTop: 4 }}>
                01
              </div>
              <div className="name">{gold.name}</div>
              <div className="score" style={{ fontSize: 20 }}>
                {fmt(gold.score)}
              </div>
              <div className="date">{gold.date}</div>
            </div>
            <div className="podium-slot bronze">
              <div className="rank-num">03</div>
              <div className="name">{bronze?.name ?? "—"}</div>
              <div className="score">{bronze ? fmt(bronze.score) : "—"}</div>
              <div className="date">{bronze?.date ?? "—"}</div>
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
                key={r.name}
                className={"tr" + (TOP_CLASS[i] ?? "")}
                style={{ animationDelay: `${i * 50}ms` }}
              >
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">{r.name}</div>
                <div className="sc">{fmt(r.score)}</div>
                <div className="dt">{r.date}</div>
              </div>
            ))}
            <YourBest
              gameId={game.id}
              gameTitle={game.title}
              delayMs={rows.length * 50 + 50}
            />
          </div>
        </>
      )}
    </>
  );
}
