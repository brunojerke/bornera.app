<script lang="ts">
  // Pestañas de las hojas (I4a, D-I4a-2 a 4 A): una tira de 24 px bajo el
  // lienzo, siempre a la vista. Clic elige la hoja; doble clic (o el menú)
  // la renombra; arrastrar una pestaña (o «Mover a la izquierda/derecha» en
  // el menú) la reordena; el menú de clic derecho también la borra. «+»
  // agrega una al final. Si no entran, aparecen ◀ ▶ para correrlas y ▾ con la
  // lista de todas; la que está a la vista siempre se ve entera.
  //
  // No decide nada: cada acción la hace quien la recibe (el documento
  // abierto), que también rechaza un nombre vacío o repetido. En Simular
  // (`bloqueado`) se puede elegir otra hoja (I4b: la simulación es de todas),
  // pero no agregar, renombrar, borrar ni mover. Una hoja con una protección
  // disparada lleva una marca fija en su pestaña (`disparadas`, D-I4b-5 A).
  import { tick } from "svelte";
  import { unaLinea } from "../core/model/meta";

  let {
    nombres,
    activa,
    bloqueado = false,
    disparadas = [],
    onelegir,
    onagregar,
    onrenombrar,
    onborrar,
    onmover,
    onaviso,
  }: {
    nombres: readonly string[];
    activa: number;
    /** En Simular: se elige, pero no se agrega, renombra, borra ni mueve. */
    bloqueado?: boolean;
    /** Las hojas con una protección disparada en Simular (I4b): marca fija, sin parpadeo. */
    disparadas?: readonly number[];
    onelegir: (indice: number) => void;
    onagregar: () => void;
    /** Devuelve por qué no se puede (y la pestaña sigue editando), o null si entró. */
    onrenombrar: (indice: number, nombre: string) => string | null;
    /** Pide borrar la hoja (quien recibe pregunta si tiene componentes). */
    onborrar: (indice: number) => void;
    onmover: (desde: number, hasta: number) => void;
    onaviso: (texto: string) => void;
  } = $props();

  /** Un nombre vacío en el archivo se ve así (el formato acepta cualquier texto). */
  const SIN_NOMBRE = "(sin nombre)";
  /** Ancho de los menús (el de una hoja y la lista ▾), en píxeles. */
  const ANCHO_MENU = 160;
  /** Píxeles que hay que mover el mouse para que un clic pase a arrastre. */
  const UMBRAL_ARRASTRE = 5;

  let lista = $state<HTMLDivElement>();
  let campo = $state<HTMLInputElement>();
  /** La pestaña que se está renombrando; null si ninguna. */
  let editando = $state<number | null>(null);
  let borrador = $state("");
  /** El menú abierto: el de una hoja (clic derecho) o la lista de todas (▾). */
  let menu = $state<{ tipo: "hoja"; indice: number; x: number; y: number } | { tipo: "lista"; x: number; y: number } | null>(null);
  /** Las pestañas no entran: se muestran ◀ ▶ y ▾. */
  let desborda = $state(false);
  let puedeIzquierda = $state(false);
  let puedeDerecha = $state(false);
  /** Arrastre de una pestaña: de cuál, desde dónde, si ya se movió, a qué lugar va y dónde se marca. */
  let arrastre = $state<{ indice: number; x0: number; activo: boolean; destino: number; marca: number } | null>(null);
  /** Después de un arrastre, el clic que llega al soltar no elige. */
  let sinClic = false;

  const nombreVisible = (n: string) => (n.trim() === "" ? SIN_NOMBRE : n);

  // ── Desborde ────────────────────────────────────────────────────────────

  function medirDesborde() {
    const l = lista;
    if (!l) return;
    desborda = l.scrollWidth > l.clientWidth + 1;
    puedeIzquierda = l.scrollLeft > 0;
    puedeDerecha = l.scrollLeft + l.clientWidth < l.scrollWidth - 1;
  }

  /**
   * Corre la tira lo justo para que la activa se vea entera. A mano y no con
   * `scrollIntoView`, que también movería lo de afuera. Cada hoja es un hijo
   * de la lista (la pestaña o, al renombrar, el campo), en orden.
   */
  function mostrarActiva() {
    const l = lista;
    const p = l?.children[activa] as HTMLElement | undefined;
    if (!l || !p) return;
    const izq = p.offsetLeft;
    const der = izq + p.offsetWidth;
    if (izq < l.scrollLeft) l.scrollLeft = izq;
    else if (der > l.scrollLeft + l.clientWidth) l.scrollLeft = der - l.clientWidth;
  }

  function acomodar() {
    mostrarActiva();
    medirDesborde();
  }

  // Otro ancho (la ventana, los paneles): la activa sigue a la vista.
  $effect(() => {
    const l = lista;
    if (!l) return;
    const ro = new ResizeObserver(acomodar);
    ro.observe(l);
    return () => ro.disconnect();
  });

  // Con otras hojas o con otra a la vista: lo mismo, después de dibujarlas.
  $effect(() => {
    void nombres;
    void activa;
    void tick().then(acomodar);
  });

  function correr(sentido: -1 | 1) {
    const l = lista;
    if (!l) return;
    l.scrollBy({ left: sentido * Math.max(80, l.clientWidth * 0.6) });
  }

  function alRueda(e: WheelEvent) {
    const l = lista;
    if (!l || !desborda) return;
    e.preventDefault();
    l.scrollLeft += e.deltaY !== 0 ? e.deltaY : e.deltaX;
  }

  // ── Renombrar ───────────────────────────────────────────────────────────

  async function empezarRenombrar(i: number) {
    if (bloqueado) return;
    menu = null;
    if (i !== activa) onelegir(i);
    editando = i;
    borrador = unaLinea(nombres[i] ?? "");
    await tick();
    campo?.focus();
    campo?.select();
  }

  /** Menú Proyecto › Renombrar hoja (I5b1): como el doble clic en la pestaña. */
  export function renombrar(i: number) {
    void empezarRenombrar(i);
  }

  /** Enter: si el nombre no entra, avisa y sigue editando. */
  function confirmar() {
    const i = editando;
    if (i === null) return;
    const motivo = onrenombrar(i, borrador);
    if (motivo) {
      onaviso(motivo);
      campo?.focus();
      return;
    }
    editando = null;
  }

  /** Al perder el foco: si entra, queda; si no, vuelve el nombre de antes (con el aviso). */
  function alSoltarFoco() {
    const i = editando;
    if (i === null) return;
    const motivo = onrenombrar(i, borrador);
    if (motivo) onaviso(motivo);
    editando = null;
  }

  function alTeclaCampo(e: KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      confirmar();
    } else if (e.key === "Escape") {
      e.preventDefault();
      editando = null;
    }
  }

  // ── Elegir, menú y teclado ──────────────────────────────────────────────

  function alClic(i: number) {
    if (sinClic) {
      sinClic = false;
      return;
    }
    if (editando === null) onelegir(i);
  }

  function abrirMenuHoja(e: MouseEvent, i: number) {
    e.preventDefault();
    if (bloqueado || editando !== null) return;
    // Que no se salga por la derecha (el menú mide unos 160 px).
    menu = { tipo: "hoja", indice: i, x: Math.min(e.clientX, window.innerWidth - ANCHO_MENU - 4), y: e.clientY };
  }

  function abrirLista(e: MouseEvent) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    // Alineada a la derecha del botón: el botón está contra el borde derecho.
    menu = menu?.tipo === "lista" ? null : { tipo: "lista", x: r.right - ANCHO_MENU, y: r.top };
  }

  /** En la tira con el foco: F2 renombra; ← → Inicio y Fin eligen otra (como una lista de pestañas). */
  function alTeclaPestana(e: KeyboardEvent, i: number) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "F2") {
      e.preventDefault();
      void empezarRenombrar(i);
      return;
    }
    const n = nombres.length;
    const destino =
      e.key === "ArrowLeft" ? i - 1 : e.key === "ArrowRight" ? i + 1 : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : null;
    if (destino === null) return;
    e.preventDefault();
    if (destino < 0 || destino >= n || destino === i) return;
    onelegir(destino);
    void tick().then(() => lista?.querySelectorAll<HTMLElement>('[role="tab"]')[activa]?.focus());
  }

  function alTeclaVentana(e: KeyboardEvent) {
    if (menu && e.key === "Escape") {
      e.preventDefault();
      menu = null;
    }
  }

  function alPunteroVentana(e: PointerEvent) {
    // El botón ▾ abre y cierra la lista él solo (si no, se cerraría acá y se volvería a abrir).
    if (menu && !(e.target instanceof Element && e.target.closest(".menu-hojas, .abre-lista"))) menu = null;
  }

  function accionMenu(f: () => void) {
    menu = null;
    f();
  }

  /** Una acción del menú de una hoja: el índice se toma antes de cerrar el menú. */
  function accionHoja(f: (indice: number) => void) {
    const m = menu;
    menu = null;
    if (m?.tipo === "hoja") f(m.indice);
  }

  // ── Arrastrar para reordenar ────────────────────────────────────────────

  function alApretar(e: PointerEvent, i: number) {
    if (bloqueado || editando !== null || e.button !== 0 || nombres.length < 2) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    arrastre = { indice: i, x0: e.clientX, activo: false, destino: i, marca: 0 };
  }

  function alMover(e: PointerEvent) {
    const a = arrastre;
    const l = lista;
    if (!a || !l) return;
    if (!a.activo && Math.abs(e.clientX - a.x0) < UMBRAL_ARRASTRE) return;
    const pestanas = [...l.querySelectorAll<HTMLElement>('[role="tab"]')];
    const otras = pestanas.filter((_, j) => j !== a.indice).map((p) => p.getBoundingClientRect());
    // El lugar en la lista sin la arrastrada: cuántas otras tienen el centro antes del mouse.
    const destino = otras.filter((r) => r.left + r.width / 2 < e.clientX).length;
    const base = l.getBoundingClientRect().left - l.scrollLeft;
    const borde = destino < otras.length ? otras[destino]!.left : (otras.at(-1)?.right ?? 0);
    arrastre = { ...a, activo: true, destino, marca: borde - base };
  }

  function alSoltar() {
    const a = arrastre;
    arrastre = null;
    if (!a?.activo) return;
    sinClic = true;
    if (a.destino !== a.indice) onmover(a.indice, a.destino);
  }
