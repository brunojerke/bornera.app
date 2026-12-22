// El documento abierto en la app (I4a): el documento, su historial (uno solo,
// de todas las hojas) y un Editor por hoja visitada (D13 A), con la hoja que
// está a la vista. Los comandos de hoja (agregar, renombrar, borrar, mover)
// pasan por acá.
//
// - Un Editor se arma la primera vez que se ve su hoja y queda mientras la
//   hoja esté en el documento: volver a una hoja no la rearma (D13 A). Si la
//   hoja se borra, su editor se suelta; deshacer el borrado la trae de nuevo
//   (el mismo objeto) y su editor se arma otra vez al verla.
// - Todo cambio de una hoja se hace con su editor, y su editor es el de la
//   hoja a la vista: los editores que no se ven no quedan atrasados.
// - Deshacer y rehacer un paso de otra hoja cambian a esa hoja antes (D14 A,
//   ajuste 1 de I4a): el editor a la vista le pasa el paso a este objeto
//   (`Editor.otraHoja`). Los comandos de hoja los atiende este objeto: la
//   hoja que tocaron pasa a la vista si sigue en el documento; si se fue la
//   que estaba a la vista, pasa la vecina.
// - La numeración es por documento (las etiquetas en memoria del editor
//   miran todas las hojas): al cambiar de hoja o de hojas se invalidan.
// - Los avisos por documento (I4b: R2, R4, R5 y R10) salen de las etiquetas
//   del documento (`EtiquetasDocumento`), una para todos los editores; un
//   comando de hoja las rearma. El editor que pasa a la vista recalcula lo
//   que otras hojas tocaron mientras no se veía.
// - Las referencias entre hojas (I4b2) salen de `ReferenciasDocumento`, uno
//   para todos los editores; un comando de hoja lo rearma (los números de
//   hoja pueden cambiar). Si un cambio de la hoja a la vista toca componentes
//   de otra (renombrar una bobina arrastra sus contactos), los ids quedan
//   anotados para el editor de esa hoja, que los refleja al volver a verse.
// - Simular es de todo el documento (I4b): la sesión la tiene el editor a la
//   vista y, al elegir otra hoja, pasa al editor de esa hoja, que dibuja su
//   estado una vez; las hojas que no se ven no dibujan nada. En Simular se
//   puede elegir hoja, pero no agregar, renombrar, borrar ni mover.
//
// No depende de la vista ni del DOM: el Lienzo se cuelga de los avisos.

import { agregarHoja, BorrarHoja, esComandoDeHojas, motivoNombreHoja, MoverHoja, normalizarNombreHoja, RenombrarHoja } from "../core/model/comandosHoja";
import { RenumerarTodo, type Cambio, type Comando } from "../core/model/comandos";
import type { Documento, Hoja } from "../core/model/documento";
import { CambiarMeta, unaLinea, type CampoMeta } from "../core/model/meta";
import { EtiquetasDocumento } from "../core/model/etiquetasDocumento";
import { ReferenciasDocumento } from "../core/model/referenciasDocumento";
import type { Netlist } from "../core/sim/netlist";
import { Historial, type MarcaGuardado, type OpcionesHistorial } from "../core/model/historial";
import type { Renumerado } from "./armarEtiquetas";
import type { OpcionesR11 } from "./avisosHoja";
import { documentoNuevo, Editor } from "./editor";

export interface OpcionesDocumentoAbierto extends OpcionesHistorial {
  /** Cómo va R11 en reposo en los editores (los tests cambian quién programa los tramos). */
  r11?: OpcionesR11;
}

/** Lo que las pestañas muestran de una hoja. */
export interface ResumenHoja {
  nombre: string;
  componentes: number;
  cables: number;
  dibujos: number;
}

