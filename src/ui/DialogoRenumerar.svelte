<script lang="ts">
  // Pregunta antes de «Renumerar todo» (I5d2, docs/plan-I5d.md §6): cuántas
  // etiquetas cambian. Se deshace con un Ctrl+Z. El foco arranca en Cancelar y
  // Esc es Cancelar. Es modal (aria-modal), así `hayModal()` frena los atajos
  // del editor mientras está abierto.
  let {
    titulares,
    contactos,
    onresponder,
  }: {
    titulares: number;
    contactos: number;
    onresponder: (renumerar: boolean) => void;
  } = $props();

  let cancelar = $state<HTMLButtonElement>();

  $effect(() => {
    cancelar?.focus();
  });

  function alTecla(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      onresponder(false);
    }
  }

  const cuantos = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
  const total = $derived(titulares + contactos);
  const detalle = $derived(
    contactos > 0
      ? `${cuantos(titulares, "componente", "componentes")} y ${cuantos(contactos, "contacto", "contactos")} que los siguen`
      : cuantos(titulares, "componente", "componentes"),
  );
</script>

<svelte:window onkeydown={alTecla} />

<div class="fondo">
  <div
    class="dialogo"
    role="dialog"
    aria-modal="true"
    aria-labelledby="dialogo-renumerar-titulo"
    aria-describedby="dialogo-renumerar-texto"
  >
    <h2 id="dialogo-renumerar-titulo">¿Renumerar todo?</h2>
    <p id="dialogo-renumerar-texto">
      {total === 1 ? "Cambia 1 etiqueta" : `Cambian ${total} etiquetas`}: {detalle}. Fase y Neutro no cambian. Se puede deshacer con Ctrl+Z.
    </p>
    <div class="acciones">
      <button class="principal" onclick={() => onresponder(true)}>Renumerar</button>
      <button bind:this={cancelar} onclick={() => onresponder(false)}>Cancelar</button>
    </div>
  </div>
</div>

<style>
  .fondo {
    position: fixed;
    inset: 0;
    z-index: 20;
    display: grid;
    place-items: center;
    background: rgb(0 0 0 / 0.4);
  }

  .dialogo {
    display: flex;
    flex-direction: column;
    gap: 8px;
    width: min(420px, calc(100vw - 32px));
    padding: 12px;
    background: var(--superficie);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
  }

  h2 {
    margin: 0;
    font-size: calc(14px * var(--letra));
  }

  p {
    margin: 0;
    font-size: calc(13px * var(--letra));
    overflow-wrap: anywhere;
  }

  .acciones {
    display: flex;
    justify-content: flex-end;
    gap: 6px;
    margin-top: 4px;
  }

  .acciones button {
    height: 28px;
    padding: 0 12px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    background: transparent;
    cursor: pointer;
  }

  .acciones button.principal {
    background: var(--acento);
    border-color: var(--acento);
    color: var(--acento-texto);
  }
</style>
