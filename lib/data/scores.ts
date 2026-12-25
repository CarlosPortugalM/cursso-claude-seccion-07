import { cacheLife, cacheTag } from "next/cache";

import type {
  GameStats,
  LeaderboardRow,
  RecentScoreRow,
  ScoresResult,
  TopPlayerRow,
} from "@/lib/scores";
import { createPublicClient, QUERY_TIMEOUT_MS } from "@/lib/supabase/public";

/**
 * Si Supabase falla o no está configurado se cachea poco tiempo para volver a
 * preguntar en cuanto vuelva el servicio. Es también la vida de las lecturas
 * que dependen del reloj (`getRecentScores`, `getTopPlayersToday`).
 * `stale` no puede bajar de 300: Next dejaría la lectura fuera del App Shell.
 */
const SHORT_LIFE = { stale: 300, revalidate: 60, expire: 300 };

/** `DD/MM/YYYY` en UTC. */
function formatUTCDate(iso: string): string {
  const date = new Date(iso);
  const day = String(date.getUTCDate()).padStart(2, "0");
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${date.getUTCFullYear()}`;
}

/** "ahora mismo", "hace 2 min", "hace 3 h", "hace 2 d". */
function formatAgo(iso: string): string {
  const seconds = Math.max(
    0,
    Math.floor((Date.now() - new Date(iso).getTime()) / 1000),
  );

  if (seconds < 60) return "ahora mismo";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `hace ${minutes} min`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `hace ${hours} h`;

  return `hace ${Math.floor(hours / 24)} d`;
}

/**
 * Ranking de un juego: una fila por nombre con su mejor marca.
 * Nunca lanza: devuelve `{ ok: false }` si Supabase no responde.
 */
export async function getLeaderboard(
  gameId: string,
  limit: number,
): Promise<ScoresResult<LeaderboardRow[]>> {
  "use cache";
  cacheTag("scores");

  const supabase = createPublicClient();

  if (!supabase) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  const { data, error } = await supabase
    .from("leaderboard")
    .select("rank, player_name, score, created_at")
    .eq("game_id", gameId)
    .order("rank", { ascending: true })
    .order("created_at", { ascending: true })
    .limit(limit)
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  cacheLife("hours");

  return {
    ok: true,
    data: data.map((row) => ({
      rank: row.rank,
      name: row.player_name,
      score: row.score,
      date: formatUTCDate(row.created_at),
    })),
  };
}

/**
 * "Mejor global" y "Partidas" por juego. Un juego sin partidas no tiene entrada.
 */
export async function getGameStats(): Promise<
  ScoresResult<Record<string, GameStats>>
> {
  "use cache";
  cacheTag("scores");

  const supabase = createPublicClient();

  if (!supabase) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  const { data, error } = await supabase
    .from("game_stats")
    .select("game_id, best, plays")
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  cacheLife("hours");

  const stats: Record<string, GameStats> = {};
  for (const row of data) {
    stats[row.game_id] = { best: row.best, plays: row.plays };
  }

  return { ok: true, data: stats };
}

/** Últimas 7 partidas guardadas, de la más reciente a la más antigua. */
export async function getRecentScores(): Promise<ScoresResult<RecentScoreRow[]>> {
  "use cache";
  cacheTag("scores");

  const supabase = createPublicClient();

  if (!supabase) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  const { data, error } = await supabase
    .from("scores")
    .select("id, player_name, game_id, score, created_at")
    .order("created_at", { ascending: false })
    .order("id", { ascending: true })
    .limit(7)
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  cacheLife(SHORT_LIFE);

  return {
    ok: true,
    data: data.map((row) => ({
      id: row.id,
      name: row.player_name,
      gameId: row.game_id,
      score: row.score,
      ago: formatAgo(row.created_at),
    })),
  };
}

/** Top 5 largas marcas individuales de las últimas 24 horas. */
export async function getTopPlayersToday(): Promise<ScoresResult<TopPlayerRow[]>> {
  "use cache";
  cacheTag("scores");

  const supabase = createPublicClient();

  if (!supabase) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  const { data, error } = await supabase
    .from("top_players_24h")
    .select("player_name, score, created_at")
    .order("score", { ascending: false })
    .order("created_at", { ascending: true })
    .order("game_id", { ascending: true })
    .limit(5)
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error) {
    cacheLife(SHORT_LIFE);
    return { ok: false };
  }

  cacheLife(SHORT_LIFE);

  return {
    ok: true,
    data: data.map((row, index) => ({
      rank: index + 1,
      name: row.player_name,
      score: row.score,
    })),
  };
}

/**
 * Mejor marca de un nombre concreto en un juego, con su puesto real.
 * Sin caché: se consulta al vuelo desde `/api/best`.
 */
export async function getPlayerBest(
  gameId: string,
  name: string,
): Promise<ScoresResult<LeaderboardRow | null>> {
  const supabase = createPublicClient();

  if (!supabase) return { ok: false };

  const { data, error } = await supabase
    .from("leaderboard")
    .select("rank, player_name, score, created_at")
    .eq("game_id", gameId)
    .eq("player_name", name)
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS))
    .maybeSingle();

  if (error) return { ok: false };
  if (!data) return { ok: true, data: null };

  return {
    ok: true,
    data: {
      rank: data.rank,
      name: data.player_name,
      score: data.score,
      date: formatUTCDate(data.created_at),
    },
  };
}
