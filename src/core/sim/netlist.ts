// Netlist (T28, fase 5): lo que el motor de simulación necesita de una hoja,
// armado una vez al entrar a Simular. No simula, no avisa y no cambia el
// documento. Detalle en docs/plan-T28.md y docs/plan-fase5.md (sección 2).
//
// - Redes: las de `redes(hoja)` por cables, unidas después por etiquetas de
//   red. No se usa `unirPorNombre` de `redes`: une solo por nombre y juntaría
//   una Fase «N» con un Neutro «N», que son potenciales distintos (D7).
// - Potencial (D7): papel del símbolo (fase o neutro) más su etiqueta
//   normalizada. Fase «L1» y Fase «L2» son dos; Fase «N» y Neutro «N»,
//   también. Las redes con el mismo potencial se unen (etiqueta de red).
//   Una fuente sin etiqueta (solo desde un archivo: R9) no da potencial.
//   En una fuente de varios bornes (T34, la trifásica), cada borne da el suyo:
//   papel del borne (tabla por tipo y borne, D3-A) más su nombre; la etiqueta
//   no cuenta (D1-A). Su L1 es la misma red que una Fase «L1».
// - Salida propia (T39; D-B2, D-B8, D-B10): fuentes de continua, conmutada,
//   trafos y variac. Cada borne de `salida` da papel del borne más etiqueta +
//   borne («G1.L+», «T1.2U1»): dos fuentes no se unen entre sí ni con la red,
//   y una Fase «T1.2U1» es la misma red que esa salida (D-T39-2 A). Sin
//   etiqueta no da potencial (R3 avisa; ajuste 4 B de T39: entra igual a
//   Simular).
// - Salida condicionada (T50, docs/plan-T50.md): la conmutada, el mono y el
//   variac dan tensión con su entrada encendida (su carga); el trifásico, con
//   su primario (`primarios`, como los motores: 1U, 1V y 1W). La continua y
//   la variable, siempre. Acá solo se anota qué decide cada sistema
//   (`condicionadas`); si tiene tensión lo decide el motor en cada cálculo.
// - Sistemas (T49, D-6c-9 B; `sistemas.ts`): la red es el sistema 0 y cada G
//   o T con etiqueta, otro (`sistemas`, `sistemaDe`), numerados por primera
//   aparición en los potenciales. Un potencial es del sistema cuya salida lo
//   da (una Fase «T1.2U1» es de T1); si no, de la red.
// - Corto por cables (D10-A, T49): una red que junta dos potenciales no
//   equiparados de un sistema (o de dos ya unidos), con su lazo; una red con
//   un potencial de cada uno de dos sistemas los une y no es corto. Acá solo
//   se anota (`enCorto`); el motor lo ve en reposo, se detiene y avisa (T30).
// - Contactos (NA o NC, con su accionamiento), uno por polo (T34: los 3 de
//   un contactor principal, con la etiqueta y el accionamiento del símbolo), y
//   cargas (bobina, lámpara, bocina; T39: los pares de `cargas`, como la
//   entrada L-N de la conmutada), cada uno con la red de sus dos bornes.
//   Las protecciones y el seccionador (T36, D17-A) son contactos NA sin
//   accionamiento (`null`), un polo por par: el motor los da cerrados salvo
//   que la simulación los abra (T44). Un símbolo desconocido no conduce ni es carga.
// - Protecciones (T44): `protecciones`, en el orden de la hoja y con o sin
//   cables, con su clase (`CLASE_PROTECCION`), sus polos en `contactos` y, el
//   térmico, sus contactos 95-96 y 97-98 por la etiqueta. Solo lo fijo: abierta,
//   disparada y fundido son de la simulación (no van al `.brn` ni al historial).
// - Motores trifásicos (T43, D-6b-2 A): `motores`, en el orden de la hoja, con
//   la red de cada borne (`BORNES_MOTOR`). No son `cargas` ni contactos: no
//   unen redes y sus bornes siguen siendo «otros» para «cargas en serie». El
//   motor da el giro.
// - Relés de control de fases (T46, D-6b-3): `relesFases`, en el orden de la
//   hoja, con la red de L1, L2 y L3. Como los motores, no son cargas ni
//   contactos; el motor da su estado (accionado con las fases bien). Sus
//   contactos 11-14 y 11-12 (`rele`) lo siguen por la etiqueta.
// - Relé de sobrecorriente (T46): una protección de clase `sobrecorriente`,
//   como el térmico; sus contactos 11-14 y 11-12 van en `contactosTermico`.
// - Sensor (T40, D-B3 A): un contacto que también tiene `cargas`, la BN-BU; BN
//   es del polo y de la carga (`enPolo`). Cada polo y cada carga lleva sus
//   `bornes`: el par de su definición, sin copiar.
// - Electroválvulas (T40): `valvulas`, en el orden de la hoja, con sus cargas;
//   el motor da su posición (D-B5 A). Una carga de una válvula es "carga".
// - Corriente (T51, D-6c-2 A): `corrienteSistema`, la que da cada sistema
//   (la red, alterna; una G o un T, su `corrienteSalida`: la de la que da
//   el primer potencial del sistema), en un arreglo paralelo a `sistemas`, y
//   `acepta`, las
//   que acepta cada carga (su `corriente`; sin campo, las dos), por bits
//   (`CONTINUA`, `ALTERNA`), y `rechazan`, las cargas que no aceptan las dos
//   (el motor revisa solo esas). Aparte de `cargas`: la huella de
//   `no-regresion-T40` no los ve. Qué enciende lo decide el motor.
// - Bobinas por etiqueta, en orden natural (K1, K2, K10): el orden de D2. Una
//   etiqueta repetida en dos bobinas no se resuelve acá (R4 impide entrar).
//   La de un relé temporizador lleva `kt` (T56): su tipo y su tiempo en ms
//   (`leerTiempo`; sin `tiempo` o con uno que no vale, 5 s: D-T56-1 A).
//
// La hoja que se recibe. Desde I4b la app le da todas las hojas unidas
// (`hojasUnidas`): la misma etiqueta es la misma red, bobina o térmico en
// todas; con una sola hoja, la misma hoja (netlist idéntica). Sin DOM.

