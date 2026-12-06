// Armado de los comandos que etiquetan (T17): el editor le pide acá la
// etiqueta de lo que coloca, el Pegar ya etiquetado, el "Etiquetar los
// vacíos", el renombrado con arrastre y (I5d2) «Renumerar todo». Las reglas son del núcleo
// (src/core/model/etiquetado.ts); acá se juntan con el documento y se guardan
// en memoria las etiquetas de los titulares de la hoja.
//
// La memoria se invalida con cada comando (ejecutar, deshacer, rehacer: el
// editor llama a `invalidar` al reflejar cada cambio), nunca al mover el
// mouse, y se vuelve a juntar recién cuando alguien la pide. Un documento
// nuevo es un editor nuevo, con su propia memoria.
//
// No depende de la vista ni del editor: el test al azar la usa con un
// Historial suelto (armarEtiquetas.test.ts).

import { CambiarEtiquetas, RenumerarTodo } from "../core/model/comandos";
import { hojasUnidas, indiceDeHoja, resolverHoja, type Documento, type RefHoja } from "../core/model/documento";
import {
  conEtiquetas,
  etiquetarLote,
  etiquetarVacios,
  etiquetasDeTitulares,
  menorLibre,
  planRenombrarBobina,
  prefijoDe,
  primerNumeroDe,
  renumerarTodo,
  vaciarLote,
  type PlanRenombrar,
  type PlanRenumerar,
} from "../core/model/etiquetado";
import { pegar, type Pegar, type Recorte } from "../core/model/portapapeles";
import { esFuente, type DefinicionSimbolo } from "../core/symbols";

/** El Pegar ya etiquetado y qué etiquetas cambiaron (id del recorte → etiqueta nueva). */
export interface PegadoEtiquetado {
  comando: Pegar;
  cambios: ReadonlyMap<string, string>;
}

/** «Renumerar todo»: el comando (null si nada cambia o hay una etiqueta repetida) y el plan del núcleo. */
export interface Renumerado {
  comando: RenumerarTodo | null;
  plan: PlanRenumerar;
}

/** «Renumerar todo» sin nada que cambiar (I5d2). */
export const AVISO_RENUMERAR_NADA = "Las etiquetas ya están numeradas: no cambia ninguna.";

/** «Renumerar todo» con R4 en error (I5d2): no se renumera nada. */
export function textoRenumerarRepetida(etiqueta: string): string {
  return `No se renumera: ${etiqueta} está repetida. Corregila antes.`;
}

/** El renombrado: el comando (null si nada cambia) y el plan del núcleo. */
export interface Renombrado {
  comando: CambiarEtiquetas | null;
  plan: PlanRenombrar;
}

export class EtiquetasHoja {
  private usadasEnMemoria: Set<string> | null = null;
  private _calculos = 0;

  /**
   * Etiquetado automático (I5d2): la configuración de la PC, leída en el
   * momento de colocar o pegar. Apagado, titulares y contactos llegan vacíos
   * (las fuentes, con su etiqueta inicial). Sin configuración, encendido.
   */
  automatico: () => boolean = () => true;

  constructor(
    private readonly doc: Documento,
    private readonly hoja: RefHoja = 0,
  ) {}

  /** Cuántas veces se juntaron las etiquetas (para el test de que mover el mouse no las recalcula). */
  get calculos(): number {
    return this._calculos;
  }

  /** El documento cambió: la próxima vez que se pidan, se vuelven a juntar. */
  invalidar(): void {
    this.usadasEnMemoria = null;
  }

  /**
   * Las etiquetas normalizadas y no vacías de los titulares de todas las
   * hojas, en memoria: la numeración es por documento (I4a). Con una hoja,
   * las de la hoja.
   */
  get usadas(): ReadonlySet<string> {
    if (!this.usadasEnMemoria) {
      const usadas = new Set<string>();
      for (const h of this.doc.hojas) for (const e of etiquetasDeTitulares(h)) usadas.add(e);
      this.usadasEnMemoria = usadas;
      this._calculos++;
    }
    return this.usadasEnMemoria;
  }

  /**
   * La etiqueta con que se coloca `def`: el menor libre de su prefijo para un
   * titular; la inicial para una fuente; vacía para un seguidor o un titular
   * sin prefijo, y para todo lo que no es fuente con el etiquetado apagado.
   */
  alColocar(def: DefinicionSimbolo): string {
    if (esFuente(def)) return def.etiquetaInicial ?? "";
    if (!this.automatico()) return "";
    const prefijo = prefijoDe(def);
    return prefijo === null ? "" : menorLibre(this.usadas, prefijo, primerNumeroDe(def));
  }

  /**
   * El Pegar de `recorte` desplazado, con las etiquetas de `etiquetarLote`
   * calculadas con la hoja de ahora (se llama al hacer clic o al duplicar).
   * Con el etiquetado apagado, las de `vaciarLote` (D-6 A). Da las ids ahora,
   * como `pegar`.
   */
  pegado(recorte: Recorte, dx: number, dy: number): PegadoEtiquetado {
    const cambios = this.automatico() ? etiquetarLote(this.usadas, recorte.componentes) : vaciarLote(recorte.componentes);
    const r = cambios.size === 0 ? recorte : conEtiquetas(recorte, cambios);
    return { comando: pegar(this.doc, r, dx, dy, indiceDeHoja(this.doc, this.hoja)), cambios };
  }

  /** "Etiquetar los vacíos": un CambiarEtiquetas con los titulares vacíos, o null si no hay ninguno. */
  vacios(): CambiarEtiquetas | null {
    const h = resolverHoja(this.doc, this.hoja);
    if (!h) return null;
    const cambios = etiquetarVacios(h, this.usadas);
    return cambios.size === 0 ? null : new CambiarEtiquetas(cambios);
  }

  /**
   * «Renumerar todo» (I5d2): el plan de todas las hojas y, si cambia algo y
   * no hay una etiqueta repetida, un solo RenumerarTodo (un paso de deshacer).
   */
  renumerar(): Renumerado {
    const plan = renumerarTodo(this.doc.hojas);
    return { comando: plan.cambios.size === 0 ? null : new RenumerarTodo(plan.cambios), plan };
  }

  /**
   * Ponerle `etiqueta` al componente `id`: si es una bobina y se cumplen las
   * cuatro condiciones, sus contactos la siguen (`planRenombrarBobina`). Un
   * solo CambiarEtiquetas. Tira si el componente no está en la hoja. Las
   * condiciones y los contactos son de todo el documento (I4b2): la misma
   * etiqueta es la misma bobina en todas las hojas.
   */
  renombrar(id: string, etiqueta: string): Renombrado {
    const h = resolverHoja(this.doc, this.hoja);
    if (!h || !h.componentes.some((c) => c.id === id)) throw new Error(`No existe el componente "${id}".`);
    const plan = planRenombrarBobina(hojasUnidas(this.doc), id, etiqueta);
    return { comando: plan.cambios.size === 0 ? null : new CambiarEtiquetas(plan.cambios), plan };
  }
}
