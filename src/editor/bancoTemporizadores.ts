// Escena X del banco de la fase Temporizadores (T54; docs/plan-T54.md §4). Hoy
// sin temporizadores: cada celda es S1 → bobina K1; NA 13-14 de K1 → bobina
// K2; NA de K2 → lámpara H1. Desde T55, K1 pasa a ser el KT y su 13-14 el
// 15-18 temporizado; T59 la usa para R12 con una cuenta y con 100.
//
// Cada rama es una columna, como `armar` de `core/circuitos/sim.ts`: Fase «L»
// arriba, dos elementos cada 6 unidades y un Neutro «N» abajo, con cables
// rectos de borne a borne (W los deja: lo prueba bancoTemporizadores.test.ts).
// Las celdas no se tocan entre sí.
//
// No importa nada al ejecutarse (solo tipos): va en el trozo de «Medir reposo
// (R12)», que se baja con `import()`. Un módulo compartido partiría los trozos
// de arranque (C2a de la fase 6c). Se arma de cero, sin comandos.

import type { Cable, Componente, Documento } from "../core/model/documento";

/** Celdas de la X grande. */
export const CELDAS_X = 200;
/** Celdas por fila y separación entre celdas (unidades de grilla). */
const POR_FILA = 10;
const PASO = { dx: 32, dy: 24 };
/** Separación entre columnas de una celda. */
const DX = 10;

/** Un elemento de dos bornes: tipo, etiqueta y sus bornes de arriba y de abajo. */
type Elemento = [tipo: string, etiqueta: string, arriba: string, abajo: string];

export interface EscenaX {
  doc: Documento;
  /** Los S1 de cada celda, en orden. */
  s1: string[];
}

/** La escena X con `celdas` celdas. Siempre la misma: sin azar. */
export function escenaX(celdas: number = CELDAS_X): EscenaX {
  const componentes: Componente[] = [];
  const cables: Cable[] = [];
  const s1: string[] = [];
  const poner = (tipo: string, x: number, y: number, etiqueta: string, rot: 0 | 180 = 0): string => {
    const id = `c${componentes.length + 1}`;
    componentes.push({ id, tipo, x, y, rot, espejado: false, etiqueta, params: {} });
    return id;
  };
  const unir = (a: string, ba: string, b: string, bb: string) => {
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: a, borne: ba }, hasta: { tipo: "borne", comp: b, borne: bb }, codos: [] });
  };
  for (let k = 0; k < celdas; k++) {
    const ox = (k % POR_FILA) * PASO.dx;
    const oy = Math.floor(k / POR_FILA) * PASO.dy;
    const ka = `K${2 * k + 1}`;
    const kb = `K${2 * k + 2}`;
    const columnas: Elemento[][] = [
      [
        ["pulsador.na", `S${k + 1}`, "13", "14"],
        ["contactor.bobina", ka, "A1", "A2"],
      ],
      [
        ["contactor.auxiliar_na", ka, "13", "14"],
        ["contactor.bobina", kb, "A1", "A2"],
      ],
      [
        ["contactor.auxiliar_na", kb, "13", "14"],
        ["senalizacion.lampara", `H${k + 1}`, "X1", "X2"],
      ],
    ];
    columnas.forEach((col, i) => {
      const x = ox + i * DX;
      const fase = poner("fuente.fase", x, oy, "L");
      const [a, b] = col.map(([tipo, etiqueta], j) => poner(tipo, x, oy + 5 + 6 * j, etiqueta)) as [string, string];
      const neutro = poner("fuente.neutro", x, oy + 6 * col.length + 4, "N", 180);
      unir(fase, "L", a, col[0]![2]);
      unir(a, col[0]![3], b, col[1]![2]);
      unir(b, col[1]![3], neutro, "N");
      if (i === 0) s1.push(a);
    });
  }
  const doc: Documento = {
    formato: "bornera",
    version: 1,
    meta: { titulo: "Banco de temporizadores (X)", autor: "", fecha: "2026-12-15" },
    contadores: { c: componentes.length + 1, w: cables.length + 1 },
    hojas: [{ nombre: "Hoja 1", componentes, cables }],
  };
  return { doc, s1 };
}
