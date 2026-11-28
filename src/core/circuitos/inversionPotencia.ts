// Inversión de giro con potencia (fase 6, sección 0; T36): el circuito de
// aceptación de 6a, armado solo con comandos, como `inversion.ts`. Es apoyo
// de los tests: el código de la app no lo usa.
//
// - Mando: la inversión del cierre 3b (`inversion.ts`) corrida 12 hacia abajo,
//   con el fusible F1 y el 95-96 del térmico F2 entre la fase y S0. La fase es
//   «L1»: con la trifásica en la hoja, una Fase «L» avisaría (R10). El neutro
//   «N» es el de abajo, como en la 3b.
// - Potencia, a la derecha: trifásica → Q1 (termomagnética 3P) → K1 y K2
//   (principales) → F2 (térmico) → M1. K1 pasa L1, L2 y L3 derecho; K2 cruza
//   L1 y L3 (L1 a W, L3 a U): el otro sentido. Las entradas de K2 salen con
//   una T de los cables Q1–K1 y sus salidas llegan con una T a los de K1–F2.
// - Etiquetas, codos fijos y `prepararCable` contra la hoja de ese momento:
//   si W no dejaría un cable, el armado tira.
// - `inversionCorto()` (T45): la misma sin el enclavamiento (sin los NC de K1
//   y K2 en el mando; cada pulsador va directo a su bobina). Apretar S1 y S2
//   cierra K1 y K2: corto entre L1 y L3 en la potencia, que dispara Q1.
// - `inversionFases()` (T46): la de T36 con el relé de control de fases F3,
//   que mide L1, L2 y L3 después de Q1 (una T por fase, a la izquierda), y su
//   11-14 en el mando común, entre F1 y el 95-96 (el mando baja 6). Con las
//   fases bien gira en los dos sentidos; con L1 y L2 cruzadas a la entrada, F3
//   no acciona y nada arranca.

import { indexarHoja } from "../model/cables";
import { CambiarEtiqueta, cablear, colocar } from "../model/comandos";
import { crearDocumento, type Documento, type Extremo } from "../model/documento";
import { Historial } from "../model/historial";
import { consultaHoja, prepararCable } from "../model/trazado";
import { buscarSimbolo, type Rotacion } from "../symbols";

/** Metadatos fijos: el mismo documento en cada armado (también para el archivo congelado). */
export const META_INVERSION_POTENCIA = { titulo: "Inversión de giro con potencia", autor: "", fecha: "2026-11-25" } as const;
/** Los de la inversión sin enclavamiento (T45). */
export const META_INVERSION_CORTO = { titulo: "Inversión sin enclavamiento (corto)", autor: "", fecha: "2026-11-28" } as const;
/** Los de la inversión con relé de control de fases (T46). */
export const META_INVERSION_FASES = { titulo: "Inversión con relé de control de fases", autor: "", fecha: "2026-11-28" } as const;

/** Cuánto baja el mando respecto de `inversion.ts`: lugar para F1 y el 95-96. */
const DY = 12;
/** Rama de K2 del mando, como en `inversion.ts`. */
const DX = 21;

/** Ids de los componentes, por su papel en el circuito. */
export interface ComponentesInversionPotencia {
  fase: string;
  f1: string;
  /** 95-96 del térmico F2, en el mando. */
  f2Contacto: string;
  s0: string;
  s1: string;
  k1Auxiliar: string;
  k2AuxiliarNC: string;
  k1Bobina: string;
  h1: string;
  s2: string;
  k2Auxiliar: string;
  k1AuxiliarNC: string;
  k2Bobina: string;
  h2: string;
  neutro: string;
  trifasica: string;
  q1: string;
  k1Principal: string;
  k2Principal: string;
  f2: string;
  m1: string;
}

export interface InversionPotencia {
  doc: Documento;
  historial: Historial;
  comp: ComponentesInversionPotencia;
}

