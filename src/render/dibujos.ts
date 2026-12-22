// Los dibujos de una hoja en la capa estática (T62, docs/plan-T62.md): líneas,
// rectángulos y textos, debajo de los cables (D-DD-5 A).
//
// El recorte y la elección (T64) son lineales, comparando la caja de cada uno:
// en el índice espacial un rectángulo enorme ocuparía millones de celdas. Con
// 500 dibujos son 500 comparaciones por mosaico o por clic.
//
// Elegir (T64): una línea, por su trazo; un rectángulo, por sus cuatro lados
// (adentro no hay nada que tocar); un texto, por su caja. Lo que se rehace al
// cambiar uno son cajas a lo largo de su trazo (`cajasRehacer`), no la caja
// entera: un marco grande marcaría toda la hoja.

import type { Dibujo, DibujoLinea, DibujoRectangulo, DibujoTexto, TamanoTexto } from "../core/model/dibujos";
import { seTocan, unirCajas, type Caja } from "./camara";
import { grosorLinea, type InfoDibujo } from "./escena";
import type { Renderer } from "./renderer";
import { ANCHO_LETRA_MAXIMO, anchoTexto } from "./simbolo";

/** Alto de la letra de cada tamaño, en unidades (D-DD-6 A). */
export const ALTO_TEXTO: Readonly<Record<TamanoTexto, number>> = { chico: 1, medio: 1.4, grande: 2 };
/** De un renglón al siguiente, en altos de letra. */
export const INTERLINEADO = 1.25;
/** Largo de cada raya y de cada hueco del trazo a rayas, en unidades. */
export const RAYA_DIBUJO = 1;
/**
 * Lo que puede sobresalir un trazo de su línea, en unidades: medio grosor más
 * lo que se corre al alinearlo al píxel (1,5 px; con el zoom mínimo, 2 px por
 * unidad, 0,75).
 */
export const MARGEN_DIBUJO = 1;
/** Largo de cada pedazo en que se parte una línea inclinada para rehacerla, en unidades. */
const PEDAZO = 32;
/** Un dibujo con trazo: lo que no es un texto. */
export type DibujoTrazado = DibujoLinea | DibujoRectangulo;
/** En cuántos pedazos, como mucho. */
const PEDAZOS_MAXIMOS = 64;

/**
 * Caja de un texto. (x, y) es la izquierda y el centro vertical de la primera
 * línea (D-T62-1 A), como las etiquetas. `porExceso`, con la letra más ancha
 * y margen: la del recorte, que no se puede quedar corta; si no, con el ancho
 * promedio, para encuadrar.
 */
function cajaTexto(d: DibujoTexto, lineas: readonly string[], porExceso: boolean): Caja {
  const alto = ALTO_TEXTO[d.tamano];
  let largo = 0;
  for (const l of lineas) largo = Math.max(largo, porExceso ? l.length * alto * ANCHO_LETRA_MAXIMO : anchoTexto(l, alto));
  // Medio alto de letra alrededor (acentos, suavizado), como en `cajaDibujo`.
  const m = porExceso ? alto / 2 : 0;
  return { x: d.x - m, y: d.y - alto / 2 - m, ancho: largo + 2 * m, alto: (lineas.length - 1) * alto * INTERLINEADO + alto + 2 * m };
}

/** Caja de una línea o un rectángulo, agrandada `m` hacia cada lado. */
function cajaTrazo(d: DibujoTrazado, m: number): Caja {
  if (d.tipo === "rectangulo") return { x: d.x - m, y: d.y - m, ancho: d.ancho + 2 * m, alto: d.alto + 2 * m };
  return { x: Math.min(d.x1, d.x2) - m, y: Math.min(d.y1, d.y2) - m, ancho: Math.abs(d.x2 - d.x1) + 2 * m, alto: Math.abs(d.y2 - d.y1) + 2 * m };
}

/**
 * El recorrido de una línea o un rectángulo (x, y de cada punto seguidos), como
 * el de un cable; null en un texto.
 */
export function recorrido(d: Dibujo): number[] | null {
  if (d.tipo === "linea") return [d.x1, d.y1, d.x2, d.y2];
  if (d.tipo === "texto") return null;
  const bx = d.x + d.ancho;
  const by = d.y + d.alto;
  return [d.x, d.y, bx, d.y, bx, by, d.x, by, d.x, d.y];
}

/**
 * Cajas que cubren todo lo que pinta un trazo: una por tramo derecho; un tramo
 * inclinado, en pedazos (su caja entera puede ser media hoja).
 */
