<script lang="ts">
  // Pregunta antes de borrar una hoja con componentes (I4a, cambio a la §4 del
  // plan de fase). Una hoja vacía se borra sin preguntar; las dos se deshacen.
  // El foco arranca en Cancelar y Esc es Cancelar. Es modal (aria-modal), así
  // `hayModal()` frena los atajos del editor mientras está abierto.
  let {
    nombre,
    componentes,
    cables,
    onresponder,
  }: {
    nombre: string;
    componentes: number;
    cables: number;
    onresponder: (borrar: boolean) => void;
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
  const contenido = $derived(
    cables > 0
      ? `${cuantos(componentes, "componente", "componentes")} y ${cuantos(cables, "cable", "cables")}`
      : cuantos(componentes, "componente", "componentes"),
  );
</script>

<svelte:window onkeydown={alTecla} />

<div class="fondo">
  <div
    class="dialogo"
    role="dialog"
    aria-modal="true"
    aria-labelledby="dialogo-borrar-hoja-titulo"
    aria-describedby="dialogo-borrar-hoja-texto"
  >
    <h2 id="dialogo-borrar-hoja-titulo">¿Borrar la hoja?</h2>
    <p id="dialogo-borrar-hoja-texto">«{nombre}» tiene {contenido}. Se puede deshacer con Ctrl+Z.</p>
    <div class="acciones">
      <button class="principal" onclick={() => onresponder(true)}>Borrar</button>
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
