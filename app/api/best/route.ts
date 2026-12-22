import { getGame } from "@/lib/data/games";
import { getPlayerBest } from "@/lib/data/scores";
import {
  isValidPlayerName,
  normalizePlayerName,
  type BestResponse,
} from "@/lib/scores";

const NO_STORE = { "Cache-Control": "no-store" };

function json(body: BestResponse, status: number): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/**
 * Mejor marca de un nombre en un juego, con su puesto real.
 *
 * El nombre vive en `localStorage`, así que el servidor no lo conoce al
 * renderizar el Salón: esta ruta lo recibe por query string. Nunca se cachea.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const gameId = searchParams.get("game")?.trim() ?? "";
  const player = normalizePlayerName(searchParams.get("player") ?? "");

  if (!gameId || !isValidPlayerName(player)) {
    return json({ ok: false, error: "INVALID_PARAMS" }, 400);
  }

  if (!(await getGame(gameId))) {
    return json({ ok: false, error: "INVALID_PARAMS" }, 400);
  }

  const result = await getPlayerBest(gameId, player);

  if (!result.ok) {
    return json({ ok: false, error: "SCORES_UNAVAILABLE" }, 503);
  }

  return json({ ok: true, best: result.data }, 200);
}
