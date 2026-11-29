// «Probar la fase 6b» (T47; docs/plan-fase6b.md §3 y docs/plan-T47.md): las
// filas S7 y S8 con su tope de netbook, para sumar al final de la tabla de
// «Probar la fase 6» (S1–S6 y B1–B16 no cambian). Puro, sin DOM: lo corre
// probarFase6b.ts en la app y lo prueban los tests en Node.
//
// Las dos miden solo el motor, sin dibujo, como S2 y S3. Los topes de la PC
// (netbook / K1: S7 1,7 / 5,3 ms; S8 16,7 ms) y su juicio (la regla de S6:
// mediana de las calientes ≤ tope; el máximo ≤ tope + máx(1 ms, 10 %),
// aparte) están en `tests/bench/compararB.mjs` (`TOPES_S7S8_PC`).

import { mediana } from "./diagnostico";
import type { FilaEvaluada } from "./fase3b";

/** Topes de la netbook (ms), §3 de plan-fase6b. */
export const TOPES_FASE6B_NETBOOK = {
  /** Abrir y cerrar un Q con los 95 M girando: mediana / máx. de las vueltas. */
  S7: [5, 16],
  /** Rearmar un Q sobre un puente entre fases, hasta que vuelve a disparar: máx. de las vueltas. */
  S8: 50,
} as const;

/** El K de S7 y S8 (D1-D: K1 = 3), para el tope de la PC. */
export const K_FASE6B = { S7: "K1", S8: "K1" } as const;

/** Vueltas medidas de S7 y S8 (más una de calentamiento sin medir). */
export const VUELTAS_FASE6B = { S7: 20, S8: 20 } as const;

export interface MuestrasFase6b {
  /** S7: abrir y cerrar el Q, por vuelta (ms). */
  s7: number[];
  /** S8: el clic que rearma el Q y lo vuelve a disparar, por vuelta (ms). */
  s8: number[];
  /** S8: candidatas que juntó el disparo y recálculos que hizo, en cada vuelta (las mismas en todas). */
  candidatas: number;
  recalculos: number;
}

export interface EscenaFase6b {
  componentes: number;
  cables: number;
  motores: number;
  /** Etiqueta del Q que se toca (el de la 1.ª inversión). */
  q: string;
}

const unDecimal = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const entero = new Intl.NumberFormat("es-AR", { useGrouping: false });
const v = (n: number) => unDecimal.format(n);
const e = (n: number) => entero.format(n);
const maximo = (xs: readonly number[]) => (xs.length ? Math.max(...xs) : 0);

/** Las filas S7 y S8 de una corrida, juzgadas con el tope de la netbook. */
export function filasFase6b(m: MuestrasFase6b, escena: EscenaFase6b): FilaEvaluada[] {
  const t = TOPES_FASE6B_NETBOOK;
  return [
    {
      id: "S7",
      escenario: `Abrir y cerrar ${escena.q} con los ${e(escena.motores)} M girando (potencia 2000), sin dibujo`,
      medida: `mediana / máx. de ${m.s7.length}`,
      tope: `≤ ${e(t.S7[0])} / ${e(t.S7[1])} ms`,
      valor: `${v(mediana(m.s7))} / ${v(maximo(m.s7))} ms`,
      resultado: m.s7.length > 0 && mediana(m.s7) <= t.S7[0] && maximo(m.s7) <= t.S7[1] ? "pasa" : "no pasa",
    },
    {
      id: "S8",
      escenario: `Rearmar ${escena.q} sobre un puente L1–L2 hasta que vuelve a disparar (potencia 2000), sin dibujo`,
      medida: `máx. / mediana de ${m.s8.length}`,
      tope: `≤ ${e(t.S8)} ms (máx.)`,
      valor: `${v(maximo(m.s8))} / ${v(mediana(m.s8))} ms`,
      resultado: m.s8.length > 0 && maximo(m.s8) <= t.S8 ? "pasa" : "no pasa",
    },
  ];
}

/** Prefijo de la nota de las candidatas de S8 (lo lee `tests/bench/compararB.mjs`). */
export const NOTA_CANDIDATAS_S8 = "S8, disparo por corto:";

/** Las notas de S7 y S8 para debajo de la tabla. */
export function notasFase6b(m: MuestrasFase6b, escena: EscenaFase6b): string[] {
  return [
    `S7 y S8: escena de potencia de ${escena.componentes} componentes + ${escena.cables} cables (S8, con el puente), los S1 de las ${e(escena.motores)} inversiones apretados; solo el motor (tocar), con una vuelta de calentamiento sin medir.`,
    `S7: cada vuelta abre ${escena.q} (M1 se para) y lo cierra (M1 vuelve a girar).`,
    `${NOTA_CANDIDATAS_S8} ${e(m.candidatas)} candidatas y ${e(m.recalculos)} recálculos por clic (${escena.q} entra disparado; cada clic lo rearma y vuelve a disparar).`,
    "Los topes de la PC y el juicio de S7 y S8 los aplica tests/bench/probar-webview2.mjs --fase6b.",
  ];
}