function cajasTrazo(puntos: readonly number[]): Caja[] {
  const cajas: Caja[] = [];
  const m = MARGEN_DIBUJO;
  for (let i = 0; i + 3 < puntos.length; i += 2) {
    const [ax, ay, bx, by] = [puntos[i]!, puntos[i + 1]!, puntos[i + 2]!, puntos[i + 3]!];
    const n = ax === bx || ay === by ? 1 : Math.min(PEDAZOS_MAXIMOS, Math.ceil(Math.hypot(bx - ax, by - ay) / PEDAZO));
    for (let k = 0; k < n; k++) {
      const x0 = ax + ((bx - ax) * k) / n;
      const y0 = ay + ((by - ay) * k) / n;
      const x1 = ax + ((bx - ax) * (k + 1)) / n;
      const y1 = ay + ((by - ay) * (k + 1)) / n;
      cajas.push({ x: Math.min(x0, x1) - m, y: Math.min(y0, y1) - m, ancho: Math.abs(x1 - x0) + 2 * m, alto: Math.abs(y1 - y0) + 2 * m });
    }
  }
  return cajas;
}

/** True si el segmento de (ax, ay) a (bx, by) toca la caja (bordes incluidos). */
export function segmentoToca(ax: number, ay: number, bx: number, by: number, k: Caja): boolean {
  let t0 = 0;
  let t1 = 1;
  for (let eje = 0; eje < 2; eje++) {
    const p = eje === 0 ? ax : ay;
    const d = (eje === 0 ? bx : by) - p;
    const desde = (eje === 0 ? k.x : k.y) - p;
    const hasta = desde + (eje === 0 ? k.ancho : k.alto);
    if (d === 0) {
      if (desde > 0 || hasta < 0) return false;
      continue;
    }
    t0 = Math.max(t0, Math.min(desde / d, hasta / d));
    t1 = Math.min(t1, Math.max(desde / d, hasta / d));
  }
  return t0 <= t1;
}

/** Distancia de (x, y) al segmento de (ax, ay) a (bx, by). */
function distanciaSegmento(x: number, y: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(x - ax - t * dx, y - ay - t * dy);
}

/** Tramos a trazar en el mosaico en curso (x0, y0, x1, y1 seguidos): se reusa para no pedir memoria. */
const tramos: number[] = [];
/** Cajas de los textos que se arrastran, si son muchos (x, y, ancho, alto seguidos). */
const cajasTextos: number[] = [];

/**
 * Anota el lado de (ax, ay) a (bx, by) si toca `v` (con el margen del trazo).
 * Continuo va entero. A rayas, solo las que tocan `v`, contadas desde (ax, ay):
 * caen en el mismo lugar en todos los mosaicos. `corte` acorta cada raya en
 * las dos puntas (el resaltado). Devuelve la cuenta nueva.
 */
function anotarLado(ax: number, ay: number, bx: number, by: number, rayas: boolean, v: Caja, n: number, salida: number[], corte: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  // Parte del lado dentro de la caja, de 0 a 1 (Liang–Barsky).
  let t0 = 0;
  let t1 = 1;
  for (let eje = 0; eje < 2; eje++) {
    const d = eje === 0 ? dx : dy;
    const desde = (eje === 0 ? v.x - ax : v.y - ay) - MARGEN_DIBUJO;
    const hasta = desde + (eje === 0 ? v.ancho : v.alto) + 2 * MARGEN_DIBUJO;
    if (d === 0) {
      if (desde > 0 || hasta < 0) return n;
      continue;
    }
    const a = desde / d;
    const b = hasta / d;
    t0 = Math.max(t0, Math.min(a, b));
    t1 = Math.min(t1, Math.max(a, b));
  }
  if (t0 > t1) return n;
  if (!rayas) {
    const j = n * 4;
    salida[j] = ax;
    salida[j + 1] = ay;
    salida[j + 2] = bx;
    salida[j + 3] = by;
    return n + 1;
  }
  const largo = Math.hypot(dx, dy);
  const ux = dx / largo;
  const uy = dy / largo;
  const paso = 2 * RAYA_DIBUJO;
  for (let s = Math.floor((t0 * largo) / paso) * paso; s < largo && s <= t1 * largo; s += paso) {
    const e = Math.min(s + RAYA_DIBUJO, largo);
    // Siempre queda al menos `corte` de raya (1 px o más): una sin largo no se pinta.
    const c = Math.max(0, Math.min(corte, (e - s - corte) / 2));
    const j = n * 4;
    salida[j] = ax + ux * (s + c);
    salida[j + 1] = ay + uy * (s + c);
    salida[j + 2] = ax + ux * (e - c);
    salida[j + 3] = ay + uy * (e - c);
    n++;
  }
  return n;
}

/**
 * Anota en `salida`, desde el tramo `n`, lo que se ve en `v` de una línea o un
 * rectángulo, con su trazo. Con `corte`, las rayas del resaltado (T68), más
 * gruesas: cada una en el lugar de la suya, acortada para que el tope cuadrado
 * no se coma el hueco. Devuelve la cuenta nueva.
 */
