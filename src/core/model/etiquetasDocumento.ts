// Etiquetas del documento (I4b, docs/plan-I4b.md §3): lo que cada hoja
// necesita de las otras para R2, R4, R5 y R10 (`Externas` de
// validaciones.ts). Puro y sin DOM. No se guarda en el .brn: se deriva.
//
// - Se arma una vez con todo el documento y se pone al día con cada cambio
//   de un componente (`reflejar`, lo llama el editor de su hoja con los ids
//   del cambio): cuesta lo del cambio, no la hoja (B10). Los comandos de
//   hoja (agregar, borrar, mover) lo rearman entero (`rearmar`): son pocos.
// - Guarda solo lo que cuenta: los componentes con etiqueta que son bobina,
//   relé térmico, relé de fases o de sobrecorriente, o titular
//   (`cuentaEntreHojas`), y las fases numeradas de cada hoja (R10). Sin
//   etiqueta, nada: no se asocia con nada, tampoco entre hojas.
// - `externas(hoja)`: lo de las otras hojas, en el orden del documento (por
//   hoja y, en cada una, en su orden), como si las hojas estuvieran unidas.
// - Cada cambio en una hoja deja anotadas en las otras las etiquetas que
//   tocó (`sucias`): el editor de una hoja que no se ve las recalcula al
//   volver a verla (`tomarSucias`), no en cada comando.

import type { Componente, Documento, Hoja } from "./documento";
import { normalizarEtiqueta } from "./etiquetas";
import { cuentaEntreHojas, fasesNumeradasDe, type Externas, type Externo } from "./validaciones";
import { buscarSimbolo, type DefinicionSimbolo } from "../symbols";

/** Lo que se sabe de un componente que cuenta. */
interface Entrada {
  readonly hoja: Hoja;
  readonly id: string;
  readonly tipo: string;
  readonly def: DefinicionSimbolo | undefined;
  /** Etiqueta normalizada; "" si solo cuenta por sus fases. */
  readonly e: string;
  /** Si está en `porEtiqueta`. */
  readonly cuenta: boolean;
  readonly fases: readonly string[];
}

/** Lo que una hoja tiene que recalcular por cambios en otras. */
export interface Sucias {
  /** Todo (se rearmó: se borró, se agregó o se movió una hoja). */
  todas: boolean;
  /** Las etiquetas tocadas (R2, R4 y R5 de esos grupos). */
  etiquetas: Set<string>;
  /** Cambiaron las fases numeradas de otra hoja (R10). */
  r10: boolean;
}

const NINGUNO: readonly Externo[] = [];

function entradaDe(hoja: Hoja, c: Componente): Entrada | null {
  const e = normalizarEtiqueta(c.etiqueta);
  if (e === "") return null;
  const def = buscarSimbolo(c.tipo);
  const cuenta = cuentaEntreHojas(def);
  const fases = fasesNumeradasDe(c.tipo, e);
  if (!cuenta && fases.length === 0) return null;
  return { hoja, id: c.id, tipo: c.tipo, def, e: cuenta ? e : "", cuenta, fases };
}

export class EtiquetasDocumento {
  /** Por hoja: id → su entrada. */
  private porHoja = new Map<Hoja, Map<string, Entrada>>();
  /** Etiqueta → las entradas que la tienen, de todas las hojas (sin orden). */
  private porEtiqueta = new Map<string, Set<Entrada>>();
  /** Fase numerada → cuántas hay en cada hoja. */
  private numeradas = new Map<string, Map<Hoja, number>>();
  private sucias = new Map<Hoja, Sucias>();

  constructor(private readonly doc: Pick<Documento, "hojas">) {
    this.armar();
  }

  /** Vuelve a armar todo (un comando de hoja): todas las hojas quedan para recalcular entero. */
  rearmar(): void {
    this.armar();
    for (const h of this.doc.hojas) this.sucias.set(h, { todas: true, etiquetas: new Set(), r10: true });
  }

  private armar(): void {
    this.porHoja = new Map();
    this.porEtiqueta = new Map();
    this.numeradas = new Map();
    this.sucias = new Map();
    for (const h of this.doc.hojas) {
      const mapa = new Map<string, Entrada>();
      this.porHoja.set(h, mapa);
      for (const c of h.componentes) {
        const x = entradaDe(h, c);
        if (x) this.poner(mapa, c.id, x);
      }
    }
  }

  private poner(mapa: Map<string, Entrada>, id: string, x: Entrada): void {
    mapa.set(id, x);
    if (x.cuenta) {
      let s = this.porEtiqueta.get(x.e);
      if (!s) this.porEtiqueta.set(x.e, (s = new Set()));
      s.add(x);
    }
    for (const f of x.fases) {
      let m = this.numeradas.get(f);
      if (!m) this.numeradas.set(f, (m = new Map()));
      m.set(x.hoja, (m.get(x.hoja) ?? 0) + 1);
    }
  }

