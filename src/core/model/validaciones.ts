// Validaciones en vivo (T19): lo que le falta o le sobra al circuito. Puro y
// sin DOM: devuelve los avisos de una hoja, y el editor los guarda y los
// muestra (src/editor/avisosHoja.ts, etapa 2). No se guarda en el .brn: se
// deriva de la hoja. Detalle en docs/archivo/plan-T19.md, sección 2.
//
// Severidad: *error* es lo que impedirá simular en la fase 5; *aviso*, lo que
// no (el circuito está incompleto o raro, pero se podrá simular).
//
// Reglas (las mismas palabras que el etiquetado de T17: fuente, seguidor y
// titular, en src/core/model/etiquetado.ts):
// - R1. Seguidor sin etiqueta: no sigue a nadie.
// - R2. Contacto que sigue a bobina, con etiqueta, sin ninguna bobina con esa
//   etiqueta en la hoja. También 95-96 y 97-98 sin relé térmico con esa
//   etiqueta (T36; `termico` en el aviso). También 11-14 y 11-12 sin relé de
//   fases ni de sobrecorriente con esa etiqueta (T46; `rele` en el aviso). Una
//   etiqueta de otra cosa no cuenta: un 11-14 con la de una K o un térmico, o
//   un 95-96 con la de un relé, avisa igual (ajuste 1 de T46).
//   **Error** (T55, impide Simular): un contacto que sigue a bobina cuyo
//   temporizador no es el de su bobina («sin» cuenta: un 13-14 o un 21-22 con
//   una bobina KT, un 15-16-18 con una de contactor, uno a la conexión con
//   uno a la desconexión); dos 15-16-18 con la misma etiqueta (el KT tiene uno).
//   Aviso (T56, D-T56-1 A): la bobina KT con un `tiempo` que no se lee o queda
//   fuera de 0,1 a 3600 s (`leerTiempo`): simula con 5 s. Sin `tiempo`, nada.
// - R3. Titular con prefijo y sin etiqueta («…: escribila en Propiedades», I5d2:
//   con el etiquetado apagado es lo esperable). El símbolo desconocido no tiene
//   prefijo: ya avisa al abrir.
// - R4. Titulares con la misma etiqueta (cambio 6 del plan): error si en el
//   grupo hay alguno que no es un contacto a mano (bobina, lámpara o
//   desconocido); entre contactos a mano, un NA y un NC se permiten (pulsador
//   de doble contacto) y dos del mismo tipo dan aviso.
// - R5. Titular con prefijo cuya etiqueta es letras y número, con las letras
//   del prefijo de otro símbolo de la biblioteca (un pulsador "K1"). No se
//   suma a un error R4 del mismo componente (cambio 7). Lo que nombra ese
//   prefijo sale de una tabla por prefijo (T35, ajuste 1 de Bruno).
// - R6. Auxiliar NC con un borne en la misma red que un borne de su propia
//   bobina, si esa red no tiene nombre de alimentación.
// - R7. Borne de un símbolo conocido sin ningún extremo de cable.
// - R8. Cable con algún extremo libre.
// - R9. Fuente sin etiqueta: no da nombre de red. Solo Fase y Neutro
//   (`nombraRed`): la trifásica nombra sus bornes y su etiqueta es libre (T34).
// - R10 (T29). Fase «L» en una hoja con alguna Fase «L1», «L2» o «L3», por
//   etiqueta normalizada («l1» cuenta como «L1»), o con una fuente de varios
//   bornes que tiene L1, L2 o L3 (la trifásica, T35 D15-A). Para Bornera son
//   fases distintas (D7). Marca cada Fase «L».
// - R11 (T29). Conexión aparente que ya está en la hoja. Necesita la
//   geometría: no la da `validar` sino `avisosR11` (src/core/model/aparentes.ts).
//
// Por documento (I4b, docs/plan-I4b.md): con `externas` (lo de las otras
// hojas), R2, R4, R5 y R10 miran todo el documento, como si las hojas fueran
// una (`hojasUnidas`): la misma etiqueta es lo mismo en todas. R1, R3 y R6 a
// R9 siguen siendo de cada hoja (un cable no sale de su hoja). Sin etiqueta,
// nada se asocia, tampoco entre hojas.
//
// `validar(hoja, reglas)` con un subconjunto da lo mismo que filtrar el
// resultado completo: cada regla se decide sola (R5 mira la condición de R4
// aunque R4 no se pida).

