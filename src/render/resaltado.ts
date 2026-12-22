// Resaltado de la selección en la capa dinámica: un rectángulo de acento
// alrededor de cada componente seleccionado que está en pantalla, sus tramos
// trazados de nuevo, más gruesos, en cada cable seleccionado (y en cada línea y
// rectángulo dibujado, T64, con sus rayas si las tiene, T68; un texto, su caja), y el
// rectángulo de selección mientras se arrastra.
//
// La capa dinámica se dibuja en cada cuadro (también al desplazar la vista):
// por eso no se vuelven a dibujar los símbolos, solo rectángulos, y solo los
// que tocan la pantalla. Con 2000 seleccionados son 2000 comparaciones de
// cajas y unos pocos trazos.

import type { Caja } from "./camara";
import type { InfoDinamico } from "./capas";
import { anotarTrazo, type DibujoTrazado } from "./dibujos";
import { grosorLinea, MARGEN_CONTORNO } from "./escena";
import { anotarTramos, type CableEscena, type EscenaEditable, type ModoRectangulo } from "./escenaEditable";
import type { Renderer } from "./renderer";

/** Separación entre el elemento y su recuadro de selección, en unidades. */
export const MARGEN_RESALTADO = 0.3;
/** Grosor del resaltado de un cable, en veces el grosor de línea. */
export const GROSOR_RESALTADO_CABLE = 3;
/** Largo de cada raya del rectángulo "toca", en px de pantalla. */
const RAYA_PX = 5;

/** Un rectángulo de selección en curso, de la esquina donde se apretó a la del mouse. */
export interface RectanguloSeleccion {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  modo: ModoRectangulo;
}

/** La caja del rectángulo, con ancho y alto positivos. */
export function cajaRectangulo(r: RectanguloSeleccion): Caja {
  return {
    x: Math.min(r.x0, r.x1),
    y: Math.min(r.y0, r.y1),
    ancho: Math.abs(r.x1 - r.x0),
    alto: Math.abs(r.y1 - r.y0),
  };
}

/** Recuadros del cuadro en curso (x, y, ancho, alto seguidos): se reusa para no pedir memoria. */
const recuadros: number[] = [];
/** Tramos de los cables seleccionados del cuadro en curso (x0, y0, x1, y1 seguidos). */
const tramosSeleccion: number[] = [];

/**
 * Cómo se resalta un cable mientras se arrastra (T14a): su recorrido de la
 * vista previa y su corrimiento. Null si no es un cable.
 */
export type CableResaltado = (id: string) => { cable: CableEscena; dx: number; dy: number } | null;

/** Los `t` tramos anotados en `tramosSeleccion`, en un trazo de acento. */
function pintarTramos(r: Renderer, info: InfoDinamico, t: number): void {
  const color = info.colores.acento;
  r.estilo({ trazo: color, relleno: color, grosor: GROSOR_RESALTADO_CABLE * grosorLinea(info.escala) });
  r.lineas(tramosSeleccion, t);
}

/** Lo que se acorta cada raya: lo que el resaltado sobresale de más que el trazo, sin dejarla en nada. */
const corteRaya = (escala: number) => ((GROSOR_RESALTADO_CABLE - 1) / 2) * grosorLinea(escala);

/** El resaltado de una sola línea o rectángulo (el que se estira, T65b). */
export function dibujarResalte(r: Renderer, info: InfoDinamico, d: DibujoTrazado): void {
  const t = anotarTrazo(d, info.visible, 0, tramosSeleccion, corteRaya(info.escala));
  if (t > 0) pintarTramos(r, info, t);
}

/**
 * Dibuja el recuadro de cada componente seleccionado visible, todos en un
 * solo trazo, y los tramos visibles de cada cable seleccionado, en otro.
 * Mientras se arrastra, corridos (dx, dy); los cables, como diga `cableDe`
 * (un cable que se acomoda no se corre: cambia). Devuelve cuántos recuadros
 * y tramos dibujó.
 */
