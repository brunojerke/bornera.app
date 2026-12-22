// Las filas G1 a G4 (y G5, G6 y G7, las previas de T65, T65b y T66, G8, el resaltado de T68, y G9, el tiempo de los KT de T69) de «Probar la fase Interfaz» (T62; topes en
// docs/plan-fase-dibujo.md §4): la escena G con y sin dibujos, en el mismo exe
// y la misma corrida; deciden las medianas. Van en el trozo de medirDibujos.ts,
// fuera del JS de arranque. Puro, sin DOM: lo prueban los tests en Node.

import type { FilaEvaluada } from "./fase3b";

/** ms de cada vuelta, con y sin dibujos. */
export interface ParG {
  con: number[];
  sin: number[];
}

/** G2, desde T64: el clic en un símbolo (a), en un dibujo (b) y en el vacío (c), los mismos puntos con y sin dibujos. */
export const IDS_G2 = ["G2a", "G2b", "G2c"] as const;
/** G5 (T65): un cuadro trazando una línea (a) o un rectángulo (b), con y sin la previa, sobre la escena con dibujos. */
export const IDS_G5 = ["G5a", "G5b"] as const;
/** G6 (T65b): un cuadro estirando una línea (a) o un rectángulo (b), contra uno con el mismo dibujo elegido y quieto. */
export const IDS_G6 = ["G6a", "G6b"] as const;
/** G7 (T66): un cuadro por tecla escribiendo un texto de 200 caracteres y 10 líneas, contra uno sin texto en edición. */
export const IDS_G7 = ["G7"] as const;
/** G8 (T68): un cuadro con los 500 dibujos elegidos, un tercio a rayas, contra el mismo con todos continuos. */
export const IDS_G8 = ["G8"] as const;
/** G9 (T69): la escena X (200 KT) hasta nítido, con y sin el tiempo de los KT: rehacer la vista (a) y la primera visita, de cero (b). */
export const IDS_G9 = ["G9a", "G9b"] as const;
export const IDS_G = ["G1", ...IDS_G2, "G3a", "G3b", "G4a", "G4b", ...IDS_G5, ...IDS_G6, ...IDS_G7, ...IDS_G8, ...IDS_G9] as const;
export type IdG = (typeof IDS_G)[number];

/** Con − sin ≤ máx(1 ms, `parte` × sin); y con ≤ el tope de la netbook (null: sin tope propio). */
export const TOPES_G: Record<IdG, { parte: number; netbook: number | null }> = {
  G1: { parte: 0.25, netbook: 300 },
  G2a: { parte: 0, netbook: 5 },
  G2b: { parte: 0, netbook: 5 },
  G2c: { parte: 0, netbook: 5 },
  G3a: { parte: 0.15, netbook: 1000 },
  G3b: { parte: 0.15, netbook: 3000 },
  G4a: { parte: 0, netbook: null },
  G4b: { parte: 0, netbook: null },
  G5a: { parte: 0, netbook: null },
  G5b: { parte: 0, netbook: null },
  G6a: { parte: 0, netbook: null },
  G6b: { parte: 0, netbook: null },
  G7: { parte: 0, netbook: null },
  G8: { parte: 0, netbook: null },
  G9a: { parte: 0.25, netbook: null },
  G9b: { parte: 0.25, netbook: null },
};

/** Vueltas medidas, después de una sin medir. */
export const VUELTAS_G = { G1: 10, G2: 20, G3: 5, G4: 10, G5: 40, G6: 40, G7: 40, G8: 20, G9: 20, arranque: 3, frio: 3 } as const;
/** Clics de cada vuelta de G2: el valor es el de un clic. */
export const CLICS_G2 = 20;

export interface MuestrasG {
  tiempos: Record<IdG, ParG>;
  /** G1 desde cero, con los mosaicos y el caché de textos sueltos (informa). */
  frio: ParG;
  /** G1 de la escena sin dibujos, con y sin el marco y su rótulo (T68, informa). */
  marco: ParG;
  /** T69 (informa): los 200 KT a la vista, G9a y G9b; los que tocan la vista de X; y todos empezando a contar juntos. */
  kt: { todos: Record<(typeof IDS_G9)[number], ParG>; enVista: number; arranque: { maximo: number; cuadros: number }[] };
  /** La netlist con y sin dibujos es la misma: las hojas unidas y la 1.ª sola (aj. 3). */
  netlistIgual: boolean;
  componentes: number;
  cables: number;
  dibujos: number;
  /** Dibujos que tocan la vista de G1. */
  enVista: number;
  /** El clic más largo de cada fila de G2, de a uno (informa). */
  maximos: Record<(typeof IDS_G2 | typeof IDS_G5 | typeof IDS_G6 | typeof IDS_G7 | typeof IDS_G8)[number], { con: number; sin: number }>;
}

