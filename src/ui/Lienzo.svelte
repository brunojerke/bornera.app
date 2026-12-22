<script lang="ts">
  // Lienzo central: un <canvas> que ocupa todo el espacio libre.
  // El dibujo lo hace la Vista (src/render); la navegación, el documento
  // abierto (su historial y un Editor por hoja visitada, I4a) viven en
  // src/editor. Cada hoja guarda su vista (esquina y zoom, en unidades de
  // grilla): volver a una hoja la deja como estaba; la primera visita encuadra.
  // No hay bucle: solo se redibuja cuando algo cambia.
  import { untrack } from "svelte";
  import { Vista, PASO_ZOOM } from "../render/vista";
  import { conectarNavegacion } from "../editor/navegacion";
  import { conectarHerramientas, type Herramientas } from "../editor/punteros";
  import type { DefinicionSimbolo } from "../core/symbols";
  import type { Accion } from "../editor/atajos";
  import type { HerramientaFigura } from "../editor/herramientas/dibujo";
  import { PX_POR_UNIDAD, type Punto } from "../render/camara";
  import { OPCIONES_OPTIMIZADAS, type OpcionesCapas } from "../render/capas";
  import { nivelDetalle } from "../render/detalle";
  import { Escena, type Contenido } from "../render/escena";
  import { MedidorRendimiento, type Resumen } from "../render/rendimiento";
  import { ESCENA_PRUEBA } from "../render/escenaPrueba";
  import { Editor, SIN_SELECCION, type DiagnosticoArrastre, type ResumenSeleccion, type ResumenTexto } from "../editor/editor";
  import { DocumentoAbierto, type ResumenHoja } from "../editor/documentoAbierto";
  import type { Renumerado } from "../editor/armarEtiquetas";
  import type { RenumerarTodo } from "../core/model/comandos";
  import type { Hoja, Meta } from "../core/model/documento";
  import { textoNoSimula } from "../editor/simulacion";
  import { relojDeVentana } from "./relojParpadeo";
  import { PedidoEstado, relojCuadroDe } from "./estadoPanel";
  import type { EstadoComponente } from "../editor/estadoComponente";
  import type { EstadoSesion } from "./modo";
  import { probarArrastre, type OpcionesDiagnostico } from "./diagnosticoArrastre";
  import { ARRASTRADOS_DIAGNOSTICO, DURACION_DIAGNOSTICO_MS, tablaDiagnostico } from "./diagnostico";
  import { VERSION } from "./version";
  import { marcarArranque } from "./arranque";
  import { documentoBanco, documentoBancoCables } from "../editor/banco";
  import { escenaReposo, SIMBOLOS_BANCO_CABLES } from "./escenas";
  import * as comandos from "../core/model/comandos";
  import * as cables from "../core/model/cables";
  import Rendimiento from "./Rendimiento.svelte";
  import Reglas from "./Reglas.svelte";
  import { CONFIG_POR_DEFECTO, pasoAjuste, type Configuracion } from "./configuracion";
  import { FUENTE_REGLAS, FUENTE_REGLAS_SISTEMA } from "./reglas";
  import type { EscenaDesarrollo, EstadoHojas, Modo } from "./tipos";
  import { avisoMarco, type CampoFicha, type Papel } from "./ficha";
  import type { Plano } from "../core/model/dibujos";
  import { fechaHoraLocal } from "../editor/fecha";

  let {
    zoom = $bindable(1),
    cursor = $bindable(null),
    colocando = $bindable(null),
    cableActivo = $bindable(false),
    dibujando = $bindable(null),
    textoEdicion = $bindable(null),
    pista = $bindable(null),
    puedeDeshacer = $bindable(false),
    puedeRehacer = $bindable(false),
    modificado = $bindable(false),
    meta = $bindable(null),
    plano = $bindable(null),
    cuentaAvisos = $bindable(null),
    estadoSimulacion = $bindable(null),
    sesion = $bindable(null),
    estadoComponente = $bindable(null),
    activo = $bindable(null),
    hojas = $bindable(null),
    hojasDisparadas = $bindable([]),
    propiedadesAbierto = false,
    reglas = true,
    config = CONFIG_POR_DEFECTO,
    modo = "editar",
    escena = "documento",
    rendimiento = false,
    opciones = OPCIONES_OPTIMIZADAS,
    diagnostico = { modo: "auto", sonda: false },
    onseleccion,
    onaviso,
    onquitaraviso,
    oncambiodocumento,
    onpedirtexto,
  }: {
    /** Zoom actual (1 = 100 %). Solo lectura desde afuera. */
    zoom?: number;
    /** Posición del mouse en unidades de grilla; null fuera del lienzo. */
    cursor?: Punto | null;
    /** Tipo del símbolo que se está colocando; null si no hay herramienta. Solo lectura desde afuera. */
    colocando?: string | null;
    /** La herramienta cable (W) está activa. Solo lectura desde afuera. */
    cableActivo?: boolean;
    /** La figura de la herramienta de dibujo puesta (T65); null si no hay. Solo lectura desde afuera. */
    dibujando?: HerramientaFigura | null;
    /** El texto que se escribe en Propiedades (T66); null si no hay. Solo lectura desde afuera. */
    textoEdicion?: ResumenTexto | null;
    /** Pista de la herramienta para la barra de estado; null si no hay. Solo lectura desde afuera. */
    pista?: string | null;
    /** Hay algo para deshacer o rehacer en el editor a la vista. Solo lectura desde afuera. */
    puedeDeshacer?: boolean;
    puedeRehacer?: boolean;
    /**
     * El documento (no una escena del banco) tiene cambios sin guardar. Solo
     * lectura desde afuera. Mientras se ve otra escena no cambia: el
     * documento no se puede editar desde ahí.
     */
    modificado?: boolean;
    /** Los datos del documento (T67), también para el título de la ventana: otro objeto si cambiaron. Solo lectura desde afuera. */
    meta?: Meta | null;
    /** El marco de la hoja a la vista (T68): otro objeto si cambió. Solo lectura desde afuera. */
    plano?: Plano | null;
    /**
     * Errores y avisos de las validaciones (T19) del editor a la vista; null en
     * las escenas que no se editan. Solo lectura desde afuera.
     */
    cuentaAvisos?: { errores: number; avisos: number } | null;
    /**
     * En Simular (T32, AV-A), el texto fijo de la barra: la detención o, en
     * Pausa (I1b), las bobinas que esperan; null si no hay. Los fijados se ven en el lienzo desde T33 (F-A). Solo lectura desde afuera.
     */
    estadoSimulacion?: string | null;
    /** La sesión de Simular, para los botones (I1b); null en Editar o sin editor. Solo lectura desde afuera. */
    sesion?: EstadoSesion | null;
    /**
     * En Simular (I3), el estado del único componente seleccionado para el
     * panel de propiedades; null en Editar, sin un único seleccionado o con el
     * panel plegado. Solo lectura desde afuera.
     */
    estadoComponente?: EstadoComponente | null;
    /** Editor de lo que se muestra (null en las escenas que no se editan). Solo lectura desde afuera. */
    activo?: Editor | null;
    /** Las hojas del documento para las pestañas (I4a); null en las escenas del banco. Solo lectura desde afuera. */
    hojas?: EstadoHojas | null;
    /** Las hojas (índices) con una protección disparada en Simular (I4b). Solo lectura desde afuera. */
    hojasDisparadas?: readonly number[];
    /** El panel de propiedades está desplegado (I3): solo así se calcula `estadoComponente`. */
    propiedadesAbierto?: boolean;
    /** Reglas en mm arriba y a la izquierda (I5b2, Ver › Reglas). */
    reglas?: boolean;
    /** La configuración que manda (I5d1, ya con el modo liviano): cuadrícula, ajuste, parpadeo y letra de las reglas. */
    config?: Readonly<Configuracion>;
    /** Modo de trabajo: en Simular, los atajos de edición no actúan. */
    modo?: Modo;
    /** Qué se dibuja: el documento o una escena de prueba. */
    escena?: EscenaDesarrollo;
    /** Muestra el contador de rendimiento (F3). */
    rendimiento?: boolean;
    /** Optimizaciones activas (para compararlas). */
    opciones?: Readonly<OpcionesCapas>;
    /** Diagnóstico del arrastre (menú de desarrollo). */
    diagnostico?: Readonly<DiagnosticoArrastre>;
    /** Cambió la selección o algo seleccionado. */
    onseleccion?: (resumen: ResumenSeleccion) => void;
    /** Una acción que no se pudo hacer (para la barra de estado). */
    onaviso?: (texto: string) => void;
    /** Borrar ese aviso si sigue en la barra (T44, ajuste 3: al rearmar o reponer una protección en Simular). */
    onquitaraviso?: (texto: string) => void;
    /**
     * Cambió el historial del editor del documento (un comando, deshacer,
     * rehacer, la marca de guardado) o el documento mismo (Abrir, Nuevo). Lo
     * usa el autoguardado (T23); las escenas del banco no avisan.
     */
    oncambiodocumento?: () => void;
    /** Empezó un texto (T66): el panel se abre y su campo toma el foco. */
    onpedirtexto?: () => void;
  } = $props();

  let canvas: HTMLCanvasElement;
  let vista: Vista | null = null;

  /** Sin hojas marcadas (I4b): las pestañas sin marca de disparo. */
  const SIN_MARCAS: readonly number[] = [];
  /** Las últimas hojas marcadas que se mandaron (no se reasigna si no cambian). */
  let ultimasMarcas: readonly number[] = SIN_MARCAS;
  function mismasMarcas(a: readonly number[], b: readonly number[]): boolean {
    return a.length === b.length && a.every((x, i) => x === b[i]);
  }

  // El documento abierto (I4a): cambiar a una escena de prueba y volver no
  // pierde el documento ni su historial. Abrir y Nuevo lo reemplazan por otro
  // (`reemplazarDocumento`, D19-A). Las escenas del banco (100, 500, 2000) se
  // abren en un editor aparte, que se descarta al salir: así se puede
  // seleccionar con 2000 símbolos sin tocar el documento.
  let documentoAbierto = new DocumentoAbierto();
  /** La vista de cada hoja visitada (I4a): esquina y zoom, en unidades de grilla. */
  let vistas = new WeakMap<Hoja, { x: number; y: number; zoom: number }>();
  /** El editor de lo que se muestra; null en las escenas que no se editan. */
  let editor: Editor | null = documentoAbierto.editor;
  let herramientas: Herramientas | null = null;
  /** El estado del componente del panel (I3, ajuste 1): solo desplegado, una vez por cuadro. */
  const pedidoEstado = new PedidoEstado(
    relojCuadroDe(window),
    () => editor?.estadoSeleccionado() ?? null,
    (e) => (estadoComponente = e),
  );

  function editorPara(e: EscenaDesarrollo): Editor | null {
    if (e === "documento") return documentoAbierto.editor;
    if (typeof e === "number") return new Editor(documentoBanco(e));
    if (e === "cables") return new Editor(documentoBancoCables(SIMBOLOS_BANCO_CABLES));
    if (e === "reposo" && escenaReposo.doc) return new Editor(escenaReposo.doc);
    return null;
  }

  /** Conecta el editor `ed` a la vista: herramientas, capa dinámica y avisos. */
  function conectarEditor(v: Vista, ed: Editor | null) {
    herramientas?.desconectar();
    herramientas = null;
    if (editor && editor !== ed) {
      // No pasa (Abrir, Nuevo y las escenas no andan en Simular), pero una sesión no sigue en un editor que no se ve.
      editor.desconectar();
    }
    editor = ed;
    activo = ed;
    if (ed) ed.diagnostico = { ...untrack(() => diagnostico) };
    v.dinamico = ed?.dibujarDinamico ?? null;
    colocando = null;
    cableActivo = false;
    dibujando = null;
    textoEdicion = null;
    pista = null;
    onseleccion?.(ed?.resumenSeleccion() ?? SIN_SELECCION);
    pedidoEstado.avisar();
    leerHojas();
    const historial = () => {
      puedeDeshacer = ed?.puedeDeshacer ?? false;
      puedeRehacer = ed?.puedeRehacer ?? false;
      plano = ed?.escena.plano ?? null;
      if (ed && ed.documento === documentoAbierto.documento) {
        modificado = ed.modificado;
        meta = ed.documento.meta;
        oncambiodocumento?.();
      }
    };
    historial();
    cuentaAvisos = ed?.avisos.cuenta ?? null;
    const leerSesion = () => {
      const s = ed?.simulacion ?? null;
      estadoSimulacion = s ? s.textoEstado() : null;
      sesion = s && { pausada: s.pausada, detenida: s.detenida, pendiente: s.pendiente };
      // I4b (D-I4b-5 A): las pestañas de las hojas con una protección disparada llevan una marca fija.
      const marcas = s && ed?.documento === documentoAbierto.documento ? documentoAbierto.hojasConDisparo() : SIN_MARCAS;
      if (!mismasMarcas(marcas, ultimasMarcas)) hojasDisparadas = ultimasMarcas = marcas;
    };
    leerSesion();
    /** El último aviso de Simular que se mandó a la barra (T44, ajuste 3). */
    let ultimoAvisoSim: string | null = null;
    if (!ed) return;
    ed.alCambiarAvisos = () => (cuentaAvisos = ed.avisos.cuenta);
    // Simular (T32): el texto fijo de la barra y los avisos nuevos de cada operación (AV-A).
    ed.alCambiarSimulacion = () => {
      leerSesion();
      pedidoEstado.avisar();
      const nuevos = ed.simulacion?.textoNuevos() ?? null;
      if (nuevos) {
        ultimoAvisoSim = nuevos;
        onaviso?.(nuevos);
      } else if (ultimoAvisoSim !== null && ed.simulacion?.borraAviso) {
        // T44 (ajuste 3): rearmar o reponer borra el aviso de Simular que siga a la vista.
        onquitaraviso?.(ultimoAvisoSim);
        ultimoAvisoSim = null;
      }
      herramientas?.refrescar();
    };
    ed.vista = v;
    ed.relojParpadeo = relojDeVentana(window, () => config.parpadeo);
    // I5d2: el etiquetado automático se lee al colocar o pegar.
    ed.etiquetas.automatico = () => config.etiquetado;
    ed.alCambiarHerramienta = () => {
      colocando = ed.colocar?.def.tipo ?? null;
      cableActivo = ed.cable !== null;
      dibujando = ed.dibujando?.figura ?? (ed.escribiendo ? "texto" : null);
    };
    ed.alCambiarPista = (p) => (pista = p);
    // T66: el panel muestra el texto que se escribe; al empezar, su campo toma el foco.
    ed.alCambiarTexto = (foco) => {
      textoEdicion = ed.textoEnEdicion;
      if (foco) onpedirtexto?.();
    };
    ed.alCambiarSeleccion = () => {
      onseleccion?.(ed.resumenSeleccion());
      pedidoEstado.avisar();
    };
    ed.alCambiarHistorial = historial;
    ed.alAvisar = (t) => onaviso?.(t);
    // Después de la navegación: lo que ella consume llega con defaultPrevented.
    herramientas = conectarHerramientas(canvas, {
      camara: v.camara,
      editor: ed,
      atajosActivos: () => modo === "editar",
      pasoAjuste: () => pasoAjuste(config),
    });
  }

  // Desarrollo: ejecutar comandos desde la consola. Por ejemplo:
  //   const { editor, comandos: c } = bornera;
  //   editor.ejecutar(c.colocar(editor.documento, { tipo: "contactor.bobina",
  //     x: 0, y: 0, rot: 0, espejado: false, etiqueta: "K1", params: {} }));
  //   editor.ejecutar(c.cablear(editor.documento, { desde: { tipo: "borne", comp: "c1", borne: "A1" },
  //     hasta: { tipo: "libre", x: 0, y: -6 }, codos: [] }));
  //   editor.deshacer();
  // `bornera.activo()` da el editor de lo que se muestra (el del banco, en esas escenas).
  // `bornera.editor` se lee en el momento: después de Abrir o Nuevo es el
  // editor nuevo, y no se retiene el documento viejo.
  if (import.meta.env.DEV) {
    (globalThis as Record<string, unknown>).bornera = {
      /** El editor de la hoja a la vista del documento (I4a). */
      get editor() {
        return documentoAbierto.editor;
      },
      /** El documento abierto: hojas, historial y editores (I4a). */
      get documento() {
        return documentoAbierto;
      },
      comandos,
      cables,
      activo: () => editor,
      /** La sesión de Simular del editor a la vista (T32, V-A); null en Editar. */
      simulacion: () => editor?.simulacion ?? null,
      diagnosticarArrastre,
      /** Lo que se mostró una vez por cuadro (I5b2, S13 y S14): para el humo. */
      contadoresMuestra,
    };
  }

  /**
   * Prueba automática del arrastre (diagnóstico de la alpha.2; con cables
   * desde T14a) sobre lo que se muestra (la escena de 2000 con cables).
   * Devuelve la tabla en Markdown.
   */
  export async function diagnosticarArrastre(op: OpcionesDiagnostico = {}): Promise<string> {
    const v = vista;
    const ed = editor;
    if (!v || !ed) throw new Error("No hay una escena editable a la vista.");
    ed.cancelarHerramienta();
    const { combinaciones, extras } = await probarArrastre(v, ed, op);
    const hoja = ed.hojaEditada;
    const derivaciones = hoja?.cables.filter((w) => w.desde.tipo === "cable" || w.hasta.tipo === "cable").length ?? 0;
    const nCables = ed.escena.cantidadCables;
    return tablaDiagnostico(
      {
        version: VERSION,
        navegador: navigator.userAgent,
        ancho: v.ancho,
        alto: v.alto,
        dpr: window.devicePixelRatio || 1,
        fecha: fechaHoraLocal(),
        arrastrados: Math.min(ARRASTRADOS_DIAGNOSTICO, ed.escena.cantidad),
        duracionMs: op.duracionMs ?? DURACION_DIAGNOSTICO_MS,
        escena:
          `${ed.escena.cantidad}` + (nCables > 0 ? ` + ${nCables - derivaciones} cables` : "") + (derivaciones > 0 ? ` + ${derivaciones} T` : ""),
      },
      combinaciones,
      extras,
    );
  }

  function crearContenido(e: EscenaDesarrollo, ed: Editor | null): Contenido {
    if (ed) return ed.escena;
    if (e === "simbolos") return ESCENA_PRUEBA;
    return new Escena([]);
  }

  // ── Lo que se muestra, una vez por cuadro (I5b2, §6 y ajuste 2) ───────────
  // La barra de estado (cursor y zoom) y las reglas se actualizan juntas en un
  // solo rAF por cuadro, aunque lleguen varios `pointermove`. Es solo para
  // mostrar: el cursor que usan el ajuste, el arrastre, la vista previa al
  // colocar y el cable lo reciben las herramientas en cada evento, como antes.
  let reglasUI: ReturnType<typeof Reglas> | undefined = $state();
  /** El último cursor que mandó la navegación (unidades de grilla); se muestra en el próximo cuadro. */
  let cursorEvento: Punto | null = null;
  let cuadroMuestra = 0;
  /** S14: cuántas veces se actualizó la barra de estado (cursor o zoom). */
  let actualizacionesEstado = 0;
  /** S13: ms de redibujar las reglas, acumulado, y cuántas veces se redibujaron. */
  let msReglas = 0;
  let dibujosReglas = 0;

  function pedirMuestra() {
    if (!cuadroMuestra) cuadroMuestra = requestAnimationFrame(mostrar);
  }

  function mostrar() {
    if (cuadroMuestra) cancelAnimationFrame(cuadroMuestra);
    cuadroMuestra = 0;
    const v = vista;
    if (!v) return;
    const c = v.camara;
    const ce = cursorEvento;
    const previo = untrack(() => cursor);
    let estado = false;
    if (ce !== previo && (ce === null || previo === null || ce.x !== previo.x || ce.y !== previo.y)) {
      cursor = ce;
      estado = true;
    }
    if (untrack(() => zoom) !== c.zoom) {
      zoom = c.zoom;
      estado = true;
    }
    if (estado) actualizacionesEstado++;
    const r = reglasUI;
    if (!r) return;
    const t0 = performance.now();
    if (r.mostrar(c.x, c.y, c.zoom, v.ancho, v.alto, window.devicePixelRatio || 1)) {
      msReglas += performance.now() - t0;
      dibujosReglas++;
    }
    if (ce) {
      const p = c.aPantalla(ce.x, ce.y);
      r.moverCursor(p.x, p.y);
    } else r.moverCursor(null, null);
  }

  /** Para S13 y S14 (Probar la fase Interfaz): los contadores de lo que se mostró. */
  export function contadoresMuestra(): { actualizacionesEstado: number; msReglas: number; dibujosReglas: number; reglas: boolean } {
    return { actualizacionesEstado, msReglas, dibujosReglas, reglas: reglasUI !== undefined && reglasUI !== null };
  }

  /** La vista de lo que se ve (esquina y zoom, en unidades de grilla), para volver a ella. */
  export function vistaActual(): { x: number; y: number; zoom: number } | null {
    const v = vista;
    return v ? { x: v.camara.x, y: v.camara.y, zoom: v.camara.zoom } : null;
  }

  /** Vuelve a una vista guardada con `vistaActual`. */
  export function ponerVista(g: { x: number; y: number; zoom: number }) {
    const v = vista;
    if (!v) return;
    v.camara.x = g.x;
    v.camara.y = g.y;
    v.camara.zoom = g.zoom;
    cambio();
  }

  /**
   * S13 y S14 (I5b2, docs/plan-I5b.md §16) sobre lo que se ve, en el lienzo
   * real: lo encuadra y hace `cuadros` de pan y otros tantos de zoom (la
   * mitad acercando), cada uno con `punteros` pointermove sobre el lienzo.
   * Devuelve, por cuadro, los ms de redibujar las reglas y las
   * actualizaciones de la barra de estado. No vuelve la cámara: lo hace quien
   * llama (`ponerVista`).
   */
  export async function medirMuestra(cuadros: number, punteros: number) {
    const v = vista;
    if (!v) throw new Error("No hay lienzo.");
    const cuadro = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
    // Primero, que se acomode el tamaño (sin pestañas, en una escena del banco).
    await cuadro();
    await cuadro();
    encuadrar();
    await cuadro();
    await cuadro();
    const caja = canvas.getBoundingClientRect();
    const reglasMs: number[] = [];
    const estado: number[] = [];
    let dibujos = 0;
    for (let i = 0; i < 2 * cuadros; i++) {
      const a0 = actualizacionesEstado;
      const m0 = msReglas;
      const d0 = dibujosReglas;
      if (i < cuadros) {
        // Pan: ida y vuelta, en diagonal.
        const ida = i % 40 < 20 ? 1 : -1;
        v.camara.desplazar(7 * ida, 4 * ida);
      } else {
        const f = i - cuadros < cuadros / 2 ? 1.03 : 1 / 1.03;
        v.camara.zoomEn(v.camara.zoom * f, v.ancho / 2, v.alto / 2);
      }
      cambio();
      for (let k = 0; k < punteros; k++) {
        canvas.dispatchEvent(
          new PointerEvent("pointermove", {
            clientX: caja.left + 20 + ((i * 7 + k * 31) % Math.max(1, caja.width - 40)),
            clientY: caja.top + 20 + ((i * 5 + k * 17) % Math.max(1, caja.height - 40)),
            pointerId: 1,
            pointerType: "mouse",
            isPrimary: true,
            bubbles: true,
          }),
        );
      }
      await cuadro();
      reglasMs.push(msReglas - m0);
      estado.push(actualizacionesEstado - a0);
      dibujos += dibujosReglas - d0;
    }
    return {
      reglas: reglasMs,
      estado,
      dibujos,
      ancho: v.ancho,
      alto: v.alto,
      componentes: editor?.escena.cantidad ?? 0,
      cables: editor?.escena.cantidadCables ?? 0,
    };
  }

  // Al mostrar u ocultar las reglas cambia el tamaño del lienzo; al volver, se dibujan de nuevo.
  $effect(() => {
    if (reglasUI) untrack(pedirMuestra);
  });

  function cambio() {
    if (!vista) return;
    vista.invalidar();
    pedirMuestra();
    // La cámara se movió con el mouse quieto: la herramienta cable vuelve a mirar qué hay bajo el cursor.
    herramientas?.refrescar();
  }

  /** Botones de la barra: lo mismo que Ctrl+Z y Ctrl+Y (no en medio de un gesto). */
  export function deshacer() {
    if (modo === "editar") editor?.accion("deshacer");
  }

  export function rehacer() {
    if (modo === "editar") editor?.accion("rehacer");
  }

  /** Barra de íconos y menú Editar (I5b1): lo mismo que la tecla (Ctrl+X, Supr, R…), solo en Editar. */
  export function accionEditor(a: Accion) {
    if (modo === "editar") editor?.accion(a);
  }

  /** Botón de la paleta: lo mismo que W. */
  export function alternarCable() {
    if (modo === "editar") editor?.accion("cable");
  }

  /**
   * F5 o «Simular» (T32, D4-A): entra a Simular con el editor a la vista. Con
   * errores no entra y devuelve el texto para la barra; si entra, null. En
   * las escenas sin editor no hay nada que simular: entra sin sesión. Con
   * `pausada` entra en Pausa (I1b, D9 A).
   */
  export function entrarSimulacion(pausada = false): string | null {
    const errores = editor?.entrarSimulacion(undefined, { pausada }) ?? null;
    return errores ? textoNoSimula(errores, editor?.documento) : null;
  }

  /** Pausa, vuelta a Play y Paso (I1b), en la sesión a la vista. */
  export function pausarSimulacion() {
    editor?.pausarSimulacion();
  }

  export function reanudarSimulacion() {
    editor?.reanudarSimulacion();
  }

  export function pasoSimulacion() {
    editor?.pasoSimulacion();
  }

  /** Vuelve a Editar: la sesión se descarta, también con algo apretado. */
  export function salirSimulacion() {
    editor?.salirSimulacion();
  }

  /** Hay un gesto del puntero en curso en el editor a la vista (F5 no cambia de modo). */
  export function enGesto(): boolean {
    return editor?.enGesto ?? false;
  }

  /**
   * La copia de recuperación espera (T23, D1): un gesto, la previa de pegar
   * o de colocar, o un tramo de cable en curso en el editor a la vista. Las
   * previas siguen al mouse: una pausa ahí se nota.
   */
  export function ocupadoParaCopia(): boolean {
    const ed = editor;
    return !!ed && (ed.enGesto || ed.pegando !== null || ed.colocar !== null || ed.enTramo);
  }

  export function acercar() {
    if (vista?.zoomAlCentro(PASO_ZOOM)) cambio();
  }

  export function alejar() {
    if (vista?.zoomAlCentro(1 / PASO_ZOOM)) cambio();
  }

  /** Empieza a colocar un símbolo desde un pointerdown en la paleta. */
  export function iniciarColocar(def: DefinicionSimbolo, e: PointerEvent) {
    herramientas?.desdePaleta(def, e);
  }

  export function encuadrar() {
    if (!vista) return;
    vista.encuadrar(vista.contenido?.caja ?? null);
    cambio();
  }

  /**
   * El editor de la hoja a la vista del documento, aunque se esté viendo una
   * escena del banco (lo guarda el cierre, D14-A). Comparte el historial con
   * los de las otras hojas: su marca y sus cambios son del documento (I4a).
   */
  export function editorDelDocumento(): Editor {
    return documentoAbierto.editor;
  }

  // ── Hojas (I4a) ──────────────────────────────────────────────────────────

  /** Lee las hojas para las pestañas; null fuera del documento. */
  function leerHojas() {
    hojas =
      untrack(() => escena) === "documento"
        ? { nombres: documentoAbierto.documento.hojas.map((h) => h.nombre), activa: documentoAbierto.indiceActiva }
        : null;
  }

  /** Se cuelga de los avisos del documento abierto. */
  function conectarDocumento(da: DocumentoAbierto) {
    da.alCambiarActiva = (ed) => mostrarHoja(ed);
    da.alCambiarHojas = leerHojas;
    // Un comando de hoja: los botones de deshacer, la marca de cambios y la copia de recuperación.
    da.alCambiarHistorial = () => {
      if (editor && editor.documento === da.documento) editor.alCambiarHistorial?.();
    };
  }
  conectarDocumento(documentoAbierto);

  /** Guarda la vista de la hoja que se está viendo (si es del documento). */
  function guardarVista() {
    const v = vista;
    const h = editor?.hojaEditada;
    if (!v || !h || editor?.documento !== documentoAbierto.documento) return;
    vistas.set(h, { x: v.camara.x, y: v.camara.y, zoom: v.camara.zoom });
  }

  /** La hoja a la vista del documento cambió: se ve con su vista guardada, o encuadrada la primera vez. */
  function mostrarHoja(ed: Editor) {
    leerHojas();
    const v = vista;
    if (!v || untrack(() => escena) !== "documento") return;
    guardarVista();
    v.contenido = ed.escena;
    conectarEditor(v, ed);
    const g = ed.hojaEditada && vistas.get(ed.hojaEditada);
    if (g) {
      v.camara.x = g.x;
      v.camara.y = g.y;
      v.camara.zoom = g.zoom;
      cambio();
    } else encuadrar();
  }

  /**
   * Pestañas y Ctrl+AvPág / Ctrl+RePág: pone a la vista la hoja `i`. También
   * en Simular (I4b): la sesión pasa a esa hoja con su estado.
   */
  export function elegirHoja(i: number): boolean {
    return escena === "documento" && documentoAbierto.elegir(i);
  }

  /** «+»: agrega una hoja al final y la pone a la vista. */
  export function agregarHoja(): boolean {
    return modo === "editar" && escena === "documento" && documentoAbierto.agregar() !== null;
  }

  /** Renombra la hoja `i`: por qué no se puede, o null si se renombró (o quedó igual). */
  export function renombrarHoja(i: number, nombre: string): string | null {
    if (modo !== "editar" || escena !== "documento") return "En Simular no se cambian las hojas";
    return documentoAbierto.renombrar(i, nombre);
  }

  /** Cambia un dato del documento o el nombre de la hoja `hoja` (T67). Devuelve si quedó. */
  export function cambiarDato(campo: CampoFicha, valor: string, hoja: number): boolean {
    if (campo === "hoja") return renombrarHoja(hoja, valor) === null;
    return modo === "editar" && escena === "documento" && documentoAbierto.cambiarMeta(campo, valor);
  }

  /** Pone el marco en la hoja a la vista, centrado, o lo saca (T68); avisa si lo dibujado no entra. */
  export function cambiarMarco(papel: Papel | null) {
    if (modo !== "editar" || escena !== "documento" || !editor) return;
    editor.cambiarMarco(papel);
    if (papel && editor.escena.noEntraEnMarco()) onaviso?.(avisoMarco(papel));
  }

  /** Borra la hoja `i` (quien llama ya preguntó, si hacía falta). */
  export function borrarHoja(i: number): boolean {
    return modo === "editar" && escena === "documento" && documentoAbierto.borrar(i);
  }

  /** Lleva la hoja `desde` a `hasta`. */
  export function moverHoja(desde: number, hasta: number): boolean {
    return modo === "editar" && escena === "documento" && documentoAbierto.mover(desde, hasta);
  }

  /**
   * «Renumerar todo» (I5d2): el plan de todo el documento, para el diálogo.
   * Null si no se puede ahora (Simular, las escenas, un gesto o un tramo).
   */
  export function planRenumerar(): Renumerado | null {
    if (modo !== "editar" || escena !== "documento" || documentoAbierto.bloqueado) return null;
    const ed = documentoAbierto.editor;
    if (ed.enGesto || ed.enTramo) return null;
    return documentoAbierto.planRenumerar();
  }

  /** Hace el renumerado del plan (quien llama ya preguntó). */
  export function renumerar(comando: RenumerarTodo): boolean {
    return modo === "editar" && escena === "documento" && documentoAbierto.renumerar(comando);
  }

  /** Nombre y contenido de la hoja `i` (para preguntar antes de borrarla); null si no existe. */
  export function resumenHoja(i: number): ResumenHoja | null {
    return documentoAbierto.resumen()[i] ?? null;
  }


  /** Quienes esperan el próximo cuadro dibujado (ver `reemplazarDocumento`). */
  let esperasCuadro: (() => void)[] = [];

  /**
   * Abrir y Nuevo (D19-A): el documento pasa a ser `da`, con su historial,
   * en su primera hoja. Si se está viendo el documento, se conecta su editor
   * (lo que desconecta al anterior), se sueltan los editores del documento
   * anterior y se dibuja encuadrado. La promesa se cumple con el
   * primer cuadro dibujado después del cambio ("Abierto en N ms").
   */
  export function reemplazarDocumento(da: DocumentoAbierto): Promise<void> {
    const anterior = documentoAbierto;
    documentoAbierto = da;
    vistas = new WeakMap();
    conectarDocumento(da);
    const ed = da.editor;
    const v = vista;
    if (!v || escena !== "documento") {
      // No debería pasar: Abrir y Nuevo no andan en el banco. Al volver al
      // documento, `editorPara` ya da el editor nuevo.
      anterior.soltar();
      modificado = ed.modificado;
      meta = ed.documento.meta;
      oncambiodocumento?.();
      return Promise.resolve();
    }
    const cuadro = new Promise<void>((r) => esperasCuadro.push(r));
    v.contenido = ed.escena;
    conectarEditor(v, ed);
    anterior.soltar();
    encuadrar();
    return cuadro;
  }

  // ── Contador de rendimiento ──────────────────────────────────────────────
  // Se actualiza 4 veces por segundo mientras haya cuadros o queden cuadros
  // lentos en la ventana de 5 s, y una última vez cuando ya no hay ninguno de
  // los dos (FPS y lentos en 0). Sin cuadros recientes, sin timer.

  const medidor = new MedidorRendimiento();
  let resumen = $state<Resumen>(medidor.resumen(0));
  let memoriaCache = $state(0);
  let temporizador = 0;

  function actualizarResumen() {
    temporizador = 0;
    resumen = medidor.resumen(performance.now());
    memoriaCache = vista?.memoriaCache ?? 0;
    if (rendimiento && (resumen.fps > 0 || resumen.lentos > 0)) programarResumen();
  }

  function programarResumen() {
    if (!temporizador) temporizador = window.setTimeout(actualizarResumen, 250);
  }

  const detalle = $derived.by(() => {
    if (!opciones.nivelDetalle) return "completo (forzado)";
    const d = nivelDetalle(PX_POR_UNIDAD * zoom);
    return d.textos ? "completo" : "sin textos ni bornes";
  });

  $effect(() => {
    if (rendimiento) untrack(actualizarResumen);
  });

  // Cuadrícula de la configuración (I5d1): si cambia, se rehace la capa estática (los mosaicos la tienen).
  $effect(() => {
    const base = config.pasoCuadricula;
    const visible = config.cuadricula;
    vista?.ponerGrilla(base, visible);
  });

  // ── Vista ────────────────────────────────────────────────────────────────

  $effect(() => {
    const e = untrack(() => escena);
    const ed = editorPara(e);
    const v = new Vista(canvas, crearContenido(e, ed));
    vista = v;
    untrack(() => v.ponerGrilla(config.pasoCuadricula, config.cuadricula));
    v.alDibujar = (m) => {
      medidor.registrar(performance.now(), m);
      marcarArranque(m); // P2 (T37): una sola vez, en el primer cuadro nítido
      // Mismo cuadro: reglas al día con un cambio de tamaño, dpr o tema.
      mostrar();
      if (rendimiento) programarResumen();
      if (esperasCuadro.length > 0) {
        const esperas = esperasCuadro;
        esperasCuadro = [];
        for (const cumplir of esperas) cumplir();
      }
    };
    const desconectar = conectarNavegacion(canvas, {
      camara: v.camara,
      alCambiar: cambio,
      alEncuadrar: encuadrar,
      alMoverCursor: (p) => {
        cursorEvento = p;
        pedirMuestra();
      },
    });
    untrack(() => conectarEditor(v, ed));
    return () => {
      herramientas?.desconectar();
      herramientas = null;
      desconectar();
      editor?.desconectar();
      pedidoEstado.soltar();
      if (cuadroMuestra) cancelAnimationFrame(cuadroMuestra);
      cuadroMuestra = 0;
      v.destruir();
      vista = null;
      clearTimeout(temporizador);
      temporizador = 0;
    };
  });

  // Cambio de escena: la nueva se dibuja encuadrada.
  let escenaActual: EscenaDesarrollo | null = null;
  $effect(() => {
    const e = escena;
    untrack(() => {
      if (!vista || e === escenaActual) return;
      const primera = escenaActual === null;
      escenaActual = e;
      if (primera) return; // la Vista ya se creó con esta escena
      // Desconectar las herramientas termina la que estaba (Colocar) sin colocar.
      const ed = editorPara(e);
      vista.contenido = crearContenido(e, ed);
      conectarEditor(vista, ed);
      encuadrar();
    });
  });

  // Al pasar a Simular se termina la herramienta activa (Cable, Colocar, Línea o
  // Rectángulo), sin cambiar el documento: lo que esté en curso se descarta.
  $effect(() => {
    if (modo === "simular") untrack(() => editor?.cancelarHerramienta());
  });

  // I3 (ajuste 1): el estado del panel se pide solo con el panel desplegado.
  $effect(() => {
    const abierto = propiedadesAbierto;
    untrack(() => (pedidoEstado.abierto = abierto));
  });

  $effect(() => {
    const o = { ...opciones };
    untrack(() => {
      if (vista) vista.opciones = o;
    });
  });

  $effect(() => {
    const d = { ...diagnostico };
    untrack(() => {
      if (editor) editor.diagnostico = d;
      vista?.invalidar();
    });
  });
