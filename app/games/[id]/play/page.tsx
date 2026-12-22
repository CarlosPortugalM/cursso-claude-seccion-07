import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGames } from "@/lib/data/games";

// La página depende entera del id y debe responder 404 real a ids inexistentes:
// con <Suspense>, notFound() llegaría tras empezar el streaming y el estado sería 200.
export const instant = false;

export async function generateStaticParams() {
  const games = await getGames();
  return games.map((g) => ({ id: g.id }));
}

export default async function GamePlayerPage({ params }: PageProps<"/games/[id]/play">) {
  const { id } = await params;
  const game = await getGame(id);
  if (!game) notFound();

  return <GamePlayer game={game} />;
}
