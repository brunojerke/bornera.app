// Escena X del banco de la fase Temporizadores (T54; docs/plan-T54.md §4). Con
// temporizadores desde T56 (docs/plan-T56.md §6): cada celda es S1 → bobina
// KT1 (5 s; a la conexión en las celdas pares y a la desconexión en las
// impares, mitad de cada tipo); su 15-18 → bobina K1; NA 13-14 de K1 →
// lámpara H1. El 16 enciende otra lámpara (H2), así ningún borne queda suelto
// (R7). T56 la mide en `simular-node` (X1–X4); T59, para R12 con una cuenta y
// con 100.
//
// Cada rama es una columna, como `armar` de `core/circuitos/sim.ts`: Fase «L»
// arriba, los elementos cada 6 unidades y un Neutro «N» abajo, con cables
// rectos de borne a borne (W los deja: lo prueba bancoTemporizadores.test.ts).
// En la del 15-16-18, la K1 baja del 18 y la H2 del 16, cada una con su
// Neutro. Las celdas no se tocan entre sí.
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
/** El tiempo de los KT de la escena (s, como lo escribe Bruno). */
export const TIEMPO_X = "5";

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
  const poner = (tipo: string, x: number, y: number, etiqueta: string, rot: 0 | 180 = 0, params: Record<string, string> = {}): string => {
    const id = `c${componentes.length + 1}`;
    componentes.push({ id, tipo, x, y, rot, espejado: false, etiqueta, params });
    return id;
  };
  const unir = (a: string, ba: string, b: string, bb: string) => {
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: a, borne: ba }, hasta: { tipo: "borne", comp: b, borne: bb }, codos: [] });
  };
  /** Un elemento de dos bornes en (x, y) que cuelga del borne `desde` de `arriba` y baja a su Neutro. */
  const colgar = (arriba: string, desde: string, tipo: string, etiqueta: string, x: number, y: number, bornes: [string, string], params?: Record<string, string>): string => {
    const id = poner(tipo, x, y, etiqueta, 0, params);
    unir(arriba, desde, id, bornes[0]);
    unir(id, bornes[1], poner("fuente.neutro", x, y + 5, "N", 180), "N");
    return id;
  };
  for (let k = 0; k < celdas; k++) {
    const ox = (k % POR_FILA) * PASO.dx;
    const oy = Math.floor(k / POR_FILA) * PASO.dy;
    const kt = `KT${k + 1}`;
    const km = `K${k + 1}`;
    const conexion = k % 2 === 0;
    // La Fase de cada columna va antes que su primer elemento (el S1 de la celda 1 es c2, como en T54).
    // Columna 1: S1 → KT1.
    const f1 = poner("fuente.fase", ox, oy, "L");
    const s = poner("pulsador.na", ox, oy + 5, `S${k + 1}`);
    unir(f1, "L", s, "13");
    colgar(s, "14", conexion ? "kt.bobina_conexion" : "kt.bobina_desconexion", kt, ox, oy + 11, ["A1", "A2"], { tiempo: TIEMPO_X });
    s1.push(s);
    // Columna 2: el 15-16-18; del 18 (a la izquierda) la K1 y del 16 (a la derecha) la H2.
    const x2 = ox + DX;
    const f2 = poner("fuente.fase", x2, oy, "L");
    const c = poner(conexion ? "kt.conmutado_conexion" : "kt.conmutado_desconexion", x2, oy + 5, kt);
    unir(f2, "L", c, "15");
    colgar(c, "18", "contactor.bobina", km, x2 - 1, oy + 11, ["A1", "A2"]);
    colgar(c, "16", "senalizacion.lampara", `H${2 * k + 2}`, x2 + 1, oy + 11, ["X1", "X2"]);
    // Columna 3: NA de K1 → H1.
    const x3 = ox + 2 * DX;
    const f3 = poner("fuente.fase", x3, oy, "L");
    const a = poner("contactor.auxiliar_na", x3, oy + 5, km);
    unir(f3, "L", a, "13");
    colgar(a, "14", "senalizacion.lampara", `H${2 * k + 1}`, x3, oy + 11, ["X1", "X2"]);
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

/** Celdas de la escena FF (T60). */
export const CELDAS_FF = 200;

export interface EscenaFF {
  doc: Documento;
  /** Los S1 de cada celda, en orden. */
  s1: string[];
  /** Los térmicos F (el de potencia) de cada celda, en orden. */
  f: string[];
}

/**
 * Escena FF (T60, docs/plan-T60.md §4): falta de fase con retardo. Cada celda:
 * trifásica sin L3 → guardamotor Q → principal de K → térmico F → motor M;
 * mando Fase → 95-96 de F → S1 → bobina K → Neutro. Con S1, M queda en falta y cuenta
 * 10 s; al vencer dispara F (el más cercano) y su 95-96 hace caer K. La miden
 * `simular-node` (FF1–FF4, informan) y R12 (`falta`, con 1 celda). Sin azar.
 */
export function escenaFF(celdas: number = CELDAS_FF): EscenaFF {
  const componentes: Componente[] = [];
  const cables: Cable[] = [];
  const s1: string[] = [];
  const f: string[] = [];
  const poner = (tipo: string, x: number, y: number, etiqueta: string, rot: 0 | 180 = 0): string => {
    const id = `c${componentes.length + 1}`;
    componentes.push({ id, tipo, x, y, rot, espejado: false, etiqueta, params: {} });
    return id;
  };
  const unir = (a: string, ba: string, b: string, bb: string) => {
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: a, borne: ba }, hasta: { tipo: "borne", comp: b, borne: bb }, codos: [] });
  };
  // Cables rectos de borne a borne, como la X: la potencia en una columna y el mando, con su Fase «L» y su
  // Neutro, en otra.
  for (let k = 0; k < celdas; k++) {
    const ox = (k % POR_FILA) * 24;
    const oy = Math.floor(k / POR_FILA) * 40;
    const n = k + 1;
    const r = poner("fuente.trifasica", ox, oy, "");
    const q = poner("proteccion.guardamotor", ox, oy + 8, `Q${n}`);
    const km = poner("contactor.principal", ox, oy + 16, `K${n}`);
    const ft = poner("proteccion.termico", ox, oy + 24, `F${n}`);
    const m = poner("motor.trifasico", ox, oy + 32, `M${n}`);
    // L3 queda suelta: la fase que falta.
    unir(r, "L1", q, "1");
    unir(r, "L2", q, "3");
    for (const [a, b] of [[q, km], [km, ft]] as const) for (const p of [1, 3, 5]) unir(a, String(p + 1), b, String(p));
    ["U", "V", "W"].forEach((b, i) => unir(ft, String(2 * i + 2), m, b));
    const l = poner("fuente.fase", ox + 12, oy + 2, "L");
    const c95 = poner("termico.contacto_nc", ox + 12, oy + 8, `F${n}`);
    const s = poner("pulsador.na", ox + 12, oy + 14, `S${n}`);
    const kb = poner("contactor.bobina", ox + 12, oy + 20, `K${n}`);
    unir(l, "L", c95, "95");
    unir(c95, "96", s, "13");
    unir(s, "14", kb, "A1");
    unir(kb, "A2", poner("fuente.neutro", ox + 12, oy + 25, "N", 180), "N");
    s1.push(s);
    f.push(ft);
  }
  const doc: Documento = {
    formato: "bornera",
    version: 1,
    meta: { titulo: "Banco de falta de fase (FF)", autor: "", fecha: "2026-12-16" },
    contadores: { c: componentes.length + 1, w: cables.length + 1 },
    hojas: [{ nombre: "Hoja 1", componentes, cables }],
  };
  return { doc, s1, f };
}
