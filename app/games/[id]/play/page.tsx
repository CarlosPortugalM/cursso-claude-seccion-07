import { notFound } from "next/navigation";
import { GamePlayer } from "@/components/game-player";
import { getGame, getGames } from "@/lib/data/games";

// La página depende entera del id, así que no tiene un shell útil que mostrar antes.
// El estado 404 de los ids inexistentes lo pone `proxy.ts`; notFound() es el respaldo.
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
