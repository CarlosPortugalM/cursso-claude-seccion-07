import { createClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/** Tiempo máximo de cada consulta a Supabase antes de darla por fallida. */
export const QUERY_TIMEOUT_MS = 3000;

/**
 * Cliente de Supabase de solo lectura para el servidor.
 *
 * No lee `cookies()` ni la sesión: puede usarse dentro de funciones
 * `"use cache"`, donde Next no permite acceder a datos de la petición.
 * Usa la publishable key, así que respeta RLS (solo `select`).
 *
 * Devuelve `null` si faltan las variables públicas de Supabase.
 */
export function createPublicClient() {
  const config = getSupabaseConfig();

  if (!config) return null;

  return createClient<Database>(config.url, config.publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
