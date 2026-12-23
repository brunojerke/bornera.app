// Comandos: la única forma de cambiar el documento. Cada uno sabe aplicarse y
// deshacerse, y devuelve un Cambio con los ids que tocó, para que la vista
// sepa qué invalidar. El Historial los apila para deshacer y rehacer.
//
// Reglas:
// - Los ids se fijan al construir el comando (`colocar` llama a `generarId`),
//   nunca al aplicarlo: rehacer vuelve a usar el mismo id, y un comando
//   posterior que lo nombre sigue valiendo después de deshacer y rehacer.
// - `aplicar` valida todo antes de tocar el documento: si tira un error, el
//   documento queda igual.
// - Deshacer vuelve al estado guardado al aplicar, no aplica la operación
//   inversa: así es exacto aunque la operación ajuste coordenadas.
// - Las coordenadas quedan siempre enteras y dentro de la grilla (`limite.ts`):
//   si algo se sale, se rechaza la operación entera. Deshacer no revisa.

import { buscarSimbolo, nombraRed } from "../symbols";
import { copiarCable, indexarHoja, puntoExtremo, validarCable, type IndiceHoja } from "./cables";
import { copiarDibujo, dibujosPorId, type Dibujo } from "./dibujos";
import {
  buscarComponente,
  generarId,
  PREFIJO_CABLE,
  type Cable,
  type Componente,
  type Documento,
  type Extremo,
  type Hoja,
} from "./documento";
import { normalizarEtiqueta, validarEtiqueta } from "./etiquetas";
import { conflictoCable, exigirCable, exigirComponente } from "./limite";
import {
  MENSAJE_NO_REHACER,
  planearReconexion,
  revisarReconexion,
  type DestinoExtremo,
  type LadoCable,
  type ResultadoReconexion,
} from "./reconectar";
import { entornoLineal, planearTransformacion, type CableCambiado, type EntornoPlan, type Operacion, type Plan } from "./seguir";
import type { Conflicto } from "./trazado";

/** Lo que cambió un comando. */
export interface Cambio {
  /** Ids de los componentes agregados, quitados o modificados. */
  componentes: string[];
  /** Ids de los cables agregados, quitados o modificados (también los soltados). */
  cables: string[];
  /** Ids de los dibujos agregados, quitados o modificados (T63). Solo si hay alguno. */
  dibujos?: string[];
  /**
   * Solo si el cambio transformó la hoja entera con una sola transformación
   * (todos los componentes y todos los cables, rígidos: Mover, Rotar o
   * Espejar con todo, o su deshacer): a dónde fue cada punto de la hoja. Lo
   * que se calcula de la hoja (las uniones, T14b) se puede mover con esto en
   * lugar de recalcularse.
   */
  hojaEntera?: (x: number, y: number) => { x: number; y: number };
  /**
   * La hoja que tocó (I4a). La ponen los comandos de hoja y el Historial
   * (con la hoja que le dio quien ejecutó el comando); un comando suelto, sin
   * historial, puede no traerla. Es el objeto, no el índice: sigue valiendo
   * aunque las hojas se reordenen.
   */
  hoja?: Hoja;
  /** Cambió la lista de hojas (agregar, renombrar, borrar o mover una, I4a): las pestañas se rearman. */
  hojas?: true;
}

/** Cambio que toca solo esos componentes. */
function soloComponentes(ids: readonly string[]): Cambio {
  return { componentes: [...ids], cables: [] };
}

export interface Comando {
  aplicar(doc: Documento): Cambio;
  deshacer(doc: Documento): Cambio;
}

/**
 * Une varios cambios en uno, sin ids repetidos. La hoja queda si todos los
 * que la traen tocaron la misma (I4a); `hojas`, si alguno la trae.
 */
export function unirCambios(cambios: readonly Cambio[]): Cambio {
  const comps = new Set<string>();
  const cables = new Set<string>();
  const dibujos = new Set<string>();
  let hoja: Hoja | undefined;
  let variasHojas = false;
  let hojas = false;
  for (const c of cambios) {
    for (const id of c.componentes) comps.add(id);
    for (const id of c.cables) cables.add(id);
    for (const id of c.dibujos ?? []) dibujos.add(id);
    if (c.hoja) {
      if (hoja && hoja !== c.hoja) variasHojas = true;
      hoja = c.hoja;
    }
    if (c.hojas) hojas = true;
  }
  const unido = armarCambio([...comps], [...cables], [...dibujos]);
  if (hoja && !variasHojas) unido.hoja = hoja;
  if (hojas) unido.hojas = true;
  return unido;
}

/** Un Cambio con sus ids; `dibujos`, solo si hay alguno. */
export function armarCambio(componentes: string[], cables: string[], dibujos: string[]): Cambio {
  return dibujos.length > 0 ? { componentes, cables, dibujos } : { componentes, cables };
}

/** Copia de un componente que no comparte nada con el original. */
export function copiarComponente(c: Componente): Componente {
  return { ...c, params: { ...c.params } };
}

// ── Ayudas ─────────────────────────────────────────────────────────────────

/** Lista de ids sin repetidos; tira un error si queda vacía. */
function idsUnicos(ids: Iterable<string>, comando: string): string[] {
  const lista = [...new Set(ids)];
  if (lista.length === 0) throw new Error(`${comando}: no hay componentes.`);
  return lista;
}

/** Tira un RangeError si `valor` no es entero. */
export function exigirEntero(valor: number, nombre: string): void {
  if (!Number.isInteger(valor)) throw new RangeError(`${nombre} tiene que ser entero (es ${valor}).`);
}

