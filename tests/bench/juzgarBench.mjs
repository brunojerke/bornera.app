// El juicio de `bench-abba.mjs` (docs/plan-banco.md), fijado antes de medir: por
// fila, la mediana de las 8 «por gesto» de A ≤ la de B + máx(1 ms, 10 %), y
// lentos ±1.
//  - Deciden los escenarios de editar y elegir (`DECIDEN`) con 500 y 2000.
//  - Los mismos con 100 informan: su ruido entre corridas pasa el límite.
//  - «Soltar con todo seleccionado» sale además por cuadro, solo informa: por
//    gesto (5 cuadros) el margen es mayor. Está solo en la escena con cables.
// Puro: lo prueba benchAbba.test.ts.

import { conMargen, LENTOS, mediana } from "./compararB.mjs";

/** @typedef {{ componentes: number | string, escenario: string, modo: string, mediana: number, porGesto: number, lentos: number }} Medicion */
/** @typedef {{ componentes: string, escenario: string, medida: "por gesto" | "por cuadro", base: number, head: number, limite: number, lentosBase: number, lentosHead: number, decide: boolean, pasa: boolean }} FilaBench */

/** Los escenarios que deciden: elegir, mover, girar, soltar, reconectar, cablear y pegar. */
export const DECIDEN = /^(Arrast|Seleccionar|Mover|Soltar|Girar|Reconectar|Cable en curso|Previa de pegar)/;
/** Los que salen además por cuadro, solo para informar. */
export const POR_CUADRO = /^Soltar con todo/;
/** Corridas por árbol que hacen falta para decidir. */
export const CORRIDAS = 8;
/** 6,7 − 5,7 no da 1 justo en coma flotante: que un empate no falle. */
const EPSILON = 1e-6;

/**
 * Compara las corridas de B y de A (`mediciones` de `correr.mjs --json`, una
 * lista por corrida) y las juzga.
 * @param {readonly (readonly Medicion[])[]} base
 * @param {readonly (readonly Medicion[])[]} head
 * @returns {{ filas: FilaBench[], fallan: FilaBench[], pasa: boolean }}
 */
export function juzgarBench(base, head) {
  if (base.length === 0 || head.length === 0) throw new Error("No hay corridas para comparar.");
  const clave = (/** @type {Medicion} */ m) => `${m.componentes}|${m.escenario}`;
  const mapas = (/** @type {readonly (readonly Medicion[])[]} */ corridas) => corridas.map((c) => new Map(c.filter((m) => m.modo === "optimizado").map((m) => [clave(m), m])));
  const [b, a] = [mapas(base), mapas(head)];
  const de = (/** @type {Map<string, Medicion>[]} */ corridas, /** @type {string} */ k, /** @type {"mediana" | "porGesto" | "lentos"} */ campo) =>
    mediana(
      corridas.map((c) => {
        const m = c.get(k);
        if (!m) throw new Error(`Falta «${k}» en una corrida.`);
        return m[campo];
      }),
    );
  /** @type {FilaBench[]} */
  const filas = [];
  // Las filas de A: si a B le falta una, tira (no puede quedar sin juzgar).
  for (const [k, m] of a[0] ?? []) {
    if (!DECIDEN.test(m.escenario)) continue;
    const [lentosBase, lentosHead] = [de(b, k, "lentos"), de(a, k, "lentos")];
    const fila = (/** @type {"mediana" | "porGesto"} */ campo, /** @type {boolean} */ decide) => {
      const [vb, va] = [de(b, k, campo), de(a, k, campo)];
      const limite = conMargen(vb);
      const pasa = va <= limite + EPSILON && lentosHead <= lentosBase + LENTOS;
      filas.push({ componentes: String(m.componentes), escenario: m.escenario, medida: campo === "porGesto" ? "por gesto" : "por cuadro", base: vb, head: va, limite, lentosBase, lentosHead, decide, pasa });
    };
    fila("porGesto", String(m.componentes) !== "100");
    if (POR_CUADRO.test(m.escenario)) fila("mediana", false);
  }
  const fallan = filas.filter((f) => f.decide && !f.pasa);
  return { filas, fallan, pasa: filas.some((f) => f.decide) && fallan.length === 0 };
}

/** El orden de las corridas: bloques A B B A. */
export const ordenAbba = (/** @type {number} */ bloques) => Array.from({ length: bloques }, () => /** @type {("a" | "b")[]} */ (["a", "b", "b", "a"])).flat();

/**
 * La tabla del juicio, con las que deciden primero.
 * @param {ReturnType<typeof juzgarBench>} juicio
 */
export function tablaBench({ filas, fallan, pasa }) {
  const n = (/** @type {number} */ x) => x.toFixed(2).replace(".", ",");
  const linea = (/** @type {FilaBench} */ f) => `| ${f.componentes} | ${f.escenario} | ${f.medida} | ${n(f.base)} | ${n(f.head)} | ${n(f.limite)} | ${f.lentosBase} / ${f.lentosHead} | ${f.decide ? (f.pasa ? "pasa" : "NO PASA") : `informa${f.pasa ? "" : " (sobre el límite)"}`} |`;
  const deciden = filas.filter((f) => f.decide);
  return [
    "| Escena | Escenario | Medida | B | A | Límite | Lentos B / A | Juicio |",
    "|---|---|---|---:|---:|---:|---:|---|",
    ...deciden.map(linea),
    ...filas.filter((f) => !f.decide).map(linea),
    "",
    `Deciden ${deciden.length} filas. ${pasa ? "Pasa." : `NO PASA: ${fallan.map((f) => `${f.escenario} (${f.componentes})`).join("; ")}.`}`,
  ].join("\n");
}
