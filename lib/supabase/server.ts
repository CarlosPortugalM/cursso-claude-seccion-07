import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Cliente de Supabase para Server Components, Server Actions y Route Handlers.
 *
 * Es `async` porque `cookies()` es asíncrono. Con `cacheComponents: true`,
 * leer `cookies()` es acceso a datos de la petición: cualquier página que use
 * este cliente (o `getCurrentUser()`) debe hacerlo dentro de un `<Suspense>`
 * para no bloquear el prerender.
 *
 * Lanza un `Error` si faltan las variables de Supabase.
 */
export async function createClient() {
  const config = getSupabaseConfig();

  if (!config) {
    throw new Error(
      "Supabase no está configurado: define NEXT_PUBLIC_SUPABASE_URL y " +
        "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY en .env.local (ver .env.template).",
    );
  }

  const cookieStore = await cookies();

  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // En Server Components no se pueden escribir cookies. Es seguro
          // ignorarlo: el proxy (`proxy.ts`) ya renueva la sesión.
        }
      },
    },
  });
}

export type CurrentUser = { id: string; email: string | null };

/**
 * Usuario autenticado de la petición actual, o `null`.
 *
 * Usa `getClaims()`, que valida el JWT. Nunca `getSession()`: en servidor
 * lee las cookies sin verificarlas y no es fiable.
 */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  if (!getSupabaseConfig()) return null;

  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();

  if (error || !data?.claims) return null;

  const { sub, email } = data.claims;

  return { id: sub, email: typeof email === "string" ? email : null };
}
