<script lang="ts">
  // Panel de propiedades (derecha), plegable. Se abre solo al seleccionar,
  // salvo que el usuario lo haya plegado (lo decide Ventana).
  //
  // Con un componente: se edita la etiqueta (en fase y neutro, el nombre de la
  // red) y se gira o espeja. Con varios: la cantidad, la etiqueta y la
  // rotación comunes (o "Varias") y girar o espejar el grupo; la etiqueta, de
  // solo lectura. En Simular, todo de solo lectura.
  //
  // Etiquetado (T17) y validaciones (T19): bajo el campo, las notas de los
  // avisos del componente (la etiqueta repetida de T17 es ahora la regla R4),
  // con el rótulo «Error» delante de lo que impedirá simular, y lo que hizo
  // el último renombrado de una bobina con sus contactos. Mientras se
  // escribe algo distinto, no se muestran: hablan de la etiqueta confirmada.
  // Con un cable, su extremo suelto (R8) bajo los extremos. Sin selección, el botón
  // "Etiquetar los vacíos" (deshabilitado en Simular; con el panel plegado no
  // se ve, ver docs/archivo/plan-T17.md).
  //
  // Con un cable: "Cable" y sus extremos, sin etiqueta ni giro. Con varios
  // que incluyen cables: la cantidad de cada cosa; la etiqueta y la rotación
  // son las de los componentes, y girar o espejar avisa que no se puede
  // (lo decide el editor, como con R y M).
  //
  // La etiqueta se edita con un borrador (edicionEtiqueta.ts): escribir no
  // toca el documento ni el lienzo; Enter, perder el foco, apretar en el
  // lienzo, F5 o cambiar de escena confirman (un paso de deshacer), y Esc
  // cancela. Se confirma sobre el editor y el componente con los que se
  // empezó, aunque la selección haya cambiado.
  //
  // Secciones (I3, docs/plan-I3.md), con un solo componente: la general (lo
  // de arriba, sin título), Contactos en una bobina (sus contactos, como la
  // lista bajo la bobina, o «Sin contactos asociados»), Bobina en un contacto
  // seguidor (I4b2: dónde está su bobina, con la hoja si es otra, o «Sin
  // bobina»; dos si está repetida) y Estado en Simular
  // (solo lectura; lo calcula el lienzo una vez por cuadro y solo con el
  // panel desplegado). Parámetros, para la 6c, queda oculta (D-I3-1 A).
  //
  // Tiempo del KT (T58, docs/plan-T58.md): en la bobina, un campo «Tiempo (s)»
  // con su propio borrador (coma o punto; fuera de 0,1 a 3600 s no se aplica:
  // Enter avisa y sigue, salir vuelve); en el 15-16-18, el de su bobina, solo
  // para ver. Se muestra con coma; el `.brn` lo guarda con punto.
  //
  // Texto libre (T66, L1): con un texto nuevo que se escribe o un texto solo
  // elegido, `CampoTexto` (lo escrito, la cuenta y el tamaño).
  //
  // Sin nada elegido (T67), los datos del documento y de la hoja
  // (`FichaDocumento`). Con líneas o rectángulos elegidos, su trazo: con
  // mezcla, ninguno marcado; elegir uno los cambia a todos en un paso (D3 A).
  import PanelRightClose from "@lucide/svelte/icons/panel-right-close";
  import PanelRightOpen from "@lucide/svelte/icons/panel-right-open";
  import RotateCw from "@lucide/svelte/icons/rotate-cw";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import FlipHorizontal2 from "@lucide/svelte/icons/flip-horizontal-2";
  import { untrack } from "svelte";
  import { SIN_SELECCION, type Editor, type ResumenSeleccion, type ResumenTexto } from "../editor/editor";
  import type { Accion } from "../editor/atajos";
  import { normalizarEtiqueta } from "../core/model/etiquetas";
  import { EdicionCampo, EdicionEtiqueta, REGLAS_TIEMPO } from "./edicionEtiqueta";
  import CampoTexto from "./CampoTexto.svelte";
  import FichaDocumento from "./FichaDocumento.svelte";
  import type { CambiarDato, Papel } from "./ficha";
  import type { Plano } from "../core/model/dibujos";
  import type { EstadoHojas } from "./tipos";
  import type { Meta } from "../core/model/documento";
  import {
    ETIQUETAR_VACIOS,
    NOTA_RED,
    textoCambioRed,
    textoCantidad,
    textoEtiqueta,
    textoExtremo,
    textoRed,
    notasAvisos,
    textoRenombre,
    textoRotacion,
    textoContacto,
    lineasEstado,
    SIN_CONTACTOS,
    SIN_BOBINA,
    textoBobina,
    textoTiempoVisible,
    NOTA_TIEMPO_CONTACTO,
  } from "./propiedades";
  import type { EstadoComponente } from "../editor/estadoComponente";
  import type { Aviso } from "../core/model/validaciones";

  let {
    abierto = $bindable(false),
    seleccion = SIN_SELECCION,
    editor = null,
    soloLectura = false,
    estado = null,
    texto: borradorTexto = null,
    meta = null,
    hojas = null,
    plano = null,
    oncambiardato,
    onmarco,
    onalternar,
  }: {
    abierto?: boolean;
    seleccion?: ResumenSeleccion;
    /** Editor de lo que se muestra: a él van las ediciones. */
    editor?: Editor | null;
    /** En Simular: nada se edita. */
    soloLectura?: boolean;
    /** En Simular (I3): el estado del único componente seleccionado; null si no hay. */
    estado?: EstadoComponente | null;
    /** El texto que se escribe (T66); null si no hay. */
    texto?: ResumenTexto | null;
    /** Los datos del documento (T67). */
    meta?: Meta | null;
    /** Las hojas; null en las escenas del banco: ahí no se muestran los datos. */
    hojas?: EstadoHojas | null;
    /** El marco de la hoja a la vista (T68). */
    plano?: Plano | null;
    oncambiardato?: CambiarDato;
    onmarco?: (papel: Papel | null) => void;
    /** El usuario lo abrió o lo plegó con el botón. */
    onalternar?: (abierto: boolean) => void;
  } = $props();

  const edicion = new EdicionEtiqueta();
  let campoTexto = $state<ReturnType<typeof CampoTexto> | undefined>();
  let ficha = $state<ReturnType<typeof FichaDocumento> | undefined>();

  /** El campo del texto toma el foco (T66: herramienta Texto o doble clic). */
  export function enfocarTexto() {
    campoTexto?.enfocar();
  }
  let campo = $state<HTMLInputElement | null>(null);
  /** Lo que muestra el campo: el borrador mientras se edita, si no la etiqueta confirmada. */
  let texto = $state("");
  /** Sube con cada cambio del borrador, para recalcular el error y la nota. */
  let version = $state(0);

  const error = $derived.by(() => {
    void version;
    return edicion.error;
  });
  const redNueva = $derived.by(() => {
    void version;
    return edicion.redNueva;
  });
  /** Hay un borrador distinto de la etiqueta confirmada: las notas de etiquetado no se muestran. */
  const escribiendoOtra = $derived.by(() => {
    void version;
    const u = seleccion.unico;
    return edicion.activa && u !== null && normalizarEtiqueta(texto) !== normalizarEtiqueta(u.etiqueta);
  });

  // Tiempo del KT (T58).
  const edicionTiempo = new EdicionCampo(REGLAS_TIEMPO);
  let campoTiempo = $state<HTMLInputElement | null>(null);
  let textoTiempo = $state("");
  let versionTiempo = $state(0);
  const errorTiempo = $derived.by(() => {
    void versionTiempo;
    return edicionTiempo.error;
  });
  /** Lo que muestra el campo sin editar: el tiempo confirmado, con coma. */
  const tiempoBase = () => textoTiempoVisible(seleccion.unico?.tiempo?.texto ?? null);

  function confirmarTiempo() {
    if (edicionTiempo.activa) {
      edicionTiempo.confirmar("salir");
      versionTiempo++;
      textoTiempo = tiempoBase();
    }
    if (campoTiempo && document.activeElement === campoTiempo) campoTiempo.blur();
  }

  $effect(() => {
    const u = seleccion.unico;
    untrack(() => {
      const base = tiempoBase();
      if (edicionTiempo.activa && u?.id === edicionTiempo.id) {
        edicionTiempo.actualizarBase(u.id, base);
        textoTiempo = edicionTiempo.texto ?? "";
      } else {
        if (edicionTiempo.activa) edicionTiempo.confirmar("salir");
        textoTiempo = base;
        // El campo sigue con el foco en otro KT (como la etiqueta): se edita ese.
        if (u?.tiempo?.enBobina && campoTiempo && document.activeElement === campoTiempo && !soloLectura && editor) {
          edicionTiempo.empezar(editor, u.id, base);
        }
      }
      versionTiempo++;
    });
  });

  function alEnfocarTiempo() {
    const u = seleccion.unico;
    if (!u?.tiempo?.enBobina || !editor || soloLectura) return;
    textoTiempo = tiempoBase();
    edicionTiempo.empezar(editor, u.id, textoTiempo);
    versionTiempo++;
  }

  function alEscribirTiempo(e: Event & { currentTarget: HTMLInputElement }) {
    textoTiempo = e.currentTarget.value;
    edicionTiempo.escribir(textoTiempo);
    versionTiempo++;
  }

  function alTeclaTiempo(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    if (e.key === "Escape") {
      e.stopPropagation();
      edicionTiempo.cancelar();
    } else if (edicionTiempo.confirmar("enter") === "error") {
      versionTiempo++;
      return; // con error se sigue editando
    }
    versionTiempo++;
    textoTiempo = tiempoBase();
    e.currentTarget.value = textoTiempo;
    e.currentTarget.blur();
  }

  function alSalirTiempo() {
    if (!edicionTiempo.activa) return;
    edicionTiempo.confirmar("salir");
    versionTiempo++;
    textoTiempo = tiempoBase();
  }

  function alternar(valor: boolean) {
    confirmar();
    abierto = valor;
    onalternar?.(valor);
  }

  /**
   * Confirma lo que se esté escribiendo, como al perder el foco (con un error,
   * vuelve al valor confirmado, sin paso). Ventana lo llama antes de cambiar
   * de modo o de escena. Se puede llamar de más: confirma una sola vez.
   */
  export function confirmar() {
    campoTexto?.confirmar();
    ficha?.confirmar();
    editor?.confirmarTexto("salir");
    confirmarTiempo();
    if (edicion.activa) {
      edicion.confirmar("salir");
      version++;
      texto = seleccion.unico?.etiqueta ?? "";
    }
    if (campo && document.activeElement === campo) campo.blur();
  }

  // La selección o lo seleccionado cambió (seleccionar, deshacer, rehacer,
  // borrar, otra escena). Un cambio de afuera no pisa lo que se escribe.
  $effect(() => {
    const u = seleccion.unico;
    untrack(() => {
      if (edicion.activa && u?.id === edicion.id) {
        edicion.actualizarBase(u.id, u.etiqueta);
        texto = edicion.texto ?? "";
        version++;
        return;
      }
      if (edicion.activa) {
        // Ya no se muestra lo que se editaba: se confirma sobre ese componente.
        edicion.confirmar("salir");
        version++;
        if (u && campo && document.activeElement === campo && !soloLectura && editor) {
          edicion.empezar(editor, u.id, u.etiqueta, u.esFuente);
        }
      }
      texto = u?.etiqueta ?? "";
    });
  });

  // Al pasar a Simular o cambiar de editor, lo escrito se confirma (también
  // lo hace Ventana antes; confirmar de más no hace nada).
  $effect(() => {
    if (soloLectura || editor) untrack(confirmar);
  });

  function alEnfocar() {
    const u = seleccion.unico;
    if (!u || !editor || soloLectura) return;
    edicion.empezar(editor, u.id, u.etiqueta, u.esFuente);
    texto = u.etiqueta;
    version++;
  }

  function alEscribir(e: Event & { currentTarget: HTMLInputElement }) {
    texto = e.currentTarget.value;
    edicion.escribir(texto);
    version++;
  }

  function alTecla(e: KeyboardEvent & { currentTarget: HTMLInputElement }) {
    if (e.key === "Enter") {
      e.preventDefault();
      const fin = edicion.confirmar("enter");
      version++;
      // Con error se sigue editando; si no, el foco vuelve al lienzo (R, M, Supr).
      if (fin !== "error") {
        texto = seleccion.unico?.etiqueta ?? "";
        e.currentTarget.blur();
      }
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      const base = edicion.base;
      edicion.cancelar();
      version++;
      texto = base ?? seleccion.unico?.etiqueta ?? "";
      e.currentTarget.value = texto;
      e.currentTarget.blur();
    }
  }

  function alSalir() {
    if (!edicion.activa) return; // ya se confirmó (Enter) o se canceló (Esc)
    edicion.confirmar("salir");
    version++;
    // Si se aplicó, el resumen ya trae la etiqueta nueva; si no, la de siempre.
    texto = seleccion.unico?.etiqueta ?? "";
  }

  /** Girar o espejar desde los botones: lo mismo que R y M. */
  function transformar(a: Accion) {
    if (!editor || soloLectura || editor.herramienta) return;
    confirmar();
    editor.accion(a);
  }

  const red = (etiqueta: string) => normalizarEtiqueta(etiqueta);

  /** "Etiquetar los vacíos": un paso, o el aviso si no hay ninguno (lo da el editor). */
  function etiquetarVacios() {
    if (!editor || soloLectura) return;
    editor.etiquetarVacios();
  }
