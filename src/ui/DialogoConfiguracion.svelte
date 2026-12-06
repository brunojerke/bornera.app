<script lang="ts">
  // Configuración (I5d1, docs/plan-I5d.md §3 y §4): Herramientas ›
  // Configuración… o Ctrl+,. Cada cambio se aplica en vivo y se guarda en la
  // PC (no en el .brn). «Restablecer» vuelve a los valores por defecto (los de
  // antes de I5d). Esc o «Cerrar» la cierran. Es modal (aria-modal): los
  // atajos del editor no actúan mientras está abierta.
  //
  // Con el modo liviano, lo que él apaga se ve en gris con «(modo liviano)» y
  // el valor que manda; lo elegido antes queda guardado y vuelve al apagarlo.
  import {
    CONFIG_POR_DEFECTO,
    COPIAS,
    efectiva,
    PASOS_CUADRICULA,
    TAMANOS_LETRA,
    textoCopia,
    textoPaso,
    type Configuracion,
    type CopiaConfig,
  } from "./configuracion";

  let {
    config,
    oncambiar,
    oncerrar,
  }: {
    config: Readonly<Configuracion>;
    oncambiar: (c: Configuracion) => void;
    oncerrar: () => void;
  } = $props();

  const ef = $derived(efectiva(config));
  const liviano = $derived(config.liviano);
  const MARCA_LIVIANO = " (modo liviano)";

  let primero = $state<HTMLSelectElement>();
  $effect(() => {
    primero?.focus();
  });

  function cambiar(parcial: Partial<Configuracion>) {
    oncambiar({ ...config, ...parcial });
  }

  function alTecla(e: KeyboardEvent) {
    if (e.key === "Escape") {
      e.preventDefault();
      oncerrar();
    }
  }

  const COPIAS_ORDEN = Object.keys(COPIAS) as CopiaConfig[];
  const esDefecto = $derived(JSON.stringify(config) === JSON.stringify(CONFIG_POR_DEFECTO));
</script>

<svelte:window onkeydown={alTecla} />

