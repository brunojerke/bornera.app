// Sistemas por fuente (T49, fase 6c; D-6c-9 B, D-T49-1 B; docs/plan-T49.md §2).
//
// - Sistema: la red (fases, neutros y trifásicas) es el 0; cada G o T con
//   etiqueta es otro (`Netlist.sistemas`). Cada potencial es de un sistema
//   (`Netlist.sistemaDe`).
// - Un grupo (redes unidas por cables o por contactos que conducen) equipara
//   sus potenciales: union-find de potenciales. Dos potenciales de sistemas
//   no unidos: los equipara y une los sistemas (un secundario con un borne a
//   N); no es corto. Dos potenciales distintos no equiparados del mismo
//   sistema, o de dos ya unidos: corto. Ya equiparados: no es corto.
// - El corto es de todo el lazo (D-T49-1 B): el grupo que lo cierra y los que
//   unieron los sistemas en el camino entre los dos potenciales. Las uniones
//   forman un bosque de sistemas (cada una une dos árboles), así que ese
//   camino es único; con los dos potenciales del mismo sistema, vacío. El
//   resultado no depende del orden: queda en corto todo grupo que esté en un
//   lazo.
//
// Lo usan la netlist (los cables solos: `enCorto`) y el motor (en cada
// cálculo, a partir de lo de los cables). Sin DOM.

/** Lo que dio `unirPotenciales`. */
export const EQUIPARADOS = 0;
export const UNIDOS = 1;
export const CORTO = 2;

/** Potenciales equiparados y sistemas unidos, con las uniones hechas. */
export interface Uniones {
  /** Por potencial: su sistema. No se copia: no cambia. */
  readonly sistemaDe: Int32Array;
  /** Union-find de potenciales (equiparados). */
  readonly padreP: Int32Array;
  /** Union-find de sistemas (unidos). */
  readonly padreS: Int32Array;
  /** Por unión de dos sistemas: los dos sistemas y su dueño (un índice de red), de a tres. */
  readonly aristas: number[];
}

export function crearUniones(sistemaDe: Int32Array, sistemas: number): Uniones {
  const padreP = new Int32Array(sistemaDe.length);
  for (let i = 0; i < padreP.length; i++) padreP[i] = i;
  const padreS = new Int32Array(sistemas);
  for (let i = 0; i < sistemas; i++) padreS[i] = i;
  return { sistemaDe, padreP, padreS, aristas: [] };
}

export function copiarUniones(u: Uniones): Uniones {
  return { sistemaDe: u.sistemaDe, padreP: u.padreP.slice(), padreS: u.padreS.slice(), aristas: u.aristas.slice() };
}

function raiz(padre: Int32Array, i: number): number {
  while (padre[i] !== i) {
    padre[i] = padre[padre[i]!]!;
    i = padre[i]!;
  }
  return i;
}

/**
 * Equipara los potenciales `p` y `q` de un grupo cuyo dueño es la red `dueno`:
 * `EQUIPARADOS` si ya lo estaban, `UNIDOS` si eran de sistemas no unidos (y
 * ahora lo están), `CORTO` si eran distintos del mismo sistema o de dos unidos
 * (no cambia nada: el lazo lo da `caminoDuenos`).
 */
export function unirPotenciales(u: Uniones, p: number, q: number, dueno: number): number {
  const cp = raiz(u.padreP, p);
  const cq = raiz(u.padreP, q);
  if (cp === cq) return EQUIPARADOS;
  const sp = u.sistemaDe[p]!;
  const sq = u.sistemaDe[q]!;
  const rp = raiz(u.padreS, sp);
  const rq = raiz(u.padreS, sq);
  if (rp === rq) return CORTO;
  u.padreP[Math.max(cp, cq)] = Math.min(cp, cq);
  u.padreS[Math.max(rp, rq)] = Math.min(rp, rq);
  u.aristas.push(sp, sq, dueno);
  return UNIDOS;
}

/** Los dueños de las uniones en el camino del bosque de sistemas entre `sa` y `sb` (unidos), sin repetir. */
export function caminoDuenos(u: Uniones, sa: number, sb: number): number[] {
  if (sa === sb || u.aristas.length === 0) return [];
  // BFS desde sa por las uniones; `vino`: la arista por la que se llegó a cada sistema.
  const vino = new Map<number, number>([[sa, -1]]);
  const cola = [sa];
  for (let k = 0; k < cola.length && !vino.has(sb); k++) {
    const s = cola[k]!;
    for (let a = 0; a < u.aristas.length; a += 3) {
      const x = u.aristas[a]!;
      const y = u.aristas[a + 1]!;
      const otro = x === s ? y : y === s ? x : -1;
      if (otro < 0 || vino.has(otro)) continue;
      vino.set(otro, a);
      cola.push(otro);
    }
  }
  const duenos = new Set<number>();
  for (let s = sb; s !== sa; ) {
    const a = vino.get(s)!;
    duenos.add(u.aristas[a + 2]!);
    s = u.aristas[a] === s ? u.aristas[a + 1]! : u.aristas[a]!;
  }
  return [...duenos];
}

/** Por potencial: el sistema unido al que pertenece (la raíz de su sistema). */
export function sistemasUnidos(u: Uniones): Int32Array {
  const padre = u.padreS.slice();
  return u.sistemaDe.map((s) => raiz(padre, s));
}

/**
 * Las uniones de los cables solos: cada red (lista de potenciales, de menor a
 * mayor) es un grupo. `enLazo`: las redes en corto con su lazo, de menor a
 * mayor (`Netlist.enCorto`).
 */
export function unionesPorCables(potencialesDeRed: readonly (readonly number[])[], sistemaDe: Int32Array, sistemas: number): { uniones: Uniones; enLazo: number[] } {
  const u = crearUniones(sistemaDe, sistemas);
  const marca = new Set<number>();
  potencialesDeRed.forEach((ps, i) => {
    for (let k = 1; k < ps.length; k++) {
      if (unirPotenciales(u, ps[0]!, ps[k]!, i) !== CORTO) continue;
      marca.add(i);
      for (const d of caminoDuenos(u, sistemaDe[ps[0]!]!, sistemaDe[ps[k]!]!)) marca.add(d);
    }
  });
  return { uniones: u, enLazo: [...marca].sort((a, b) => a - b) };
}
