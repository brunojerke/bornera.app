// Referencias cruzadas (T18): debajo de cada bobina, la lista de sus
// contactos. Puro y sin DOM: devuelve las filas de cada bobina y el editor
// las guarda (src/editor/referenciasHoja.ts, etapa 2). No se guarda en el
// .brn: se deriva de la hoja. Detalle en docs/archivo/plan-T18.md, sección 2.
//
// Palabras:
// - Bobina: símbolo con `elemento: "bobina"` (`esBobina`).
// - Contacto seguidor: símbolo con `accionamiento: "bobina"` (`sigueABobina`);
//   hoy, los auxiliares NA y NC.
// - Lista de una bobina: las filas de los contactos seguidores de su hoja con
//   su misma etiqueta, normalizada (`normalizarEtiqueta`) y no vacía.
// - Fila: un contacto: clase (NA o NC), sus bornes y dónde está.
//
// Casos (sin avisos: todo aviso es de T19): una bobina sin contactos, o sin
// etiqueta, no tiene lista; un contacto sin bobina, sin etiqueta o con la
// etiqueta de algo que no es bobina no aparece en ninguna; dos bobinas con la
// misma etiqueta muestran la misma lista; un símbolo desconocido no cuenta.
//
// Entre hojas (I4b2, D15 A): la lista de una bobina suma los contactos de las
// otras hojas con su etiqueta (los da `externos`, de ReferenciasDocumento).
// Un contacto de otra hoja lleva el número de su hoja: «NA 13-14 (2: 10, 11)»;
// los de la hoja de la bobina, no. El número es el lugar de la hoja (desde 1):
// renombrar una hoja no lo cambia; reordenarlas, sí.

import { buscarSimbolo, esBobina, polosDe, sigueABobina, type DefinicionSimbolo } from "../symbols";
import type { Hoja } from "./documento";
import { normalizarEtiqueta } from "./etiquetas";

/** NA, NC o, en el 15-16-18 del KT (T55), «NC/NA»: un conmutado. */
export type ClaseContacto = "NA" | "NC" | "NC/NA";

/**
 * Dónde está un contacto: su hoja y su punto en unidades de grilla. El punto
 * es `Componente.x` e `y`, el centro del símbolo: lo mismo que muestra la
 * barra de estado con el cursor sobre ese centro (origen en el (0, 0) de la
 * grilla, Y hacia abajo, enteros).
 */
export interface Ubicacion {
  readonly hoja: number;
  readonly x: number;
  readonly y: number;
}

export interface FilaReferencia {
  /** Id del contacto. */
  readonly contacto: string;
  readonly clase: ClaseContacto;
  /** Nombres de sus bornes (`bornesDeFila`): "13", "14". Ordenan las filas. */
  readonly bornes: readonly string[];
  /**
   * Sus polos (T35, D16-A): el arreglo de `polosDe`, sin copiar. Son los que
   * se escriben: «1-2, 3-4, 5-6» en el principal, «13-14» en un auxiliar.
   */
  readonly polos: readonly (readonly [string, string])[];
  readonly ubicacion: Ubicacion;
}

/** Id de bobina → sus filas, en orden. Solo las bobinas con al menos una fila. */
export type Referencias = ReadonlyMap<string, readonly FilaReferencia[]>;

/**
 * Los bornes de una fila. Es la única fuente: hoy, los nombres de la
 * definición (D0-A, bornes fijos: 13-14 y 21-22). El número de orden de los
 * auxiliares cambia solo esta función.
 */
export function bornesDeFila(def: DefinicionSimbolo): string[] {
  return def.bornes.map((b) => b.nombre);
}

/** Un contacto de una lista, con su lugar en la hoja para desempatar (-1: de otra hoja). */
interface Pendiente {
  fila: FilaReferencia;
  indice: number;
}

const NUMERO = /^\d+$/;

/** Una bobina sin contactos en ninguna hoja (marca de la lista vacía; no sale). */
const NINGUNA: readonly FilaReferencia[] = [];

