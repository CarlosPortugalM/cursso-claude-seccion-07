import { connection } from "next/server";

import { getSupabaseConfig } from "@/lib/supabase/config";

type HealthResponse =
  | { ok: true; service: "supabase-auth"; latencyMs: number }
  | {
      ok: false;
      error:
        | "SUPABASE_NOT_CONFIGURED"
        | "SUPABASE_UNREACHABLE"
        | "SUPABASE_UNHEALTHY";
    };

const TIMEOUT_MS = 3000;

function json(body: HealthResponse, status: number) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Comprueba que el servicio de Auth de Supabase responde con la URL y la
 * publishable key configuradas. No necesita tablas.
 */
export async function GET() {
  // Con cacheComponents, un GET sin datos de la petición se prerenderiza en el
  // build. Sin variables no hay fetch, así que el 503 quedaría congelado:
  // connection() obliga a evaluarlo en cada petición.
  await connection();

  const config = getSupabaseConfig();

  if (!config) {
    console.warn(
      "[health] Supabase no está configurado: faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.",
    );
    return json({ ok: false, error: "SUPABASE_NOT_CONFIGURED" }, 503);
  }

  const startedAt = performance.now();
  let res: Response;

  try {
    res = await fetch(`${config.url}/auth/v1/health`, {
      headers: { apikey: config.publishableKey },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    console.error("[health] Supabase Auth no responde:", error);
    return json({ ok: false, error: "SUPABASE_UNREACHABLE" }, 503);
  }

  const latencyMs = Math.round(performance.now() - startedAt);

  if (!res.ok) {
    console.error(`[health] Supabase Auth respondió con estado ${res.status}.`);
    return json({ ok: false, error: "SUPABASE_UNHEALTHY" }, 503);
  }

  return json({ ok: true, service: "supabase-auth", latencyMs }, 200);
}