import { buscarSimbolo, cargasDe, esPoloNC, leerTiempo, polosDe, SIMBOLOS, TIEMPO_INICIAL_MS, type Accionamiento, type Corriente, type DefinicionSimbolo } from "../symbols";
import type { Hoja } from "../model/documento";
import { normalizarEtiqueta } from "../model/etiquetas";
import { redes, type BorneRed } from "../model/redes";
import { unionesPorCables } from "./sistemas";

/** Qué es una fuente: fase o neutro. */
export type Papel = "fase" | "neutro";

/** Papel de cada símbolo de fuente, por su `tipo` (N1-A). */
const PAPEL: Readonly<Record<string, Papel>> = {
  "fuente.fase": "fase",
  "fuente.neutro": "neutro",
};

/**
 * Papel de cada borne de las fuentes de varios bornes, por `tipo` y nombre de
 * borne (T34, D3-A). El nombre del borne es el de la red. `fuente.trifasica_n`
 * (símbolo de T35) suma el N como neutro.
 */
const PAPEL_POR_BORNE: Readonly<Record<string, Readonly<Record<string, Papel>>>> = {
  "fuente.trifasica": { L1: "fase", L2: "fase", L3: "fase" },
  "fuente.trifasica_n": { L1: "fase", L2: "fase", L3: "fase", N: "neutro" },
};
// Las claves de borne de esta tabla ya están normalizadas (mayúsculas, sin
// espacios): el nombre del borne es el de la red tal cual, sin normalizar.

/**
 * Bornes de los motores trifásicos (T43), por tipo: U, V y W, del lado de la
 * línea; en el de 6 (estrella-triángulo), después U2, V2 y W2.
 */
export const BORNES_MOTOR: Readonly<Record<string, readonly string[]>> = {
  "motor.trifasico": ["U", "V", "W"],
  "motor.estrella_triangulo": ["U1", "V1", "W1", "U2", "V2", "W2"],
};

/** Bornes de medida del relé de control de fases (T46), por tipo: L1, L2 y L3. */
export const BORNES_RELE_FASES: Readonly<Record<string, readonly string[]>> = {
  "rele.fases": ["L1", "L2", "L3"],
};

/** Bornes del primario del trafo trifásico (T50), por tipo: 1U, 1V y 1W. */
export const BORNES_PRIMARIO: Readonly<Record<string, readonly string[]>> = {
  "transformador.trifasico": ["1U", "1V", "1W"],
};

