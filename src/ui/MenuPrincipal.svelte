<script lang="ts">
  // Menú superior (I5b1, docs/plan-I5b.md §2): Archivo, Editar, Ver,
  // Insertar, Proyecto y Simulación. La estructura y el teclado están en
  // menu.ts; acá se dibuja, se pone el foco y se escuchan las teclas.
  //
  // Las teclas se escuchan en la fase de captura de la ventana: con el menú
  // abierto, las suyas (flechas, Enter, Esc…) no llegan al lienzo ni a los
  // atajos de Ventana (Esc no deselecciona, Espacio no hace la mano). Las
  // demás cierran el menú y siguen su camino.
  import { hayModal } from "../editor/punteros";
  import { abrir, AltSola, menuDeLetra, menus, teclaAbierto, type EstadoMenu, type Habilitada, type IdOpcion } from "./menu";

  let {
    recientes = null,
    habilitada,
    marcada,
    onhacer,
  }: {
    /** Abrir reciente: las rutas (la más nueva primero); null en el navegador. */
    recientes?: readonly string[] | null;
    /** Si una opción se puede hacer ahora (si no, gris). */
    habilitada: Habilitada;
    /** Si una casilla (Ver › paneles) está marcada. */
    marcada: (id: IdOpcion) => boolean;
    onhacer: (id: IdOpcion) => void;
  } = $props();

  const lista = $derived(menus(recientes));
  let estado = $state<EstadoMenu | null>(null);
  /** Abierto con el teclado: se subrayan las letras de Alt+letra. */
  let porTeclado = $state(false);
  let raiz: HTMLElement;
  /** Lo que tenía el foco antes de abrir: vuelve ahí al cerrar. */
  let focoPrevio: Element | null = null;
  const alt = new AltSola();

  function abrirMenu(i: number, teclado: boolean) {
    if (estado === null) focoPrevio = document.activeElement;
    porTeclado = teclado;
    const e = abrir(lista, i, habilitada);
    // Con el mouse no se marca ninguna opción (como en Windows).
    estado = teclado ? e : { abierto: e.abierto, opcion: null };
    if (teclado) enfocar();
  }

  function cerrar(devolverFoco = true) {
    if (estado === null) return;
    estado = null;
    porTeclado = false;
    const previo = focoPrevio;
    focoPrevio = null;
    if (!devolverFoco) return;
    if (previo instanceof HTMLElement && previo.isConnected && !raiz.contains(previo)) previo.focus();
    else if (document.activeElement instanceof HTMLElement && raiz.contains(document.activeElement)) document.activeElement.blur();
  }

  function hacer(id: IdOpcion) {
    if (!habilitada(id)) return;
    cerrar();
    onhacer(id);
  }

  /** Lleva el foco del DOM a la opción marcada (o al título del menú), después de dibujar. */
  function enfocar() {
    queueMicrotask(() => {
      const e = estado;
      if (!e || !raiz) return;
      const sel = e.opcion === null ? `[data-menu="${e.abierto}"]` : `[data-menu="${e.abierto}"] ~ [role="menu"] [data-opcion="${e.opcion}"]`;
      raiz.querySelector<HTMLElement>(sel)?.focus();
    });
  }

  function alBajarTecla(e: KeyboardEvent) {
    const armaAlt = alt.bajar(e);
    if (estado !== null) {
      const r = teclaAbierto(lista, estado, e, habilitada);
      if (r === null) {
        // No es del menú: se cierra y la tecla sigue (F5, Ctrl+S, Alt+F4…).
        cerrar();
        return;
      }
      e.preventDefault();
      e.stopImmediatePropagation();
      if (r.tipo === "cerrar") {
        // Alt cierra al bajar: que al soltarla no lo vuelva a abrir.
        alt.cancelar();
        cerrar();
      } else if (r.tipo === "hacer") hacer(r.id);
      else {
        porTeclado = true;
        estado = r.estado;
        enfocar();
      }
      return;
    }
    if (armaAlt || hayModal()) return;
    if (e.key === "F10" && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey) {
      // F10: el primero. Sin esto, el navegador lleva el foco a su propio menú.
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) abrirMenu(0, true);
      return;
    }
    const i = menuDeLetra(lista, e);
    if (i !== null) {
      e.preventDefault();
      e.stopImmediatePropagation();
      abrirMenu(i, true);
    }
  }

  function alSubirTecla(e: KeyboardEvent) {
    if (!alt.subir(e)) return;
    // Alt sola: abre el primero (o cierra, si ya estaba abierto). preventDefault:
    // en el navegador, Alt llevaría el foco a su barra.
    e.preventDefault();
    if (estado !== null) cerrar();
    else if (!hayModal()) abrirMenu(0, true);
  }

  function alApretar(e: PointerEvent) {
    alt.cancelar();
    if (estado !== null && !raiz.contains(e.target as Node)) cerrar(false);
  }

  function alClicTitulo(i: number, e: MouseEvent) {
    // Un clic de teclado (Enter o Espacio sobre el título) no llega acá: lo atiende `alBajarTecla`.
    if (estado?.abierto === i) cerrar();
    else abrirMenu(i, e.detail === 0);
  }

  /** Con un menú abierto, pasar por otro título lo abre (como en cualquier programa). */
  function alEntrarTitulo(i: number) {
    if (estado !== null && estado.abierto !== i) {
      estado = { abierto: i, opcion: null };
      porTeclado = false;
    }
  }

  function alEntrarOpcion(j: number) {
    if (estado) estado = { abierto: estado.abierto, opcion: j };
  }
