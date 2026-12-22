// Comandos de hoja (I4a): agregar, renombrar, borrar y mover una hoja. Son
// Comandos como los demás (deshacer y rehacer, marca de guardado) y van al
// mismo historial del documento.
//
// Guardan índices de hoja. Vale porque el historial deshace en orden inverso:
// al deshacer uno, todo lo posterior ya se deshizo y las hojas están como
// cuando se aplicó. Lo mismo pasa con los índices que guardan Colocar,
// Cablear, Pegar y Borrar.
//
// Las hojas son objetos que no se copian: borrar guarda el objeto y deshacer
// lo vuelve a poner, y agregar arma el suyo al construirse y rehacer pone el
// mismo. Así, lo que se guarda por hoja (el editor de cada hoja, su vista)
// sigue valiendo después de deshacer y rehacer.
//
// Su Cambio no trae componentes ni cables: trae `hoja` (la que tocó) y
// `hojas: true`.

import type { Cambio, Comando } from "./comandos";
import type { Documento, Hoja } from "./documento";
import { unaLinea } from "./meta";

/** El nombre como se guarda: en una línea (T67) y sin espacios al principio ni al final. */
export function normalizarNombreHoja(nombre: string): string {
  return unaLinea(nombre).trim();
}

/** Clave para comparar nombres: normalizado y sin mirar mayúsculas. */
function claveNombre(nombre: string): string {
  return normalizarNombreHoja(nombre).toLocaleLowerCase("es");
}

/**
 * Por qué `nombre` no puede ser el de la hoja `indice` (vacío o repetido en
 * otra hoja, sin mirar mayúsculas), o null si puede. Con `indice` -1, para
 * una hoja nueva.
 */
export function motivoNombreHoja(doc: Documento, nombre: string, indice: number): string | null {
  const n = normalizarNombreHoja(nombre);
  if (n === "") return "El nombre de la hoja no puede quedar vacío";
  const clave = claveNombre(n);
  // Con el nombre de la que ya está: «hoja 1» choca con «Hoja 1».
  const otra = doc.hojas.find((h, i) => i !== indice && claveNombre(h.nombre) === clave);
  return otra ? `Ya hay una hoja «${otra.nombre}»` : null;
}

/** «Hoja N» con el menor N libre (sin mirar mayúsculas). */
export function nombreHojaNueva(doc: Documento): string {
  const usados = new Set(doc.hojas.map((h) => claveNombre(h.nombre)));
  for (let n = 1; ; n++) {
    const nombre = `Hoja ${n}`;
    if (!usados.has(claveNombre(nombre))) return nombre;
  }
}

function cambioDeHoja(hoja: Hoja): Cambio {
  return { componentes: [], cables: [], hoja, hojas: true };
}

function exigirIndice(doc: Documento, indice: number, hasta = doc.hojas.length - 1): void {
  if (!Number.isInteger(indice) || indice < 0 || indice > hasta) throw new RangeError(`No existe la hoja ${indice}.`);
}

/** Agrega una hoja vacía en `indice`. La hoja se arma al construir el comando (rehacer pone la misma). */
export class AgregarHoja implements Comando {
  readonly hoja: Hoja;

  constructor(
    nombre: string,
    private readonly indice: number,
  ) {
    this.hoja = { nombre: normalizarNombreHoja(nombre), componentes: [], cables: [] };
  }

  aplicar(doc: Documento): Cambio {
    exigirIndice(doc, this.indice, doc.hojas.length);
    if (doc.hojas.includes(this.hoja)) throw new Error("La hoja ya está en el documento.");
    const motivo = motivoNombreHoja(doc, this.hoja.nombre, -1);
    if (motivo) throw new Error(motivo);
    doc.hojas.splice(this.indice, 0, this.hoja);
    return cambioDeHoja(this.hoja);
  }

  deshacer(doc: Documento): Cambio {
    if (doc.hojas[this.indice] !== this.hoja) throw new Error("La hoja agregada no está donde se agregó.");
    doc.hojas.splice(this.indice, 1);
    return cambioDeHoja(this.hoja);
  }
}

/** Arma el comando para agregar una hoja «Hoja N» (el menor N libre) en `indice` (por defecto, al final). */
export function agregarHoja(doc: Documento, indice = doc.hojas.length): AgregarHoja {
  return new AgregarHoja(nombreHojaNueva(doc), indice);
}

/** Cambia el nombre de la hoja `indice`. Tira si queda vacío o repetido. */
export class RenombrarHoja implements Comando {
  private readonly nombre: string;
  private anterior: string | null = null;

  constructor(
    private readonly indice: number,
    nombre: string,
  ) {
    this.nombre = normalizarNombreHoja(nombre);
  }

  aplicar(doc: Documento): Cambio {
    exigirIndice(doc, this.indice);
    const motivo = motivoNombreHoja(doc, this.nombre, this.indice);
    if (motivo) throw new Error(motivo);
    const hoja = doc.hojas[this.indice]!;
    this.anterior = hoja.nombre;
    hoja.nombre = this.nombre;
    return cambioDeHoja(hoja);
  }

  deshacer(doc: Documento): Cambio {
    exigirIndice(doc, this.indice);
    if (this.anterior === null) throw new Error("RenombrarHoja: no se aplicó.");
    const hoja = doc.hojas[this.indice]!;
    hoja.nombre = this.anterior;
    return cambioDeHoja(hoja);
  }
}

/** Saca la hoja `indice` con todo lo que tiene. No se puede sacar la única. */
export class BorrarHoja implements Comando {
  private borrada: Hoja | null = null;

  constructor(private readonly indice: number) {}

  aplicar(doc: Documento): Cambio {
    exigirIndice(doc, this.indice);
    if (doc.hojas.length <= 1) throw new Error("No se puede borrar la única hoja.");
    const [hoja] = doc.hojas.splice(this.indice, 1);
    this.borrada = hoja!;
    return cambioDeHoja(hoja!);
  }

  deshacer(doc: Documento): Cambio {
    const hoja = this.borrada;
    if (!hoja) throw new Error("BorrarHoja: no se aplicó.");
    exigirIndice(doc, this.indice, doc.hojas.length);
    doc.hojas.splice(this.indice, 0, hoja);
    return cambioDeHoja(hoja);
  }
}

/** Lleva la hoja `desde` a la posición `hasta` (las demás se corren). */
export class MoverHoja implements Comando {
  constructor(
    private readonly desde: number,
    private readonly hasta: number,
  ) {}

  private mover(doc: Documento, de: number, a: number): Cambio {
    exigirIndice(doc, de);
    exigirIndice(doc, a);
    if (de === a) throw new Error("MoverHoja: la hoja ya está ahí.");
    const [hoja] = doc.hojas.splice(de, 1);
    doc.hojas.splice(a, 0, hoja!);
    return cambioDeHoja(hoja!);
  }

  aplicar(doc: Documento): Cambio {
    return this.mover(doc, this.desde, this.hasta);
  }

  deshacer(doc: Documento): Cambio {
    return this.mover(doc, this.hasta, this.desde);
  }
}

/** Es un comando de hoja: el editor no lo refleja (no toca componentes ni cables); lo atiende quien tiene las hojas. */
export function esComandoDeHojas(c: Comando | undefined): boolean {
  return c instanceof AgregarHoja || c instanceof RenombrarHoja || c instanceof BorrarHoja || c instanceof MoverHoja;
}