// ── Colocar ────────────────────────────────────────────────────────────────

/** Agrega un componente ya armado, con su id. Para uno nuevo, usar `colocar`. */
export class Colocar implements Comando {
  private readonly componente: Componente;

  constructor(
    componente: Componente,
    private readonly hoja = 0,
  ) {
    exigirEntero(componente.x, "x");
    exigirEntero(componente.y, "y");
    exigirComponente(componente);
    this.componente = copiarComponente(componente);
  }

  get id(): string {
    return this.componente.id;
  }

  aplicar(doc: Documento): Cambio {
    const hoja = doc.hojas[this.hoja];
    if (!hoja) throw new Error(`No existe la hoja ${this.hoja}.`);
    if (buscarComponente(doc, this.id)) throw new Error(`Ya existe el componente "${this.id}".`);
    // Una copia nueva cada vez: rehacer arranca del componente original.
    hoja.componentes.push(copiarComponente(this.componente));
    return soloComponentes([this.id]);
  }

  deshacer(doc: Documento): Cambio {
    const lista = doc.hojas[this.hoja]?.componentes;
    const i = lista ? lista.findIndex((c) => c.id === this.id) : -1;
    if (!lista || i < 0) throw new Error(`No existe el componente "${this.id}".`);
    lista.splice(i, 1);
    return soloComponentes([this.id]);
  }
}

/**
 * Arma el comando para colocar un componente nuevo. El id se da acá, al
 * construir (y sube el contador del documento, que deshacer no baja).
 */
export function colocar(doc: Documento, datos: Omit<Componente, "id">, hoja = 0): Colocar {
  // Se valida antes de gastar un id.
  exigirEntero(datos.x, "x");
  exigirEntero(datos.y, "y");
  exigirComponente({ ...datos, id: "nuevo" });
  return new Colocar({ ...datos, id: generarId(doc) }, hoja);
}

// ── Mover, rotar y espejar ─────────────────────────────────────────────────

/** Lo que el editor le puede dar a Mover, Rotar y Espejar. */
export interface OpcionesTransformar {
  /**
   * Índice y consulta de la hoja (los del editor, con el índice espacial).
   * Sin esto se arman lineales sobre la hoja, que alcanza para los tests.
   */
  entorno?: (hoja: Hoja) => EntornoPlan;
  /**
   * Plan ya calculado con los mismos ids y la misma operación (la vista
   * previa del arrastre). Se usa si lo que toca sigue igual en el documento.
   */
  plan?: Plan;
}

/** La hoja donde están todos los ids; tira si falta alguno o están en hojas distintas. */
function hojaDe(doc: Documento, ids: readonly string[]): number {
  // Una pasada por las hojas, no una búsqueda por id: con todo seleccionado
  // son miles de ids y buscar cada uno recorría la hoja entera. Cada id va a
  // la primera hoja donde está, como antes.
  const buscados = new Set(ids);
  const hojaPorId = new Map<string, number>();
  doc.hojas.forEach((k, h) => {
    for (const c of k.componentes) if (buscados.has(c.id) && !hojaPorId.has(c.id)) hojaPorId.set(c.id, h);
    for (const w of k.cables) if (buscados.has(w.id) && !hojaPorId.has(w.id)) hojaPorId.set(w.id, h);
  });
  // Los dibujos (T63), solo si falta ubicar algo: sin ninguno elegido no se recorren.
  if (hojaPorId.size < buscados.size) {
    doc.hojas.forEach((k, h) => {
      for (const d of k.dibujos ?? []) if (buscados.has(d.id) && !hojaPorId.has(d.id)) hojaPorId.set(d.id, h);
    });
  }
  let hoja = -1;
  for (const id of ids) {
    const h = hojaPorId.get(id) ?? -1;
    if (h < 0) throw new Error(`No existe "${id}".`);
    if (hoja >= 0 && h !== hoja) throw new Error("Los elementos están en hojas distintas.");
    hoja = h;
  }
  return hoja;
}

/**
 * Igualdad de datos del documento (objetos, listas y valores simples), como
 * comparar sus JSON pero sin armar los textos: con todo seleccionado son
 * miles de copias. Una clave con `undefined` cuenta como ausente, como en JSON.
 */
function igualesDatos(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    const l = b as unknown[];
    if (a.length !== l.length) return false;
    for (let i = 0; i < a.length; i++) if (!igualesDatos(a[i], l[i])) return false;
    return true;
  }
  const x = a as Record<string, unknown>;
  const y = b as Record<string, unknown>;
  let n = 0;
  for (const k in x) {
    if (x[k] === undefined) continue;
    n++;
    if (!igualesDatos(x[k], y[k])) return false;
  }
  for (const k in y) if (y[k] !== undefined) n--;
  return n === 0;
}

/** True si lo que el plan toca está en la hoja igual que cuando se calculó. */
function planVigente(hoja: Hoja, indice: IndiceHoja, plan: Plan): boolean {
  for (const c of plan.antes.componentes) {
    const actual = indice.componentes.get(c.id);
    if (!actual || !igualesDatos(actual, c)) return false;
  }
  for (const w of plan.antes.cables) {
    const actual = indice.cables.get(w.id);
    if (!actual || !igualesDatos(actual, w)) return false;
  }
  if (plan.antes.dibujos.length === 0) return true;
  const dibujos = new Map(hoja.dibujos?.map((d) => [d.id, d]));
  return plan.antes.dibujos.every((d) => igualesDatos(dibujos.get(d.id), d));
}

