// Circuito de los sistemas por fuente (§0 de docs/plan-fase6c.md; C1 de la
// fase 6c, docs/plan-C1-fase6c.md), la base `sistemas` de `npm run circuito`:
// armado solo con comandos, como `biblioteca2.ts`. Es apoyo de los tests: el
// código de la app no lo usa. Base limpia (D-C1-1 B): entra a Simular sin
// avisos (al editar, R7 por el 2N de T2 y el PE de G2, sin usar); las fallas del §0 (lámpara entre G2 y N, B1 sin BU, motor de
// continua en T1) las suma `sistemas.test.ts` sobre esta hoja.
//
// - Potencia, a la izquierda: trifásica → Q1 → primario de T2; el secundario
//   → contactos principales de K1 → M1. Todo en cables rectos.
// - Mando en 24 V de continua: la Fase «L1» y el «N» alimentan a G2
//   (espejada: +V a la derecha). +V → BN de B1 (PNP) → BK → A1 de K1; de +V,
//   con una T, al 11 de S1 (final conmutado): su 14 (NA) llega a A1 de K1 y
//   su 12 (NC), a H1. El común baja de −V por x = 10 y vuelve por abajo hasta
//   H1; BU de B1 y A2 de K1 llegan con una T.
// - Etiquetas, codos fijos y `prepararCable` contra la hoja de ese momento:
//   si W no dejaría un cable, el armado tira.

import { indexarHoja } from "../model/cables";
import { CambiarEtiqueta, cablear, colocar } from "../model/comandos";
import { crearDocumento, type Documento, type Extremo } from "../model/documento";
import { Historial } from "../model/historial";
import { consultaHoja, prepararCable } from "../model/trazado";
import { buscarSimbolo } from "../symbols";

/** Metadatos fijos: el mismo documento en cada armado (también para el archivo congelado). */
export const META_SISTEMAS = { titulo: "Circuito de los sistemas", autor: "", fecha: "2026-12-14" } as const;

/** Ids de los componentes, por su papel en el circuito. */
export interface ComponentesSistemas {
  trifasica: string;
  q1: string;
  t2: string;
  k1Principal: string;
  m1: string;
  fase: string;
  neutro: string;
  g2: string;
  b1: string;
  k1Bobina: string;
  s1: string;
  h1: string;
}

export interface Sistemas {
  doc: Documento;
  historial: Historial;
  comp: ComponentesSistemas;
}

export function sistemas(): Sistemas {
  const doc = crearDocumento({ ...META_SISTEMAS });
  const historial = new Historial(doc);

  const poner = (tipo: string, x: number, y: number, etiqueta: string | null, espejado = false): string => {
    const def = buscarSimbolo(tipo);
    if (!def) throw new Error(`Sistemas: no existe el símbolo "${tipo}".`);
    const cmd = colocar(doc, { tipo, x, y, rot: 0, espejado, etiqueta: def.etiquetaInicial ?? "", params: {} });
    historial.ejecutar(cmd);
    if (etiqueta !== null) historial.ejecutar(new CambiarEtiqueta(cmd.id, etiqueta));
    return cmd.id;
  };

  // Potencia.
  const trifasica = poner("fuente.trifasica", 0, 0, null);
  const q1 = poner("proteccion.termomagnetica_tripolar", 0, 6, "Q1");
  const t2 = poner("transformador.trifasico", 0, 13, "T2");
  const k1Principal = poner("contactor.principal", -1, 20, "K1");
  const m1 = poner("motor.trifasico", -1, 26, "M1");
  // Mando en 24 V de continua.
  const fase = poner("fuente.fase", 18, 0, "L1");
  const neutro = poner("fuente.neutro", 14, 0, null);
  const g2 = poner("fuente.conmutada", 16, 6, "G2", true);
  const b1 = poner("sensor.inductivo", 16, 14, "B1");
  const k1Bobina = poner("contactor.bobina", 17, 24, "K1");
  const s1 = poner("mando.final_conmutado", 30, 14, "S1");
  const h1 = poner("senalizacion.lampara", 31, 24, "H1");

  const tender = (desde: Extremo, hasta: Extremo, codos: [number, number][] = []): string => {
    const hoja = doc.hojas[0]!;
    const indice = indexarHoja(hoja);
    const { problemas } = prepararCable(indice, consultaHoja(hoja, indice), { desde, hasta, codos });
    if (problemas.length > 0) {
      throw new Error(`Sistemas: W no dejaría el cable ${JSON.stringify({ desde, hasta, codos })}: ${problemas.map((p) => p.mensaje).join(" ")}`);
    }
    const cmd = cablear(doc, { desde, hasta, codos });
    historial.ejecutar(cmd);
    return cmd.id;
  };
  const borne = (comp: string, nombre: string): Extremo => ({ tipo: "borne", comp, borne: nombre });
  const enCable = (cable: string, x: number, y: number): Extremo => ({ tipo: "cable", cable, x, y });

  // Potencia: L1, L2 y L3 en orden hasta U, V y W.
  for (const [i, uvw] of ["U", "V", "W"].entries()) {
    const entrada = String(2 * i + 1);
    const salida = String(2 * i + 2);
    tender(borne(trifasica, `L${i + 1}`), borne(q1, entrada));
    tender(borne(q1, salida), borne(t2, `1${uvw}`));
    tender(borne(t2, `2${uvw}`), borne(k1Principal, entrada));
    tender(borne(k1Principal, salida), borne(m1, uvw));
  }
  // Entrada de G2.
  tender(borne(fase, "L"), borne(g2, "L"));
  tender(borne(neutro, "N"), borne(g2, "N"), [
    [14, 2],
    [16, 2],
  ]);
  // 24 V: +V → B1 → K1; con una T, al 11 de S1.
  const wMas = tender(borne(g2, "+V"), borne(b1, "BN"));
  const wK1 = tender(borne(b1, "BK"), borne(k1Bobina, "A1"));
  tender(enCable(wMas, 17, 10), borne(s1, "11"), [[30, 10]]);
  tender(borne(s1, "14"), enCable(wK1, 17, 20), [[29, 20]]);
  tender(borne(s1, "12"), borne(h1, "X1"));
  // Común: −V baja por x = 10 hasta X2 de H1; BU de B1 y A2 de K1 llegan con una T.
  const wComun = tender(borne(g2, "-V"), borne(h1, "X2"), [
    [15, 10],
    [10, 10],
    [10, 30],
    [31, 30],
  ]);
  tender(borne(b1, "BU"), enCable(wComun, 10, 18), [[15, 18]]);
  tender(borne(k1Bobina, "A2"), enCable(wComun, 17, 30));

  const comp: ComponentesSistemas = { trifasica, q1, t2, k1Principal, m1, fase, neutro, g2, b1, k1Bobina, s1, h1 };
  return { doc, historial, comp };
}
