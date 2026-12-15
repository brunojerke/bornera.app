// Sesión de Simular (T32, E-A; docs/plan-T32.md): una entrada a Simular sobre
// todas las hojas del documento (I4b, docs/plan-I4b.md §4: una sola
// simulación), con lo que tiene apretado el puntero. La tiene el Editor de la
// hoja a la vista; al cambiar de hoja pasa al editor de la otra
// (`DocumentoAbierto`). Ventana pide entrar y salir.
//
// - No es documento (plan de la fase, sección 2): sin Comandos, ni `.brn`, ni
//   historial, ni autoguardado. Salir la descarta, también con algo apretado.
// - Pulsar (D5-B): el botón del mouse apretado sobre un pulsador lo mantiene
//   apretado hasta soltar el botón en cualquier lado o perder la ventana.
//   Mayús+clic lo fija hasta otro clic sobre él. Al perder la ventana (M-A)
//   se suelta el mantenido y los fijados siguen.
// - Enclavados (T36, D7-A): el selector y la seta no se mantienen. Un clic,
//   con Mayús o sin ella, los acciona (la seta abre su NC) y queda fijado;
//   otro clic los libera. El final de carrera, como el pulsador.
// - Protecciones (T44, docs/plan-T44.md): un clic en una protección (o en
//   95-96 y 97-98, que manejan su térmico) la abre, la cierra, la dispara o
//   funde un polo, según su clase y la zona tocada (`tocar`). Al rearmar o
//   reponer sin avisos nuevos, `borraAviso` pide borrar el aviso de Simular
//   que siga en la barra (ajuste 3).
// - Detenida (D3-A): los pulsadores y las protecciones no responden hasta salir.
// - Pausa y Paso (I1a, docs/plan-I1a.md): en Pausa los clics son los mismos
//   (D5 B: el botón mantiene y Mayús+clic fija) y se aplican, pero las bobinas
//   esperan; `paso` mueve una y `reanudar`, las que faltan. Se puede entrar ya
//   en Pausa (D9 A, `opciones.pausada`). El texto de la barra (I1b,
//   docs/plan-I1b.md §2) dice qué movió el último Paso y cuáles esperan.
// - Lo que ve el usuario (V-A, AV-A): los avisos nuevos de cada operación
//   (`nuevos`) y un texto fijo con la detención (`textoEstado`). Desde T33
//   (F-A) los fijados ya no van en la barra: el lienzo los dibuja accionados
//   (`dibujoSimulacion.ts`).
//
// Sin DOM ni reloj: se prueba en Node.

import type { Documento, Hoja } from "../core/model/documento";
import { listaY, textoAviso, type Aviso } from "../core/model/validaciones";
import {
  accionDe,
  enclavados,
  entrarSimulacion,
  paso,
  pausar,
  proteccionDe,
  pulsables,
  pulsar,
  reanudar,
  sensores,
  soltar,
  textoAvisoSim,
  tocar,
  type AvisoSim,
  type OpcionesSimulacion,
  type Simulacion,
  type Toque,
} from "../core/sim/motor";

/** Una bobina (o relé de fases, o sensor: T52) que espera el Paso (I1b): `entra` o cae. */
export interface Pendiente {
  readonly etiqueta: string;
  readonly entra: boolean;
}

/** Las que esperan, en orden: la primera es la que mueve el próximo Paso. Sin Pausa o sin ninguna, vacía. */
export function pendientesDe(sim: Simulacion): readonly Pendiente[] {
  const { bobinas, relesFases } = sim.netlist;
  const B = bobinas.length;
  const F = relesFases.length;
  return (sim.enCurso?.anteriores ?? []).map((g) =>
    g < B
      ? { etiqueta: bobinas[g]!.etiqueta, entra: !sim.tension[g] }
      : g < B + F
        ? { etiqueta: relesFases[g - B]!.etiqueta, entra: !sim.fases[g - B] }
        : { etiqueta: sensores(sim.netlist)[g - B - F]!.etiqueta, entra: !sim.sensores[g - B - F] },
  );
}

