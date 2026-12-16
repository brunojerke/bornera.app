// Circuito de los temporizadores (§0 de docs/plan-fase-temporizadores.md; C1
// de la fase, docs/plan-C1-temporizadores.md), la base `temporizadores` de
// `npm run circuito`: armado solo con comandos, como `sistemas.ts`. Es apoyo
// de los tests: el código de la app no lo usa. Un arranque estrella-triángulo
// con KT1 a la conexión y KT2 a la desconexión (D-C1-1 A: en paralelo con KM1,
// apaga H1 5 s después de S0). Los dos KT, con el tiempo de colocar (5 s).
//
// - Mando, a la izquierda: Fase «L1» → 95-96 de F1 → S0 → S1, con el 13-14 de
//   KM1 en paralelo (retención). De S1 baja a KM1 y, con una T, sale a la
//   derecha (y 21) a KT1, KT2 y al 15 del contacto de KT1: su 16 (NC) → 21-22
//   de KM2 → KM3 (estrella); su 18 (NA) → 21-22 de KM3 → KM2 (triángulo). H1
//   sale con una T del cable 96–S0 (y 8) por el 15-18 de KT2: queda encendida
//   5 s después de que cae KM1. Cada bobina y H1 bajan a su Neutro «N».
// - Potencia, a la derecha: trifásica → Q1 (guardamotor) → KM1 → F1 (térmico)
//   → U1, V1 y W1 de M1 (6 bornes). KM2 toma L1, L2 y L3 con una T de los
//   cables KM1–F1 y las lleva a W2, U2 y V2 (triángulo: U1-W2, V1-U2, W1-V2).
//   U2, V2 y W2 bajan derecho a KM3, que las une en sus 2, 4 y 6 (estrella).
// - Etiquetas, codos fijos y `prepararCable` contra la hoja de ese momento:
//   si W no dejaría un cable, el armado tira.

import { indexarHoja } from "../model/cables";
import { CambiarEtiqueta, cablear, colocar } from "../model/comandos";
import { crearDocumento, type Documento, type Extremo } from "../model/documento";
import { Historial } from "../model/historial";
import { consultaHoja, prepararCable } from "../model/trazado";
import { buscarSimbolo, paramsIniciales, type Rotacion } from "../symbols";

/** Metadatos fijos: el mismo documento en cada armado (también para el archivo congelado). */
export const META_TEMPORIZADORES = { titulo: "Arranque estrella-triángulo con temporizadores", autor: "", fecha: "2026-12-16" } as const;

/** Ids de los componentes, por su papel en el circuito. */
export interface ComponentesTemporizadores {
  fase: string;
  /** 95-96 del térmico F1, en el mando. */
  f1Contacto: string;
  s0: string;
  s1: string;
  km1Auxiliar: string;
  km1Bobina: string;
  kt1Bobina: string;
  kt2Bobina: string;
  kt1Contacto: string;
  /** 21-22 de KM2, en la rama de KM3. */
  km2AuxiliarNC: string;
  km3Bobina: string;
  /** 21-22 de KM3, en la rama de KM2. */
  km3AuxiliarNC: string;
  km2Bobina: string;
  kt2Contacto: string;
  h1: string;
  trifasica: string;
  q1: string;
  km1Principal: string;
  f1: string;
  m1: string;
  km2Principal: string;
  km3Principal: string;
}

export interface Temporizadores {
  doc: Documento;
  historial: Historial;
  comp: ComponentesTemporizadores;
}