/** Pone en los dibujos de la hoja los valores de `copias` (los mismos ids, que ya están). */
function ponerDibujos(hoja: Hoja, copias: readonly Dibujo[]): void {
  if (copias.length === 0) return;
  const porId = new Map(copias.map((d) => [d.id, d]));
  for (const d of hoja.dibujos ?? []) Object.assign(d, porId.get(d.id));
}

/**
 * Base de Mover, Rotar y Espejar: una transformación de grupo sobre
 * componentes, cables y dibujos (mezclados), con todo lo que les pasa a los
 * cables (`planearTransformacion`, T14a). Si el plan se rechaza (una conexión
 * aparente nueva, un ciclo de apoyos, algo que se sale de la grilla, nada
 * que mover), tira con el aviso y no cambia nada: ni lo eléctrico ni los
 * dibujos. Deshacer vuelve a las copias de antes; rehacer vuelve a aplicar el
 * mismo plan si el documento sigue como entonces.
 */
abstract class Transformar implements Comando {
  protected readonly ids: string[];
  private hecho: { hoja: number; plan: Plan } | null = null;

  constructor(
    ids: Iterable<string>,
    nombre: string,
    private readonly opciones: OpcionesTransformar = {},
  ) {
    this.ids = idsUnicos(ids, nombre);
  }

  /** La operación de grupo que hace el comando. */
  protected abstract get operacion(): Operacion;

  aplicar(doc: Documento): Cambio {
    const h = hojaDe(doc, this.ids);
    const hoja = doc.hojas[h]!;
    // Un solo índice para comprobar el plan y aplicarlo (planear no cambia la hoja).
    const indice = indexarHoja(hoja);
    let plan: Plan | null = null;
    if (this.hecho?.hoja === h && planVigente(hoja, indice, this.hecho.plan)) plan = this.hecho.plan;
    else if (this.opciones.plan && planVigente(hoja, indice, this.opciones.plan)) plan = this.opciones.plan;
    if (!plan) {
      const entorno = this.opciones.entorno?.(hoja) ?? entornoLineal(hoja);
      const r = planearTransformacion(hoja, this.ids, this.operacion, entorno);
      if (r.rechazo) throw new Error(r.rechazo.motivo);
      plan = r.plan;
    }
    for (const { id, pose } of plan.componentes) Object.assign(indice.componentes.get(id)!, pose);
    for (const c of plan.cables) {
      const w = indice.cables.get(c.id)!;
      w.desde = { ...c.desde };
      w.hasta = { ...c.hasta };
      w.codos = c.codos.map(([x, y]) => [x, y]);
    }
    ponerDibujos(hoja, plan.dibujos);
    this.hecho = { hoja: h, plan };
    const cambio = cambioDe(plan);
    const t = plan.t;
    if (esHojaEntera(hoja, plan)) cambio.hojaEntera = (x, y) => t.punto(x, y);
    return cambio;
  }

  deshacer(doc: Documento): Cambio {
    const hecho = this.hecho;
    if (!hecho) throw new Error("No se puede deshacer un comando que no se aplicó.");
    const hoja = doc.hojas[hecho.hoja];
    if (!hoja) throw new Error(`No existe la hoja ${hecho.hoja}.`);
    const indice = indexarHoja(hoja);
    const { antes } = hecho.plan;
    // Todo se comprueba antes de tocar nada.
    for (const c of antes.componentes) if (!indice.componentes.has(c.id)) throw new Error(`No existe el componente "${c.id}".`);
    for (const w of antes.cables) if (!indice.cables.has(w.id)) throw new Error(`No existe el cable "${w.id}".`);
    if (antes.dibujos.length > 0) dibujosPorId(hoja, new Set(antes.dibujos.map((d) => d.id)));
    for (const c of antes.componentes) {
      const actual = indice.componentes.get(c.id)!;
      actual.x = c.x;
      actual.y = c.y;
      actual.rot = c.rot;
      actual.espejado = c.espejado;
    }
    for (const w of antes.cables) {
      const actual = indice.cables.get(w.id)!;
      actual.desde = { ...w.desde };
      actual.hasta = { ...w.hasta };
      actual.codos = w.codos.map(([x, y]) => [x, y]);
    }
    ponerDibujos(hoja, antes.dibujos);
    const cambio = cambioDe(hecho.plan);
    const t = hecho.plan.t;
    if (esHojaEntera(hoja, hecho.plan)) cambio.hojaEntera = (x, y) => t.inversa(x, y);
    return cambio;
  }
}

function cambioDe(plan: Plan): Cambio {
  return armarCambio(
    plan.componentes.map((c) => c.id),
    plan.cables.map((c) => c.id),
    plan.dibujos.map((d) => d.id),
  );
}

/**
 * True si el plan transforma la hoja entera con su transformación: todos los
 * componentes y todos los cables, rígidos (como `Preparacion.todaLaHoja`).
 * Entonces todo punto eléctrico de la hoja va a T(p), y nada más cambia. No
 * mira los dibujos: es para las uniones. Con solo dibujos movidos, false.
 */
function esHojaEntera(hoja: Hoja, plan: Plan): boolean {
  return (
    plan.componentes.length + plan.cables.length > 0 &&
    plan.componentes.length === hoja.componentes.length &&
    plan.cables.length === hoja.cables.length &&
    plan.rigidos.size === hoja.cables.length
  );
}

/**
 * Traslada componentes, cables y dibujos en unidades enteras de grilla. Los
 * cables conectados siguen a sus bornes (T14a).
 */