export function dibujarSeleccion(
  r: Renderer,
  info: InfoDinamico,
  escena: EscenaEditable,
  ids: Iterable<string>,
  dx = 0,
  dy = 0,
  cableDe?: CableResaltado,
): number {
  const v = info.visible;
  const m = MARGEN_RESALTADO;
  let n = 0;
  let t = 0;
  for (const id of ids) {
    if (cableDe) {
      const c = cableDe(id);
      if (c) {
        t = anotarTramos(c.cable, v, tramosSeleccion, t, c.dx, c.dy);
        continue;
      }
    } else {
      const cable = escena.obtenerCable(id);
      if (cable) {
        t = anotarTramos(cable, v, tramosSeleccion, t, dx, dy);
        continue;
      }
    }
    let k = escena.contorno(id);
    if (!k) {
      // Un dibujo (T64): su trazo más grueso, como un cable, o la caja de un texto.
      const d = escena.resalteDibujo(id);
      if (!d) continue;
      if ("trazado" in d) {
        // La vista, corrida al revés; los tramos, al derecho.
        const desde = 4 * t;
        t = anotarTrazo(d.trazado, dx === 0 && dy === 0 ? v : { ...v, x: v.x - dx, y: v.y - dy }, t, tramosSeleccion, corteRaya(info.escala));
        for (let j = desde; j < 4 * t; j += 2) {
          tramosSeleccion[j]! += dx;
          tramosSeleccion[j + 1]! += dy;
        }
        continue;
      }
      k = d.caja;
    }
    const x = k.x + dx;
    const y = k.y + dy;
    // Visible, contando el margen (como seTocan, pero sin armar otra caja).
    if (x - m > v.x + v.ancho || x + k.ancho + m < v.x || y - m > v.y + v.alto || y + k.alto + m < v.y) continue;
    const j = n * 4;
    recuadros[j] = x - m;
    recuadros[j + 1] = y - m;
    recuadros[j + 2] = k.ancho + 2 * m;
    recuadros[j + 3] = k.alto + 2 * m;
    n++;
  }
  if (n === 0 && t === 0) return 0;
  const color = info.colores.acento;
  const g = grosorLinea(info.escala);
  if (t > 0) pintarTramos(r, info, t);
  if (n > 0) {
    r.estilo({ trazo: color, relleno: color, grosor: 1.5 * g });
    r.rectangulos(recuadros, n);
  }
  return n + t;
}

/** Lado de un tirador en la pantalla, en px (T65b). */
export const LADO_TIRADOR_PX = 8;

/**
 * Los tiradores del dibujo elegido (T65b), en `puntos`: cuadraditos del color
 * del lienzo con borde de acento. Miden lo mismo con cualquier zoom, pero nunca
 * más que la zona donde se agarran (`radio`, en unidades).
 */
export function dibujarTiradores(r: Renderer, info: InfoDinamico, puntos: readonly (readonly [number, number])[], radio: number): void {
  const lado = Math.min(LADO_TIRADOR_PX / info.escala, 2 * radio);
  r.estilo({ trazo: info.colores.acento, relleno: info.colores.fondo, grosor: 1.5 * grosorLinea(info.escala) });
  puntos.forEach(([x, y], i) => {
    recuadros.splice(4 * i, 4, x - lado / 2, y - lado / 2, lado, lado);
    r.rectangulo(x - lado / 2, y - lado / 2, lado, lado, true);
  });
  r.rectangulos(recuadros, puntos.length);
}

/** Grosor del contorno de lo disparado, en veces el grosor de línea. */
export const GROSOR_DISPARO = 2;

/**
 * Contorno de trazo lleno, en `--sim-disparo`, sobre el cuerpo de cada
 * protección disparada o fundida visible (I2, D12 A). Va en la capa dinámica
 * (D-I2-2 A): apagarlo o prenderlo es un cuadro, sin rehacer mosaicos.
 * `oculta` dice los que el parpadeo tiene apagados. Devuelve cuántos dibujó.
 */
export function dibujarDisparos(r: Renderer, info: InfoDinamico, escena: EscenaEditable, ids: readonly string[], oculta: (id: string) => boolean): number {
  const v = info.visible;
  let n = 0;
  for (const id of ids) {
    const c = escena.obtener(id);
    if (!c || oculta(id)) continue;
    // El mismo rectángulo que los contornos a rayas (`dibujarContornos`).
    const girado = c.rotacion === 90 || c.rotacion === 270;
    const mx = (girado ? c.def.tamano.alto : c.def.tamano.ancho) / 2 + MARGEN_CONTORNO;
    const my = (girado ? c.def.tamano.ancho : c.def.tamano.alto) / 2 + MARGEN_CONTORNO;
    if (c.x - mx > v.x + v.ancho || c.x + mx < v.x || c.y - my > v.y + v.alto || c.y + my < v.y) continue;
    const j = n * 4;
    recuadros[j] = c.x - mx;
    recuadros[j + 1] = c.y - my;
    recuadros[j + 2] = 2 * mx;
    recuadros[j + 3] = 2 * my;
    n++;
  }
  if (n === 0) return 0;
  const color = info.colores.disparo ?? info.colores.borne;
  r.estilo({ trazo: color, relleno: color, grosor: GROSOR_DISPARO * grosorLinea(info.escala) });
  r.rectangulos(recuadros, n);
  return n;
}

