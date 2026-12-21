import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { getSupabaseConfig } from "@/lib/supabase/config";

/**
 * Renueva la sesión de Supabase en cada petición que pasa por `proxy.ts`.
 *
 * - Sin configuración, deja pasar la petición sin llamar a Supabase.
 * - Con configuración, `getClaims()` valida el JWT y, si hace falta, lo
 *   refresca. Las cookies nuevas se copian a la petición (para que las vean
 *   los Server Components) y a la respuesta (para el navegador).
 * - Nunca redirige: proteger rutas queda para el spec de Auth.
 */
export async function updateSession(
  request: NextRequest,
): Promise<NextResponse> {
  const config = getSupabaseConfig();

  if (!config) return NextResponse.next({ request });

  let response = NextResponse.next({ request });

  const supabase = createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }

        response = NextResponse.next({ request });

        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }

        // Cabeceras anti-caché que exige @supabase/ssr al escribir cookies
        // de sesión, para que ninguna CDN sirva la sesión de otro usuario.
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // No meter código entre createServerClient y getClaims(): es lo que
  // dispara el refresco del token.
  await supabase.auth.getClaims();

  return response;
}
