// Y, Z y W de la fase 6c en «Probar la fase Interfaz» (C2;
// docs/plan-C2-fase6c.md §1): las filas Y1, Y2, Z1, Z2, W1 y W2, con los mismos
// nombres que en `tests/bench/simular-node.mjs`. Solo informan: C1 no les dejó
// tope de netbook. Puro, sin DOM: lo corre medirFase6c.ts en la app y lo
// prueban los tests en Node. No importa nada al ejecutarse (la mediana llega
// como argumento): va en el trozo de medirFase6c.ts, fuera del JS de arranque.

import type { FilaEvaluada } from "./fase3b";

/** Los ítems, en el orden de `simular-node`. */
export const ITEMS_FASE6C = ["Y1", "Y2", "Z1", "Z2", "W1", "W2"] as const;
export type ItemFase6c = (typeof ITEMS_FASE6C)[number];

/** Vueltas medidas y, antes, sin medir: las de `simular-node` por proceso. */
export const VUELTAS_FASE6C = { medidas: 15, calentamiento: 5 } as const;

/** Una escena: sus símbolos y cables, y lo que cambia al apretar todo (cargas encendidas o motores girando). */
export interface EscenaFase6c {
  componentes: number;
  cables: number;
  antes: number;
  despues: number;
}

export interface MuestrasFase6c {
  /** ms de cada vuelta medida, por ítem. */
  tiempos: Record<ItemFase6c, number[]>;
  y: EscenaFase6c;
  z: EscenaFase6c;
  w: EscenaFase6c;
}

const ESCENARIOS: Record<ItemFase6c, string> = {
  Y1: "Entrar a Simular, escena «sistemas» (200 × 2 trafos y 1 G), sin dibujo",
  Y2: "Apretar los 200 S1 de «sistemas», sin dibujo",
  Z1: "Entrar a Simular, escena «trifásica» (200 × Q, 2 trafos, KM y M), sin dibujo",
  Z2: "Apretar los 200 S1 de «trifásica», sin dibujo",
  W1: "Entrar a Simular, escena «sensores» (200 × G, PNP y K), sin dibujo",
  W2: "Apretar los 200 B de «sensores», sin dibujo",
};

const dosDecimales = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const v = (n: number) => dosDecimales.format(n);

/** Las seis filas de una corrida: se anotan, sin tope. */
export function filasFase6c(m: MuestrasFase6c, mediana: (xs: readonly number[]) => number): FilaEvaluada[] {
  return ITEMS_FASE6C.map((id) => {
    const xs = m.tiempos[id];
    return {
      id,
      escenario: ESCENARIOS[id],
      medida: `mediana / máx. de ${xs.length}`,
      tope: "informa",
      valor: `${v(xs.length ? mediana(xs) : 0)} / ${v(xs.length ? Math.max(...xs) : 0)} ms`,
      resultado: "se anota",
    };
  });
}

/** Las notas de Y, Z y W para debajo de la tabla. */
export function notasFase6c(m: MuestrasFase6c): string[] {
  const escena = (e: EscenaFase6c, que: string) => `${e.componentes} componentes + ${e.cables} cables, ${que} ${e.antes} → ${e.despues}`;
  return [
    `Y, Z y W: las escenas de tests/bench/simular-node.mjs, solo el motor; ${VUELTAS_FASE6C.medidas} vueltas medidas y ${VUELTAS_FASE6C.calentamiento} antes sin medir. Informan, sin tope (C1 de la fase 6c).`,
    `Y: ${escena(m.y, "cargas")}. Z: ${escena(m.z, "motores girando")}. W: ${escena(m.w, "cargas")}.`,
  ];
}
