// Referencias cruzadas de la hoja en memoria (T18): la lista de cada bobina,
// ya como líneas de texto, para que el dibujo no recalcule nada. Las reglas
// son del núcleo (src/core/model/referencias.ts); acá se guardan y se ponen
// al día.
//
// Se pone al día con cada comando (ejecutar, agrupar, deshacer, rehacer: el
// editor llama a `reflejar` con los ids del cambio), nunca al mover el mouse
// ni durante un arrastre: la lista muestra la ubicación vieja hasta soltar.
// Si el cambio no toca ninguna bobina ni contacto seguidor (cablear, mover un
// pulsador), no recalcula. Si recalcula, devuelve las bobinas cuya lista
// cambió: el editor actualiza esas en la escena, que invalida su caja vieja
// y la nueva (sin restos, ajuste 3).
//
// No depende de la vista ni del editor. Un documento nuevo es un editor
// nuevo, con su propio caché.
//
// Entre hojas (I4b2): las listas suman los contactos de las otras hojas, de
// `ReferenciasDocumento` (uno para todos los editores del documento). Un
// cambio en otra hoja deja anotadas acá las etiquetas que tocó: la hoja a la
// vista las toma en el mismo cambio (renombrar una bobina arrastra contactos
// de otras hojas) y una que no se ve, al volver (`ponerAlDia`). Los ids del
// cambio que son de otra hoja (`ajenos`) se le pasan al editor, que los
// reparte a los editores de esas hojas.

import { indiceDeHoja, resolverHoja, type Componente, type Documento, type Hoja, type RefHoja } from "../core/model/documento";
import { normalizarEtiqueta } from "../core/model/etiquetas";
import { referenciasCruzadas, textoFilaDesde, type FilaReferencia, type Ubicacion } from "../core/model/referencias";
import { ReferenciasDocumento } from "../core/model/referenciasDocumento";
import { buscarSimbolo, esBobina, sigueABobina } from "../core/symbols";

const SIN_CAMBIOS: ReadonlySet<string> = new Set();

/** Lo que cambió en las listas con un cambio del documento. */
export interface CambioReferencias {
  /** Las bobinas cuya lista cambió, apareció o desapareció. */
  cambiadas: ReadonlySet<string>;
  /** Se volvieron a calcular las listas (el panel de una bobina o de un contacto puede cambiar). */
  recalculo: boolean;
  /** Ids del cambio que están en otras hojas (renombrar con arrastre), por hoja; null si ninguno. */
  ajenos: Map<Hoja, string[]> | null;
}

const SIN_CAMBIO: CambioReferencias = { cambiadas: SIN_CAMBIOS, recalculo: false, ajenos: null };

export class ReferenciasHoja {
  /** Id de bobina → sus líneas. Solo las bobinas con lista. */
  private lineasPorBobina = new Map<string, readonly string[]>();
  /** Id de bobina → sus filas (I3: el panel de propiedades). Las mismas bobinas que `lineasPorBobina`. */
  private filasPorBobina = new Map<string, readonly FilaReferencia[]>();
  /** Ids de las bobinas y los seguidores de la hoja en el último cálculo, con o sin etiqueta. */
  private relevantes = new Set<string>();
  /** Etiquetas de las bobinas de la hoja en el último cálculo (con lista o sin ella). */
  private etiquetasBobinas = new Set<string>();
  /** Índice de la hoja en el último cálculo (desde 0). */
  private _indice = 0;
  private _calculos = 0;
  /** Las bobinas y los contactos de todas las hojas (I4b2). */
  readonly documento: ReferenciasDocumento;

  constructor(
    private readonly doc: Documento,
    private readonly hoja: RefHoja = 0,
    /** El del documento, compartido con los editores de las otras hojas; sin él, uno propio. */
    documento?: ReferenciasDocumento,
  ) {
    this.documento = documento ?? new ReferenciasDocumento(doc);
    this.calcular();
  }

  /** El índice de la hoja en el último cálculo. */
  get indice(): number {
    return this._indice;
  }

  /** Dónde están las bobinas de la etiqueta de un contacto (I4b2, D-I4b-3 A), en todas las hojas. */
  bobinasDe(etiqueta: string): readonly Ubicacion[] {
    return this.documento.bobinas(normalizarEtiqueta(etiqueta));
  }

  /** Cuántas veces se recorrió la hoja (para los tests de que no recalcula de más). */
  get calculos(): number {
    return this._calculos;
  }

  /** Las líneas de la lista de `idBobina`, o undefined si no tiene lista. */
  lineas(idBobina: string): readonly string[] | undefined {
    return this.lineasPorBobina.get(idBobina);
  }

  /** Las filas de la lista de `idBobina` (I3), o undefined si no tiene lista. */
  filas(idBobina: string): readonly FilaReferencia[] | undefined {
    return this.filasPorBobina.get(idBobina);
  }

  /** `id` es una bobina o un contacto seguidor de la hoja (con o sin etiqueta), según el último cálculo. */
  tieneLista(id: string): boolean {
    return this.relevantes.has(id);
  }

  /** Las bobinas con lista y sus líneas (para los tests). */
  todas(): ReadonlyMap<string, readonly string[]> {
    return this.lineasPorBobina;
  }

