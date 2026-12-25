import Link from "next/link";
import { notFound } from "next/navigation";
import { ScoreStatus } from "@/components/score-status";
import { hasEngine } from "@/games/registry";
import { getGame, getGames } from "@/lib/data/games";
import { getGameStats, getLeaderboard } from "@/lib/data/scores";

// La página depende entera del id, así que no tiene un shell útil que mostrar antes.
// El estado 404 de los ids inexistentes lo pone `proxy.ts`; notFound() es el respaldo.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

const TOP_CLASS = [" top1", " top2", " top3"];
const LEADERBOARD_LIMIT = 10;

export default async function GameDetailPage({ params }: PageProps<"/games/[id]">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  const [statsResult, leaderboard] = await Promise.all([
    getGameStats(),
    getLeaderboard(game.id, LEADERBOARD_LIMIT),
  ]);

  const stats = statsResult.ok ? statsResult.data[game.id] : undefined;
  const hasRealEngine = hasEngine(game.id);

  return (
    <div className="av-detail fade-in">
      <div>
        <div className="detail-cover">
          <div className={"cover-bg " + game.cover} />
        </div>
        <div className="detail-info mt-5">
          <div className="detail-tags">
            <span>{game.cat}</span>
            <span>1 JUGADOR</span>
            <span>TECLADO / TÁCTIL</span>
            <span>RETRO 1985</span>
          </div>
          <h2 className="neon-cyan">{game.title}</h2>
          <p>{game.long}</p>
          <div className="stat-strip">
            <div>
              <div className="l">Partidas</div>
              <div className="v">
                {stats ? stats.plays.toLocaleString("es-ES") : "—"}
              </div>
            </div>
            <div>
              <div className="l">Mejor global</div>
              {/* Inline: `.stat-strip .v` fija color y sombra fuera de las capas de Tailwind. */}
              <div
                className="v"
                style={{ color: "var(--magenta)", textShadow: "0 0 6px rgba(255,0,110,0.5)" }}
              >
                {stats ? stats.best.toLocaleString("es-ES") : "—"}
              </div>
            </div>
            <div>
              <div className="l">Dificultad</div>
              <div
                className="v"
                style={{ color: "var(--yellow)", textShadow: "0 0 6px rgba(245,255,0,0.5)" }}
              >
                ★ ★ ★ ☆ ☆
              </div>
            </div>
          </div>
          <div className="detail-actions">
            <Link href={`/games/${game.id}/play`} className="btn xl pulse">
              ▶ JUGAR AHORA
            </Link>
            <Link href="/games" className="btn ghost lg">
              VOLVER AL VAULT
            </Link>
          </div>
        </div>
      </div>

      <aside>
        <div className="leaderboard">
          <h3>MEJORES PUNTUACIONES</h3>
          {!leaderboard.ok ? (
            <ScoreStatus kind="unavailable" />
          ) : leaderboard.data.length === 0 ? (
            <ScoreStatus kind={hasRealEngine ? "empty" : "no-engine"} />
          ) : (
            leaderboard.data.map((r, i) => (
              <div key={r.name} className={"lb-row" + (TOP_CLASS[i] ?? "")}>
                <div className="rk">#{String(r.rank).padStart(2, "0")}</div>
                <div className="pl">
                  {r.name}
                  <div className="text-[10px] tracking-widest text-ink-faint">{r.date}</div>
                </div>
                <div className="sc">{r.score.toLocaleString("es-ES")}</div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
}