<div class="fondo">
  <div class="dialogo" role="dialog" aria-modal="true" aria-labelledby="dialogo-config-titulo">
    <h2 id="dialogo-config-titulo">Configuración</h2>
    <div class="cuerpo">
      <section aria-labelledby="config-apariencia">
        <h3 id="config-apariencia">Apariencia</h3>
        <label class="fila">
          <span>Tema</span>
          <select bind:this={primero} value={config.tema} onchange={(e) => cambiar({ tema: e.currentTarget.value as Configuracion["tema"] })}>
            <option value="oscuro">Oscuro</option>
            <option value="claro">Claro</option>
          </select>
        </label>
        <label class="fila">
          <span>Letra</span>
          <select value={config.letra} onchange={(e) => cambiar({ letra: e.currentTarget.value as Configuracion["letra"] })}>
            <option value="plex">IBM Plex Sans</option>
            <option value="sistema">La del sistema</option>
          </select>
        </label>
        <label class="fila">
          <span>Tamaño de letra</span>
          <select value={String(config.tamanoLetra)} onchange={(e) => cambiar({ tamanoLetra: Number(e.currentTarget.value) as Configuracion["tamanoLetra"] })}>
            {#each TAMANOS_LETRA as t (t)}
              <option value={String(t)}>{t} %</option>
            {/each}
          </select>
        </label>
      </section>

      <section aria-labelledby="config-lienzo">
        <h3 id="config-lienzo">Lienzo</h3>
        <label class="fila casilla" class:pisada={liviano}>
          <span>Cuadrícula visible{liviano ? MARCA_LIVIANO : ""}</span>
          <input type="checkbox" checked={ef.cuadricula} disabled={liviano} onchange={(e) => cambiar({ cuadricula: e.currentTarget.checked })} />
        </label>
        <label class="fila casilla" class:pisada={liviano}>
          <span>Reglas visibles{liviano ? MARCA_LIVIANO : ""}</span>
          <input type="checkbox" checked={ef.reglas} disabled={liviano} onchange={(e) => cambiar({ reglas: e.currentTarget.checked })} />
        </label>
        <label class="fila">
          <span>Paso de la cuadrícula</span>
          <select
            value={String(config.pasoCuadricula)}
            onchange={(e) => cambiar({ pasoCuadricula: Number(e.currentTarget.value) as Configuracion["pasoCuadricula"] })}
          >
            {#each PASOS_CUADRICULA as p (p)}
              <option value={String(p)}>{textoPaso(p)}</option>
            {/each}
          </select>
        </label>
        <label class="fila casilla">
          <span>Ajustar a la cuadrícula</span>
          <input type="checkbox" checked={config.ajuste} onchange={(e) => cambiar({ ajuste: e.currentTarget.checked })} />
        </label>
        <p class="nota">Sin ajuste, se ajusta a 2,5 mm. Los cables siempre llegan a los bornes. El archivo no cambia.</p>
      </section>

      <section aria-labelledby="config-edicion">
        <h3 id="config-edicion">Edición</h3>
        <label class="fila casilla">
          <span>Etiquetado automático</span>
          <input type="checkbox" checked={config.etiquetado} onchange={(e) => cambiar({ etiquetado: e.currentTarget.checked })} />
        </label>
        <p class="nota">Apagado, lo que colocás o pegás llega sin etiqueta (salvo Fase y Neutro). Herramientas › Renumerar todo las ordena.</p>
        <label class="fila" class:pisada={liviano}>
          <span>Parpadeo de lo disparado{liviano ? MARCA_LIVIANO : ""}</span>
          <select value={ef.parpadeo} disabled={liviano} onchange={(e) => cambiar({ parpadeo: e.currentTarget.value as Configuracion["parpadeo"] })}>
            <option value="sistema">Según Windows</option>
            <option value="si">Sí</option>
            <option value="no">No</option>
          </select>
        </label>
        <label class="fila">
          <span>Copia de recuperación</span>
          <select value={config.copia} onchange={(e) => cambiar({ copia: e.currentTarget.value as CopiaConfig })}>
            {#each COPIAS_ORDEN as c (c)}
              <option value={c}>{textoCopia(c)}</option>
            {/each}
          </select>
        </label>
        <p class="nota">Sale tras el primer tiempo sin cambios; si seguís editando, como mucho al segundo.</p>
      </section>

      <section aria-labelledby="config-rendimiento">
        <h3 id="config-rendimiento">Rendimiento</h3>
        <label class="fila casilla">
          <span>Modo liviano</span>
          <input type="checkbox" checked={config.liviano} onchange={(e) => cambiar({ liviano: e.currentTarget.checked })} />
        </label>
        <p class="nota">Apaga la cuadrícula, las reglas, el parpadeo y las transiciones. Al apagarlo, vuelve lo de antes.</p>
      </section>
    </div>
    <div class="acciones">
      <button disabled={esDefecto} onclick={() => oncambiar({ ...CONFIG_POR_DEFECTO })}>Restablecer</button>
      <button class="principal" onclick={oncerrar}>Cerrar</button>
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
    width: min(460px, calc(100vw - 32px));
    max-height: min(560px, calc(100vh - 32px));
    padding: 12px;
    background: var(--superficie);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
  }

  h2 {
    margin: 0;
    font-size: calc(14px * var(--letra));
  }

  .cuerpo {
    display: flex;
    flex-direction: column;
    gap: 10px;
    min-height: 0;
    overflow-y: auto;
    padding-right: 4px;
  }

  section {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  h3 {
    margin: 0;
    font-size: calc(12px * var(--letra));
    font-weight: 600;
    color: var(--texto-suave);
  }

  .fila {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    min-height: 26px;
  }

  .fila span {
    min-width: 0;
    overflow-wrap: anywhere;
  }

  .fila.pisada span {
    color: var(--texto-suave);
  }

  select {
    flex: none;
    width: 170px;
    height: 26px;
    padding: 0 6px;
    font: inherit;
    color: var(--texto);
    background: var(--superficie-2);
    border: 1px solid var(--borde);
    border-radius: var(--radio);
  }

  select:disabled,
  input:disabled {
    opacity: 0.5;
  }

  input[type="checkbox"] {
    flex: none;
    width: 16px;
    height: 16px;
    margin: 0 4px;
    accent-color: var(--acento);
  }

  .nota {
    margin: 0;
    font-size: calc(11px * var(--letra));
    color: var(--texto-suave);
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

  .acciones button:disabled {
    opacity: 0.5;
    cursor: default;
  }

  .acciones button.principal {
    background: var(--acento);
    border-color: var(--acento);
    color: var(--acento-texto);
  }
</style>