/** Cuántas de las que esperan nombra el texto de la barra; del resto dice cuántas son. */
const ESPERAN_A_LA_VISTA = 3;

/** «Espera K1 (entra)», «Esperan K1 (entra) y K2 (cae)» o «Nada espera». */
export function textoEsperan(pendientes: readonly Pendiente[]): string {
  if (pendientes.length === 0) return "Nada espera";
  const nombres = pendientes.slice(0, ESPERAN_A_LA_VISTA).map((p) => `${p.etiqueta || "sin etiqueta"} (${p.entra ? "entra" : "cae"})`);
  if (pendientes.length > ESPERAN_A_LA_VISTA) nombres.push(`${pendientes.length - ESPERAN_A_LA_VISTA} más`);
  return `${pendientes.length === 1 ? "Espera" : "Esperan"} ${listaY(nombres)}`;
}

export type EntradaSesion = { readonly ok: true; readonly sesion: SesionSimulacion } | { readonly ok: false; readonly errores: readonly Aviso[] };

/**
 * Texto de la barra cuando F5 no entra (D4-A): las etiquetas repetidas que lo
 * impiden. Con `doc` de varias hojas (I4b, la simulación es de todas), dice
 * en qué hojas están, contadas desde 1: «… K1 está repetida (hojas 1 y 2)».
 */
export function textoNoSimula(errores: readonly Aviso[], doc?: Pick<Documento, "hojas">): string {
  const etiquetas = [...new Set(errores.flatMap((a) => (a.regla === "R4" ? [a.etiqueta] : [])))];
  const donde = doc && doc.hojas.length > 1 ? textoHojas(doc, errores) : "";
  if (etiquetas.length === 0) {
    // Solo errores de R2 (T55): el texto del primero (un contacto que no es del tipo de su bobina o un 15-16-18 repetido).
    const [uno] = errores;
    if (uno !== undefined && errores.every((a) => a.regla === "R2")) return `No se puede simular: ${minuscula(textoAviso(uno)).replace(/\.$/, "")}${donde}`;
    return `No se puede simular: ${errores.length === 1 ? "hay un error" : `hay ${errores.length} errores`}${donde}`;
  }
  return `No se puede simular: ${listaY(etiquetas)} ${etiquetas.length === 1 ? "está repetida" : "están repetidas"}${donde}`;
}

/** El texto con la primera letra en minúscula. */
function minuscula(texto: string): string {
  return texto.charAt(0).toLowerCase() + texto.slice(1);
}

/** « (hoja 2)» o « (hojas 1 y 2)»: las hojas de los componentes de `errores`, en orden; "" si ninguna. */
function textoHojas(doc: Pick<Documento, "hojas">, errores: readonly Aviso[]): string {
  const ids = new Set(errores.map((a) => a.id));
  const hojas: string[] = [];
  doc.hojas.forEach((h, i) => {
    if (h.componentes.some((c) => ids.has(c.id))) hojas.push(String(i + 1));
  });
  if (hojas.length === 0) return "";
  return ` (${hojas.length === 1 ? "hoja" : "hojas"} ${listaY(hojas)})`;
}

export class SesionSimulacion {
  private _sim: Simulacion;
  private readonly _pulsables: ReadonlySet<string>;
  /** Los pulsables que un clic acciona y otro libera (selector y seta, T36). */
  private readonly _enclavados: ReadonlySet<string>;
  /** El pulsador que tiene apretado el botón del mouse; null si ninguno. */
  private _mantenido: string | null = null;
  /** Los fijados con Mayús+clic (o con un clic, los enclavados), en el orden en que se fijaron. */
  private readonly _fijados = new Set<string>();
  /** Los avisos que sumó la última operación (entrar, presionar, soltar, tocar, paso o reanudar). */
  private _nuevos: AvisoSim[] = [];
  /** La última operación rearmó o repuso una protección (T44, ajuste 3). */
  private _rearmo = false;
  /** Pasos dados desde el último clic (I1b) y lo que movió el último; 0 y null si ninguno. */
  private _pasos = 0;
  private _movida: Pendiente | null = null;

