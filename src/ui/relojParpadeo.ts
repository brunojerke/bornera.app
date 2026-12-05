// El reloj de verdad del parpadeo de lo disparado (I2; editor/parpadeo.ts).
//
// Las animaciones apagadas (D-I2-5 A) se leen de `prefers-reduced-motion`:
// WebView2 da «reduce» cuando en Windows está apagado «Efectos de animación»
// (Configuración › Accesibilidad › Efectos visuales). Se pregunta en cada
// disparo: si se cambia con Bornera abierta, vale desde el siguiente.
// Desde I5d1 la configuración lo puede fijar (Parpadeo: sí / no) o dejarlo
// «según Windows» (lo de antes, por defecto); el modo liviano lo apaga.

import type { RelojParpadeo } from "../editor/parpadeo";

/** Lo que se usa de la ventana (una falsa en los tests). */
export interface VentanaReloj {
  performance: { now(): number };
  setTimeout(f: () => void, ms: number): unknown;
  clearTimeout(t: number): void;
  matchMedia(consulta: string): { readonly matches: boolean };
}

export const CONSULTA_SIN_ANIMACIONES = "(prefers-reduced-motion: reduce)";

/** «sistema»: lo que diga Windows; «si» / «no»: fijo (I5d1). */
export type PreferenciaParpadeo = "sistema" | "si" | "no";

export function relojDeVentana(v: VentanaReloj, preferencia: () => PreferenciaParpadeo = () => "sistema"): RelojParpadeo {
  return {
    ahora: () => v.performance.now(),
    programar: (f, ms) => v.setTimeout(f, ms),
    cancelar: (t) => v.clearTimeout(t as number),
    sinAnimaciones: () => {
      const p = preferencia();
      return p === "sistema" ? v.matchMedia(CONSULTA_SIN_ANIMACIONES).matches : p === "no";
    },
  };
}
