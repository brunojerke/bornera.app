// Estirar un dibujo (T65b, docs/plan-T65b.md): una línea por sus puntas y un
// rectángulo por sus esquinas (D1 B: nada en el medio de los lados). Un texto
// no se estira.
//
// Acá van los tiradores: dónde están, cuál se agarra, cómo queda el dibujo y
// con qué cursor. El gesto está en Seleccionar; la previa, en el editor.

import type { Dibujo } from "../../core/model/dibujos";

/**
 * Distancia (de Chebyshev) a la que se agarra un tirador, en unidades: 15 px al
 * 100 % y 4,7 al 31 %. En un dibujo chico, menos (`radioTirador`).
 */
export const RADIO_TIRADOR = 0.75;

type Punto = readonly [x: number, y: number];

/** Los puntos de donde se estira, en orden: cada uno y el de enfrente están a media vuelta. Vacío en un texto. */
export function tiradores(d: Dibujo): readonly Punto[] {
  if (d.tipo === "linea") return [[d.x1, d.y1], [d.x2, d.y2]];
  if (d.tipo === "texto") return [];
  const bx = d.x + d.ancho;
  const by = d.y + d.alto;
  return [[d.x, d.y], [bx, d.y], [bx, by], [d.x, by]];
}

/** El punto que queda quieto al estirar del tirador `n`: la otra punta o la esquina opuesta. */
export function puntoQuieto(d: Dibujo, n: number): Punto {
  const t = tiradores(d);
  return t[(n + t.length / 2) % t.length]!;
}

/** El radio de los tiradores de `d`: hasta un cuarto del largo o del lado menor, así queda trazo de donde moverlo. */
export function radioTirador(d: Dibujo): number {
  const lado = d.tipo === "linea" ? Math.hypot(d.x2 - d.x1, d.y2 - d.y1) : d.tipo === "rectangulo" ? Math.min(d.ancho, d.alto) : 0;
  return Math.min(RADIO_TIRADOR, lado / 4);
}

/** El tirador que se agarra en (x, y): el más cercano; -1 si no hay. */
export function tiradorEn(d: Dibujo, x: number, y: number): number {
  let cual = -1;
  let menor = radioTirador(d);
  tiradores(d).forEach(([tx, ty], n) => {
    const distancia = Math.max(Math.abs(tx - x), Math.abs(ty - y));
    if (distancia > menor || (distancia === menor && cual >= 0)) return;
    cual = n;
    menor = distancia;
  });
  return cual;
}

/** `d` con el tirador `n` llevado a (x, y), normalizado; null si queda sin largo, ancho o alto. Conserva el id y el trazo. */
export function estirar(d: Dibujo, n: number, x: number, y: number): Dibujo | null {
  const [qx, qy] = puntoQuieto(d, n);
  if (d.tipo === "linea") {
    if (x === qx && y === qy) return null;
    return n === 0 ? { ...d, x1: x, y1: y } : { ...d, x2: x, y2: y };
  }
  if (d.tipo === "texto" || x === qx || y === qy) return null;
  return { ...d, x: Math.min(x, qx), y: Math.min(y, qy), ancho: Math.abs(x - qx), alto: Math.abs(y - qy) };
}

/** Cursor sobre un tirador que está en (x, y): cruz en una punta; en una esquina, la flecha de su diagonal. */
export function cursorTirador(d: Dibujo, n: number, [x, y]: Punto = tiradores(d)[n]!): string {
  if (d.tipo === "linea") return "crosshair";
  const [qx, qy] = puntoQuieto(d, n);
  return (x - qx) * (y - qy) >= 0 ? "nwse-resize" : "nesw-resize";
}