</script>

{#snippet notasValidacion(avisos: readonly Aviso[])}
  {#each notasAvisos(avisos) as n, i (i)}
    {#if n.error}
      <div class="validacion">
        <span class="severidad">Error</span>
        <p class="nota">{n.texto}</p>
      </div>
    {:else}
      <p class="nota">{n.texto}</p>
    {/if}
  {/each}
{/snippet}

<aside class="panel" class:plegado={!abierto} aria-label="Propiedades">
  {#if abierto}
    <div class="cabecera">
      <span>Propiedades</span>
      <button
        class="boton-icono"
        title="Plegar propiedades"
        aria-label="Plegar propiedades"
        aria-expanded="true"
        onclick={() => alternar(false)}
      >
        <PanelRightClose size={16} />
      </button>
    </div>

    {#if borradorTexto || seleccion.texto}
      <CampoTexto bind:this={campoTexto} {editor} borrador={borradorTexto} elegido={seleccion.texto} {soloLectura} />
    {:else if seleccion.cable}
      {@const w = seleccion.cable}
      <div class="datos">
        <p class="nombre">Cable</p>
        <div class="fila">
          <span class="rotulo">Desde</span>
          <span class="valor">{textoExtremo(w.desde)}</span>
        </div>
        <div class="fila">
          <span class="rotulo">Hasta</span>
          <span class="valor">{textoExtremo(w.hasta)}</span>
        </div>
        <div class="notas">
          {@render notasValidacion(w.avisos)}
        </div>
      </div>
    {:else if seleccion.unico}
      {@const c = seleccion.unico}
      <div class="datos">
        <p class="nombre">{c.nombre}</p>
        <label class="rotulo" for="prop-etiqueta">{c.esFuente ? "Red (etiqueta)" : "Etiqueta"}</label>
        <input
          id="prop-etiqueta"
          bind:this={campo}
          class="campo"
          class:invalido={error}
          type="text"
          value={texto}
          disabled={soloLectura}
          aria-invalid={error ? "true" : "false"}
          aria-describedby="prop-etiqueta-nota"
          autocomplete="off"
          autocorrect="off"
          autocapitalize="off"
          spellcheck="false"
          onfocus={alEnfocar}
          oninput={alEscribir}
          onkeydown={alTecla}
          onblur={alSalir}
        />
        <div id="prop-etiqueta-nota" class="notas">
          {#if error}
            <p class="error" role="alert">{error}</p>
          {:else if c.esFuente}
            <p class="nota">
              {redNueva ? textoCambioRed(red(edicion.base ?? c.etiqueta), redNueva) : textoRed(red(c.etiqueta), c.otrasEnRed)}
            </p>
            <p class="nota">{NOTA_RED}</p>
            {#if !redNueva}
              {@render notasValidacion(c.avisos)}
            {/if}
          {:else if !escribiendoOtra}
            {@render notasValidacion(c.avisos)}
            {#if c.renombre}
              <p class="nota">{textoRenombre(c.renombre)}</p>
            {/if}
          {/if}
        </div>

        <div class="fila">
          <span class="rotulo">Rotación</span>
          <span class="valor">{textoRotacion(c.rot)}</span>
          {@render botonesGiro()}
        </div>
        <div class="fila">
          <span class="rotulo">Espejado</span>
          <span class="valor">{c.espejado ? "Sí" : "No"}</span>
          {@render botonEspejar()}
        </div>
        {#if c.tiempo?.enBobina}
          <label class="rotulo" for="prop-tiempo">Tiempo (s)</label>
          <input
            id="prop-tiempo"
            bind:this={campoTiempo}
            class="campo"
            class:invalido={errorTiempo}
            type="text"
            inputmode="decimal"
            value={textoTiempo}
            disabled={soloLectura}
            aria-invalid={errorTiempo ? "true" : "false"}
            autocomplete="off"
            spellcheck="false"
            onfocus={alEnfocarTiempo}
            oninput={alEscribirTiempo}
            onkeydown={alTeclaTiempo}
            onblur={alSalirTiempo}
          />
          {#if errorTiempo}
            <p class="error" role="alert">{errorTiempo}</p>
          {/if}
        {:else if c.tiempo}
          <div class="fila">
            <span class="rotulo">Tiempo (s)</span>
            <span class="valor" id="prop-tiempo-contacto">{textoTiempoVisible(c.tiempo.texto)}</span>
          </div>
          <p class="nota">{NOTA_TIEMPO_CONTACTO}</p>
        {/if}
        {#if soloLectura}
          <p class="nota">Solo lectura en Simular</p>
        {/if}

        {#if c.contactos !== null}
          <section class="seccion" aria-label="Contactos">
            <h3 class="titulo">Contactos</h3>
            {#if c.contactos.length === 0}
              <p class="nota">{SIN_CONTACTOS}</p>
            {:else}
              <ul class="lista">
                {#each c.contactos as f (f.contacto)}
                  <li class="valor">{textoContacto(f, c.hoja)}</li>
                {/each}
              </ul>
            {/if}
          </section>
        {/if}

        {#if c.bobinas !== null}
          <section class="seccion" aria-label="Bobina">
            <h3 class="titulo">Bobina</h3>
            {#if c.bobinas.length === 0}
              <p class="nota">{SIN_BOBINA}</p>
            {:else}
              <ul class="lista">
                {#each c.bobinas as u, i (i)}
                  <li class="valor">{textoBobina(u, c.hoja)}</li>
                {/each}
              </ul>
            {/if}
          </section>
        {/if}

        {#if soloLectura && estado}
          <section class="seccion" aria-label="Estado">
            <h3 class="titulo">Estado</h3>
            {#each lineasEstado(estado) as l, i (i)}
              <div class="fila estado">
                <span class="rotulo">{l.rotulo}</span>
                <span class="valor">{l.valor}</span>
              </div>
            {/each}
          </section>
        {/if}

        <!-- Parámetros (6c): oculta hasta que la definición del símbolo los traiga (D-I3-1 A). Va acá, como otra «seccion». -->
      </div>
    {:else if seleccion.cantidad > 1 || seleccion.dibujos > 0}
      {@const v = seleccion.varios}
      <div class="datos">
        <p class="nombre">{textoCantidad(seleccion.componentes, seleccion.cables, seleccion.dibujos)}</p>
        {#if seleccion.componentes > 0}
          <div class="fila">
            <span class="rotulo">Etiqueta</span>
            <span class="valor" class:varias={v?.etiqueta === null}>{textoEtiqueta(v?.etiqueta ?? null)}</span>
          </div>
          <div class="fila">
            <span class="rotulo">Rotación</span>
            <span class="valor" class:varias={v?.rot === null}>{textoRotacion(v?.rot ?? null)}</span>
            {@render botonesGiro()}
          </div>
          <div class="fila">
            <span class="rotulo">Espejar</span>
            <span class="valor"></span>
            {@render botonEspejar()}
          </div>
        {/if}
        {#if seleccion.trazo}
          <div class="fila" role="group" aria-label="Trazo">
            <span class="rotulo">Trazo</span>
            {#each [["continuo", "Continuo"], ["rayas", "Rayas"]] as const as [t, nombre] (t)}
              <button
                class="trazo"
                class:marcado={seleccion.trazo === t}
                aria-pressed={seleccion.trazo === t}
                disabled={soloLectura}
                onclick={() => editor?.cambiarTrazo(t)}>{nombre}</button
              >
            {/each}
          </div>
        {/if}
        {#if soloLectura}
          <p class="nota">Solo lectura en Simular</p>
        {/if}
      </div>
    {:else}
      <div class="datos">
        <p class="nota">Nada seleccionado</p>
        {#if editor && meta && hojas && oncambiardato && onmarco}
          <FichaDocumento bind:this={ficha} documento={editor.documento} {meta} {hojas} {plano} {soloLectura} oncambiar={oncambiardato} {onmarco} />
          {#if soloLectura}
            <p class="nota">Solo lectura en Simular</p>
          {/if}
        {/if}
        <button class="boton-texto" disabled={soloLectura || !editor} onclick={etiquetarVacios}>{ETIQUETAR_VACIOS}</button>
      </div>
    {/if}
  {:else}
    <button
      class="boton-icono"
      title="Mostrar propiedades"
      aria-label="Mostrar propiedades"
      aria-expanded="false"
      onclick={() => alternar(true)}
    >
      <PanelRightOpen size={16} />
    </button>
  {/if}
</aside>

{#snippet botonesGiro()}
  <button
    class="boton-icono"
    title="Girar 90° antihorario (Mayús+R)"
    aria-label="Girar antihorario"
    disabled={soloLectura}
    onclick={() => transformar("rotarAntihorario")}
  >
    <RotateCcw size={16} />
  </button>
  <button
    class="boton-icono"
    title="Girar 90° horario (R)"
    aria-label="Girar horario"
    disabled={soloLectura}
    onclick={() => transformar("rotar")}
  >
    <RotateCw size={16} />
  </button>
{/snippet}

{#snippet botonEspejar()}
  <button class="boton-icono" title="Espejar (M)" aria-label="Espejar" disabled={soloLectura} onclick={() => transformar("espejar")}>
    <FlipHorizontal2 size={16} />
  </button>
{/snippet}

<style>
  .panel {
    display: flex;
    flex-direction: column;
    width: var(--ancho-propiedades);
    flex-shrink: 0;
    min-height: 0;
    overflow-x: hidden;
    overflow-y: auto;
    background: var(--superficie);
    border-left: 1px solid var(--borde);
  }

  .panel.plegado {
    width: var(--ancho-plegado);
    align-items: center;
    padding-top: 4px;
  }

  .cabecera {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 34px;
    padding: 0 2px 0 10px;
    font-weight: 600;
    color: var(--texto-suave);
    text-transform: uppercase;
    font-size: calc(11px * var(--letra));
    letter-spacing: 0.05em;
  }

  .boton-texto {
    margin-top: 10px;
    height: 28px;
    padding: 0 12px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    background: transparent;
    cursor: pointer;
  }

  .boton-texto:hover {
    background: var(--hover);
  }

  .boton-texto:disabled {
    color: var(--texto-suave);
    opacity: 0.5;
    cursor: default;
    background: transparent;
  }

  .datos {
    display: flex;
    flex-direction: column;
    padding: 4px 10px 12px;
    min-width: 0;
  }

  .nombre {
    margin: 0 0 10px;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .rotulo {
    color: var(--texto-suave);
  }

  label.rotulo {
    margin-bottom: 3px;
  }

  .campo {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    height: 28px;
    padding: 0 6px;
    font: inherit;
    font-variant-numeric: tabular-nums;
    color: var(--texto);
    background: var(--fondo, var(--superficie));
    border: 1px solid var(--borde);
    border-radius: 4px;
  }

  .campo:focus {
    outline: 2px solid var(--acento);
    outline-offset: -1px;
  }

  .campo.invalido {
    border-color: var(--error, #d33);
    outline-color: var(--error, #d33);
  }

  .campo:disabled {
    opacity: 0.7;
  }

  .notas {
    min-height: 6px;
    margin-bottom: 6px;
  }

  .nota,
  .error {
    margin: 4px 0 0;
    font-size: calc(12px * var(--letra));
    line-height: 1.3;
    overflow-wrap: anywhere;
  }

  .nota {
    color: var(--texto-suave);
  }

  .error {
    color: var(--error, #d33);
  }

  /* Una validación que impedirá simular (T19, D1): el rótulo va aparte, el texto de la nota no cambia. */
  .validacion {
    display: flex;
    align-items: baseline;
    gap: 6px;
    margin-top: 4px;
  }

  .validacion .nota {
    margin: 0;
  }

  .severidad {
    flex-shrink: 0;
    font-size: calc(11px * var(--letra));
    font-weight: 600;
    color: var(--aviso);
  }

  .fila {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 30px;
  }

  .fila .rotulo {
    width: 64px;
    flex-shrink: 0;
  }

  .valor {
    flex: 1;
    min-width: 0;
    font-variant-numeric: tabular-nums;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .seccion {
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid var(--borde);
  }

  .titulo {
    margin: 0 0 4px;
    font-size: calc(11px * var(--letra));
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--texto-suave);
  }

  .lista {
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .lista li {
    display: block;
    line-height: 22px;
  }

  .fila.estado {
    min-height: 22px;
  }

  .fila.estado .rotulo {
    width: 80px;
  }

  .trazo {
    flex: 1;
    min-width: 0;
    height: 26px;
    padding: 0 4px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    background: transparent;
    color: var(--texto);
    cursor: pointer;
  }

  .trazo:hover {
    background: var(--hover);
  }

  .trazo.marcado {
    border-color: var(--acento);
    background: var(--hover);
    color: var(--acento);
    font-weight: 600;
  }

  .trazo:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .valor.varias {
    font-style: italic;
    font-family: inherit;
    color: var(--texto-suave);
  }
</style>
