// Escena que cambia: componentes que se agregan, se quitan y se mueven por
// id (el del documento). Es lo que dibuja el editor.
//
// Cada operación devuelve las cajas de dibujo afectadas, en unidades de
// grilla, para pasarlas a `Capas.invalidarRegion`: así solo se rehacen los
// mosaicos que tocan el cambio. Al actualizar, la vieja y la nueva van por
// separado y no unidas: deshacer un movimiento largo marcaría toda la franja
// intermedia.
//
// Mientras se arrastran (T9), los componentes se ocultan de la capa estática:
// siguen en el índice, para elegirlos y resaltarlos, pero `dibujar` no los
// dibuja (los dibuja la capa dinámica con `dibujarDesplazados`). Cambiar o
// quitar un oculto no afecta ninguna caja: la estática no lo muestra. Con
// los cables pasa lo mismo (T14a): mientras se arrastra, los cables que se
// pueden acomodar se ocultan y los dibuja la capa dinámica.
//
// El recorte por vista usa un índice espacial (indiceEspacial.ts) en lugar de
// recorrer todos los componentes. El mismo índice sirve para elegir con el
// mouse (`idEnPunto`, `idsEnCaja`): primero da los candidatos por su caja de
// dibujo y después se compara con su forma para elegir (`FormaEleccion`).
// Esas consultas no miran qué es cada elemento, solo su forma.
//
// Los cables (T12) tienen su propio índice: se dibujan antes que los
// componentes (las marcas de bornes quedan encima), en un solo trazo por
// pasada y solo los tramos que tocan lo que se dibuja (un cable largo en L
// aparece en mosaicos que su caja toca y sus tramos no). Al elegir con un
// clic, un cable gana sobre un componente: es fino, y si el clic cae sobre él
// es porque se apuntó a él.
//
// Los dibujos de la hoja (T62, dibujos.ts) van debajo de todo y se eligen
// últimos (T64): cable, símbolo, dibujo. El índice no los conoce (se recorren
// uno por uno), ni tampoco las consultas del ruteo y los avisos.

import { ampliarCaja, seTocan, unirCajas, type Caja } from "./camara";
import { diametroPunto, grosorEnPixeles, sobranteAlineado, TOPE_PUNTO_AL_PIXEL } from "./canvas2d";
import type { Dibujo, Plano } from "../core/model/dibujos";
import { cajaMarco, cajaRotulo } from "../core/model/plano";
import { ALTO_TEXTO, DibujosEscena, INTERLINEADO, recorrido, segmentoToca } from "./dibujos";
import { dibujarComponentes, grosorLinea, type ComponenteEscena, type Contenido, type InfoDibujo, type OpcionesEscena } from "./escena";
import { IndiceEspacial } from "./indiceEspacial";
import type { Renderer } from "./renderer";
import { dibujosRotulo } from "./rotulo";
import { cajaDibujo, cajaEtiqueta, cajaReferencias, cajaSimbolo } from "./simbolo";
import { medirTexto } from "./textos";

/**
 * Cómo se elige un elemento con el mouse, en unidades de grilla.
 * - `zonas`: lo que se puede tocar. Un componente: la caja del símbolo y la de
 *   su etiqueta (no los huecos donde van los nombres de bornes). Un cable: un
 *   rectángulo angosto por tramo.
 * - `cuerpo`: lo que tiene que quedar adentro de un rectángulo "contiene".
 *   Un componente: la caja del símbolo, sin la etiqueta.
 */
export interface FormaEleccion {
  cuerpo: Caja;
  zonas: readonly Caja[];
  /** Caja que rodea todas las zonas (para el resaltado); se calcula una vez. */
  contorno: Caja;
}

/** Arma la forma con su contorno. */
export function crearForma(cuerpo: Caja, zonas: readonly Caja[]): FormaEleccion {
  let contorno = zonas[0] ?? cuerpo;
  for (let i = 1; i < zonas.length; i++) contorno = unirCajas(contorno, zonas[i]!);
  return { cuerpo, zonas, contorno };
}

/**
 * Rectángulo de selección: "contiene" elige lo que queda entero adentro
 * (arrastrando de izquierda a derecha); "toca", lo que lo toca aunque sea un
 * poco (de derecha a izquierda).
 */
export type ModoRectangulo = "contiene" | "toca";

/** Forma para elegir un componente. */
export function formaComponente(c: ComponenteEscena): FormaEleccion {
  const cuerpo = cajaSimbolo(c.def, c);
  const etiqueta = cajaEtiqueta(c.def, c, c.etiqueta);
  return crearForma(cuerpo, etiqueta ? [cuerpo, etiqueta] : [cuerpo]);
}

/** True si `a` está entera dentro de `b` (bordes incluidos). */
export function contieneCaja(b: Caja, a: Caja): boolean {
  return a.x >= b.x && a.y >= b.y && a.x + a.ancho <= b.x + b.ancho && a.y + a.alto <= b.y + b.alto;
}

/**
 * Como `contieneCaja`, con una tolerancia de redondeo: -9,9 + 12,4 da
 * 2,4999…, no 2,5. Para decidir si alcanza con invalidar una sola caja.
 */
function cubreCasi(b: Caja, a: Caja): boolean {
  const e = 1e-9;
  return a.x >= b.x - e && a.y >= b.y - e && a.x + a.ancho <= b.x + b.ancho + e && a.y + a.alto <= b.y + b.alto + e;
}

/** True si el punto está en la caja agrandada `tolerancia` hacia cada lado. */
function puntoEn(k: Caja, x: number, y: number, tolerancia: number): boolean {
  return x >= k.x - tolerancia && x <= k.x + k.ancho + tolerancia && y >= k.y - tolerancia && y <= k.y + k.alto + tolerancia;
}

/** Cuerpos de los arrastrados (x, y, ancho, alto seguidos): se reusa para no pedir memoria. */
const cuerpos: number[] = [];

// ── Cables ─────────────────────────────────────────────────────────────────

/**
 * Un cable en la escena, ya resuelto (el editor saca los puntos del
 * documento con `recorridoCable`). La escena no conoce bornes ni comandos.
 */
export interface CableEscena {
  /** Recorrido: x, y de cada punto seguidos (por lo menos dos puntos). */
  puntos: readonly number[];
  /** Extremos libres: x, y seguidos (0, 1 o 2 puntos). */
  libres: readonly number[];
}

/**
 * Lo que sobresale el trazo de un cable de su línea, en unidades: medio
 * grosor (0,5 u en el zoom mínimo, 1 px) y el suavizado del borde. El tope
 * redondeado de cada tramo también queda adentro.
 */
export const MARGEN_CABLE = 0.5;
/** Radio del círculo de un extremo libre, en unidades. */
export const RADIO_LIBRE = 0.25;
/**
 * Tolerancia máxima para elegir un cable con un clic, en unidades: con dos
 * cables paralelos a 1 unidad, un clic entre los dos no agarra ninguno.
 */
export const TOPE_TOLERANCIA_CABLE = 0.4;

/**
 * Cajas a rehacer de un cable: una por tramo (con el margen del trazo) y una
 * por extremo libre. No la caja entera: un cable largo en L marcaría todo el
 * rectángulo que encierra.
 */
