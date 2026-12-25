export type ScoreStatusKind =
  | "empty"
  | "no-engine"
  | "recent-empty"
  | "unavailable"
  | "signal";

const MESSAGES: Record<Exclude<ScoreStatusKind, "unavailable">, string> = {
  empty: "SÉ EL PRIMERO EN PUNTUAR",
  "no-engine": "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES",
  "recent-empty": "SIN PARTIDAS RECIENTES",
  signal: "SIN SEÑAL",
};

/**
 * Mensajes de estado de rankings y paneles de actividad.
 *
 * - `empty`: juego con motor, sin partidas guardadas.
 * - `no-engine`: juego que aún no guarda puntuaciones.
 * - `recent-empty`: landing sin actividad guardada.
 * - `unavailable`: Supabase no configurado o caído en el detalle y el Salón.
 * - `signal`: Supabase no configurado o caído en los paneles de la landing.
 */
export function ScoreStatus({ kind }: { kind: ScoreStatusKind }) {
  if (kind === "unavailable") {
    return (
      <div className="px-4 py-8 text-center" role="status">
        <div className="pixel text-[11px] tracking-[0.14em] text-magenta">
          SIN SEÑAL
        </div>
        <div className="mt-2 font-mono text-[11px] tracking-[0.12em] text-ink-faint">
          RANKING NO DISPONIBLE
        </div>
      </div>
    );
  }

  const isSignal = kind === "signal";

  return (
    <div className="px-4 py-8 text-center" role="status">
      <div
        className={
          "pixel leading-relaxed " +
          (isSignal
            ? "text-[11px] tracking-[0.14em] text-magenta"
            : "text-[10px] tracking-[0.12em] text-ink-dim")
        }
      >
        {MESSAGES[kind]}
      </div>
    </div>
  );
}
