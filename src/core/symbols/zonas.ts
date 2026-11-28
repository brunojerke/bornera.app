// Zonas de clic de un símbolo en Simular (T44; docs/plan-T44.md): qué parte de
// una protección toca un clic. El punto se lleva a coordenadas del símbolo sin
// girar (`aLocal`): las zonas se escriben una vez y valen giradas y espejadas.
//
// - Disparo: dentro de `zonaDisparo` (el «T» del diferencial, el bloque del
//   guardamotor), con la tolerancia del clic.
// - Polo: el de eje más cerca en x local (los polos son verticales: sus dos
//   bornes tienen la misma x). Lo usa el fusible para fundir el polo tocado.

import { aLocal } from "./transformar";
import { polosDe, type DefinicionSimbolo, type Transformacion } from "./tipos";

/** Lo que toca un clic en un símbolo. */
export interface ZonaClic {
  /** Dentro de la zona de disparo (con la tolerancia). */
  readonly disparo: boolean;
  /** Índice del polo más cerca (en `polosDe`); 0 si tiene uno o ninguno. */
  readonly polo: number;
}

/**
 * La zona que toca un clic en (x, y) de la hoja en el símbolo `def` colocado
 * con el centro en (cx, cy) y la transformación `t`; `tolerancia` en unidades.
 */
export function zonaDeClic(def: DefinicionSimbolo, cx: number, cy: number, t: Transformacion, x: number, y: number, tolerancia = 0): ZonaClic {
  const p = aLocal(x - cx, y - cy, t);
  const z = def.zonaDisparo;
  const disparo =
    z !== undefined && p.x >= z.x - tolerancia && p.x <= z.x + z.ancho + tolerancia && p.y >= z.y - tolerancia && p.y <= z.y + z.alto + tolerancia;
  const polos = polosDe(def);
  let polo = 0;
  let mejor = Infinity;
  polos.forEach(([a], i) => {
    const b = def.bornes.find((k) => k.nombre === a);
    if (!b) return;
    const d = Math.abs(p.x - b.x);
    if (d < mejor) {
      mejor = d;
      polo = i;
    }
  });
  return { disparo, polo };
}
