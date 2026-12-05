<script lang="ts">
  // Panel «Componentes» (izquierda), plegable (I5a, docs/plan-I5a.md). Sale
  // de la biblioteca de símbolos por carpeta (Fuentes, Protección, Maniobra,
  // Cargas, Sensores, Otros: la tabla del core), con buscador (nombre,
  // sinónimos y etiqueta típica), filtro Todos / Mando / Potencia y una
  // grilla de miniaturas de 40 px (D-I5a-2 A) con el nombre en el tooltip, en
  // aria-label (y como texto oculto, el que buscan los humos) y en el pie.
  // Las carpetas recuerdan si están abiertas (D-I5a-3 A; la primera vez,
  // todas cerradas). Apretar un ítem empieza a colocarlo: arrastrando hasta
  // el lienzo, o clic y después clic en el lienzo. La búsqueda oculta lo que
  // no coincide (no desmonta) y abre las carpetas con resultados.
  // Los canvas de una carpeta se montan la primera vez que se ve abierta,
  // después del primer cuadro nítido, y plegarla no los desmonta.
  // Arriba, el botón de la herramienta cable (W), resaltado mientras está activa.
  import PanelLeftClose from "@lucide/svelte/icons/panel-left-close";
  import PanelLeftOpen from "@lucide/svelte/icons/panel-left-open";
  import Search from "@lucide/svelte/icons/search";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import Folder from "@lucide/svelte/icons/folder";
  import FolderOpen from "@lucide/svelte/icons/folder-open";
  import Cable from "@lucide/svelte/icons/cable";
  import { onDestroy, tick } from "svelte";
  import { SIMBOLOS, etiquetaTipica, type DefinicionSimbolo } from "../core/symbols";
  import { FILTROS, Plegado, agruparPorCarpeta, type Filtro } from "./paleta";
  import { miniatura } from "./miniaturas";
  import { despuesDelArranque } from "./arranque";
  import { registrarMontarTodas } from "./medirMiniaturas";

  let {
    abierta = $bindable(true),
    activo = null,
    desactivada = false,
    cableActivo = false,
    cableDesactivado = false,
    onelegir,
    oncable,
  }: {
    abierta?: boolean;
    /** Tipo del símbolo que se está colocando (se resalta). */
    activo?: string | null;
    /** No se puede colocar (el lienzo muestra una escena de prueba). */
    desactivada?: boolean;
    /** Se apretó un ítem: empieza a colocarse. */
    onelegir?: (def: DefinicionSimbolo, e: PointerEvent) => void;
    /** La herramienta cable está activa (se resalta su botón). */
    cableActivo?: boolean;
    /** No se puede cablear (escena sin editor, o modo Simular). */
    cableDesactivado?: boolean;
    /** Se apretó el botón de la herramienta cable: lo mismo que W. */
    oncable?: () => void;
  } = $props();

  /** La estructura completa, fija: la búsqueda y el filtro solo ocultan. */
  const carpetas = agruparPorCarpeta(SIMBOLOS);
  let busqueda = $state("");
  let filtro = $state<Filtro>("todos");
  /** Cuántos coinciden por carpeta, y los tipos que coinciden. */
  const visibles = $derived.by(() => {
    const cuantos = new Map<string, number>();
    const tipos = new Set<string>();
    for (const c of agruparPorCarpeta(SIMBOLOS, busqueda, filtro)) {
      cuantos.set(c.id, c.simbolos.length);
      for (const d of c.simbolos) tipos.add(d.tipo);
    }
    return { cuantos, tipos };
  });

  /** El almacén del plegado; si el navegador no deja usarlo, en memoria. */
  function almacen(): Storage | null {
    try {
      return localStorage;
    } catch {
      return null;
    }
  }
  const plegado = new Plegado(almacen());
  /** Sube con cada cambio del plegado: `abierto` lo lee para volver a evaluarse. */
  let version = $state(0);
  function abierto(id: string): boolean {
    void version;
    return plegado.abierto(id);
  }

  /**
   * Los canvas se montan después del primer cuadro nítido (C1 de la fase 6),
   * y solo los de carpetas que ya se vieron abiertas (I5a, punto 8). Los
   * botones, de 40 × 40 fijos, se montan desde el principio: nada se corre.
   */
  let arrancada = $state(false);
  /** Carpetas cuyas miniaturas ya se montaron (plegar no las desmonta). */
  let vistas = $state<Record<string, boolean>>({});
  /** P1 de «Probar»: todas montadas mientras mide. */
  let todas = $state(false);
  function marcarVistas(): void {
    if (!arrancada) return;
    for (const c of carpetas) if (!vistas[c.id] && abierto(c.id) && visibles.cuantos.has(c.id)) vistas[c.id] = true;
  }
  despuesDelArranque(() => {
    arrancada = true;
    marcarVistas();
  });
  registrarMontarTodas(async () => {
    todas = true;
    await tick();
    return () => (todas = false);
  });
  onDestroy(() => registrarMontarTodas(null));

  function alternar(e: MouseEvent, id: string): void {
    // El <details> lo maneja el estado, no el navegador.
    e.preventDefault();
    plegado.alternar(id);
    version++;
    marcarVistas();
  }
  function buscar(e: Event & { currentTarget: HTMLInputElement }): void {
    plegado.filtrar(e.currentTarget.value);
    version++;
    marcarVistas();
  }
  function filtrar(f: Filtro): void {
    filtro = f;
    marcarVistas();
  }

  /** El ítem bajo el puntero, para el pie; si no hay, el que se está colocando. */
  let encima = $state<DefinicionSimbolo | null>(null);
  const enPie = $derived(encima ?? SIMBOLOS.find((d) => d.tipo === activo) ?? null);