/** Dos nombres de borne: como números si los dos lo son ("9" antes que "13"); si no, como texto. */
function compararBorne(a: string, b: string): number {
  if (NUMERO.test(a) && NUMERO.test(b)) {
    const d = Number(a) - Number(b);
    if (d !== 0) return d;
  }
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Orden de las filas: por el primer borne, después por hoja (I4b2), por
 * (y, x) y, a igualdad, en el de la hoja. Dos contactos de otra hoja en el
 * mismo punto y con el mismo borne (raro) desempatan por id.
 */
function compararPendientes(a: Pendiente, b: Pendiente): number {
  return (
    compararBorne(a.fila.bornes[0] ?? "", b.fila.bornes[0] ?? "") ||
    a.fila.ubicacion.hoja - b.fila.ubicacion.hoja ||
    a.fila.ubicacion.y - b.fila.ubicacion.y ||
    a.fila.ubicacion.x - b.fila.ubicacion.x ||
    a.indice - b.indice ||
    (a.fila.contacto < b.fila.contacto ? -1 : a.fila.contacto > b.fila.contacto ? 1 : 0)
  );
}

/**
 * La fila de un contacto seguidor (`sigueABobina`) en el punto (x, y) de la
 * hoja `hoja` (índice). Undefined si no es un seguidor.
 */
export function filaDeContacto(id: string, def: DefinicionSimbolo | undefined, hoja: number, x: number, y: number): FilaReferencia | undefined {
  if (!def || !sigueABobina(def)) return undefined;
  return {
    contacto: id,
    clase: def.conmutados !== undefined ? "NC/NA" : def.elemento === "contacto_nc" ? "NC" : "NA",
    bornes: bornesDeFila(def),
    polos: polosDe(def),
    ubicacion: { hoja, x, y },
  };
}

/** Los contactos de las otras hojas con la etiqueta `e` (normalizada), sin orden. */
export type ExternosReferencias = (e: string) => readonly FilaReferencia[];

const SIN_EXTERNOS: ExternosReferencias = () => [];

/**
 * Las listas de las bobinas de la hoja `indiceHoja`. Una pasada por la hoja,
 * con un mapa por etiqueta; después se ordena cada lista. Las bobinas salen
 * en el orden de la hoja, y dos con la misma etiqueta comparten la misma
 * lista (el mismo arreglo, de solo lectura). No toca la hoja. `externos`
 * (I4b2): los contactos de las otras hojas, que se suman a cada lista.
 */
export function referenciasCruzadas(
  hoja: Pick<Hoja, "componentes">,
  indiceHoja = 0,
  externos: ExternosReferencias = SIN_EXTERNOS,
): Map<string, readonly FilaReferencia[]> {
  /** Las bobinas con etiqueta, en el orden de la hoja. */
  const bobinas: { id: string; etiqueta: string }[] = [];
  /** Etiqueta → sus contactos seguidores, en el orden de la hoja. */
  const contactos = new Map<string, Pendiente[]>();

  hoja.componentes.forEach((c, indice) => {
    const def = buscarSimbolo(c.tipo);
    const bobina = esBobina(def);
    if (!bobina && !sigueABobina(def)) return;
    const etiqueta = normalizarEtiqueta(c.etiqueta);
    if (etiqueta === "") return;
    if (bobina) {
      bobinas.push({ id: c.id, etiqueta });
      return;
    }
    const fila = filaDeContacto(c.id, def, indiceHoja, c.x, c.y)!;
    const lista = contactos.get(etiqueta);
    if (lista) lista.push({ fila, indice });
    else contactos.set(etiqueta, [{ fila, indice }]);
  });

  const listas = new Map<string, readonly FilaReferencia[]>();
  const salida = new Map<string, readonly FilaReferencia[]>();
  for (const { id, etiqueta } of bobinas) {
    let filas = listas.get(etiqueta);
    if (filas === undefined) {
      const propios = contactos.get(etiqueta);
      const fuera = externos(etiqueta);
      if (propios === undefined && fuera.length === 0) {
        listas.set(etiqueta, (filas = NINGUNA));
        continue;
      }
      const pendientes = propios ?? [];
      for (const fila of fuera) pendientes.push({ fila, indice: -1 });
      filas = pendientes.sort(compararPendientes).map((p) => p.fila);
      listas.set(etiqueta, filas);
    }
    if (filas !== NINGUNA) salida.set(id, filas);
  }
  return salida;
}

/**
 * La ubicación como texto, vista desde la hoja `desde` (índice): "(10, 11)",
 * con los números como los escribe la barra de estado (un negativo, con su
 * signo). Si está en otra hoja, con su número (desde 1) adelante (I4b2, D15
 * A): "(2: 10, 11)". Sin `desde`, como desde su propia hoja. Con marco
 * cambia solo esta función ("B3", "2/B3").
 */
export function textoUbicacion(u: Ubicacion, desde: number = u.hoja): string {
  return u.hoja === desde ? `(${u.x}, ${u.y})` : `(${u.hoja + 1}: ${u.x}, ${u.y})`;
}

/**
 * La línea que se dibuja bajo la bobina: "NA 13-14 (10, 11)". Un espacio entre
 * las partes (elegido con las capturas de la etapa 2: es la más corta y deja
 * más margen contra lo que está a la derecha de la lista). Con varios polos,
 * separados por coma (T35, D16-A): "NA 1-2, 3-4, 5-6 (10, 11)". Sin hoja: el
 * contacto, como desde su propia hoja (para `filas.map(textoFila)`).
 */
export function textoFila(f: FilaReferencia): string {
  return textoFilaDesde(f, f.ubicacion.hoja);
}

/** La línea de `f` bajo una bobina de la hoja `desde` (I4b2): "NA 13-14 (2: 10, 11)" si el contacto está en otra. */
export function textoFilaDesde(f: FilaReferencia, desde: number): string {
  return `${f.clase} ${textoPolos(f)} ${textoUbicacion(f.ubicacion, desde)}`;
}

/**
 * "13-14"; "1-2, 3-4, 5-6"; en un conmutado (T55), sus bornes: "15-16-18".
 * Sin polos (no debería pasar en un seguidor), nada.
 */
export function textoPolos(f: FilaReferencia): string {
  if (f.clase === "NC/NA") return f.bornes.join("-");
  const polos = f.polos;
  if (polos.length === 1) return `${polos[0]![0]}-${polos[0]![1]}`;
  return polos.map(([a, b]) => `${a}-${b}`).join(", ");
}
