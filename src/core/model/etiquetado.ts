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

// ── Etiquetado apagado (I5d2) ──────────────────────────────────────────────

/**
 * Con el etiquetado automático apagado (I5d2, D-6 A): las etiquetas de un
 * lote que se pega quedan vacías en los titulares con prefijo y en los
 * seguidores. Las fuentes (su etiqueta es el nombre de la red) y los
 * titulares sin prefijo (el símbolo desconocido, D2) conservan. Devuelve id
 * del lote → "" solo para lo que cambia.
 */
export function vaciarLote(lote: readonly Componente[]): Map<string, string> {
  const cambios = new Map<string, string>();
  for (const c of lote) {
    if (c.etiqueta === "") continue;
    const def = buscarSimbolo(c.tipo);
    if (def === undefined || esFuente(def)) continue;
    if (prefijoDe(def) !== null || esSeguidor(def)) cambios.set(c.id, "");
  }
  return cambios;
}

// ── Renumerar todo (I5d2) ──────────────────────────────────────────────────

/** Lo que daría «Renumerar todo». */
export interface PlanRenumerar {
  /** Id → etiqueta nueva, normalizada, de todas las hojas: solo lo que cambia. Vacío si hay `repetida`. */
  cambios: Map<string, string>;
  /** Cuántos titulares y cuántos seguidores cambian. */
  titulares: number;
  contactos: number;
  /** Etiqueta de un grupo con R4 en error (una bobina, lámpara o desconocido repetido): no se renumera nada. */
  repetida: string | null;
}

/** Un componente con su hoja y su posición en ella, para ordenar (hoja, x, y) y, a igualdad, por la lista. */
interface Ubicado {
  c: Componente;
  def: DefinicionSimbolo | undefined;
  hoja: number;
  orden: number;
}

const antes = (a: Ubicado, b: Ubicado): number => a.hoja - b.hoja || a.c.x - b.c.x || a.c.y - b.c.y || a.orden - b.orden;

/** Contacto a mano (pulsador o selector): un titular con accionamiento. Como en R4 (validaciones.ts). */
function esContactoManual(def: DefinicionSimbolo | undefined): boolean {
  return def !== undefined && def.accionamiento !== undefined && esTitular(def);
}

/**
 * «Renumerar todo» (I5d2, docs/plan-I5d.md §6): numera de nuevo los
 * titulares de todas las hojas, cada prefijo desde su primer número y sin
 * huecos. Puro: lee las hojas tal como están y devuelve el mapa entero; nada
 * se aplica hasta que el editor arma con él un solo `CambiarEtiquetas`.
 *
 * 1. Los titulares con la misma etiqueta (normalizada, no vacía) son un
 *    grupo y reciben un mismo número: el pulsador de doble contacto (NA y
 *    NC) sigue siendo uno. Si un grupo de dos o más tiene algo que no es un
 *    contacto a mano (R4 en error: dos bobinas K1), no se renumera nada y se
 *    devuelve esa etiqueta (la del grupo que aparece primero).
 * 2. Se renumera un grupo si todos sus miembros tienen el mismo prefijo y su
 *    etiqueta es ese prefijo y un número («S12», «K03»; D-10 A). Los demás
 *    (texto libre como «MARCHA», un pulsador «K1» de R5, el desconocido)
 *    conservan y reservan su número, como reservan las etiquetas de los
 *    seguidores que no siguen a ningún titular (R2): un contacto huérfano
 *    «K2» no pasa a seguir a la bobina que se renumere como K2.
 * 3. Orden (D-8 A): hoja, x, y y, a igualdad, el de la lista; un grupo va
 *    donde va su primer miembro. Cada grupo recibe el menor libre de su
 *    prefijo desde el mayor primer número de sus miembros (D-9 A): un grupo
 *    de pulsadores NC desde S0; un NA y un NC juntos, desde S1. Con dos NC
 *    sueltos, el primero es S0 y el otro toma el siguiente libre de S.
 * 4. Los seguidores (auxiliares, contactos del térmico y del relé) pasan a
 *    la etiqueta nueva del titular que tenía su etiqueta vieja. El mapa
 *    viejo → nuevo está completo antes de mirar los seguidores, así que un
 *    intercambio (K1 → K2 y K2 → K1) o una cadena (K1 → K2 → K3) no los
 *    confunde.
 * 5. Fuentes y etiquetas vacías: nunca.
 *
 * Dos veces da lo mismo que una: la segunda no cambia nada.
 */
