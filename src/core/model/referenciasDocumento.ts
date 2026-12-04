// Bobinas y contactos de todo el documento (I4b2, docs/plan-I4b.md §5): lo
// que la lista de una bobina necesita de las otras hojas (sus contactos) y lo
// que el panel de un contacto muestra de su bobina (hoja y lugar). Puro y sin
// DOM. No se guarda en el .brn: se deriva.
//
// - Se arma recién la primera vez que alguien lo pide con más de una hoja
//   (`activo`): un documento de una hoja no paga nada al editar (B10).
// - Ya armado, se pone al día con cada cambio de una bobina o de un contacto
//   seguidor (`reflejar`, lo llama el editor de su hoja con los ids del
//   cambio). Los comandos de hoja (agregar, borrar, mover, renombrar) lo
//   desarman (`rearmar`): el número de cada hoja pudo cambiar.
// - Cada cambio en una hoja anota en las otras las etiquetas que tocó
//   (`sucias`): la hoja a la vista las toma en el mismo cambio; una que no
//   se ve, al volver a verla (`tomarSucias`).

import type { Componente, Documento, Hoja } from "./documento";
import { normalizarEtiqueta } from "./etiquetas";
import { filaDeContacto, type FilaReferencia, type Ubicacion } from "./referencias";
import { buscarSimbolo, esBobina, sigueABobina } from "../symbols";

/** Una bobina o un contacto seguidor, con o sin etiqueta. */
interface Entrada {
  readonly hoja: Hoja;
  readonly tipo: string;
  /** Etiqueta normalizada; "" si no tiene (no está en `porEtiqueta`). */
  readonly e: string;
  readonly x: number;
  readonly y: number;
  /** La fila, si es un contacto; null si es una bobina. */
  readonly fila: FilaReferencia | null;
}

/** Lo que una hoja tiene que recalcular por cambios en otras. */
export interface SuciasReferencias {
  /** Todo (se rearmó). */
  todas: boolean;
  /** Las etiquetas tocadas. */
  etiquetas: Set<string>;
}

const NINGUNA: readonly FilaReferencia[] = [];
const NINGUNA_UBICACION: readonly Ubicacion[] = [];

export class ReferenciasDocumento {
  private armado = false;
  /** Id → su entrada: todas las bobinas y los contactos seguidores del documento. */
  private porId = new Map<string, Entrada>();
  /** Etiqueta → las entradas que la tienen, de todas las hojas (sin orden). */
  private porEtiqueta = new Map<string, Set<Entrada>>();
  /** Hoja → su índice; se arma con el resto. */
  private indices = new Map<Hoja, number>();
  private sucias = new Map<Hoja, SuciasReferencias>();

  constructor(private readonly doc: Pick<Documento, "hojas">) {}

  /** Hay más de una hoja: se arma si hace falta y devuelve true. Con una sola, false y no arma nada. */
  get activo(): boolean {
    if (this.doc.hojas.length <= 1) return false;
    if (!this.armado) this.armar();
    return true;
  }

  /** Cambiaron las hojas (un comando de hoja): se desarma y todas las hojas quedan para recalcular entero. */
  rearmar(): void {
    this.armado = false;
    this.porId = new Map();
    this.porEtiqueta = new Map();
    this.indices = new Map();
    this.sucias = new Map();
    for (const h of this.doc.hojas) this.sucias.set(h, { todas: true, etiquetas: new Set() });
  }

  private armar(): void {
    this.armado = true;
    this.porId = new Map();
    this.porEtiqueta = new Map();
    this.indices = new Map();
    this.doc.hojas.forEach((h, i) => {
      this.indices.set(h, i);
      for (const c of h.componentes) {
        const x = this.entradaDe(h, c);
        if (x) this.poner(c.id, x);
      }
    });
  }

  private entradaDe(hoja: Hoja, c: Componente): Entrada | null {
    const def = buscarSimbolo(c.tipo);
    const bobina = esBobina(def);
    if (!bobina && !sigueABobina(def)) return null;
    const indice = this.indices.get(hoja) ?? this.doc.hojas.indexOf(hoja);
    return {
      hoja,
      tipo: c.tipo,
      e: normalizarEtiqueta(c.etiqueta),
      x: c.x,
      y: c.y,
      fila: bobina ? null : (filaDeContacto(c.id, def, indice, c.x, c.y) ?? null),
    };
  }