export function cajasCable(c: CableEscena): Caja[] {
  const cajas: Caja[] = [];
  const p = c.puntos;
  const m = MARGEN_CABLE;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = Math.min(p[i]!, p[i + 2]!);
    const y0 = Math.min(p[i + 1]!, p[i + 3]!);
    const x1 = Math.max(p[i]!, p[i + 2]!);
    const y1 = Math.max(p[i + 1]!, p[i + 3]!);
    cajas.push({ x: x0 - m, y: y0 - m, ancho: x1 - x0 + 2 * m, alto: y1 - y0 + 2 * m });
  }
  const r = RADIO_LIBRE + m;
  for (let i = 0; i + 1 < c.libres.length; i += 2) cajas.push({ x: c.libres[i]! - r, y: c.libres[i + 1]! - r, ancho: 2 * r, alto: 2 * r });
  return cajas;
}

/** Caja de dibujo de un cable: la unión de sus cajas por tramo. */
function cajaCable(cajas: readonly Caja[]): Caja {
  let k = cajas[0]!;
  for (let i = 1; i < cajas.length; i++) k = unirCajas(k, cajas[i]!);
  return k;
}

/**
 * Forma para elegir un cable: cada tramo, sin grosor (la tolerancia del clic
 * lo engorda). El cuerpo es la caja de todos los puntos: si queda entera
 * dentro del rectángulo, quedan todos los tramos.
 */
export function formaCable(c: CableEscena): FormaEleccion {
  const p = c.puntos;
  const zonas: Caja[] = [];
  for (let i = 0; i + 3 < p.length; i += 2) {
    const x0 = Math.min(p[i]!, p[i + 2]!);
    const y0 = Math.min(p[i + 1]!, p[i + 3]!);
    zonas.push({ x: x0, y: y0, ancho: Math.abs(p[i + 2]! - p[i]!), alto: Math.abs(p[i + 3]! - p[i + 1]!) });
  }
  const forma = crearForma(zonas[0]!, zonas);
  return { ...forma, cuerpo: forma.contorno };
}

/** Tramos a trazar en el cuadro en curso (x0, y0, x1, y1 seguidos): se reusa para no pedir memoria. */
const tramos: number[] = [];

/**
 * Clase de un cable en Simular (T33, D9-B y C-A), por el potencial de su red:
 * 0 como en Editar (también una red sin potencial, ajuste 3), 1 una fase, 2
 * el neutro y 3 la red en corto (M-A).
 */
export type ClaseCable = 0 | 1 | 2 | 3;
export const CLASE_EDITAR = 0;
export const CLASE_FASE = 1;
export const CLASE_NEUTRO = 2;
export const CLASE_CORTO = 3;
const CLASES = 4;

/** El color de cada clase. */
function colorClase(clase: number, colores: InfoDibujo["colores"]): string {
  if (clase === CLASE_FASE) return colores.fase ?? colores.simbolo;
  if (clase === CLASE_NEUTRO) return colores.neutro ?? colores.simbolo;
  if (clase === CLASE_CORTO) return colores.conflicto ?? colores.borne;
  return colores.simbolo;
}

/** Tramos y centros por clase del cuadro en curso (se reusan, como `tramos`). */
const tramosPorClase: number[][] = Array.from({ length: CLASES }, () => []);
const centrosPorClase: number[][] = Array.from({ length: CLASES }, () => []);
const cuentas: number[] = new Array<number>(CLASES).fill(0);

/**
 * Anota en `salida`, desde `n`, los tramos de `c` que tocan `v` (con el margen
 * del trazo). Devuelve el nuevo total. Corridos (dx, dy).
 */
export function anotarTramos(c: CableEscena, v: Caja, salida: number[], n: number, dx = 0, dy = 0): number {
  const p = c.puntos;
  const m = MARGEN_CABLE;
  const vx0 = v.x - m - dx;
  const vy0 = v.y - m - dy;
  const vx1 = v.x + v.ancho + m - dx;
  const vy1 = v.y + v.alto + m - dy;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ax = p[i]!;
    const ay = p[i + 1]!;
    const bx = p[i + 2]!;
    const by = p[i + 3]!;
    if (Math.max(ax, bx) < vx0 || Math.min(ax, bx) > vx1 || Math.max(ay, by) < vy0 || Math.min(ay, by) > vy1) continue;
    const j = n * 4;
    salida[j] = ax + dx;
    salida[j + 1] = ay + dy;
    salida[j + 2] = bx + dx;
    salida[j + 3] = by + dy;
    n++;
  }
  return n;
}

/** Cables de la escena, con su propio índice espacial. */
class Cables {
  readonly lugares: (CableEscena | null)[] = [];
  /** Cajas por tramo de cada lugar. */
  readonly cajas: (Caja[] | null)[] = [];
  readonly formas: (FormaEleccion | null)[] = [];
  readonly ids: (string | null)[] = [];
  readonly lugarDe = new Map<string, number>();
  private readonly libres: number[] = [];
  readonly indice = new IndiceEspacial();
  readonly visibles: number[] = [];
  /** Lugares que la capa estática no dibuja (se arrastran, T14a). */
  readonly ocultos = new Set<number>();
  /** Clase de cada lugar en Simular (T33); sin valor, `CLASE_EDITAR`. */
  readonly clases: ClaseCable[] = [];
  /** Lugares con una clase que no es la de Editar: sin ninguno, se dibuja como en Editar. */
  readonly conClase = new Set<number>();

  get cantidad(): number {
    return this.lugarDe.size;
  }

  /** La clase del lugar `n`. */
  clase(n: number): ClaseCable {
    return this.clases[n] ?? CLASE_EDITAR;
  }

  /** Cambia la clase del cable; devuelve sus cajas si cambió (ninguna si no está, es la misma o está oculto). */
  ponerClase(id: string, clase: ClaseCable): Caja[] {
    const n = this.lugarDe.get(id);
    if (n === undefined || this.clase(n) === clase) return [];
    this.clases[n] = clase;
    if (clase === CLASE_EDITAR) this.conClase.delete(n);
    else this.conClase.add(n);
    return this.ocultos.has(n) ? [] : this.cajas[n]!;
  }

  /** Todos vuelven a la clase de Editar. */
  limpiarClases(): void {
    for (const n of this.conClase) this.clases[n] = CLASE_EDITAR;
    this.conClase.clear();
  }

  /** Agrega o cambia; devuelve las cajas a rehacer (las viejas y las nuevas; ninguna si está oculto). */
  poner(id: string, c: CableEscena): Caja[] {
    let n = this.lugarDe.get(id);
    const oculto = n !== undefined && this.ocultos.has(n);
    const viejas = n === undefined ? [] : this.cajas[n]!;
    if (n === undefined) {
      n = this.libres.pop() ?? this.lugares.length;
      this.ids[n] = id;
      this.lugarDe.set(id, n);
    }
    const nuevas = cajasCable(c);
    this.lugares[n] = c;
    this.cajas[n] = nuevas;
    this.formas[n] = formaCable(c);
    this.indice.insertar(n, cajaCable(nuevas));
    return oculto ? [] : [...viejas, ...nuevas];
  }