/** La inversión sin enclavamiento (T45): sin los NC de K1 y K2. */
export type ComponentesInversionCorto = Omit<ComponentesInversionPotencia, "k1AuxiliarNC" | "k2AuxiliarNC">;

export interface InversionCorto {
  doc: Documento;
  historial: Historial;
  comp: ComponentesInversionCorto;
}

export function inversionPotencia(): InversionPotencia {
  const { doc, historial, comp } = armar(true);
  return { doc, historial, comp: comp as ComponentesInversionPotencia };
}

/** La inversión con potencia sin enclavamiento (T45): K1 y K2 pueden cerrarse juntos. */
export function inversionCorto(): InversionCorto {
  const { doc, historial, comp } = armar(false);
  const { k1AuxiliarNC: _k1, k2AuxiliarNC: _k2, ...resto } = comp;
  return { doc, historial, comp: resto };
}

/** La de T36 con el relé de control de fases (T46): F3 y su 11-14. */
export interface ComponentesInversionFases extends ComponentesInversionPotencia {
  f3: string;
  /** 11-14 de F3, en el mando común. */
  f3Contacto: string;
}

export interface InversionFases {
  doc: Documento;
  historial: Historial;
  comp: ComponentesInversionFases;
}

/** La inversión con potencia y el relé de control de fases F3 (T46): su 11-14 corta el mando sin las fases bien. */
export function inversionFases(): InversionFases {
  const { doc, historial, comp } = armar(true, true);
  return { doc, historial, comp: comp as ComponentesInversionFases };
}

/**
 * Con `enclavamiento`, la de T36; sin él, sin los NC (cada pulsador directo a su bobina) y con sus metadatos.
 * Con `rele` (T46), además F3 y su 11-14 en el mando (que baja 6).
 */
