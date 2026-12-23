// El límite de la grilla para símbolos y cables (docs/plan-limite-grilla.md):
// nada queda fuera de ±RANGO_GRILLA. El lector rechaza un .brn con una
// coordenada afuera, así que un comando que la dejara pasar daría un documento
// que no se puede guardar. Los dibujos tienen lo suyo en `dibujos.ts`, con la
// misma cuenta (`fueraDeRango`).
//
// - Un símbolo: su posición y todos sus bornes (D1 A). Un borne no se guarda,
//   pero al borrar el símbolo su punto queda como extremo libre de un cable.
// - Un cable: lo que se guarda de él, que son los codos, los extremos libres y
//   las T. Un extremo en un borne es del símbolo.
//
// Los archivos de antes pueden traer un borne afuera (el lector mira solo la
// posición). Ese símbolo se puede mover mientras ningún borne quede más afuera
// que antes, borne por borne y lado por lado (L2). La posición y lo que se
// guarda de un cable no tienen excepción.
//
// Deshacer no revisa: vuelve a un estado que ya estaba.

import { bornesColocados, buscarSimbolo } from "../symbols";
import { RANGO_GRILLA, type Cable, type Componente } from "./documento";
import type { Conflicto } from "./trazado";

export const MENSAJE_SIMBOLO_FUERA = "Un símbolo quedaría fuera de la grilla.";
export const MENSAJE_CABLE_FUERA = "Un cable quedaría fuera de la grilla.";

/** True si la coordenada se sale de ±RANGO_GRILLA (inclusivo: justo en el límite vale). */
export function fueraDeRango(v: number): boolean {
  return Math.abs(v) > RANGO_GRILLA;
}

/** True si el punto se sale de la grilla. */
export function fueraDeGrilla(x: number, y: number): boolean {
  return fueraDeRango(x) || fueraDeRango(y);
}

/** Lo que hace falta de un componente para saber dónde queda. */
export type ComponenteColocado = Pick<Componente, "id" | "tipo" | "x" | "y" | "rot" | "espejado">;

/** Los bornes de un componente en la hoja, en el orden de su símbolo (vacío si no se conoce). */
function bornesDe(c: ComponenteColocado): { x: number; y: number }[] {
  const def = buscarSimbolo(c.tipo);
  return def ? bornesColocados(def.bornes, c.x, c.y, { rotacion: c.rot, espejado: c.espejado }) : [];
}

export function conflictoSimboloFuera(id: string, x: number, y: number): Conflicto {
  return { mensaje: MENSAJE_SIMBOLO_FUERA, x, y, clave: `fuera|simbolo:${id}` };
}

export function conflictoCableFuera(id: string, x: number, y: number): Conflicto {
  return { mensaje: MENSAJE_CABLE_FUERA, x, y, clave: `fuera|cable:${id}` };
}

/** Cuánto se pasa `v` del límite hacia el lado de `signo` (0 si no se pasa). */
const exceso = (v: number, signo: 1 | -1) => Math.max(0, signo * v - RANGO_GRILLA);

/** True si `q` queda más afuera que `p` por alguno de los cuatro lados. */
function masAfuera(q: { x: number; y: number }, p: { x: number; y: number }): boolean {
  for (const s of [1, -1] as const) if (exceso(q.x, s) > exceso(p.x, s) || exceso(q.y, s) > exceso(p.y, s)) return true;
  return false;
}

/**
 * Por qué el componente no puede quedar así, con el punto que se sale, o null.
 * `antes`: el mismo componente donde estaba, para uno con un borne que ya
 * estaba afuera (L2). Uno nuevo no lo lleva.
 */
export function conflictoComponente(c: ComponenteColocado, antes?: ComponenteColocado): Conflicto | null {
  if (fueraDeGrilla(c.x, c.y)) return conflictoSimboloFuera(c.id, c.x, c.y);
  const def = buscarSimbolo(c.tipo);
  // Atajo: los bornes van en el borde del cuerpo (`validarDefinicion`), así que lejos del límite no hace falta ubicarlos.
  if (!def || !fueraDeRango(Math.max(Math.abs(c.x), Math.abs(c.y)) + Math.max(def.tamano.ancho, def.tamano.alto) / 2)) return null;
  let viejos: { x: number; y: number }[] | null = null;
  const bornes = bornesDe(c);
  for (let i = 0; i < bornes.length; i++) {
    const b = bornes[i]!;
    if (!fueraDeGrilla(b.x, b.y)) continue;
    if (antes && !masAfuera(b, (viejos ??= bornesDe(antes))[i]!)) continue;
    return conflictoSimboloFuera(c.id, b.x, b.y);
  }
  return null;
}