  /** Quita; devuelve las cajas que ocupaba (vacío si no estaba o estaba oculto). */
  quitar(id: string): Caja[] {
    const n = this.lugarDe.get(id);
    if (n === undefined) return [];
    const k = this.ocultos.delete(n) ? [] : this.cajas[n]!;
    this.indice.quitar(n);
    this.lugares[n] = null;
    this.cajas[n] = null;
    this.formas[n] = null;
    this.ids[n] = null;
    this.lugarDe.delete(id);
    this.libres.push(n);
    if (this.conClase.delete(n)) this.clases[n] = CLASE_EDITAR;
    return k;
  }

  /** El cable de arriba (el último en dibujarse) a menos de `tolerancia` de (x, y), o null. */
  enPunto(x: number, y: number, tolerancia: number): string | null {
    const t = Math.min(tolerancia, TOPE_TOLERANCIA_CABLE);
    const candidatos = this.indice.enCaja({ x: x - t, y: y - t, ancho: 2 * t, alto: 2 * t });
    for (let i = candidatos.length - 1; i >= 0; i--) {
      const n = candidatos[i]!;
      for (const z of this.formas[n]!.zonas) if (puntoEn(z, x, y, t)) return this.ids[n]!;
    }
    return null;
  }

  /**
   * El extremo libre más cercano a (x, y), a distancia de Chebyshev ≤ `radio`
   * (T14c); con empate, el del cable de arriba. Sin los ocultos. Null si no hay.
   */
  extremoLibreEn(x: number, y: number, radio: number): { id: string; x: number; y: number; distancia: number } | null {
    const candidatos = this.indice.enCaja({ x: x - radio, y: y - radio, ancho: 2 * radio, alto: 2 * radio });
    let mejor: { id: string; x: number; y: number; distancia: number } | null = null;
    // De menor a mayor lugar (orden de dibujo): con `<=`, en un empate gana el de arriba.
    for (const n of candidatos) {
      if (this.ocultos.has(n)) continue;
      const l = this.lugares[n]!.libres;
      for (let i = 0; i + 1 < l.length; i += 2) {
        const d = Math.max(Math.abs(l[i]! - x), Math.abs(l[i + 1]! - y));
        if (d <= radio && (!mejor || d <= mejor.distancia)) mejor = { id: this.ids[n]!, x: l[i]!, y: l[i + 1]!, distancia: d };
      }
    }
    return mejor;
  }

  /**
   * Dibuja los cables que tocan `info.visible`: solo sus tramos que la tocan,
   * todos en un solo trazo, y después los círculos de los extremos libres.
   */
  dibujar(r: Renderer, info: InfoDibujo): void {
    if (this.lugarDe.size === 0) return;
    const v = info.visible;
    const visibles = this.indice.enCaja(v, this.visibles);
    if (this.ocultos.size > 0) {
      let j = 0;
      for (const lugar of visibles) if (!this.ocultos.has(lugar)) visibles[j++] = lugar;
      visibles.length = j;
    }
    if (visibles.length === 0) return;
    const g = grosorLinea(info.escala);
    if (this.conClase.size === 0) {
      let n = 0;
      for (const lugar of visibles) n = anotarTramos(this.lugares[lugar]!, v, tramos, n);
      if (n > 0) {
        r.estilo({ trazo: info.colores.simbolo, relleno: info.colores.simbolo, grosor: g });
        r.lineas(tramos, n);
      }
    } else {
      // En Simular (T33, D9-B): un trazo por clase, cada uno con su color.
      cuentas.fill(0);
      for (const lugar of visibles) {
        const k = this.clase(lugar);
        cuentas[k] = anotarTramos(this.lugares[lugar]!, v, tramosPorClase[k]!, cuentas[k]!);
      }
      for (let k = 0; k < CLASES; k++) {
        if (cuentas[k] === 0) continue;
        const color = colorClase(k, info.colores);
        r.estilo({ trazo: color, relleno: color, grosor: g });
        r.lineas(tramosPorClase[k]!, cuentas[k]!);
      }
    }
    if (!info.detalle.bornes) return;
    let estilo = false;
    const m = RADIO_LIBRE + MARGEN_CABLE;
    for (const lugar of visibles) {
      const l = this.lugares[lugar]!.libres;
      for (let i = 0; i + 1 < l.length; i += 2) {
        const x = l[i]!;
        const y = l[i + 1]!;
        if (x + m < v.x || x - m > v.x + v.ancho || y + m < v.y || y - m > v.y + v.alto) continue;
        if (!estilo) {
          r.estilo({ trazo: info.colores.borne, relleno: info.colores.borne, grosor: g });
          estilo = true;
        }
        r.circulo(x, y, RADIO_LIBRE);
      }
    }
  }
}

// ── Uniones (T14b) ─────────────────────────────────────────────────────────

/** Una unión en la escena: su punto y lo que se junta ahí (para ocultarla en un arrastre). */
export interface UnionEscena {
  x: number;
  y: number;
  cables: readonly string[];
  componentes: readonly string[];
}

/** Diámetro nominal del punto de unión, en unidades; en pantalla se redondea en px (ver `diametroPunto`). */
export const DIAMETRO_UNION = 0.5;

/**
 * Medio lado de la caja de una unión, en unidades, a `k` px físicos por
 * unidad: el radio ya redondeado, lo que se corre al alinear y, solo con el
 * arco suavizado (más de `TOPE_PUNTO_AL_PIXEL`), 1 px del suavizado: al
 * píxel, lo pintado no pasa del radio.
 */
export function margenUnion(k: number): number {
  const nominal = grosorLinea(k) * k;
  const d = diametroPunto(DIAMETRO_UNION * k, grosorEnPixeles(nominal));
  return (d / 2 + sobranteAlineado(nominal) + (d <= TOPE_PUNTO_AL_PIXEL ? 0 : 1)) / k;
}

/**
 * Medio lado de la caja de cada unión: el máximo de `margenUnion` desde la
 * escala más chica en que se dibujan (`ESCALA_MIN_BORNES`, 6 px/u). No es en
 * 6 px/u (punto de 3 px: 2,5 / 6 = 0,417 u) sino apenas pasando 8 px/u, donde
 * el punto salta a 5 px al píxel con el trazo de 1 px: (2,5 + 1) / 8 =
 * 0,4375 u. El arco (desde 18 px/u) pide 0,367 u como mucho. Lo prueba
 * uniones.test.ts en todas las escalas.
 */
export const MARGEN_UNION = (2.5 + 1) / 8;

/** Caja a rehacer de una unión. */
export function cajaUnion(x: number, y: number): Caja {
  return { x: x - MARGEN_UNION, y: y - MARGEN_UNION, ancho: 2 * MARGEN_UNION, alto: 2 * MARGEN_UNION };
}

const claveUnion = (x: number, y: number) => `${x},${y}`;

/** Centros de las uniones del cuadro en curso (x, y seguidos): se reusa para no pedir memoria. */
const centros: number[] = [];

/** Uniones de la escena, con su propio índice espacial. */
class PuntosUnion {
  readonly lugares: (UnionEscena | null)[] = [];
  readonly lugarDe = new Map<string, number>();
  private readonly libres: number[] = [];
  readonly indice = new IndiceEspacial();
  private readonly visibles: number[] = [];
  /** Lugares de las uniones de cada cable o componente. */
  private readonly porAncla = new Map<string, Set<number>>();