/** Los símbolos con salida propia (T39), por tipo: armado una vez. */
const CON_SALIDA: ReadonlyMap<string, DefinicionSimbolo> = new Map(SIMBOLOS.filter((d) => d.salida !== undefined).map((d) => [d.tipo, d]));

/** Un potencial: papel y nombre de red (etiqueta normalizada, no vacía). */
export interface Potencial {
  papel: Papel;
  nombre: string;
}

/** Una red de la netlist: redes por cables unidas por etiquetas de red. */
export interface RedNetlist {
  /** Bornes de sus redes por cables, en el orden de esas redes en `redes()`. */
  bornes: BorneRed[];
  /** Ids de sus cables, en el mismo orden. */
  cables: string[];
  /** Índices en `Netlist.potenciales`, de menor a mayor. Dos o más: corto por cables o unión de sistemas (T49). */
  potenciales: number[];
}

/** La bobina de un relé temporizador (T56): lo que lee el motor. */
export interface TemporizadorNetlist {
  /** Id de la bobina (el KT, por id interno). */
  comp: string;
  /** A la conexión (true) o a la desconexión. */
  conexion: boolean;
  /** Tiempo en ms enteros, de 100 a 3 600 000. */
  ms: number;
}

/** Un polo de un contacto: une sus dos redes cuando conduce. Los polos de un componente se accionan juntos. */
export interface ContactoNetlist {
  comp: string;
  /** Índice del polo en `polosDe` de su símbolo: 0 en un contacto de un polo. */
  polo: number;
  /** Etiqueta normalizada ("" sin etiqueta). Para el auxiliar, la de su bobina. */
  etiqueta: string;
  /** NA (true) o NC (false), por polo (`esPoloNC`; T53: los dos del conmutado). Una protección es NA. */
  na: boolean;
  /** Los bornes del polo, como en su definición (T40): el par de `polosDe`, sin copiar. */
  bornes: readonly [string, string];
  /** El del símbolo; null en una protección o un seccionador, que en 6a conducen siempre (T36, D17-A). */
  accionamiento: Accionamiento | null;
  /** Redes del primer y el segundo borne del polo, como en su definición. */
  a: number;
  b: number;
}

/** Una carga: se enciende con potenciales distintos en sus dos bornes. No une redes. */
export interface CargaNetlist {
  comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  /** La bobina mueve contactos; la carga (lámpara) solo se enciende. */
  tipo: "bobina" | "carga";
  /** Los bornes de la carga, como en su definición (T40): el par de `cargasDe`, sin copiar. */
  bornes: readonly [string, string];
  /** Por extremo: el borne también es de un polo de su componente (T40: el BN del sensor). */
  enPolo: readonly [boolean, boolean];
  a: number;
  b: number;
}

/**
 * Una electroválvula (T40, D-B5 A): sus cargas en `Netlist.cargas`, -1 si esa
 * bobina no tiene sus dos bornes en redes. La monoestable no tiene `b`.
 */
export interface ValvulaNetlist {
  comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  biestable: boolean;
  /** A1-A2: lleva a 14 (accionada). */
  a: number;
  /** B1-B2 de la biestable: lleva a 12 (reposo); -1 en la monoestable. */
  b: number;
}

/** Un motor trifásico (T43): de 3 bornes (U V W) o de 6 (U1 V1 W1 / U2 V2 W2). */
export interface MotorNetlist {
  comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  /** Red de cada borne, en el orden de `BORNES_MOTOR` (un borne sin cable es una red propia); −1 si no está en ninguna. */
  redes: readonly number[];
}

/** Un relé de control de fases (T46): lo fijo; su estado es de la simulación. */
export interface ReleFasesNetlist {
  comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  /** Red de L1, L2 y L3 (un borne sin cable es una red propia); −1 si no está en ninguna. */
  redes: readonly number[];
}

/** Un primario trifásico (T50): lo fijo, como un motor; si está alimentado es de la simulación. */
export interface PrimarioNetlist {
  comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  /** Red de 1U, 1V y 1W (un borne sin cable es una red propia); −1 si no está en ninguna. */
  redes: readonly number[];
}

/**
 * Un sistema cuya salida sigue a su entrada (T50): el de una conmutada, un
 * mono o un variac (su carga de entrada) o un trifásico (su primario), con
 * etiqueta. La red, la continua y la variable no están: tienen tensión siempre.
 */
