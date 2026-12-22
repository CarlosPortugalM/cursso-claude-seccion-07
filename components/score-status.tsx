export type ScoreStatusKind = "empty" | "no-engine" | "unavailable";

const MESSAGES: Record<
  Exclude<ScoreStatusKind, "unavailable">,
  string
> = {
  empty: "SÉ EL PRIMERO EN PUNTUAR",
  "no-engine": "ESTE JUEGO AÚN NO GUARDA PUNTUACIONES",
};

/**
 * Estado de un ranking o de las cifras cuando no hay filas o no hay datos.
 *
 * - `empty`: juego con motor, sin partidas guardadas.
 * - `no-engine`: juego que aún no guarda puntuaciones.
 * - `unavailable`: Supabase no configurado o caído ("SIN SEÑAL").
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

  return (
    <div className="px-4 py-8 text-center" role="status">
      <div className="pixel text-[10px] leading-relaxed tracking-[0.12em] text-ink-dim">
        {MESSAGES[kind]}
      </div>
    </div>
  );
}