  get cantidad(): number {
    return this.lugarDe.size;
  }

  /** Agrega o cambia la unión de su punto; devuelve las cajas a rehacer. */
  poner(u: UnionEscena): Caja[] {
    const k = claveUnion(u.x, u.y);
    let n = this.lugarDe.get(k);
    if (n !== undefined) this.desanclar(n);
    else {
      n = this.libres.pop() ?? this.lugares.length;
      this.lugarDe.set(k, n);
      this.indice.insertar(n, cajaUnion(u.x, u.y));
    }
    const copia: UnionEscena = { x: u.x, y: u.y, cables: [...u.cables], componentes: [...u.componentes] };
    this.lugares[n] = copia;
    for (const id of [...copia.cables, ...copia.componentes]) {
      let s = this.porAncla.get(id);
      if (!s) this.porAncla.set(id, (s = new Set()));
      s.add(n);
    }
    return [cajaUnion(u.x, u.y)];
  }

  /** Quita la unión de (x, y); devuelve su caja (vacío si no estaba). */
  quitar(x: number, y: number): Caja[] {
    const k = claveUnion(x, y);
    const n = this.lugarDe.get(k);
    if (n === undefined) return [];
    this.desanclar(n);
    this.indice.quitar(n);
    this.lugares[n] = null;
    this.lugarDe.delete(k);
    this.libres.push(n);
    return [cajaUnion(x, y)];
  }

  private desanclar(n: number): void {
    const u = this.lugares[n];
    if (!u) return;
    for (const id of [...u.cables, ...u.componentes]) {
      const s = this.porAncla.get(id);
      if (!s) continue;
      s.delete(n);
      if (s.size === 0) this.porAncla.delete(id);
    }
  }

  /**
   * Todas las uniones van a t(p), con lo mismo que se juntaba ahí (la hoja
   * entera transformada): cada una se mueve en el índice en su lugar, sin
   * quitarla y ponerla. Devuelve las cajas viejas y las nuevas.
   */
  transformar(t: (x: number, y: number) => { x: number; y: number }): Caja[] {
    const cajas: Caja[] = [];
    this.lugarDe.clear();
    for (let n = 0; n < this.lugares.length; n++) {
      const u = this.lugares[n];
      if (!u) continue;
      cajas.push(cajaUnion(u.x, u.y));
      const q = t(u.x, u.y);
      u.x = q.x;
      u.y = q.y;
      const k = cajaUnion(q.x, q.y);
      cajas.push(k);
      this.lugarDe.set(claveUnion(q.x, q.y), n);
      this.indice.mover(n, k);
    }
    return cajas;
  }

  /** Cajas de las uniones donde está alguno de `ids` (cables o componentes), sin repetir. */
  cajasDe(ids: Iterable<string>): Caja[] {
    const vistos = new Set<number>();
    const cajas: Caja[] = [];
    for (const id of ids) {
      const s = this.porAncla.get(id);
      if (!s) continue;
      for (const n of s) {
        if (vistos.has(n)) continue;
        vistos.add(n);
        const u = this.lugares[n]!;
        cajas.push(cajaUnion(u.x, u.y));
      }
    }
    return cajas;
  }

  /**
   * Dibuja las uniones que tocan `info.visible`, todas en un solo relleno, con
   * el grosor de los cables (el centro cae en el del cable). `oculta`: true si
   * la unión toca algo que la capa estática no dibuja. `clase` (Simular, T33):
   * la de la unión, para pintarla con el color de su red; sin ella, todas con
   * el de Editar.
   */
  dibujar(r: Renderer, info: InfoDibujo, oculta: ((u: UnionEscena) => boolean) | null, clase: ((u: UnionEscena) => number) | null = null): void {
    if (this.lugarDe.size === 0 || !info.detalle.bornes) return;
    const visibles = this.indice.enCaja(info.visible, this.visibles);
    const g = grosorLinea(info.escala);
    if (clase) {
      cuentas.fill(0);
      for (const lugar of visibles) {
        const u = this.lugares[lugar]!;
        if (oculta && oculta(u)) continue;
        const k = clase(u);
        const c = centrosPorClase[k]!;
        const i = cuentas[k]!;
        c[2 * i] = u.x;
        c[2 * i + 1] = u.y;
        cuentas[k] = i + 1;
      }
      for (let k = 0; k < CLASES; k++) {
        if (cuentas[k] === 0) continue;
        const color = colorClase(k, info.colores);
        r.estilo({ trazo: color, relleno: color, grosor: g });
        r.puntos(centrosPorClase[k]!, cuentas[k]!, DIAMETRO_UNION);
      }
      return;
    }
    let n = 0;
    for (const lugar of visibles) {
      const u = this.lugares[lugar]!;
      if (oculta && oculta(u)) continue;
      centros[2 * n] = u.x;
      centros[2 * n + 1] = u.y;
      n++;
    }
    if (n === 0) return;
    r.estilo({ trazo: info.colores.simbolo, relleno: info.colores.simbolo, grosor: g });
    r.puntos(centros, n, DIAMETRO_UNION);
  }

  /** Las uniones cuya caja toca `caja` (para los tests y el humo). */
  en(caja: Caja): UnionEscena[] {
    return this.indice.enCaja(caja).map((n) => this.lugares[n]!);
  }
}

export class EscenaEditable implements Contenido {
  /** Componente en cada lugar del índice; null si el lugar está libre. */
  private readonly lugares: (ComponenteEscena | null)[] = [];
  /** Caja de dibujo de cada lugar. */
  private readonly cajas: (Caja | null)[] = [];
  /** Forma para elegir de cada lugar. */
  private readonly formas: (FormaEleccion | null)[] = [];
  private readonly ids: (string | null)[] = [];
  private readonly lugarDe = new Map<string, number>();
  private readonly libres: number[] = [];
  private readonly indice = new IndiceEspacial();
  /** Lugares visibles del último recorte (se reusa para no pedir memoria en cada cuadro). */
  private readonly visibles: number[] = [];
  private readonly marcarBornes: boolean;
  /** Caja total; undefined si hay que recalcularla (algo se quitó o se achicó). */
  private cajaTotal: Caja | null | undefined = null;
  /** Lugares que la capa estática no dibuja (se están arrastrando). */
  private readonly ocultos = new Set<number>();
  /** Lugares de lo que se dibuja desplazado (se reusa, como `visibles`). */
  private readonly desplazados: number[] = [];
  private readonly cables = new Cables();
  private readonly uniones = new PuntosUnion();
  /** Los dibujos de la hoja (T62); null sin ninguno. */
  private dibujos: DibujosEscena | null = null;
  /** El marco de la hoja (T68), el mismo objeto del documento; null sin marco. */
  private _plano: Plano | null = null;
  private datosPlano: () => string[] = () => [];
  /** El marco y el rótulo, con los datos con que se armaron. */
  private rotulo: { datos: string[]; dibujos: DibujosEscena } | null = null;
  /**
   * Dibujar los puntos de unión. Solo para comparar en el humo (T14b):
   * apagado, la escena sale como sin uniones. Quien lo cambia rehace la capa
   * estática.
   */
  mostrarUniones = true;
  /**
   * Se dibuja el estado de una simulación (T33): lo prende y lo apaga el
   * editor al entrar y salir de Simular (`Contenido.simulando`).
   */
  simulando = false;
  /** Lugares de los componentes con estado de simulación (accionado, encendido o marcado). */
  private readonly conEstado = new Set<number>();
  /** Lugares con la marca de la detención (M-A) o esperando el Paso (I1b): sin ninguno, esos contornos no se buscan. */
  private readonly conMarca = new Set<number>();

