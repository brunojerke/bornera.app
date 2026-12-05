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
// S12 (I4b, docs/plan-I4b.md §8): entrar a Simular con la escena de S6 en 4
// hojas (una sola simulación de todas); en la PC, la regla de S6 (54,5) y
// además S12 ≤ 1,5 × S6 de la misma corrida, `TOPES_S12_PC` y `FACTOR_S12_S6`.

import { mediana } from "./diagnostico";
import type { FilaEvaluada } from "./fase3b";
import type { MuestraS1, MuestraS4 } from "./fase5";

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
  /** Entrar a Simular con la escena de S6 en 4 hojas, hasta nítido: máx. (el de S6; I4b). */
  S12: 300,
} as const;

/** El K de S9 y S10 (trabajo con dibujo, como S4), para el tope de la PC. */
export const K_INTERFAZ = { S9: "K2", S10: "K2" } as const;

/** Pasos medidos de S9 (como los 40 gestos de S4), después de una vuelta entera de la cadena sin medir. */
export const PASOS_S9 = 40;

/** Disparos medidos de S10, de 6 cuadros cada uno, después de uno sin medir. */
export const DISPAROS_S10 = 5;

/** Vueltas medidas de S11 (como S1), después de una sin medir; cada una con un documento abierto nuevo. */
export const VUELTAS_S11 = 5;

/** Vueltas medidas de S12 (como S6), después de una sin medir. */
export const VUELTAS_S12 = 5;

/** Lo que mide S12 (I4b): entrar a Simular con la escena de S6 repartida en hojas, en la 1.ª. */
export interface MuestrasS12 {
  /** Cada entrada, con el desglose de S1 (R4 incluye unir las hojas). */
  vueltas: MuestraS1[];
  /** Unir las hojas (`hojasUnidas`) solo, la mediana de 100 (informa, ms). */
  unir: number;
  /** Componentes de cada hoja. */
  porHoja: number[];
  cables: number;
}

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

/** La fila S12 de una corrida, juzgada con el tope de la netbook. */
export function filasS12(m: MuestrasS12): FilaEvaluada[] {
  const xs = m.vueltas.map((x) => x.total);
  const tope = TOPES_INTERFAZ_NETBOOK.S12;
  return [
    {
      id: "S12",
      escenario: `Entrar a Simular, potencia 2000 en ${e(m.porHoja.length)} hojas, al 31 %, hasta nítido`,
      medida: `máx. / mediana de ${xs.length}`,
      tope: `≤ ${e(tope)} ms (máx.)`,
      valor: `${v(maximo(xs))} / ${v(mediana(xs))} ms`,
      resultado: xs.length > 0 && maximo(xs) <= tope ? "pasa" : "no pasa",
    },
  ];
}

/** Prefijo de la nota del desglose de S12 (lo lee `tests/bench/compararB.mjs`, como el de S6). */
export const NOTA_DESGLOSE_S12 = "S12, desglose (máx. de cada parte, ms):";

/** Las notas de S12 para debajo de la tabla. */
export function notasS12(m: MuestrasS12): string[] {
  const parte = (k: keyof MuestraS1) => v(maximo(m.vueltas.map((x) => x[k])));
  return [
    `S12: la escena de S6 en ${e(m.porHoja.length)} hojas de ${m.porHoja.map(e).join(", ")} componentes (celdas enteras; ${e(m.cables)} cables en total), desde la Hoja 1: una sola simulación de todas las hojas, y se dibuja la que se ve. Unir las hojas (informa): mediana ${v(m.unir)} ms. Con una vuelta de calentamiento sin medir.`,
    `${NOTA_DESGLOSE_S12} R4 ${parte("r4")} · netlist ${parte("netlist")} · iniciar ${parte("iniciar")} · cuadro ${parte("cuadro")} (${e(maximo(m.vueltas.map((x) => x.cuadros)))} cuadros como máximo).`,
    "Los topes de la PC y el juicio de S12 (la regla de S6 y S12 ≤ 1,5 × S6) los aplica tests/bench/probar-webview2.mjs --interfaz.",
  ];
}

// ── S13 y S14 (I5b2, docs/plan-I5b.md §16, fijado antes de medir) ─────────
// En la ventana real (las B y las S usan lienzos fuera de pantalla y no ven
// las reglas): la escena de 2000 + cables en el lienzo, 120 cuadros de pan y
// 120 de zoom (mitad acercando, mitad alejando), con 3 `pointermove` por
// cuadro. S13: ms de redibujar las dos reglas en cada cuadro; decide la
// mediana ≤ 1 ms en la PC, el máximo informa (la netbook se mira en C1).
// S14: actualizaciones de la barra de estado por cuadro, máximo ≤ 1.

/** Cuadros de pan medidos de S13 (y otros tantos de zoom). */
export const CUADROS_S13 = 120;

/** `pointermove` por cuadro durante S13 (para S14). */
export const PUNTEROS_S14 = 3;

/** Tope de S13 en la PC: mediana de ms por cuadro (decide). */
export const TOPE_S13_PC = 1;

/** Tope de S14: actualizaciones de la barra de estado en un cuadro (máx.). */
export const TOPE_S14 = 1;

/** Lo que miden S13 y S14 en la ventana real. */
export interface MuestrasS13 {
  /** ms de redibujar las reglas en cada cuadro (0 si ese cuadro no las redibujó). */
  reglas: number[];
  /** Actualizaciones de la barra de estado en cada cuadro. */
  estado: number[];
  /** Cuadros en que se redibujaron las reglas. */
  dibujos: number;
  /** Tamaño del lienzo real (px CSS). */
  ancho: number;
  alto: number;
  componentes: number;
  cables: number;
}

const dosDecimales = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const d = (n: number) => dosDecimales.format(n);

/** Las filas S13 y S14 de una corrida. */
export function filasS13(m: MuestrasS13): FilaEvaluada[] {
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
