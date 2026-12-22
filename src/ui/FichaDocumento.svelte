<script lang="ts">
  // Los datos del documento y de la hoja a la vista, en Propiedades sin nada
  // elegido (T67, D1 A, docs/plan-T67.md). Un solo borrador (`EdicionCampo`):
  // Enter o salir confirman (un paso), Esc cancela; con un error, Enter sigue
  // y salir vuelve. Ctrl+Z es del campo. En Simular, deshabilitados.
  // Abajo, el marco de la hoja (T68, D1 A): elegirlo o centrarlo es un paso.
  import { onDestroy } from "svelte";
  import type { Plano } from "../core/model/dibujos";
  import type { Documento, Meta } from "../core/model/documento";
  import { EdicionCampo, type ModoConfirmar } from "./edicionEtiqueta";
  import { CAMPOS_DOCUMENTO, CAMPOS_HOJA, claveMarco, fechaRara, MARCOS, mostrarDato, papelDe, reglasDato, topeDato, type CambiarDato, type CampoFicha, type Papel } from "./ficha";
  import type { EstadoHojas } from "./tipos";

  let {
    documento,
    meta,
    hojas,
    plano,
    soloLectura,
    oncambiar,
    onmarco,
  }: {
    documento: Documento;
    /** `documento.meta`: aparte, porque cada cambio pone otro objeto. */
    meta: Meta;
    hojas: EstadoHojas;
    /** El marco de la hoja a la vista (T68): otro objeto si cambió. */
    plano: Plano | null;
    soloLectura: boolean;
    oncambiar: CambiarDato;
    /** Pone el marco, centrado, o lo saca (null). */
    onmarco: (papel: Papel | null) => void;
  } = $props();

  let edicion: EdicionCampo<CambiarDato> | null = null;
  let campo: HTMLInputElement | null = null;
  /** El campo que se edita, lo escrito y su error. */
  let activo = $state<CampoFicha | null>(null);
  let texto = $state("");
  let error = $state<string | null>(null);

  const mostrar = (c: CampoFicha) => mostrarDato(c, meta, hojas.nombres[hojas.activa] ?? "");
  const rara = $derived(fechaRara(meta));

  function empezar(c: CampoFicha, e: FocusEvent & { currentTarget: HTMLInputElement }) {
    campo = e.currentTarget;
    texto = mostrar(c);
    activo = c;
    edicion = new EdicionCampo(reglasDato(c, documento, hojas.activa));
    edicion.empezar(oncambiar, c, texto);
  }

  /** Lo escrito, al borrador. Una fecha a medias da "": se anota como inválida, para no borrar la de antes. */
  function leer(revisar: boolean) {
    if (!edicion || !campo) return;
    if (campo.validity.badInput) edicion.escribir("?");
    else if (revisar) edicion.escribir(campo.value);
    error = edicion.error;
  }

  function escribir() {
    texto = campo!.value;
    leer(true);
  }

  function terminar(modo: ModoConfirmar | null) {
    if (!edicion) return;
    leer(false);
    if (modo && edicion.confirmar(modo) === "error") return;
    const [c, el] = [activo!, campo!];
    edicion = campo = activo = error = null;
    // También si el valor no cambió: una fecha a medias sigue a la vista.
    el.value = mostrar(c);
    el.blur();
  }

  /** Suelta la lista: con el foco ahí, las teclas del editor elegirían otro marco. */
  function elegirMarco(e: Event & { currentTarget: HTMLSelectElement }) {
    onmarco(papelDe(e.currentTarget.value));
    e.currentTarget.blur();
  }

  function alTecla(e: KeyboardEvent) {
    if (e.key !== "Enter" && e.key !== "Escape") return;
    e.preventDefault();
    e.stopPropagation();
    terminar(e.key === "Enter" ? "enter" : null);
  }

  /** Confirma lo que se esté escribiendo, como al salir (Panel). */
  export function confirmar() {
    terminar("salir");
  }

  // Elegir algo en el lienzo saca la ficha antes de que el campo pierda el foco.
  onDestroy(() => {
    if (edicion) edicion.confirmar("salir");
  });
</script>

{#snippet lista(titulo: string, campos: typeof CAMPOS_DOCUMENTO)}
  <h3>{titulo}</h3>
  {#each campos as [c, rotulo] (c)}
    <label>
      <span>{rotulo}</span>
      <input
        id="dato-{c}"
        type={c === "fecha" ? "date" : "text"}
        max={c === "fecha" ? "9999-12-31" : undefined}
        maxlength={topeDato(c)}
        value={activo === c ? texto : mostrar(c)}
        disabled={soloLectura}
        aria-invalid={activo === c && !!error}
        autocomplete="off"
        spellcheck="false"
        onfocus={(e) => empezar(c, e)}
        oninput={escribir}
        onkeydown={alTecla}
        onblur={confirmar}
      />
    </label>
    {#if activo === c && error}
      <p class="error" role="alert">{error}</p>
    {:else if c === "fecha" && rara}
      <p>Guardada: «{rara}»</p>
    {/if}
  {/each}
{/snippet}

{@render lista("Documento", CAMPOS_DOCUMENTO)}
{@render lista("Hoja", CAMPOS_HOJA)}
<div class="marco">
  <label for="marco">Marco</label>
  <select id="marco" disabled={soloLectura} value={claveMarco(plano)} onchange={elegirMarco}>
    {#each MARCOS as [clave, nombre] (clave)}
      <option value={clave}>{nombre}</option>
    {/each}
  </select>
  <button title="Centrar el marco en lo dibujado" disabled={soloLectura || !plano} onclick={() => onmarco(plano)}>Centrar</button>
</div>

<style>
  h3 {
    margin: 8px 0 2px;
    font-size: calc(11px * var(--letra));
    font-weight: 600;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    color: var(--texto-suave);
  }

  label,
  .marco {
    display: flex;
    align-items: center;
    min-height: 30px;
  }

  span {
    width: 64px;
    flex-shrink: 0;
    color: var(--texto-suave);
  }

  /* Angosto, para que en la fila entre el nombre entero del marco (aj. 1). */
  .marco label {
    margin-right: 8px;
    color: var(--texto-suave);
  }

  input,
  select,
  button {
    box-sizing: border-box;
    flex: 1;
    min-width: 0;
    height: 26px;
    padding: 0 6px;
    font: inherit;
    color: var(--texto);
    background: var(--fondo, var(--superficie));
    border: 1px solid var(--borde);
    border-radius: 4px;
  }

  .marco > * {
    padding: 0 4px;
  }

  .marco label {
    padding: 0;
  }

  button {
    flex: none;
    margin-left: 4px;
    cursor: pointer;
  }

  button:hover {
    background: var(--hover);
  }

  input:focus,
  select:focus {
    outline: 2px solid var(--acento);
    outline-offset: -1px;
  }

  input[aria-invalid="true"] {
    border-color: var(--error, #d33);
    outline-color: var(--error, #d33);
  }

  :disabled {
    opacity: 0.7;
    cursor: default;
  }

  p {
    margin: 2px 0 4px;
    font-size: calc(12px * var(--letra));
    line-height: 1.3;
    overflow-wrap: anywhere;
    color: var(--texto-suave);
  }

  p.error {
    color: var(--error, #d33);
  }
</style>