  constructor(componentes: Iterable<[string, ComponenteEscena]> = [], opciones: OpcionesEscena = {}) {
    this.marcarBornes = opciones.marcarBornes ?? true;
    for (const [id, c] of componentes) this.agregar(id, c);
  }

  get cantidad(): number {
    return this.lugarDe.size;
  }

  get caja(): Caja | null {
    if (this.cajaTotal === undefined) {
      let total: Caja | null = null;
      for (const k of this.cajas) if (k) total = total ? unirCajas(total, k) : k;
      for (const lista of this.cables.cajas) if (lista) for (const k of lista) total = total ? unirCajas(total, k) : k;
      const d = this.dibujos?.caja;
      if (d) total = total ? unirCajas(total, d) : d;
      const m = this._plano && cajaMarco(this._plano);
      if (m) total = total ? unirCajas(total, m) : m;
      this.cajaTotal = total;
    }
    return this.cajaTotal;
  }

  /** El componente con ese id, o undefined. */
  obtener(id: string): ComponenteEscena | undefined {
    const n = this.lugarDe.get(id);
    return n === undefined ? undefined : this.lugares[n]!;
  }

  /** Cantidad de cables. */
  get cantidadCables(): number {
    return this.cables.cantidad;
  }

  /** El cable con ese id, o undefined. */
  obtenerCable(id: string): CableEscena | undefined {
    const n = this.cables.lugarDe.get(id);
    return n === undefined ? undefined : this.cables.lugares[n]!;
  }

  /** True si hay un componente, un cable o un dibujo con ese id. */
  existe(id: string): boolean {
    return this.lugarDe.has(id) || this.cables.lugarDe.has(id) || this.esDibujo(id);
  }

  /** True si el id es de un dibujo de la escena (T64). */
  esDibujo(id: string): boolean {
    return this.dibujos?.tiene(id) ?? false;
  }

  /** El dibujo con ese id, como está en la escena (no se cambia); undefined si no es de uno (T65b). */
  obtenerDibujo(id: string): Dibujo | undefined {
    return this.dibujos?.obtener(id);
  }

  /** True si el id es de un cable de la escena. */
  esCable(id: string): boolean {
    return this.cables.lugarDe.has(id);
  }

  /**
   * Agrega o cambia un cable. Devuelve las cajas a rehacer: las de cada tramo
   * viejo y nuevo, por separado.
   */
  ponerCable(id: string, c: CableEscena): readonly Caja[] {
    const cajas = this.cables.poner(id, c);
    this.cajaTotal = undefined;
    return cajas;
  }

  /**
   * Saca el cable de la capa estática (sigue en el índice: se elige y se
   * consulta). Devuelve las cajas a rehacer; vacío si no está o ya estaba oculto.
   */
  ocultarCable(id: string): readonly Caja[] {
    const n = this.cables.lugarDe.get(id);
    if (n === undefined || this.cables.ocultos.has(n)) return [];
    this.cables.ocultos.add(n);
    return this.cables.cajas[n]!;
  }

  /** Lo vuelve a la capa estática, como esté ahora. Devuelve las cajas a rehacer; vacío si no estaba oculto. */
  mostrarCable(id: string): readonly Caja[] {
    const n = this.cables.lugarDe.get(id);
    if (n === undefined || !this.cables.ocultos.delete(n)) return [];
    return this.cables.cajas[n]!;
  }

  /** True si la capa estática no dibuja ese cable. */
  cableOculto(id: string): boolean {
    const n = this.cables.lugarDe.get(id);
    return n !== undefined && this.cables.ocultos.has(n);
  }

  /** Quita un cable. Devuelve las cajas de los tramos que ocupaba (vacío si no estaba). */
  quitarCable(id: string): readonly Caja[] {
    const cajas = this.cables.quitar(id);
    if (cajas.length > 0) this.cajaTotal = undefined;
    return cajas;
  }

  /**
   * Los dibujos de la hoja (T62), en orden; reemplazan a los que hubiera.
   * Quien los cambia rehace la capa estática.
   */
  ponerDibujos(lista: readonly Dibujo[]): void {
    const antes = this.dibujos;
    this.dibujos = lista.length > 0 ? new DibujosEscena(lista) : null;
    if (antes || this.dibujos) this.cajaTotal = undefined;
  }

  get plano(): Plano | null {
    return this._plano;
  }

  /**
   * Pone, cambia o saca el marco (T68). `datos` da los del rótulo: se piden en
   * cada mosaico, así nunca quedan viejos (también en una hoja que no se veía).
   * Devuelve las cajas a rehacer: los lados y el rótulo, los de antes y los de
   * ahora.
   */
  ponerPlano(plano: Plano | null, datos: () => string[]): Caja[] {
    const cajas = [this._plano, plano].flatMap((p) => (p ? [cajaRotulo(p), ...new DibujosEscena([{ id: "", tipo: "rectangulo", trazo: "continuo", ...cajaMarco(p) }]).cajasRehacer("")] : []));
    this._plano = plano;
    this.datosPlano = datos;
    this.rotulo = null;
    this.cajaTotal = undefined;
    return cajas;
  }

  /** El marco y el rótulo con los datos de ahora; se arman de nuevo solo si cambiaron. */
  private rotuloAlDia(): DibujosEscena | null {
    if (!this._plano) return null;
    const datos = this.datosPlano();
    if (!this.rotulo || datos.some((d, i) => d !== this.rotulo!.datos[i])) this.rotulo = { datos, dibujos: new DibujosEscena(dibujosRotulo(this._plano, datos)) };
    return this.rotulo.dibujos;
  }

  /**
   * Recorre lo que ocupa de verdad cada cosa de la hoja, sin los márgenes de
   * las cajas de dibujo: cajas (símbolos, etiquetas, textos) y tramos (cables,
   * líneas y lados de rectángulos), de (x0, y0) a (x1, y1).
   */
  private recorrerOcupado(f: (x0: number, y0: number, x1: number, y1: number, tramo: boolean) => void): void {
    const caja = (k: Caja | null) => k && f(k.x, k.y, k.x + k.ancho, k.y + k.alto, false);
    const tramos = (p: readonly number[]) => {
      for (let i = 0; i + 3 < p.length; i += 2) f(p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!, true);
    };
    for (const c of this.lugares) {
      if (!c) continue;
      caja(cajaSimbolo(c.def, c));
      caja(cajaEtiqueta(c.def, c, c.etiqueta));
      caja(cajaReferencias(c.def, c, c.referencias));
    }
    for (const w of this.cables.lugares) if (w) tramos(w.puntos);
    for (const d of this.dibujos?.todos ?? []) {
      if (d.tipo !== "texto") {
        tramos(recorrido(d)!);
        continue;
      }
      const alto = ALTO_TEXTO[d.tamano];
      const lineas = d.texto.split("\n");
      f(d.x, d.y - alto / 2, d.x + alto * Math.max(...lineas.map(medirTexto)), d.y + alto / 2 + (lineas.length - 1) * alto * INTERLINEADO, false);
    }
  }

