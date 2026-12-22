import { Library } from "@/components/library";
import { getGames } from "@/lib/data/games";
import { getGameStats } from "@/lib/data/scores";

export default async function GamesPage() {
  const [games, statsResult] = await Promise.all([getGames(), getGameStats()]);

  return (
    <div className="fade-in">
      <section className="av-hero">
        <h1 className="flicker">ARCADE VAULT</h1>
        <div className="sub">
          INSERTA UNA MONEDA PARA JUGAR <span className="blink">_</span>
        </div>
      </section>

      <Library games={games} stats={statsResult.ok ? statsResult.data : {}} />
    </div>
  );
}