export interface CondicionadaNetlist {
  /** Su sistema: índice en `Netlist.sistemas`. */
  sistema: number;
  /** La carga de su entrada: índice en `Netlist.cargas`; −1 en el trifásico o sin carga. */
  carga: number;
  /** El primario del trifásico: índice en `Netlist.primarios`; −1 en los otros. */
  primario: number;
}

/**
 * Qué hace el clic en una protección en Simular (T44, docs/plan-T44.md §1):
 * la maniobra (TM y seccionador) abre y cierra; el diferencial y el
 * guardamotor, además, se disparan por su zona; el fusible funde un polo; el
 * térmico se dispara y se rearma.
 */
export type ClaseProteccion = "maniobra" | "diferencial" | "guardamotor" | "fusible" | "termico" | "sobrecorriente";

/** La clase de cada protección (y del seccionador), por tipo. Todas las de `elemento: "proteccion"` (test). */
export const CLASE_PROTECCION: Readonly<Record<string, ClaseProteccion>> = {
  "proteccion.termomagnetica_unipolar": "maniobra",
  "proteccion.termomagnetica_bipolar": "maniobra",
  "proteccion.termomagnetica_tripolar": "maniobra",
  "proteccion.termomagnetica_tetrapolar": "maniobra",
  "maniobra.seccionador": "maniobra",
  "proteccion.diferencial_bipolar": "diferencial",
  "proteccion.diferencial_tripolar": "diferencial",
  "proteccion.diferencial_tetrapolar": "diferencial",
  "proteccion.guardamotor": "guardamotor",
  "proteccion.fusible": "fusible",
  "proteccion.fusible_tripolar": "fusible",
  "proteccion.termico": "termico",
  "proteccion.sobrecorriente": "sobrecorriente",
};

/**
 * Una protección de la hoja (T44), con o sin cables: lo fijo, sin estado (el
 * estado es de la simulación). En el orden de la hoja.
 */
export interface ProteccionNetlist {
  comp: string;
  /** El tipo del símbolo (T45): el motor lee su definición (`corta`), que no se copia acá. */
  tipo: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  etiqueta: string;
  clase: ClaseProteccion;
  /** Por polo de `polosDe`: su índice en `Netlist.contactos`, o −1 si ese polo no tiene sus dos bornes en redes. */
  polos: readonly number[];
  /** Los pares de bornes de sus polos (`polosDe`, sin copiar). */
  bornes: readonly (readonly [string, string])[];
  /**
   * En el térmico con etiqueta: los ids de sus contactos 95-96 y 97-98 (por la
   * etiqueta), con o sin cables; en el de sobrecorriente (T46), los de sus 11-14 y 11-12.
   */
  contactosTermico: readonly string[];
}

/** Ningún extremo en un polo: el mismo par en cada carga que no es de un contacto. */
const SIN_POLO: readonly [boolean, boolean] = [false, false];

export interface Netlist {
  /** En el orden de su primera red por cables en `redes(hoja)`. */
  redes: RedNetlist[];
  /** Ordenados por papel (fase antes que neutro) y por nombre, en orden natural. */
  potenciales: Potencial[];
  /** Red de cada borne de un símbolo conocido: comp → borne → índice en `redes`. */
  redDeBorne: ReadonlyMap<string, ReadonlyMap<string, number>>;
  /** Índices de las redes en corto por cables, con su lazo (D10-A, T49), de menor a mayor. */
  enCorto: number[];
  /** Sistemas (T49): "" (la red) y después las etiquetas de las G y los T que dan potencial, por primera aparición en `potenciales`. Solo se comparan por igualdad: el orden no decide nada. */
  sistemas: string[];
  /** Por potencial: su sistema, índice en `sistemas` (T49). */
  sistemaDe: number[];
  /** En el orden de la hoja y, en cada componente, por polo. */
  contactos: ContactoNetlist[];
  /** En el orden de la hoja. */
  cargas: CargaNetlist[];
  /** Bobinas con etiqueta, agrupadas por ella, en orden natural; `cargas` son índices en `Netlist.cargas`; `kt`, si es la de un relé temporizador (T56). */
  bobinas: { etiqueta: string; cargas: number[]; kt?: TemporizadorNetlist }[];
  /** Electroválvulas (T40), en el orden de la hoja. */
  valvulas: ValvulaNetlist[];
  /** Motores trifásicos (T43), en el orden de la hoja. */
  motores: MotorNetlist[];
  /** Protecciones y seccionadores (T44), en el orden de la hoja, con o sin cables. */
  protecciones: ProteccionNetlist[];
  /** Relés de control de fases (T46), en el orden de la hoja. */
  relesFases: ReleFasesNetlist[];
  /** Primarios de los trafos trifásicos (T50), con o sin etiqueta, en el orden de la hoja. */
  primarios: PrimarioNetlist[];
  /** Sistemas con la salida condicionada a su entrada (T50), en el orden de la hoja. */
  condicionadas: CondicionadaNetlist[];
  /** Por sistema (T51): la corriente que da, `CONTINUA` o `ALTERNA` (la red, alterna). */
  corrienteSistema: number[];
  /** Por carga de `cargas` (T51): las corrientes que acepta, por bits (`LAS_DOS` sin campo `corriente`). */
  acepta: number[];
  /** Índices en `cargas` de las que no aceptan las dos (T51), en orden: el motor revisa solo esas. */
  rechazan: number[];
}