  /** La caja de lo dibujado, sin el marco ni márgenes (para centrarlo, T68); null si no hay nada. */
  cajaOcupada(): Caja | null {
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    this.recorrerOcupado((ax, ay, bx, by) => {
      x0 = Math.min(x0, ax, bx);
      y0 = Math.min(y0, ay, by);
      x1 = Math.max(x1, ax, bx);
      y1 = Math.max(y1, ay, by);
    });
    return x1 < x0 ? null : { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 };
  }

  /** Con marco: algo queda afuera, o pisa la caja del rótulo (T68, D2 A). Tocar el borde no cuenta. */
  noEntraEnMarco(): boolean {
    if (!this._plano) return false;
    const e = 1e-6;
    const m = ampliarCaja(cajaMarco(this._plano), e);
    const r = ampliarCaja(cajaRotulo(this._plano), -e);
    let mal = false;
    this.recorrerOcupado((ax, ay, bx, by, tramo) => {
      const k = { x: Math.min(ax, bx), y: Math.min(ay, by), ancho: Math.abs(bx - ax), alto: Math.abs(by - ay) };
      mal ||= !contieneCaja(m, k) || (tramo ? segmentoToca(ax, ay, bx, by, r) : seTocan(k, r));
    });
    return mal;
  }

  /**
   * Cambiaron los dibujos `ids` (T64; `lista`, los de la hoja ahora). Devuelve
   * las cajas a rehacer: las de antes y las de ahora, sin las de los ocultos.
   */
  cambiarDibujos(lista: readonly Dibujo[], ids: Iterable<string>): readonly Caja[] {
    const antes = this.dibujos;
    const ocultos = antes?.ocultos ?? new Set<string>();
    const ahora = (this.dibujos = lista.length > 0 ? new DibujosEscena(lista, ocultos) : null);
    this.cajaTotal = undefined;
    const cajas: Caja[] = [];
    for (const id of ids) {
      if (!ocultos.has(id)) cajas.push(...(antes?.cajasRehacer(id) ?? []), ...(ahora?.cajasRehacer(id) ?? []));
      if (!ahora?.tiene(id)) ocultos.delete(id);
    }
    return cajas;
  }

  /** Saca el dibujo de la capa estática (se arrastra). Devuelve las cajas a rehacer; vacío si no está o ya estaba oculto. */
  ocultarDibujo(id: string): readonly Caja[] {
    const d = this.dibujos;
    if (!d?.tiene(id) || d.ocultos.has(id)) return [];
    d.ocultos.add(id);
    return d.cajasRehacer(id);
  }

  /** Lo vuelve a la capa estática, como esté ahora. Devuelve las cajas a rehacer; vacío si no estaba oculto. */
  mostrarDibujo(id: string): readonly Caja[] {
    const d = this.dibujos;
    return d?.ocultos.delete(id) ? d.cajasRehacer(id) : [];
  }

  /** Cómo se resalta un dibujo elegido (T64); null si el id no es de uno. */
  resalteDibujo(id: string): ReturnType<DibujosEscena["resalte"]> {
    return this.dibujos?.resalte(id) ?? null;
  }

  /** Los dibujos `ids` corridos (dx, dy): la capa dinámica de un arrastre. Con más de `limite` textos, sus cajas. */
  dibujarDibujosDesplazados(r: Renderer, info: InfoDibujo, ids: ReadonlySet<string>, dx: number, dy: number, limite: number): void {
    if (!this.dibujos) return;
    const v = info.visible;
    r.guardar();
    r.trasladar(dx, dy);
    this.dibujos.dibujar(r, { ...info, visible: { x: v.x - dx, y: v.y - dy, ancho: v.ancho, alto: v.alto } }, { ids, limite });
    r.restaurar();
  }

  get cantidadDibujos(): number {
    return this.dibujos?.cantidad ?? 0;
  }

  /** Cuántos dibujos tocan `vista` (para el banco y el humo). */
  contarDibujos(vista: Caja): number {
    return this.dibujos?.contar(vista) ?? 0;
  }

  /** Cantidad de uniones. */
  get cantidadUniones(): number {
    return this.uniones.cantidad;
  }

  /**
   * Agrega o cambia la unión de su punto (T14b). Devuelve las cajas a rehacer.
   * Las uniones no cuentan para la caja total: caen sobre los cables.
   */
  ponerUnion(u: UnionEscena): readonly Caja[] {
    return this.uniones.poner(u);
  }

  /** Quita la unión de (x, y). Devuelve su caja (vacío si no estaba). */
  quitarUnion(x: number, y: number): readonly Caja[] {
    return this.uniones.quitar(x, y);
  }

  /**
   * La hoja entera se transformó con `t` (`Cambio.hojaEntera`): todas las
   * uniones van a t(p) en bloque. Devuelve las cajas a rehacer, viejas y nuevas.
   */
  transformarUniones(t: (x: number, y: number) => { x: number; y: number }): readonly Caja[] {
    return this.uniones.transformar(t);
  }

  /** Uniones cuya caja toca `caja`. */
  unionesEn(caja: Caja): UnionEscena[] {
    return this.uniones.en(caja);
  }

  /**
   * Cajas de las uniones donde está alguno de `ids` (cables o componentes):
   * al ocultarlos para un arrastre o volverlos, sus uniones también cambian
   * (se ocultan las que tocan algo oculto, D6-A).
   */
  cajasUnionesDe(ids: Iterable<string>): readonly Caja[] {
    return this.uniones.cajasDe(ids);
  }

  // ── Estado de la simulación (T33, D8-A y D9-B) ────────────────────────────
  // Lo resuelve el editor desde la simulación; la escena solo lo guarda y lo
  // dibuja. Cada cambio devuelve las cajas a rehacer: solo la región que
  // cambió (D8-A). La caja de dibujo no cambia con el estado (el dibujo
  // accionado queda dentro de la caja del símbolo).

  /**
   * Cambia la clase del cable (color por potencial). Devuelve las cajas a
   * rehacer: sus tramos y las uniones donde está; ninguna si no cambió.
   */
  claseCable(id: string, clase: ClaseCable): readonly Caja[] {
    const cajas = this.cables.ponerClase(id, clase);
    if (cajas.length === 0) return cajas;
    return [...cajas, ...this.uniones.cajasDe([id])];
  }

  /** La clase de un cable (`CLASE_EDITAR` si no está). */
  claseDeCable(id: string): ClaseCable {
    const n = this.cables.lugarDe.get(id);
    return n === undefined ? CLASE_EDITAR : this.cables.clase(n);
  }

