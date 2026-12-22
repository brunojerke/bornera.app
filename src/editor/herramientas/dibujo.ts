// Herramientas Línea (L) y Rectángulo (E) (T65, docs/plan-T65.md): trazar un
// dibujo arrastrando.
//
// - Apretar empieza el trazo donde sea, también sobre un símbolo o un cable:
//   los dibujos no se conectan a nada y acá no se elige ni se arrastra (aj. 1).
// - Soltar lo termina: un `colocarDibujo`, un paso de deshacer. La herramienta
//   sigue activa para dibujar varios.
// - Esc o el botón derecho cancelan el trazo; sin trazo, terminan la
//   herramienta. Soltar fuera del lienzo, otra herramienta, perder el foco o
//   entrar a Simular también lo cancelan: no queda nada ni se gasta un id.
// - Sin largo (línea) o sin ancho o alto (rectángulo) no hay figura: no se ve
//   en la previa ni se crea.
// - Fuera de la grilla no se coloca: la previa va en conflicto y al soltar se
//   avisa. No se recorta, como al mover (T63).
// - Mayús con la línea: horizontal, vertical o a 45°, lo más cercano. Con el
//   rectángulo no hace nada (aj. 2).
//
// Puntos enteros, en el paso de la cuadrícula, como Colocar. La previa va en la
// capa dinámica y pide cuadro solo si cambia lo que se ve.

import { colocarDibujo, type DatosDibujo } from "../../core/model/comandosDibujo";
import { MENSAJE_DIBUJO_FUERA, problemasDibujo, type Dibujo } from "../../core/model/dibujos";
import type { Documento } from "../../core/model/documento";
import { ajustarAGrilla } from "./colocar";
import { NADA, UMBRAL_ARRASTRE_PX, type EventoHerramienta, type Herramienta, type Resultado } from "./tipos";

/** Lo que se traza arrastrando. */
export type FiguraTrazo = "linea" | "rectangulo";
/** La herramienta de dibujo puesta, para marcar su botón: una figura o Texto (T66). */
export type HerramientaFigura = FiguraTrazo | "texto";

/** Lo que dibuja la previa. */
export interface PreviaDibujo {
  dibujo: Dibujo;
  /** Se sale de la grilla: al soltar no se coloca. */
  fuera: boolean;
}

/** Tangente de 22,5°: de la horizontal (o la vertical) a la diagonal, la mitad del camino. */
const TAN_22_5 = Math.SQRT2 - 1;

const PISTAS: Record<FiguraTrazo, string> = {
  linea: "Línea: arrastrá para trazar · Mayús la deja horizontal, vertical o a 45° · Esc termina",
  rectangulo: "Rectángulo: arrastrá de esquina a esquina · Esc termina",
};

export class HerramientaDibujo implements Herramienta {
  /** Dónde empezó el trazo (grilla, y sin ajustar para el umbral) y dónde va; null sin trazo. */
  private trazo: { x0: number; y0: number; ax: number; ay: number; x: number; y: number; movio: boolean } | null = null;
  private _previa: PreviaDibujo | null = null;

  constructor(
    readonly figura: FiguraTrazo,
    private readonly doc: Documento,
    private readonly hoja = 0,
  ) {}

  /** Hay un trazo en curso (el botón apretado). */
  get enGesto(): boolean {
    return this.trazo !== null;
  }

  /** La figura en curso; null sin trazo o si todavía no tiene largo, ancho o alto. */
  get previa(): PreviaDibujo | null {
    return this._previa;
  }

  get pista(): string {
    return this._previa?.fuera ? MENSAJE_DIBUJO_FUERA : PISTAS[this.figura];
  }

  presionar(ev: EventoHerramienta): Resultado {
    if (ev.boton === 2) return this.cancelar();
    if (ev.boton !== 0) return NADA;
    // Si quedó un trazo abierto (se perdió el soltar), este lo reemplaza.
    const habia = this._previa !== null;
    const x = ajustarAGrilla(ev.x, ev.ajuste);
    const y = ajustarAGrilla(ev.y, ev.ajuste);
    this.trazo = { x0: x, y0: y, ax: ev.x, ay: ev.y, x, y, movio: false };
    this._previa = null;
    return habia ? { redibujar: true } : NADA;
  }

