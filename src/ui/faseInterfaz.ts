// «Probar la fase Interfaz» (I1b; docs/plan-fase-interfaz.md §3 y
// docs/plan-I1b.md §4): las filas S9 y S10 (I2, docs/plan-I2.md §7) con su tope
// de netbook, para sumar al final de la tabla de «Probar la fase 6b» (lo de
// antes no cambia). Puro, sin DOM:
// lo corre probarFaseInterfaz.ts en la app y lo prueban los tests en Node.
//
// Los topes de la PC (netbook / K2: S9 6,0 / 18,2 ms; S10 6,0) y su juicio (la
// regla de S6) están en `tests/bench/compararB.mjs` (`TOPES_S9_PC` y `TOPES_S10_PC`).
// S11a y S11b (I4a, docs/plan-I4a.md §2.7): cambiar de hoja; en la PC, S11a
// con la regla de S6 (181,8) y S11b con la de S1 (54,5), `TOPES_S11A_PC` y
// `TOPES_S11B_PC`.

import { mediana } from "./diagnostico";
import type { FilaEvaluada } from "./fase3b";
import type { MuestraS4 } from "./fase5";

/** Topes de la netbook (ms): los de S4. */
export const TOPES_INTERFAZ_NETBOOK = {
  /** Un Paso en la cadena de 100, con dibujo: máx. de cuadro / máx. de gesto. */
  S9: [33, 100],
  /** Cada cuadro del parpadeo de un disparo, en la escena de S6: máx. */
  S10: 33,
  /** Primera visita a una hoja de 2000 + cables, hasta nítido: máx. (I4a, plan de fase §3). */
  S11a: 1000,
  /** Volver a esa hoja, hasta nítido: máx. (el de S1). */
  S11b: 300,
} as const;

/** El K de S9 y S10 (trabajo con dibujo, como S4), para el tope de la PC. */
export const K_INTERFAZ = { S9: "K2", S10: "K2" } as const;

/** Pasos medidos de S9 (como los 40 gestos de S4), después de una vuelta entera de la cadena sin medir. */
export const PASOS_S9 = 40;

/** Disparos medidos de S10, de 6 cuadros cada uno, después de uno sin medir. */
export const DISPAROS_S10 = 5;

/** Vueltas medidas de S11 (como S1), después de una sin medir; cada una con un documento abierto nuevo. */
export const VUELTAS_S11 = 5;

/** Lo que mide S11 (I4a): ida a la hoja grande por primera vez (a) y vuelta a ella (b), desde el cambio hasta nítido. */
export interface MuestrasS11 {
  /** Primera visita: armar su editor, mostrarla encuadrada y dibujar hasta nítido (ms). */
  a: number[];
  /** Volver a ella con su vista guardada, hasta nítido (ms). */
  b: number[];
  /** El armado del editor dentro de cada `a` (informa, ms). */
  armar: number[];
  /** Cuadros hasta nítido, el máximo de las vueltas: de `a` y de `b`. */
  cuadros: [number, number];
  componentes: number;
  cables: number;
}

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

/** Las filas S11a y S11b de una corrida, juzgadas con el tope de la netbook. */
export function filasS11(m: MuestrasS11): FilaEvaluada[] {
  const fila = (id: "S11a" | "S11b", escenario: string, xs: readonly number[]): FilaEvaluada => {
    const tope = TOPES_INTERFAZ_NETBOOK[id];
    return {
      id,
      escenario,
      medida: `máx. / mediana de ${xs.length}`,
      tope: `≤ ${e(tope)} ms (máx.)`,
      valor: `${v(maximo(xs))} / ${v(mediana(xs))} ms`,
      resultado: xs.length > 0 && maximo(xs) <= tope ? "pasa" : "no pasa",
    };
  };
  return [
    fila("S11a", "Primera visita a una hoja de 2000 + cables, hasta nítido", m.a),
    fila("S11b", "Volver a esa hoja, hasta nítido", m.b),
  ];
}

/** La nota de S11 para debajo de la tabla. */
export function notasS11(m: MuestrasS11): string[] {
  return [
    `S11: un documento de 2 hojas, la 2.ª de ${m.componentes} componentes + ${m.cables} cables; desde la 1.ª (vacía), elegir la 2.ª como las pestañas. S11a, la primera visita: arma su editor (máx. ${v(maximo(m.armar))} ms, informa), la muestra encuadrada y dibuja hasta nítido (hasta ${e(m.cuadros[0])} cuadros). S11b, volver a ella desde la 1.ª, con su vista: hasta nítido (hasta ${e(m.cuadros[1])} cuadros). Cada vuelta con un documento abierto nuevo; antes, una sin medir.`,
  ];
}