</script>

<div class="lienzo" class:con-reglas={reglas}>
  {#if reglas}
    <Reglas bind:this={reglasUI} fuente={config.letra === "plex" ? FUENTE_REGLAS : FUENTE_REGLAS_SISTEMA} />
  {/if}
  <div class="area">
    <canvas bind:this={canvas} aria-label="Lienzo del circuito"></canvas>
    {#if rendimiento}
      <Rendimiento {resumen} {memoriaCache} {detalle} sonda={diagnostico.sonda} />
    {/if}
  </div>
</div>

<style>
  .lienzo {
    flex: 1;
    min-width: 0;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: minmax(0, 1fr);
    background: var(--lienzo);
  }

  /* Con reglas (I5b2): esquina y regla de arriba, regla de la izquierda y el lienzo. */
  .lienzo.con-reglas {
    grid-template-columns: 16px minmax(0, 1fr);
    grid-template-rows: 16px minmax(0, 1fr);
  }

  .area {
    position: relative;
    min-width: 0;
    min-height: 0;
  }

  .con-reglas .area {
    grid-row: 2;
    grid-column: 2;
  }

  /* Posición absoluta: el tamaño del canvas no empuja el layout. */
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    display: block;
    /* La rueda y los gestos los maneja la navegación, no el navegador. */
    touch-action: none;
  }
</style>