export class Mover extends Transformar {
  constructor(
    ids: Iterable<string>,
    private readonly dx: number,
    private readonly dy: number,
    opciones?: OpcionesTransformar,
  ) {
    exigirEntero(dx, "dx");
    exigirEntero(dy, "dy");
    super(ids, "Mover", opciones);
  }

  protected get operacion(): Operacion {
    return { tipo: "mover", dx: this.dx, dy: this.dy };
  }
}

/**
 * Rota ±90° (horario con 90, como `transformarPunto`) sobre el centro exacto
 * de la caja de lo seleccionado: las posiciones de los componentes, los
 * puntos de los cables seleccionados y los de los dibujos (`puntosDibujo`).
 * Uno solo rota en su lugar. Ver `transformacionGrupo` para la corrección de
 * media unidad. Un texto se corre con su ancla y queda derecho; girarlo solo
 * no cambia nada y es un paso igual (D-T63-1 A y D-T63-3 B).
 */
export class Rotar extends Transformar {
  constructor(
    ids: Iterable<string>,
    private readonly sentido: 90 | -90,
    opciones?: OpcionesTransformar,
  ) {
    super(ids, "Rotar", opciones);
  }

  protected get operacion(): Operacion {
    return { tipo: "rotar", sentido: this.sentido };
  }
}

/**
 * Espejo horizontal en pantalla, sobre el eje vertical del centro de la caja
 * de lo seleccionado. Un símbolo rotado también se da vuelta izquierda↔derecha
 * en pantalla, por eso cambia su `rot` además de `espejado`.
 */
export class Espejar extends Transformar {
  constructor(ids: Iterable<string>, opciones?: OpcionesTransformar) {
    super(ids, "Espejar", opciones);
  }

  protected get operacion(): Operacion {
    return { tipo: "espejar" };
  }
}

// ── Cablear ────────────────────────────────────────────────────────────────

/** Agrega un cable ya armado, con su id. Para uno nuevo, usar `cablear`. */
export class Cablear implements Comando {
  private readonly cable: Cable;

  constructor(
    cable: Cable,
    private readonly hoja = 0,
  ) {
    exigirCable(cable);
    this.cable = copiarCable(cable);
  }

  get id(): string {
    return this.cable.id;
  }

  aplicar(doc: Documento): Cambio {
    const hoja = doc.hojas[this.hoja];
    if (!hoja) throw new Error(`No existe la hoja ${this.hoja}.`);
    const indice = indexarHoja(hoja);
    if (indice.cables.has(this.id) || indice.componentes.has(this.id)) throw new Error(`Ya existe el id "${this.id}".`);
    const problemas = validarCable(indice, this.cable);
    if (problemas.length > 0) throw new Error(`Cable "${this.id}" inválido: ${problemas.map((p) => p.mensaje).join(" ")}`);
    // Una copia nueva cada vez: rehacer arranca del cable original.
    hoja.cables.push(copiarCable(this.cable));
    return { componentes: [], cables: [this.id] };
  }

  deshacer(doc: Documento): Cambio {
    const lista = doc.hojas[this.hoja]?.cables;
    const i = lista ? lista.findIndex((w) => w.id === this.id) : -1;
    if (!lista || i < 0) throw new Error(`No existe el cable "${this.id}".`);
    lista.splice(i, 1);
    return { componentes: [], cables: [this.id] };
  }
}

/** Datos de un cable nuevo: los extremos y los codos, sin id. */
export type DatosCable = Omit<Cable, "id">;

/**
 * Arma el comando para un cable nuevo. El id ("w1"…) se da acá, al
 * construir. Los números se validan antes de gastar el id; el resto
 * (referencias, forma), al aplicar.
 */
export function cablear(doc: Documento, datos: DatosCable, hoja = 0): Cablear {
  for (const e of [datos.desde, datos.hasta]) {
    if (e.tipo !== "borne") {
      exigirEntero(e.x, "x");
      exigirEntero(e.y, "y");
    }
  }
  for (const [x, y] of datos.codos) {
    exigirEntero(x, "x del codo");
    exigirEntero(y, "y del codo");
  }
  exigirCable(datos);
  return new Cablear({ ...datos, id: generarId(doc, PREFIJO_CABLE) }, hoja);
}

// ── Reconectar un extremo libre ────────────────────────────────────────────

/** Lo que el editor le puede dar a CambiarExtremo. */
export interface OpcionesCambiarExtremo {
  /** Índice y consulta de la hoja (los del editor). Sin esto se arman lineales sobre la hoja. */
  entorno?: (hoja: Hoja) => EntornoPlan;
  /**
   * Resultado ya calculado con el mismo cable, lado y destino (la vista previa
   * del arrastre). Se usa si el cable sigue como entonces.
   */
  plan?: ResultadoReconexion;
}

/**
 * Conecta el extremo libre `lado` del cable `id` a un borne o a otro cable
 * (T14c), con `planearReconexion`. Un solo paso; no da ids nuevos. Si se
 * rechaza, tira con el aviso y no cambia nada. Deshacer repone la copia de
 * antes. Rehacer nunca vuelve a rutear: repite exactamente el resultado
 * guardado, si el cable sigue como entonces y ese resultado todavía pasa la
 * validación (`revisarReconexion`); si no, tira sin cambiar nada.
 */
export class CambiarExtremo implements Comando {
  private readonly destino: DestinoExtremo;
  private hecho: { hoja: number; resultado: ResultadoReconexion & { cable: CableCambiado } } | null = null;

