// Dibujos, planos y datos del rótulo para los tests (T61): a mano y al azar
// con semilla. Solo lo importan los tests: el código de la app no lo usa.
import {
  LARGO_MAXIMO_DIBUJO_TEXTO,
  LINEAS_MAXIMAS_TEXTO,
  ORIENTACIONES,
  PREFIJO_DIBUJO,
  TAMANOS_PLANO,
  TAMANOS_TEXTO,
  TRAZOS,
  type Dibujo,
  type Plano,
} from "../model/dibujos";
import { generarId, RANGO_GRILLA, type Documento, type Hoja } from "../model/documento";

const elegir = <T>(r: () => number, xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
/** Un entero entre `a` y `b`, los dos incluidos. */
const entre = (r: () => number, a: number, b: number): number => a + Math.floor(r() * (b - a + 1));

/** Una coordenada: casi siempre cerca del origen; a veces, en el borde de la grilla. */
function coordenada(r: () => number): number {
  return r() < 0.1 ? elegir(r, [-RANGO_GRILLA, RANGO_GRILLA - 1, RANGO_GRILLA]) : entre(r, -60, 60);
}

/** Pedazos con lo que hay que escapar o puede romperse: comillas, \, control, tildes, emoji, medio emoji, separadores de línea de Unicode. */
const PEDAZOS = ["Tablero", " ", '"a"', "\\", "\t", "\u0001", "ñandú", "e\u0301", "🔌", "\ud83d", "\u2028", "\u0085", "</script>", "0"] as const;

/** Un texto válido: de 1 a 200 caracteres con los saltos, hasta 10 líneas, no en blanco y sin \r. A veces, justo en los topes. */
export function textoAlAzar(r: () => number): string {
  const lineas = r() < 0.2 ? LINEAS_MAXIMAS_TEXTO : entre(r, 1, LINEAS_MAXIMAS_TEXTO);
  let s = "X";
  const pedazos = entre(r, 0, 12);
  for (let i = 0; i < pedazos; i++) s += elegir(r, PEDAZOS);
  for (let i = 1; i < lineas; i++) s += `\n${r() < 0.3 ? "" : elegir(r, PEDAZOS)}`;
  if (r() < 0.2) s = s.slice(0, LARGO_MAXIMO_DIBUJO_TEXTO).padEnd(LARGO_MAXIMO_DIBUJO_TEXTO, "z");
  return s.slice(0, LARGO_MAXIMO_DIBUJO_TEXTO);
}

/** Un dibujo válido con ese id. */
export function dibujoAlAzar(r: () => number, id: string): Dibujo {
  const tipo = elegir(r, ["linea", "rectangulo", "texto"] as const);
  if (tipo === "linea") {
    const [x1, y1, x2] = [coordenada(r), coordenada(r), coordenada(r)];
    let y2 = coordenada(r);
    if (x1 === x2 && y1 === y2) y2 = y1 === 0 ? 1 : 0;
    return { id, tipo, x1, y1, x2, y2, trazo: elegir(r, TRAZOS) };
  }
  if (tipo === "rectangulo") {
    const x = Math.min(coordenada(r), RANGO_GRILLA - 1);
    const y = Math.min(coordenada(r), RANGO_GRILLA - 1);
    // A veces llega justo al borde de la grilla.
    const ancho = r() < 0.1 ? RANGO_GRILLA - x : Math.min(entre(r, 1, 80), RANGO_GRILLA - x);
    const alto = r() < 0.1 ? RANGO_GRILLA - y : Math.min(entre(r, 1, 80), RANGO_GRILLA - y);
    return { id, tipo, x, y, ancho, alto, trazo: elegir(r, TRAZOS) };
  }
  return { id, tipo, x: coordenada(r), y: coordenada(r), texto: textoAlAzar(r), tamano: elegir(r, TAMANOS_TEXTO) };
}

export function planoAlAzar(r: () => number): Plano {
  return { tamano: elegir(r, TAMANOS_PLANO), orientacion: elegir(r, ORIENTACIONES), x: coordenada(r), y: coordenada(r) };
}

/**
 * Le pone a `doc` lo nuevo del formato 2, al azar: cada cosa puede faltar,
 * estar vacía o tener contenido. Devuelve el mismo documento.
 */
export function dibujarAlAzar(r: () => number, doc: Documento): Documento {
  for (const clave of ["cliente", "numero", "revision"] as const) {
    const t = r();
    if (t < 0.25) doc.meta[clave] = textoAlAzar(r);
    else if (t < 0.5) doc.meta[clave] = "";
  }
  for (const h of doc.hojas) {
    const p = r();
    if (p < 0.3) h.plano = planoAlAzar(r);
    else if (p < 0.6) h.plano = null;
    const d = r();
    if (d < 0.5) h.dibujos = Array.from({ length: entre(r, 1, 12) }, () => dibujoAlAzar(r, generarId(doc, PREFIJO_DIBUJO)));
    else if (d < 0.75) h.dibujos = [];
  }
  return doc;
}

/** El documento como lo devuelve el lector: lo vacío del formato 2, ausente. No cambia `doc`. */
export function sinVacios(doc: Documento): Documento {
  const copia = copiaJson(doc);
  for (const clave of ["cliente", "numero", "revision"] as const) if (copia.meta[clave] === "") delete copia.meta[clave];
  for (const h of copia.hojas) {
    if (h.plano === null) delete h.plano;
    if (h.dibujos?.length === 0) delete h.dibujos;
  }
  return copia;
}

/** Copia profunda: los documentos de prueba son JSON puro (sin -0 ni undefined). */
function copiaJson<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

/**
 * Tapa la hoja con dibujos, uno de cada tipo y encima de todo: un rectángulo
 * que la abarca, una línea por cada cable y cada componente, y un texto sobre
 * cada componente. Devuelve cuántos puso.
 */
export function taparConDibujos(doc: Documento, h: Hoja): number {
  const id = () => generarId(doc, PREFIJO_DIBUJO);
  const ds: Dibujo[] = [{ id: id(), tipo: "rectangulo", x: -500, y: -500, ancho: 1500, alto: 1500, trazo: "rayas" }];
  for (const c of h.componentes) {
    ds.push(
      { id: id(), tipo: "linea", x1: c.x - 8, y1: c.y, x2: c.x + 8, y2: c.y, trazo: "continuo" },
      { id: id(), tipo: "linea", x1: c.x, y1: c.y - 8, x2: c.x, y2: c.y + 8, trazo: "rayas" },
      { id: id(), tipo: "rectangulo", x: c.x - 3, y: c.y - 3, ancho: 6, alto: 6, trazo: "continuo" },
      { id: id(), tipo: "texto", x: c.x, y: c.y, texto: "K1\nL1", tamano: "grande" },
    );
  }
  for (const w of h.cables) for (const [x, y] of w.codos) ds.push({ id: id(), tipo: "linea", x1: x - 5, y1: y - 5, x2: x + 5, y2: y + 5, trazo: "continuo" });
  h.dibujos = ds;
  h.plano = { tamano: "a3", orientacion: "horizontal", x: -10, y: -10 };
  return ds.length;
}