  private poner(id: string, x: Entrada): void {
    this.porId.set(id, x);
    if (x.e === "") return;
    let s = this.porEtiqueta.get(x.e);
    if (!s) this.porEtiqueta.set(x.e, (s = new Set()));
    s.add(x);
  }

  private sacar(id: string, x: Entrada): void {
    this.porId.delete(id);
    if (x.e === "") return;
    const s = this.porEtiqueta.get(x.e);
    if (!s) return;
    s.delete(x);
    if (s.size === 0) this.porEtiqueta.delete(x.e);
  }

  /** La hoja de `id`, si es una bobina o un contacto seguidor que está en el documento (solo armado). */
  hojaDe(id: string): Hoja | undefined {
    return this.armado ? this.porId.get(id)?.hoja : undefined;
  }

  /**
   * El componente `id` de `hoja` cambió: `c` es como quedó (undefined: ya no
   * está). Anota en las otras hojas las etiquetas que tocó. Devuelve si
   * cambió algo. Sin armar, no hace nada: al armarse lee el documento.
   */
  reflejar(hoja: Hoja, id: string, c: Componente | undefined): boolean {
    if (!this.armado) return false;
    const vieja = this.porId.get(id);
    const nueva = c ? this.entradaDe(hoja, c) : null;
    if (!vieja && !nueva) return false;
    if (vieja && nueva && vieja.hoja === nueva.hoja && vieja.tipo === nueva.tipo && vieja.e === nueva.e && vieja.x === nueva.x && vieja.y === nueva.y) return false;
    if (vieja) this.sacar(id, vieja);
    if (nueva) this.poner(id, nueva);
    const tocadas: string[] = [];
    if (vieja && vieja.e !== "") tocadas.push(vieja.e);
    if (nueva && nueva.e !== "" && nueva.e !== vieja?.e) tocadas.push(nueva.e);
    if (tocadas.length > 0) {
      for (const h of this.doc.hojas) {
        if (h === hoja) continue;
        let s = this.sucias.get(h);
        if (!s) this.sucias.set(h, (s = { todas: false, etiquetas: new Set() }));
        for (const e of tocadas) s.etiquetas.add(e);
      }
    }
    return true;
  }

  /** Lo que `hoja` tiene que recalcular por cambios en otras, y lo olvida; null si nada. */
  tomarSucias(hoja: Hoja): SuciasReferencias | null {
    const s = this.sucias.get(hoja);
    if (!s) return null;
    this.sucias.delete(hoja);
    return s;
  }

  /** Los contactos de las otras hojas con la etiqueta `e` (normalizada), sin orden. Arma si hace falta. */
  contactosFuera(hoja: Hoja, e: string): readonly FilaReferencia[] {
    if (!this.activo) return NINGUNA;
    const s = this.porEtiqueta.get(e);
    if (!s) return NINGUNA;
    const salida: FilaReferencia[] = [];
    for (const x of s) if (x.hoja !== hoja && x.fila) salida.push(x.fila);
    return salida;
  }

  /**
   * Dónde están las bobinas con la etiqueta `e` (normalizada), en todas las
   * hojas, en orden de hoja y, en cada una, de (y, x): para el panel de un
   * contacto (I4b2, D-I4b-3 A). Vacío si `e` es "" o no hay ninguna.
   */
  bobinas(e: string): readonly Ubicacion[] {
    if (e === "") return NINGUNA_UBICACION;
    if (!this.activo) return this.bobinasDeUna(e);
    const s = this.porEtiqueta.get(e);
    if (!s) return NINGUNA_UBICACION;
    const salida: Ubicacion[] = [];
    for (const x of s) if (!x.fila) salida.push({ hoja: this.indices.get(x.hoja) ?? this.doc.hojas.indexOf(x.hoja), x: x.x, y: x.y });
    return salida.sort(compararUbicaciones);
  }

  /** Con una sola hoja no se arma nada: una pasada por esa hoja (solo al pedir el panel de un contacto). */
  private bobinasDeUna(e: string): readonly Ubicacion[] {
    const h = this.doc.hojas[0];
    if (!h) return NINGUNA_UBICACION;
    const salida: Ubicacion[] = [];
    for (const c of h.componentes) {
      if (normalizarEtiqueta(c.etiqueta) === e && esBobina(buscarSimbolo(c.tipo))) salida.push({ hoja: 0, x: c.x, y: c.y });
    }
    return salida.sort(compararUbicaciones);
  }
}

function compararUbicaciones(a: Ubicacion, b: Ubicacion): number {
  return a.hoja - b.hoja || a.y - b.y || a.x - b.x;
}