  constructor(
    readonly id: string,
    readonly lado: LadoCable,
    destino: DestinoExtremo,
    private readonly opciones: OpcionesCambiarExtremo = {},
  ) {
    this.destino = { ...destino };
  }

  aplicar(doc: Documento): Cambio {
    const h = hojaDe(doc, [this.id]);
    const hoja = doc.hojas[h]!;
    const indice = indexarHoja(hoja);
    const entorno = () => this.opciones.entorno?.(hoja) ?? entornoLineal(hoja);
    let r: (ResultadoReconexion & { cable: CableCambiado }) | null = null;
    if (this.hecho) {
      // Rehacer: el mismo resultado o nada.
      const guardado = this.hecho.resultado;
      if (this.hecho.hoja !== h || !this.vigente(indice, guardado)) throw new Error(MENSAJE_NO_REHACER);
      const rechazo = revisarReconexion(entorno(), guardado);
      if (rechazo) throw new Error(rechazo.motivo);
      r = guardado;
    } else {
      // La vista previa se usa si sigue valiendo; si no, se planea de nuevo.
      const previa = this.opciones.plan;
      if (previa && this.vigente(indice, previa) && !revisarReconexion(entorno(), previa)) r = previa;
      if (!r) {
        const n = planearReconexion(entorno(), this.id, this.lado, this.destino);
        if (n.rechazo || !n.cable) throw new Error(n.rechazo?.motivo ?? `No se puede reconectar "${this.id}".`);
        r = n as ResultadoReconexion & { cable: CableCambiado };
      }
    }
    const w = indice.cables.get(this.id)!;
    w.desde = { ...r.cable.desde };
    w.hasta = { ...r.cable.hasta };
    w.codos = r.cable.codos.map(([x, y]) => [x, y]);
    this.hecho = { hoja: h, resultado: r };
    return { componentes: [], cables: [this.id] };
  }

  deshacer(doc: Documento): Cambio {
    const hecho = this.hecho;
    if (!hecho) throw new Error("No se puede deshacer un comando que no se aplicó.");
    const w = doc.hojas[hecho.hoja]?.cables.find((c) => c.id === this.id);
    if (!w) throw new Error(`No existe el cable "${this.id}".`);
    const { antes } = hecho.resultado;
    w.desde = { ...antes.desde };
    w.hasta = { ...antes.hasta };
    w.codos = antes.codos.map(([x, y]) => [x, y]);
    return { componentes: [], cables: [this.id] };
  }

  /** True si `r` es de este comando, vale y el cable está como cuando se calculó. */
  private vigente(indice: IndiceHoja, r: ResultadoReconexion): r is ResultadoReconexion & { cable: CableCambiado } {
    if (r.rechazo || !r.cable) return false;
    if (r.id !== this.id || r.lado !== this.lado || !igualesDatos(r.destino, this.destino)) return false;
    const actual = indice.cables.get(this.id);
    return actual !== undefined && igualesDatos(actual, r.antes);
  }
}

// ── Borrar ─────────────────────────────────────────────────────────────────

interface Borrado<T> {
  hoja: number;
  indice: number;
  dato: T;
}

/** Un cable que quedó con un extremo suelto, y cómo estaban sus extremos antes. */
interface Soltado {
  hoja: number;
  id: string;
  desde: Extremo;
  hasta: Extremo;
}

/** Por qué no se puede borrar (o cortar): el resto del aviso, después de «No se puede borrar: ». */
export const MENSAJE_BORRAR_FUERA = "un cable quedaría fuera de la grilla. Borrá también el cable o mové el símbolo hacia adentro.";

/**
 * El rechazo de `Borrar`: soltar un cable dejaría su extremo fuera de la
 * grilla (el borne de un símbolo de un archivo de antes). Lleva los puntos
 * para marcarlos. El editor lo atrapa y avisa, también para Cortar.
 */
export class RechazoBorrar extends Error {
  constructor(readonly conflictos: readonly Conflicto[]) {
    super(`No se puede borrar: ${MENSAJE_BORRAR_FUERA}`);
  }
}

const porLugar = <T>(a: Borrado<T>, b: Borrado<T>) => a.hoja - b.hoja || a.indice - b.indice;

/**
 * Quita componentes, cables y dibujos (los ids pueden venir mezclados). De un
 * dibujo no cuelga nada.
 * - Los cables en T que cuelgan de un cable borrado se borran también, en el
 *   mismo paso y recursivamente (T26, D7-A): los que cuelgan de esos, y así.
 *   `enCascada` dice cuántos, sin contar los pedidos. Un ciclo de apoyos (un
 *   documento que ya era inválido) no lo traba: cada cable entra una vez.
 * - Lo que llega a un borne de un componente borrado se suelta, no se borra:
 *   ese extremo pasa a libre en el punto donde estaba. Si ese punto está
 *   fuera de la grilla, tira un `RechazoBorrar` y no cambia nada.
 * Deshacer devuelve todo a su hoja y a su lugar en la lista, y los extremos
 * soltados a su conexión. Rehacer recalcula la cascada desde los mismos ids,
 * sobre el mismo documento: da lo mismo.
 *
 * Todo sale de un índice armado en una pasada por el documento:
 * O(componentes + cables), sin búsquedas por id. El de las T (anfitrión →
 * cables que cuelgan de él) es otra pasada por los cables, y solo se arma si
 * entre los ids pedidos hay algún cable.
 */
export class Borrar implements Comando {
  private readonly ids: string[];
  private _enCascada = 0;
  private hecho: {
    /** Ordenados por hoja e índice, de menor a mayor. */
    componentes: Borrado<Componente>[];
    cables: Borrado<Cable>[];
    dibujos: Borrado<Dibujo>[];
    soltados: Soltado[];
  } | null = null;

