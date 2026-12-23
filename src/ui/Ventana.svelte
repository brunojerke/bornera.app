<script lang="ts">
  // Esqueleto de la ventana: menú, barra de íconos, paleta, lienzo, propiedades y estado.
  import "./tema.css";
  import { aplicarApariencia } from "./tema";
  import { almacenConfig, COPIAS, efectiva, esAtajoConfiguracion, guardarConfig, leerConfig, MARCA_CONFIG, type Configuracion } from "./configuracion";
  import DialogoConfiguracion from "./DialogoConfiguracion.svelte";
  import MenuPrincipal from "./MenuPrincipal.svelte";
  import BarraSuperior from "./BarraSuperior.svelte";
  import type { IdOpcion } from "./menu";
  import type { Accion } from "../editor/atajos";
  import type { HerramientaFigura } from "../editor/herramientas/dibujo";
  import Paleta from "./Paleta.svelte";
  import Lienzo from "./Lienzo.svelte";
  import PanelPropiedades from "./PanelPropiedades.svelte";
  import BarraEstado from "./BarraEstado.svelte";
  import type { EscenaDesarrollo, EstadoHojas, Modo } from "./tipos";
  import { escenaReposo, esAtajoBanco, siguienteEscenaBanco } from "./escenas";
  import type { Punto } from "../render/camara";
  import { OPCIONES_OPTIMIZADAS, type OpcionesCapas } from "../render/capas";
  import { SIN_SELECCION, type DiagnosticoArrastre, type ResumenSeleccion, type ResumenTexto } from "../editor/editor";
  import { abrirAlSeleccionar, DURACION_AVISO_MS } from "./propiedades";
  import type { EstadoComponente } from "../editor/estadoComponente";
  import { atajoSimulacion, botonesSimulacion, esAtajoModo, f5CambiaModo, otroModo, type EstadoSesion } from "./modo";
  import { hayModal } from "../editor/punteros";
  import type { Editor } from "../editor/editor";
  import { DocumentoAbierto } from "../editor/documentoAbierto";
  import PestanasHojas from "./PestanasHojas.svelte";
  import DialogoBorrarHoja from "./DialogoBorrarHoja.svelte";
  import DialogoRenumerar from "./DialogoRenumerar.svelte";
  import { AVISO_RENUMERAR_NADA, textoRenumerarRepetida } from "../editor/armarEtiquetas";
  import type { RenumerarTodo } from "../core/model/comandos";
  import type { Plano } from "../core/model/dibujos";
  import type { Meta } from "../core/model/documento";
  import { atajoHoja, hojaVacia, hojaVecina, textoContenidoHoja } from "./hojas";
  import { esCampoEditable } from "../editor/navegacion";
  import { onMount, tick, untrack } from "svelte";
  import { invoke, isTauri } from "@tauri-apps/api/core";
  import { getCurrentWindow } from "@tauri-apps/api/window";
  import DialogoDiagnostico from "./DialogoDiagnostico.svelte";
  import DialogoArchivo from "./DialogoArchivo.svelte";
  import DialogoSinGuardar from "./DialogoSinGuardar.svelte";
  import DialogoProbar from "./DialogoProbar.svelte";
  import type { MuestrasS13 } from "./faseInterfaz";
  import { medirCopia as correrMedirCopia, motor } from "./medirCopia";
  import { Autoguardado, avisoFallo } from "./autoguardado";
  import { abrirBase, almacenIndexedDB, candadosWebLocks, idInstancia, motivoFallo, type AlmacenCopias } from "./respaldo";
  import { textoCopias } from "./listaCopias";
  import DialogoRecuperar from "./DialogoRecuperar.svelte";
  import {
    abrirCopia,
    AVISO_DESCARTADA,
    avisoRecuperado,
    copiasParaOfrecer,
    filaRecuperar,
    type CopiaOfrecida,
    type FilaRecuperar,
  } from "./recuperar";
  import type { ProblemaArchivo } from "../core/io";
  import {
    atajoArchivo,
    atajoArchivoActua,
    esTeclaRecarga,
    lineasProblemas,
    nombreDocumento,
    OperacionesArchivo,
    TITULOS,
    tituloVentana,
    type AccionArchivo,
    type RespuestaSinGuardar,
  } from "./archivo";
  import { archivosNavegador, archivosTauri } from "./archivos";
  import { esWindows, Recientes } from "./recientes";
  import { ES_PRERELEASE, VERSION } from "./version";

  /** Corre dentro de Tauri (el escritorio); si no, es el navegador (`npm run dev` y el humo). */
  const enEscritorio = isTauri();
  // Configuración de la PC (I5d1): se lee una vez al arrancar y se aplica antes
  // de que el lienzo lea los colores. `configEf` es la que manda (con el modo liviano).
  const t0Config = performance.now();
  const configInicial = leerConfig(almacenConfig());
  let config = $state<Configuracion>(configInicial);
  const configEf = $derived(efectiva(config));
  aplicarApariencia(efectiva(configInicial));
  // Lo que tardó leer y aplicar la configuración al arrancar (plan-I5d §8: ≤ 1 ms).
  performance.mark(MARCA_CONFIG, { detail: { ms: performance.now() - t0Config } });
  $effect(() => aplicarApariencia(configEf));
  let configAbierta = $state(false);

  function cambiarConfig(c: Configuracion) {
    const copiaAntes = config.copia;
    config = c;
    guardarConfig(almacenConfig(), c);
    if (c.copia !== copiaAntes) autoguardado?.cambiarIntervalos();
  }

  let modo = $state<Modo>("editar");
  let paletaAbierta = $state(true);
  let propiedadesAbierto = $state(false);
  /** S13 (I5b2) muestra las reglas aunque estén ocultas; lo demás, Ver › Reglas (en la configuración desde I5d1). */
  let reglasForzadas = $state(false);
  const reglasVisibles = $derived(reglasForzadas || configEf.reglas);
  /** En Simular (I3), el estado del componente del panel; lo da el lienzo. */
  let estadoComponente = $state<EstadoComponente | null>(null);
  /** El usuario plegó el panel con el botón: no se vuelve a abrir solo. */
  let propiedadesPlegadoPorUsuario = false;
  let seleccion = $state<ResumenSeleccion>(SIN_SELECCION);
  let zoom = $state(1);
  let cursor = $state<Punto | null>(null);
  /** Tipo del símbolo que se está colocando (para resaltarlo en la paleta). */
  let colocando = $state<string | null>(null);
  /** La herramienta cable está activa (para resaltar su botón en la paleta). */
  let cableActivo = $state(false);
  /** La herramienta Línea o Rectángulo puesta (T65), para marcar su botón. */
  let dibujando = $state<HerramientaFigura | null>(null);
  /** El texto que se escribe en Propiedades (T66); null si no hay. */
  let textoEdicion = $state<ResumenTexto | null>(null);
  /** Pista de la herramienta para la barra de estado. */
  let pista = $state<string | null>(null);
  let puedeDeshacer = $state(false);
  let puedeRehacer = $state(false);
  /** El documento tiene cambios sin guardar (T15a). */
  let modificado = $state(false);
  /** Los datos del documento (T67): el título va en el de la ventana si no hay archivo actual. */
  let meta = $state.raw<Meta | null>(null);
  /** El marco de la hoja a la vista (T68). */
  let plano = $state.raw<Plano | null>(null);
  const tituloDocumento = $derived(meta?.titulo ?? "");
  /** Errores y avisos de las validaciones (T19) del editor a la vista; null en las escenas que no se editan. */
  let cuentaAvisos = $state.raw<{ errores: number; avisos: number } | null>(null);
  /** En Simular (T32), la detención para la barra o, en Pausa (I1b), las que esperan; null si no hay (los fijados se ven en el lienzo, T33). */
  let estadoSimulacion = $state<string | null>(null);
  /** La sesión de Simular, para los botones (I1b); null en Editar o sin editor. */
  let sesion = $state.raw<EstadoSesion | null>(null);
  /** Nombre del archivo actual; null en un documento que nunca se guardó. */
  let archivoActual = $state<string | null>(null);
  /** Diálogo de archivo abierto ("No se puede guardar"…); null si no hay. */
  let dialogoArchivo = $state.raw<{ titulo: string; problemas: readonly ProblemaArchivo[] } | null>(null);
  /** Diálogo de cambios sin guardar abierto (D13-A); null si no hay. */
  let sinGuardar = $state.raw<{ nombre: string; pasaAV2: boolean; responder: (r: RespuestaSinGuardar) => void } | null>(null);

  function responderSinGuardar(r: RespuestaSinGuardar) {
    const s = sinGuardar;
    sinGuardar = null;
    s?.responder(r);
  }
  /** Aviso de la barra de estado (una acción que no se pudo hacer); se borra solo. */
  let aviso = $state<string | null>(null);
  let temporizadorAviso = 0;

  function avisar(texto: string) {
    aviso = texto;
    clearTimeout(temporizadorAviso);
    temporizadorAviso = window.setTimeout(() => (aviso = null), DURACION_AVISO_MS);
  }
  /** Borra el aviso de la barra si todavía es `texto` (T44, ajuste 3); si ya es otro, lo deja. */
  function quitarAviso(texto: string) {
    if (aviso !== texto) return;
    aviso = null;
    clearTimeout(temporizadorAviso);
  }
  let lienzo: ReturnType<typeof Lienzo>;
  let panel: ReturnType<typeof PanelPropiedades> | undefined = $state();
  /** Editor de lo que muestra el lienzo: a él van las ediciones del panel. */
  let editorActivo = $state.raw<Editor | null>(null);

  // ── Hojas (I4a) ──────────────────────────────────────────────────────────
  /** Las pestañas: nombres y la hoja a la vista; null en las escenas del banco. */
  let hojas = $state.raw<EstadoHojas | null>(null);
  /** Las hojas con una protección disparada en Simular (I4b): su pestaña lleva una marca fija. */
  let hojasDisparadas = $state.raw<readonly number[]>([]);
  /** El diálogo de borrar una hoja con componentes; null si no hay. */
  let borrandoHoja = $state.raw<{ indice: number; nombre: string; contenido: string } | null>(null);

  /** Antes de cambiar de hoja: lo que se esté escribiendo en el panel o en una pestaña queda (o se descarta). */
  function soltarCampos() {
    panel?.confirmar();
    const activo = document.activeElement;
    if (esCampoEditable(activo)) (activo as HTMLElement).blur();
  }

  function elegirHoja(i: number) {
    soltarCampos();
    lienzo.elegirHoja(i);
  }

  function agregarHoja() {
    soltarCampos();
    lienzo.agregarHoja();
  }

  function moverHoja(desde: number, hasta: number) {
    panel?.confirmar();
    lienzo.moverHoja(desde, hasta);
  }

  /** Borrar: una hoja vacía se borra sin preguntar; con componentes, cables o dibujos, el diálogo (las dos se deshacen). */
  function pedirBorrarHoja(i: number) {
    const r = lienzo.resumenHoja(i);
    if (!r || modo !== "editar") return;
    panel?.confirmar();
    if (hojaVacia(r)) lienzo.borrarHoja(i);
    else borrandoHoja = { indice: i, nombre: r.nombre.trim() === "" ? "(sin nombre)" : r.nombre, contenido: textoContenidoHoja(r) };
  }

  function responderBorrarHoja(borrar: boolean) {
    const b = borrandoHoja;
    borrandoHoja = null;
    if (b && borrar) lienzo.borrarHoja(b.indice);
  }

  // ── Renumerar todo (I5d2, docs/plan-I5d.md §6) ───────────────────────────
  /** El renumerado que espera respuesta del diálogo (el documento no cambia mientras está abierto: es modal). */
  let renumerando = $state.raw<{ comando: RenumerarTodo; titulares: number; contactos: number } | null>(null);

  /** Herramientas › Renumerar todo: con una etiqueta repetida o sin nada que cambiar, avisa; si no, pregunta. */
  function pedirRenumerar() {
    panel?.confirmar();
    const r = lienzo.planRenumerar();
    if (!r) return;
    if (r.plan.repetida !== null) avisar(textoRenumerarRepetida(r.plan.repetida));
    else if (!r.comando) avisar(AVISO_RENUMERAR_NADA);
    else renumerando = { comando: r.comando, titulares: r.plan.titulares, contactos: r.plan.contactos };
  }

  function responderRenumerar(si: boolean) {
    const r = renumerando;
    renumerando = null;
    if (r && si) lienzo.renumerar(r.comando);
  }

  /** Los avisos dicen el tiempo: en desarrollo y en las prereleases (D20). */
  const MEDIR = import.meta.env.DEV || ES_PRERELEASE;

  // ── Archivo (T15a) ───────────────────────────────────────────────────────
  // En el escritorio, diálogos nativos y escritura segura; en el navegador,
  // descargas y <input type="file">.
  // Abrir reciente (T24): solo en el escritorio, en `localStorage` (por
  // origen: `tauri dev` y la app compilada tienen listas separadas).
  const recientes = enEscritorio ? new Recientes(() => window.localStorage, esWindows(navigator.userAgent)) : null;
  /** Las rutas de Abrir reciente; null en el navegador (no se muestra el menú). */
  let listaRecientes = $state.raw<string[] | null>(recientes?.lista() ?? null);

  const operaciones = new OperacionesArchivo({
    archivos: enEscritorio ? archivosTauri : archivosNavegador,
    recientes: recientes && {
      agregar: (ruta) => (listaRecientes = recientes.agregar(ruta)),
      quitar: (ruta) => (listaRecientes = recientes.quitar(ruta)),
    },
    // Lo que se ve: el documento o una escena del banco (D17). Las escenas
    // sin editor ("símbolos" y "vacía") no se guardan.
    mostrado: () => (editorActivo ? { editor: editorActivo, esDocumento: escena === "documento" } : null),
    // Abrir y Nuevo: solo en Editar y viendo el documento (D17).
    reemplazable: () => (puedeAbrir ? editorActivo : null),
    documento: () => lienzo.editorDelDocumento(),
    reemplazar: (documento, opciones) => lienzo.reemplazarDocumento(new DocumentoAbierto(documento, opciones)),
    preguntarSinGuardar: (nombre, pasaAV2) =>
      new Promise((responder) => {
        sinGuardar?.responder("cancelar");
        sinGuardar = { nombre, pasaAV2, responder };
      }),
    confirmarPanel: () => panel?.confirmar(),
    mostrarProblemas: (titulo, problemas) => (dialogoArchivo = { titulo, problemas }),
    avisar,
    ahora: () => performance.now(),
    medir: MEDIR,
  });
  // El nombre del título: el archivo actual o, después de Recuperar, el original de la copia (T23).
  operaciones.alCambiar = () => (archivoActual = operaciones.nombreVisible);

  function accionArchivo(a: AccionArchivo) {
    // En Simular solo se exporta (T32, ajuste 3): Guardar, Guardar como, Abrir y Nuevo no andan.
    if (modo === "simular" && a !== "exportar") return;
    if (a === "guardar") void operaciones.guardar();
    else if (a === "guardarComo") void operaciones.guardar(true);
    else if (a === "exportar") void operaciones.exportar();
    else if (a === "abrir") void operaciones.abrir();
    else void operaciones.nuevo();
  }

  // Título de la ventana (D18-B): nombre y marca de cambios. En el escritorio,
  // por setTitle (el título de la ventana no sigue a document.title).
  $effect(() => {
    const titulo = tituloVentana({ archivo: archivoActual, titulo: tituloDocumento, modificado });
    document.title = titulo;
    if (enEscritorio) getCurrentWindow().setTitle(titulo).catch((e) => console.warn("No se pudo poner el título de la ventana", e));
  });

  // ── Copia de recuperación (T23) ──────────────────────────────────────────
  // Cada instancia tiene su id y toma su candado de Web Locks para siempre
  // (D2d-B). La base se abre al montar; si no abre, un aviso y la app sigue.
  // Solo se copia el editor del documento (ver autoguardado.ts).
  const idPropio = idInstancia();
  const candados = candadosWebLocks();
  candados?.tomarPropio(idPropio);
  let almacenCopias: AlmacenCopias | null = null;
  let autoguardado: Autoguardado | null = null;
  /** Por qué no abrió IndexedDB; null si abrió (o todavía no se sabe). */
  let falloCopias: string | null = null;

  onMount(() => {
    let montado = true;
    abrirBase()
      .then((base) => {
        if (!montado) {
          base.close();
          return;
        }
        const almacen = almacenIndexedDB(base);
        const ag = new Autoguardado({
          id: idPropio,
          almacen,
          editor: () => lienzo.editorDelDocumento(),
          archivo: () => {
            // Después de Recuperar, el original de la copia (T23): una copia de la copia lo conserva.
            const a = operaciones.archivoActual ?? operaciones.sugerido;
            return a ? { nombre: a.nombre, ruta: a.ruta } : null;
          },
          version: VERSION,
          // D1: gestos, previas, tramo de cable, y mientras corre «Probar» o una medición.
          ocupado: () => (lienzo?.ocupadoParaCopia() ?? false) || (prueba?.corriendo ?? false),
          avisar,
          ahora: () => performance.now(),
          programar: (f, ms) => window.setTimeout(f, ms),
          cancelar: (t) => clearTimeout(t as number),
          // I5d1: los dos relojes de la configuración (por defecto, 10 s / 60 s).
          intervalos: () => COPIAS[config.copia],
        });
        // Otra versión de Bornera quiere subir la base: se la deja y esta instancia no copia más.
        base.onversionchange = () => {
          base.close();
          ag.apagar(avisoFallo(new Error("otra versión de Bornera cambió la base")));
        };
        almacenCopias = almacen;
        autoguardado = ag;
        ag.alCambiarEstado = revisarAdoptada;
        ag.alCambiar();
        // D2c-A: las copias sin dueño, con su candado retenido mientras se decide.
        void copiasParaOfrecer(almacen, candados, idPropio)
          .then((ofrecidas) => {
            if (montado) recuperables = ofrecidas;
            else for (const o of ofrecidas) o.soltar();
          })
          .catch((e) => console.warn("No se pudieron leer las copias de recuperación", e))
          .finally(() => {
            if (montado) recuperacionResuelta = true;
            // Desarrollo (humo): ya se decidió si hay diálogo, sin esperar un tiempo fijo.
            const global = (globalThis as Record<string, unknown>).bornera as Record<string, unknown> | undefined;
            if (import.meta.env.DEV && global) global.recuperacionLista = true;
          });
        if (import.meta.env.DEV) {
          const global = (globalThis as Record<string, unknown>).bornera as Record<string, unknown> | undefined;
          if (global) Object.assign(global, { autoguardado: ag, respaldo: almacen, idInstancia: idPropio });
        }
      })
      .catch((e) => {
        falloCopias = motivoFallo(e);
        avisar(avisoFallo(e));
        if (montado) recuperacionResuelta = true;
      });
    return () => {
      montado = false;
    };
  });

  /** Menú de desarrollo › «Copias de recuperación» (T23, etapa 1: S2 y S3 a mano). */
  async function verCopias() {
    if (prueba?.corriendo || avisoProbar) return;
    const titulo = "Copias de recuperación";
    prueba = { titulo, corriendo: true, texto: "Leyendo las copias…" };
    try {
      const texto = await textoCopias({
        idPropio,
        almacen: almacenCopias,
        fallo: falloCopias,
        candados,
        estado: autoguardado?.estado ?? null,
        version: VERSION,
        motor: motor(),
        fecha: new Date().toLocaleString("es-AR", { dateStyle: "short", timeStyle: "medium" }),
      });
      prueba = { titulo, corriendo: false, texto };
    } catch (e) {
      prueba = { titulo, corriendo: false, texto: `No se pudieron leer las copias: ${e instanceof Error ? e.message : String(e)}` };
    }
  }

  // ── Recuperar al arrancar (T23, D2c-A) ───────────────────────────────────
  /** Las copias sin dueño que ofrece el diálogo, con su candado retenido; vacío: sin diálogo. */
  let recuperables = $state.raw<CopiaOfrecida[]>([]);
  /** La copia que no abrió: sus problemas y su texto (si hay), para exportarlo tal cual. */
  let copiaRota = $state.raw<{ ofrecida: CopiaOfrecida; lineas: string[]; texto: string | null } | null>(null);
  let recuperando = $state(false);
  /**
   * La copia ajena recuperada: se borra (y se suelta su candado) cuando la
   * copia propia queda escrita o el documento se guarda. Hasta entonces, si
   * Bornera se corta, se vuelve a ofrecer.
   */
  let adoptada: CopiaOfrecida | null = null;

  // ── El archivo del argumento (T25, doble clic en un `.brn`) ────────────────
  // Primero se resuelve la recuperación: se leen las copias y, si hay, se
  // espera a que se cierre su diálogo. Después se abre el archivo. Si en el
  // diálogo se recuperó una copia, Abrir pregunta antes por sus cambios
  // (D2-A). Si IndexedDB no abrió, se abre igual.
  /** La ruta que dio Rust, una sola vez; null cuando ya se usó (o en el navegador). */
  let rutaInicial: Promise<string | null> | null = enEscritorio
    ? invoke<string | null>("archivo_inicial").catch((e) => {
        console.warn("No se pudo leer el archivo del argumento", e);
        return null;
      })
    : null;
  /** Ya se sabe si hay copias para ofrecer (o IndexedDB no abrió). */
  let recuperacionResuelta = $state(false);
  $effect(() => {
    if (!recuperacionResuelta || recuperables.length > 0 || recuperando) return;
    const pedida = rutaInicial;
    if (!pedida) return;
    rutaInicial = null;
    void pedida.then((ruta) => {
      if (ruta) void operaciones.abrirArgumento(ruta);
    });
  });

  const filasRecuperar = $derived.by((): FilaRecuperar[] => {
    const ahora = new Date();
    return recuperables.map((o) => filaRecuperar(o.registro, ahora));
  });

  function revisarAdoptada() {
    const a = adoptada;
    const ag = autoguardado;
    if (!a || !ag || !almacenCopias) return;
    if (!ag.estado.hayCopia && lienzo.editorDelDocumento().modificado) return;
    adoptada = null;
    almacenCopias
      .borrar(a.registro.id)
      .catch((e) => console.warn("No se pudo borrar la copia recuperada", e))
      .finally(() => a.soltar());
  }

  /** Cierra el diálogo; las copias que quedan se ofrecen en el próximo arranque. */
  function cerrarRecuperar() {
    for (const o of recuperables) o.soltar();
    recuperables = [];
    copiaRota = null;
  }

  async function recuperarCopia(id: string) {
    const o = recuperables.find((x) => x.registro.id === id);
    if (!o || !almacenCopias || recuperando) return;
    recuperando = true;
    try {
      const abierta = await abrirCopia(almacenCopias, id);
      if (!abierta.ok) {
        copiaRota = { ofrecida: o, lineas: lineasProblemas(abierta.problemas), texto: abierta.texto };
        return;
      }
      const inicio = performance.now();
      const recuperado = await operaciones.recuperar(abierta.documento, o.registro.archivo);
      if (!recuperado) {
        avisar("No se pudo recuperar ahora: hay otra operación en curso");
        return;
      }
      // Las demás quedan para el próximo arranque.
      for (const x of recuperables) if (x !== o) x.soltar();
      recuperables = [];
      copiaRota = null;
      adoptada = o;
      autoguardado?.copiarPronto();
      if (abierta.avisos.length > 0) dialogoArchivo = { titulo: TITULOS.seAbrioConAvisos, problemas: abierta.avisos };
      await recuperado.cuadro;
      avisar(avisoRecuperado(MEDIR ? Math.round(performance.now() - inicio) : null));
    } finally {
      recuperando = false;
    }
  }

  async function descartarCopia(id: string) {
    const o = recuperables.find((x) => x.registro.id === id);
    if (!o || !almacenCopias || recuperando) return;
    recuperando = true;
    try {
      await almacenCopias.borrar(id);
      o.soltar();
      recuperables = recuperables.filter((x) => x !== o);
      if (copiaRota?.ofrecida === o) copiaRota = null;
      avisar(AVISO_DESCARTADA);
    } catch (e) {
      avisar(avisoFallo(e));
    } finally {
      recuperando = false;
    }
  }

  async function exportarCopia(id: string) {
    const r = copiaRota;
    if (!r || r.ofrecida.registro.id !== id || r.texto === null || recuperando) return;
    recuperando = true;
    try {
      await operaciones.exportarTexto(r.texto, filaRecuperar(r.ofrecida.registro).nombre);
    } finally {
      recuperando = false;
    }
  }

  /** La ventana se está cerrando (ya se respondió el diálogo): `beforeunload` no pregunta otra vez. */
  let cerrando = false;

  // Cerrar la ventana con cambios (D14-A), solo en el escritorio. El cierre se
  // frena siempre y, si se puede cerrar, se destruye la ventana desde acá:
  // así la marca `cerrando` dura solo lo que dura el cierre.
  onMount(() => {
    if (!enEscritorio) return;
    const ventana = getCurrentWindow();
    let quitar: (() => void) | null = null;
    let montado = true;
    void ventana
      .onCloseRequested(async (e) => {
        e.preventDefault();
        if (!(await operaciones.antesDeCerrar())) return;
        // Se cierra bien (sin cambios, guardado o «No guardar»): la copia propia se borra (D2e, hasta 1 s).
        await autoguardado?.cerrar();
        cerrando = true;
        try {
          await ventana.destroy();
        } catch (err) {
          cerrando = false;
          avisar(`No se pudo cerrar la ventana: ${err instanceof Error ? err.message : String(err)}`);
        }
      })
      .then((q) => (montado ? (quitar = q) : q()));
    return () => {
      montado = false;
      quitar?.();
    };
  });

  // Lo que muestra el lienzo (el documento, salvo que se elija una escena de
  // prueba), contador de rendimiento y optimizaciones.
  let escena = $state<EscenaDesarrollo>("documento");
  /** Abrir y Nuevo andan: en Editar y viendo el documento (D17: no en Simular ni en el banco). */
  const puedeAbrir = $derived(modo === "editar" && escena === "documento");
  let rendimiento = $state(false);
  let opciones = $state<OpcionesCapas>({ ...OPCIONES_OPTIMIZADAS });
  let diagnostico = $state<DiagnosticoArrastre>({ modo: "auto", sonda: false });

  /** Prueba automática del arrastre o «Probar la fase 3b»: estado del diálogo (null: cerrado). */
  let prueba = $state<{ titulo: string; corriendo: boolean; texto: string } | null>(null);

  async function probarArrastre() {
    // Cambia de escena: no en Simular (T32).
    if (prueba?.corriendo || modo === "simular") return;
    const titulo = "Diagnóstico del arrastre";
    prueba = { titulo, corriendo: true, texto: "Abriendo la escena de 2000 con cables…" };
    try {
      // Desde T14a, la prueba de aceptación es con 40 cableados.
      escena = "cables";
      await tick();
      // Dos cuadros: la escena nueva ya está conectada y dibujada.
      for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
      const tabla = await lienzo.diagnosticarArrastre({
        progreso: (t) => {
          if (prueba) prueba.texto = `Midiendo: ${t}…`;
        },
      });
      prueba = { titulo, corriendo: false, texto: tabla };
    } catch (e) {
      prueba = { titulo, corriendo: false, texto: `La prueba falló: ${e instanceof Error ? e.message : String(e)}` };
    }
  }

  /** Aviso de cambios sin guardar antes de «Probar la fase 3b» (D3-A); null si no hay. */
  let avisoProbar = $state.raw<{ titulo: string; nombre: string; responder: (probar: boolean) => void } | null>(null);

  function responderProbar(probar: boolean) {
    const a = avisoProbar;
    avisoProbar = null;
    a?.responder(probar);
  }

  /**
   * «Probar la fase 3b» (cierre 3b, etapa 4): los escenarios del banco de la
   * checklist de la netbook, en un editor y un lienzo aparte. No toca la hoja
   * ni la escena a la vista; con cambios sin guardar, avisa antes.
   */
  const probarFase3b = () => probarFase("Probar la fase 3b", (p, progreso) => p.probarFase3b(progreso));
  /**
   * «Probar la fase 4» (C1): lo mismo más F1, F2 y F3 con la escena de 2000 +
   * cables, armada aparte. F2 y F3 no usan Guardar ni Abrir: no tocan
   * recientes, título ni «modificado».
   */
  const probarFase4 = () => probarFase("Probar la fase 4", (p, progreso) => p.probarFase4(progreso));
  /** «Probar la fase 5» (T31): lo de la fase 4 más S1–S5 (escena de mando 2000 y la de F1–F3), armado aparte. */
  const probarFase5 = () => probarFase("Probar la fase 5", (p, progreso) => p.probarFase5(progreso));
  /** «Probar la fase 6» (T37): lo de la fase 5 más S6 (escena de potencia 2000) y P2 (arranque). */
  const probarFase6 = () => probarFase("Probar la fase 6", (p, progreso) => p.probarFase6(progreso));
  /** «Probar la fase 6b» (T47): lo de la fase 6 más S7 y S8 (solo el motor, escena de potencia 2000). */
  const probarFase6b = () => probarFase("Probar la fase 6b", (p, progreso) => p.probarFase6b(progreso));
  /** «Probar la fase Interfaz» (I1b): lo de la fase 6b más S9 (un Paso con dibujo en la cadena de 100) y S10 (el parpadeo de un disparo, I2). */
  const probarInterfaz = () => probarFase("Probar la fase Interfaz", (p, progreso) => p.probarInterfaz(progreso, medirS13));
  /** «Probar la escena G» (tarea del banco): G1 a G9, después de la última corrida de la fase Interfaz. */
  const probarG = () => probarFase("Probar la escena G", (p, progreso) => p.probarG(progreso));

  /**
   * S13 y S14 (I5b2): en el lienzo real, con las reglas a la vista, la escena
   * de 2000 + cables como la del menú de desarrollo. Al terminar vuelven la
   * escena, la vista de la hoja y Ver › Reglas como estaban (sin guardarlo).
   */
  async function medirS13(cuadros: number, punteros: number): Promise<MuestrasS13> {
    const escenaPrevia = escena;
    const vistaPrevia = lienzo.vistaActual();
    reglasForzadas = true;
    escena = "cables";
    await tick();
    try {
      return await lienzo.medirMuestra(cuadros, punteros);
    } finally {
      escena = escenaPrevia;
      reglasForzadas = false;
      await tick();
      // Las pestañas vuelven y el lienzo cambia de tamaño (la cámara se acomoda): la vista, después.
      for (let i = 0; i < 2; i++) await new Promise<void>((r) => requestAnimationFrame(() => r()));
      if (vistaPrevia) lienzo.ponerVista(vistaPrevia);
    }
  }

  // Las pruebas van en un trozo aparte (probar.ts): baja entero acá, antes de la
  // primera escena y del calentamiento. Si no baja, sale «La prueba falló».
  async function probarFase(titulo: string, correr: (p: typeof import("./probar"), progreso: (t: string) => void) => Promise<string>) {
    // No en Simular (T32, paso 5).
    if (prueba?.corriendo || avisoProbar || modo === "simular") return;
    if (modificado) {
      const nombre = nombreDocumento(archivoActual, tituloDocumento);
      const probar = await new Promise<boolean>((responder) => (avisoProbar = { titulo, nombre, responder }));
      if (!probar) return;
    }
    panel?.confirmar();
    prueba = { titulo, corriendo: true, texto: "Preparando las escenas…" };
    try {
      const tabla = await correr(await import("./probar"), (t) => {
        if (prueba) prueba.texto = `${titulo}: ${t}…`;
      });
      prueba = { titulo, corriendo: false, texto: tabla };
    } catch (e) {
      prueba = { titulo, corriendo: false, texto: `La prueba falló: ${e instanceof Error ? e.message : String(e)}` };
    }
  }

  /**
   * «Medir la copia (F1)» (T23, etapa 1a): la parte síncrona de la copia de
   * recuperación con la escena de 2000 + cables, armada aparte. No toca la
   * hoja ni su copia, así que no avisa de cambios sin guardar.
   */
  async function medirCopia() {
    if (prueba?.corriendo || avisoProbar) return;
    const titulo = "Medir la copia (F1)";
    prueba = { titulo, corriendo: true, texto: "Medir la copia: preparando…" };
    try {
      const texto = await correrMedirCopia((t) => {
        if (prueba) prueba.texto = `Medir la copia: ${t}…`;
      });
      prueba = { titulo, corriendo: false, texto };
    } catch (e) {
      prueba = { titulo, corriendo: false, texto: `La prueba falló: ${e instanceof Error ? e.message : String(e)}` };
    }
  }

  // «Medir reposo (R12)» (T54, docs/plan-T54.md): pone la escena X en la ventana
  // real y da su editor; Play y Detener los toca el trozo, como una persona. Lo
  // maneja `p2-arranque.ps1 -Caso reposo`. Lo mínimo: no agranda el JS de arranque.
  async function medirReposo() {
    (await import("./medirReposo")).instalarReposo(async (e, doc) => {
      escenaReposo.doc = doc;
      escena = e;
      await tick();
      return editorActivo;
    });
  }

  /** Empezó un texto (T66, aj. 1): Propiedades se abre aunque esté plegado, y su campo toma el foco. */
  async function pedirTexto() {
    propiedadesAbierto = true;
    await tick();
    panel?.enfocarTexto();
  }

  function alCambiarSeleccion(r: ResumenSeleccion) {
    if (abrirAlSeleccionar(seleccion.cantidad, r.cantidad, propiedadesPlegadoPorUsuario, modo === "simular")) propiedadesAbierto = true;
    seleccion = r;
  }

  // Antes de cambiar de modo o de escena, el panel confirma lo que se esté
  // escribiendo. F5 y Ctrl+Shift+B llaman a `confirmar` antes de cambiar; los
  // botones ya lo hacen al sacarle el foco al campo. Esto es la red de
  // seguridad (por ejemplo, si un WebView no le saca el foco al hacer clic):
  // el borrador recuerda su editor y su componente, y confirmar de más no hace nada.
  $effect(() => {
    void modo;
    void escena;
    untrack(() => panel?.confirmar());
  });

  /**
   * Cambia de modo (F5 o los botones). Entrar a Simular (T32, D4-A) arma la
   * sesión del editor a la vista: con errores avisa cuáles y queda en Editar.
   * Salir la descarta, también con algo apretado; el documento queda igual.
   * Con `pausada` entra en Pausa (I1b, D9 A).
   */
  function cambiarModo(m: Modo, pausada = false) {
    if (m === modo) return;
    panel?.confirmar();
    if (m === "simular") {
      const noEntra = lienzo.entrarSimulacion(pausada);
      if (noEntra) {
        avisar(noEntra);
        return;
      }
    } else lienzo.salirSimulacion();
    modo = m;
  }

  const botones = $derived(botonesSimulacion(modo, sesion, editorActivo !== null));

  /** Play: entra a Simular o sale de Pausa; ya en Play no hace nada. */
  function play() {
    if (modo === "editar") cambiarModo("simular");
    else if (botones.pausa.marcado) lienzo.reanudarSimulacion();
  }

  /** Pausa (botón y F6): entra en Pausa, pasa a Pausa o vuelve a Play (D-I1b-2 A). */
  function pausa() {
    if (!botones.pausa.activo) return;
    if (modo === "editar") cambiarModo("simular", true);
    else if (botones.pausa.marcado) lienzo.reanudarSimulacion();
    else lienzo.pausarSimulacion();
  }

  /** Paso (botón y F8): solo en Pausa, con bobinas esperando o una cuenta (T57: salta al vencimiento). */
  function paso() {
    if (botones.paso.activo) lienzo.pasoSimulacion();
  }

  // ── Menú y barra de íconos (I5b1, docs/plan-I5b.md §2 y §3) ──────────────
  /** Las pestañas: Proyecto › Renombrar hoja empieza a escribir en la de la hoja a la vista. */
  let pestanas: ReturnType<typeof PestanasHojas> | undefined = $state();
  /** Se edita algo: en Editar y con un editor (no en las escenas sin editor). */
  const editando = $derived(modo === "editar" && editorActivo !== null);

  /** Si una acción del editor (Editar en el menú y la barra) anda ahora. El editor igual decide al hacerla. */
  function accionHabilitada(a: Accion): boolean {
    if (!editando) return false;
    switch (a) {
      case "deshacer":
        return puedeDeshacer;
      case "rehacer":
        return puedeRehacer;
      case "rotar":
      case "rotarAntihorario":
      case "espejar":
        return seleccion.cantidad > 0 || colocando !== null;
      case "cortar":
      case "copiar":
      case "duplicar":
      case "borrar":
      case "borrarAtras":
        return seleccion.cantidad > 0;
      case "pegar":
      case "cable":
      case "linea":
      case "rectangulo":
      case "texto":
      case "seleccionarTodo":
        return true;
    }
  }

  /** Si una opción del menú anda ahora; si no, queda gris (y el teclado la saltea). */
  function opcionHabilitada(id: IdOpcion): boolean {
    if (id.startsWith("reciente:")) return puedeAbrir;
    switch (id) {
      case "nuevo":
      case "abrir":
        return puedeAbrir;
      case "guardar":
      case "guardarComo":
        return editando;
      case "exportar":
        return editorActivo !== null;
      case "acercar":
      case "alejar":
      case "encuadrar":
      case "verComponentes":
      case "verPropiedades":
      case "configuracion":
        return true;
      case "renumerar":
        return editando && hojas !== null;
      case "verReglas":
        return !config.liviano;
      case "hojaNueva":
      case "renombrarHoja":
        return hojas !== null && modo === "editar";
      case "borrarHoja":
        return hojas !== null && modo === "editar" && hojas.nombres.length > 1;
      case "hojaAnterior":
        return hojaVecina(hojas, -1) !== null;
      case "hojaSiguiente":
        return hojaVecina(hojas, 1) !== null;
      case "play":
      case "pausa":
      case "paso":
      case "detener":
        return botones[id].activo;
    }
    return accionHabilitada(id as Accion);
  }

  /** Las casillas de Ver: los paneles abiertos. */
  function opcionMarcada(id: IdOpcion): boolean {
    return id === "verComponentes" ? paletaAbierta : id === "verPropiedades" ? propiedadesAbierto : id === "verReglas" ? reglasVisibles : false;
  }

  /** Una opción del menú: lo mismo que su botón o su tecla. */
  function hacerOpcion(id: IdOpcion) {
    if (id.startsWith("reciente:")) {
      void operaciones.abrirReciente(id.slice("reciente:".length));
      return;
    }
    switch (id) {
      case "nuevo":
      case "abrir":
      case "guardar":
      case "guardarComo":
      case "exportar":
        accionArchivo(id);
        return;
      case "acercar":
        lienzo.acercar();
        return;
      case "alejar":
        lienzo.alejar();
        return;
      case "encuadrar":
        lienzo.encuadrar();
        return;
      case "verComponentes":
        paletaAbierta = !paletaAbierta;
        return;
      case "verPropiedades":
        propiedadesAbierto = !propiedadesAbierto;
        propiedadesPlegadoPorUsuario = !propiedadesAbierto;
        return;
      case "verReglas":
        cambiarConfig({ ...config, reglas: !config.reglas });
        return;
      case "configuracion":
        configAbierta = true;
        return;
      case "renumerar":
        pedirRenumerar();
        return;
      case "cable":
        lienzo.alternarCable();
        return;
      case "hojaNueva":
        agregarHoja();
        return;
      case "renombrarHoja":
        if (hojas) pestanas?.renombrar(hojas.activa);
        return;
      case "borrarHoja":
        if (hojas) pedirBorrarHoja(hojas.activa);
        return;
      case "hojaAnterior":
      case "hojaSiguiente": {
        const i = hojaVecina(hojas, id === "hojaAnterior" ? -1 : 1);
        if (i !== null) elegirHoja(i);
        return;
      }
      case "play":
        play();
        return;
      case "pausa":
        pausa();
        return;
      case "paso":
        paso();
        return;
      case "detener":
        cambiarModo("editar");
        return;
    }
    lienzo.accionEditor(id as Accion);
  }

  function alTecla(e: KeyboardEvent) {
    // F5: alterna Editar/Simular, también con el foco en el campo del panel.
    // La tecla es siempre nuestra: sin esto, el WebView recarga y se pierde el documento.
    // Un pulsador mantenido en Simular no es un gesto: F5 sale igual (ajuste 4 de T32).
    if (esAtajoModo(e)) {
      e.preventDefault();
      if (f5CambiaModo({ repetida: e.repeat, modal: hayModal(), gesto: lienzo?.enGesto() ?? false })) cambiarModo(otroModo(modo));
      return;
    }
    // F6 y F8 (I1b, D11 A): como F5, también con el foco en un campo; la tecla es siempre nuestra.
    const sim = atajoSimulacion(e);
    if (sim) {
      e.preventDefault();
      if (f5CambiaModo({ repetida: e.repeat, modal: hayModal(), gesto: lienzo?.enGesto() ?? false })) (sim === "pausa" ? pausa : paso)();
      return;
    }
    // Ctrl+S, Ctrl+Mayús+S, Ctrl+O y Ctrl+N: también con el foco en el campo
    // del panel (la operación lo confirma antes). La tecla es siempre nuestra:
    // el navegador no abre sus diálogos de guardar ni de abrir.
    const archivo = atajoArchivo(e);
    if (archivo) {
      e.preventDefault();
      if (atajoArchivoActua({ repetida: e.repeat, modal: hayModal(), gesto: lienzo?.enGesto() ?? false })) accionArchivo(archivo);
      return;
    }
    // Ctrl+AvPág y Ctrl+RePág (I4a): la hoja siguiente o la anterior, sin dar la
    // vuelta. Viendo el documento, sin diálogo ni gesto; también en Simular
    // (I4b: la simulación es de todas las hojas). La tecla es siempre nuestra
    // (el navegador cambiaría de pestaña).
    const sentido = atajoHoja(e);
    if (sentido) {
      e.preventDefault();
      const i = hojaVecina(hojas, sentido);
      if (i !== null && !hayModal() && !(lienzo?.enGesto() ?? false)) elegirHoja(i);
      return;
    }
    // D15-C: en la app compilada, Ctrl+R, Ctrl+F5 y Mayús+F5 no recargan (se
    // perdería el documento). En desarrollo quedan para recargar.
    if (!import.meta.env.DEV && esTeclaRecarga(e)) {
      e.preventDefault();
      return;
    }
    // Ctrl+, (I5d1): la configuración. Sin otro diálogo abierto ni gesto; también en Simular.
    if (esAtajoConfiguracion(e)) {
      e.preventDefault();
      if (!e.repeat && !hayModal() && !(lienzo?.enGesto() ?? false)) configAbierta = true;
      return;
    }
    // F3: contador de rendimiento (y que el navegador no abra "Buscar").
    if (e.key === "F3" && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
      e.preventDefault();
      if (!e.repeat) rendimiento = !rendimiento;
    }
    // Ctrl+Shift+B (oculto, también en la versión compilada): siguiente escena
    // del banco de pruebas. Se anula el atajo del WebView (barra de favoritos).
    // Con un diálogo modal abierto no cambia (como los demás atajos), ni en Simular (T32).
    if (esAtajoBanco(e)) {
      e.preventDefault();
      if (!e.repeat && !hayModal() && modo === "editar") {
        panel?.confirmar();
        escena = siguienteEscenaBanco(escena);
      }
    }
  }

  /**
   * Recargar o cerrar la página con cambios sin guardar: el navegador pregunta
   * antes (D15-C). En el escritorio, cerrar la ventana lo atiende
   * `onCloseRequested`, que ya preguntó: con `cerrando`, no se pregunta otra
   * vez. Esto cubre la recarga.
   */
  function alSalir(e: BeforeUnloadEvent) {
    if (!modificado || cerrando) return;
    e.preventDefault();
    // Los motores que no miran preventDefault (WebKit viejo) miran esto.
    e.returnValue = "";
  }
