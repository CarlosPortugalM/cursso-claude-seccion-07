"use server";

import { updateTag } from "next/cache";

import { hasEngine } from "@/games/registry";
import {
  isValidPlayerName,
  MAX_SCORE,
  normalizePlayerName,
  type SaveScoreInput,
  type SaveScoreResult,
} from "@/lib/scores";
import { QUERY_TIMEOUT_MS } from "@/lib/supabase/public";
import { createAdminClient } from "@/lib/supabase/admin";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Guarda una partida de un juego con motor.
 *
 * Valida en este orden: `runId` (UUID), `gameId` (juego con motor), nombre y
 * puntuación. El `id` es el `runId` del navegador: reintentar la misma partida
 * choca con la clave primaria (`23505`) y se responde `saved` sin duplicar.
 *
 * Invalida la etiqueta `scores` para que la siguiente visita a los rankings
 * ya incluya la marca.
 */
export async function saveScore(input: SaveScoreInput): Promise<SaveScoreResult> {
  const runId = typeof input?.runId === "string" ? input.runId.trim() : "";
  if (!UUID_PATTERN.test(runId)) {
    return { status: "invalid", field: "run" };
  }

  const gameId = typeof input?.gameId === "string" ? input.gameId : "";
  if (!hasEngine(gameId)) {
    return { status: "invalid", field: "game" };
  }

  const name = normalizePlayerName(
    typeof input?.name === "string" ? input.name : "",
  );
  if (!isValidPlayerName(name)) {
    return { status: "invalid", field: "name" };
  }

  const score = input?.score;
  if (
    typeof score !== "number" ||
    !Number.isInteger(score) ||
    score < 1 ||
    score > MAX_SCORE
  ) {
    return { status: "invalid", field: "score" };
  }

  const supabase = createAdminClient();
  if (!supabase) {
    console.error(
      "saveScore: Supabase no está configurado (faltan las variables públicas o SUPABASE_SECRET_KEY).",
    );
    return { status: "failed" };
  }

  const { error } = await supabase
    .from("scores")
    .insert({ id: runId, game_id: gameId, player_name: name, score })
    .abortSignal(AbortSignal.timeout(QUERY_TIMEOUT_MS));

  if (error) {
    if (error.code === "23505") {
      // Reintento de la misma partida: ya está guardada.
      updateTag("scores");
      return { status: "saved" };
    }

    // Sin mensaje de error: podría incluir el nombre del jugador o detalles de la fila.
    console.error("saveScore: no se pudo guardar la puntuación (código " + (error.code ?? "desconocido") + ").");
    return { status: "failed" };
  }

  updateTag("scores");
  return { status: "saved" };
}