  constructor(ids: Iterable<string>) {
    this.ids = idsUnicos(ids, "Borrar");
  }

  /**
   * Cuántos cables en T se borraron además de los pedidos, la última vez que
   * se aplicó (0 si nunca se aplicó).
   */
  get enCascada(): number {
    return this._enCascada;
  }

  aplicar(doc: Documento): Cambio {
    // 1. Ubicar todo sin tocar nada: si falta un id, el documento queda igual.
    const lugares = new Map<string, { hoja: number; indice: number; cable: boolean }>();
    doc.hojas.forEach((hoja, h) => {
      hoja.componentes.forEach((c, indice) => lugares.set(c.id, { hoja: h, indice, cable: false }));
      hoja.cables.forEach((w, indice) => lugares.set(w.id, { hoja: h, indice, cable: true }));
    });
    const componentes: Borrado<Componente>[] = [];
    const cables: Borrado<Cable>[] = [];
    const dibujos: Borrado<Dibujo>[] = [];
    /** Dónde está cada dibujo: se arma con el primer id que no es eléctrico. */
    let deDibujos: Map<string, Borrado<Dibujo>> | null = null;
    const quitados = new Set<string>();
    /** Cables quitados cuyos colgantes falta revisar: de ellos sale la cascada. */
    const pila: string[] = [];
    for (const id of this.ids) {
      const u = lugares.get(id);
      if (!u) {
        const d = (deDibujos ??= lugaresDibujos(doc)).get(id);
        if (!d) throw new Error(`No existe "${id}".`);
        dibujos.push({ ...d, dato: copiarDibujo(d.dato) });
        continue;
      }
      const hoja = doc.hojas[u.hoja]!;
      if (u.cable) {
        cables.push({ hoja: u.hoja, indice: u.indice, dato: copiarCable(hoja.cables[u.indice]!) });
        pila.push(id);
      } else componentes.push({ hoja: u.hoja, indice: u.indice, dato: copiarComponente(hoja.componentes[u.indice]!) });
      quitados.add(id);
    }
    // La cascada (T26): los cables en T que cuelgan de un cable quitado, hasta
    // que no quede ninguno. Cada cable entra a `quitados` una sola vez, así
    // que termina aunque haya un ciclo de apoyos. Solo componentes: no se arma.
    let enCascada = 0;
    if (pila.length > 0) {
      const colgantes = colgantesPorAnfitrion(doc);
      while (pila.length > 0) {
        for (const id of colgantes.get(pila.pop()!) ?? []) {
          if (quitados.has(id)) continue;
          const u = lugares.get(id)!;
          cables.push({ hoja: u.hoja, indice: u.indice, dato: copiarCable(doc.hojas[u.hoja]!.cables[u.indice]!) });
          quitados.add(id);
          pila.push(id);
          enCascada++;
        }
      }
    }
    componentes.sort(porLugar);
    cables.sort(porLugar);
    dibujos.sort(porLugar);

    // 2. Lo que se suelta, con el punto que tiene ahora (antes de quitar nada).
    const soltados: Soltado[] = [];
    const nuevos: { cable: Cable; desde: Extremo; hasta: Extremo }[] = [];
    doc.hojas.forEach((hoja, h) => {
      let indice: IndiceHoja | null = null;
      for (const w of hoja.cables) {
        if (quitados.has(w.id)) continue;
        const sueltaDesde = cuelgaDe(w.desde, quitados);
        const sueltaHasta = cuelgaDe(w.hasta, quitados);
        if (!sueltaDesde && !sueltaHasta) continue;
        indice ??= indexarHoja(hoja);
        soltados.push({ hoja: h, id: w.id, desde: { ...w.desde }, hasta: { ...w.hasta } });
        nuevos.push({
          cable: w,
          desde: sueltaDesde ? soltar(indice, w.desde) : w.desde,
          hasta: sueltaHasta ? soltar(indice, w.hasta) : w.hasta,
        });
      }
    });

    const fuera = nuevos.map((n) => conflictoCable({ ...n.cable, desde: n.desde, hasta: n.hasta })).filter((c) => c !== null);
    if (fuera.length > 0) throw new RechazoBorrar(fuera);

    // 3. Recién ahora se cambia el documento.
    for (const n of nuevos) {
      n.cable.desde = n.desde;
      n.cable.hasta = n.hasta;
    }
    // De atrás para adelante, así los índices que faltan no se corren.
    for (let i = cables.length - 1; i >= 0; i--) doc.hojas[cables[i]!.hoja]!.cables.splice(cables[i]!.indice, 1);
    for (let i = componentes.length - 1; i >= 0; i--) {
      doc.hojas[componentes[i]!.hoja]!.componentes.splice(componentes[i]!.indice, 1);
    }
    for (let i = dibujos.length - 1; i >= 0; i--) doc.hojas[dibujos[i]!.hoja]!.dibujos!.splice(dibujos[i]!.indice, 1);
    this.hecho = { componentes, cables, dibujos, soltados };
    this._enCascada = enCascada;
    return this.cambio();
  }

