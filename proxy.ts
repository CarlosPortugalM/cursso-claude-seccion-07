import { NextResponse, type NextRequest } from "next/server";

import { GAMES } from "@/lib/games";
import { updateSession } from "@/lib/supabase/proxy";

const GAME_PATH = /^\/games\/([^/]+)(?:\/play)?\/?$/;
const GAME_IDS = new Set(GAMES.map((game) => game.id));

// Responde 404 a los juegos que no existen y refresca la sesión de Supabase.
// No protege ni redirige rutas.
export async function proxy(request: NextRequest) {
  // Con Cache Components, notFound() llega cuando la respuesta ya ha empezado y
  // el estado sería 200. Se usa el catálogo local para no consultar Supabase en
  // cada petición: un juego nuevo también tiene que estar en `GAMES`.
  const gameId = GAME_PATH.exec(request.nextUrl.pathname)?.[1];
  if (gameId !== undefined && !GAME_IDS.has(gameId)) {
    return NextResponse.rewrite(new URL("/_not-found", request.url));
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    // Todo salvo estáticos, optimización de imágenes, favicon e imágenes.
    "/((?!_next/static|_next/image|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
