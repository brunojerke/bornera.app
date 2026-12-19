// Las órdenes de dibujo de una escena en los contextos falsos, para comparar
// el dibujo entre versiones (T62, ajuste 1). Solo lo importan los tests.

import type { Documento } from "../core/model/documento";
import { Camara } from "../render/camara";
import { Capas } from "../render/capas";
import { contextoFalso, Path2DFalso } from "../render/falsos";
import { Editor } from "./editor";

/**
 * Dibuja `doc` hasta nítido al `zoom` y devuelve, por contexto en el orden en
 * que se crearon (mosaicos, páginas del caché de textos, grilla, pantalla),
 * cada orden con sus argumentos. Los canvas van por su número. Hace falta
 * `Path2D` falso (`vi.stubGlobal`). Al `simular`, entra a Simular antes.
 */
export function ordenesDibujo(doc: Documento, zoom: number, simular = false): string[][] {
  const numeros = new Map<unknown, number>();
  const creados: unknown[][][] = [];
  const nuevo = (ancho = 0, alto = 0) => {
    const c = contextoFalso(ancho, alto);
    numeros.set(c.canvas, creados.length);
    creados.push(c.llamadas);
    return c.ctx;
  };
  const ed = new Editor(doc);
  if (simular && ed.entrarSimulacion()) throw new Error("No entra a Simular.");
  const capas = new Capas(nuevo(1024, 600), () => nuevo(), () => 0);
  capas.contenido = ed.escena;
  const camara = new Camara();
  const caja = ed.escena.caja!;
  camara.zoom = zoom;
  camara.centrar(caja.x + caja.ancho / 2, caja.y + caja.alto / 2, 1024, 600);
  for (let i = 0; capas.dibujar(camara, 1024, 600, 1, i * 1000).pendiente; i++) if (i > 100) throw new Error("No quedó nítido.");
  const texto = (v: unknown): unknown => (numeros.has(v) ? `canvas ${numeros.get(v)}` : v instanceof Path2DFalso ? v.llamadas : v);
  return creados.map((ll) => ll.map((l) => JSON.stringify(l.map(texto))));
}
