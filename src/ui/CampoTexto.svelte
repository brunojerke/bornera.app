<script lang="ts">
  // El texto libre en Propiedades (T66, L1, docs/plan-T66.md): lo escrito y el
  // tamaño de un texto nuevo o del texto elegido.
  //
  // - El borrador vive en el editor (la capa dinámica lo dibuja): cada tecla
  //   se le pasa y no toca el documento.
  // - Enter hace un salto de línea; Ctrl+Enter confirma (con el texto pasado
  //   del tope sigue editando); salir del campo confirma (pasado del tope,
  //   revierte y la barra avisa); Esc cancela (D2 A, aj. 3).
  // - Ctrl+Z y Ctrl+Y son los del campo: no tocan el historial (aj. 4).
  // - Los tamaños no se llevan el foco: van en el mismo paso que lo escrito
  //   (aj. 5). Con el texto elegido sin escribir, cada uno es un paso.
  import type { Editor, ResumenTexto } from "../editor/editor";
  import { LARGO_MAXIMO_DIBUJO_TEXTO, LINEAS_MAXIMAS_TEXTO, TAMANOS_TEXTO, type TamanoTexto } from "../core/model/dibujos";
  import { AYUDA_TEXTO, cuentaTexto } from "../editor/herramientas/texto";

  let {
    editor = null,
    borrador = null,
    elegido = null,
    soloLectura = false,
  }: {
    editor?: Editor | null;
    /** El texto que se escribe; null si no hay. */
    borrador?: ResumenTexto | null;
    /** El único texto elegido, sin escribir; null si no hay. */
    elegido?: { id: string; texto: string; tamano: TamanoTexto } | null;
    soloLectura?: boolean;
  } = $props();

  const NOMBRES: Record<TamanoTexto, string> = { chico: "Chico", medio: "Medio", grande: "Grande" };

  let area = $state<HTMLTextAreaElement | null>(null);
  const valor = $derived(borrador?.texto ?? elegido?.texto ?? "");
  const tamano = $derived(borrador?.tamano ?? elegido?.tamano ?? "chico");
  const cuenta = $derived(borrador ?? cuentaTexto(valor));
  const error = $derived(borrador?.error ?? null);

  /** El campo toma el foco con todo elegido (doble clic, herramienta, aj. 1). */
  export function enfocar() {
    if (!area || soloLectura) return;
    if (document.activeElement !== area) area.focus();
    area.select();
  }

  /** Confirma lo escrito, como al salir del campo (Ventana, antes de cambiar de modo, hoja o escena). */
  export function confirmar() {
    editor?.confirmarTexto("salir");
    if (area && document.activeElement === area) area.blur();
  }

  function alEnfocar() {
    if (!editor || soloLectura || borrador || !elegido) return;
    editor.editarTexto(elegido.id, false);
  }

  function alEscribir(e: Event & { currentTarget: HTMLTextAreaElement }) {
    editor?.escribirTexto(e.currentTarget.value);
  }

  function alTecla(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      // Pasado del tope sigue la edición, con el error a la vista.
      if (editor?.confirmarTexto("enter") !== "error") e.currentTarget.blur();
    } else if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      editor?.cancelarTexto();
      e.currentTarget.value = elegido?.texto ?? "";
      e.currentTarget.blur();
    }
  }

  function alSalir() {
    editor?.confirmarTexto("salir");
  }

  function elegirTamano(t: TamanoTexto) {
    if (!editor || soloLectura) return;
    if (editor.enEdicionTexto) editor.elegirTamanoTexto(t);
    else if (elegido) editor.cambiarTamanoTexto(elegido.id, t);
  }
</script>

<div class="datos">
  <p class="nombre">{borrador?.nuevo ? "Texto nuevo" : "Texto"}</p>
  <label class="rotulo" for="prop-texto">Texto</label>
  <textarea
    id="prop-texto"
    bind:this={area}
    class="campo"
    class:invalido={error}
    rows="5"
    value={valor}
    disabled={soloLectura}
    aria-invalid={error ? "true" : "false"}
    aria-describedby="prop-texto-nota"
    autocomplete="off"
    autocapitalize="off"
    spellcheck="false"
    onfocus={alEnfocar}
    oninput={alEscribir}
    onkeydown={alTecla}
    onblur={alSalir}
  ></textarea>
  <div id="prop-texto-nota" class="notas">
    <p class="nota cuenta" class:pasado={error}>{cuenta.caracteres}/{LARGO_MAXIMO_DIBUJO_TEXTO} · {cuenta.lineas}/{LINEAS_MAXIMAS_TEXTO} líneas</p>
    {#if error}
      <p class="error" role="alert">{error}</p>
    {/if}
    {#if !soloLectura}
      <p class="nota ayuda">{AYUDA_TEXTO}</p>
    {/if}
  </div>
  <span class="rotulo" id="prop-texto-tamano">Tamaño</span>
  <div class="fila" role="group" aria-label="Tamaño" aria-describedby="prop-texto-tamano">
    {#each TAMANOS_TEXTO as t (t)}
      <button
        class="tamano"
        class:marcado={tamano === t}
        aria-pressed={tamano === t}
        disabled={soloLectura}
        onpointerdown={(e) => e.preventDefault()}
        onclick={() => elegirTamano(t)}>{NOMBRES[t]}</button
      >
    {/each}
  </div>
</div>

<style>
  .datos {
    display: flex;
    flex-direction: column;
    padding: 4px 10px 12px;
    min-width: 0;
  }

  .nombre {
    margin: 0 0 10px;
    font-weight: 600;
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
    padding: 4px 6px;
    font: inherit;
    color: var(--texto);
    background: var(--fondo, var(--superficie));
    border: 1px solid var(--borde);
    border-radius: 4px;
    resize: none;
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

  .cuenta {
    font-variant-numeric: tabular-nums;
  }

  .cuenta.pasado,
  .error {
    color: var(--error, #d33);
  }

  .fila {
    display: flex;
    align-items: center;
    gap: 4px;
    min-height: 30px;
  }

  #prop-texto-tamano {
    margin-bottom: 3px;
  }

  .tamano {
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

  .tamano:hover {
    background: var(--hover);
  }

  .tamano.marcado {
    border-color: var(--acento);
    background: var(--hover);
    color: var(--acento);
    font-weight: 600;
  }

  .tamano:disabled {
    opacity: 0.5;
    cursor: default;
  }
</style>
