// Los datos del documento y de la hoja en Propiedades (T67): qué campos hay,
// cómo se muestra cada uno y sus reglas. Sin DOM: el componente es
// FichaDocumento.svelte.

import { motivoNombreHoja } from "../core/model/comandosHoja";
import type { Orientacion, Plano, TamanoPlano } from "../core/model/dibujos";
import type { Documento, Meta } from "../core/model/documento";
import { esFechaIso, motivoMeta, TOPES_META, unaLinea, type CampoMeta } from "../core/model/meta";
import type { ReglasCampo } from "./edicionEtiqueta";

/** Un dato del documento, o el nombre de la hoja a la vista. */
export type CampoFicha = CampoMeta | "hoja";

/** Aplica un dato: `hoja` es el índice de la hoja que se veía al empezar. True si quedó. */
export type CambiarDato = (campo: CampoFicha, valor: string, hoja: number) => boolean;

export const CAMPOS_DOCUMENTO: readonly (readonly [CampoFicha, string])[] = [
  ["titulo", "Título"],
  ["autor", "Autor"],
  ["fecha", "Fecha"],
  ["cliente", "Cliente"],
  ["numero", "Plano n.º"],
  ["revision", "Revisión"],
];
export const CAMPOS_HOJA: readonly (readonly [CampoFicha, string])[] = [["hoja", "Nombre"]];

/** El papel del marco (T68): tamaño y orientación. */
export type Papel = Pick<Plano, "tamano" | "orientacion">;

/** Los marcos que se pueden elegir, con su clave para la lista; "" es sin marco. */
export const MARCOS: readonly (readonly [clave: string, nombre: string])[] = [
  ["", "Sin marco"],
  ["a4 horizontal", "A4 horiz."],
  ["a4 vertical", "A4 vert."],
  ["a3 horizontal", "A3 horiz."],
  ["a3 vertical", "A3 vert."],
];

export const claveMarco = (p: Papel | null): string => (p ? `${p.tamano} ${p.orientacion}` : "");

export function papelDe(clave: string): Papel | null {
  const [tamano, orientacion] = clave.split(" ");
  return orientacion ? { tamano: tamano as TamanoPlano, orientacion: orientacion as Orientacion } : null;
}

/** El aviso al poner o centrar un marco en el que lo dibujado no entra (T68, D2 A). */
export const avisoMarco = (p: Papel): string => `Lo dibujado no entra en ${p.tamano.toUpperCase()} ${p.orientacion}: algo queda fuera del marco o pisa el rótulo`;

/** El tope al escribir; el de la hoja, como en su pestaña. */
export const topeDato = (campo: CampoFicha): number => (campo === "hoja" ? 60 : TOPES_META[campo]);

/**
 * Lo que muestra el campo. En una línea: el `input` borraría los saltos de un
 * archivo viejo y pegaría las palabras (aj. 1). Una fecha que no es
 * AAAA-MM-DD el campo no la puede mostrar: vacío, y aparte `fechaRara`.
 */
export function mostrarDato(campo: CampoFicha, meta: Meta, hoja: string): string {
  if (campo === "hoja") return unaLinea(hoja);
  const v = meta[campo] ?? "";
  return campo === "fecha" ? (esFechaIso(v) ? v : "") : unaLinea(v);
}

/** La fecha guardada, si el campo no la puede mostrar; si no, null (aj. 3). */
export function fechaRara(meta: Meta): string | null {
  return meta.fecha === "" || esFechaIso(meta.fecha) ? null : unaLinea(meta.fecha);
}

/** Las reglas del borrador (`EdicionCampo`) de un campo, con la hoja que se ve al empezar. */
export function reglasDato(campo: CampoFicha, documento: Documento, hoja: number): ReglasCampo<CambiarDato> {
  const normalizar = (t: string) => unaLinea(t).trim();
  return {
    validar: (t) => (campo === "hoja" ? motivoNombreHoja(documento, t, hoja) : motivoMeta(campo, normalizar(t))),
    normalizar,
    aplicar: (cambiar, _id, valor) => cambiar(campo, valor, hoja),
  };
}