</script>

<svelte:window onkeydown={alTeclaVentana} onpointerdown={alPunteroVentana} />

<div class="pestanas" class:bloqueado>
  {#if desborda}
    <button class="control" aria-label="Hojas anteriores" title="Hojas anteriores" disabled={!puedeIzquierda} onclick={() => correr(-1)}>◀</button>
  {/if}
  <div class="lista" role="tablist" aria-label="Hojas" bind:this={lista} onscroll={medirDesborde} onwheel={alRueda}>
    {#each nombres as nombre, i (i)}
      {#if editando === i}
        <input
          class="campo"
          bind:this={campo}
          bind:value={borrador}
          aria-label="Nombre de la hoja"
          maxlength="60"
          onkeydown={alTeclaCampo}
          onblur={alSoltarFoco}
        />
      {:else}
        <button
          class="pestana"
          class:activa={i === activa}
          class:arrastrada={arrastre?.activo && arrastre.indice === i}
          class:disparada={disparadas.includes(i)}
          role="tab"
          aria-selected={i === activa}
          tabindex={i === activa ? 0 : -1}
          title={disparadas.includes(i) ? `${nombreVisible(nombre)}: hay una protección disparada` : nombreVisible(nombre)}
          onclick={() => alClic(i)}
          ondblclick={() => void empezarRenombrar(i)}
          oncontextmenu={(e) => abrirMenuHoja(e, i)}
          onkeydown={(e) => alTeclaPestana(e, i)}
          onpointerdown={(e) => alApretar(e, i)}
          onpointermove={alMover}
          onpointerup={alSoltar}
          onpointercancel={() => (arrastre = null)}
        >
          <span class="nombre-hoja" class:vacio={nombre.trim() === ""}>{nombreVisible(nombre)}</span>
        </button>
      {/if}
    {/each}
    {#if arrastre?.activo}
      <span class="marca" style:left="{arrastre.marca - 1}px"></span>
    {/if}
  </div>
  {#if desborda}
    <button class="control" aria-label="Hojas siguientes" title="Hojas siguientes" disabled={!puedeDerecha} onclick={() => correr(1)}>▶</button>
    <button class="control abre-lista" aria-label="Todas las hojas" title="Todas las hojas" aria-haspopup="menu" aria-expanded={menu?.tipo === "lista"} onclick={abrirLista}
      >▾</button
    >
  {/if}
  <button class="control agregar" aria-label="Agregar una hoja" title="Agregar una hoja" disabled={bloqueado} onclick={onagregar}>+</button>
</div>

{#if menu}
  <div
    class="menu-hojas"
    role="menu"
    aria-label={menu.tipo === "hoja" ? `Hoja ${nombreVisible(nombres[menu.indice] ?? "")}` : "Todas las hojas"}
    style:left="{Math.max(4, menu.x)}px"
    style:top="{menu.y}px"
    style:width="{ANCHO_MENU}px"
  >
    {#if menu.tipo === "hoja"}
      {@const i = menu.indice}
      <button role="menuitem" onclick={() => accionHoja((j) => void empezarRenombrar(j))}>Renombrar</button>
      <button role="menuitem" disabled={i === 0} onclick={() => accionHoja((j) => onmover(j, j - 1))}>Mover a la izquierda</button>
      <button role="menuitem" disabled={i === nombres.length - 1} onclick={() => accionHoja((j) => onmover(j, j + 1))}>Mover a la derecha</button>
      <button
        role="menuitem"
        disabled={nombres.length <= 1}
        title={nombres.length <= 1 ? "No se puede borrar la única hoja" : undefined}
        onclick={() => accionHoja(onborrar)}>Borrar</button
      >
    {:else}
      {#each nombres as nombre, i (i)}
        <button role="menuitemradio" aria-checked={i === activa} onclick={() => accionMenu(() => onelegir(i))}
          >{nombreVisible(nombre)}</button
        >
      {/each}
    {/if}
  </div>
{/if}

<style>
  .pestanas {
    display: flex;
    align-items: stretch;
    height: 24px;
    flex: none;
    background: var(--fondo);
    border-top: 1px solid var(--borde);
    font-size: calc(12px * var(--letra));
    user-select: none;
  }

  .lista {
    position: relative;
    display: flex;
    flex: 0 1 auto;
    min-width: 0;
    overflow: hidden;
  }

  .pestana,
  .campo {
    flex: none;
    width: auto;
    min-width: 72px;
    max-width: 160px;
    height: 100%;
    padding: 0 10px;
    border: none;
    border-right: 1px solid var(--borde);
    background: transparent;
    color: var(--texto-suave);
    font: inherit;
    font-size: calc(12px * var(--letra));
  }

  .pestana {
    cursor: pointer;
  }

  .pestana:hover:not(:disabled) {
    background: var(--hover);
  }

  .pestana.activa {
    background: var(--superficie);
    color: var(--texto);
    font-weight: 600;
    box-shadow: inset 0 2px 0 var(--acento);
  }

  .pestana.arrastrada {
    opacity: 0.5;
  }

  /* Una protección disparada en esta hoja (I4b, D-I4b-5 A): una barra fija abajo, del color de lo disparado. */
  .pestana.disparada {
    box-shadow: inset 0 -3px 0 var(--sim-disparo);
  }

  .pestana.activa.disparada {
    box-shadow:
      inset 0 2px 0 var(--acento),
      inset 0 -3px 0 var(--sim-disparo);
  }

  .pestana:disabled {
    cursor: default;
    opacity: 0.6;
  }

  .nombre-hoja {
    display: block;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .nombre-hoja.vacio {
    font-style: italic;
  }

  .campo {
    width: 140px;
    background: var(--superficie);
    color: var(--texto);
    outline: 1px solid var(--foco);
    outline-offset: -1px;
  }

  .marca {
    position: absolute;
    top: 2px;
    bottom: 2px;
    width: 2px;
    background: var(--acento);
    pointer-events: none;
  }

  .control {
    flex: none;
    width: 24px;
    height: 100%;
    padding: 0;
    border: none;
    border-right: 1px solid var(--borde);
    background: transparent;
    color: var(--texto-suave);
    font-size: calc(11px * var(--letra));
    cursor: pointer;
  }

  .control:hover:not(:disabled) {
    background: var(--hover);
    color: var(--texto);
  }

  .control:disabled {
    opacity: 0.4;
    cursor: default;
  }

  .agregar {
    font-size: calc(15px * var(--letra));
  }

  .menu-hojas {
    position: fixed;
    z-index: 15;
    display: flex;
    flex-direction: column;
    max-height: 60vh;
    overflow-y: auto;
    padding: 4px 0;
    transform: translateY(-100%);
    background: var(--superficie);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
    box-shadow: 0 4px 12px rgb(0 0 0 / 0.15);
    font-size: calc(12px * var(--letra));
  }

  .menu-hojas button {
    height: 26px;
    padding: 0 12px;
    border: none;
    background: transparent;
    color: var(--texto);
    text-align: left;
    font: inherit;
    cursor: pointer;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .menu-hojas button:hover:not(:disabled) {
    background: var(--hover);
  }

  .menu-hojas button:disabled {
    color: var(--texto-suave);
    cursor: default;
  }

  .menu-hojas button[aria-checked="true"] {
    font-weight: 600;
  }
</style>
