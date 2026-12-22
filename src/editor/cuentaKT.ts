// Cuenta regresiva del KT (T59; docs/plan-T59.md, D-TM-5 A, D-T59-1 y 2 A,
// D-T59-3 B).
//
// - Texto: hasta 59 s, segundos enteros hacia arriba («42 s», «9 s», nunca
//   «0 s»); desde 60 s, minutos y segundos («1:05»). Sin décimas: a 10 Hz cada
//   cuadro recompone el lienzo entero y cuesta +44 ms/s en la PC (R12 de T59).
// - Refresco: un solo turno para todas las cuentas a la vista, al próximo
//   cambio de texto (1 Hz por cuenta), y como mucho uno por ranura de 100 ms
//   del tiempo de la simulación: con muchas cuentas desfasadas, ≤ 10
//   cuadros/s. Solo lee: no adelanta ni atrasa el motor.
//   Sin cuentas que corran a la vista (Pausa, detenida, oculta, otra hoja o
//   Editar), ningún turno. El vencimiento lo dibuja el turno del reloj (T57).
//
// Sin DOM: se prueba en Node con un reloj falso.

import { leerTiempo, textoTiempo, TIEMPO_INICIAL_MS } from "../core/symbols";

/** Ranura del refresco (ms del tiempo de la simulación): un cuadro por ranura como mucho. */
export const RANURA_MS = 100;

/** El texto de una cuenta con `ms` restantes (≥ 1; menos cuenta como 1: el vencimiento está por llegar). */
export function textoCuenta(ms: number): string {
  const s = Math.ceil(Math.max(1, ms) / 1000);
  if (s < 60) return `${s} s`;
  const seg = s % 60;
  return `${Math.floor(s / 60)}:${seg < 10 ? "0" : ""}${seg}`;
}

/**
 * El tiempo de una bobina KT como se ve junto a ella (T69, D1 A): siempre en
 * segundos, con coma («5 s», «2,5 s», «90 s»). Sin tiempo o con uno que no
 * vale, el que simula (5 s; R2 lo avisa).
 */
export function textoTiempoKT(tiempo = ""): string {
  return `${textoTiempo(leerTiempo(tiempo) ?? TIEMPO_INICIAL_MS).replace(".", ",")} s`;
}

/**
 * Cuánto falta (ms) para que cambie el texto de una cuenta con `ms`
 * restantes; 0 si ya no cambia antes de vencer (lo dibuja el vencimiento).
 */
export function proximoCambio(ms: number): number {
  if (ms <= 0) return 0;
  // El texto cambia al llegar a `b`: el borde de abajo del segundo en que está.
  const b = (Math.ceil(ms / 1000) - 1) * 1000;
  return b <= 0 ? 0 : ms - b;
}

/** Lo que el refresco usa del reloj de la sesión (`RelojSesion`). */
export interface RelojCuenta {
  programar(f: () => void, ms: number): unknown;
  cancelar(t: unknown): void;
}

/** De dónde lee el refresco (el editor a la vista). */
export interface FuenteCuenta {
  /** Los ms restantes de cada cuenta que corre en la hoja a la vista; vacío si ninguna corre o la ventana está oculta. */
  restantes(): readonly number[];
  /** El tiempo de la simulación según la hora (ms). */
  tiempo(): number;
}

/** El refresco de las cuentas (un turno para todas). */
export class RefrescoCuenta {
  private reloj: RelojCuenta | null = null;
  private fuente: FuenteCuenta | null = null;
  private turno: unknown = null;
  /** El tiempo de la simulación del cambio que espera el turno. */
  private objetivo = 0;
  /** La ranura del último cambio servido: una por ranura como mucho. */
  private ultimaRanura = -Infinity;

  /** `redibujar`: pedir un cuadro (solo la capa dinámica cambia). */
  constructor(private readonly redibujar: () => void) {}

  /** Hay un turno programado. */
  get programado(): boolean {
    return this.turno !== null;
  }

  /** Empieza con una sesión (entrar o verla en esta hoja): la ranura vuelve a cero. */
  conectar(reloj: RelojCuenta | null, fuente: FuenteCuenta): void {
    this.cortar();
    this.reloj = reloj;
    this.fuente = fuente;
    this.actualizar();
  }

  /** Sin sesión (salir de Simular o de esta hoja): sin turno. */
  cortar(): void {
    this.cancelar();
    this.reloj = null;
    this.fuente = null;
    this.ultimaRanura = -Infinity;
  }

  /** Después de un cambio (operación, vencimiento, ventana visible): el turno al próximo cambio de texto, o ninguno. */
  actualizar(): void {
    this.cancelar();
    const r = this.reloj;
    const f = this.fuente;
    if (!r || !f) return;
    let d = Infinity;
    for (const ms of f.restantes()) {
      const p = proximoCambio(ms);
      if (p > 0 && p < d) d = p;
    }
    if (d === Infinity) return;
    const ahora = f.tiempo();
    let t = ahora + d;
    if (Math.floor(t / RANURA_MS) <= this.ultimaRanura) t = (this.ultimaRanura + 1) * RANURA_MS;
    this.objetivo = t;
    this.turno = r.programar(this.alTurno, t - ahora);
  }

  private cancelar(): void {
    if (this.turno !== null) this.reloj?.cancelar(this.turno);
    this.turno = null;
  }

  private readonly alTurno = (): void => {
    this.turno = null;
    const f = this.fuente;
    if (!f) return;
    // Temprano (el turno llegó antes de hora): reprograma sin cuadro.
    if (f.tiempo() < this.objetivo) return this.actualizar();
    // Oculta o sin cuentas a la vista: nada que dibujar ni turno nuevo.
    if (f.restantes().length === 0) return;
    this.ultimaRanura = Math.floor(this.objetivo / RANURA_MS);
    this.redibujar();
    this.actualizar();
  };
}