</script>

<svelte:window
  onkeydowncapture={alBajarTecla}
  onkeyupcapture={alSubirTecla}
  onpointerdowncapture={alApretar}
  onblur={() => {
    alt.cancelar();
    cerrar(false);
  }}
/>

<nav class="menu-principal" aria-label="Menú principal" bind:this={raiz}>
  <div class="barra-menu" role="menubar" aria-label="Menú principal">
    {#each lista as m, i (m.id)}
      <div class="raiz">
        <button
          class="titulo"
          class:abierto={estado?.abierto === i}
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={estado?.abierto === i}
          data-menu={i}
          onclick={(e) => alClicTitulo(i, e)}
          onpointerenter={() => alEntrarTitulo(i)}
        >
          {#if porTeclado}<u>{m.texto[0]}</u>{m.texto.slice(1)}{:else}{m.texto}{/if}
        </button>
        {#if estado?.abierto === i}
          <div class="desplegable" role="menu" aria-label={m.texto}>
            {#each m.entradas as en, j (en === "separador" ? `s${j}` : en.id)}
              {#if en === "separador"}
                <div class="separador" role="separator"></div>
              {:else}
                <button
                  class="opcion"
                  class:foco={estado.opcion === j}
                  role={en.casilla ? "menuitemcheckbox" : "menuitem"}
                  aria-checked={en.casilla ? marcada(en.id) : undefined}
                  disabled={!habilitada(en.id)}
                  title={en.detalle}
                  data-opcion={j}
                  onclick={() => hacer(en.id)}
                  onpointerenter={() => alEntrarOpcion(j)}
                >
                  <span class="marca" aria-hidden="true">{en.casilla && marcada(en.id) ? "✓" : ""}</span>
                  <span class="texto">{en.texto}</span>
                  <span class="atajo">{en.atajo ?? ""}</span>
                </button>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    {/each}
  </div>
</nav>

<style>
  .menu-principal {
    height: var(--alto-menu);
    padding: 0 4px;
    background: var(--menu);
    border-bottom: 1px solid var(--borde);
  }

  .barra-menu {
    display: flex;
    height: 100%;
  }

  .raiz {
    position: relative;
  }

  .titulo {
    height: 100%;
    padding: 0 8px;
    border: 0;
    border-radius: calc(var(--radio) - 2px);
    background: transparent;
    cursor: default;
  }

  .titulo:hover,
  .titulo.abierto {
    background: var(--hover);
  }

  .desplegable {
    position: absolute;
    top: 100%;
    left: 0;
    z-index: 20;
    min-width: 240px;
    max-width: calc(100vw - 16px);
    padding: 4px;
    background: var(--superficie);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    box-shadow: 0 6px 20px rgb(0 0 0 / 0.25);
  }

  .opcion {
    display: grid;
    grid-template-columns: 16px 1fr auto;
    align-items: center;
    gap: 6px;
    width: 100%;
    height: 26px;
    padding: 0 8px 0 4px;
    border: 0;
    border-radius: calc(var(--radio) - 2px);
    background: transparent;
    text-align: left;
    cursor: default;
    white-space: nowrap;
  }

  .opcion.foco:not(:disabled) {
    background: var(--hover);
  }

  /* La opción con el foco ya se marca con el fondo: sin el contorno general. */
  .opcion:focus-visible {
    outline: none;
  }

  .opcion:disabled {
    color: var(--texto-suave);
    opacity: 0.5;
  }

  .texto {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .marca {
    text-align: center;
  }

  .atajo {
    padding-left: 16px;
    color: var(--texto-suave);
    font-size: calc(12px * var(--letra));
  }

  .separador {
    height: 1px;
    margin: 4px 6px;
    background: var(--borde);
  }
</style>
