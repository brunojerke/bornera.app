// Etiquetado automático (T17): las reglas, puras y sin DOM. No tocan el
// documento: devuelven qué etiqueta va en cada id, y el editor arma con eso
// el comando (src/editor/armarEtiquetas.ts). Detalle en docs/archivo/plan-T17.md,
// sección 2.
//
// Palabras:
// - Fuente: fase o neutro (`esFuente`). Su etiqueta es el nombre de la red y
//   acá nunca se toca.
// - Seguidor: contacto que sigue a otro por la etiqueta, como el auxiliar a su
//   bobina (`esSeguidor`). No se numera ni cuenta como choque.
// - Titular: todo lo demás (bobina, pulsadores, lámpara). Es lo que se numera,
//   con el prefijo de su símbolo. Un símbolo desconocido (un tipo que no está
//   en la biblioteca) es un titular sin prefijo: su etiqueta queda reservada,
//   pero nunca se numera ni se rellena (D2).
// - Choca: una etiqueta normalizada y no vacía que ya tiene un titular de la hoja.
//
// Las etiquetas se comparan normalizadas (`normalizarEtiqueta`) y las que se
// dan ya salen normalizadas. Los mapas que devuelven estas funciones traen
// solo los ids cuya etiqueta cambia.

import { buscarSimbolo, esBobina, esFuente, esSeguidor, sigueABobina, type DefinicionSimbolo } from "../symbols";
import type { Componente, Hoja } from "./documento";
import { normalizarEtiqueta } from "./etiquetas";
import type { Recorte } from "./portapapeles";

/** Lo que se lee de una hoja: sus componentes. */
type ConComponentes = Pick<Hoja, "componentes">;

// ── Clases ─────────────────────────────────────────────────────────────────

/** Titular: lo que se numera. `undefined` es un símbolo desconocido, que también es titular (D2). */
export function esTitular(def: DefinicionSimbolo | undefined): boolean {
  return def === undefined || (!esFuente(def) && !esSeguidor(def));
}

/** El prefijo con que se numera; null para la fuente, el seguidor y el símbolo desconocido. */
export function prefijoDe(def: DefinicionSimbolo | undefined): string | null {
  return def !== undefined && esTitular(def) ? (def.prefijoEtiqueta ?? null) : null;
}

/** Desde qué número se numera (T27): el `primerNumero` del símbolo, o 1. */
export function primerNumeroDe(def: DefinicionSimbolo | undefined): number {
  return def?.primerNumero ?? 1;
}

/** Las etiquetas normalizadas y no vacías de los titulares de la hoja. */
export function etiquetasDeTitulares(hoja: ConComponentes): Set<string> {
  const usadas = new Set<string>();
  for (const c of hoja.componentes) {
    if (!esTitular(buscarSimbolo(c.tipo))) continue;
    const e = normalizarEtiqueta(c.etiqueta);
    if (e !== "") usadas.add(e);
  }
  return usadas;
}

// ── Números ────────────────────────────────────────────────────────────────

/** Etiqueta numerada: letras y número ("K01" es K y 1). */
const NUMERADA = /^([A-Z]+)(\d+)$/;

/** Los números de un prefijo. */
interface NumerosDePrefijo {
  /** Los ocupados. */
  ocupados: Set<number>;
  /** Primer número → próximo candidato: de ese primer número a próximo − 1, todos ocupados. */
  proximo: Map<number, number>;
}

/**
 * Da el menor número libre de cada prefijo, desde el primer número del
 * símbolo (1, o 0 en el pulsador NC: T27). Se arma con una pasada por las
 * etiquetas usadas y después cada número sale en tiempo constante
 * (amortizado): los ocupados solo se agregan, así que el próximo libre de un
 * prefijo, desde un mismo primer número, nunca baja. Hay un cursor por primer
 * número, pero los ocupados son uno solo por prefijo: un NC y un NA nunca
 * reciben el mismo número. Con 2000 que chocan no se recorre la lista 2000 veces.
 */
class Numerador {
  private readonly porPrefijo = new Map<string, NumerosDePrefijo>();

  constructor(usadas: Iterable<string>) {
    for (const e of usadas) this.reservar(e);
  }

  /** Marca la etiqueta como usada. Una que no es letras y número no ocupa nada. */
  reservar(etiqueta: string): void {
    const m = NUMERADA.exec(normalizarEtiqueta(etiqueta));
    if (m) this.numerosDe(m[1]!).ocupados.add(Number(m[2]));
  }