  deshacer(doc: Documento): Cambio {
    const hecho = this.hecho;
    if (!hecho) throw new Error("No se puede deshacer un comando que no se aplicó.");
    // Todo se comprueba antes de tocar nada.
    const existentes = new Set<string>();
    const cablesPorId = new Map<string, Cable>();
    for (const hoja of doc.hojas) {
      for (const c of hoja.componentes) existentes.add(c.id);
      for (const w of hoja.cables) {
        existentes.add(w.id);
        cablesPorId.set(w.id, w);
      }
      if (hecho.dibujos.length > 0) for (const d of hoja.dibujos ?? []) existentes.add(d.id);
    }
    for (const b of [...hecho.componentes, ...hecho.cables, ...hecho.dibujos]) {
      if (!doc.hojas[b.hoja]) throw new Error(`No existe la hoja ${b.hoja}.`);
      if (existentes.has(b.dato.id)) throw new Error(`Ya existe "${b.dato.id}".`);
    }
    for (const s of hecho.soltados) if (!cablesPorId.has(s.id)) throw new Error(`No existe el cable "${s.id}".`);

    // De adelante para atrás: cada uno vuelve a su índice original.
    for (const b of hecho.componentes) doc.hojas[b.hoja]!.componentes.splice(b.indice, 0, copiarComponente(b.dato));
    for (const b of hecho.cables) doc.hojas[b.hoja]!.cables.splice(b.indice, 0, copiarCable(b.dato));
    for (const b of hecho.dibujos) (doc.hojas[b.hoja]!.dibujos ??= []).splice(b.indice, 0, copiarDibujo(b.dato));
    for (const s of hecho.soltados) {
      const w = cablesPorId.get(s.id)!;
      w.desde = { ...s.desde };
      w.hasta = { ...s.hasta };
    }
    return this.cambio();
  }

  private cambio(): Cambio {
    const h = this.hecho!;
    return armarCambio(
      h.componentes.map((b) => b.dato.id),
      [...h.cables.map((b) => b.dato.id), ...h.soltados.map((s) => s.id)],
      h.dibujos.map((b) => b.dato.id),
    );
  }
}

/** Cada dibujo del documento con su hoja y su lugar (el dato, sin copiar). */
function lugaresDibujos(doc: Documento): Map<string, Borrado<Dibujo>> {
  const lugares = new Map<string, Borrado<Dibujo>>();
  doc.hojas.forEach((hoja, h) => hoja.dibujos?.forEach((dato, indice) => lugares.set(dato.id, { hoja: h, indice, dato })));
  return lugares;
}

/**
 * Cada cable que tiene alguna T encima → los cables con un extremo en T sobre
 * él (cada uno una vez, aunque tenga las dos puntas encima). Una pasada por
 * los cables; las T quedan siempre dentro de su hoja.
 */
function colgantesPorAnfitrion(doc: Documento): Map<string, string[]> {
  const colgantes = new Map<string, string[]>();
  const agregar = (anfitrion: string, id: string) => {
    const lista = colgantes.get(anfitrion);
    if (!lista) colgantes.set(anfitrion, [id]);
    else if (lista[lista.length - 1] !== id) lista.push(id);
  };
  for (const hoja of doc.hojas) {
    for (const w of hoja.cables) {
      if (w.desde.tipo === "cable") agregar(w.desde.cable, w.id);
      if (w.hasta.tipo === "cable") agregar(w.hasta.cable, w.id);
    }
  }
  return colgantes;
}

/** True si el extremo está conectado a algo de `quitados`. */
function cuelgaDe(e: Extremo, quitados: ReadonlySet<string>): boolean {
  if (e.tipo === "borne") return quitados.has(e.comp);
  if (e.tipo === "cable") return quitados.has(e.cable);
  return false;
}

/**
 * El extremo suelto en el punto donde está ahora. Si no se puede resolver (un
 * documento que ya era inválido: un borne que no existe), queda en el centro
 * del componente, para no perder el cable.
 */
function soltar(indice: IndiceHoja, e: Extremo): Extremo {
  const p = puntoExtremo(indice, e);
  if (p) return { tipo: "libre", x: p.x, y: p.y };
  const c = e.tipo === "borne" ? indice.componentes.get(e.comp) : undefined;
  return { tipo: "libre", x: c?.x ?? 0, y: c?.y ?? 0 };
}

// ── Etiqueta ───────────────────────────────────────────────────────────────

export class CambiarEtiqueta implements Comando {
  private anterior: string | null = null;

  constructor(
    private readonly id: string,
    private readonly etiqueta: string,
  ) {}

  aplicar(doc: Documento): Cambio {
    const c = this.buscar(doc);
    this.anterior = c.etiqueta;
    c.etiqueta = this.etiqueta;
    return soloComponentes([this.id]);
  }

  deshacer(doc: Documento): Cambio {
    if (this.anterior === null) throw new Error("No se puede deshacer un comando que no se aplicó.");
    this.buscar(doc).etiqueta = this.anterior;
    return soloComponentes([this.id]);
  }

  private buscar(doc: Documento): Componente {
    const c = buscarComponente(doc, this.id);
    if (!c) throw new Error(`No existe el componente "${this.id}".`);
    return c;
  }
}

/**
 * Cambia un parámetro de un componente (T58: el tiempo del KT). El valor
 * llega ya validado por quien lo arma. Los `params` se reemplazan por un
 * objeto nuevo (el componente es dueño de los suyos) y deshacer devuelve el
 * anterior tal cual, con la clave ausente si no estaba.
 */
export class CambiarParametro implements Comando {
  private anterior: Record<string, string> | null = null;

  constructor(
    private readonly id: string,
    private readonly clave: string,
    private readonly valor: string,
  ) {}