  private sacar(mapa: Map<string, Entrada>, id: string, x: Entrada): void {
    mapa.delete(id);
    if (x.cuenta) {
      const s = this.porEtiqueta.get(x.e);
      if (s) {
        s.delete(x);
        if (s.size === 0) this.porEtiqueta.delete(x.e);
      }
    }
    for (const f of x.fases) {
      const m = this.numeradas.get(f);
      const n = (m?.get(x.hoja) ?? 0) - 1;
      if (!m) continue;
      if (n > 0) m.set(x.hoja, n);
      else m.delete(x.hoja);
      if (m.size === 0) this.numeradas.delete(f);
    }
  }

  /**
   * El componente `id` de `hoja` cambió: `c` es como quedó (undefined: ya no
   * está). Anota en las otras hojas lo que tocó. Devuelve si cambió algo.
   */
  reflejar(hoja: Hoja, id: string, c: Componente | undefined): boolean {
    const mapa = this.porHoja.get(hoja);
    if (!mapa) return false;
    const vieja = mapa.get(id);
    const nueva = c ? entradaDe(hoja, c) : null;
    if (!vieja && !nueva) return false;
    if (vieja && nueva && vieja.tipo === nueva.tipo && vieja.e === nueva.e && vieja.cuenta === nueva.cuenta && iguales(vieja.fases, nueva.fases)) return false;
    const tocadas: string[] = [];
    let r10 = false;
    if (vieja) {
      this.sacar(mapa, id, vieja);
      if (vieja.cuenta) tocadas.push(vieja.e);
      if (vieja.fases.length > 0) r10 = true;
    }
    if (nueva) {
      this.poner(mapa, id, nueva);
      if (nueva.cuenta) tocadas.push(nueva.e);
      if (nueva.fases.length > 0) r10 = true;
    }
    if (tocadas.length > 0 || r10) {
      for (const h of this.doc.hojas) {
        if (h === hoja) continue;
        let s = this.sucias.get(h);
        if (!s) this.sucias.set(h, (s = { todas: false, etiquetas: new Set(), r10: false }));
        for (const e of tocadas) s.etiquetas.add(e);
        if (r10) s.r10 = true;
      }
    }
    return true;
  }

  /** Lo que `hoja` tiene que recalcular por cambios en otras, y lo olvida; null si nada. */
  tomarSucias(hoja: Hoja): Sucias | null {
    const s = this.sucias.get(hoja);
    if (!s) return null;
    this.sucias.delete(hoja);
    return s;
  }

  /**
   * Lo de las otras hojas para validar `hoja` (I4b). El resultado vale hasta
   * el próximo cambio: se pide uno por cálculo.
   */
  externas(hoja: Hoja): Externas {
    const hojas = this.doc.hojas;
    const indice = hojas.indexOf(hoja);
    const porEtiqueta = this.porEtiqueta;
    const numeradas = this.numeradas;
    const memo = new Map<string, readonly Externo[]>();
    /** Lugar de un componente en su hoja: solo para desempatar dos de la misma hoja (raro: R4). */
    const lugar = (x: Entrada) => x.hoja.componentes.findIndex((c) => c.id === x.id);
    return {
      hoja: indice,
      conEtiqueta(e: string): readonly Externo[] {
        const s = porEtiqueta.get(e);
        if (!s) return NINGUNO;
        let lista = memo.get(e);
        if (lista) return lista;
        const otras: Entrada[] = [];
        for (const x of s) if (x.hoja !== hoja) otras.push(x);
        if (otras.length > 1) {
          const n = new Map<Hoja, number>();
          const de = (h: Hoja) => {
            let i = n.get(h);
            if (i === undefined) n.set(h, (i = hojas.indexOf(h)));
            return i;
          };
          const lugares = new Map<Entrada, number>();
          const en = (x: Entrada) => {
            let i = lugares.get(x);
            if (i === undefined) lugares.set(x, (i = lugar(x)));
            return i;
          };
          otras.sort((x, y) => de(x.hoja) - de(y.hoja) || en(x) - en(y));
        }
        lista = otras.length === 0 ? NINGUNO : otras.map((x) => ({ hoja: hojas.indexOf(x.hoja), tipo: x.tipo, def: x.def }));
        memo.set(e, lista);
        return lista;
      },
      numerada(fase: string): boolean {
        const m = numeradas.get(fase);
        if (!m) return false;
        for (const [h, k] of m) if (h !== hoja && k > 0) return true;
        return false;
      },
    };
  }

  /** Si alguna otra hoja tiene algo que cuenta (para no pedir `externas` en vano). */
  hayOtras(hoja: Hoja): boolean {
    for (const [h, mapa] of this.porHoja) if (h !== hoja && mapa.size > 0) return true;
    return false;
  }
}

function iguales(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