const ESCENARIOS: Record<IdG, string> = {
  G1: "Escena G al 31 %: rehacer la vista hasta nítido",
  G2a: "Escena G: clic en un símbolo",
  G2b: "Escena G: clic en un dibujo",
  G2c: "Escena G: clic en el vacío",
  G3a: "Escena G: guardar",
  G3b: "Escena G: abrir hasta el primer cuadro",
  G4a: "Escena G: armar la netlist",
  G4b: "Escena G: entrar a Simular, sin dibujar",
  G5a: "Escena G al 31 %: un cuadro trazando una línea",
  G5b: "Escena G al 31 %: un cuadro trazando un rectángulo",
  G6a: "Escena G al 31 %: un cuadro estirando una línea",
  G6b: "Escena G al 31 %: un cuadro estirando un rectángulo",
  G7: "Escena G al 31 %: un cuadro por tecla, texto de 200 caracteres y 10 líneas",
  G8: "Escena G al 31 %: un cuadro con los 500 dibujos elegidos",
  G9a: "Escena X (200 KT) al 31 %: rehacer la vista hasta nítido",
  G9b: "Escena X (200 KT) al 31 %: primera visita, desde cero",
};

const entero = new Intl.NumberFormat("es-AR", { useGrouping: false });
const dosDecimales = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false });
const v = (n: number) => dosDecimales.format(n);

/** Las filas de una corrida, con el tope de la netbook. Con la netlist distinta, G4 no pasa aunque el tiempo pase. */
export function filasG(m: MuestrasG, mediana: (xs: readonly number[]) => number): FilaEvaluada[] {
  return IDS_G.map((id) => {
    const { con, sin } = m.tiempos[id];
    const { parte, netbook } = TOPES_G[id];
    const [a, b] = [mediana(con), mediana(sin)];
    const limite = Math.max(1, parte * b);
    const previa = /^G[5-9]/.test(id);
    const bien = con.length > 0 && a - b <= limite && (netbook === null || a <= netbook) && (m.netlistIgual || !id.startsWith("G4"));
    return {
      id,
      escenario: ESCENARIOS[id],
      medida: `mediana con / sin ${id === "G8" ? "rayas" : id.startsWith("G9") ? "tiempo" : previa ? "previa" : "dibujos"}, de ${con.length}`,
      tope: `con − sin ≤ ${parte > 0 ? `máx(1 ms, ${entero.format(parte * 100)} %)` : "1 ms"}${previa ? "" : netbook === null ? "; misma netlist" : `; con ≤ ${entero.format(netbook)} ms`}`,
      valor: `${v(a)} / ${v(b)} ms`,
      resultado: bien ? "pasa" : "no pasa",
    };
  });
}

export function notasG(m: MuestrasG, mediana: (xs: readonly number[]) => number): string[] {
  return [
    `G: ${m.componentes} componentes + ${m.cables} cables + ${m.dibujos} dibujos (${m.enVista} en la vista de G1), con marco y rótulo en las 4 hojas; «sin» va sin dibujos y sin marco, intercalados.`,
    `G1, el marco y el rótulo solos (informa): ${v(mediana(m.marco.con))} con / ${v(mediana(m.marco.sin))} sin.`,
    `G1 desde cero, sin mosaicos ni caché de textos (informa): ${v(mediana(m.frio.con))} con / ${v(mediana(m.frio.sin))} sin.`,
    `G2, el clic más largo, con / sin (informa): ${IDS_G2.map((id) => `${id} ${v(m.maximos[id].con)} / ${v(m.maximos[id].sin)}`).join(" · ")}.`,
    `G5, el cuadro más largo, con / sin previa (informa): ${IDS_G5.map((id) => `${id} ${v(m.maximos[id].con)} / ${v(m.maximos[id].sin)}`).join(" · ")}.`,
    `G6, el cuadro más largo, con / sin previa (informa): ${IDS_G6.map((id) => `${id} ${v(m.maximos[id].con)} / ${v(m.maximos[id].sin)}`).join(" · ")}.`,
    `G7, el cuadro más largo, con / sin texto en edición (informa): ${IDS_G7.map((id) => `${id} ${v(m.maximos[id].con)} / ${v(m.maximos[id].sin)}`).join(" · ")}.`,
    `G8, el cuadro más largo, a rayas / continuo (informa): ${IDS_G8.map((id) => `${id} ${v(m.maximos[id].con)} / ${v(m.maximos[id].sin)}`).join(" · ")}.`,
    `G9: ${m.kt.enVista} KT tocan la vista. Con los 200 a la vista y sin cables, con / sin tiempo (informa): ${IDS_G9.map((id) => `${id} ${v(mediana(m.kt.todos[id].con))} / ${v(mediana(m.kt.todos[id].sin))}`).join(" · ")}.`,
    `Los 200 KT de X empiezan a contar juntos (informa): cuadro más largo ${v(mediana(m.kt.arranque.map((a) => a.maximo)))} ms, nítido en ${entero.format(mediana(m.kt.arranque.map((a) => a.cuadros)))} cuadros.`,
    `G4: la netlist con y sin dibujos ${m.netlistIgual ? "es idéntica" : "NO es idéntica (MAL)"}.`,
  ];
}