  aplicar(doc: Documento): Cambio {
    const c = buscarComponente(doc, this.id);
    if (!c) throw new Error(`No existe el componente "${this.id}".`);
    this.anterior = c.params;
    c.params = { ...c.params, [this.clave]: this.valor };
    return soloComponentes([this.id]);
  }

  deshacer(doc: Documento): Cambio {
    const c = buscarComponente(doc, this.id);
    if (this.anterior === null || !c) throw new Error("No se puede deshacer un comando que no se aplicó.");
    c.params = this.anterior;
    return soloComponentes([this.id]);
  }
}

/**
 * Cambia varias etiquetas de una vez (T17): "Etiquetar los vacíos" y el
 * renombrado de una bobina con sus contactos. Un solo paso de deshacer y una
 * sola pasada por el documento en cada `aplicar` y `deshacer`: un `Grupo` de
 * `CambiarEtiqueta` buscaría cada id en toda la hoja (cuadrático con miles).
 *
 * Cada etiqueta se valida (`validarEtiqueta`) y se normaliza
 * (`normalizarEtiqueta`) al construir; un id repetido o una lista vacía
 * tiran. Quien lo arma deja afuera los ids cuya etiqueta no cambia.
 * `aplicar` revisa todo antes de tocar el documento: si falta un id, o una
 * fuente quedaría sin nombre de red, tira y no cambia nada. Guarda las
 * etiquetas anteriores, y deshacer las devuelve tal cual estaban.
 */
export class CambiarEtiquetas implements Comando {
  private readonly etiquetas: ReadonlyMap<string, string>;
  private anteriores: ReadonlyMap<string, string> | null = null;

  constructor(cambios: Iterable<readonly [string, string]>) {
    const etiquetas = new Map<string, string>();
    for (const [id, texto] of cambios) {
      if (etiquetas.has(id)) throw new Error(`CambiarEtiquetas: el componente "${id}" está repetido.`);
      const error = validarEtiqueta(texto, false);
      if (error !== null) throw new Error(`CambiarEtiquetas: la etiqueta "${texto}" de "${id}" no vale: ${error}.`);
      etiquetas.set(id, normalizarEtiqueta(texto));
    }
    if (etiquetas.size === 0) throw new Error("CambiarEtiquetas: no hay etiquetas para cambiar.");
    this.etiquetas = etiquetas;
  }

  /** Id → etiqueta nueva, ya normalizada. */
  get cambios(): ReadonlyMap<string, string> {
    return this.etiquetas;
  }

  aplicar(doc: Documento): Cambio {
    const componentes = this.ubicar(doc);
    for (const c of componentes) {
      const def = buscarSimbolo(c.tipo);
      if (nombraRed(def) && this.etiquetas.get(c.id) === "") {
        throw new Error(`La alimentación "${c.id}" necesita un nombre de red.`);
      }
    }
    const anteriores = new Map<string, string>();
    for (const c of componentes) {
      anteriores.set(c.id, c.etiqueta);
      c.etiqueta = this.etiquetas.get(c.id)!;
    }
    this.anteriores = anteriores;
    return soloComponentes([...this.etiquetas.keys()]);
  }

  deshacer(doc: Documento): Cambio {
    const anteriores = this.anteriores;
    if (anteriores === null) throw new Error("No se puede deshacer un comando que no se aplicó.");
    for (const c of this.ubicar(doc)) c.etiqueta = anteriores.get(c.id)!;
    return soloComponentes([...this.etiquetas.keys()]);
  }

  /**
   * Los componentes de los ids, con una pasada por las hojas (cada id, en la
   * primera hoja donde está, como `buscarComponente`). Tira si falta alguno.
   */
  private ubicar(doc: Documento): Componente[] {
    const encontrados = new Map<string, Componente>();
    for (const hoja of doc.hojas) {
      for (const c of hoja.componentes) if (this.etiquetas.has(c.id) && !encontrados.has(c.id)) encontrados.set(c.id, c);
    }
    for (const id of this.etiquetas.keys()) if (!encontrados.has(id)) throw new Error(`No existe el componente "${id}".`);
    return [...encontrados.values()];
  }
}

/**
 * «Renumerar todo» (I5d2): un `CambiarEtiquetas` de todo el documento. Es
 * su propia clase para que quien tiene las hojas (`DocumentoAbierto`) lo
 * reconozca al hacerlo, deshacerlo y rehacerlo: toca componentes de varias
 * hojas y cada editor tiene que enterarse de los suyos.
 */
export class RenumerarTodo extends CambiarEtiquetas {}

// ── Grupo ──────────────────────────────────────────────────────────────────

/** Varios comandos como uno solo: un único paso de deshacer. */
export class Grupo implements Comando {
  private readonly comandos: readonly Comando[];

  constructor(comandos: readonly Comando[]) {
    this.comandos = [...comandos];
  }

  get vacio(): boolean {
    return this.comandos.length === 0;
  }

  aplicar(doc: Documento): Cambio {
    const cambios: Cambio[] = [];
    let i = 0;
    try {
      for (; i < this.comandos.length; i++) cambios.push(this.comandos[i]!.aplicar(doc));
    } catch (error) {
      // Si uno falla, se deshacen los ya aplicados: el documento queda igual.
      for (let j = i - 1; j >= 0; j--) this.comandos[j]!.deshacer(doc);
      throw error;
    }
    return unirCambios(cambios);
  }

  deshacer(doc: Documento): Cambio {
    const cambios: Cambio[] = [];
    for (let i = this.comandos.length - 1; i >= 0; i--) cambios.push(this.comandos[i]!.deshacer(doc));
    return unirCambios(cambios);
  }
}
