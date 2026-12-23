// Dibujos de una hoja y su marco (T61, docs/plan-T61.md): líneas, rectángulos
// y textos que documentan el plano. Sin dependencias del navegador.
//
// No son eléctricos: no tienen bornes, no unen redes, no son obstáculo para el
// ruteo, no dan avisos y el etiquetado no los toca. Nada de eso los mira: leen
// solo `componentes` y `cables`.
//
// `problemasDibujo` y `problemasPlano` son la única regla de qué es válido: la
// usan el lector del .brn (lo inválido no abre) y los comandos que los crean o
// cambian. Si un comando dejara pasar algo que el lector rechaza, el documento
// no se podría guardar (D22-B).

import { RANGO_GRILLA } from "./documento";
import { fueraDeGrilla, fueraDeRango } from "./limite";
import type { Conflicto } from "./trazado";

/** Trazo de una línea o un rectángulo. Lista cerrada. */
export const TRAZOS = ["continuo", "rayas"] as const;
export type Trazo = (typeof TRAZOS)[number];

/** Tamaño de la letra de un texto (D-DD-6 A): 1, 1,4 y 2 unidades. Lista cerrada. */
export const TAMANOS_TEXTO = ["chico", "medio", "grande"] as const;
export type TamanoTexto = (typeof TAMANOS_TEXTO)[number];

/** Tamaño del papel del marco. Lista cerrada. */
export const TAMANOS_PLANO = ["a4", "a3"] as const;
export type TamanoPlano = (typeof TAMANOS_PLANO)[number];

export const ORIENTACIONES = ["horizontal", "vertical"] as const;
export type Orientacion = (typeof ORIENTACIONES)[number];

/** Líneas que puede tener un texto, separadas por "\n". */
export const LINEAS_MAXIMAS_TEXTO = 10;
/** Largo máximo de un texto: `length`, contando los saltos (D-T61-3 A). */
export const LARGO_MAXIMO_DIBUJO_TEXTO = 200;

/** Prefijo de los ids de dibujos nuevos ("d1"). Como `PREFIJO_CABLE`, es solo para darlos. */
export const PREFIJO_DIBUJO = "d";

/** Una línea recta entre dos puntos, en cualquier ángulo. */
export interface DibujoLinea {
  id: string;
  tipo: "linea";
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  trazo: Trazo;
}

/** Un rectángulo sin relleno: (x, y) es la esquina de arriba a la izquierda. */
export interface DibujoRectangulo {
  id: string;
  tipo: "rectangulo";
  x: number;
  y: number;
  ancho: number;
  alto: number;
  trazo: Trazo;
}

/** Un texto libre, de una o varias líneas. */
export interface DibujoTexto {
  id: string;
  tipo: "texto";
  x: number;
  y: number;
  texto: string;
  tamano: TamanoTexto;
}

/** Un dibujo de la hoja. Coordenadas enteras, en unidades de grilla. */
export type Dibujo = DibujoLinea | DibujoRectangulo | DibujoTexto;

/** El marco de la hoja: el papel y su esquina de arriba a la izquierda. */
export interface Plano {
  tamano: TamanoPlano;
  orientacion: Orientacion;
  x: number;
  y: number;
}

/** Por qué no vale un campo de un dibujo o de un plano. */
export interface ProblemaCampo {
  campo: string;
  mensaje: string;
}

/** Los valores de una lista cerrada, para un mensaje: `"a", "b" o "c"`. */
export function opciones(valores: readonly string[]): string {
  const v = valores.map((x) => `"${x}"`);
  return v.length < 2 ? v.join("") : `${v.slice(0, -1).join(", ")} o ${v.at(-1)!}`;
}

