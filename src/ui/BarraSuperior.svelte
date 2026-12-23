<script lang="ts">
  // Barra de íconos (I5b1, docs/plan-I5b.md §3), por grupos separados por una
  // línea: Archivo (Nuevo, Abrir, Abrir reciente en el escritorio, Guardar,
  // Guardar como, Exportar sin comprimir), Historial, Edición (Cortar, Copiar,
  // Pegar, Borrar), Girar y Espejar, Cable, Línea y Rectángulo (T65), Zoom y, a la derecha, los 4
  // botones de Simular (I1b: están siempre y el que no se usa queda gris, D10
  // A). Íconos Lucide de 20 px con trazo de 1,5 px, como la maqueta; el nombre
  // y la tecla, en el tooltip. Exportar PDF no está (ajuste 2).
  // Ancho: debajo de 1100 px, Simular solo con el ícono; debajo de 900, el
  // grupo Edición se oculta (queda en el menú Editar).
  import FilePlus from "@lucide/svelte/icons/file-plus";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Save from "@lucide/svelte/icons/save";
  import SaveAll from "@lucide/svelte/icons/save-all";
  import FileBraces from "@lucide/svelte/icons/file-braces";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import Redo2 from "@lucide/svelte/icons/redo-2";
  import Scissors from "@lucide/svelte/icons/scissors";
  import Copy from "@lucide/svelte/icons/copy";
  import ClipboardPaste from "@lucide/svelte/icons/clipboard-paste";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import RotateCw from "@lucide/svelte/icons/rotate-cw";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import FlipHorizontal2 from "@lucide/svelte/icons/flip-horizontal-2";
  import Cable from "@lucide/svelte/icons/cable";
  import Slash from "@lucide/svelte/icons/slash";
  import RectangleHorizontal from "@lucide/svelte/icons/rectangle-horizontal";
  import TypeIcon from "@lucide/svelte/icons/type";
  import ZoomOut from "@lucide/svelte/icons/zoom-out";
  import ZoomIn from "@lucide/svelte/icons/zoom-in";
  import Scan from "@lucide/svelte/icons/scan";
  import Pause from "@lucide/svelte/icons/pause";
  import Play from "@lucide/svelte/icons/play";
  import Square from "@lucide/svelte/icons/square";
  import StepForward from "@lucide/svelte/icons/step-forward";
  import MenuDesarrollo from "./MenuDesarrollo.svelte";
  import MenuRecientes from "./MenuRecientes.svelte";
  import type { OpcionesCapas } from "../render/capas";
  import type { DiagnosticoArrastre } from "../editor/editor";
  import type { Accion } from "../editor/atajos";
  import type { HerramientaFigura } from "../editor/herramientas/dibujo";
  import type { EscenaDesarrollo, Modo } from "./tipos";
  import type { botonesSimulacion } from "./modo";
  import { mostrarMenuDesarrollo, VERSION } from "./version";

  let {
    modo = "editar",
    botones,
    onplay,
    onpausa,
    onpaso,
    ondetener,
    zoom = 1,
    puedeGuardar = false,
    puedeExportar = false,
    puedeAbrir = false,
    onnuevo,
    onabrir,
    recientes = null,
    onabrirreciente,
    onmostrarrecientes,
    onguardar,
    onguardarcomo,
    onexportar,
    onacercar,
    onalejar,
    onencuadrar,
    puedeDeshacer = false,
    puedeRehacer = false,
    ondeshacer,
    onrehacer,
    habilitada = () => false,
    onaccion,
    cableActivo = false,
    dibujando = null,
    puedeCable = false,
    oncable,
    escena = $bindable("documento"),
    rendimiento = $bindable(false),
    opciones = $bindable(),
    diagnostico = $bindable(),
    onprobararrastre,
    onprobarfase3b,
    onprobarfase4,
    onprobarfase5,
    onprobarfase6,
    onprobarfase6b,
    onprobarinterfaz,
    ong,
    onmedircopia,
    onr12,
    oncopias,
  }: {
    modo?: Modo;
    /** Qué botones de Simular se usan ahora y cuál es el estado (I1b). */
    botones: ReturnType<typeof botonesSimulacion>;
    /** Los botones de Simular (Ventana decide si entra, T32). */
    onplay?: () => void;
    onpausa?: () => void;
    onpaso?: () => void;
    ondetener?: () => void;
    /** Zoom actual (1 = 100 %). */
    zoom?: number;
    /** Guardar y Guardar como andan: lo que se ve tiene editor y no se simula (T32, ajuste 3). */
    puedeGuardar?: boolean;
    /** Exportar anda: lo que se ve tiene editor (también en Simular). */
    puedeExportar?: boolean;
    /** Nuevo y Abrir andan (D17: no en Simular ni en una escena del banco). */
    puedeAbrir?: boolean;
    onnuevo?: () => void;
    onabrir?: () => void;
    /** Abrir reciente (T24): las rutas, la más nueva primero; null en el navegador (no se muestra). */
    recientes?: readonly string[] | null;
    onabrirreciente?: (ruta: string) => void;
    /** Al desplegar Abrir reciente: que se relea la lista. */
    onmostrarrecientes?: () => void;
    onguardar?: () => void;
    onguardarcomo?: () => void;
    /** Exportar sin comprimir (.brn.json), T21: una copia; no cambia el archivo actual. */
    onexportar?: () => void;
    onacercar?: () => void;
    onalejar?: () => void;
    onencuadrar?: () => void;
    /** Hay algo para deshacer o rehacer: si no, el botón queda desactivado. */
    puedeDeshacer?: boolean;
    puedeRehacer?: boolean;
    ondeshacer?: () => void;
    onrehacer?: () => void;
    /** Cortar, Copiar, Pegar, Borrar, Girar y Espejar: si andan ahora (lo mismo que en el menú Editar). */
    habilitada?: (a: Accion) => boolean;
    /** Lo mismo que la tecla (Ctrl+X, Supr, R…). */
    onaccion?: (a: Accion) => void;
    /** La herramienta cable está puesta. */
    cableActivo?: boolean;
    /** La herramienta Línea o Rectángulo puesta (T65). */
    dibujando?: HerramientaFigura | null;
    puedeCable?: boolean;
    oncable?: () => void;
    /** Menú de desarrollo (en `npm run dev` / `tauri dev` y en las prereleases). */
    escena?: EscenaDesarrollo;
    rendimiento?: boolean;
    opciones: OpcionesCapas;
    diagnostico: DiagnosticoArrastre;
    onprobararrastre?: () => void;
    /** «Probar la fase 3b» (cierre 3b, etapa 4). */
    onprobarfase3b?: () => void;
    /** «Probar la fase 4» (C1). */
    onprobarfase4?: () => void;
    /** «Probar la fase 5» (T31). */
    onprobarfase5?: () => void;
    /** «Probar la fase 6» (T37). */
    onprobarfase6?: () => void;
    /** «Probar la fase 6b» (T47). */
    onprobarfase6b?: () => void;
    /** «Probar la fase Interfaz» (I1b). */
    onprobarinterfaz?: () => void;
    /** «Probar la escena G» (tarea del banco). */
    ong?: () => void;
    /** «Medir la copia (F1)» (T23). */
    onmedircopia?: () => void;
    /** «Medir reposo (R12)» (T54). */
    onr12?: () => void;
    /** «Copias de recuperación» (T23). */
    oncopias?: () => void;
  } = $props();

  /** Íconos como los de la maqueta: 20 px y trazo de 1,5 px (sin escalar con el tamaño). */
  const TAM = 20;
  const TRAZO = 1.5;