export class DocumentoAbierto {
  readonly historial: Historial;
  /** Las etiquetas de todas las hojas (I4b), para los avisos por documento. */
  readonly etiquetas: EtiquetasDocumento;
  /** Las bobinas y los contactos de todas las hojas (I4b2), para las referencias entre hojas. */
  readonly referencias: ReferenciasDocumento;
  /** Ids de componentes de una hoja con editor armado que cambió el editor de otra (I4b2). */
  private readonly pendientes = new Map<Hoja, Set<string>>();
  /** Hoja de cada componente de la netlist de la sesión (I4b): se arma la primera vez que hay un disparo. */
  private hojaDeComp: { netlist: Netlist; hojas: Map<string, number> } | null = null;
  private readonly editores = new Map<Hoja, Editor>();
  private _activa: Hoja;
  /** Cambió la hoja a la vista (elegir otra, deshacer algo de otra, agregar o borrar): el Lienzo conecta su editor. */
  alCambiarActiva: ((editor: Editor) => void) | null = null;
  /** Cambiaron las hojas (nombres, orden o cantidad): las pestañas se rearman. */
  alCambiarHojas: (() => void) | null = null;
  /** Cambió el historial por un comando de hoja (lo de los componentes lo avisa el editor). */
  alCambiarHistorial: (() => void) | null = null;

  constructor(
    readonly documento: Documento = documentoNuevo(),
    private readonly opciones: OpcionesDocumentoAbierto = {},
  ) {
    const primera = documento.hojas[0];
    if (!primera) throw new Error("El documento no tiene hojas.");
    this.historial = new Historial(documento, opciones);
    this.etiquetas = new EtiquetasDocumento(documento);
    this.referencias = new ReferenciasDocumento(documento);
    this._activa = primera;
  }

  /** La hoja a la vista. */
  get activa(): Hoja {
    return this._activa;
  }

  /** Su índice. */
  get indiceActiva(): number {
    return this.documento.hojas.indexOf(this._activa);
  }

  /** El editor de la hoja a la vista (se arma la primera vez). */
  get editor(): Editor {
    return this.editorDe(this._activa);
  }

  /** Cuántos editores hay armados (D13: uno por hoja visitada). */
  get armados(): number {
    return this.editores.size;
  }

  /** El editor de `hoja`, si ya está armado (sin armarlo). */
  armado(hoja: Hoja): Editor | undefined {
    return this.editores.get(hoja);
  }

  /** Nombre y contenido de cada hoja, en orden (para las pestañas y para preguntar antes de borrar). */
  resumen(): ResumenHoja[] {
    return this.documento.hojas.map((h) => ({ nombre: h.nombre, componentes: h.componentes.length, cables: h.cables.length, dibujos: h.dibujos?.length ?? 0 }));
  }

  /** El editor de `hoja`: el armado o uno nuevo, con el historial del documento. */
  editorDe(hoja: Hoja): Editor {
    let ed = this.editores.get(hoja);
    if (ed) return ed;
    if (!this.documento.hojas.includes(hoja)) throw new Error("La hoja no está en el documento.");
    ed = new Editor(this.documento, hoja, {
      historial: this.historial,
      r11: this.opciones.r11,
      etiquetas: this.etiquetas,
      referencias: this.referencias,
    });
    ed.otraHoja = (accion) => this.paso(accion);
    ed.alTocarOtrasHojas = (ajenos) => this.anotarPendientes(ajenos);
    // Recién armado: lee el documento como está, no tiene nada atrasado.
    this.pendientes.delete(hoja);
    this.editores.set(hoja, ed);
    return ed;
  }

  /** Los anota para los editores ya armados; uno que se arme después lee el documento como está. */
  private anotarPendientes(ajenos: ReadonlyMap<Hoja, readonly string[]>): void {
    for (const [h, ids] of ajenos) {
      if (!this.editores.has(h)) continue;
      let s = this.pendientes.get(h);
      if (!s) this.pendientes.set(h, (s = new Set()));
      for (const id of ids) s.add(id);
    }
  }

  /** En Simular no hay comandos de hoja (agregar, renombrar, borrar, mover); elegir otra, sí (I4b). */
  get bloqueado(): boolean {
    return this.simulacion !== null;
  }

