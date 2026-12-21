import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Cliente de Supabase para Client Components (navegador).
 *
 * La sesión vive en cookies gestionadas por `@supabase/ssr`, así que la ven
 * también los Server Components y el proxy. `createBrowserClient` reutiliza
 * una única instancia en el navegador.
 *
 * Lanza un `Error` si faltan `NEXT_PUBLIC_SUPABASE_URL` o
 * `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
 */
export function createClient() {
  const config = getSupabaseConfig();

  if (!config) {
    throw new Error(
      "Supabase no está configurado: define NEXT_PUBLIC_SUPABASE_URL y " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local (ver .env.template).",
    );
  }

  return createBrowserClient(config.url, config.publishableKey);
}
