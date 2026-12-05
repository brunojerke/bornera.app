<script lang="ts">
  // Barra de estado inferior: modo, coordenadas en mm, cuadrícula, ajuste,
  // zoom, la pista de la herramienta (cable: qué haría el próximo clic) y
  // avisos. Desde I5b2, cursor y zoom llegan una vez por cuadro (Lienzo).
  //
  // Avisos (T19): un contador fijo de las validaciones, «1 error · 3 avisos»
  // o «Sin avisos». El texto de 4 s de una acción que no se pudo hacer lo
  // tapa y después vuelve el contador. En las escenas que no se editan, solo
  // «Sin avisos».
  import type { Modo } from "./tipos";
  import type { Punto } from "../render/camara";
  import { textoContador } from "./propiedades";
  import { textoCuadricula, textoMm } from "./escala";

  let {
    paso = 1,
    ajuste = true,
    modo,
    zoom,
    cursor,
    aviso = null,
    pista = null,
    cuentaAvisos = null,
  }: {
    /** Paso de la cuadrícula en unidades y si se ajusta a él (I5d1, configuración). */
    paso?: number;
    ajuste?: boolean;
    modo: Modo;
    zoom: number;
    cursor: Punto | null;
    aviso?: string | null;
    pista?: string | null;
    cuentaAvisos?: { errores: number; avisos: number } | null;
  } = $props();

  const contador = $derived(textoContador(cuentaAvisos ?? { errores: 0, avisos: 0 }));
  const conAvisos = $derived(cuentaAvisos !== null && cuentaAvisos.errores + cuentaAvisos.avisos > 0);
</script>

<footer class="estado">
  <span class="modo" class:simulando={modo === "simular"}>
    {modo === "editar" ? "Edición" : "Simulación"}
  </span>
  <span class="dato coordenadas">
    {cursor ? `X ${textoMm(cursor.x)} · Y ${textoMm(cursor.y)}` : "X – · Y –"}
  </span>
  <span class="dato cuadricula">Cuadrícula: {textoCuadricula(paso)}</span>
  <span class="dato ajuste">Ajuste: {ajuste ? "sí" : "no"}</span>
  <span class="dato zoom">Zoom {Math.round(zoom * 100)} %</span>
  {#if pista}
    <span class="pista-herramienta" title={pista}>{pista}</span>
  {:else}
    <span class="espacio"></span>
  {/if}
  <span class="avisos" class:activo={aviso !== null} class:validaciones={aviso === null && conAvisos} role="status" aria-live="polite"
    >{aviso ?? contador}</span
  >
</footer>

<style>
  .estado {
    display: flex;
    align-items: center;
    gap: 16px;
    height: var(--alto-estado);
    padding: 0 10px;
    background: var(--estado);
    border-top: 1px solid var(--borde);
    color: var(--texto-suave);
    font-size: calc(12px * var(--letra));
    white-space: nowrap;
  }

  .modo {
    font-weight: 600;
    color: var(--acento);
  }

  .modo.simulando {
    color: var(--simular);
  }

  .dato {
    font-size: calc(12px * var(--letra));
  }

  /* Ancho fijo para que no salte al moverse el mouse. */
  .coordenadas {
    font-variant-numeric: tabular-nums;
    font-size: calc(11px * var(--letra));
    min-width: 21ch;
  }

  .espacio {
    flex: 1;
  }

  .pista-herramienta {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    color: var(--texto);
  }

  .avisos {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .avisos.activo {
    color: var(--texto);
    font-weight: 600;
  }

  .avisos.validaciones {
    color: var(--aviso);
  }
</style>
