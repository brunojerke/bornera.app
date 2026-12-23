// Miniaturas de la paleta (fase 6, T38; D10-A y D29-A): cada ítem registra su
// canvas, que la paleta monta después del primer cuadro nítido del lienzo
// (C1). Desde I5a solo se montan las de carpetas que se vieron abiertas: una
// carpeta que se abre después del arranque dibuja las suyas al registrarse;
// plegarla no las desmonta y la búsqueda solo las oculta. Se rehacen solo
// con un tema o un dpr nuevo. Nada corre por cuadro.

import type { DefinicionSimbolo } from "../core/symbols";
import { dibujarMiniatura } from "../render/miniatura";
import { despuesDelArranque } from "./arranque";
import { observarTema } from "./tema";

/** Marca de `performance` cuando quedan dibujadas por primera vez (la mira el humo de T38). */
export const MARCA_MINIATURAS = "bornera:miniaturas";
/** Marca de cuando se monta el primer canvas (C1: después de la de arranque; la mira el humo de T38). */
export const MARCA_MONTADAS = "bornera:miniaturas-montadas";

/** Lo que la clase lee del entorno; en los tests, falsos. */
export interface EntornoMiniaturas {
  /** Color del trazo de los símbolos (`--simbolo` del tema). */
  color(): string;
  dpr(): number;
  /** El contexto 2D de un canvas registrado. */
  contexto(canvas: HTMLCanvasElement): CanvasRenderingContext2D | null;
}

export class Miniaturas {
  private readonly items = new Map<HTMLCanvasElement, DefinicionSimbolo>();
  /** Con qué tema y dpr están dibujadas; null antes del arranque. */
  private hecho: { color: string; dpr: number } | null = null;

  constructor(private readonly entorno: EntornoMiniaturas) {}

  /** Un ítem nuevo: si ya arrancó, se dibuja ahora (uno solo). */
  registrar(canvas: HTMLCanvasElement, def: DefinicionSimbolo): void {
    this.items.set(canvas, def);
    if (this.hecho) this.dibujar(canvas, def, this.hecho.dpr, this.hecho.color);
  }

  quitar(canvas: HTMLCanvasElement): void {
    this.items.delete(canvas);
  }

  get cantidad(): number {
    return this.items.size;
  }

  get arrancada(): boolean {
    return this.hecho !== null;
  }

  /**
   * Dibuja todas si el tema o el dpr cambiaron desde la última vez (o si
   * todavía no se dibujaron). Devuelve cuántas dibujó.
   */
  actualizar(): number {
    const color = this.entorno.color();
    const dpr = this.entorno.dpr();
    if (this.hecho && this.hecho.color === color && this.hecho.dpr === dpr) return 0;
    return this.todas(color, dpr);
  }

  /** Todas de cero, aunque nada haya cambiado: lo que mide P1. Devuelve cuántas. */
  rehacer(): number {
    return this.todas(this.entorno.color(), this.entorno.dpr());
  }

  private todas(color: string, dpr: number): number {
    this.hecho = { color, dpr };
    for (const [canvas, def] of this.items) this.dibujar(canvas, def, dpr, color);
    return this.items.size;
  }

  private dibujar(canvas: HTMLCanvasElement, def: DefinicionSimbolo, dpr: number, color: string): void {
    const ctx = this.entorno.contexto(canvas);
    if (ctx) dibujarMiniatura(ctx, def, dpr, color);
  }
}

let unica: Miniaturas | null = null;

/**
 * Las miniaturas de la app: se crean la primera vez, esperan el primer cuadro
 * nítido y escuchan el tema y el dpr. Solo en el navegador.
 */
export function miniaturas(): Miniaturas {
  if (unica) return unica;
  const m = new Miniaturas({
    color: () => getComputedStyle(document.documentElement).getPropertyValue("--simbolo").trim() || "#000",
    dpr: () => window.devicePixelRatio || 1,
    contexto: (canvas) => canvas.getContext("2d"),
  });
  unica = m;
  despuesDelArranque(() => {
    m.actualizar();
    performance.mark(MARCA_MINIATURAS);
    observarTema(() => m.actualizar());
    // El dpr cambia al pasar a otra pantalla o con el zoom: se vuelve a armar la consulta.
    const observarDpr = () => {
      const consulta = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
      consulta.addEventListener(
        "change",
        () => {
          m.actualizar();
          observarDpr();
        },
        { once: true },
      );
    };
    observarDpr();
  });
  return m;
}

let montada = false;

/** Acción de Svelte: `<canvas use:miniatura={def}>` registra el canvas y lo quita al desmontarse. */
export function miniatura(canvas: HTMLCanvasElement, def: DefinicionSimbolo): { destroy(): void } {
  const m = miniaturas();
  if (!montada) {
    montada = true;
    performance.mark(MARCA_MONTADAS);
  }
  m.registrar(canvas, def);
  return { destroy: () => m.quitar(canvas) };
}

/**
 * Desde I5a el panel monta solo los canvas de las carpetas abiertas: para
 * que P1 (medirMiniaturas.ts) siga midiendo las 53, el panel deja acá cómo
 * montar todas; devuelve con qué volver a como estaba (plan I5a, punto 8).
 * Está acá, y no en la medición, para que el arranque no la arrastre.
 */
let comoMontarTodas: (() => Promise<() => void>) | null = null;

export function registrarMontarTodas(f: (() => Promise<() => void>) | null): void {
  comoMontarTodas = f;
}

export const montarTodas = () => comoMontarTodas;
