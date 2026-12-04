// Partir un circuito de una hoja en varias (I4b, docs/plan-I4b.md §7), para
// los tests: la prueba al azar (`hojas-azar.test.ts`) y `inversion-potencia`
// en dos hojas. Solo los importan los tests: el código de la app no lo usa.
//
// Entre hojas solo unen los nombres. Así que:
// - Una red por cables con una fuente (Fase o Neutro con etiqueta, o un borne
//   de la trifásica) se puede cortar: en cada hoja donde tiene bornes, esos
//   bornes se unen en cadena con todas las fuentes de la red (las suyas, o
//   copias nuevas de las que falten). Por el nombre vuelven a ser una red; si
//   la red estaba en corto (dos fuentes distintas), cada parte también.
// - Las demás redes no se cortan: sus componentes van juntos a una hoja
//   (islas), con sus cables tal cual.
// - La referencia es una sola hoja con los mismos componentes, en el mismo
//   orden que las hojas unidas, y las partes de cada red cortada unidas por
//   cables: lo mismo, pero por cables en vez de por nombre.

import { crearDocumento, type Cable, type Componente, type Documento, type Hoja } from "../model/documento";
import { normalizarEtiqueta } from "../model/etiquetas";
import { redes, type BorneRed } from "../model/redes";

export interface Partido {
  /** Varias hojas: los componentes de la original (los mismos ids, copiados) y las copias de fuentes. */
  doc: Documento;
  /** Una hoja con los mismos componentes en el orden de las hojas unidas, con las partes unidas por cables. */
  referencia: Hoja;
  /** Cuántas hojas quedaron con algo. */
  conAlgo: number;
}

/** La fuente que da nombre desde este borne: tipo y etiqueta de una Fase o un Neutro; null si no da. */
function fuenteDe(c: Componente, borne: string): { tipo: string; etiqueta: string } | null {
  if (c.tipo === "fuente.fase" || c.tipo === "fuente.neutro") {
    const e = normalizarEtiqueta(c.etiqueta);
    return e === "" ? null : { tipo: c.tipo, etiqueta: e };
  }
  if (c.tipo === "fuente.trifasica" || c.tipo === "fuente.trifasica_n") {
    if (borne === "N") return c.tipo === "fuente.trifasica_n" ? { tipo: "fuente.neutro", etiqueta: "N" } : null;
    return { tipo: "fuente.fase", etiqueta: borne };
  }
  return null;
}

const BORNE_FUENTE = { "fuente.fase": "L", "fuente.neutro": "N" } as Record<string, string>;

/**
 * Parte `hoja` en `n` hojas; `hojaDe` elige la hoja de cada isla (sus
 * componentes, en el orden de la hoja). No cambia `hoja`.
 */
export function partir(hoja: Hoja, n: number, hojaDe: (comps: readonly Componente[]) => number): Partido {
  const porId = new Map(hoja.componentes.map((c) => [c.id, c]));
  const porCables = redes(hoja);
  const cablePorId = new Map(hoja.cables.map((w) => [w.id, w]));

  // Qué redes se cortan: las que tienen un borne que da nombre. Sus fuentes distintas, por tipo y etiqueta.
  const clave = (f: { tipo: string; etiqueta: string }) => `${f.tipo}|${f.etiqueta}`;
  const fuentesDeRed = porCables.map((r) => {
    const fs = new Map<string, { tipo: string; etiqueta: string }>();
    for (const b of r.bornes) {
      const f = fuenteDe(porId.get(b.comp)!, b.borne);
      if (f && !fs.has(clave(f))) fs.set(clave(f), f);
    }
    return [...fs.values()];
  });

  // Islas: los componentes unidos por las redes que no se cortan.
  const padre = new Map<string, string>(hoja.componentes.map((c) => [c.id, c.id]));
  const raiz = (id: string): string => {
    let x = id;
    while (padre.get(x) !== x) x = padre.get(x)!;
    padre.set(id, x);
    return x;
  };
  porCables.forEach((r, i) => {
    if (fuentesDeRed[i]!.length > 0 || r.bornes.length === 0) return;
    const a = raiz(r.bornes[0]!.comp);
    for (const b of r.bornes) {
      const k = raiz(b.comp);
      if (k !== a) padre.set(k, a);
    }
  });
  const islas = new Map<string, Componente[]>();
  for (const c of hoja.componentes) {
    const k = raiz(c.id);
    let l = islas.get(k);
    if (!l) islas.set(k, (l = []));
    l.push(c);
  }
  const hojaDeComp = new Map<string, number>();
  for (const comps of islas.values()) {
    const h = Math.min(n - 1, Math.max(0, hojaDe(comps)));
    for (const c of comps) hojaDeComp.set(c.id, h);
  }

  const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T;
  const hojas: Hoja[] = Array.from({ length: n }, (_, i) => ({ nombre: `Hoja ${i + 1}`, componentes: [], cables: [] }));
  for (const c of hoja.componentes) hojas[hojaDeComp.get(c.id)!]!.componentes.push(copia(c));
  const copias: Componente[][] = Array.from({ length: n }, () => []);
  const enlaces: Cable[] = [];
  let nComp = 0;
  let nCable = 0;
  const cable = (a: BorneRed, b: BorneRed): Cable => ({ id: `y${++nCable}`, desde: { tipo: "borne", ...a }, hasta: { tipo: "borne", ...b }, codos: [] });

  porCables.forEach((r, i) => {
    const fs = fuentesDeRed[i]!;
    if (fs.length === 0) {
      // Entera, en la hoja de su isla (sin bornes: en la primera).
      const h = r.bornes.length > 0 ? hojaDeComp.get(r.bornes[0]!.comp)! : 0;
      for (const id of r.cables) hojas[h]!.cables.push(copia(cablePorId.get(id)!));
      return;
    }
    // Cortada: cada parte, en cadena con todas las fuentes de la red (las que falten, copiadas).
    const partes = new Map<number, BorneRed[]>();
    for (const b of r.bornes) {
      const h = hojaDeComp.get(b.comp)!;
      let p = partes.get(h);
      if (!p) partes.set(h, (p = []));
      p.push(b);
    }
    const primeros: BorneRed[] = [];
    for (const [h, bornes] of [...partes].sort(([x], [y]) => x - y)) {
      const cadena = [...bornes];
      const tiene = new Set<string>();
      for (const b of bornes) {
        const f = fuenteDe(porId.get(b.comp)!, b.borne);
        if (f) tiene.add(clave(f));
      }
      for (const f of fs) {
        if (tiene.has(clave(f))) continue;
        const id = `x${++nComp}`;
        copias[h]!.push({ id, tipo: f.tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta: f.etiqueta, params: {} });
        cadena.unshift({ comp: id, borne: BORNE_FUENTE[f.tipo]! });
      }
      for (let k = 1; k < cadena.length; k++) hojas[h]!.cables.push(cable(cadena[k - 1]!, cadena[k]!));
      primeros.push(cadena[0]!);
    }
    for (let k = 1; k < primeros.length; k++) enlaces.push(cable(primeros[k - 1]!, primeros[k]!));
  });
  hojas.forEach((h, i) => h.componentes.push(...copias[i]!));

  const doc = crearDocumento({ titulo: hoja.nombre, autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas;
  const referencia: Hoja = {
    nombre: hoja.nombre,
    componentes: hojas.flatMap((h) => copia(h.componentes)),
    cables: [...hojas.flatMap((h) => copia(h.cables)), ...enlaces],
  };
  return { doc, referencia, conAlgo: hojas.filter((h) => h.componentes.length > 0).length };
}