/**
 * Llama a `ver` con cada punto que se guarda de un cable (extremos libres, T y
 * codos). Corta si `ver` da true.
 */
function puntosGuardados(w: Omit<Cable, "id">, ver: (x: number, y: number) => boolean): void {
  if (w.desde.tipo !== "borne" && ver(w.desde.x, w.desde.y)) return;
  for (const [x, y] of w.codos) if (ver(x, y)) return;
  if (w.hasta.tipo !== "borne") ver(w.hasta.x, w.hasta.y);
}

/**
 * Por qué no se puede guardar el cable corrido (dx, dy), con el primer punto
 * que se sale, o null. Un cable nuevo no tiene id ("nuevo").
 */
export function conflictoCable(w: Omit<Cable, "id"> & { id?: string }, dx = 0, dy = 0): Conflicto | null {
  let c: Conflicto | null = null;
  puntosGuardados(w, (x, y) => {
    if (!fueraDeGrilla(x + dx, y + dy)) return false;
    c = conflictoCableFuera(w.id ?? "nuevo", x + dx, y + dy);
    return true;
  });
  return c;
}

/** Tira si el componente (nuevo) se sale de la grilla. */
export function exigirComponente(c: ComponenteColocado): void {
  const k = conflictoComponente(c);
  if (k) throw new Error(k.mensaje);
}

/** Tira si lo que se guarda del cable se sale de la grilla. */
export function exigirCable(w: Omit<Cable, "id">): void {
  const k = conflictoCable(w);
  if (k) throw new Error(k.mensaje);
}

/** El punto más lejano de un grupo hacia un lado, y de quién es. */
interface Extremo {
  x: number;
  y: number;
  conflicto: typeof conflictoSimboloFuera;
  id: string;
}

/**
 * Lo que limita a un grupo que se transforma entero: se arma una vez, con una
 * pasada, y cada operación mira solo los cuatro puntos más lejanos (y los
 * símbolos que ya tenían un borne afuera). Cuentan los puntos de la regla,
 * nunca la caja del dibujo, que es más grande.
 */
export class LimiteGrupo {
  private readonly extremos: Extremo[] = [];
  /** Los que ya tenían un borne afuera: se revisan de a uno, contra donde estaban. */
  private readonly viejos: ComponenteColocado[] = [];

  constructor(componentes: readonly ComponenteColocado[], cables: Iterable<Cable>) {
    const e: (Extremo | undefined)[] = [];
    // Con empate queda el primero: los símbolos van antes que los cables.
    const sumar = (x: number, y: number, conflicto: Extremo["conflicto"], id: string) => {
      if (!e[0] || x < e[0].x) e[0] = { x, y, conflicto, id };
      if (!e[1] || x > e[1].x) e[1] = { x, y, conflicto, id };
      if (!e[2] || y < e[2].y) e[2] = { x, y, conflicto, id };
      if (!e[3] || y > e[3].y) e[3] = { x, y, conflicto, id };
    };
    for (const c of componentes) {
      const bornes = bornesDe(c);
      if (bornes.some((b) => fueraDeGrilla(b.x, b.y))) {
        this.viejos.push({ ...c });
        continue;
      }
      sumar(c.x, c.y, conflictoSimboloFuera, c.id);
      for (const b of bornes) sumar(b.x, b.y, conflictoSimboloFuera, c.id);
    }
    for (const w of cables) {
      puntosGuardados(w, (x, y) => {
        sumar(x, y, conflictoCableFuera, w.id);
        return false;
      });
    }
    for (const p of e) if (p) this.extremos.push(p);
  }

  /**
   * Los conflictos de llevar el grupo con `t` (vacío si vale), los símbolos
   * primero: uno por elemento, en el punto que más se sale. No están todos los
   * que se salen: alcanza con el más lejano de cada lado.
   */
  conflictos(t: { punto(x: number, y: number): { x: number; y: number }; pose(c: ComponenteColocado): Pick<Componente, "x" | "y" | "rot" | "espejado"> }): Conflicto[] {
    const salida = new Map<string, Conflicto>();
    for (const c of this.viejos) {
      const k = conflictoComponente({ ...c, ...t.pose(c) }, c);
      if (k) salida.set(k.clave, k);
    }
    for (const p of this.extremos) {
      const q = t.punto(p.x, p.y);
      if (!fueraDeGrilla(q.x, q.y)) continue;
      const k = p.conflicto(p.id, q.x, q.y);
      if (!salida.has(k.clave)) salida.set(k.clave, k);
    }
    const lista = [...salida.values()];
    return [...lista.filter((k) => k.mensaje === MENSAJE_SIMBOLO_FUERA), ...lista.filter((k) => k.mensaje !== MENSAJE_SIMBOLO_FUERA)];
  }
}