  /**
   * Cambia el estado de un componente. Devuelve su caja de dibujo si cambió;
   * ninguna si no está, es el mismo o está oculto.
   */
  estadoComponente(id: string, e: { accionado: boolean; encendido: boolean; marcado: boolean; espera?: true; giro?: 1 | -1; cuenta?: true }): readonly Caja[] {
    const n = this.lugarDe.get(id);
    if (n === undefined) return [];
    const c = this.lugares[n]!;
    if ((c.accionado === true) === e.accionado && (c.encendido === true) === e.encendido && (c.marcado === true) === e.marcado && c.espera === e.espera && c.giro === e.giro && c.cuenta === e.cuenta)
      return [];
    const { accionado: _a, encendido: _e, marcado: _m, espera: _p, giro: _g, cuenta: _c, ...resto } = c;
    const nuevo: ComponenteEscena = resto;
    if (e.accionado) nuevo.accionado = true;
    if (e.encendido) nuevo.encendido = true;
    if (e.marcado) nuevo.marcado = true;
    if (e.espera) nuevo.espera = true;
    if (e.giro !== undefined) nuevo.giro = e.giro;
    if (e.cuenta) nuevo.cuenta = true;
    this.lugares[n] = nuevo;
    this.anotarEstado(n, nuevo);
    if (e.cuenta) this.conEstado.add(n);
    // «Espera el Paso» solo entra por acá (en Simular): `anotarEstado` corre también al editar, y ahí no cuesta nada.
    if (e.espera) {
      this.conEstado.add(n);
      this.conMarca.add(n);
    }
    return this.ocultos.has(n) ? [] : [this.cajas[n]!];
  }

  /** Vuelve todo al dibujo de Editar (al salir de Simular). Quien llama rehace la capa estática. */
  limpiarEstado(): void {
    this.cables.limpiarClases();
    for (const n of this.conEstado) {
      const { accionado: _a, encendido: _e, marcado: _m, espera: _p, giro: _g, cuenta: _c, ...resto } = this.lugares[n]!;
      this.lugares[n] = resto;
    }
    this.conEstado.clear();
    this.conMarca.clear();
  }

  /** True si algún cable o componente tiene estado de simulación. */
  get conEstadoSimulacion(): boolean {
    return this.conEstado.size > 0 || this.cables.conClase.size > 0;
  }

  /** Anota si el lugar `n` tiene estado (y marca) según su componente. */
  private anotarEstado(n: number, c: ComponenteEscena | null): void {
    if (c && (c.accionado === true || c.encendido === true || c.marcado === true || c.giro !== undefined)) this.conEstado.add(n);
    else this.conEstado.delete(n);
    if (c?.marcado === true) this.conMarca.add(n);
    else this.conMarca.delete(n);
  }

  /** La clase de una unión: la de su primer cable (todos los de una unión están en la misma red). */
  private claseUnion = (u: UnionEscena): number => {
    const id = u.cables[0];
    if (id === undefined) return CLASE_EDITAR;
    const n = this.cables.lugarDe.get(id);
    return n === undefined ? CLASE_EDITAR : this.cables.clase(n);
  };

  /** True si la unión toca un cable o un componente que la capa estática no dibuja. */
  private unionOculta = (u: UnionEscena): boolean => {
    for (const id of u.cables) if (this.cableOculto(id)) return true;
    for (const id of u.componentes) if (this.oculto(id)) return true;
    return false;
  };

  /**
   * Agrega un componente. Devuelve su caja de dibujo. Si el id ya estaba, lo
   * cambia (como `actualizar`) y devuelve la caja nueva.
   */
  agregar(id: string, c: ComponenteEscena): Caja {
    if (this.lugarDe.has(id)) {
      this.actualizar(id, c);
      return this.cajas[this.lugarDe.get(id)!]!;
    }
    const n = this.libres.pop() ?? this.lugares.length;
    const k = cajaDibujo(c.def, c, c.etiqueta, c.referencias, c.tiempo);
    this.lugares[n] = c;
    this.cajas[n] = k;
    this.formas[n] = formaComponente(c);
    this.ids[n] = id;
    this.lugarDe.set(id, n);
    this.indice.insertar(n, k);
    this.anotarEstado(n, c);
    if (this.cajaTotal !== undefined) this.cajaTotal = this.cajaTotal ? unirCajas(this.cajaTotal, k) : k;
    return k;
  }

  /**
   * Quita un componente. Devuelve la caja que ocupaba, o null si no estaba o
   * estaba oculto (la capa estática no lo mostraba).
   */
  quitar(id: string): Caja | null {
    const n = this.lugarDe.get(id);
    if (n === undefined) return null;
    const k = this.ocultos.delete(n) ? null : this.cajas[n]!;
    this.indice.quitar(n);
    this.lugares[n] = null;
    this.cajas[n] = null;
    this.formas[n] = null;
    this.ids[n] = null;
    this.lugarDe.delete(id);
    this.libres.push(n);
    this.anotarEstado(n, null);
    this.cajaTotal = undefined;
    return k;
  }

  /**
   * Cambia un componente (posición, rotación, etiqueta…). Si no estaba, lo
   * agrega. Devuelve las cajas a rehacer por separado: la vieja y la nueva, o
   * una sola si contiene a la otra. Si está oculto, ninguna.
   */
  actualizar(id: string, c: ComponenteEscena): readonly Caja[] {
    const n = this.lugarDe.get(id);
    if (n === undefined) return [this.agregar(id, c)];
    const vieja = this.cajas[n]!;
    const nueva = cajaDibujo(c.def, c, c.etiqueta, c.referencias, c.tiempo);
    this.lugares[n] = c;
    this.cajas[n] = nueva;
    this.formas[n] = formaComponente(c);
    this.indice.mover(n, nueva);
    this.anotarEstado(n, c);
    this.cajaTotal = undefined;
    if (this.ocultos.has(n)) return [];
    if (cubreCasi(vieja, nueva)) return [vieja];
    if (cubreCasi(nueva, vieja)) return [nueva];
    return [vieja, nueva];
  }

  /**
   * Saca el componente de la capa estática; sigue en el índice. Devuelve la
   * caja a rehacer, o null si no está o ya estaba oculto.
   */
  ocultar(id: string): Caja | null {
    const n = this.lugarDe.get(id);
    if (n === undefined || this.ocultos.has(n)) return null;
    this.ocultos.add(n);
    return this.cajas[n]!;
  }

  /** Lo vuelve a la capa estática. Devuelve la caja a rehacer, o null si no estaba oculto. */
  mostrar(id: string): Caja | null {
    const n = this.lugarDe.get(id);
    if (n === undefined || !this.ocultos.delete(n)) return null;
    return this.cajas[n]!;
  }

  /** True si la capa estática no lo dibuja. */
  oculto(id: string): boolean {
    const n = this.lugarDe.get(id);
    return n !== undefined && this.ocultos.has(n);
  }

  /** Forma para elegir del elemento con ese id, o undefined. */
  forma(id: string): FormaEleccion | undefined {
    const n = this.lugarDe.get(id);
    if (n !== undefined) return this.formas[n]!;
    const w = this.cables.lugarDe.get(id);
    return w === undefined ? undefined : this.cables.formas[w]!;
  }

  /**
   * Componentes cuya caja de dibujo toca `caja` (candidatos: la caja de
   * dibujo contiene el cuerpo y los bornes), en orden de dibujo.
   */
  componentesEn(caja: Caja): [string, ComponenteEscena][] {
    return this.indice.enCaja(caja).map((n) => [this.ids[n]!, this.lugares[n]!]);
  }

