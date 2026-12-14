// Las filas y las notas de S13 y S14 (I5b2) de «Probar la fase Interfaz»; las
// muestras y las constantes de la ventana siguen en faseInterfaz.ts. Salieron de
// ahí en C2 de la fase 6c (docs/plan-C2-fase6c.md, ajuste 1): van en el trozo
// de medirFase6c.ts, que se baja al correr «Probar», y así el JS de arranque no
// crece por las filas nuevas. Por eso la mediana llega como argumento (lo
// explica medirFase6c.ts). El texto es el mismo. Puro, sin DOM.

import type { FilaEvaluada } from "./fase3b";
import type { CUADROS_S13 as CUADROS, MuestrasS13, PUNTEROS_S14 as PUNTEROS } from "./faseInterfaz";

// Los de faseInterfaz.ts (los usa la ventana): el tipo es el literal, así que
// si allá cambian, esto no compila.
const CUADROS_S13: typeof CUADROS = 120;
const PUNTEROS_S14: typeof PUNTEROS = 3;

/** Tope de S13 en la PC: mediana de ms por cuadro (decide). */
export const TOPE_S13_PC = 1;

/** Tope de S14: actualizaciones de la barra de estado en un cuadro (máx.). */
export const TOPE_S14 = 1;

const entero = new Intl.NumberFormat("es-AR", { useGrouping: false });
const e = (n: number) => entero.format(n);
const maximo = (xs: readonly number[]) => (xs.length ? Math.max(...xs) : 0);
const dosDecimales = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const d = (n: number) => dosDecimales.format(n);

/** Las filas S13 y S14 de una corrida. */
export function filasS13(m: MuestrasS13, mediana: (xs: readonly number[]) => number): FilaEvaluada[] {
  const medR = mediana(m.reglas);
  const maxE = maximo(m.estado);
  return [
    {
      id: "S13",
      escenario: "Reglas: redibujar las dos por cuadro, pan y zoom en la escena 2000 + cables, ventana real",
      medida: `mediana / máx. de ${m.reglas.length} cuadros`,
      tope: `mediana ≤ ${e(TOPE_S13_PC)} ms (PC; netbook en C1)`,
      valor: `${d(medR)} / ${d(maximo(m.reglas))} ms`,
      resultado: m.reglas.length > 0 && medR <= TOPE_S13_PC ? "pasa" : "no pasa",
    },
    {
      id: "S14",
      escenario: `Barra de estado: actualizaciones por cuadro, con ${PUNTEROS_S14} pointermove por cuadro`,
      medida: `mediana / máx. de ${m.estado.length} cuadros`,
      tope: `máx. ≤ ${e(TOPE_S14)}`,
      valor: `${e(mediana(m.estado))} / ${e(maxE)} por cuadro`,
      resultado: m.estado.length > 0 && maxE <= TOPE_S14 ? "pasa" : "no pasa",
    },
  ];
}

/** La nota de S13 y S14 para debajo de la tabla. */
export function notasS13(m: MuestrasS13): string[] {
  return [
    `S13 y S14: en el lienzo real de ${e(m.ancho)} × ${e(m.alto)} px, la escena de ${e(m.componentes)} componentes + ${e(m.cables)} cables encuadrada; ${e(CUADROS_S13)} cuadros de pan y ${e(CUADROS_S13)} de zoom (la mitad acercando), con ${e(PUNTEROS_S14)} pointermove por cuadro. Las reglas se redibujaron en ${e(m.dibujos)} cuadros. Después vuelve el documento con su vista.`,
  ];
}
