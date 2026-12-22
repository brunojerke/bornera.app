// El marco y el rótulo de una hoja (T68, docs/plan-T68.md). Se arman como
// dibujos (`DibujosEscena`): mismo color, recorte por mosaico, textos ocultos
// con zoom muy alejado y debajo de los cables. No están en la lista de la
// hoja: no se eligen ni se mueven, y nada los toma por obstáculo ni aviso.

import type { Dibujo, Plano } from "../core/model/dibujos";
import type { Documento, Hoja } from "../core/model/documento";
import { esFechaIso, unaLinea } from "../core/model/meta";
import { ALTO_ROTULO, ANCHO_ROTULO, cajaMarco, cajaRotulo } from "../core/model/plano";
import { ALTO_TEXTO } from "./dibujos";
import { medirTexto } from "./textos";

/** Alto de cada fila. */
const FILA = ALTO_ROTULO / 4;
/** Entre la raya de una celda y su texto. */
const AIRE = 0.5;
/** Más letras que las que entran en la celda más ancha, por angostas que sean: el resto no se mide. */
const LETRAS_MAXIMAS = 300;

/** Las celdas: su nombre, dónde empieza, su ancho y su fila. */
const CELDAS: readonly (readonly [nombre: string, x: number, ancho: number, fila: number])[] = [
  ["Título", 0, ANCHO_ROTULO, 0],
  ["Cliente", 0, 42, 1],
  ["Fecha", 42, 14, 1],
  ["", 56, 16, 1],
  ["Autor", 0, 42, 2],
  ["Plano n.º", 42, 30, 2],
  ["Nombre de la hoja", 0, 60, 3],
  ["Revisión", 60, 12, 3],
];

/** Los datos de las celdas de `hoja`, en su orden. «Hoja N de M» sale de acá: no se guarda. */
export function datosRotulo({ meta, hojas }: Documento, hoja: Hoja): string[] {
  const { titulo, cliente = "", fecha, autor, numero = "", revision = "" } = meta;
  const dia = esFechaIso(fecha) ? fecha.split("-").reverse().join("/") : fecha;
  return [titulo, cliente, dia, `Hoja ${hojas.indexOf(hoja) + 1} de ${hojas.length}`, autor, numero, hoja.nombre, revision];
}

/**
 * `texto` en una línea y, si con letra de `alto` no entra en `ancho`, cortado
 * con «…», sin partir una letra. Se mide siempre con la misma fuente
 * (`medirTexto`), no con la del zoom: el corte es igual a cualquier escala.
 */
export function recortarTexto(texto: string, alto: number, ancho: number): string {
  const t = unaLinea(texto).trim();
  const cabe = (s: string) => medirTexto(s) * alto <= ancho;
  if (t.length <= LETRAS_MAXIMAS && cabe(t)) return t;
  const letras = Array.from(new Intl.Segmenter("es").segment(t.slice(0, LETRAS_MAXIMAS)), (s) => s.segment);
  const cortado = (n: number) => letras.slice(0, n).join("").trimEnd() + "…";
  let [entran, no] = [0, letras.length + 1];
  while (no - entran > 1) {
    const n = (entran + no) >> 1;
    if (cabe(cortado(n))) entran = n;
    else no = n;
  }
  return cortado(entran);
}

/** El marco y el rótulo como dibujos: el recuadro, las rayas y los textos. */
export function dibujosRotulo(plano: Plano, datos: readonly string[]): Dibujo[] {
  const m = cajaMarco(plano);
  const { x, y } = cajaRotulo(plano);
  const raya = (x1: number, y1: number, x2: number, y2: number): Dibujo => ({ id: "", tipo: "linea", x1, y1, x2, y2, trazo: "continuo" });
  const salida: Dibujo[] = [{ id: "", tipo: "rectangulo", ...m, trazo: "continuo" }, raya(x, y, x, y + ALTO_ROTULO)];
  for (let i = 0; i < 4; i++) salida.push(raya(x, y + i * FILA, x + ANCHO_ROTULO, y + i * FILA));
  const alto = ALTO_TEXTO.medio;
  CELDAS.forEach(([nombre, dx, ancho, fila], i) => {
    const cx = x + dx;
    const cy = y + fila * FILA;
    if (dx > 0) salida.push(raya(cx, cy, cx, cy + FILA));
    const valor = recortarTexto(datos[i]!, alto, ancho - 2 * AIRE);
    if (nombre) salida.push({ id: "", tipo: "texto", x: cx + AIRE, y: cy + 1, texto: nombre, tamano: "chico" });
    if (valor) salida.push({ id: "", tipo: "texto", x: cx + AIRE, y: cy + (nombre ? 2.75 : FILA / 2), texto: valor, tamano: "medio" });
  });
  return salida;
}