/** Radio del anillo de un borne sin conectar o de un extremo suelto (T19), en unidades. */
export const RADIO_ANILLO = 0.5;

/**
 * Anillos huecos de las validaciones R7 y R8 (T19, opción C): solo en la capa
 * dinámica y solo para el único componente o cable seleccionado. `puntos`
 * tiene x, y seguidos, ya resueltos por el editor. Devuelve cuántos dibujó.
 */
export function dibujarAnillos(r: Renderer, info: InfoDinamico, puntos: readonly number[]): number {
  const v = info.visible;
  const m = RADIO_ANILLO + 0.5;
  let n = 0;
  for (let i = 0; i + 1 < puntos.length; i += 2) {
    const x = puntos[i]!;
    const y = puntos[i + 1]!;
    // Solo los que tocan la pantalla.
    if (x + m < v.x || x - m > v.x + v.ancho || y + m < v.y || y - m > v.y + v.alto) continue;
    if (n++ === 0) {
      const color = info.colores.aviso ?? info.colores.borne;
      r.estilo({ trazo: color, relleno: color, grosor: 1.5 * grosorLinea(info.escala) });
    }
    r.circulo(x, y, RADIO_ANILLO);
  }
  return n;
}

/**
 * Dibuja el rectángulo de selección: continuo si es "contiene", a rayas si es
 * "toca" (como en los programas de CAD). Las rayas se hacen con líneas, porque
 * el Renderer no tiene trazos punteados.
 */
export function dibujarRectangulo(r: Renderer, info: InfoDinamico, rect: RectanguloSeleccion): void {
  const k = cajaRectangulo(rect);
  const color = info.colores.acento;
  r.estilo({ trazo: color, relleno: color, grosor: grosorLinea(info.escala) });
  if (rect.modo === "contiene") {
    r.rectangulo(k.x, k.y, k.ancho, k.alto);
    return;
  }
  // Solo la parte visible: un rectángulo enorme no tiene que dar miles de rayas.
  const v = info.visible;
  const raya = RAYA_PX / info.escala;
  const x1 = k.x + k.ancho;
  const y1 = k.y + k.alto;
  rayasHorizontales(r, k.y, Math.max(k.x, v.x), Math.min(x1, v.x + v.ancho), raya, v);
  rayasHorizontales(r, y1, Math.max(k.x, v.x), Math.min(x1, v.x + v.ancho), raya, v);
  rayasVerticales(r, k.x, Math.max(k.y, v.y), Math.min(y1, v.y + v.alto), raya, v);
  rayasVerticales(r, x1, Math.max(k.y, v.y), Math.min(y1, v.y + v.alto), raya, v);
}

/** Rayas sobre la recta y = `y`, de `desde` a `hasta`. Raya y hueco miden `raya`. */
function rayasHorizontales(r: Renderer, y: number, desde: number, hasta: number, raya: number, v: Caja): void {
  if (y < v.y || y > v.y + v.alto) return;
  // Alineadas a múltiplos de 2·raya: al desplazar la vista, las rayas no "caminan".
  for (let x = Math.floor(desde / (2 * raya)) * 2 * raya; x < hasta; x += 2 * raya) {
    const a = Math.max(x, desde);
    const b = Math.min(x + raya, hasta);
    if (b > a) r.linea(a, y, b, y);
  }
}

function rayasVerticales(r: Renderer, x: number, desde: number, hasta: number, raya: number, v: Caja): void {
  if (x < v.x || x > v.x + v.ancho) return;
  for (let y = Math.floor(desde / (2 * raya)) * 2 * raya; y < hasta; y += 2 * raya) {
    const a = Math.max(y, desde);
    const b = Math.min(y + raya, hasta);
    if (b > a) r.linea(x, a, x, b);
  }
}