  /** La sesión de Simular, de todo el documento (I4b): la tiene el editor a la vista. Null en Editar. */
  get simulacion() {
    return this.editores.get(this._activa)?.simulacion ?? null;
  }

  /** Pone a la vista la hoja `indice`, también en Simular (I4b). Devuelve si cambió. */
  elegir(indice: number): boolean {
    const h = this.documento.hojas[indice];
    if (!h || h === this._activa) return false;
    this.activar(h);
    return true;
  }

  private activar(hoja: Hoja): void {
    const viejo = this.editores.get(this._activa);
    viejo?.cancelarHerramienta();
    const sesion = viejo?.simulacion ?? null;
    this._activa = hoja;
    const ed = this.editorDe(hoja);
    // Otra hoja pudo cambiar mientras esta no se veía: la numeración es por documento.
    ed.etiquetas.invalidar();
    // Lo que otra hoja le cambió a esta (I4b2: contactos arrastrados al renombrar su bobina).
    const pendientes = this.pendientes.get(hoja);
    if (pendientes) {
      this.pendientes.delete(hoja);
      ed.reflejarDeOtraHoja(pendientes);
    }
    // Y los avisos que miran todas las hojas (I4b).
    ed.ponerAlDiaOtrasHojas();
    // Simular (I4b): la sesión pasa a esta hoja; la que deja de verse vuelve a su dibujo de Editar.
    if (sesion) {
      viejo!.salirSimulacion(true);
      ed.conectarSimulacion(sesion);
    }
    this.alCambiarActiva?.(ed);
  }

  /**
   * Las hojas (índices, en orden) con una protección disparada en la
   * simulación en curso (I4b, D-I4b-5 A): su pestaña lleva una marca fija
   * hasta que se rearma o hasta Detener. Vacío en Editar o sin disparos.
   */
  hojasConDisparo(): number[] {
    const s = this.simulacion;
    if (!s) return [];
    const disparadas: string[] = [];
    for (const [comp, e] of s.sim.protecciones) if (e === "disparada") disparadas.push(comp);
    if (disparadas.length === 0) return [];
    const netlist = s.sim.netlist;
    if (this.hojaDeComp?.netlist !== netlist) {
      // El documento no cambia en Simular: se arma una vez por sesión.
      const hojas = new Map<string, number>();
      this.documento.hojas.forEach((h, i) => {
        for (const c of h.componentes) hojas.set(c.id, i);
      });
      this.hojaDeComp = { netlist, hojas };
    }
    const salida = new Set<number>();
    for (const comp of disparadas) {
      const i = this.hojaDeComp.hojas.get(comp);
      if (i !== undefined) salida.add(i);
    }
    return [...salida].sort((a, b) => a - b);
  }

  // ── Deshacer y rehacer ───────────────────────────────────────────────────

  /** Deshace el último paso, sea de la hoja que sea: cambia a esa hoja antes. Null si no hay. */
  deshacer(): Cambio | null {
    return this.paso("deshacer");
  }

  /** Rehace el último paso deshecho, como `deshacer`. */
  rehacer(): Cambio | null {
    return this.paso("rehacer");
  }

