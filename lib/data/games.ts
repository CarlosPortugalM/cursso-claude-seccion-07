import { cacheLife, cacheTag } from "next/cache";

import { GAMES, type Category, type Game, type GameColor } from "@/lib/games";
import { createPublicClient, QUERY_TIMEOUT_MS } from "@/lib/supabase/public";

/**
 * Si Supabase falla o no está configurado, el respaldo se cachea poco tiempo
 * para volver a preguntar en cuanto vuelva el servicio.
 */
const FALLBACK_LIFE = { stale: 30, revalidate: 60, expire: 300 };

/**
 * Catálogo de juegos leído de la tabla `games`.
 *
 * Si Supabase no está configurado, falla o la tabla está vacía devuelve `GAMES`
 * (el respaldo local). Nunca lanza: las páginas siguen compilando y funcionando
 * sin Supabase.
 *
 * Un cambio hecho a mano en la tabla puede tardar algo más de una hora en verse.
 */
export async function getGames(): Promise<Game[]> {
  "use cache";
  cacheTag("games");

  const supabase = createPublicClient();

  if (!supabase) {
    cacheLife(FALLBACK_LIFE);
    return GAMES;
  }

  const { data, error } = await supabase
    .from("games")
    .select("id, title, short, long, cat, cover, color")
    .order("sort_order", { ascending: true })
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error || !data?.length) {
    cacheLife(FALLBACK_LIFE);
    return GAMES;
  }

  cacheLife("hours");

  // SPEC 06 paso 4: `best` y `plays` siguen viniendo de `GAMES` hasta que las
  // cifras se calculen desde `scores` (paso 6). El cast de `cat`/`color` solo
  // estrecha el tipo: la tabla tiene `check` para ambos.
  return data.map((g) => {
    const local = GAMES.find((game) => game.id === g.id);

    return {
      id: g.id,
      title: g.title,
      short: g.short,
      long: g.long,
      cat: g.cat as Category,
      cover: g.cover,
      color: g.color as GameColor,
      best: local?.best ?? 0,
      plays: local?.plays ?? "—",
    };
  });
}

/** Un juego del catálogo, o `undefined` si el id no existe. */
export async function getGame(id: string): Promise<Game | undefined> {
  const games = await getGames();
  return games.find((g) => g.id === id);
}