export function temporizadores(): Temporizadores {
  const doc = crearDocumento({ ...META_TEMPORIZADORES });
  const historial = new Historial(doc);

  const poner = (tipo: string, x: number, y: number, etiqueta: string | null, rot: Rotacion = 0): string => {
    const def = buscarSimbolo(tipo);
    if (!def) throw new Error(`Temporizadores: no existe el símbolo "${tipo}".`);
    const cmd = colocar(doc, { tipo, x, y, rot, espejado: false, etiqueta: def.etiquetaInicial ?? "", params: paramsIniciales(def) });
    historial.ejecutar(cmd);
    if (etiqueta !== null) historial.ejecutar(new CambiarEtiqueta(cmd.id, etiqueta));
    return cmd.id;
  };

  // Mando.
  const fase = poner("fuente.fase", 0, 0, "L1");
  const f1Contacto = poner("termico.contacto_nc", 0, 5, "F1");
  const s0 = poner("pulsador.nc", 0, 11, "S0");
  const s1 = poner("pulsador.na", 0, 17, "S1");
  const km1Auxiliar = poner("contactor.auxiliar_na", 6, 17, "KM1");
  const km1Bobina = poner("contactor.bobina", 0, 40, "KM1");
  const kt1Bobina = poner("kt.bobina_conexion", 10, 40, "KT1");
  const kt2Bobina = poner("kt.bobina_desconexion", 16, 40, "KT2");
  // 15 en (26, 23), 18 (NA) en (25, 27) y 16 (NC) en (27, 27).
  const kt1Contacto = poner("kt.conmutado_conexion", 26, 25, "KT1");
  const km3AuxiliarNC = poner("contactor.auxiliar_nc", 25, 31, "KM3");
  const km2Bobina = poner("contactor.bobina", 25, 40, "KM2");
  const km2AuxiliarNC = poner("contactor.auxiliar_nc", 34, 31, "KM2");
  const km3Bobina = poner("contactor.bobina", 34, 40, "KM3");
  // 15 en (42, 10) y 18 en (41, 14).
  const kt2Contacto = poner("kt.conmutado_desconexion", 42, 12, "KT2");
  const h1 = poner("senalizacion.lampara", 41, 40, "H1");
  const neutros = [0, 10, 16, 25, 34, 41].map((x) => poner("fuente.neutro", x, 46, null, 180));

  // Potencia: polos en x 58, 60 y 62.
  const trifasica = poner("fuente.trifasica", 60, 0, null);
  const q1 = poner("proteccion.guardamotor", 60, 8, "Q1");
  const km1Principal = poner("contactor.principal", 60, 16, "KM1");
  const f1 = poner("proteccion.termico", 60, 26, "F1");
  const m1 = poner("motor.estrella_triangulo", 60, 36, "M1");
  const km2Principal = poner("contactor.principal", 70, 26, "KM2");
  const km3Principal = poner("contactor.principal", 60, 52, "KM3");

  const tender = (desde: Extremo, hasta: Extremo, codos: [number, number][] = []): string => {
    const hoja = doc.hojas[0]!;
    const indice = indexarHoja(hoja);
    const { problemas } = prepararCable(indice, consultaHoja(hoja, indice), { desde, hasta, codos });
    if (problemas.length > 0) {
      throw new Error(`Temporizadores: W no dejaría el cable ${JSON.stringify({ desde, hasta, codos })}: ${problemas.map((p) => p.mensaje).join(" ")}`);
    }
    const cmd = cablear(doc, { desde, hasta, codos });
    historial.ejecutar(cmd);
    return cmd.id;
  };
  const borne = (comp: string, nombre: string): Extremo => ({ tipo: "borne", comp, borne: nombre });
  const enCable = (cable: string, x: number, y: number): Extremo => ({ tipo: "cable", cable, x, y });

  // Mando: L1, 95-96, S0 y S1 con la retención de KM1.
  tender(borne(fase, "L"), borne(f1Contacto, "95"));
  const w96 = tender(borne(f1Contacto, "96"), borne(s0, "11"));
  const wS0 = tender(borne(s0, "12"), borne(s1, "13"));
  tender(enCable(wS0, 0, 14), borne(km1Auxiliar, "13"), [[6, 14]]);
  const wS1 = tender(borne(s1, "14"), borne(km1Bobina, "A1"));
  tender(borne(km1Auxiliar, "14"), enCable(wS1, 0, 20), [[6, 20]]);
  // De S1, a la derecha por y 21: KT1, KT2 y el 15 de KT1.
  const wDerecha = tender(enCable(wS1, 0, 21), borne(kt1Contacto, "15"), [[26, 21]]);
  tender(enCable(wDerecha, 10, 21), borne(kt1Bobina, "A1"));
  tender(enCable(wDerecha, 16, 21), borne(kt2Bobina, "A1"));
  // 18 (NA) → 21-22 de KM3 → KM2; 16 (NC) → 21-22 de KM2 → KM3.
  tender(borne(kt1Contacto, "18"), borne(km3AuxiliarNC, "21"));
  tender(borne(km3AuxiliarNC, "22"), borne(km2Bobina, "A1"));
  tender(borne(kt1Contacto, "16"), borne(km2AuxiliarNC, "21"), [
    [27, 28],
    [34, 28],
  ]);
  tender(borne(km2AuxiliarNC, "22"), borne(km3Bobina, "A1"));
  // H1: del cable 96–S0 por el 15-18 de KT2.
  tender(enCable(w96, 0, 8), borne(kt2Contacto, "15"), [[42, 8]]);
  tender(borne(kt2Contacto, "18"), borne(h1, "X1"));
  // Cada bobina y H1 a su Neutro.
  [km1Bobina, kt1Bobina, kt2Bobina, km2Bobina, km3Bobina].forEach((b, i) => tender(borne(b, "A2"), borne(neutros[i]!, "N")));
  tender(borne(h1, "X2"), borne(neutros[5]!, "N"));

  // Potencia: trifásica → Q1 → KM1 → F1 → U1, V1 y W1.
  for (const [l, entrada] of [
    ["L1", "1"],
    ["L2", "3"],
    ["L3", "5"],
  ] as const)
    tender(borne(trifasica, l), borne(q1, entrada));
  for (const [entrada, salida] of [
    ["1", "2"],
    ["3", "4"],
    ["5", "6"],
  ] as const)
    tender(borne(q1, salida), borne(km1Principal, entrada));
  const kf = (["2", "4", "6"] as const).map((salida, i) => tender(borne(km1Principal, salida), borne(f1, String(2 * i + 1))));
  (["U1", "V1", "W1"] as const).forEach((uvw, i) => tender(borne(f1, String(2 * i + 2)), borne(m1, uvw)));
  // Entradas de KM2: una T por fase, cada una a su altura (y 20, 21 y 22).
  tender(enCable(kf[0]!, 58, 20), borne(km2Principal, "1"), [[68, 20]]);
  tender(enCable(kf[1]!, 60, 21), borne(km2Principal, "3"), [[70, 21]]);
  tender(enCable(kf[2]!, 62, 22), borne(km2Principal, "5"), [[72, 22]]);
  // U2, V2 y W2 bajan derecho a KM3.
  const u2 = tender(borne(m1, "U2"), borne(km3Principal, "1"));
  const v2 = tender(borne(m1, "V2"), borne(km3Principal, "3"));
  const w2 = tender(borne(m1, "W2"), borne(km3Principal, "5"));
  // Salidas de KM2, en triángulo: L1 (2) a W2, L2 (4) a U2 y L3 (6) a V2.
  tender(borne(km2Principal, "2"), enCable(w2, 62, 42), [[68, 42]]);
  tender(borne(km2Principal, "4"), enCable(u2, 58, 44), [[70, 44]]);
  tender(borne(km2Principal, "6"), enCable(v2, 60, 46), [[72, 46]]);
  // Estrella: KM3 une sus 2, 4 y 6.
  const puente = tender(borne(km3Principal, "2"), borne(km3Principal, "6"), [
    [58, 56],
    [62, 56],
  ]);
  tender(borne(km3Principal, "4"), enCable(puente, 60, 56));

  const comp: ComponentesTemporizadores = {
    fase,
    f1Contacto,
    s0,
    s1,
    km1Auxiliar,
    km1Bobina,
    kt1Bobina,
    kt2Bobina,
    kt1Contacto,
    km2AuxiliarNC,
    km3Bobina,
    km3AuxiliarNC,
    km2Bobina,
    kt2Contacto,
    h1,
    trifasica,
    q1,
    km1Principal,
    f1,
    m1,
    km2Principal,
    km3Principal,
  };
  return { doc, historial, comp };
}