import { buscarSimbolo, esBobina, esFuente, esSeguidor, leerTiempo, nombraRed, SIMBOLOS, sigueABobina, type DefinicionSimbolo, type Temporizador } from "../symbols";
import type { Componente, Hoja } from "./documento";
import { esTitular, prefijoDe } from "./etiquetado";
import { normalizarEtiqueta } from "./etiquetas";
import { redes } from "./redes";

// ── Tipos ──────────────────────────────────────────────────────────────────

export type Regla = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7" | "R8" | "R9" | "R10" | "R11";

/** Las reglas de `validar`, en su orden. R11 va aparte (`avisosR11`): necesita la geometría. */
export const TODAS: readonly Regla[] = ["R1", "R2", "R3", "R4", "R5", "R6", "R7", "R8", "R9", "R10"];

export type Severidad = "error" | "aviso";

/** De qué es una bobina o un contacto que la sigue (R2, T55): de contactor o de un tipo de KT. */
export type ClaseBobina = "contactor" | Temporizador;

/**
 * Un resultado de una regla. `id` es el componente marcado (el cable en R8).
 * Las etiquetas van normalizadas; los nombres, como en la biblioteca.
 */
export type Aviso =
  | { readonly regla: "R1"; readonly severidad: "aviso"; readonly id: string }
  /**
   * `termico`: es un contacto del térmico (95-96, 97-98) y falta su relé térmico, no una bobina (T36).
   * Error (T55): `contacto` y `bobina`, de qué son si no coinciden; `repetido`, otro 15-16-18 con la etiqueta.
   * Aviso (T56): `tiempo`, el de la bobina KT que no vale, tal cual.
   */
  | {
      readonly regla: "R2";
      readonly severidad: Severidad;
      readonly id: string;
      readonly etiqueta: string;
      readonly termico?: true;
      readonly rele?: true;
      readonly contacto?: ClaseBobina;
      readonly bobina?: ClaseBobina;
      readonly repetido?: true;
      readonly tiempo?: string;
    }
  /** `nombre`: el del símbolo ("Bobina de contactor"). */
  | { readonly regla: "R3"; readonly severidad: "aviso"; readonly id: string; readonly nombre: string }
  /**
   * `otro`: el nombre del símbolo de otro titular del grupo (el primero en el
   * documento; del mismo tipo, si es aviso). `hoja`: la de ese otro, contada
   * desde 0, si está en otra hoja (I4b).
   */
  | { readonly regla: "R4"; readonly severidad: Severidad; readonly id: string; readonly etiqueta: string; readonly otro: string; readonly hoja?: number }
  /** `nombre`: el del símbolo marcado; `de`: lo que nombra ese prefijo ("bobina"). */
  | { readonly regla: "R5"; readonly severidad: "aviso"; readonly id: string; readonly etiqueta: string; readonly nombre: string; readonly de: string }
  | { readonly regla: "R6"; readonly severidad: "aviso"; readonly id: string; readonly etiqueta: string }
  | { readonly regla: "R7"; readonly severidad: "aviso"; readonly id: string; readonly borne: string }
  | { readonly regla: "R8"; readonly severidad: "aviso"; readonly id: string }
  | { readonly regla: "R9"; readonly severidad: "aviso"; readonly id: string }
  /** `otras`: las fases L1, L2 o L3 de la hoja, como se muestran ("L1 y L3"). */
  | { readonly regla: "R10"; readonly severidad: "aviso"; readonly id: string; readonly otras: string }
  /** `tipo`: el del conflicto (`TipoAparente`); `x`, `y`: dónde se marca. */
  | { readonly regla: "R11"; readonly severidad: "aviso"; readonly id: string; readonly tipo: TipoAparente; readonly x: number; readonly y: number };

/**
 * Un componente de otra hoja con etiqueta (I4b), para las reglas que miran
 * todo el documento: una bobina, un relé térmico, un relé de fases o de
 * sobrecorriente (R2) o un titular (R4 y R5).
 */
export interface Externo {
  /** Su hoja, contada desde 0. */
  readonly hoja: number;
  readonly tipo: string;
  readonly def: DefinicionSimbolo | undefined;
}

/**
 * Lo que `validar` necesita de las otras hojas del documento (I4b): R2, R4,
 * R5 y R10 son por documento. Sin esto, `validar` mira solo la hoja (una
 * hoja sola, los bancos). Con esto, da lo mismo que `validar` sobre las
 * hojas unidas (`hojasUnidas`), salvo que R4 anota en `hoja` la del otro.
 */