  /** Cables cuya caja toca `caja` (candidatos, sin mirar cada tramo), en orden de dibujo. */
  cablesEn(caja: Caja): [string, CableEscena][] {
    const c = this.cables;
    return c.indice.enCaja(caja).map((n) => [c.ids[n]!, c.lugares[n]!]);
  }

  /**
   * El extremo libre de cable más cercano a (x, y), a distancia de Chebyshev
   * ≤ `radio` (T14c: reconectar); con empate, el del cable de arriba. Los
   * cables ocultos no cuentan. Usa el índice de los cables: una consulta.
   */
  extremoLibreEn(x: number, y: number, radio: number): { id: string; x: number; y: number; distancia: number } | null {
    return this.cables.extremoLibreEn(x, y, radio);
  }

  /** Ids de los elementos cuya caja de dibujo toca `caja` (candidatos, sin el filtro fino). */
  idsCandidatos(caja: Caja): string[] {
    return this.indice.enCaja(caja).map((n) => this.ids[n]!);
  }

  /**
   * El elemento que se elige con un clic en (x, y): el que tiene una zona a
   * menos de `tolerancia` del punto. Si hay varios encimados, el de arriba
   * (el que se dibuja último). Un cable gana a un símbolo y un símbolo, a un
   * dibujo (T64). Null si no hay ninguno.
   */
  idEnPunto(x: number, y: number, tolerancia = 0): string | null {
    // Primero los cables, con la tolerancia acotada (TOPE_TOLERANCIA_CABLE).
    const cable = this.cables.enPunto(x, y, tolerancia);
    if (cable !== null) return cable;
    return this.componenteEnPunto(x, y, tolerancia) ?? this.dibujos?.enPunto(x, y, tolerancia) ?? null;
  }

  /**
   * El componente que elige un clic en (x, y), sin mirar los cables: el que
   * tiene una zona a menos de `tolerancia` del punto, el de arriba si hay
   * varios. Es la parte de componentes de `idEnPunto`; en Simular (T32, P-A)
   * pulsa el pulsador aunque un cable llegue a su borne.
   */
  componenteEnPunto(x: number, y: number, tolerancia = 0): string | null {
    // La caja de dibujo contiene a las zonas: con la tolerancia, no se pierde ninguno.
    const candidatos = this.indice.enCaja({ x: x - tolerancia, y: y - tolerancia, ancho: 2 * tolerancia, alto: 2 * tolerancia });
    // Vienen de menor a mayor lugar, que es el orden de dibujo: se recorre al revés.
    for (let i = candidatos.length - 1; i >= 0; i--) {
      const n = candidatos[i]!;
      for (const z of this.formas[n]!.zonas) if (puntoEn(z, x, y, tolerancia)) return this.ids[n]!;
    }
    return null;
  }

  /**
   * Ids de los elementos que elige un rectángulo de selección, en orden de
   * dibujo: con "contiene", los que tienen el cuerpo entero adentro; con
   * "toca", los que tienen alguna zona que lo toca. Los dibujos (T64), al
   * final: un rectángulo lo toca solo si lo toca uno de sus lados.
   */
  idsEnCaja(caja: Caja, modo: ModoRectangulo): string[] {
    const salida: string[] = [];
    const cables = this.cables;
    for (const n of cables.indice.enCaja(caja)) {
      const f = cables.formas[n]!;
      const elegido = modo === "contiene" ? contieneCaja(caja, f.cuerpo) : f.zonas.some((z) => seTocan(z, caja));
      if (elegido) salida.push(cables.ids[n]!);
    }
    for (const n of this.indice.enCaja(caja)) {
      const f = this.formas[n]!;
      const elegido = modo === "contiene" ? contieneCaja(caja, f.cuerpo) : f.zonas.some((z) => seTocan(z, caja));
      if (elegido) salida.push(this.ids[n]!);
    }
    if (this.dibujos) salida.push(...this.dibujos.enCaja(caja, modo === "toca"));
    return salida;
  }

  /** Caja que rodea todas las zonas del elemento (para resaltarlo), o null si no está. */
  contorno(id: string, margen = 0): Caja | null {
    const f = this.forma(id);
    if (!f) return null;
    return margen ? ampliarCaja(f.contorno, margen) : f.contorno;
  }

  contar(vista: Caja): number {
    // Se llama en cada cuadro, para el contador: sin armar ni ordenar la lista.
    return this.indice.contar(vista);
  }

  dibujar(r: Renderer, info: InfoDibujo): number {
    this.rotuloAlDia()?.dibujar(r, info);
    this.dibujos?.dibujar(r, info);
    this.cables.dibujar(r, info);
    const visibles = this.indice.enCaja(info.visible, this.visibles);
    if (this.ocultos.size > 0) {
      // Sin los ocultos, compactando la misma lista (sin pedir memoria).
      let j = 0;
      for (const n of visibles) if (!this.ocultos.has(n)) visibles[j++] = n;
      visibles.length = j;
    }
    dibujarComponentes(r, info, this.lugares, visibles, visibles.length, this.marcarBornes, this.conMarca.size > 0);
    // Después de los componentes (D5-B): en un borne, el punto tapa la marca.
    if (this.mostrarUniones) {
      const hayOcultos = this.ocultos.size > 0 || this.cables.ocultos.size > 0;
      this.uniones.dibujar(r, info, hayOcultos ? this.unionOculta : null, this.cables.conClase.size > 0 ? this.claseUnion : null);
    }
    return visibles.length;
  }

  /**
   * Dibuja los componentes `ids` corridos (dx, dy), solo los que quedan en
   * `info.visible` después de correrse: es la capa dinámica de un arrastre.
   * Si son más de `limite`, dibuja solo el contorno del cuerpo de cada uno,
   * todos en un solo relleno: cientos de símbolos en cada cuadro darían
   * tirones. Devuelve cuántos dibujó.
   */
  dibujarDesplazados(
    r: Renderer,
    info: InfoDibujo,
    ids: ReadonlySet<string>,
    dx: number,
    dy: number,
    limite: number,
  ): number {
    const v = info.visible;
    const lista = this.indice.enCaja({ x: v.x - dx, y: v.y - dy, ancho: v.ancho, alto: v.alto }, this.desplazados);
    let n = 0;
    for (const lugar of lista) if (ids.has(this.ids[lugar]!)) lista[n++] = lugar;
    lista.length = n;
    if (n === 0) return 0;
    r.guardar();
    r.trasladar(dx, dy);
    if (n <= limite) {
      dibujarComponentes(r, info, this.lugares, lista, n, this.marcarBornes);
    } else {
      for (let i = 0; i < n; i++) {
        const k = this.formas[lista[i]!]!.cuerpo;
        cuerpos[i * 4] = k.x;
        cuerpos[i * 4 + 1] = k.y;
        cuerpos[i * 4 + 2] = k.ancho;
        cuerpos[i * 4 + 3] = k.alto;
      }
      const color = info.colores.simbolo;
      r.estilo({ trazo: color, relleno: color, grosor: grosorLinea(info.escala) });
      r.rectangulos(cuerpos, n);
    }
    r.restaurar();
    return n;
  }
}
