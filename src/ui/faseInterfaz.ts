// «Probar la fase Interfaz» (I1b; docs/plan-fase-interfaz.md §3 y
// docs/plan-I1b.md §4): las filas S9 y S10 (I2, docs/plan-I2.md §7) con su tope
// de netbook, para sumar al final de la tabla de «Probar la fase 6b» (lo de
// antes no cambia). Puro, sin DOM:
// lo corre probarFaseInterfaz.ts en la app y lo prueban los tests en Node.
//
// Los topes de la PC (netbook / K2: S9 6,0 / 18,2 ms; S10 6,0) y su juicio (la
// regla de S6) están en `tests/bench/compararB.mjs` (`TOPES_S9_PC` y `TOPES_S10_PC`).

import { mediana } from "./diagnostico";
import type { FilaEvaluada } from "./fase3b";
import type { MuestraS4 } from "./fase5";

/** Topes de la netbook (ms): los de S4. */
export const TOPES_INTERFAZ_NETBOOK = {
  /** Un Paso en la cadena de 100, con dibujo: máx. de cuadro / máx. de gesto. */
  S9: [33, 100],
  /** Cada cuadro del parpadeo de un disparo, en la escena de S6: máx. */
  S10: 33,
} as const;

/** El K de S9 y S10 (trabajo con dibujo, como S4), para el tope de la PC. */
export const K_INTERFAZ = { S9: "K2", S10: "K2" } as const;

/** Pasos medidos de S9 (como los 40 gestos de S4), después de una vuelta entera de la cadena sin medir. */
export const PASOS_S9 = 40;

/** Disparos medidos de S10, de 6 cuadros cada uno, después de uno sin medir. */
export const DISPAROS_S10 = 5;

/** Lo que mide S10. */
export interface MuestrasS10 {
  /** Cada cuadro del parpadeo (ms). */
  cuadros: number[];
  /** El cuadro más largo del clic que dispara, por disparo (informa, ms). */
  clics: number[];
  componentes: number;
  cables: number;
}

export interface EscenaS9 {
  componentes: number;
  cables: number;
  /** Bobinas de la cadena. */
  cadena: number;
}

const unDecimal = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
const entero = new Intl.NumberFormat("es-AR", { useGrouping: false });
const v = (n: number) => unDecimal.format(n);
const e = (n: number) => entero.format(n);
const maximo = (xs: readonly number[]) => (xs.length ? Math.max(...xs) : 0);

/** La fila S9 de una corrida, juzgada con el tope de la netbook. */
export function filasInterfaz(s9: readonly MuestraS4[], escena: EscenaS9): FilaEvaluada[] {
  const [cuadro, gesto] = TOPES_INTERFAZ_NETBOOK.S9;
  const c = maximo(s9.map((x) => x.cuadro));
  const g = maximo(s9.map((x) => x.gesto));
  return [
    {
      id: "S9",
      escenario: `Un Paso en la cadena de ${e(escena.cadena)}, con dibujo al 31 %`,
      medida: `máx. de cuadro / por gesto de ${s9.length}`,
      tope: `≤ ${e(cuadro)} / ${e(gesto)} ms`,
      valor: `${v(c)} / ${v(g)} ms`,
      resultado: s9.length > 0 && c <= cuadro && g <= gesto ? "pasa" : "no pasa",
    },
  ];
}

/** Las notas de S9 para debajo de la tabla. */
export function notasInterfaz(s9: readonly MuestraS4[], escena: EscenaS9): string[] {
  return [
    `S9: escena de mando de ${escena.componentes} componentes + ${escena.cables} cables, en Pausa, con el pulsador de la cadena apretado y la cámara en la cadena; antes, una vuelta entera de ${e(escena.cadena)} Pasos sin medir. Cada gesto, desde el Paso hasta nítido, con el contorno de la bobina que espera; hasta ${e(maximo(s9.map((x) => x.cuadros)))} cuadros.`,
    `S9, gesto (informa, ms): mediana ${v(mediana(s9.map((x) => x.gesto)))}.`,
    "Los topes de la PC y el juicio de S9 los aplica tests/bench/probar-webview2.mjs --interfaz.",
  ];
}

/** La fila S10 de una corrida, juzgada con el tope de la netbook. */
export function filasS10(m: MuestrasS10): FilaEvaluada[] {
  const tope = TOPES_INTERFAZ_NETBOOK.S10;
  const c = maximo(m.cuadros);
  return [
    {
      id: "S10",
      escenario: "Parpadeo de un disparo en la escena de potencia 2000, al 31 %",
      medida: `mediana / máx. de ${m.cuadros.length} cuadros`,
      tope: `máx. ≤ ${e(tope)} ms`,
      valor: `${v(mediana(m.cuadros))} / ${v(c)} ms`,
      resultado: m.cuadros.length > 0 && c <= tope ? "pasa" : "no pasa",
    },
  ];
}

/** La nota de S10 para debajo de la tabla. */
export function notasS10(m: MuestrasS10): string[] {
  return [
    `S10: escena de potencia de ${m.componentes} componentes + ${m.cables} cables, con la cámara en el F2 que dispara; cada disparo, 6 cuadros (reloj simulado) y 0 pedidos entre 0,6 s y 10 s; antes, un disparo sin medir. El clic que dispara (informa): máx. ${v(maximo(m.clics))} ms.`,
  ];
}