  private paso(accion: "deshacer" | "rehacer"): Cambio | null {
    const h = this.historial;
    const comando: Comando | undefined = accion === "deshacer" ? h.siguienteDeshacer : h.siguienteRehacer;
    if (!comando) return null;
    if (comando instanceof RenumerarTodo) {
      // De todo el documento (I5d2): no cambia de hoja.
      this.editores.get(this._activa)?.cancelarHerramienta();
      const cambio = accion === "deshacer" ? h.deshacer() : h.rehacer();
      if (cambio) this.trasRenumerar(cambio);
      return cambio;
    }
    if (comando instanceof CambiarMeta) {
      // De todo el documento (T67): no cambia de hoja; se redibuja el rótulo, si hay (T68).
      const cambio = accion === "deshacer" ? h.deshacer() : h.rehacer();
      this.editor.refrescarRotulo();
      this.alCambiarHistorial?.();
      return cambio;
    }
    if (esComandoDeHojas(comando)) {
      const antes = this.indiceActiva;
      this.editores.get(this._activa)?.cancelarHerramienta();
      const cambio = accion === "deshacer" ? h.deshacer() : h.rehacer();
      if (cambio) this.trasHojas(cambio, antes);
      return cambio;
    }
    const hoja = accion === "deshacer" ? h.hojaSiguienteDeshacer : h.hojaSiguienteRehacer;
    if (hoja && hoja !== this._activa) {
      // Por el orden del historial, la hoja del paso está en el documento.
      if (!this.documento.hojas.includes(hoja)) throw new Error("El paso es de una hoja que no está en el documento.");
      this.activar(hoja);
    }
    const ed = this.editor;
    return accion === "deshacer" ? ed.deshacer() : ed.rehacer();
  }

  // ── Renumerar todo (I5d2) ────────────────────────────────────────────────

  /** El plan de «Renumerar todo» con el documento de ahora, sin tocar nada (para el diálogo). */
  planRenumerar(): Renumerado {
    return this.editor.etiquetas.renumerar();
  }

  /**
   * Hace el renumerado del plan: un paso, de todas las hojas. No en Simular,
   * en medio de un gesto ni con un tramo de cable. Devuelve si lo hizo.
   */
  renumerar(comando: RenumerarTodo): boolean {
    const ed = this.editor;
    if (this.bloqueado || ed.enGesto || ed.enTramo) return false;
    ed.cancelarHerramienta();
    this.trasRenumerar(this.historial.ejecutar(comando));
    return true;
  }

  /**
   * Después de renumerar (hecho, deshecho o rehecho): se rearman las
   * etiquetas y las referencias del documento; el editor a la vista refleja
   * sus componentes ya, y los demás editores armados, al volver a verse (como
   * los contactos arrastrados de I4b2).
   */
  private trasRenumerar(cambio: Cambio): void {
    const ids = new Set(cambio.componentes);
    this.etiquetas.rearmar();
    this.referencias.rearmar();
    for (const [h, ed] of this.editores) {
      const propios: string[] = [];
      for (const c of h.componentes) if (ids.has(c.id)) propios.push(c.id);
      if (propios.length === 0) continue;
      if (h === this._activa) ed.reflejarDeOtraHoja(propios);
      else this.anotarPendientes(new Map([[h, propios]]));
    }
    const ed = this.editor;
    ed.etiquetas.invalidar();
    ed.ponerAlDiaOtrasHojas();
    this.alCambiarHistorial?.();
  }

  // ── Datos del documento (T67) ────────────────────────────────────────────

  /**
   * Cambia un dato del documento (título, autor…): un paso, que no es de
   * ninguna hoja y redibuja solo el rótulo, si hay (T68). Igual, o en Simular, nada. Devuelve si hubo un
   * paso. Tira si el valor no se puede escribir (`motivoMeta`).
   */
  cambiarMeta(campo: CampoMeta, valor: string): boolean {
    if (this.bloqueado || valor === (this.documento.meta[campo] ?? "")) return false;
    this.historial.ejecutar(new CambiarMeta(campo, valor));
    this.editor.refrescarRotulo();
    this.alCambiarHistorial?.();
    return true;
  }

  // ── Comandos de hoja ─────────────────────────────────────────────────────

  /** Agrega una hoja «Hoja N» al final y la pone a la vista. Null si no se puede ahora (Simular). */
  agregar(): Cambio | null {
    if (this.bloqueado) return null;
    return this.ejecutarHoja(agregarHoja(this.documento));
  }

