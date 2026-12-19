// Comandos propios de los dibujos (T63, docs/plan-T63.md): colocar uno y
// cambiar sus campos. Mover, girar, espejar, borrar y pegar son los mismos
// comandos de los componentes y los cables (comandos.ts y portapapeles.ts),
// que aceptan todo mezclado: así una selección es un solo paso y gira sobre un
// solo centro.
//
// Ninguno deja un dibujo que el lector rechace (`problemasDibujo`): si no vale,
// tiran y no cambian nada, ni gastan un id.

import type { Cambio, Comando } from "./comandos";
import { copiarDibujo, exigirDibujo, PREFIJO_DIBUJO, type Dibujo, type DibujoLinea, type DibujoRectangulo, type DibujoTexto } from "./dibujos";
import { generarId, type Documento, type Hoja } from "./documento";

/** Datos de un dibujo nuevo, sin id. */
export type DatosDibujo = Omit<DibujoLinea, "id"> | Omit<DibujoRectangulo, "id"> | Omit<DibujoTexto, "id">;

/** Campos que se pueden cambiar: los del tipo del dibujo, sin el id ni el tipo. */
export type CamposDibujo =
  | Partial<Omit<DibujoLinea, "id" | "tipo">>
  | Partial<Omit<DibujoRectangulo, "id" | "tipo">>
  | Partial<Omit<DibujoTexto, "id" | "tipo">>;

const soloDibujo = (id: string): Cambio => ({ componentes: [], cables: [], dibujos: [id] });

function tieneId(hoja: Hoja, id: string): boolean {
  const es = (x: { id: string }) => x.id === id;
  return hoja.componentes.some(es) || hoja.cables.some(es) || (hoja.dibujos?.some(es) ?? false);
}

/** Agrega un dibujo ya armado, con su id, encima de los demás. Para uno nuevo, usar `colocarDibujo`. */
export class ColocarDibujo implements Comando {
  private readonly dibujo: Dibujo;
  /** La hoja no tenía lista de dibujos: deshacer la saca. */
  private sinLista = false;

  constructor(
    dibujo: Dibujo,
    private readonly hoja = 0,
  ) {
    exigirDibujo(dibujo);
    this.dibujo = copiarDibujo(dibujo);
  }

  get id(): string {
    return this.dibujo.id;
  }

  aplicar(doc: Documento): Cambio {
    const hoja = doc.hojas[this.hoja];
    if (!hoja) throw new Error(`No existe la hoja ${this.hoja}.`);
    if (doc.hojas.some((h) => tieneId(h, this.id))) throw new Error(`Ya existe el id "${this.id}".`);
    this.sinLista = hoja.dibujos === undefined;
    // Una copia nueva cada vez: rehacer arranca del dibujo original.
    (hoja.dibujos ??= []).push(copiarDibujo(this.dibujo));
    return soloDibujo(this.id);
  }

  deshacer(doc: Documento): Cambio {
    const hoja = doc.hojas[this.hoja];
    const i = hoja?.dibujos?.findIndex((d) => d.id === this.id) ?? -1;
    if (!hoja?.dibujos || i < 0) throw new Error(`No existe el dibujo "${this.id}".`);
    hoja.dibujos.splice(i, 1);
    if (this.sinLista) delete hoja.dibujos;
    return soloDibujo(this.id);
  }
}

/** Arma el comando para un dibujo nuevo. Se valida antes de gastar el id ("d1"…), que se da acá, al construir. */
export function colocarDibujo(doc: Documento, datos: DatosDibujo, hoja = 0): ColocarDibujo {
  exigirDibujo({ ...datos, id: "" });
  return new ColocarDibujo({ ...datos, id: generarId(doc, PREFIJO_DIBUJO) }, hoja);
}

/**
 * Cambia campos de un dibujo: estirar una punta o una esquina (T65b), el texto y
 * su tamaño (T66), el trazo (T67). El tipo y el id no cambian. Si un campo no
 * es de su tipo o el resultado no vale, tira y no cambia nada. Que cambie algo
 * lo mira quien lo arma, como con `CambiarEtiqueta`.
 */
export class CambiarDibujo implements Comando {
  private readonly campos: CamposDibujo;
  private anterior: Dibujo | null = null;

  constructor(
    readonly id: string,
    campos: CamposDibujo,
  ) {
    this.campos = { ...campos };
  }

  aplicar(doc: Documento): Cambio {
    const d = this.buscar(doc);
    for (const campo of Object.keys(this.campos)) {
      if (campo === "id" || campo === "tipo" || !Object.hasOwn(d, campo)) throw new Error(`No se puede cambiar "${campo}" en un dibujo de tipo "${d.tipo}".`);
    }
    exigirDibujo({ ...d, ...this.campos } as Dibujo);
    this.anterior = copiarDibujo(d);
    Object.assign(d, this.campos);
    return soloDibujo(this.id);
  }

  deshacer(doc: Documento): Cambio {
    if (!this.anterior) throw new Error("No se puede deshacer un comando que no se aplicó.");
    Object.assign(this.buscar(doc), this.anterior);
    return soloDibujo(this.id);
  }

  private buscar(doc: Documento): Dibujo {
    for (const hoja of doc.hojas) {
      const d = hoja.dibujos?.find((x) => x.id === this.id);
      if (d) return d;
    }
    throw new Error(`No existe el dibujo "${this.id}".`);
  }
}
