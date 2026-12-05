<script lang="ts">
  // Reglas en mm arriba y a la izquierda del lienzo (I5b2, docs/plan-I5b.md §5).
  // Son hijos directos de la grilla de `.lienzo` (Lienzo.svelte): la esquina,
  // la regla de arriba y la de la izquierda. No tienen rAF propio: el lienzo
  // llama a `mostrar` una vez por cuadro (con la barra de estado) y acá solo
  // se redibuja si cambió la cámara, el tamaño, el dpr o el tema. La posición
  // del mouse es una línea que se mueve por CSS, sin redibujar.
  import { onMount } from "svelte";
  import { ANCHO_REGLA, dibujarRegla, FUENTE_REGLAS, type ColoresRegla } from "./reglas";
  import { temaActual } from "./tema";

  /** Letra de los números: Plex o la del sistema (I5d1, configuración). */
  let { fuente = FUENTE_REGLAS }: { fuente?: string } = $props();

  let sup: HTMLCanvasElement;
  let izq: HTMLCanvasElement;
  let lineaSup: HTMLDivElement;
  let lineaIzq: HTMLDivElement;

  let clave = "";
  /** Lo último que se dibujó, para redibujar una vez si la letra llega después (I5c). */
  let ultimo: [number, number, number, number, number, number] | null = null;

  // El canvas no espera a la letra como el texto del DOM: si el primer cuadro
  // salió con la del sistema, se redibuja una sola vez cuando llega.
  onMount(() => {
    let vivo = true;
    if (document.fonts.check(fuente, "0123456789")) return;
    document.fonts
      .load(fuente, "0123456789")
      .then(() => {
        if (!vivo || !ultimo) return;
        clave = "";
        mostrar(...ultimo);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  });
  // Cambió la letra en la configuración: se redibuja ya, sin esperar un cuadro del lienzo.
  $effect(() => {
    void fuente;
    if (ultimo) {
      clave = "";
      mostrar(...ultimo);
    }
  });

  let tema = "";
  let colores: ColoresRegla = { fondo: "#000", marca: "#888", texto: "#ccc" };

  function leerColores() {
    const css = getComputedStyle(sup);
    const leer = (n: string, otro: string) => css.getPropertyValue(n).trim() || otro;
    colores = { fondo: leer("--regla", colores.fondo), marca: leer("--regla-marca", colores.marca), texto: leer("--regla-texto", colores.texto) };
  }

  function preparar(c: HTMLCanvasElement, ancho: number, alto: number, dpr: number): CanvasRenderingContext2D | null {
    const w = Math.max(1, Math.round(ancho * dpr));
    const h = Math.max(1, Math.round(alto * dpr));
    if (c.width !== w) c.width = w;
    if (c.height !== h) c.height = h;
    const ctx = c.getContext("2d");
    ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
    return ctx;
  }

  /**
   * Redibuja las dos reglas si cambió algo de lo que muestran. `x`, `y` y
   * `zoom` son los de la cámara; `ancho` y `alto`, los del lienzo en px CSS.
   * Devuelve si dibujó.
   */
  export function mostrar(x: number, y: number, zoom: number, ancho: number, alto: number, dpr: number): boolean {
    if (!sup || !izq || ancho <= 0 || alto <= 0) return false;
    const t = temaActual();
    const k = `${x}|${y}|${zoom}|${ancho}|${alto}|${dpr}|${t}|${fuente}`;
    if (k === clave) return false;
    clave = k;
    ultimo = [x, y, zoom, ancho, alto, dpr];
    if (t !== tema) {
      tema = t;
      leerColores();
    }
    const cs = preparar(sup, ancho, ANCHO_REGLA, dpr);
    if (cs) dibujarRegla(cs, true, x, ancho, zoom, colores, fuente);
    const ci = preparar(izq, ANCHO_REGLA, alto, dpr);
    if (ci) dibujarRegla(ci, false, y, alto, zoom, colores, fuente);
    return true;
  }

  /** La posición del mouse en px CSS del lienzo; null: fuera. */
  export function moverCursor(px: number | null, py: number | null) {
    if (!lineaSup || !lineaIzq) return;
    lineaSup.style.display = px === null ? "none" : "";
    lineaIzq.style.display = py === null ? "none" : "";
    if (px !== null) lineaSup.style.transform = `translateX(${Math.round(px)}px)`;
    if (py !== null) lineaIzq.style.transform = `translateY(${Math.round(py)}px)`;
  }
</script>

<div class="esquina" aria-hidden="true"></div>
<div class="regla sup" aria-hidden="true">
  <canvas bind:this={sup}></canvas>
  <div class="linea" bind:this={lineaSup} style="display: none"></div>
</div>
<div class="regla izq" aria-hidden="true">
  <canvas bind:this={izq}></canvas>
  <div class="linea" bind:this={lineaIzq} style="display: none"></div>
</div>

<style>
  .esquina {
    grid-row: 1;
    grid-column: 1;
    background: var(--regla);
    border-right: 1px solid var(--regla-marca);
    border-bottom: 1px solid var(--regla-marca);
  }

  .regla {
    position: relative;
    overflow: hidden;
    background: var(--regla);
    min-width: 0;
    min-height: 0;
  }

  .sup {
    grid-row: 1;
    grid-column: 2;
  }

  .izq {
    grid-row: 2;
    grid-column: 1;
  }

  canvas {
    position: absolute;
    left: 0;
    top: 0;
    display: block;
  }

  .sup canvas {
    width: 100%;
    height: 100%;
  }

  .izq canvas {
    width: 100%;
    height: 100%;
  }

  .linea {
    position: absolute;
    left: 0;
    top: 0;
    background: var(--acento);
    pointer-events: none;
    will-change: transform;
  }

  .sup .linea {
    width: 1px;
    height: 100%;
  }

  .izq .linea {
    width: 100%;
    height: 1px;
  }
</style>