  mover(ev: EventoHerramienta): Resultado {
    return this.seguir(ev) ? { redibujar: true } : NADA;
  }

  soltar(ev: EventoHerramienta | null): Resultado {
    if (!this.trazo) return NADA;
    if (ev && !ev.fuera) this.seguir(ev);
    const p = this._previa;
    this.soltarTrazo();
    if (!p || !ev || ev.fuera) return { redibujar: p !== null };
    if (p.fuera) return { redibujar: true, aviso: MENSAJE_DIBUJO_FUERA };
    const { id: _, ...datos } = p.dibujo;
    return { comando: colocarDibujo(this.doc, datos as DatosDibujo, this.hoja), redibujar: true };
  }

  /** Con el botón apretado el trazo sigue afuera; sin trazo no hay nada que esconder. */
  salir(): Resultado {
    return NADA;
  }

  /** Esc o botón derecho: cancela el trazo; sin trazo, termina la herramienta. */
  cancelar(): Resultado {
    if (!this.trazo) return this.terminar();
    this.soltarTrazo();
    return { redibujar: true };
  }

  /** Termina la herramienta (otra herramienta, cambio de escena o de modo): el trazo se descarta. */
  terminar(): Resultado {
    this.soltarTrazo();
    return { redibujar: true, terminar: true };
  }

  private soltarTrazo(): void {
    this.trazo = null;
    this._previa = null;
  }

  /** Lleva el trazo hasta el evento; true si cambió lo que se ve. */
  private seguir(ev: EventoHerramienta): boolean {
    const t = this.trazo;
    if (!t) return false;
    // Un clic que tiembla no es un trazo, aunque cambie de punto con el zoom alejado.
    const empieza = !t.movio && Math.hypot(ev.x - t.ax, ev.y - t.ay) * ev.escala > UMBRAL_ARRASTRE_PX;
    if (empieza) t.movio = true;
    if (!t.movio) return false;
    const p = this.figura === "linea" && ev.mayus ? enAngulo(t.x0, t.y0, ev) : { x: ajustarAGrilla(ev.x, ev.ajuste), y: ajustarAGrilla(ev.y, ev.ajuste) };
    if (p.x === t.x && p.y === t.y) return false;
    t.x = p.x;
    t.y = p.y;
    const habia = this._previa !== null;
    this._previa = this.armar(t.x0, t.y0, t.x, t.y);
    return habia || this._previa !== null;
  }

  private armar(x0: number, y0: number, x: number, y: number): PreviaDibujo | null {
    if (this.figura === "linea" ? x === x0 && y === y0 : x === x0 || y === y0) return null;
    const dibujo: Dibujo =
      this.figura === "linea"
        ? { id: "", tipo: "linea", x1: x0, y1: y0, x2: x, y2: y, trazo: "continuo" }
        : { id: "", tipo: "rectangulo", x: Math.min(x0, x), y: Math.min(y0, y), ancho: Math.abs(x - x0), alto: Math.abs(y - y0), trazo: "continuo" };
    return { dibujo, fuera: problemasDibujo(dibujo).length > 0 };
  }
}

/** El punto horizontal, vertical o a 45° de (x0, y0) más cercano al cursor, en la grilla. */
export function enAngulo(x0: number, y0: number, ev: Pick<EventoHerramienta, "x" | "y" | "ajuste">): { x: number; y: number } {
  const dx = ev.x - x0;
  const dy = ev.y - y0;
  const [ancho, alto] = [Math.abs(dx), Math.abs(dy)];
  if (alto < ancho * TAN_22_5) return { x: ajustarAGrilla(ev.x, ev.ajuste), y: y0 };
  if (ancho < alto * TAN_22_5) return { x: x0, y: ajustarAGrilla(ev.y, ev.ajuste) };
  // El mismo largo en los dos ejes: la diagonal queda justa.
  const d = ajustarAGrilla((ancho + alto) / 2, ev.ajuste);
  return { x: x0 + Math.sign(dx) * d, y: y0 + Math.sign(dy) * d };
}