/** Anota los campos de `o` que no son coordenadas: enteros dentro de ±RANGO_GRILLA. */
function revisarCoordenadas<T>(o: T, campos: readonly (keyof T & string)[], salida: ProblemaCampo[]): void {
  for (const campo of campos) {
    const v = o[campo] as unknown;
    if (!Number.isSafeInteger(v)) salida.push({ campo, mensaje: `tiene que ser un número entero (es ${String(v)})` });
    else if (fueraDeRango(v as number)) salida.push({ campo, mensaje: `está fuera de la grilla: tiene que estar entre -${RANGO_GRILLA} y ${RANGO_GRILLA} (es ${String(v)})` });
  }
}

function revisarOpcion(campo: string, v: unknown, valores: readonly string[], salida: ProblemaCampo[]): void {
  if (!valores.includes(v as string)) salida.push({ campo, mensaje: `tiene que ser ${opciones(valores)}` });
}

/** Un lado del rectángulo: entero mayor que 0, con la esquina opuesta dentro de la grilla. */
function revisarLado(campo: "ancho" | "alto", lado: number, desde: number, salida: ProblemaCampo[]): void {
  if (!Number.isSafeInteger(lado) || lado <= 0) salida.push({ campo, mensaje: `tiene que ser un entero mayor que 0 (es ${String(lado)})` });
  else if (desde + lado > RANGO_GRILLA) salida.push({ campo, mensaje: `se sale de la grilla: la esquina opuesta no puede pasar de ${RANGO_GRILLA}` });
}

function revisarTexto(texto: string, salida: ProblemaCampo[]): void {
  const campo = "texto";
  if (texto.trim() === "") salida.push({ campo, mensaje: "no puede estar en blanco" });
  if (texto.includes("\r")) salida.push({ campo, mensaje: "tiene un retorno de carro (\\r): los saltos de línea van solo con \\n" });
  if (texto.length > LARGO_MAXIMO_DIBUJO_TEXTO) salida.push({ campo, mensaje: `puede tener hasta ${LARGO_MAXIMO_DIBUJO_TEXTO} caracteres, con los saltos de línea (tiene ${texto.length})` });
  const lineas = texto.split("\n").length;
  if (lineas > LINEAS_MAXIMAS_TEXTO) salida.push({ campo, mensaje: `puede tener hasta ${LINEAS_MAXIMAS_TEXTO} líneas (tiene ${lineas})` });
}

/**
 * Qué tiene de inválido un dibujo (vacío si vale). No mira el id: que exista y
 * no se repita lo revisa el lector, que ve todo el documento.
 */
export function problemasDibujo(d: Dibujo): ProblemaCampo[] {
  const salida: ProblemaCampo[] = [];
  switch (d.tipo) {
    case "linea":
      revisarCoordenadas(d, ["x1", "y1", "x2", "y2"], salida);
      if (d.x1 === d.x2 && d.y1 === d.y2) salida.push({ campo: "", mensaje: "la línea no tiene largo: sus dos puntas están en el mismo punto" });
      revisarOpcion("trazo", d.trazo, TRAZOS, salida);
      break;
    case "rectangulo":
      revisarCoordenadas(d, ["x", "y"], salida);
      revisarLado("ancho", d.ancho, d.x, salida);
      revisarLado("alto", d.alto, d.y, salida);
      revisarOpcion("trazo", d.trazo, TRAZOS, salida);
      break;
    case "texto":
      revisarCoordenadas(d, ["x", "y"], salida);
      revisarTexto(d.texto, salida);
      revisarOpcion("tamano", d.tamano, TAMANOS_TEXTO, salida);
      break;
    default:
      salida.push({ campo: "tipo", mensaje: 'tiene que ser "linea", "rectangulo" o "texto"' });
  }
  return salida;
}

// ── Para los comandos (T63) ────────────────────────────────────────────────

/** Copia de un dibujo. Todos sus campos son valores simples: no comparte nada. */
export function copiarDibujo<D extends Dibujo>(d: D): D {
  return { ...d };
}

/**
 * Los puntos que definen un dibujo: las dos puntas de una línea, dos esquinas
 * opuestas de un rectángulo, el ancla de un texto. De un texto cuenta solo el
 * ancla: el núcleo no conoce el ancho de las letras.
 */