</script>

<header class="barra">
  <div class="grupo" role="group" aria-label="Archivo">
    <button class="boton-icono" title="Nuevo (Ctrl+N)" aria-label="Nuevo" disabled={!puedeAbrir} onclick={onnuevo}>
      <FilePlus size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Abrir (Ctrl+O)" aria-label="Abrir" disabled={!puedeAbrir} onclick={onabrir}>
      <FolderOpen size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    {#if recientes}
      <MenuRecientes rutas={recientes} desactivado={!puedeAbrir} onabrir={onabrirreciente} onmostrar={onmostrarrecientes} />
    {/if}
    <button class="boton-icono" title="Guardar (Ctrl+S)" aria-label="Guardar" disabled={!puedeGuardar} onclick={onguardar}>
      <Save size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      title="Guardar como (Ctrl+Mayús+S)"
      aria-label="Guardar como"
      disabled={!puedeGuardar}
      onclick={onguardarcomo}
    >
      <SaveAll size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      title="Exportar sin comprimir (.brn.json)…"
      aria-label="Exportar sin comprimir (.brn.json)"
      disabled={!puedeExportar}
      onclick={onexportar}
    >
      <FileBraces size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="grupo" role="group" aria-label="Historial">
    <button class="boton-icono" title="Deshacer (Ctrl+Z)" aria-label="Deshacer" disabled={!puedeDeshacer} onclick={ondeshacer}>
      <Undo2 size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Rehacer (Ctrl+Y)" aria-label="Rehacer" disabled={!puedeRehacer} onclick={onrehacer}>
      <Redo2 size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="grupo edicion" role="group" aria-label="Edición">
    <button class="boton-icono" title="Cortar (Ctrl+X)" aria-label="Cortar" disabled={!habilitada("cortar")} onclick={() => onaccion?.("cortar")}>
      <Scissors size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Copiar (Ctrl+C)" aria-label="Copiar" disabled={!habilitada("copiar")} onclick={() => onaccion?.("copiar")}>
      <Copy size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Pegar (Ctrl+V)" aria-label="Pegar" disabled={!habilitada("pegar")} onclick={() => onaccion?.("pegar")}>
      <ClipboardPaste size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Borrar (Supr)" aria-label="Borrar" disabled={!habilitada("borrar")} onclick={() => onaccion?.("borrar")}>
      <Trash2 size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="grupo" role="group" aria-label="Girar y espejar">
    <button class="boton-icono" title="Girar a la derecha (R)" aria-label="Girar a la derecha" disabled={!habilitada("rotar")} onclick={() => onaccion?.("rotar")}>
      <RotateCw size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      title="Girar a la izquierda (Mayús+R)"
      aria-label="Girar a la izquierda"
      disabled={!habilitada("rotarAntihorario")}
      onclick={() => onaccion?.("rotarAntihorario")}
    >
      <RotateCcw size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button class="boton-icono" title="Espejar (M)" aria-label="Espejar" disabled={!habilitada("espejar")} onclick={() => onaccion?.("espejar")}>
      <FlipHorizontal2 size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="grupo" role="group" aria-label="Herramientas">
    <button
      class="boton-icono"
      class:marcado={cableActivo}
      title="Cable (W)"
      aria-label="Cable"
      aria-pressed={cableActivo}
      disabled={!puedeCable}
      onclick={oncable}
    >
      <Cable size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      class:marcado={dibujando === "linea"}
      title="Línea (L)"
      aria-label="Línea"
      aria-pressed={dibujando === "linea"}
      disabled={!habilitada("linea")}
      onclick={() => onaccion?.("linea")}
    >
      <Slash size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      class:marcado={dibujando === "rectangulo"}
      title="Rectángulo (E)"
      aria-label="Rectángulo"
      aria-pressed={dibujando === "rectangulo"}
      disabled={!habilitada("rectangulo")}
      onclick={() => onaccion?.("rectangulo")}
    >
      <RectangleHorizontal size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
    <button
      class="boton-icono"
      class:marcado={dibujando === "texto"}
      title="Texto (T)"
      aria-label="Texto"
      aria-pressed={dibujando === "texto"}
      disabled={!habilitada("texto")}
      onclick={() => onaccion?.("texto")}
    >
      <TypeIcon size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="grupo" role="group" aria-label="Zoom">
    <button class="boton-icono" title="Alejar" aria-label="Alejar" onclick={onalejar}><ZoomOut size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth /></button>
    <span class="zoom" aria-label="Zoom actual">{Math.round(zoom * 100)} %</span>
    <button class="boton-icono" title="Acercar" aria-label="Acercar" onclick={onacercar}><ZoomIn size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth /></button>
    <button class="boton-icono" title="Encuadrar todo (F)" aria-label="Encuadrar todo" onclick={onencuadrar}>
      <Scan size={TAM} strokeWidth={TRAZO} absoluteStrokeWidth />
    </button>
  </div>

  <div class="espacio"></div>

  {#if mostrarMenuDesarrollo(VERSION, import.meta.env.DEV)}
    <div class="grupo-final">
      <MenuDesarrollo simulando={modo === "simular"} bind:escena bind:rendimiento bind:opciones bind:diagnostico {onprobararrastre} {onprobarfase3b} {onprobarfase4} {onprobarfase5} {onprobarfase6} {onprobarfase6b} {onprobarinterfaz} {ong} {onmedircopia} {onr12} {oncopias} />
    </div>
  {/if}

  <div class="modo" role="group" aria-label="Simulación">
    <button
      class="simular play"
      class:activo={botones.play.marcado}
      title="Play (F5)"
      aria-label="Play"
      aria-pressed={botones.play.marcado}
      disabled={!botones.play.activo}
      onclick={onplay}
    >
      <Play size={18} strokeWidth={TRAZO} absoluteStrokeWidth /> <span class="texto-boton">Play</span>
    </button>
    <button
      class="simular pausa"
      class:activo={botones.pausa.marcado}
      title="Pausa (F6)"
      aria-label="Pausa"
      aria-pressed={botones.pausa.marcado}
      disabled={!botones.pausa.activo}
      onclick={onpausa}
    >
      <Pause size={18} strokeWidth={TRAZO} absoluteStrokeWidth /> <span class="texto-boton">Pausa</span>
    </button>
    <button class="paso" title="Paso (F8)" aria-label="Paso" disabled={!botones.paso.activo} onclick={onpaso}>
      <StepForward size={18} strokeWidth={TRAZO} absoluteStrokeWidth /> <span class="texto-boton">Paso</span>
    </button>
    <button class="detener" title="Detener (F5)" aria-label="Detener" disabled={!botones.detener.activo} onclick={ondetener}>
      <Square size={18} strokeWidth={TRAZO} absoluteStrokeWidth /> <span class="texto-boton">Detener</span>
    </button>
  </div>
</header>

<style>
  .barra {
    display: flex;
    align-items: center;
    gap: 4px;
    height: var(--alto-barra);
    padding: 0 6px 0 4px;
    background: var(--barra);
    border-bottom: 1px solid var(--borde);
  }

  /* Los grupos, separados por una línea (como la maqueta); el primero, sin línea. */
  .grupo {
    display: flex;
    align-items: center;
    gap: 1px;
    height: 22px;
    padding: 0 5px;
    border-left: 1px solid var(--borde);
  }

  .grupo:first-child {
    border-left: 0;
  }

  .marcado {
    background: var(--hover);
    color: var(--acento);
  }

  .zoom {
    min-width: 44px;
    text-align: center;
    font-variant-numeric: tabular-nums;
    font-size: calc(12px * var(--letra));
    color: var(--texto-suave);
  }

  .espacio {
    flex: 1;
  }

  .grupo-final {
    margin-right: 6px;
  }

  .modo {
    display: flex;
    padding: 2px;
    gap: 2px;
    border-radius: calc(var(--radio) + 2px);
    background: var(--superficie-2);
    border: 1px solid var(--borde);
  }

  .modo button {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 26px;
    padding: 0 8px;
    border: 0;
    border-radius: var(--radio);
    background: transparent;
    font-weight: 600;
    cursor: pointer;
    color: var(--texto);
  }

  .modo button:not(:disabled):not(.activo):hover {
    background: var(--hover);
  }

  .modo button:disabled {
    color: var(--texto-suave);
    opacity: 0.5;
    cursor: default;
  }

  .modo button.activo {
    background: var(--simular);
    color: var(--acento-texto);
  }

  /* Debajo de 1100 px, Simular solo con el ícono; debajo de 900 (la ventana llega a 800), sin el grupo Edición. */
  @media (max-width: 1099px) {
    .texto-boton {
      display: none;
    }
  }

  @media (max-width: 899px) {
    .edicion {
      display: none;
    }
  }

  /* T66 (un botón más): debajo de 1024 px, los botones de ícono van de 27 px (el ícono sigue de 20). */
  @media (max-width: 1023px) {
    .barra .boton-icono {
      width: 27px;
    }
  }

  /* Donde entra justa (T65: dos botones más), los grupos van más juntos: hasta 960 px, y apenas Simular vuelve a tener texto. */
  @media (max-width: 959px), (min-width: 1100px) and (max-width: 1159px) {
    .barra {
      gap: 2px;
    }

    .grupo {
      padding: 0 2px;
    }
  }
</style>