export function renumerarTodo(hojas: readonly ConComponentes[]): PlanRenumerar {
  const grupos = new Map<string, Ubicado[]>();
  const seguidores: Ubicado[] = [];
  let orden = 0;
  hojas.forEach((h, hoja) => {
    for (const c of h.componentes) {
      const def = buscarSimbolo(c.tipo);
      const u: Ubicado = { c, def, hoja, orden: orden++ };
      const e = normalizarEtiqueta(c.etiqueta);
      if (e === "" || (def !== undefined && esFuente(def))) continue;
      if (def !== undefined && esSeguidor(def)) {
        seguidores.push(u);
        continue;
      }
      let g = grupos.get(e);
      if (!g) grupos.set(e, (g = []));
      g.push(u);
    }
  });

  // 1. R4 en error: frena. La del grupo que aparece primero, para que el aviso no dependa del orden del mapa.
  let repetida: { e: string; primero: Ubicado } | null = null;
  for (const [e, g] of grupos) {
    if (g.length < 2 || g.every((u) => esContactoManual(u.def))) continue;
    const primero = g.reduce((a, b) => (antes(a, b) <= 0 ? a : b));
    if (repetida === null || antes(primero, repetida.primero) < 0) repetida = { e, primero };
  }
  if (repetida !== null) return { cambios: new Map(), titulares: 0, contactos: 0, repetida: repetida.e };

  // 2. Qué grupos se renumeran; lo demás reserva.
  const reservadas = new Set<string>();
  const renumerables: { e: string; prefijo: string; desde: number; primero: Ubicado; miembros: Ubicado[] }[] = [];
  for (const [e, g] of grupos) {
    const prefijo = prefijoDe(g[0]!.def);
    const m = NUMERADA.exec(e);
    if (prefijo === null || m === null || m[1] !== prefijo || !g.every((u) => prefijoDe(u.def) === prefijo)) {
      reservadas.add(e);
      continue;
    }
    const desde = Math.max(...g.map((u) => primerNumeroDe(u.def)));
    renumerables.push({ e, prefijo, desde, primero: g.reduce((a, b) => (antes(a, b) <= 0 ? a : b)), miembros: g });
  }
  for (const u of seguidores) {
    const e = normalizarEtiqueta(u.c.etiqueta);
    if (!grupos.has(e)) reservadas.add(e);
  }

  // 3. El mapa viejo → nuevo, completo.
  renumerables.sort((a, b) => antes(a.primero, b.primero));
  const numerador = new Numerador(reservadas);
  const nuevaDe = new Map<string, string>();
  for (const g of renumerables) nuevaDe.set(g.e, numerador.siguiente(g.prefijo, g.desde));

  // 4. Recién ahora, qué componentes cambian.
  const cambios = new Map<string, string>();
  let titulares = 0;
  for (const g of renumerables) {
    const nueva = nuevaDe.get(g.e)!;
    for (const u of g.miembros) {
      if (u.c.etiqueta === nueva) continue;
      cambios.set(u.c.id, nueva);
      titulares++;
    }
  }
  let contactos = 0;
  for (const u of seguidores) {
    const nueva = nuevaDe.get(normalizarEtiqueta(u.c.etiqueta));
    if (nueva === undefined || u.c.etiqueta === nueva) continue;
    cambios.set(u.c.id, nueva);
    contactos++;
  }
  return { cambios, titulares, contactos, repetida: null };
}