</script>

<!-- `storage`: otra ventana de Bornera cambió la lista de recientes (T24). -->
<svelte:window onkeydown={alTecla} onbeforeunload={alSalir} onstorage={() => recientes && (listaRecientes = recientes.lista())} />

<div class="ventana">
  <MenuPrincipal recientes={listaRecientes} habilitada={opcionHabilitada} marcada={opcionMarcada} onhacer={hacerOpcion} />
  <BarraSuperior
    {modo}
    {botones}
    onplay={play}
    onpausa={pausa}
    onpaso={paso}
    ondetener={() => cambiarModo("editar")}
    {zoom}
    puedeGuardar={editorActivo !== null && modo === "editar"}
    puedeExportar={editorActivo !== null}
    {puedeAbrir}
    onnuevo={() => accionArchivo("nuevo")}
    onabrir={() => accionArchivo("abrir")}
    recientes={listaRecientes}
    onabrirreciente={(ruta) => void operaciones.abrirReciente(ruta)}
    onmostrarrecientes={() => recientes && (listaRecientes = recientes.lista())}
    onguardar={() => accionArchivo("guardar")}
    onguardarcomo={() => accionArchivo("guardarComo")}
    onexportar={() => accionArchivo("exportar")}
    onacercar={() => lienzo.acercar()}
    onalejar={() => lienzo.alejar()}
    onencuadrar={() => lienzo.encuadrar()}
    puedeDeshacer={modo === "editar" && puedeDeshacer}
    puedeRehacer={modo === "editar" && puedeRehacer}
    ondeshacer={() => lienzo.deshacer()}
    onrehacer={() => lienzo.rehacer()}
    habilitada={accionHabilitada}
    onaccion={(a) => lienzo.accionEditor(a)}
    {cableActivo}
    {dibujando}
    puedeCable={editando}
    oncable={() => lienzo.alternarCable()}
    bind:escena
    bind:rendimiento
    bind:opciones
    bind:diagnostico
    onprobararrastre={probarArrastre}
    onprobarfase3b={probarFase3b}
    onprobarfase4={probarFase4}
    onprobarfase5={probarFase5}
    onprobarfase6={probarFase6}
    onprobarfase6b={probarFase6b}
    onprobarinterfaz={probarInterfaz}
    ong={probarG}
    onmedircopia={medirCopia}
    onr12={medirReposo}
    oncopias={verCopias}
  />
  <main class="centro">
    <Paleta
      bind:abierta={paletaAbierta}
      activo={colocando}
      desactivada={escena !== "documento"}
      onelegir={(def, e) => lienzo.iniciarColocar(def, e)}
    />
    <div class="columna">
      <Lienzo
        bind:this={lienzo}
        bind:hojas
        bind:hojasDisparadas
        bind:zoom
        bind:cursor
        bind:colocando
        bind:cableActivo
        bind:dibujando
        bind:textoEdicion
        bind:pista
        bind:puedeDeshacer
        bind:puedeRehacer
        bind:modificado
        bind:meta
        bind:plano
        bind:cuentaAvisos
        bind:estadoSimulacion
        bind:sesion
        bind:estadoComponente
        bind:activo={editorActivo}
        {propiedadesAbierto}
        reglas={reglasVisibles}
        config={configEf}
        {modo}
        {escena}
        {rendimiento}
        {opciones}
        {diagnostico}
        onseleccion={alCambiarSeleccion}
        onaviso={avisar}
        onquitaraviso={quitarAviso}
        oncambiodocumento={() => autoguardado?.alCambiar()}
        onpedirtexto={pedirTexto}
      />
      {#if hojas}
        <PestanasHojas
          bind:this={pestanas}
          nombres={hojas.nombres}
          activa={hojas.activa}
          bloqueado={modo === "simular"}
          disparadas={hojasDisparadas}
          onelegir={elegirHoja}
          onagregar={agregarHoja}
          onrenombrar={(i, nombre) => lienzo.renombrarHoja(i, nombre)}
          onborrar={pedirBorrarHoja}
          onmover={moverHoja}
          onaviso={avisar}
        />
      {/if}
    </div>
    <PanelPropiedades
      bind:this={panel}
      bind:abierto={propiedadesAbierto}
      {seleccion}
      editor={editorActivo}
      soloLectura={modo === "simular"}
      estado={modo === "simular" ? estadoComponente : null}
      texto={textoEdicion}
      {meta}
      {hojas}
      {plano}
      oncambiardato={(campo, valor, hoja) => lienzo.cambiarDato(campo, valor, hoja)}
      onmarco={(papel) => lienzo.cambiarMarco(papel)}
      onalternar={(abierto) => (propiedadesPlegadoPorUsuario = !abierto)}
    />
  </main>
  <BarraEstado paso={config.pasoCuadricula} ajuste={config.ajuste} {modo} {zoom} {cursor} {aviso} pista={modo === "simular" ? estadoSimulacion : pista} {cuentaAvisos} />
</div>

{#if prueba}
  <DialogoDiagnostico titulo={prueba.titulo} corriendo={prueba.corriendo} texto={prueba.texto} oncerrar={() => (prueba = null)} />
{/if}

{#if recuperables.length > 0}
  <DialogoRecuperar
    copias={filasRecuperar}
    rota={copiaRota
      ? {
          fila: filaRecuperar(copiaRota.ofrecida.registro),
          lineas: copiaRota.lineas,
          puedeExportar: copiaRota.texto !== null,
        }
      : null}
    ocupado={recuperando}
    onrecuperar={recuperarCopia}
    ondescartar={descartarCopia}
    onexportar={exportarCopia}
    oncerrar={cerrarRecuperar}
  />
{/if}

{#if dialogoArchivo}
  <DialogoArchivo titulo={dialogoArchivo.titulo} problemas={dialogoArchivo.problemas} oncerrar={() => (dialogoArchivo = null)} />
{/if}

{#if sinGuardar}
  <DialogoSinGuardar nombre={sinGuardar.nombre} pasaAV2={sinGuardar.pasaAV2} onresponder={responderSinGuardar} />
{/if}

{#if borrandoHoja}
  <DialogoBorrarHoja
    nombre={borrandoHoja.nombre}
    contenido={borrandoHoja.contenido}
    onresponder={responderBorrarHoja}
  />
{/if}

{#if renumerando}
  <DialogoRenumerar titulares={renumerando.titulares} contactos={renumerando.contactos} onresponder={responderRenumerar} />
{/if}

{#if configAbierta}
  <DialogoConfiguracion {config} oncambiar={cambiarConfig} oncerrar={() => (configAbierta = false)} />
{/if}

{#if avisoProbar}
  <DialogoProbar titulo={avisoProbar.titulo} nombre={avisoProbar.nombre} onresponder={responderProbar} />
{/if}

<style>
  .ventana {
    display: grid;
    grid-template-rows: auto auto 1fr auto;
    /* Una columna que no crece con lo que tiene adentro (I4a: muchas pestañas no empujan el panel). */
    grid-template-columns: minmax(0, 1fr);
    height: 100vh;
  }

  .centro {
    display: flex;
    min-height: 0;
  }

  /* El lienzo y, abajo, las pestañas de las hojas (I4a). */
  .columna {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
</style>