  private constructor(sim: Simulacion) {
    this._sim = sim;
    this._pulsables = pulsables(sim.netlist);
    this._enclavados = enclavados(sim.netlist);
    this._nuevos = [...sim.nuevos];
  }

  /**
   * Entra a Simular con `hoja` (D4-A): con errores no entra y los devuelve.
   * Es la entrada de F5 y la que mide S1 (S-A); `marcar` como en `entrarSimulacion`.
   * Con `opciones.pausada` entra en Pausa (I1a, D9 A).
   */
  static entrar(hoja: Hoja, opciones: OpcionesSimulacion = {}, marcar?: () => void): EntradaSesion {
    const r = entrarSimulacion(hoja, opciones, marcar);
    return r.ok ? { ok: true, sesion: new SesionSimulacion(r.sim) } : { ok: false, errores: r.errores };
  }

  get sim(): Simulacion {
    return this._sim;
  }

  get detenida(): boolean {
    return this._sim.detenida !== null;
  }

  /** En Pausa (I1a): los clics se aplican y las bobinas esperan. */
  get pausada(): boolean {
    return this._sim.pausada;
  }

  /** En Pausa hay bobinas esperando (I1a): un Paso movería una. */
  get pendiente(): boolean {
    return this._sim.enCurso !== null;
  }

  /** El pulsador apretado con el botón; null si ninguno. */
  get mantenido(): string | null {
    return this._mantenido;
  }

  /** Los pulsadores fijados con Mayús+clic, en el orden en que se fijaron. */
  get fijados(): readonly string[] {
    return [...this._fijados];
  }

  /** Los avisos que sumó la última operación. */
  get nuevos(): readonly AvisoSim[] {
    return this._nuevos;
  }

  esPulsable(id: string): boolean {
    return this._pulsables.has(id);
  }

  /** Un clic en `id` maneja una protección (T44): ella, o 95-96 y 97-98 con su térmico. */
  esProteccion(id: string): boolean {
    return proteccionDe(this._sim.netlist, id) !== null;
  }

  /**
   * La última operación rearmó o repuso una protección sin avisos nuevos
   * (ajuste 3 de T44): se borra el aviso de Simular que siga en la barra.
   */
  get borraAviso(): boolean {
    return this._rearmo && this._nuevos.length === 0;
  }

  /**
   * Un clic en la protección `id` (o en un contacto de su térmico) con
   * `toque` (T44): la abre, la cierra, la dispara, la rearma, o funde o
   * repone el polo tocado. Suelta antes el pulsador mantenido, como
   * `presionar`. Devuelve si cambió algo: detenida, o si no es una
   * protección o el clic no hace nada, no hace nada.
   */
  tocar(id: string, toque: Toque): boolean {
    this._nuevos = [];
    this._rearmo = false;
    const accion = accionDe(this._sim, id, toque);
    if (accion === null) return false;
    if (this._mantenido !== null) this.soltarMantenido();
    this._rearmo = accion === "rearmar" || accion === "reponer";
    this.aplicar(tocar(this._sim, id, toque));
    return true;
  }