</script>

<aside class="panel" class:plegado={!abierta} aria-label="Paleta de componentes">
  {#if abierta}
    <div class="cabecera">
      <span>Componentes</span>
      <button
        class="boton-icono"
        title="Plegar paleta"
        aria-label="Plegar paleta"
        aria-expanded="true"
        onclick={() => (abierta = false)}
      >
        <PanelLeftClose size={16} />
      </button>
    </div>

    <button
      class="herramienta"
      class:activo={cableActivo}
      aria-pressed={cableActivo}
      disabled={cableDesactivado}
      title="Dibujar cables: clic en un borne, clic en cada codo y clic en el otro borne"
      onclick={() => oncable?.()}
    >
      <Cable size={14} />Cable (W)
    </button>

    <label class="buscador">
      <Search size={14} />
      <input
        type="search"
        placeholder="Buscar: nombre o K, Q…"
        aria-label="Buscar componente"
        bind:value={busqueda}
        oninput={buscar}
      />
    </label>

    <div class="filtro" role="group" aria-label="Filtro de componentes">
      {#each FILTROS as f (f.id)}
        <button class:activo={filtro === f.id} aria-pressed={filtro === f.id} onclick={() => filtrar(f.id)}>{f.nombre}</button>
      {/each}
    </div>

    <div class="lista">
      {#each carpetas as carpeta (carpeta.id)}
        {@const abre = abierto(carpeta.id)}
        <details class="carpeta" data-carpeta={carpeta.id} open={abre} hidden={!visibles.cuantos.has(carpeta.id)}>
          <summary onclick={(e) => alternar(e, carpeta.id)}>
            <ChevronRight size={12} class="flecha" />
            {#if abre}<FolderOpen size={14} class="icono" />{:else}<Folder size={14} class="icono" />{/if}
            <span class="titulo-carpeta">{carpeta.nombre}</span>
            <!-- La cuenta va por CSS: el texto del título queda solo con el nombre (lo leen los humos). -->
            <span class="cuenta" aria-hidden="true" data-cuenta={visibles.cuantos.get(carpeta.id) ?? 0}></span>
          </summary>
          <ul>
            {#each carpeta.simbolos as def (def.tipo)}
              <li hidden={!visibles.tipos.has(def.tipo)}>
                <button
                  class="item"
                  class:activo={activo === def.tipo}
                  aria-pressed={activo === def.tipo}
                  aria-label={def.nombre}
                  disabled={desactivada}
                  title={desactivada ? `${def.nombre} (volvé al documento para colocar)` : def.nombre}
                  onpointerdown={(e) => onelegir?.(def, e)}
                  onpointerenter={() => (encima = def)}
                  onpointerleave={() => (encima = null)}
                >
                  {#if arrancada && (todas || vistas[carpeta.id])}
                    <canvas use:miniatura={def} aria-hidden="true"></canvas>
                  {/if}
                  <span class="oculto">{def.nombre}</span>
                </button>
              </li>
            {/each}
          </ul>
        </details>
      {/each}
      {#if visibles.tipos.size === 0}
        <p class="vacio">Ningún componente coincide.</p>
      {/if}
    </div>

    <div class="pie" aria-live="polite">
      {#if enPie}
        <span class="pie-nombre">{enPie.nombre}</span>
        {#if etiquetaTipica(enPie)}<span class="pie-etiqueta">{etiquetaTipica(enPie)}</span>{/if}
      {:else}
        <span class="pie-ayuda">Arrastrá un componente al lienzo</span>
      {/if}
    </div>
  {:else}
    <button
      class="boton-icono"
      title="Mostrar paleta"
      aria-label="Mostrar paleta"
      aria-expanded="false"
      onclick={() => (abierta = true)}
    >
      <PanelLeftOpen size={16} />
    </button>
  {/if}
</aside>

<style>
  .panel {
    display: flex;
    flex-direction: column;
    width: var(--ancho-paleta);
    flex-shrink: 0;
    min-height: 0;
    background: var(--superficie);
    border-right: 1px solid var(--borde);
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
    height: 30px;
    padding: 0 2px 0 10px;
    font-weight: 600;
    color: var(--texto-suave);
    text-transform: uppercase;
    font-size: 11px;
    letter-spacing: 0.05em;
    border-bottom: 1px solid var(--borde);
    margin-bottom: 6px;
  }

  .herramienta {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 8px 6px;
    padding: 3px 8px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    background: transparent;
    text-align: left;
    cursor: pointer;
  }

  .herramienta:hover:not(:disabled) {
    background: var(--hover);
  }

  .herramienta.activo {
    background: var(--acento);
    border-color: var(--acento);
    color: var(--acento-texto);
  }

  .herramienta:disabled {
    color: var(--texto-suave);
    cursor: default;
  }

  .buscador {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 0 8px 6px;
    padding: 0 8px;
    height: 26px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    background: var(--superficie-2);
    color: var(--texto-suave);
  }

  .buscador:focus-within {
    border-color: var(--foco);
  }

  .buscador input {
    flex: 1;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
  }

  /* Filtro: tres botones pegados, el elegido con el acento. */
  .filtro {
    display: flex;
    margin: 0 8px 6px;
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    overflow: hidden;
  }

  .filtro button {
    flex: 1;
    padding: 2px 0;
    border: 0;
    border-left: 1px solid var(--borde);
    background: transparent;
    font-size: 11px;
    color: var(--texto-suave);
    cursor: pointer;
  }

  .filtro button:first-child {
    border-left: 0;
  }

  .filtro button:hover:not(.activo) {
    background: var(--hover);
  }

  .filtro button.activo {
    background: var(--acento);
    color: var(--acento-texto);
  }

  .lista {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    padding: 0 4px 8px;
    border-top: 1px solid var(--borde);
  }

  summary {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 26px;
    padding: 0 6px;
    font-weight: 600;
    cursor: pointer;
    list-style: none;
    border-bottom: 1px solid var(--borde);
  }

  summary::-webkit-details-marker {
    display: none;
  }

  summary:hover {
    background: var(--hover);
  }

  /* Los íconos son componentes hijos: :global para alcanzar su <svg>. */
  summary :global(.flecha) {
    color: var(--texto-suave);
    transition: transform 0.12s;
  }

  summary :global(.icono) {
    color: var(--texto-suave);
  }

  details[open] > summary :global(.flecha) {
    transform: rotate(90deg);
  }

  .titulo-carpeta {
    flex: 1;
  }

  .cuenta {
    min-width: 18px;
    padding: 0 4px;
    border-radius: 8px;
    background: var(--superficie-2);
    color: var(--texto-suave);
    font-size: 10px;
    font-weight: 500;
    text-align: center;
  }

  .cuenta::before {
    content: attr(data-cuenta);
  }

  /*
   * Grilla de casillas de 40 px con 4 de espacio (T38, ajuste 1): 4 × 40 +
   * 3 × 4 = 172 px, y quedan 174 con la barra de scroll de WebView2 (17 px)
   * a la vista: 200 − 1 de borde − 8 de padding − 17. Sin sangría a la
   * izquierda, para que entren las 4. Sin scroll horizontal.
   */
  ul {
    display: grid;
    grid-template-columns: repeat(4, 40px);
    gap: 4px;
    margin: 0;
    padding: 4px 0 6px;
    list-style: none;
  }

  li[hidden] {
    display: none;
  }

  .item {
    display: block;
    position: relative;
    width: 40px;
    height: 40px;
    padding: 1px;
    border: 1px solid transparent;
    border-radius: var(--radio);
    background: transparent;
    cursor: grab;
  }

  .item canvas {
    display: block;
    width: 36px;
    height: 36px;
  }

  /* El nombre, solo para lectores de pantalla y para buscar el ítem por su texto. */
  .oculto {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }

  .item:hover:not(:disabled) {
    background: var(--hover);
    border-color: var(--borde);
  }

  /* Con el trazo del tema sobre el fondo: se resalta el borde, no se rellena. */
  .item.activo {
    border-color: var(--acento);
    background: var(--hover);
  }

  .item:disabled {
    opacity: 0.45;
    cursor: default;
  }

  .vacio {
    margin: 8px;
    color: var(--texto-suave);
  }

  /* Pie: nombre y etiqueta típica del ítem bajo el puntero o del que se coloca. */
  .pie {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 24px;
    flex-shrink: 0;
    padding: 0 8px;
    border-top: 1px solid var(--borde);
    background: var(--superficie-2);
    font-size: 11px;
    white-space: nowrap;
    overflow: hidden;
  }

  .pie-nombre {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pie-etiqueta {
    padding: 0 4px;
    border: 1px solid var(--borde);
    border-radius: 3px;
    font-family: var(--fuente-mono);
    color: var(--texto-suave);
  }

  .pie-ayuda {
    color: var(--texto-suave);
  }
</style>