export interface Externas {
  /** La hoja que se valida, contada desde 0: R4 ordena el grupo por hoja. */
  readonly hoja: number;
  /**
   * Los de las otras hojas con la etiqueta `e` (normalizada, no vacía), en el
   * orden del documento: por hoja y, en cada una, en su orden. Vacío si no hay.
   */
  conEtiqueta(e: string): readonly Externo[];
  /** Alguna otra hoja tiene esa fase numerada, L1, L2 o L3 (R10). */
  numerada(fase: string): boolean;
}

const SIN_EXTERNOS: readonly Externo[] = [];

/** Los conflictos de `problemasTrazado` y `problemasComponente` que son conexiones aparentes (R11). */
export type TipoAparente = "borne" | "borneBorne" | "borneSuelto" | "cruce" | "cuerpo" | "cuerpoCuerpo" | "encimado" | "suelto" | "toca";

/** Nombre de un símbolo que no está en la biblioteca: el mismo que dibuja el editor (`SIMBOLO_DESCONOCIDO`). */
const NOMBRE_DESCONOCIDO = "Símbolo desconocido";

// ── Clases ─────────────────────────────────────────────────────────────────

/** Contacto a mano (pulsador o selector): un titular con accionamiento. Puede tener varios contactos con la misma etiqueta. */
function esContactoManual(def: DefinicionSimbolo | undefined): boolean {
  return def !== undefined && def.accionamiento !== undefined && esTitular(def);
}

/** Auxiliar NC: el contacto de R6 (no el conmutado del KT, T55). El editor lo usa para R6 en las redes tocadas (T19, etapa 3b). */
export function esAuxiliarNC(def: DefinicionSimbolo | undefined): boolean {
  return def?.elemento === "contacto_nc" && sigueABobina(def) && def.conmutados === undefined;
}

/** El 15-16-18 de un KT (T55): sigue a bobina, con conmutados. Uno por KT (R2); cuenta entre hojas. */
function esConmutadoKT(def: DefinicionSimbolo | undefined): boolean {
  return def !== undefined && def.conmutados !== undefined && sigueABobina(def);
}

/** La clase de una bobina o de un contacto que la sigue (R2, T55). */
export function claseBobina(def: DefinicionSimbolo | undefined): ClaseBobina {
  return def?.temporizador ?? "contactor";
}

/** Primera palabra del nombre: "Bobina de contactor" da "Bobina". */
function primeraPalabra(nombre: string): string {
  return nombre.split(" ")[0] ?? "";
}

/** El nombre con la primera letra en minúscula: "Pulsador NA" da "pulsador NA". */
function enMinuscula(nombre: string): string {
  return nombre.charAt(0).toLowerCase() + nombre.slice(1);
}

/** Si la primera palabra del nombre es femenina (termina en "a": bobina, lámpara). */
function esFemenino(nombre: string): boolean {
  return primeraPalabra(nombre).toLowerCase().endsWith("a");
}

/**
 * Prefijo → lo que nombra, en minúscula (R5). Un nombre neutro por prefijo
 * (T35, ajuste 1 de Bruno): Q es de varios símbolos (termomagnética,
 * diferencial, guardamotor, seccionador) y el del primero de la biblioteca
 * no diría la verdad. Tampoco se toma el símbolo de la hoja que lleva el
 * prefijo: el R5 de un componente dependería de otros grupos de etiqueta, y
 * el editor lo recalcula por grupo. K y H dicen lo de antes; S, «aparato de
 * mando» (T36, D19-A: pulsador, selector, seta y final); G, «fuente», y T,
 * «transformador» (T39); B, «sensor» (sensores, presostato y termostato), e
 * Y, «electroválvula» (T40); KT, «relé temporizador» (T55). Todo prefijo de
 * la biblioteca está acá (test).
 */
export const NOMBRES_PREFIJO: ReadonlyMap<string, string> = new Map([
  ["K", "bobina"],
  ["S", "aparato de mando"],
  ["H", "lámpara"],
  ["Q", "protección o maniobra"],
  ["F", "protección"],
  ["M", "motor"],
  ["G", "fuente"],
  ["T", "transformador"],
  ["B", "sensor"],
  ["Y", "electroválvula"],
  ["KT", "relé temporizador"],
]);

/** El tipo de la Fase (R10). */
const FASE = "fuente.fase";

/** Las fases numeradas de R10. */
const FASES_NUMERADAS: readonly string[] = ["L1", "L2", "L3"];