export function puntosDibujo(d: Dibujo): [x: number, y: number][] {
  switch (d.tipo) {
    case "linea":
      return [[d.x1, d.y1], [d.x2, d.y2]];
    case "rectangulo":
      return [[d.x, d.y], [d.x + d.ancho, d.y + d.alto]];
    case "texto":
      return [[d.x, d.y]];
  }
}

/**
 * Copia del dibujo con sus puntos llevados por `punto` (un traslado, un giro de
 * 90° o un espejo). Un rectángulo sigue derecho: al girar cambia el ancho por
 * el alto. Un texto se corre con su ancla y queda derecho (D-T63-1 A).
 */
export function transformarDibujo(d: Dibujo, punto: (x: number, y: number) => { x: number; y: number }): Dibujo {
  switch (d.tipo) {
    case "linea": {
      const p = punto(d.x1, d.y1);
      const q = punto(d.x2, d.y2);
      return { ...d, x1: p.x, y1: p.y, x2: q.x, y2: q.y };
    }
    case "rectangulo": {
      const p = punto(d.x, d.y);
      const q = punto(d.x + d.ancho, d.y + d.alto);
      return { ...d, x: Math.min(p.x, q.x), y: Math.min(p.y, q.y), ancho: Math.abs(q.x - p.x), alto: Math.abs(q.y - p.y) };
    }
    case "texto":
      return { ...d, ...punto(d.x, d.y) };
  }
}

export const MENSAJE_DIBUJO_FUERA = "Un dibujo quedaría fuera de la grilla.";

/**
 * Por qué no se puede dejar así un dibujo que se mueve, gira, espeja o pega, o
 * null si se puede. Se rechaza la operación entera, no se recorta (D-T63-2 A).
 * El punto es el que se sale. Partiendo de un dibujo válido, es lo único que
 * puede pasar: esas operaciones no cambian ni el largo ni el texto.
 */
export function conflictoDibujo(d: Dibujo): Conflicto | null {
  const problemas = problemasDibujo(d);
  if (problemas.length === 0) return null;
  const puntos = puntosDibujo(d);
  const afuera = puntos.find(([x, y]) => fueraDeGrilla(x, y));
  const [x, y] = afuera ?? puntos[0]!;
  return { mensaje: afuera ? MENSAJE_DIBUJO_FUERA : `Un dibujo no vale: ${problemas[0]!.mensaje}.`, x, y, clave: `fuera|dibujo:${d.id}` };
}

/** Tira si el dibujo no vale (`problemasDibujo`). */
export function exigirDibujo(d: Dibujo): void {
  const problemas = problemasDibujo(d);
  if (problemas.length === 0) return;
  const detalle = problemas.map((p) => (p.campo === "" ? p.mensaje : `${p.campo} ${p.mensaje}`)).join("; ");
  throw new Error(`Dibujo inválido: ${detalle}.`);
}

/**
 * Los dibujos de la hoja con esos ids, en el orden de la hoja, con una pasada.
 * Tira si falta alguno, con el primero que falta.
 */
export function dibujosPorId(hoja: { dibujos?: Dibujo[] }, ids: ReadonlySet<string>): Dibujo[] {
  const encontrados = (hoja.dibujos ?? []).filter((d) => ids.has(d.id));
  if (encontrados.length < ids.size) {
    const hay = new Set(encontrados.map((d) => d.id));
    for (const id of ids) if (!hay.has(id)) throw new Error(`No existe "${id}".`);
  }
  return encontrados;
}

/** Qué tiene de inválido un plano (vacío si vale). */
export function problemasPlano(p: Plano): ProblemaCampo[] {
  const salida: ProblemaCampo[] = [];
  revisarOpcion("tamano", p.tamano, TAMANOS_PLANO, salida);
  revisarOpcion("orientacion", p.orientacion, ORIENTACIONES, salida);
  revisarCoordenadas(p, ["x", "y"], salida);
  return salida;
}