export function anotarTrazo(d: DibujoTrazado, v: Caja, n: number, salida: number[], corte = 0): number {
  const rayas = d.trazo === "rayas";
  if (d.tipo === "linea") return anotarLado(d.x1, d.y1, d.x2, d.y2, rayas, v, n, salida, corte);
  const { x, y } = d;
  const bx = x + d.ancho;
  const by = y + d.alto;
  n = anotarLado(x, y, bx, y, rayas, v, n, salida, corte);
  n = anotarLado(bx, y, bx, by, rayas, v, n, salida, corte);
  n = anotarLado(x, by, bx, by, rayas, v, n, salida, corte);
  return anotarLado(x, y, x, by, rayas, v, n, salida, corte);
}

export class DibujosEscena {
  /** Caja para encuadrar; null sin dibujos. */
  readonly caja: Caja | null;
  /** Caja de recorte de cada dibujo: x0, y0, x1, y1 seguidos. */
  private readonly cajas: Float64Array;
  /** Las líneas de cada texto; null en los demás. */
  private readonly lineas: (string[] | null)[];
  /** Copias: los comandos cambian los del documento en su lugar, y acá hace falta cómo estaban. */
  private readonly lista: readonly Dibujo[];
  /** Lugar de cada id; se arma la primera vez que hace falta. */
  private lugares: Map<string, number> | null = null;

  /** `ocultos`: los que la capa estática no pinta (se están arrastrando). */
  constructor(
    dibujos: readonly Dibujo[],
    readonly ocultos: Set<string> = new Set(),
  ) {
    const lista = dibujos.map((d) => ({ ...d }));
    this.lista = lista;
    this.cajas = new Float64Array(lista.length * 4);
    this.lineas = lista.map((d) => (d.tipo === "texto" ? d.texto.split("\n") : null));
    let total: Caja | null = null;
    lista.forEach((d, i) => {
      const k = d.tipo === "texto" ? cajaTexto(d, this.lineas[i]!, true) : cajaTrazo(d, MARGEN_DIBUJO);
      this.cajas.set([k.x, k.y, k.x + k.ancho, k.y + k.alto], i * 4);
      const e = d.tipo === "texto" ? cajaTexto(d, this.lineas[i]!, false) : cajaTrazo(d, 0);
      total = total ? unirCajas(total, e) : e;
    });
    this.caja = total;
  }

  get cantidad(): number {
    return this.lista.length;
  }

  private lugar(id: string): number | undefined {
    this.lugares ??= new Map(this.lista.map((d, i) => [d.id, i]));
    return this.lugares.get(id);
  }

  tiene(id: string): boolean {
    return this.lugar(id) !== undefined;
  }

  /** El dibujo con ese id, como está en la escena (no se cambia); undefined si no está. */
  obtener(id: string): Dibujo | undefined {
    const i = this.lugar(id);
    return i === undefined ? undefined : this.lista[i];
  }

  /** Las cajas a rehacer si cambia lo que pinta ese dibujo; vacío si no está. */
  cajasRehacer(id: string): Caja[] {
    const i = this.lugar(id);
    if (i === undefined) return [];
    const puntos = recorrido(this.lista[i]!);
    if (puntos) return cajasTrazo(puntos);
    const c = this.cajas;
    const j = i * 4;
    return [{ x: c[j]!, y: c[j + 1]!, ancho: c[j + 2]! - c[j]!, alto: c[j + 3]! - c[j + 1]! }];
  }

  /** Cómo se resalta: la línea o el rectángulo, con su trazo (T68), o la caja de un texto; null si no está. */
  resalte(id: string): { trazado: DibujoTrazado } | { caja: Caja } | null {
    const i = this.lugar(id);
    if (i === undefined) return null;
    const d = this.lista[i]!;
    return d.tipo === "texto" ? { caja: this.cajaElegir(i) } : { trazado: d };
  }

  /** Los dibujos, en orden (no se cambian). */
  get todos(): readonly Dibujo[] {
    return this.lista;
  }

  /** La caja de un texto con el ancho promedio: la que se toca y se resalta. */
  private cajaElegir(i: number): Caja {
    return cajaTexto(this.lista[i] as DibujoTexto, this.lineas[i]!, false);
  }

