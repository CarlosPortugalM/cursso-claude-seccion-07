import Link from "next/link";
import { Suspense } from "react";
import { HallOfFame, HallTabs } from "@/components/hall-of-fame";
import { GAMES, getGame } from "@/lib/games";

export default function SalonPage({ searchParams }: PageProps<"/salon">) {
  return (
    <div className="av-hall fade-in">
      <div className="hall-head">
        <h1>SALÓN DE LA FAMA</h1>
        <p className="pixel text-[10px]">LOS NOMBRES QUE NUNCA SE BORRAN DE LA PANTALLA</p>
      </div>

      {/* searchParams es dato de la petición: se lee dentro del límite para no bloquear el prerender. */}
      <Suspense fallback={<HallFallback />}>
        <SelectedHall searchParams={searchParams} />
      </Suspense>

      <div className="mt-8 text-center">
        <Link href="/games" className="btn lg">
          VOLVER A LA BIBLIOTECA
        </Link>
      </div>
    </div>
  );
}

async function SelectedHall({ searchParams }: Pick<PageProps<"/salon">, "searchParams">) {
  const { juego } = await searchParams;
  const id = Array.isArray(juego) ? juego[0] : juego;
  const game = (id && getGame(id)) || GAMES[0];
  return <HallOfFame game={game} />;
}

function HallFallback() {
  return (
    <>
      <HallTabs />
      <div className="min-h-[640px]" aria-busy="true" />
    </>
  );
}