/** "L1", "L1 y L2", "L1, L2 y L3". */
export function listaY(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres.join("");
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/**
 * R10: el texto de las fases numeradas de la hoja ("L1 y L3"), o "" si no hay
 * ninguna. `presentes` son etiquetas normalizadas de fases.
 */
export function otrasFasesR10(presentes: (nombre: string) => boolean): string {
  return listaY(FASES_NUMERADAS.filter(presentes));
}

/** True si el componente es una Fase con etiqueta normalizada `e` igual a «L» (la que marca R10). */
export function esFaseL(tipo: string, e: string): boolean {
  return tipo === FASE && e === "L";
}

const SIN_FASES: readonly string[] = [];

/** Fase «L1», «L2» o «L3»: su etiqueta, en un arreglo armado una vez. */
const UNA_FASE: ReadonlyMap<string, readonly string[]> = new Map(FASES_NUMERADAS.map((f) => [f, [f]]));

/**
 * Las fuentes de varios bornes (las trifásicas) por tipo → sus bornes L1, L2
 * o L3 (T35, D15-A): de la definición, sin la tabla de papeles de `sim/`.
 */
const FASES_DE_FUENTE: ReadonlyMap<string, readonly string[]> = new Map(
  SIMBOLOS.filter((d) => esFuente(d) && !nombraRed(d)).map((d) => [d.tipo, d.bornes.map((b) => b.nombre).filter((n) => FASES_NUMERADAS.includes(n))]),
);

/**
 * Las fases L1, L2 y L3 que el componente pone en la hoja (las que hacen
 * saltar R10): la etiqueta de una Fase «L1» a «L3», o los bornes L1 a L3 de
 * una trifásica. No arma arreglos en cada llamada.
 */
export function fasesNumeradasDe(tipo: string, e: string): readonly string[] {
  if (tipo === FASE) return UNA_FASE.get(e) ?? SIN_FASES;
  return FASES_DE_FUENTE.get(tipo) ?? SIN_FASES;
}

/** Etiqueta numerada: letras y número ("K01" es K y 1). La misma forma que numera T17. */
const NUMERADA = /^([A-Z]+)(\d+)$/;

/** El relé térmico (elemento de potencia) al que siguen 95-96 y 97-98 por la etiqueta (R2, T36). */
const TIPO_RELE_TERMICO = "proteccion.termico";

/** Los relés a los que siguen 11-14 y 11-12 por la etiqueta (R2, T46). */
const TIPOS_RELE: ReadonlySet<string> = new Set(["rele.fases", "proteccion.sobrecorriente"]);

// ── Validar ────────────────────────────────────────────────────────────────

/** Lo que se sabe de cada componente, en el orden de la hoja. */
interface Datos {
  c: Componente;
  def: DefinicionSimbolo | undefined;
  /** Etiqueta normalizada. */
  e: string;
}

/** R4 de un componente: con qué severidad y a quién nombra (`hoja`: la del otro, si está en otra). */
interface Repetida {
  severidad: Severidad;
  otro: string;
  hoja?: number;
}

const clave = (comp: string, borne: string) => `${comp}\u0000${borne}`;

/** Lo que sigue R2 por la etiqueta: una bobina, un relé térmico, o un relé de fases o de sobrecorriente. */
const esTermico = (def: DefinicionSimbolo | undefined) => def?.tipo === TIPO_RELE_TERMICO;
const esRele = (def: DefinicionSimbolo | undefined) => def !== undefined && TIPOS_RELE.has(def.tipo);

/**
 * Si un componente con etiqueta cuenta para las otras hojas (I4b, `Externo`):
 * una bobina, un relé térmico, un relé de fases o de sobrecorriente, o un
 * titular. Los seguidores no, salvo el 15-16-18 del KT (R2: uno por etiqueta, T55).
 */
export function cuentaEntreHojas(def: DefinicionSimbolo | undefined): boolean {
  return esBobina(def) || esTermico(def) || esRele(def) || esTitular(def) || esConmutadoKT(def);
}

/** Alguno de `externos` cumple `es` (R2 en otra hoja, I4b). */
function hayExterno(externos: readonly Externo[], es: (def: DefinicionSimbolo | undefined) => boolean): boolean {
  for (const x of externos) if (es(x.def)) return true;
  return false;
}

/**
 * Los avisos de la hoja, en un orden fijo: primero los componentes, en el
 * orden de la hoja (y en cada uno, por regla; los de R7, por borne en el
 * orden de su definición); después los cables (R8), en el orden de la hoja.
 * Con `reglas`, solo esas: da lo mismo que filtrar el resultado completo.
 * Con `externas` (I4b), R2, R4, R5 y R10 miran también las otras hojas.
 */
export function validar(hoja: Hoja, reglas: Iterable<Regla> = TODAS, externas?: Externas): Aviso[] {
  const activas = new Set(reglas);
  const deOtras = (e: string): readonly Externo[] => (externas ? externas.conEtiqueta(e) : SIN_EXTERNOS);
  const datos: Datos[] = hoja.componentes.map((c) => ({ c, def: buscarSimbolo(c.tipo), e: normalizarEtiqueta(c.etiqueta) }));

  // Una pasada: las etiquetas de las bobinas y los titulares por etiqueta.
  const etiquetasBobina = new Set<string>();
  /** Por etiqueta (T55): la clase de su primera bobina y cuántos 15-16-18 la siguen. */
  const claseDe = new Map<string, ClaseBobina>();
  const conmutadosKT = new Map<string, number>();
  const etiquetasTermico = new Set<string>();
  const etiquetasRele = new Set<string>();
  const titulares = new Map<string, number[]>();
  for (let i = 0; i < datos.length; i++) {
    const { def, e } = datos[i]!;
    if (e === "") continue;
    if (esBobina(def)) {
      if (!etiquetasBobina.has(e)) claseDe.set(e, claseBobina(def));
      etiquetasBobina.add(e);
    } else if (esConmutadoKT(def)) conmutadosKT.set(e, (conmutadosKT.get(e) ?? 0) + 1);
    else if (esTermico(def)) etiquetasTermico.add(e);
    else if (esRele(def)) etiquetasRele.add(e);
    if (esTitular(def)) {
      let lista = titulares.get(e);
      if (!lista) titulares.set(e, (lista = []));
      lista.push(i);
    }
  }

  // R4 (y la condición de R5): se decide por grupo.
  const repetidas = activas.has("R4") || activas.has("R5") ? titularesRepetidos(datos, titulares, externas) : new Map<number, Repetida>();
  const marcadosR6 = activas.has("R6") ? ncEnSuRama(hoja, datos, etiquetasBobina) : new Set<string>();
  let otrasR10 = "";
  if (activas.has("R10")) {
    const numeradas = new Set<string>();
    for (const { c, e } of datos) for (const f of fasesNumeradasDe(c.tipo, e)) numeradas.add(f);
    otrasR10 = otrasFasesR10((n) => numeradas.has(n) || (externas?.numerada(n) ?? false));
  }

  let conCable: Set<string> | null = null;
  if (activas.has("R7")) {
    conCable = new Set<string>();
    for (const w of hoja.cables) {
      for (const x of [w.desde, w.hasta]) if (x.tipo === "borne") conCable.add(clave(x.comp, x.borne));
    }
  }

  const avisos: Aviso[] = [];
  for (let i = 0; i < datos.length; i++) {
    const { c, def, e } = datos[i]!;
    const id = c.id;
    if (activas.has("R1") && def !== undefined && esSeguidor(def) && e === "") avisos.push({ regla: "R1", severidad: "aviso", id });
    if (activas.has("R2") && e !== "") {
      if (sigueABobina(def)) {
        const r2 = r2Bobina(def!, e, claseDe.get(e), conmutadosKT.get(e) ?? 0, deOtras);
        if (r2) avisos.push({ regla: "R2", id, etiqueta: e, ...r2 });
      } else if (def?.accionamiento === "termico") {
        if (!etiquetasTermico.has(e) && !hayExterno(deOtras(e), esTermico)) avisos.push({ regla: "R2", severidad: "aviso", id, etiqueta: e, termico: true });
      } else if (def?.accionamiento === "rele") {
        if (!etiquetasRele.has(e) && !hayExterno(deOtras(e), esRele)) avisos.push({ regla: "R2", severidad: "aviso", id, etiqueta: e, rele: true });
      } else if (def?.temporizador !== undefined && esBobina(def)) {
        // T56 (D-T56-1 A): un tiempo que no vale simula con 5 s y avisa.
        const tiempo = c.params?.["tiempo"];
        if (tiempo !== undefined && leerTiempo(tiempo) === null) avisos.push({ regla: "R2", severidad: "aviso", id, etiqueta: e, tiempo });
      }
    }
    const prefijo = prefijoDe(def);
    if (activas.has("R3") && prefijo !== null && e === "") avisos.push({ regla: "R3", severidad: "aviso", id, nombre: def!.nombre });
    const repetida = repetidas.get(i);
    if (activas.has("R4") && repetida) {
      const { severidad, otro, hoja: otraHoja } = repetida;
      avisos.push(otraHoja === undefined ? { regla: "R4", severidad, id, etiqueta: e, otro } : { regla: "R4", severidad, id, etiqueta: e, otro, hoja: otraHoja });
    }
    if (activas.has("R5") && prefijo !== null && repetida?.severidad !== "error") {
      const m = NUMERADA.exec(e);
      const de = m && m[1] !== prefijo ? NOMBRES_PREFIJO.get(m[1]!) : undefined;
      if (de !== undefined) avisos.push({ regla: "R5", severidad: "aviso", id, etiqueta: e, nombre: def!.nombre, de });
    }
    if (marcadosR6.has(id)) avisos.push({ regla: "R6", severidad: "aviso", id, etiqueta: e });
    if (conCable && def) {
      for (const b of def.bornes) if (!conCable.has(clave(id, b.nombre))) avisos.push({ regla: "R7", severidad: "aviso", id, borne: b.nombre });
    }
    if (activas.has("R9") && nombraRed(def) && e === "") avisos.push({ regla: "R9", severidad: "aviso", id });
    if (otrasR10 !== "" && esFaseL(c.tipo, e)) avisos.push({ regla: "R10", severidad: "aviso", id, otras: otrasR10 });
  }

  if (activas.has("R8")) {
    for (const w of hoja.cables) {
      if (w.desde.tipo === "libre" || w.hasta.tipo === "libre") avisos.push({ regla: "R8", severidad: "aviso", id: w.id });
    }
  }
  return avisos;
}

/**
 * R2 de un contacto que sigue a bobina, con etiqueta `e` (T55). `clase`: la de
 * la primera bobina de la hoja con esa etiqueta (undefined si no hay);
 * `conmutados`: cuántos 15-16-18 de la hoja la siguen. Sin bobina en el
 * documento, aviso (como antes). Con la bobina de otra clase, error (la que se
 * nombra: la primera de la hoja, o de las otras hojas). Un 15-16-18 con otro
 * de la misma etiqueta, en esta hoja o en otra, error. Dos bobinas con la
 * misma etiqueta ya son error de R4: se mira la primera. Las otras hojas, solo
 * si hace falta.
 */
function r2Bobina(
  def: DefinicionSimbolo,
  e: string,
  clase: ClaseBobina | undefined,
  conmutados: number,
  deOtras: (e: string) => readonly Externo[],
): { severidad: Severidad; contacto?: ClaseBobina; bobina?: ClaseBobina; repetido?: true } | null {
  const kt = esConmutadoKT(def);
  if (clase === undefined || (kt && conmutados < 2)) {
    for (const x of deOtras(e)) {
      if (esBobina(x.def)) clase ??= claseBobina(x.def);
      else if (kt && esConmutadoKT(x.def)) conmutados++;
    }
  }
  if (clase === undefined) return { severidad: "aviso" };
  const propia = claseBobina(def);
  if (clase !== propia) return { severidad: "error", contacto: propia, bobina: clase };
  if (kt && conmutados >= 2) return { severidad: "error", repetido: true };
  return null;
}

/**
 * R4 por grupo de titulares con la misma etiqueta (cambio 6): índice en
 * `datos` → severidad y el nombre del otro. Error en todos si en el grupo
 * hay alguno que no es un contacto a mano. Si son todos contactos a mano,
 * aviso solo en los que comparten tipo con otro (NA y NC juntos se permiten).
 * Con `externas` (I4b), el grupo suma los titulares de las otras hojas, en
 * el orden del documento (los de las hojas de antes, los de esta, los de
 * después): el otro que se nombra es el primero del documento.
 */
function titularesRepetidos(datos: readonly Datos[], titulares: ReadonlyMap<string, readonly number[]>, externas?: Externas): Map<number, Repetida> {
  const salida = new Map<number, Repetida>();
  for (const [e, grupo] of titulares) {
    const externos = externas ? externas.conEtiqueta(e) : SIN_EXTERNOS;
    if (externos.length === 0) {
      if (grupo.length >= 2) repetidosDeGrupo(grupo.map((i) => miembroLocal(datos, i)), salida);
      continue;
    }
    const miembros: Miembro[] = [];
    for (const x of externos) if (x.hoja < externas!.hoja && esTitular(x.def)) miembros.push(miembroExterno(x));
    for (const i of grupo) miembros.push(miembroLocal(datos, i));
    for (const x of externos) if (x.hoja > externas!.hoja && esTitular(x.def)) miembros.push(miembroExterno(x));
    if (miembros.length >= 2) repetidosDeGrupo(miembros, salida);
  }
  return salida;
}

/** Un titular de un grupo de R4: de esta hoja (`local`, su índice en `datos`) o de otra (`hoja`). */
interface Miembro {
  local: number | null;
  hoja: number | undefined;
  tipo: string;
  def: DefinicionSimbolo | undefined;
}

function miembroLocal(datos: readonly Datos[], i: number): Miembro {
  const d = datos[i]!;
  return { local: i, hoja: undefined, tipo: d.c.tipo, def: d.def };
}

function miembroExterno(x: Externo): Miembro {
  return { local: null, hoja: x.hoja, tipo: x.tipo, def: x.def };
}

/** R4 de los titulares de esta hoja en un grupo de dos o más, en el orden del documento. */
function repetidosDeGrupo(grupo: readonly Miembro[], salida: Map<number, Repetida>): void {
  const otroDe = (lista: readonly Miembro[], m: Miembro, severidad: Severidad): Repetida => {
    const o = lista[0] === m ? lista[1]! : lista[0]!;
    const otro = o.def?.nombre ?? NOMBRE_DESCONOCIDO;
    return o.hoja === undefined ? { severidad, otro } : { severidad, otro, hoja: o.hoja };
  };
  if (!grupo.every((m) => esContactoManual(m.def))) {
    for (const m of grupo) if (m.local !== null) salida.set(m.local, otroDe(grupo, m, "error"));
    return;
  }
  const porTipo = new Map<string, Miembro[]>();
  for (const m of grupo) {
    let lista = porTipo.get(m.tipo);
    if (!lista) porTipo.set(m.tipo, (lista = []));
    lista.push(m);
  }
  for (const mismos of porTipo.values()) {
    if (mismos.length < 2) continue;
    for (const m of mismos) if (m.local !== null) salida.set(m.local, otroDe(mismos, m, "aviso"));
  }
}

/**
 * R6: los ids de los auxiliares NC con un borne en una red sin nombre de
 * alimentación donde también hay un borne de una bobina con su misma
 * etiqueta. `redes()` recorre la hoja entera: se llama solo si hay algún NC
 * con la etiqueta de una bobina.
 */
function ncEnSuRama(hoja: Hoja, datos: readonly Datos[], etiquetasBobina: ReadonlySet<string>): Set<string> {
  const candidatos = new Map<string, string>();
  for (const { c, def, e } of datos) if (e !== "" && esAuxiliarNC(def) && etiquetasBobina.has(e)) candidatos.set(c.id, e);
  const marcados = new Set<string>();
  if (candidatos.size === 0) return marcados;

  const etiquetaBobina = new Map<string, string>();
  for (const { c, def, e } of datos) if (e !== "" && esBobina(def)) etiquetaBobina.set(c.id, e);
  for (const red of redes(hoja)) {
    if (red.nombres.length > 0) continue;
    let bobinas: Set<string> | null = null;
    for (const b of red.bornes) {
      const e = etiquetaBobina.get(b.comp);
      if (e !== undefined) (bobinas ??= new Set()).add(e);
    }
    if (!bobinas) continue;
    for (const b of red.bornes) {
      const e = candidatos.get(b.comp);
      if (e !== undefined && bobinas.has(e)) marcados.add(b.comp);
    }
  }
  return marcados;
}

/**
 * True si hay algún auxiliar NC con la etiqueta de una bobina de la hoja: la
 * única forma de que R6 dé algo. Una pasada por los componentes, sin
 * `redes()`. El editor la usa para saber si un cambio de cables puede mover
 * R6 (T19, etapa 2).
 */
export function hayCandidatosR6(hoja: Hoja): boolean {
  const bobinas = new Set<string>();
  const nc = new Set<string>();
  for (const c of hoja.componentes) {
    const def = buscarSimbolo(c.tipo);
    const bobina = esBobina(def);
    const auxiliarNC = esAuxiliarNC(def);
    if (!bobina && !auxiliarNC) continue;
    const e = normalizarEtiqueta(c.etiqueta);
    if (e === "") continue;
    if (bobina) bobinas.add(e);
    else nc.add(e);
  }
  for (const e of nc) if (bobinas.has(e)) return true;
  return false;
}

// ── Textos y cuentas ───────────────────────────────────────────────────────

/**
 * Etiqueta repetida (T17, D-manuales B): "Otra bobina de contactor ya se
 * llama K1.", con el nombre del símbolo del otro titular. El artículo sale de
 * la primera palabra del nombre: "Otra" si termina en "a" (bobina, lámpara),
 * "Otro" si no (pulsador, símbolo). Es el texto de R4. Con `hoja` (la del
 * otro, contada desde 0, si está en otra hoja; I4b): "… ya se llama K1 en
 * la hoja 2.", por número, como las referencias (D15 A).
 */
export function textoRepetida(nombreOtro: string, etiqueta: string, hoja?: number): string {
  const donde = hoja === undefined ? "" : ` en la hoja ${hoja + 1}`;
  return `${esFemenino(nombreOtro) ? "Otra" : "Otro"} ${enMinuscula(nombreOtro)} ya se llama ${etiqueta}${donde}.`;
}

/** R11: qué se ve, en presente (los mensajes de la previa van en condicional). */
const TEXTO_APARENTE: Readonly<Record<TipoAparente, string>> = {
  borne: "Conexión aparente: un cable pasa sobre un borne sin conectarse.",
  borneBorne: "Conexión aparente: dos bornes encimados sin conectarse.",
  borneSuelto: "Conexión aparente: un borne sobre el extremo suelto de un cable.",
  cruce: "Conexión aparente: dos cables se cruzan en una T sin unirse.",
  cuerpo: "Conexión aparente: un cable atraviesa el cuerpo de un símbolo.",
  cuerpoCuerpo: "Conexión aparente: dos símbolos encimados.",
  encimado: "Conexión aparente: dos cables encimados.",
  suelto: "Conexión aparente: un cable pasa por el extremo suelto de otro.",
  toca: "Conexión aparente: un cable toca otro sin conectarse.",
};

/** Cómo se nombra cada clase en R2 (T55): «La bobina KT1 es de contactor y este contacto, de temporizador a la conexión». */
const DE_CLASE: Readonly<Record<ClaseBobina, string>> = {
  contactor: "de contactor",
  conexion: "de temporizador a la conexión",
  desconexion: "de temporizador a la desconexión",
};

/** La línea que se muestra de un aviso (en la barra o en el panel). */
export function textoAviso(a: Aviso): string {
  switch (a.regla) {
    case "R1":
      return "Contacto sin etiqueta: no sigue a ninguna bobina.";
    case "R2":
      if (a.tiempo !== undefined) return `El tiempo de ${a.etiqueta} («${a.tiempo}») no vale: va de 0,1 a 3600 s. Simula con 5 s.`;
      return a.repetido
        ? `Otro contacto 15-16-18 ya sigue a ${a.etiqueta}: el temporizador tiene uno solo.`
        : a.contacto !== undefined && a.bobina !== undefined
          ? `La bobina ${a.etiqueta} es ${DE_CLASE[a.bobina]} y este contacto, ${DE_CLASE[a.contacto]}.`
          : a.termico
            ? `No hay ningún relé térmico ${a.etiqueta} para este contacto.`
            : a.rele
              ? `No hay ningún relé ${a.etiqueta} para este contacto.`
              : `No hay ninguna bobina ${a.etiqueta} para este contacto.`;
    case "R3":
      return `${a.nombre} sin etiqueta: escribila en Propiedades.`;
    case "R4":
      return textoRepetida(a.otro, a.etiqueta, a.hoja);
    case "R5":
      return `${a.etiqueta} es nombre de ${a.de} y esto es ${esFemenino(a.nombre) ? "una" : "un"} ${enMinuscula(a.nombre)}.`;
    case "R6":
      return `El NC ${a.etiqueta} corta a su propia bobina. ¿Es el enclavamiento de otro contactor?`;
    case "R7":
      return `Borne ${a.borne} sin conectar.`;
    case "R8":
      return "Cable con un extremo suelto.";
    case "R9":
      return "Alimentación sin nombre de red.";
    case "R10":
      return `Fase L junto con ${a.otras}: para Bornera son fases distintas.`;
    case "R11":
      return TEXTO_APARENTE[a.tipo];
  }
}

/** Cuántos errores y cuántos avisos hay. */
export function contarAvisos(avisos: Iterable<Aviso>): { errores: number; avisos: number } {
  let errores = 0;
  let resto = 0;
  for (const a of avisos) {
    if (a.severidad === "error") errores++;
    else resto++;
  }
  return { errores, avisos: resto };
}