  /**
   * El botón del mouse se aprieta sobre el componente `id`. Un pulsador fijado
   * se suelta (otro clic, con Mayús o sin ella); si no, con Mayús se fija y
   * sin ella se mantiene hasta `soltarBoton`. Un enclavado (selector, seta)
   * se fija con o sin Mayús (T36). Devuelve si algo cambió:
   * detenida, o si `id` no es un pulsador, no hace nada.
   */
  presionar(id: string, mayus: boolean): boolean {
    this._nuevos = [];
    this._rearmo = false;
    if (this.detenida || !this._pulsables.has(id)) return false;
    // Un apretar con otro ya mantenido (el soltar se perdió): primero se suelta aquel.
    if (this._mantenido !== null) this.soltarMantenido();
    if (this._fijados.has(id)) {
      this._fijados.delete(id);
      this.aplicar(soltar(this._sim, id));
    } else if (mayus || this._enclavados.has(id)) {
      this._fijados.add(id);
      this.aplicar(pulsar(this._sim, id));
    } else {
      this._mantenido = id;
      this.aplicar(pulsar(this._sim, id));
    }
    return true;
  }

  /** Se soltó el botón del mouse (en cualquier lado): vuelve el mantenido. Devuelve si había uno. */
  soltarBoton(): boolean {
    this._nuevos = [];
    this._rearmo = false;
    if (this._mantenido === null) return false;
    this.soltarMantenido();
    return true;
  }

  /** La ventana perdió el foco (M-A): se suelta el mantenido y los fijados siguen. */
  perderVentana(): boolean {
    return this.soltarBoton();
  }

  /** Pasa a Pausa (I1a). Devuelve si cambió algo: detenida, o ya en Pausa, no hace nada. */
  pausar(): boolean {
    return this.operar(pausar(this._sim));
  }

  /** Sale de Pausa (I1a): se mueven las bobinas que faltan. Devuelve si cambió algo: detenida, o sin Pausa, no hace nada. */
  reanudar(): boolean {
    return this.operar(reanudar(this._sim));
  }

  /** Un Paso (I1a): se mueve una bobina; lo apretado sigue apretado. Devuelve si cambió algo: sin bobinas esperando no hace nada. */
  paso(): boolean {
    const mueve = pendientesDe(this._sim)[0] ?? null;
    const pasos = this._pasos;
    const movida = this._movida;
    this.operar(paso(this._sim));
    this._pasos = mueve ? pasos + 1 : pasos;
    this._movida = mueve ?? movida;
    return mueve !== null;
  }

  /**
   * Texto fijo de la barra (AV-A): la detención; en Pausa (I1b), qué movió el
   * último Paso y cuáles esperan; en Play, null. Los fijados no van (T33,
   * F-A): se ven accionados en el lienzo.
   */
  textoEstado(): string | null {
    const d = this._sim.detenida;
    if (d) return `Simulación detenida: ${textoAvisoSim(d)} · F5 vuelve a Editar`;
    if (!this._sim.pausada) return null;
    const m = this._movida;
    const hecho = m ? `Paso ${this._pasos}: ${m.entra ? "entró" : "cayó"} ${m.etiqueta || "sin etiqueta"}` : "Pausa";
    return `${hecho} · ${textoEsperan(pendientesDe(this._sim))}`;
  }

  /** Los avisos nuevos de la última operación, en una línea para `avisar`; null si no hay. */
  textoNuevos(): string | null {
    return this._nuevos.length > 0 ? this._nuevos.map(textoAvisoSim).join(" · ") : null;
  }

  private soltarMantenido(): void {
    const id = this._mantenido!;
    this._mantenido = null;
    this.aplicar(soltar(this._sim, id));
  }

  /** Pausa, reanudar o paso (I1a): una operación que no es un clic. Devuelve si cambió la Pausa. */
  private operar(sim: Simulacion): boolean {
    const antes = this._sim.pausada;
    this._nuevos = [];
    this._rearmo = false;
    this.aplicar(sim);
    return this._sim.pausada !== antes;
  }

  /** Toda operación empieza la cuenta de pasos de nuevo (I1b); `paso` la repone. */
  private aplicar(sim: Simulacion): void {
    this._sim = sim;
    this._pasos = 0;
    this._movida = null;
    this._nuevos.push(...sim.nuevos);
  }
}
