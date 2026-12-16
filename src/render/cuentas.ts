// Cuenta regresiva del KT en la capa dinámica (T59; docs/plan-T59.md, D-T59-1 A):
// junto a la bobina, del lado de la etiqueta y un renglón más afuera, para no
// tapar la etiqueta ni los nombres de los bornes. Derecha (0° o 180°): debajo
// de la etiqueta, alineada como ella; acostada (90° o 270°): arriba. Mide lo
// que la etiqueta y escala con el zoom igual; con zoom muy alejado, como todos
// los textos, no se dibuja.

import type { InfoDinamico } from "./capas";
import type { EscenaEditable } from "./escenaEditable";
import type { Alineacion, Renderer } from "./renderer";
import { ALTO_ETIQUETA, posicionEtiqueta } from "./simbolo";
import type { DefinicionSimbolo, Transformacion } from "../core/symbols/tipos";

/** Del centro de la etiqueta al de la cuenta, en altos de letra. */
export const RENGLON_CUENTA = 1.25;

/** Dónde va la cuenta de un símbolo, relativa a su centro. */
export function posicionCuenta(def: DefinicionSimbolo, t: Transformacion): { x: number; y: number; alineacion: Alineacion } {
  const e = posicionEtiqueta(def, t);
  const derecho = t.rotacion === 0 || t.rotacion === 180;
  return { x: e.x, y: e.y + (derecho ? 1 : -1) * RENGLON_CUENTA * ALTO_ETIQUETA, alineacion: e.alineacion };
}

/** Dibuja el texto de cada cuenta de esta hoja que toca la pantalla. Devuelve cuántas dibujó. */
export function dibujarCuentas(r: Renderer, info: InfoDinamico, escena: EscenaEditable, cuentas: readonly { comp: string; texto: string }[]): number {
  const v = info.visible;
  let n = 0;
  for (const k of cuentas) {
    const c = escena.obtener(k.comp);
    if (!c) continue;
    const p = posicionCuenta(c.def, c);
    const x = c.x + p.x;
    const y = c.y + p.y;
    // Por exceso: 6 letras de ancho, a los dos lados.
    const m = 6 * ALTO_ETIQUETA;
    if (x - m > v.x + v.ancho || x + m < v.x || y - ALTO_ETIQUETA > v.y + v.alto || y + ALTO_ETIQUETA < v.y) continue;
    if (n++ === 0) r.estilo({ relleno: info.colores.simbolo });
    r.texto(x, y, k.texto, ALTO_ETIQUETA, p.alineacion);
  }
  return n;
}
