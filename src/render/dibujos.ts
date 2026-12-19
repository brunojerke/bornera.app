// Los dibujos de una hoja en la capa estática (T62, docs/plan-T62.md): líneas,
// rectángulos y textos, debajo de los cables (D-DD-5 A). Solo se muestran: no
// se eligen ni se cambian todavía (T63 a T66).
//
// El recorte es lineal, comparando la caja de cada uno: en el índice espacial
// un rectángulo enorme ocuparía millones de celdas. Con 500 dibujos son 500
// comparaciones por mosaico.

import type { Dibujo, DibujoTexto, TamanoTexto } from "../core/model/dibujos";
import { unirCajas, type Caja } from "./camara";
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
function cajaTrazo(d: Exclude<Dibujo, DibujoTexto>, m: number): Caja {
  if (d.tipo === "rectangulo") return { x: d.x - m, y: d.y - m, ancho: d.ancho + 2 * m, alto: d.alto + 2 * m };
  return { x: Math.min(d.x1, d.x2) - m, y: Math.min(d.y1, d.y2) - m, ancho: Math.abs(d.x2 - d.x1) + 2 * m, alto: Math.abs(d.y2 - d.y1) + 2 * m };
}

/** Tramos a trazar en el mosaico en curso (x0, y0, x1, y1 seguidos): se reusa para no pedir memoria. */
const tramos: number[] = [];

/**
 * Anota el lado de (ax, ay) a (bx, by) si toca `v` (con el margen del trazo).
 * Continuo va entero. A rayas, solo las que tocan `v`, contadas desde (ax, ay):
 * caen en el mismo lugar en todos los mosaicos. Devuelve la cuenta nueva.
 */
function anotarLado(ax: number, ay: number, bx: number, by: number, rayas: boolean, v: Caja, n: number): number {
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
    tramos[j] = ax;
    tramos[j + 1] = ay;
    tramos[j + 2] = bx;
    tramos[j + 3] = by;
    return n + 1;
  }
  const largo = Math.hypot(dx, dy);
  const ux = dx / largo;
  const uy = dy / largo;
  const paso = 2 * RAYA_DIBUJO;
  for (let s = Math.floor((t0 * largo) / paso) * paso; s < largo && s <= t1 * largo; s += paso) {
    const e = Math.min(s + RAYA_DIBUJO, largo);
    const j = n * 4;
    tramos[j] = ax + ux * s;
    tramos[j + 1] = ay + uy * s;
    tramos[j + 2] = ax + ux * e;
    tramos[j + 3] = ay + uy * e;
    n++;
  }
  return n;
}

export class DibujosEscena {
  /** Caja para encuadrar; null sin dibujos. */
  readonly caja: Caja | null;
  /** Caja de recorte de cada dibujo: x0, y0, x1, y1 seguidos. */
  private readonly cajas: Float64Array;
  /** Las líneas de cada texto; null en los demás. */
  private readonly lineas: (string[] | null)[];

  constructor(private readonly lista: readonly Dibujo[]) {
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
   */
  dibujar(r: Renderer, { escala, colores, visible: v, detalle }: InfoDibujo): number {
    const { lista } = this;
    let tocan = 0;
    let textos = 0;
    let n = 0;
    for (let i = 0; i < lista.length; i++) {
      if (!this.toca(i, v)) continue;
      tocan++;
      const d = lista[i]!;
      if (d.tipo === "texto") textos++;
      else if (d.tipo === "linea") n = anotarLado(d.x1, d.y1, d.x2, d.y2, d.trazo === "rayas", v, n);
      else {
        const rayas = d.trazo === "rayas";
        const bx = d.x + d.ancho;
        const by = d.y + d.alto;
        n = anotarLado(d.x, d.y, bx, d.y, rayas, v, n);
        n = anotarLado(bx, d.y, bx, by, rayas, v, n);
        n = anotarLado(d.x, by, bx, by, rayas, v, n);
        n = anotarLado(d.x, d.y, d.x, by, rayas, v, n);
      }
    }
    const conTextos = textos > 0 && detalle.textos;
    if (n === 0 && !conTextos) return tocan;
    const color = colores.dibujo ?? colores.simbolo;
    r.estilo({ trazo: color, relleno: color, grosor: grosorLinea(escala) });
    if (n > 0) r.lineas(tramos, n);
    if (!conTextos) return tocan;
    for (let i = 0; i < lista.length; i++) {
      const lineas = this.lineas[i];
      if (!lineas || !this.toca(i, v)) continue;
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
