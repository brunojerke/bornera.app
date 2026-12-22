// Herramienta Texto (T, T66, docs/plan-T66.md) y el borrador de un texto que
// se escribe en Propiedades (L1, D-DD-6 A).
//
// - Clic en la grilla: un texto nuevo con el ancla ahí (D-DD-4 A, en el paso
//   de la cuadrícula). Clic donde gana un texto (cable > símbolo > dibujo):
//   se edita ese. Donde gana un cable, un símbolo, una línea o un rectángulo,
//   un texto nuevo igual: los dibujos van debajo (aj. 7).
// - La herramienta no escribe: pide al editor que empiece el borrador, y el
//   panel lo muestra y le pasa cada tecla. Sigue activa después de confirmar.
// - Esc o el botón derecho la terminan (el Esc del campo cancela solo el
//   borrador: el campo se queda con su tecla).
// - Fuera de la grilla no se empieza: se avisa, como Línea y Rectángulo.
//
// El borrador (D2 A, D3 A, D4 A):
// - Lo escrito y el tamaño van juntos: un solo paso al confirmar (aj. 5).
// - Más de 200 caracteres o de 10 líneas: no se corta; el panel muestra la
//   cuenta y el error. Ctrl+Enter sigue editando; salir revierte y avisa (aj. 3).
// - En blanco: uno nuevo no se crea; uno que ya estaba vuelve a como estaba.
// - Los caracteres se cuentan como el lector (`length`, con los saltos): una
//   letra con tilde, 1; un emoji, 2 o más.

import { colocarDibujo, CambiarDibujo } from "../../core/model/comandosDibujo";
import type { Comando } from "../../core/model/comandos";
import { LARGO_MAXIMO_DIBUJO_TEXTO, LINEAS_MAXIMAS_TEXTO, MENSAJE_DIBUJO_FUERA, problemasDibujo, type DibujoTexto, type TamanoTexto } from "../../core/model/dibujos";
import type { Documento } from "../../core/model/documento";
import { ajustarAGrilla } from "./colocar";
import { NADA, type EventoHerramienta, type Herramienta, type Resultado } from "./tipos";

/** Ayuda bajo el campo (aj. 2). */
export const AYUDA_TEXTO = "Enter: nueva línea · Ctrl+Enter: listo · Esc: cancelar";
/** Error bajo el campo mientras lo escrito pasa el tope (D3 A). */
export const ERROR_TEXTO_LIMITE = `Pasa el límite: hasta ${LARGO_MAXIMO_DIBUJO_TEXTO} caracteres y ${LINEAS_MAXIMAS_TEXTO} líneas.`;
/** Aviso de la barra al salir o entrar a Simular pasado del tope (aj. 3). */
export const AVISO_TEXTO_LIMITE = "Texto no guardado: pasa el límite";
const PISTA = "Texto: hacé clic donde va · Esc termina";

/** Un texto que se escribe: nuevo (sin id) o uno de la hoja. */
export interface BorradorTexto {
  /** Null: todavía no está en la hoja. */
  readonly id: string | null;
  readonly x: number;
  readonly y: number;
  texto: string;
  tamano: TamanoTexto;
  /** Como estaba el de la hoja; null en uno nuevo. */
  readonly base: { readonly texto: string; readonly tamano: TamanoTexto } | null;
}

/** Caracteres y líneas, como los cuenta el lector. */
export function cuentaTexto(texto: string): { caracteres: number; lineas: number } {
  return { caracteres: texto.length, lineas: texto.split("\n").length };
}

/** El texto del campo sin `\r` (el lector lo rechaza): los saltos, solo con `\n`. */
export function normalizarSaltos(texto: string): string {
  return texto.includes("\r") ? texto.replace(/\r\n?/g, "\n") : texto;
}

/** Pasa el tope de caracteres o de líneas. */
export function pasaLimite(texto: string): boolean {
  const { caracteres, lineas } = cuentaTexto(texto);
  return caracteres > LARGO_MAXIMO_DIBUJO_TEXTO || lineas > LINEAS_MAXIMAS_TEXTO;
}

/** El dibujo que se ve mientras se escribe (sin id en uno nuevo). */
export function dibujoDeBorrador(b: BorradorTexto): DibujoTexto {
  return { id: b.id ?? "", tipo: "texto", x: b.x, y: b.y, texto: b.texto, tamano: b.tamano };
}

/**
 * El comando que deja lo escrito en la hoja: `colocarDibujo` en uno nuevo,
 * `CambiarDibujo` con lo que cambió en uno que ya estaba. Null si no hay
 * nada que hacer (igual, o en blanco: D4 A). Lo escrito no pasa el tope: eso
 * lo mira quien confirma.
 */
export function comandoDeBorrador(doc: Documento, hoja: number, b: BorradorTexto): Comando | null {
  if (b.texto.trim() === "") return null;
  if (!b.base) return colocarDibujo(doc, { tipo: "texto", x: b.x, y: b.y, texto: b.texto, tamano: b.tamano }, hoja);
  const campos: Partial<Pick<DibujoTexto, "texto" | "tamano">> = {};
  if (b.texto !== b.base.texto) campos.texto = b.texto;
  if (b.tamano !== b.base.tamano) campos.tamano = b.tamano;
  return Object.keys(campos).length === 0 ? null : new CambiarDibujo(b.id!, campos);
}

/** El ancla de un texto en (x, y) cae fuera de la grilla (±10 000). */
export function anclaFuera(x: number, y: number): boolean {
  return problemasDibujo({ id: "", tipo: "texto", x, y, texto: "a", tamano: "chico" }).length > 0;
}

/** Lo que el editor necesita para saber qué texto hay en un punto (cable > símbolo > dibujo). */
export interface ElegiblesTexto {
  idEnPunto(x: number, y: number, tolerancia: number): string | null;
  esTexto(id: string): boolean;
}

export class HerramientaTexto implements Herramienta {
  constructor(
    private readonly elegibles: ElegiblesTexto,
    private readonly tolerancia: number,
  ) {}

  /** Hay un trazo en curso: nunca (un clic empieza y termina ahí). */
  get enGesto(): boolean {
    return false;
  }

  get pista(): string {
    return PISTA;
  }

  presionar(ev: EventoHerramienta): Resultado {
    if (ev.boton === 2) return this.terminar();
    if (ev.boton !== 0) return NADA;
    const id = this.elegibles.idEnPunto(ev.x, ev.y, this.tolerancia / ev.escala);
    if (id !== null && this.elegibles.esTexto(id)) return { redibujar: true, texto: { fase: "editar", id } };
    const x = ajustarAGrilla(ev.x, ev.ajuste);
    const y = ajustarAGrilla(ev.y, ev.ajuste);
    if (anclaFuera(x, y)) return { redibujar: false, aviso: MENSAJE_DIBUJO_FUERA };
    return { redibujar: true, texto: { fase: "nuevo", x, y } };
  }

  mover(): Resultado {
    return NADA;
  }

  soltar(): Resultado {
    return NADA;
  }

  salir(): Resultado {
    return NADA;
  }

  /** Esc o botón derecho sobre el lienzo: termina la herramienta. */
  cancelar(): Resultado {
    return this.terminar();
  }

  terminar(): Resultado {
    return { redibujar: true, terminar: true };
  }
}