function armar(
  enclavamiento: boolean,
  rele = false,
): { doc: Documento; historial: Historial; comp: ComponentesInversionCorto & Partial<ComponentesInversionFases> } {
  const doc = crearDocumento({ ...(rele ? META_INVERSION_FASES : enclavamiento ? META_INVERSION_POTENCIA : META_INVERSION_CORTO) });
  /** Cuánto baja el mando: con el relé, 6 más (lugar para su 11-14). */
  const dy = DY + (rele ? 6 : 0);
  const historial = new Historial(doc);

  const poner = (tipo: string, x: number, y: number, etiqueta: string | null, rot: Rotacion = 0): string => {
    const def = buscarSimbolo(tipo);
    if (!def) throw new Error(`Inversión con potencia: no existe el símbolo "${tipo}".`);
    const cmd = colocar(doc, { tipo, x, y, rot, espejado: false, etiqueta: def.etiquetaInicial ?? "", params: {} });
    historial.ejecutar(cmd);
    if (etiqueta !== null) historial.ejecutar(new CambiarEtiqueta(cmd.id, etiqueta));
    return cmd.id;
  };

  // Mando.
  const fase = poner("fuente.fase", 0, 0, "L1");
  const f1 = poner("proteccion.fusible", 0, 4, "F1");
  const f3Contacto = rele ? poner("rele.contacto_na", 0, 10, "F3") : undefined;
  const f2Contacto = poner("termico.contacto_nc", 0, 10 + (rele ? 6 : 0), "F2");
  const s0 = poner("pulsador.nc", 0, 5 + dy, "S0");
  const s1 = poner("pulsador.na", 0, 11 + dy, "S1");
  const k1Auxiliar = poner("contactor.auxiliar_na", 10, 11 + dy, "K1");
  const k2AuxiliarNC = enclavamiento ? poner("contactor.auxiliar_nc", 0, 17 + dy, "K2") : undefined;
  const k1Bobina = poner("contactor.bobina", 0, 28 + dy, "K1");
  const h1 = poner("senalizacion.lampara", 16, 28 + dy, "H1");
  const s2 = poner("pulsador.na", DX, 11 + dy, "S2");
  const k2Auxiliar = poner("contactor.auxiliar_na", DX + 10, 11 + dy, "K2");
  const k1AuxiliarNC = enclavamiento ? poner("contactor.auxiliar_nc", DX, 17 + dy, "K1") : undefined;
  const k2Bobina = poner("contactor.bobina", DX, 28 + dy, "K2");
  const h2 = poner("senalizacion.lampara", DX + 16, 28 + dy, "H2");
  const neutro = poner("fuente.neutro", 0, 39 + dy, null, 180);
  // Potencia: polos en x 58, 60 y 62 (K2 en 68, 70 y 72).
  const trifasica = poner("fuente.trifasica", 60, 0, null);
  const q1 = poner("proteccion.termomagnetica_tripolar", 60, 6, "Q1");
  const k1Principal = poner("contactor.principal", 60, 18, "K1");
  const k2Principal = poner("contactor.principal", 70, 18, "K2");
  const f2 = poner("proteccion.termico", 60, 26, "F2");
  const m1 = poner("motor.trifasico", 60, 32, "M1");
  // T46: el relé de fases a la izquierda de la potencia, con L1, L2 y L3 en x 46, 48 y 50 (y 16).
  const f3 = rele ? poner("rele.fases", 48, 18, "F3") : undefined;

  const tender = (desde: Extremo, hasta: Extremo, codos: [number, number][] = []): string => {
    const hoja = doc.hojas[0]!;
    const indice = indexarHoja(hoja);
    const { problemas } = prepararCable(indice, consultaHoja(hoja, indice), { desde, hasta, codos });
    if (problemas.length > 0) {
      throw new Error(`Inversión con potencia: W no dejaría el cable ${JSON.stringify({ desde, hasta, codos })}: ${problemas.map((p) => p.mensaje).join(" ")}`);
    }
    const cmd = cablear(doc, { desde, hasta, codos });
    historial.ejecutar(cmd);
    return cmd.id;
  };
  const borne = (comp: string, nombre: string): Extremo => ({ tipo: "borne", comp, borne: nombre });
  const enCable = (cable: string, x: number, y: number): Extremo => ({ tipo: "cable", cable, x, y });

  // Mando: la fase, F1 (y el 11-14 de F3, T46) y el 95-96 hasta S0.
  tender(borne(fase, "L"), borne(f1, "1"));
  if (f3Contacto) {
    tender(borne(f1, "2"), borne(f3Contacto, "11"));
    tender(borne(f3Contacto, "14"), borne(f2Contacto, "95"));
  } else tender(borne(f1, "2"), borne(f2Contacto, "95"));
  tender(borne(f2Contacto, "96"), borne(s0, "11"));
  // Rama de K1 (la de `inversion.ts`, corrida dy).
  tender(borne(s0, "12"), borne(s1, "13"));
  const w3 = tender(borne(s0, "12"), borne(k1Auxiliar, "13"), [[10, 7 + dy]]);
  // Sin enclavamiento (T45), S1 va directo a la bobina: ese cable es el de la T de H1.
  const w6 = k2AuxiliarNC ? undefined : tender(borne(s1, "14"), borne(k1Bobina, "A1"));
  if (k2AuxiliarNC) tender(borne(s1, "14"), borne(k2AuxiliarNC, "21"));
  tender(borne(k1Auxiliar, "14"), borne(s1, "14"));
  const w6b = k2AuxiliarNC ? tender(borne(k2AuxiliarNC, "22"), borne(k1Bobina, "A1")) : w6!;
  const w7 = tender(borne(k1Bobina, "A2"), borne(neutro, "N"));
  tender(enCable(w6b, 0, 22 + dy), borne(h1, "X1"), [[16, 22 + dy]]);
  tender(enCable(w7, 0, 34 + dy), borne(h1, "X2"), [[16, 34 + dy]]);
  // Rama de K2.
  const w12a = k1AuxiliarNC ? undefined : tender(borne(s2, "14"), borne(k2Bobina, "A1"));
  if (k1AuxiliarNC) tender(borne(s2, "14"), borne(k1AuxiliarNC, "21"));
  tender(borne(k2Auxiliar, "14"), borne(s2, "14"));
  const w12 = k1AuxiliarNC ? tender(borne(k1AuxiliarNC, "22"), borne(k2Bobina, "A1")) : w12a!;
  tender(enCable(w12, DX, 22 + dy), borne(h2, "X1"), [[DX + 16, 22 + dy]]);
  const w14 = tender(borne(s2, "13"), borne(k2Auxiliar, "13"), [
    [DX, 7 + dy],
    [DX + 10, 7 + dy],
  ]);
  tender(enCable(w3, 10, 8 + dy), enCable(w14, DX, 8 + dy));
  const w16 = tender(borne(h2, "X2"), enCable(w7, 0, 36 + dy), [[DX + 16, 36 + dy]]);
  tender(borne(k2Bobina, "A2"), enCable(w16, DX, 36 + dy));

  // Potencia: trifásica → Q1 → K1.
  for (const [l, q] of [
    ["L1", "1"],
    ["L2", "3"],
    ["L3", "5"],
  ] as const)
    tender(borne(trifasica, l), borne(q1, q));
  const qk = [
    tender(borne(q1, "2"), borne(k1Principal, "1")),
    tender(borne(q1, "4"), borne(k1Principal, "3")),
    tender(borne(q1, "6"), borne(k1Principal, "5")),
  ];
  // Entradas de K2: una T por fase, cada una a su altura (y 10, 11 y 12).
  tender(enCable(qk[0]!, 58, 10), borne(k2Principal, "1"), [[68, 10]]);
  tender(enCable(qk[1]!, 60, 11), borne(k2Principal, "3"), [[70, 11]]);
  tender(enCable(qk[2]!, 62, 12), borne(k2Principal, "5"), [[72, 12]]);
  // T46: F3 mide después de Q1, con una T por fase hacia la izquierda (y 13, 14 y 15, debajo de las de K2).
  if (f3) {
    tender(enCable(qk[0]!, 58, 13), borne(f3, "L1"), [[46, 13]]);
    tender(enCable(qk[1]!, 60, 14), borne(f3, "L2"), [[48, 14]]);
    tender(enCable(qk[2]!, 62, 15), borne(f3, "L3"), [[50, 15]]);
  }
  // K1 → F2, derecho.
  const kf = [
    tender(borne(k1Principal, "2"), borne(f2, "1")),
    tender(borne(k1Principal, "4"), borne(f2, "3")),
    tender(borne(k1Principal, "6"), borne(f2, "5")),
  ];
  // Salidas de K2, cruzadas: L1 (2) a F2·5, L2 (4) a F2·3, L3 (6) a F2·1.
  tender(borne(k2Principal, "2"), enCable(kf[2]!, 62, 23), [[68, 23]]);
  tender(borne(k2Principal, "4"), enCable(kf[1]!, 60, 22), [[70, 22]]);
  tender(borne(k2Principal, "6"), enCable(kf[0]!, 58, 21), [[72, 21]]);
  // F2 → M1.
  tender(borne(f2, "2"), borne(m1, "U"));
  tender(borne(f2, "4"), borne(m1, "V"));
  tender(borne(f2, "6"), borne(m1, "W"));

  const comp: ComponentesInversionCorto & Partial<ComponentesInversionPotencia> = {
    fase,
    f1,
    f2Contacto,
    s0,
    s1,
    k1Auxiliar,
    ...(k2AuxiliarNC ? { k2AuxiliarNC } : {}),
    k1Bobina,
    h1,
    s2,
    k2Auxiliar,
    ...(k1AuxiliarNC ? { k1AuxiliarNC } : {}),
    k2Bobina,
    h2,
    neutro,
    trifasica,
    q1,
    k1Principal,
    k2Principal,
    f2,
    m1,
    ...(f3 && f3Contacto ? { f3, f3Contacto } : {}),
  };
  return { doc, historial, comp };
}