  /**
   * El documento cambió en los componentes `ids` (los que siguen en la hoja,
   * en `actuales`). Devuelve las bobinas cuya lista cambió, apareció o
   * desapareció (vacío si no hizo falta recalcular) y los ids que son de
   * otras hojas.
   */
  reflejar(ids: Iterable<string>, actuales: ReadonlyMap<string, Componente>): CambioReferencias {
    const h = resolverHoja(this.doc, this.hoja);
    const docu = this.documento;
    // Con una hoja no hay nada que llevar al documento: alcanza con saber si toca (B10).
    if (!h || !docu.activo) {
      for (const id of ids) {
        if (this.relevantes.has(id)) return this.recalcular();
        const c = actuales.get(id);
        if (c && esRelevante(c)) return this.recalcular();
      }
      return SIN_CAMBIO;
    }
    let toca = false;
    let ajenos: Map<Hoja, string[]> | null = null;
    for (const id of ids) {
      const c = actuales.get(id);
      if (this.relevantes.has(id) || (c && esRelevante(c))) {
        toca = true;
        docu.reflejar(h, id, c);
        continue;
      }
      if (c) continue;
      // No está en la hoja: o se borró algo que no cuenta, o es de otra hoja.
      const otra = docu.hojaDe(id);
      if (otra === undefined || otra === h) continue;
      ajenos ??= new Map();
      let lista = ajenos.get(otra);
      if (!lista) ajenos.set(otra, (lista = []));
      lista.push(id);
    }
    if (ajenos) {
      // Raro (renombrar con arrastre): una pasada por cada hoja tocada.
      for (const [otra, lista] of ajenos) {
        const buscados = new Set(lista);
        const encontrados = new Map<string, Componente>();
        for (const c of otra.componentes) if (buscados.has(c.id)) encontrados.set(c.id, c);
        for (const id of lista) docu.reflejar(otra, id, encontrados.get(id));
      }
    }
    // Lo que tocaron otras hojas, también en este cambio (los ajenos).
    const sucias = docu.tomarSucias(h);
    if (sucias && this.leToca(sucias.todas, sucias.etiquetas)) toca = true;
    if (!toca) return ajenos ? { cambiadas: SIN_CAMBIOS, recalculo: false, ajenos } : SIN_CAMBIO;
    return { ...this.recalcular(), ajenos };
  }

  /**
   * Esta hoja vuelve a la vista o cambiaron las hojas (I4b2): recalcula si
   * otra hoja tocó la etiqueta de alguna de sus bobinas, o si se rearmó.
   */
  ponerAlDia(): CambioReferencias {
    const h = resolverHoja(this.doc, this.hoja);
    if (!h) return SIN_CAMBIO;
    const sucias = this.documento.tomarSucias(h);
    if (!sucias || !this.leToca(sucias.todas, sucias.etiquetas)) return SIN_CAMBIO;
    return this.recalcular();
  }

  private leToca(todas: boolean, etiquetas: ReadonlySet<string>): boolean {
    if (todas) return true;
    for (const e of etiquetas) if (this.etiquetasBobinas.has(e)) return true;
    return false;
  }

  private recalcular(): CambioReferencias {
    const antes = this.lineasPorBobina;
    this.calcular();
    const cambiadas = new Set<string>();
    for (const [id, nuevas] of this.lineasPorBobina) {
      const viejas = antes.get(id);
      if (!viejas || !iguales(viejas, nuevas)) cambiadas.add(id);
    }
    for (const id of antes.keys()) if (!this.lineasPorBobina.has(id)) cambiadas.add(id);
    return { cambiadas, recalculo: true, ajenos: null };
  }

  /** Recorre la hoja: las listas (núcleo, con los contactos de las otras hojas) y los relevantes. */
  private calcular(): void {
    this._calculos++;
    const h = resolverHoja(this.doc, this.hoja);
    this.relevantes = new Set();
    this.etiquetasBobinas = new Set();
    this.lineasPorBobina = new Map();
    this.filasPorBobina = new Map();
    if (!h) return;
    for (const c of h.componentes) {
      const def = buscarSimbolo(c.tipo);
      const bobina = esBobina(def);
      if (!bobina && !sigueABobina(def)) continue;
      this.relevantes.add(c.id);
      if (bobina) this.etiquetasBobinas.add(normalizarEtiqueta(c.etiqueta));
    }
    const indice = indiceDeHoja(this.doc, this.hoja);
    this._indice = indice;
    const docu = this.documento;
    const externos = this.doc.hojas.length > 1 ? (e: string) => docu.contactosFuera(h, e) : undefined;
    // Dos bobinas con la misma etiqueta comparten el arreglo de filas: también las líneas.
    const armadas = new Map<readonly unknown[], readonly string[]>();
    for (const [id, filas] of referenciasCruzadas(h, indice, externos)) {
      let lineas = armadas.get(filas);
      if (!lineas) armadas.set(filas, (lineas = filas.map((f) => textoFilaDesde(f, indice))));
      this.lineasPorBobina.set(id, lineas);
      this.filasPorBobina.set(id, filas);
    }
  }
}

/** True si el componente es una bobina o un contacto seguidor (por su símbolo). */
function esRelevante(c: Componente): boolean {
  const def = buscarSimbolo(c.tipo);
  return esBobina(def) || sigueABobina(def);
}

function iguales(a: readonly string[], b: readonly string[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
