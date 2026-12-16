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
// - Reloj (T57, D-TM-1 A; docs/plan-T57.md): con un `RelojSesion`, el tiempo
//   de la simulación sale de la hora (`base + floor(ahora − inicio)`, sin
//   sumar). Un solo turno, al próximo vencimiento del motor; al vencer avanza
//   hasta la hora y avisa una vez (`alVencer`). Sin cuenta, ningún turno. Cada
//   operación se pone al día antes (un vencimiento del mismo ms va primero).
//   Pausa y detenida congelan; Reanudar sigue desde ahí. Con la ventana
//   oculta (D-T57-1 A) los atrasados vencen en orden, hasta `topeTurno` ms de
//   trabajo por turno (ajuste 1); el resto, en turnos de 0 ms, y un aviso al
//   final. Paso, en Pausa y sin bobinas esperando, salta al vencimiento.
// - Falta de fase (T60, docs/plan-T60.md): la cuenta de 10 s de un motor es
//   un vencimiento más del motor (`proximo`): el mismo turno, la misma Pausa y
//   el mismo Paso («Paso 3: disparó F1»). Sin cuenta que se vea (D-T60-2 A):
//   el aviso «Falta de fase en M1: dispara en 10 s» y después el del disparo.
//
// Sin DOM: el reloj se recibe y se prueba en Node con `RelojSimulado`.

import type { Documento, Hoja } from "../core/model/documento";
import { listaY, textoAviso, type Aviso } from "../core/model/validaciones";
import {
  accionDe,
  avanzar,
  enclavados,
  entrarSimulacion,
  paso,
  pausar,
  proteccionDe,
  proximo,
  pulsables,
  pulsar,
  reanudar,
  sensores,
  soltar,
  temporizadores,
  textoAvisoSim,
  tocar,
  type AvisoSim,
  type OpcionesSimulacion,
  type Simulacion,
  type Toque,
} from "../core/sim/motor";

/** La cuenta de un KT (T59): su bobina y los ms que le faltan según la hora. */
export interface CuentaSesion {
  readonly comp: string;
  readonly restante: number;
}

const SIN_CUENTAS: readonly CuentaSesion[] = [];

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

/** El reloj de la sesión (T57): el de la ventana (`relojDeVentana`, el del parpadeo) o `RelojSimulado`. */
export interface RelojSesion {
  /** La hora, en ms. */
  ahora(): number;
  programar(f: () => void, ms: number): unknown;
  cancelar(t: unknown): void;
}

/** Trabajo máximo de un turno al ponerse al día (ajuste 1 de T57), en ms. */
export const TOPE_TURNO_MS = 50;

/**
 * «venció KT1» o «vencieron KT1 y KT2»: los KT de `sim.vencidos`, sin repetir; desde T60, también lo que disparó
 * la falta de fase de un motor («disparó F1», o «venció la falta de M1» si no quedó a quién), unidos con «y»;
 * null si nada.
 */
function textoVencidos(sim: Simulacion): string | null {
  const partes: string[] = [];
  if (sim.vencidos.length > 0) {
    const kts = temporizadores(sim.netlist);
    const nombres = [...new Set(sim.vencidos.map((i) => kts[i]!.etiqueta || "sin etiqueta"))];
    partes.push(`${nombres.length === 1 ? "venció" : "vencieron"} ${listaY(nombres)}`);
  }
  if (sim.faltasVencidas.length > 0) {
    const disparadas = [...new Set(sim.nuevos.flatMap((a) => (a.tipo === "disparo_falta" ? [a.etiqueta || "sin etiqueta"] : [])))];
    const motores = [...new Set(sim.faltasVencidas.map((i) => sim.netlist.motores[i]!.etiqueta || "sin etiqueta"))];
    partes.push(disparadas.length > 0 ? `${disparadas.length === 1 ? "disparó" : "dispararon"} ${listaY(disparadas)}` : `venció la falta de ${listaY(motores)}`);
  }
  return partes.length === 0 ? null : partes.join(" y ");
}

