// Tipos y validación de puntuaciones. Sin dependencias de servidor: se importa
// desde Client Components, Server Actions y funciones de datos.

export const PLAYER_NAME_PATTERN = /^[A-Z0-9_]{3,10}$/;
export const MAX_SCORE = 9_999_999;

export type LeaderboardRow = {
  rank: number;
  name: string;
  score: number;
  date: string; // DD/MM/YYYY en UTC
};

export type GameStats = { best: number; plays: number };

export type RecentScoreRow = {
  id: string;
  name: string;
  gameId: string;
  score: number;
  ago: string; // "hace 2 min"
};

export type TopPlayerRow = { rank: number; name: string; score: number };

/** Resultado de toda lectura de puntuaciones. */
export type ScoresResult<T> = { ok: true; data: T } | { ok: false };

export type SaveScoreInput = {
  runId: string;
  gameId: string;
  name: string;
  score: number;
};

export type SaveScoreResult =
  | { status: "saved" }
  | { status: "invalid"; field: "name" | "score" | "game" | "run" }
  | { status: "failed" };

/** Respuesta de `GET /api/best` (siempre con `Cache-Control: no-store`). */
export type BestResponse =
  | { ok: true; best: LeaderboardRow | null } // 200
  | { ok: false; error: "INVALID_PARAMS" } // 400
  | { ok: false; error: "SCORES_UNAVAILABLE" }; // 503

/** `trim` + mayúsculas. No valida: pasa el resultado por `isValidPlayerName`. */
export function normalizePlayerName(raw: string): string {
  return raw.trim().toUpperCase();
}

/** Patrón de nombre y que no sea el comodín `INVITADO`. Espera un nombre normalizado. */
export function isValidPlayerName(name: string): boolean {
  return PLAYER_NAME_PATTERN.test(name) && name !== "INVITADO";
}

/**
 * UUID v4 para identificar la partida.
 *
 * No usa `crypto.randomUUID()`: no existe fuera de `localhost` ni de HTTPS, y
 * la app se abre por HTTP desde la red local.
 */
export function createRunId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // versión 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variante RFC 4122
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20),
  ].join("-");
}
