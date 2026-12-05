// Marca de arranque (fase 6, T37; docs/plan-T37.md, D24-A): la base de P2.
// El Lienzo la deja una sola vez, en el primer cuadro nítido (sin mosaicos
// pendientes ni la espera del zoom) desde que abrió la app; «Probar la fase 6»
// la lee. Su tiempo es desde `performance.timeOrigin`.

/** Nombre de la marca en `performance` (lo busca también el humo de T37). */
export const MARCA_ARRANQUE = "bornera:primer-cuadro-nitido";

let marcada = false;
/** Lo que espera al primer cuadro nítido (las miniaturas de la paleta, T38). */
const esperando: (() => void)[] = [];

/** Deja la marca si el cuadro quedó nítido y todavía no se marcó. Un `if` por cuadro. */
export function marcarArranque(medida: { pendiente: boolean; esperar: number }): void {
  if (marcada || medida.pendiente || medida.esperar > 0) return;
  marcada = true;
  performance.mark(MARCA_ARRANQUE, { detail: fuentesAlArrancar() });
  // Fuera del cuadro que se está dibujando: lo que espera no lo alarga.
  if (esperando.length > 0) setTimeout(() => esperando.splice(0).forEach((f) => f()), 0);
}

/**
 * Corre `f` después del primer cuadro nítido (en otra tarea, no dentro de ese
 * cuadro); si ya pasó, en la próxima tarea. Las miniaturas de la paleta
 * esperan acá para no demorar el arranque (fase 6 §4, T38).
 */
export function despuesDelArranque(f: () => void): void {
  if (marcada) setTimeout(f, 0);
  else esperando.push(f);
}

/** Cómo estaban las letras de la interfaz en el primer cuadro nítido (I5c). */
export interface FuentesAlArrancar {
  /** `document.fonts.status`. Informa: pasa a «loaded» en una tarea posterior, así que puede decir «loading» con `cargando` vacía. */
  estado: string;
  /** IBM Plex Sans 400 y 600 ya cargadas (no se veía la del sistema). */
  normal: boolean;
  negrita: boolean;
  /** Las que seguían cargando («familia peso»), para saber cuáles. */
  cargando: string[];
}

/** Una sola vez, al marcar; en Node (tests) no hay `document`. */
function fuentesAlArrancar(): FuentesAlArrancar | null {
  if (typeof document === "undefined" || !document.fonts) return null;
  const f = document.fonts;
  const cargando: string[] = [];
  f.forEach((c) => {
    if (c.status === "loading") cargando.push(`${c.family} ${c.weight} ${c.unicodeRange.slice(0, 12)}`);
  });
  return { estado: f.status, normal: f.check("13px 'IBM Plex Sans'"), negrita: f.check("600 13px 'IBM Plex Sans'"), cargando };
}

/** Los ms desde `timeOrigin` hasta la marca, o null si todavía no hubo cuadro nítido. */
export function msArranque(): number | null {
  const m = performance.getEntriesByName(MARCA_ARRANQUE, "mark")[0];
  return m ? m.startTime : null;
}
