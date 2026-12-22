import "server-only";

import { createClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "@/lib/supabase/config";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Cliente de Supabase con la clave secreta (`SUPABASE_SECRET_KEY`).
 *
 * Se salta RLS y puede escribir. Solo se usa en el servidor: `import
 * "server-only"` hace que el build falle si algún Client Component lo importa,
 * y la variable no tiene prefijo `NEXT_PUBLIC_`, así que nunca llega al
 * bundle del navegador.
 *
 * Devuelve `null` si falta la configuración pública o la clave secreta.
 */
export function createAdminClient() {
  const config = getSupabaseConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();

  if (!config || !secretKey) return null;

  return createClient<Database>(config.url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}