export type EntradaSesion ={ readonly ok: true; readonly sesion: SesionSimulacion } | { readonly ok: false; readonly errores: readonly Aviso[] };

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
  /** Lo que hizo el último Paso («entró K1», «venció KT1»); null si ninguno. */
  private _hecho: string | null = null;

  // Reloj (T57). Sin reloj, el tiempo no corre (bancos y tests del motor).
  private reloj: RelojSesion | null;
  private turno: unknown = null;
  /** La simulación para la que está programado `turno` (o nada): sin cambio, no se reprograma. */
  private programada: Simulacion | null = null;
  /** La hora en que el tiempo de la simulación valía `base`; null congelado (Pausa, detenida o sin reloj). */
  private inicio: number | null = null;
  private base = 0;
  /** Se está poniendo al día en varios turnos (ajuste 1): los avisos se juntan y se avisa al final. */
  private alDiaEnCurso = false;
  /** Lo que falta para avisar de un vencimiento al terminar de ponerse al día. */
  private vencioAlDia = false;
  /** Trabajo máximo de un turno al ponerse al día (ms); los tests lo bajan a 0 para un vencimiento por turno. */
  topeTurno = TOPE_TURNO_MS;
  /** Vencieron KT sin una operación (un turno del reloj): el editor a la vista redibuja (T57). */
  alVencer: (() => void) | null = null;

  private constructor(sim: Simulacion, reloj: RelojSesion | null) {
    this._sim = sim;
    this._pulsables = pulsables(sim.netlist);
    this._enclavados = enclavados(sim.netlist);
    this._nuevos = [...sim.nuevos];
    this.reloj = reloj;
    this.reprogramar(true);
  }

  /**
   * Entra a Simular con `hoja` (D4-A): con errores no entra y los devuelve.
   * Es la entrada de F5 y la que mide S1 (S-A); `marcar` como en `entrarSimulacion`.
   * Con `opciones.pausada` entra en Pausa (I1a, D9 A). Con `reloj` (T57) el tiempo corre desde 0.
   */
  static entrar(hoja: Hoja, opciones: OpcionesSimulacion = {}, marcar?: () => void, reloj: RelojSesion | null = null): EntradaSesion {
    const r = entrarSimulacion(hoja, opciones, marcar);
    return r.ok ? { ok: true, sesion: new SesionSimulacion(r.sim, reloj) } : { ok: false, errores: r.errores };
  }

  /** Termina (salir de Simular, T57): sin turno ni reloj; el tiempo no corre más. */
  terminar(): void {
    if (this.reloj && this.turno !== null) this.reloj.cancelar(this.turno);
    this.turno = null;
    this.reloj = null;
    this.inicio = null;
    this.programada = null;
    this.alDiaEnCurso = false;
    this.alVencer = null;
  }

  /** La ventana vuelve a verse (D-T57-1 A): lo atrasado se procesa ya, sin esperar el turno demorado. */
  despertar(): void {
    const r = this.reloj;
    if (!r || this.turno === null) return;
    r.cancelar(this.turno);
    this.turno = r.programar(this.alTurno, 0);
  }

  /** El tiempo de la simulación según la hora (ms enteros); congelado, el de la simulación. */
  private tiempoReloj(): number {
    if (this.inicio === null || !this.reloj) return this._sim.tiempo;
    return Math.max(this._sim.tiempo, this.base + Math.floor(this.reloj.ahora() - this.inicio));
  }

  /**
   * Antes de una operación: vence todo lo atrasado y lleva el tiempo a la
   * hora, sin tope (D-TM-1: el clic avanza antes). Devuelve si venció algo.
   */
  private ponerAlDia(): boolean {
    const hasta = this.tiempoReloj();
    if (hasta === this._sim.tiempo) return false;
    const s = avanzar(this._sim, hasta);
    this._sim = s;
    this._nuevos.push(...s.nuevos);
    return s.vencidos.length > 0 || s.faltasVencidas.length > 0;
  }

  /** El turno del reloj: vence lo que toca, con tope por turno (ajuste 1), y avisa una vez al terminar. */
  private readonly alTurno = (): void => {
    this.turno = null;
    const r = this.reloj;
    if (!r || this.inicio === null) return;
    if (!this.alDiaEnCurso) {
      this._nuevos = [];
      this._rearmo = false;
    }
    const desde = r.ahora();
    const hasta = this.tiempoReloj();
    let s = this._sim;
    for (let t = proximo(s); t !== null && t <= hasta; t = proximo(s)) {
      s = avanzar(s, t);
      this._nuevos.push(...s.nuevos);
      this.vencioAlDia = true;
      if (r.ahora() - desde >= this.topeTurno) break;
    }
    const falta = proximo(s);
    if (falta !== null && falta <= hasta) {
      // Queda atraso: sigue en otro turno, sin avisar (un solo redibujo al final).
      this._sim = s;
      this.alDiaEnCurso = true;
      this.programada = s;
      this.turno = r.programar(this.alTurno, 0);
      return;
    }
    if (!s.detenida && hasta > s.tiempo) s = avanzar(s, hasta);
    this._sim = s;
    this._pasos = 0;
    this._hecho = null;
    this.alDiaEnCurso = false;
    const vencio = this.vencioAlDia;
    this.vencioAlDia = false;
    this.reprogramar(true);
    if (vencio) this.alVencer?.();
  };

  /**
   * Después de cada operación: el turno al próximo vencimiento, o ninguno.
   * Congelado (Pausa o detenida), sin turno; al seguir, el tiempo parte del
   * de la simulación. Sin cambios en la simulación, no toca nada.
   */
  private reprogramar(forzar = false): void {
    const r = this.reloj;
    if (!r || (!forzar && this._sim === this.programada)) return;
    this.programada = this._sim;
    if (this.turno !== null) r.cancelar(this.turno);
    this.turno = null;
    this.alDiaEnCurso = false;
    this.vencioAlDia = false;
    if (this._sim.pausada || this._sim.detenida) {
      this.inicio = null;
      return;
    }
    if (this.inicio === null) {
      this.base = this._sim.tiempo;
      this.inicio = r.ahora();
    }
    const t = proximo(this._sim);
    if (t === null) return;
    // Lo que falta, redondeado hacia arriba: el turno no llega antes de hora (si llega, reprograma).
    this.turno = r.programar(this.alTurno, Math.max(0, Math.ceil(t - this.base - (r.ahora() - this.inicio))));
  }

  /** Una operación (clic, Pausa, Paso): antes se pone al día y después reprograma. Devuelve si cambió algo. */
  private operacion(hacer: () => boolean): boolean {
    if (!this.alDiaEnCurso) this._nuevos = [];
    this.alDiaEnCurso = false;
    this.vencioAlDia = false;
    this._rearmo = false;
    const alDia = this.ponerAlDia();
    const hecho = hacer();
    this.reprogramar();
    return hecho || alDia;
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

  /** Las cuentas corren (T59): hay reloj y no está en Pausa ni detenida. */
  get corre(): boolean {
    return this.inicio !== null && this.reloj !== null;
  }

  /** El tiempo de la simulación según la hora (T59, ms); congelado, el de la simulación. Solo lee. */
  get tiempoAhora(): number {
    return this.tiempoReloj();
  }

  /**
   * Las cuentas de los KT (T59): id de la bobina y ms restantes según la hora
   * (congelados en Pausa); vacío sin cuentas o detenida. Solo lee: no vence nada.
   */
  cuentas(): readonly CuentaSesion[] {
    const s = this._sim;
    if (s.detenida || s.vencen.length === 0) return SIN_CUENTAS;
    const kts = temporizadores(s.netlist);
    const t = this.tiempoReloj();
    const r: CuentaSesion[] = [];
    for (let i = 0; i < s.vencen.length; i++) {
      const v = s.vencen[i]!;
      if (v >= 0) r.push({ comp: kts[i]!.comp, restante: v - t });
    }
    return r;
  }

  /** En Pausa un Paso movería algo: bobinas esperando (I1a) o, sin ellas, una cuenta (T57). */
  get pendiente(): boolean {
    return this._sim.enCurso !== null || (this._sim.pausada && proximo(this._sim) !== null);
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
    return this.operacion(() => {
      const accion = accionDe(this._sim, id, toque);
      if (accion === null) return false;
      if (this._mantenido !== null) this.soltarMantenido();
      this._rearmo = accion === "rearmar" || accion === "reponer";
      this.aplicar(tocar(this._sim, id, toque));
      return true;
    });
  }

  /**
   * El botón del mouse se aprieta sobre el componente `id`. Un pulsador fijado
   * se suelta (otro clic, con Mayús o sin ella); si no, con Mayús se fija y
   * sin ella se mantiene hasta `soltarBoton`. Un enclavado (selector, seta)
   * se fija con o sin Mayús (T36). Devuelve si algo cambió:
   * detenida, o si `id` no es un pulsador, no hace nada.
   */
  presionar(id: string, mayus: boolean): boolean {
    return this.operacion(() => {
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
    });
  }

  /** Se soltó el botón del mouse (en cualquier lado): vuelve el mantenido. Devuelve si había uno (o venció algo, T57). */
  soltarBoton(): boolean {
    return this.operacion(() => {
      if (this._mantenido === null) return false;
      this.soltarMantenido();
      return true;
    });
  }

  /** La ventana perdió el foco (M-A): se suelta el mantenido y los fijados siguen. */
  perderVentana(): boolean {
    return this.soltarBoton();
  }

  /** Pasa a Pausa (I1a): el reloj se congela (T57). Devuelve si cambió algo: detenida, o ya en Pausa, no hace nada. */
  pausar(): boolean {
    return this.operacion(() => this.operar(pausar(this._sim)));
  }

  /** Sale de Pausa (I1a): se mueven las bobinas que faltan y el reloj sigue desde donde quedó (T57). Devuelve si cambió algo: detenida, o sin Pausa, no hace nada. */
  reanudar(): boolean {
    return this.operacion(() => this.operar(reanudar(this._sim)));
  }

  /**
   * Un Paso (I1a): se mueve una bobina; lo apretado sigue apretado. Sin
   * bobinas esperando y con una cuenta (T56, D-T56-2 B), salta al próximo
   * vencimiento y lo dice (T57). Devuelve si cambió algo: si no, no hace nada.
   */
  paso(): boolean {
    return this.operacion(() => {
      const mueve = pendientesDe(this._sim)[0] ?? null;
      const pasos = this._pasos;
      const hecho = this._hecho;
      this.operar(paso(this._sim));
      const vencio = mueve === null ? textoVencidos(this._sim) : null;
      const movio = mueve !== null || vencio !== null;
      this._pasos = movio ? pasos + 1 : pasos;
      this._hecho = mueve ? `${mueve.entra ? "entró" : "cayó"} ${mueve.etiqueta || "sin etiqueta"}` : (vencio ?? hecho);
      return movio;
    });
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
    const hecho = this._hecho ? `Paso ${this._pasos}: ${this._hecho}` : "Pausa";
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
    this.aplicar(sim);
    return this._sim.pausada !== antes;
  }

  /** Toda operación empieza la cuenta de pasos de nuevo (I1b); `paso` la repone. */
  private aplicar(sim: Simulacion): void {
    this._sim = sim;
    this._pasos = 0;
    this._hecho = null;
    this._nuevos.push(...sim.nuevos);
  }
}
