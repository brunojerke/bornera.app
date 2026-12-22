// Cuenta regresiva del KT en la capa dinámica (T59; docs/plan-T59.md, D-T59-1 A):
// junto a la bobina, donde en reposo va su tiempo (T69, `posicionCuenta`). Mide
// lo que la etiqueta y escala con el zoom igual; con zoom muy alejado, como
// todos los textos, no se dibuja.
//
// Nunca junto con el tiempo (T69, docs/plan-T69.md): mientras cuenta, los
// mosaicos van sin él; si el de un KT todavía es de antes de que empezara, la
// cuenta espera. Como mucho un cuadro: `alDia` lo pasa adelante en el próximo.

import type { InfoDinamico } from "./capas";
import type { EscenaEditable } from "./escenaEditable";
import type { Renderer } from "./renderer";
import { ALTO_ETIQUETA, cajaTiempo, posicionCuenta } from "./simbolo";

/** El cuadro en que se vio cada cuenta por primera vez, por id de su bobina. */
export type CuentasVistas = ReadonlyMap<string, number>;

/**
 * Dibuja el texto de cada cuenta de esta hoja que toca la pantalla. `antes` es
 * lo que devolvió en el cuadro anterior (vacío si no había cuentas).
 */
export function dibujarCuentas(r: Renderer, info: InfoDinamico, escena: EscenaEditable, cuentas: readonly { comp: string; texto: string }[], antes: CuentasVistas): CuentasVistas {
  const v = info.visible;
  const vistas = new Map<string, number>();
  let hay = false;
  for (const k of cuentas) {
    const c = escena.obtener(k.comp);
    if (!c) continue;
    const desde = antes.get(k.comp) ?? info.cuadro;
    vistas.set(k.comp, desde);
    const p = posicionCuenta(c.def, c);
    const x = c.x + p.x;
    const y = c.y + p.y;
    // Por exceso: 6 letras de ancho, a los dos lados.
    const m = 6 * ALTO_ETIQUETA;
    if (x - m > v.x + v.ancho || x + m < v.x || y - ALTO_ETIQUETA > v.y + v.alto || y + ALTO_ETIQUETA < v.y) continue;
    if (c.tiempo && !info.alDia(cajaTiempo(c.def, c, c.tiempo), desde)) continue;
    if (!hay) r.estilo({ relleno: info.colores.simbolo });
    hay = true;
    r.texto(x, y, k.texto, ALTO_ETIQUETA, p.alineacion);
  }
  return vistas;
}