  /** El de arriba (el último que se pinta) a `t` o menos de (x, y), o null. */
  enPunto(x: number, y: number, t: number): string | null {
    const c = this.cajas;
    for (let i = this.lista.length - 1; i >= 0; i--) {
      const j = i * 4;
      if (x < c[j]! - t || x > c[j + 2]! + t || y < c[j + 1]! - t || y > c[j + 3]! + t) continue;
      const d = this.lista[i]!;
      const p = recorrido(d);
      if (!p) {
        if (seTocan(this.cajaElegir(i), { x: x - t, y: y - t, ancho: 2 * t, alto: 2 * t })) return d.id;
        continue;
      }
      for (let k = 0; k + 3 < p.length; k += 2) if (distanciaSegmento(x, y, p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!) <= t) return d.id;
    }
    return null;
  }

  /** Los que quedan enteros adentro de `k` o, con `toca`, los que tienen el trazo o la caja del texto tocándola. */
  enCaja(k: Caja, toca: boolean): string[] {
    const ids: string[] = [];
    for (let i = 0; i < this.lista.length; i++) {
      if (!this.toca(i, k)) continue;
      const d = this.lista[i]!;
      const p = recorrido(d);
      let elegido = false;
      if (!toca) {
        const e = d.tipo === "texto" ? this.cajaElegir(i) : cajaTrazo(d, 0);
        elegido = e.x >= k.x && e.y >= k.y && e.x + e.ancho <= k.x + k.ancho && e.y + e.alto <= k.y + k.alto;
      } else if (!p) elegido = seTocan(this.cajaElegir(i), k);
      else for (let n = 0; n + 3 < p.length && !elegido; n += 2) elegido = segmentoToca(p[n]!, p[n + 1]!, p[n + 2]!, p[n + 3]!, k);
      if (elegido) ids.push(d.id);
    }
    return ids;
  }

  /** Cuántos tocan `v`. */
  contar(v: Caja): number {
    let n = 0;
    for (let i = 0; i < this.lista.length; i++) if (this.toca(i, v)) n++;
    return n;
  }

  private toca(i: number, v: Caja): boolean {
    const c = this.cajas;
    const j = i * 4;
    return c[j]! <= v.x + v.ancho && c[j + 2]! >= v.x && c[j + 1]! <= v.y + v.alto && c[j + 3]! >= v.y;
  }

  /**
   * Dibuja los que tocan `info.visible`: las líneas y los rectángulos en un
   * solo trazo, y después los textos. Los del caché se copian acá y no al
   * terminar el mosaico: si no, quedarían encima de los cables y los símbolos.
   * Devuelve cuántos tocan.
   *
   * Sin `otros`, la capa estática: todos menos los ocultos. Con `otros`, la
   * dinámica (arrastrar, pegar): solo los de `ids` (sin `ids`, todos), con su
   * color, y con más de `limite` textos a la vista, sus cajas en vez de letras.
   */
  dibujar(r: Renderer, { escala, colores, visible: v, detalle }: InfoDibujo, otros?: { ids?: ReadonlySet<string>; color?: string; limite: number }): number {
    const { lista, ocultos } = this;
    const ids = otros?.ids;
    const salteado = (i: number) => (otros ? ids !== undefined && !ids.has(lista[i]!.id) : ocultos.size > 0 && ocultos.has(lista[i]!.id));
    let tocan = 0;
    let textos = 0;
    let n = 0;
    for (let i = 0; i < lista.length; i++) {
      if (!this.toca(i, v) || salteado(i)) continue;
      tocan++;
      const d = lista[i]!;
      if (d.tipo === "texto") textos++;
      else n = anotarTrazo(d, v, n, tramos);
    }
    const conTextos = textos > 0 && detalle.textos;
    if (n === 0 && !conTextos) return tocan;
    const color = otros?.color ?? colores.dibujo ?? colores.simbolo;
    r.estilo({ trazo: color, relleno: color, grosor: grosorLinea(escala) });
    if (n > 0) r.lineas(tramos, n);
    if (!conTextos) return tocan;
    if (otros && textos > otros.limite) {
      cajasTextos.length = 0;
      for (let i = 0; i < lista.length; i++) {
        if (!this.lineas[i] || !this.toca(i, v) || salteado(i)) continue;
        const k = this.cajaElegir(i);
        cajasTextos.push(k.x, k.y, k.ancho, k.alto);
      }
      r.rectangulos(cajasTextos, textos);
      return tocan;
    }
    for (let i = 0; i < lista.length; i++) {
      const lineas = this.lineas[i];
      if (!lineas || !this.toca(i, v) || salteado(i)) continue;
      const d = lista[i] as DibujoTexto;
      const alto = ALTO_TEXTO[d.tamano];
      lineas.forEach((l, renglon) => {
        const y = d.y + renglon * alto * INTERLINEADO;
        // El renglón, con medio alto de margen, como su caja.
        if (l.trim() !== "" && y + alto >= v.y && y - alto <= v.y + v.alto) r.texto(d.x, y, l, alto);
      });
    }
    r.volcarTextos?.();
    return tocan;
  }
}