  /** El menor libre del prefijo desde `desde`, que queda ocupado. */
  siguiente(prefijo: string, desde = 1): string {
    const { ocupados, proximo } = this.numerosDe(prefijo);
    let n = proximo.get(desde) ?? desde;
    while (ocupados.has(n)) n++;
    ocupados.add(n);
    proximo.set(desde, n + 1);
    return `${prefijo}${n}`;
  }

  private numerosDe(prefijo: string): NumerosDePrefijo {
    let numeros = this.porPrefijo.get(prefijo);
    if (!numeros) this.porPrefijo.set(prefijo, (numeros = { ocupados: new Set(), proximo: new Map() }));
    return numeros;
  }
}

/**
 * `prefijo + n` con el menor n ≥ `desde` que no esté en `usadas`. Se
 * comparan los números, no los textos: "K01" ocupa el 1. "S0" ocupa el 0, que
 * solo pide quien empieza en 0 (el pulsador NC, T27). Otras letras no cuentan
 * ("KA1" no ocupa el 1 de K).
 */
export function menorLibre(usadas: Iterable<string>, prefijo: string, desde = 1): string {
  return new Numerador(usadas).siguiente(prefijo, desde);
}

/** Los componentes en orden (y, x) y, a igualdad, en el de la lista (`sort` es estable). */
function enOrden(lista: readonly Componente[]): Componente[] {
  return [...lista].sort((a, b) => a.y - b.y || a.x - b.x);
}

// ── Pegar y duplicar ───────────────────────────────────────────────────────

/**
 * Las etiquetas nuevas de un lote que se pega (D-duplicar C), con `usadas`
 * = las etiquetas de los titulares de la hoja en el momento de pegar
 * (`etiquetasDeTitulares`). Devuelve id del lote → etiqueta nueva, solo para
 * lo que cambia:
 * 1. Los titulares del lote que no chocan conservan, y su etiqueta queda
 *    reservada: nadie del lote la recibe.
 * 2. Los que chocan, en orden (y, x) y, a igualdad, en el del lote, reciben
 *    el menor libre de su prefijo, desde su primer número (T27). Sin
 *    prefijo, conservan.
 * 3. Con varias bobinas de una misma etiqueta que chocan, la primera en
 *    (y, x) encabeza el grupo: los contactos del lote con esa etiqueta la
 *    siguen. Las demás reciben su número, sin contactos (D3).
 * 4. Los contactos sin su bobina en el lote, los vacíos y las fuentes conservan.
 */
export function etiquetarLote(usadas: Iterable<string>, lote: readonly Componente[]): Map<string, string> {
  const enHoja = new Set<string>();
  for (const e of usadas) enHoja.add(normalizarEtiqueta(e));
  const numerador = new Numerador(enHoja);

  const chocan: Componente[] = [];
  for (const c of enOrden(lote)) {
    const e = normalizarEtiqueta(c.etiqueta);
    if (e === "" || !esTitular(buscarSimbolo(c.tipo))) continue;
    if (enHoja.has(e)) chocan.push(c);
    else numerador.reservar(e);
  }

  const cambios = new Map<string, string>();
  /** Etiqueta vieja de una bobina que choca → la nueva de la que encabeza el grupo. */
  const encabezadas = new Map<string, string>();
  for (const c of chocan) {
    const def = buscarSimbolo(c.tipo);
    const prefijo = prefijoDe(def);
    if (prefijo === null) continue;
    const nueva = numerador.siguiente(prefijo, primerNumeroDe(def));
    cambios.set(c.id, nueva);
    const vieja = normalizarEtiqueta(c.etiqueta);
    if (esBobina(def) && !encabezadas.has(vieja)) encabezadas.set(vieja, nueva);
  }

  if (encabezadas.size > 0) {
    for (const c of lote) {
      if (!sigueABobina(buscarSimbolo(c.tipo))) continue;
      const nueva = encabezadas.get(normalizarEtiqueta(c.etiqueta));
      if (nueva !== undefined && c.etiqueta !== nueva) cambios.set(c.id, nueva);
    }
  }
  return cambios;
}

/** El recorte con las etiquetas de `cambios` (id del recorte → etiqueta). No toca el original. */
export function conEtiquetas(recorte: Recorte, cambios: ReadonlyMap<string, string>): Recorte {
  if (cambios.size === 0) return recorte;
  return {
    ...recorte,
    componentes: recorte.componentes.map((c) => {
      const etiqueta = cambios.get(c.id);
      return etiqueta === undefined ? c : { ...c, params: { ...c.params }, etiqueta };
    }),
  };
}

