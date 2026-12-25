import Link from "next/link";
import { Suspense } from "react";
import { HallOfFame, HallTabs } from "@/components/hall-of-fame";
import { hasEngine } from "@/games/registry";
import { getGame, getGames } from "@/lib/data/games";
import { getLeaderboard } from "@/lib/data/scores";
import type { Game } from "@/lib/games";

const HALL_LIMIT = 12;

export default async function SalonPage({ searchParams }: PageProps<"/salon">) {
  const games = await getGames();

  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      {/* searchParams es dato de la petición: se lee dentro del límite para no bloquear el prerender. */}
      <Suspense fallback={<HallFallback games={games} />}>
        <SelectedHall searchParams={searchParams} games={games} />
      </Suspense>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

async function SelectedHall({
  searchParams,
  games,
}: Pick<PageProps<"/salon">, "searchParams"> & { games: Game[] }) {
  const { juego } = await searchParams;
  const id = Array.isArray(juego) ? juego[0] : juego;
  const game = (id ? await getGame(id) : undefined) ?? firstGameWithEngine(games);
  const leaderboard = await getLeaderboard(game.id, HALL_LIMIT);

  return <HallOfFame game={game} games={games} leaderboard={leaderboard} />;
}

/** Sin `?juego=` (o con un id desconocido) el Salón abre el primer juego con motor. */
function firstGameWithEngine(games: Game[]): Game {
  return games.find((g) => hasEngine(g.id)) ?? games[0];
}

function HallFallback({ games }: { games: Game[] }) {
  return (
    <>
      <HallTabs games={games} />
      <div className="min-h-[640px]" aria-busy="true" />
    </>
  );
}