/** Corrientes por bits (T51): la que da un sistema o las que acepta una carga. */
export const CONTINUA = 1;
export const ALTERNA = 2;
export const LAS_DOS = CONTINUA | ALTERNA;

/** La corriente de una definición en bits; sin ella, `sin`. */
function bitsCorriente(c: Corriente | undefined, sin: number): number {
  return c === "continua" ? CONTINUA : c === "alterna" ? ALTERNA : sin;
}

/** Orden por unidades de código: el mismo en cualquier idioma del sistema. */
function compararTexto(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Tramos de dígitos y de no dígitos: "K10A" → ["K", "10", "A"]. */
function tramos(t: string): string[] {
  return t.match(/\d+|\D+/g) ?? [];
}

/**
 * Orden natural de etiquetas: los números van por su valor (K1 < K2 < K10) y
 * el resto por unidades de código, así que K1 < KA. Si empatan («K01» y «K1»),
 * decide el texto entero. El mismo resultado en cualquier idioma del sistema.
 */
export function compararEtiquetas(a: string, b: string): number {
  const ta = tramos(a);
  const tb = tramos(b);
  const n = Math.min(ta.length, tb.length);
  for (let i = 0; i < n; i++) {
    const x = ta[i]!;
    const y = tb[i]!;
    if (x === y) continue;
    const dx = x.charCodeAt(0) <= 57 && x.charCodeAt(0) >= 48;
    const dy = y.charCodeAt(0) <= 57 && y.charCodeAt(0) >= 48;
    if (dx && dy) {
      // Por valor, sin pasar a número (no se desborda): sin ceros adelante, el más largo es mayor.
      const sx = x.replace(/^0+/, "");
      const sy = y.replace(/^0+/, "");
      if (sx.length !== sy.length) return sx.length - sy.length;
      if (sx !== sy) return compararTexto(sx, sy);
      continue;
    }
    return compararTexto(x, y);
  }
  if (ta.length !== tb.length) return ta.length - tb.length;
  return compararTexto(a, b);
}

/** Una fuente con potencial: el potencial (clave "papel|nombre"), su red por cables y su sistema ("" la red, T49). */
interface Fuente {
  clave: string;
  potencial: Potencial;
  red: number;
  sistema: string;
  /** La corriente de la G o el T que lo da, por bits (T51); 0 en la red. */
  corriente: number;
}

/** Suma a `fuentes` la de ese papel y nombre, si tiene nombre y red. */
function sumarFuente(fuentes: Fuente[], papel: Papel, nombre: string, red: number | undefined, sistema = "", corriente = 0): void {
  if (nombre === "" || red === undefined) return;
  fuentes.push({ clave: `${papel}|${nombre}`, potencial: { papel, nombre }, red, sistema, corriente });
}

/** La netlist de una hoja. No cambia la hoja. */
export function armarNetlist(hoja: Hoja): Netlist {
  const porCables = redes(hoja);

  // Red por cables de cada borne.
  const redCables = new Map<string, Map<string, number>>();
  porCables.forEach((r, i) => {
    for (const b of r.bornes) {
      let delComp = redCables.get(b.comp);
      if (!delComp) redCables.set(b.comp, (delComp = new Map()));
      delComp.set(b.borne, i);
    }
  });

  // Fuentes con potencial: el potencial (clave "papel|nombre") y su red por cables.
  const fuentes: Fuente[] = [];
  for (const c of hoja.componentes) {
    const papel = PAPEL[c.tipo];
    const porBorne = papel ? undefined : PAPEL_POR_BORNE[c.tipo];
    if (!papel && !porBorne) {
      const conSalida = CON_SALIDA.get(c.tipo);
      if (!conSalida) continue;
      const etiqueta = normalizarEtiqueta(c.etiqueta);
      if (etiqueta === "") continue;
      const delComp = redCables.get(c.id);
      const salidaDe = conSalida.salida!;
      const corriente = bitsCorriente(conSalida.corrienteSalida, ALTERNA);
      for (const b of conSalida.bornes) {
        const p = salidaDe[b.nombre];
        if (p) sumarFuente(fuentes, p, `${etiqueta}.${b.nombre}`, delComp?.get(b.nombre), etiqueta, corriente);
      }
      continue;
    }
    const def = buscarSimbolo(c.tipo);
    if (!def) continue;
    const delComp = redCables.get(c.id);
    if (papel) {
      if (def.bornes.length === 1) sumarFuente(fuentes, papel, normalizarEtiqueta(c.etiqueta), delComp?.get(def.bornes[0]!.nombre));
      continue;
    }
    for (const b of def.bornes) {
      const p = porBorne![b.nombre];
      if (p) sumarFuente(fuentes, p, b.nombre, delComp?.get(b.nombre));
    }
  }

  // Potenciales, ordenados: papel y después nombre.
  const unicos = new Map<string, Potencial>();
  for (const f of fuentes) if (!unicos.has(f.clave)) unicos.set(f.clave, f.potencial);
  const claves = [...unicos.keys()].sort((x, y) => {
    const p = unicos.get(x)!;
    const q = unicos.get(y)!;
    return compararTexto(p.papel, q.papel) || compararEtiquetas(p.nombre, q.nombre);
  });
  const potenciales = claves.map((k) => unicos.get(k)!);
  const indicePotencial = new Map(claves.map((k, i) => [k, i]));

  // Sistemas (T49): el de la salida que da el potencial; si ninguna lo da, la
  // red. Se numeran por primera aparición en los potenciales ya ordenados, que
  // no dependen del orden de los cables ni de los componentes: el mismo `.brn`
  // da siempre el mismo orden. No se ordenan las etiquetas: con 600 G y T eso
  // costaba más de 1 ms al entrar a Simular (ABBA de T49, Y1).
  // La corriente de cada sistema (T51) va en un arreglo paralelo a `sistemas`:
  // la de la fuente que da su primer potencial (sin un Map por etiqueta).
  const sistemaClave = new Map<string, Fuente>();
  for (const f of fuentes) if (f.sistema !== "") sistemaClave.set(f.clave, f);
  const sistemas = [""];
  const corrienteSistema = [ALTERNA];
  const indiceSistema = new Map<string, number>([["", 0]]);
  const sistemaDe = claves.map((k) => {
    const f = sistemaClave.get(k);
    const s = f?.sistema ?? "";
    let i = indiceSistema.get(s);
    if (i === undefined) {
      i = sistemas.length;
      sistemas.push(s);
      corrienteSistema.push(f!.corriente);
      indiceSistema.set(s, i);
    }
    return i;
  });

  // Etiquetas de red: union-find sobre las redes por cables, por potencial.
  const padre = porCables.map((_, i) => i);
  const raiz = (i: number): number => {
    while (padre[i] !== i) {
      padre[i] = padre[padre[i]!]!;
      i = padre[i]!;
    }
    return i;
  };
  const primera = new Map<string, number>();
  for (const f of fuentes) {
    const p = primera.get(f.clave);
    if (p === undefined) {
      primera.set(f.clave, f.red);
      continue;
    }
    const ra = raiz(p);
    const rb = raiz(f.red);
    if (ra !== rb) padre[Math.max(ra, rb)] = Math.min(ra, rb);
  }

  // Redes de la netlist, en el orden de su primera red por cables.
  const nueva = new Map<number, number>();
  const salida: RedNetlist[] = [];
  const indiceDe = porCables.map((r, i) => {
    const k = raiz(i);
    let j = nueva.get(k);
    if (j === undefined) {
      j = salida.length;
      nueva.set(k, j);
      salida.push({ bornes: [], cables: [], potenciales: [] });
    }
    const red = salida[j]!;
    red.bornes.push(...r.bornes);
    red.cables.push(...r.cables);
    return j;
  });
  for (const f of fuentes) {
    const red = salida[indiceDe[f.red]!]!;
    const p = indicePotencial.get(f.clave)!;
    if (!red.potenciales.includes(p)) red.potenciales.push(p);
  }
  for (const r of salida) r.potenciales.sort((x, y) => x - y);
  const { enLazo: enCorto } = unionesPorCables(
    salida.map((r) => r.potenciales),
    Int32Array.from(sistemaDe),
    sistemas.length,
  );

  const redDeBorne = new Map<string, Map<string, number>>();
  for (const [comp, delComp] of redCables) redDeBorne.set(comp, new Map([...delComp].map(([b, i]) => [b, indiceDe[i]!])));
  const redDe = (comp: string, borne: string): number | undefined => redDeBorne.get(comp)?.get(borne);

  // Contactos y cargas, en el orden de la hoja.
  const contactos: ContactoNetlist[] = [];
  const cargas: CargaNetlist[] = [];
  const valvulas: ValvulaNetlist[] = [];
  const motores: MotorNetlist[] = [];
  const protecciones: ProteccionNetlist[] = [];
  const relesFases: ReleFasesNetlist[] = [];
  const primarios: PrimarioNetlist[] = [];
  const condicionadas: CondicionadaNetlist[] = [];
  const acepta: number[] = [];
  const rechazan: number[] = [];
  /** Los contactos 95-96 y 97-98 por etiqueta normalizada (T44): los del térmico de esa etiqueta. */
  const deTermico = new Map<string, string[]>();
  /** Los contactos 11-14 y 11-12 por etiqueta normalizada (T46): los del relé de sobrecorriente de esa etiqueta. */
  const deRele = new Map<string, string[]>();
  /** La carga de cada bobina KT (T56), por su índice en `cargas`. */
  const ktDeCarga = new Map<number, TemporizadorNetlist>();
  for (const c of hoja.componentes) {
    const def = buscarSimbolo(c.tipo);
    if (!def) continue;
    const seguidos = def.accionamiento === "termico" ? deTermico : def.accionamiento === "rele" ? deRele : undefined;
    if (seguidos) {
      const e = normalizarEtiqueta(c.etiqueta);
      if (e !== "") {
        let l = seguidos.get(e);
        if (!l) seguidos.set(e, (l = []));
        l.push(c.id);
      }
    }
    const deMotor = BORNES_MOTOR[c.tipo];
    if (deMotor) {
      motores.push({ comp: c.id, etiqueta: normalizarEtiqueta(c.etiqueta), redes: deMotor.map((b) => redDe(c.id, b) ?? -1) });
      continue;
    }
    const deFases = BORNES_RELE_FASES[c.tipo];
    if (deFases) {
      relesFases.push({ comp: c.id, etiqueta: normalizarEtiqueta(c.etiqueta), redes: deFases.map((b) => redDe(c.id, b) ?? -1) });
      continue;
    }
    // Primario trifásico (T50): como un motor; con etiqueta, decide la salida de su sistema.
    const dePrimario = BORNES_PRIMARIO[c.tipo];
    if (dePrimario) {
      const etiqueta = normalizarEtiqueta(c.etiqueta);
      const sistema = etiqueta === "" ? undefined : indiceSistema.get(etiqueta);
      if (sistema !== undefined) condicionadas.push({ sistema, carga: -1, primario: primarios.length });
      primarios.push({ comp: c.id, etiqueta, redes: dePrimario.map((b) => redDe(c.id, b) ?? -1) });
      continue;
    }
    const contacto = def.elemento === "contacto_na" || def.elemento === "contacto_nc" || def.elemento === "proteccion";
    if (contacto) {
      const etiqueta = normalizarEtiqueta(c.etiqueta);
      const polos = polosDe(def);
      const accionamiento = def.accionamiento ?? null;
      const clase = def.elemento === "proteccion" ? CLASE_PROTECCION[c.tipo] : undefined;
      const indices: number[] | undefined = clase ? [] : undefined;
      for (let polo = 0; polo < polos.length; polo++) {
        const bornes = polos[polo]!;
        const a = redDe(c.id, bornes[0]);
        const b = redDe(c.id, bornes[1]);
        if (a === undefined || b === undefined) {
          indices?.push(-1);
          continue;
        }
        indices?.push(contactos.length);
        // NA o NC por polo: en un conmutado (T53), común-NC y común-NA.
        contactos.push({ comp: c.id, polo, etiqueta, na: !esPoloNC(def, polo), accionamiento, bornes, a, b });
      }
      if (clase) protecciones.push({ comp: c.id, tipo: c.tipo, etiqueta, clase, polos: indices!, bornes: polos, contactosTermico: [] });
    }
    // Cargas: las de una bobina o una carga y, en un contacto, las de `cargas` (el sensor, T40).
    const pares = cargasDe(def);
    if (pares.length === 0) continue;
    const etiqueta = normalizarEtiqueta(c.etiqueta);
    const tipo = def.elemento === "bobina" ? "bobina" : "carga";
    const valvula = def.valvula;
    const indices = valvula ? [-1, -1] : undefined;
    // Conmutada, mono y variac (T50): con etiqueta, su carga es la entrada de su sistema.
    const sistema = def.salida !== undefined && etiqueta !== "" ? indiceSistema.get(etiqueta) : undefined;
    if (sistema !== undefined) condicionadas.push({ sistema, carga: -1, primario: -1 });
    // Relé temporizador (T56): su tipo y su tiempo; sin `tiempo` o con uno que no vale, el de colocar (D-T56-1 A).
    const tiempo = c.params?.["tiempo"];
    const kt: TemporizadorNetlist | undefined =
      tipo === "bobina" && def.temporizador !== undefined
        ? { comp: c.id, conexion: def.temporizador === "conexion", ms: (tiempo === undefined ? null : leerTiempo(tiempo)) ?? TIEMPO_INICIAL_MS }
        : undefined;
    for (let i = 0; i < pares.length; i++) {
      const bornes = pares[i]!;
      const a = redDe(c.id, bornes[0]);
      const b = redDe(c.id, bornes[1]);
      if (a === undefined || b === undefined) continue;
      const polos = contacto ? polosDe(def) : undefined;
      const enPolo: readonly [boolean, boolean] = polos ? [polos.some((p) => p.includes(bornes[0])), polos.some((p) => p.includes(bornes[1]))] : SIN_POLO;
      if (indices) indices[i] = cargas.length;
      if (sistema !== undefined && i === 0) condicionadas[condicionadas.length - 1]!.carga = cargas.length;
      if (kt) ktDeCarga.set(cargas.length, kt);
      cargas.push({ comp: c.id, etiqueta, tipo, bornes, enPolo, a, b });
      const bits = bitsCorriente(def.corriente, LAS_DOS);
      if (bits !== LAS_DOS) rechazan.push(acepta.length);
      acepta.push(bits);
    }
    if (indices) valvulas.push({ comp: c.id, etiqueta, biestable: valvula === "biestable", a: indices[0]!, b: indices[1]! });
  }

  // Bobinas con etiqueta, agrupadas, en orden natural.
  const grupos = new Map<string, number[]>();
  cargas.forEach((k, i) => {
    if (k.tipo !== "bobina" || k.etiqueta === "") return;
    let g = grupos.get(k.etiqueta);
    if (!g) grupos.set(k.etiqueta, (g = []));
    g.push(i);
  });
  const bobinas = [...grupos]
    .sort(([x], [y]) => compararEtiquetas(x, y))
    .map(([etiqueta, ids]) => {
      // T56: la de un KT lleva su tipo y su tiempo (sin KT, el mismo objeto de siempre).
      const kt = ktDeCarga.size === 0 ? undefined : ids.map((i) => ktDeCarga.get(i)).find((x) => x !== undefined);
      return kt ? { etiqueta, cargas: ids, kt } : { etiqueta, cargas: ids };
    });

  // Los contactos de cada térmico y de cada relé de sobrecorriente (T46), por su etiqueta: se arman al final, cuando ya están todos.
  if (deTermico.size > 0 || deRele.size > 0) {
    for (let i = 0; i < protecciones.length; i++) {
      const p = protecciones[i]!;
      if (p.etiqueta === "") continue;
      const l = p.clase === "termico" ? deTermico.get(p.etiqueta) : p.clase === "sobrecorriente" ? deRele.get(p.etiqueta) : undefined;
      if (l) protecciones[i] = { ...p, contactosTermico: l };
    }
  }

  return { redes: salida, potenciales, redDeBorne, enCorto, sistemas, sistemaDe, contactos, cargas, bobinas, valvulas, motores, protecciones, relesFases, primarios, condicionadas, corrienteSistema, acepta, rechazan };
}
