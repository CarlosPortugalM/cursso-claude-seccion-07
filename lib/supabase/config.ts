export type SupabaseConfig = { url: string; publishableKey: string };

/**
 * Lee la configuración pública de Supabase.
 *
 * Devuelve `null` si falta alguna de las dos variables o está vacía, para que
 * la app se degrade sin romper el build (igual que Resend en SPEC 03).
 *
 * Las variables se leen con su nombre literal (`process.env.NEXT_PUBLIC_…`)
 * para que Next pueda incrustarlas en el bundle del navegador.
 */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const publishableKey =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !publishableKey) return null;

  return { url, publishableKey };
}