  /**
   * Renombra la hoja `indice`. Devuelve por qué no se puede (vacío,
   * repetido o en Simular), o null si se renombró o queda igual (sin paso
   * de deshacer).
   */
  renombrar(indice: number, nombre: string): string | null {
    const hoja = this.documento.hojas[indice];
    if (!hoja) return "No existe esa hoja";
    if (this.bloqueado) return "En Simular no se cambian las hojas";
    const motivo = motivoNombreHoja(this.documento, nombre, indice);
    if (motivo) return motivo;
    // Un nombre viejo con saltos se ve con espacios (T67): sin escribir, queda como estaba.
    if (unaLinea(nombre) === unaLinea(hoja.nombre) || normalizarNombreHoja(nombre) === hoja.nombre) return null;
    this.ejecutarHoja(new RenombrarHoja(indice, nombre));
    return null;
  }

  /** Borra la hoja `indice` (se deshace). No borra la única. Devuelve si la borró. */
  borrar(indice: number): boolean {
    if (this.bloqueado || this.documento.hojas.length <= 1 || !this.documento.hojas[indice]) return false;
    this.ejecutarHoja(new BorrarHoja(indice));
    return true;
  }

  /** Lleva la hoja `desde` a `hasta`. Devuelve si la movió. */
  mover(desde: number, hasta: number): boolean {
    const n = this.documento.hojas.length;
    if (this.bloqueado || desde === hasta || !this.documento.hojas[desde] || hasta < 0 || hasta >= n) return false;
    this.ejecutarHoja(new MoverHoja(desde, hasta));
    return true;
  }

  private ejecutarHoja(comando: Comando): Cambio {
    const antes = this.indiceActiva;
    this.editores.get(this._activa)?.cancelarHerramienta();
    const cambio = this.historial.ejecutar(comando);
    this.trasHojas(cambio, antes);
    return cambio;
  }

  /**
   * Después de un comando de hoja (hecho, deshecho o rehecho): suelta los
   * editores de las hojas que ya no están, pone a la vista la hoja que tocó
   * (o la vecina, si se fue la que se veía) y avisa.
   */
  private trasHojas(cambio: Cambio, indiceAntes: number): void {
    const hojas = this.documento.hojas;
    // Los avisos por documento (I4b): cambiaron las hojas, se rearman las etiquetas.
    this.etiquetas.rearmar();
    this.referencias.rearmar();
    for (const [h, ed] of this.editores) {
      if (hojas.includes(h)) continue;
      ed.desconectar();
      this.editores.delete(h);
      this.pendientes.delete(h);
    }
    let nueva = this._activa;
    if (cambio.hoja && hojas.includes(cambio.hoja)) nueva = cambio.hoja;
    else if (!hojas.includes(this._activa)) nueva = hojas[Math.min(Math.max(indiceAntes, 0), hojas.length - 1)]!;
    this.alCambiarHojas?.();
    if (nueva !== this._activa) this.activar(nueva);
    else {
      this.editor.etiquetas.invalidar();
      this.editor.ponerAlDiaOtrasHojas();
      // Su nombre, su lugar o cuántas hay (T68); las que no se ven, al volver a verse.
      this.editor.refrescarRotulo();
    }
    this.alCambiarHistorial?.();
  }

  // ── Lo del documento (archivo, copia de recuperación) ────────────────────

  get modificado(): boolean {
    return this.historial.modificado;
  }

  get cambios(): number {
    return this.historial.cambios;
  }

  get puedeDeshacer(): boolean {
    return this.historial.puedeDeshacer;
  }

  get puedeRehacer(): boolean {
    return this.historial.puedeRehacer;
  }

  tomarMarca(): MarcaGuardado {
    return this.historial.tomarMarca();
  }

  /** Da por guardado el documento y lo avisa (el editor a la vista, como hasta ahora). */
  marcarGuardado(marca: MarcaGuardado): void {
    this.editor.marcarGuardado(marca);
  }

  /** Suelta todos los editores (Abrir o Nuevo reemplazan el documento). */
  soltar(): void {
    for (const ed of this.editores.values()) ed.desconectar();
    this.editores.clear();
    this.alCambiarActiva = null;
    this.alCambiarHojas = null;
    this.alCambiarHistorial = null;
  }
}