// ── Etiquetar los vacíos ───────────────────────────────────────────────────

/**
 * Etiquetas para los titulares vacíos de la hoja, en orden (y, x): el menor
 * libre de su prefijo, desde su primer número (el NC desde S0, el NA desde
 * S1: T27). Los seguidores, las fuentes y los titulares sin
 * prefijo quedan como están. `usadas`: las etiquetas ocupadas; por defecto,
 * las de la hoja (con varias hojas, el editor da las de todo el documento:
 * numeración por documento, I4a).
 */
export function etiquetarVacios(hoja: ConComponentes, usadas: ReadonlySet<string> = etiquetasDeTitulares(hoja)): Map<string, string> {
  const numerador = new Numerador(usadas);
  const cambios = new Map<string, string>();
  for (const c of enOrden(hoja.componentes.filter((k) => normalizarEtiqueta(k.etiqueta) === ""))) {
    const def = buscarSimbolo(c.tipo);
    const prefijo = prefijoDe(def);
    if (prefijo !== null) cambios.set(c.id, numerador.siguiente(prefijo, primerNumeroDe(def)));
  }
  return cambios;
}

// ── Renombrar una bobina ───────────────────────────────────────────────────

/** Por qué los contactos no siguieron a la bobina renombrada. */
export type MotivoSinArrastre =
  /** Otra bobina tiene la etiqueta vieja: no se sabe a cuál seguían. */
  | "otra_bobina_vieja"
  /** Otra bobina ya tiene la etiqueta nueva. */
  | "otra_bobina_nueva"
  /** La bobina queda sin etiqueta: los contactos conservan la suya. */
  | "nueva_vacia";

export interface PlanRenombrar {
  /** Id → etiqueta nueva, normalizada: el componente y, si hay arrastre, sus contactos. Solo lo que cambia. */
  cambios: Map<string, string>;
  /** Algún contacto pasó a la etiqueta nueva junto con la bobina. */
  arrastre: boolean;
  /** Por qué no hubo arrastre, si había contactos con la etiqueta vieja; si no, null. */
  motivo: MotivoSinArrastre | null;
}

/**
 * Qué cambia al ponerle `nueva` al componente `id` (D-manuales b). Si es una
 * bobina, sus contactos con la etiqueta vieja pasan a la nueva solo si se
 * cumplen las cuatro: la etiqueta vieja no está vacía, la nueva tampoco, no
 * hay otra bobina con la vieja y ninguna otra bobina tiene ya la nueva. Si
 * no, cambia solo la bobina. Tira si el componente no está en la hoja.
 */
export function planRenombrarBobina(hoja: ConComponentes, id: string, nueva: string): PlanRenombrar {
  const componente = hoja.componentes.find((c) => c.id === id);
  if (!componente) throw new Error(`No existe el componente "${id}".`);
  const etiqueta = normalizarEtiqueta(nueva);
  const cambios = new Map<string, string>();
  if (componente.etiqueta !== etiqueta) cambios.set(id, etiqueta);

  const vieja = normalizarEtiqueta(componente.etiqueta);
  if (!esBobina(buscarSimbolo(componente.tipo)) || vieja === "") return { cambios, arrastre: false, motivo: null };

  const contactos: Componente[] = [];
  let otraVieja = false;
  let otraNueva = false;
  for (const c of hoja.componentes) {
    const def = buscarSimbolo(c.tipo);
    const e = normalizarEtiqueta(c.etiqueta);
    if (sigueABobina(def)) {
      if (e === vieja) contactos.push(c);
    } else if (c !== componente && esBobina(def)) {
      if (e === vieja) otraVieja = true;
      if (e === etiqueta) otraNueva = true;
    }
  }
  if (contactos.length === 0) return { cambios, arrastre: false, motivo: null };
  if (etiqueta === "") return { cambios, arrastre: false, motivo: "nueva_vacia" };
  if (otraVieja) return { cambios, arrastre: false, motivo: "otra_bobina_vieja" };
  if (otraNueva) return { cambios, arrastre: false, motivo: "otra_bobina_nueva" };

  let arrastre = false;
  for (const c of contactos) {
    if (c.etiqueta === etiqueta) continue;
    cambios.set(c.id, etiqueta);
    arrastre = true;
  }
  return { cambios, arrastre, motivo: null };
}
