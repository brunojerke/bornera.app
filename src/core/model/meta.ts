// Los datos del documento que van en el rótulo (T67, docs/plan-T67.md):
// título, autor, fecha, cliente, número de plano y revisión. El nombre de cada
// hoja es de la hoja (`RenombrarHoja`).
//
// El lector no les pone tope ni les prohíbe los saltos de línea: lo que trae un
// archivo se conserva hasta que se edita. Los topes y las formas de acá valen
// para lo que se escribe.

import type { Cambio, Comando } from "./comandos";
import type { Documento, Meta } from "./documento";

export type CampoMeta = keyof Meta;

/**
 * Cuántos caracteres se pueden escribir en cada campo. Pensados para que el
 * rótulo (T68, 72 unidades de ancho) los muestre enteros.
 */
export const TOPES_META: Readonly<Record<CampoMeta, number>> = { titulo: 60, autor: 40, fecha: 10, cliente: 40, numero: 20, revision: 10 };

/** Un texto de una sola línea: cada salto (`\r\n`, `\r` o `\n`) pasa a un espacio. */
export function unaLinea(texto: string): string {
  return texto.replace(/\r\n?|\n/g, " ");
}

/** True si es una fecha AAAA-MM-DD que existe, desde 1900. */
export function esFechaIso(texto: string): boolean {
  if (!/^(19|[2-9]\d)\d\d-\d\d-\d\d$/.test(texto)) return false;
  const d = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(texto);
}

/** Por qué `valor` no se puede escribir en `campo`, o null si se puede. */
export function motivoMeta(campo: CampoMeta, valor: string): string | null {
  if (campo === "fecha") return valor === "" || esFechaIso(valor) ? null : "La fecha no está completa o no existe.";
  return valor.length > TOPES_META[campo] ? `Va hasta ${TOPES_META[campo]} caracteres.` : null;
}

/**
 * Cambia un campo de los datos del documento. Vacío, los del formato 2
 * (cliente, número y revisión) quedan ausentes. Pone otro objeto `meta` y
 * deshacer devuelve el de antes: quien lo muestra nota el cambio por identidad.
 * No toca ninguna hoja: su Cambio va vacío. Tira si el valor no se puede escribir.
 */
export class CambiarMeta implements Comando {
  private readonly valor: string;
  private anterior: Meta | null = null;

  constructor(
    private readonly campo: CampoMeta,
    valor: string,
  ) {
    this.valor = unaLinea(valor).trim();
    const motivo = motivoMeta(campo, this.valor);
    if (motivo) throw new Error(motivo);
  }

  aplicar(doc: Documento): Cambio {
    this.anterior = doc.meta;
    const meta: Meta = { ...doc.meta, [this.campo]: this.valor };
    if (this.valor === "" && (this.campo === "cliente" || this.campo === "numero" || this.campo === "revision")) delete meta[this.campo];
    doc.meta = meta;
    return { componentes: [], cables: [] };
  }

  deshacer(doc: Documento): Cambio {
    if (!this.anterior) throw new Error("No se puede deshacer un comando que no se aplicó.");
    doc.meta = this.anterior;
    return { componentes: [], cables: [] };
  }
}
