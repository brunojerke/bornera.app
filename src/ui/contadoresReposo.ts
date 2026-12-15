// Contadores de R12 (T54; docs/plan-T54.md §2): cuántos cuadros y turnos corre
// la app. Envuelven `requestAnimationFrame`, `setTimeout`, `setInterval` y
// `requestIdleCallback` de la ventana desde `contar` hasta `reponer`; el resto
// del tiempo la ventana tiene las suyas y no se cuenta nada (sin costo en la
// versión estable, que ni siquiera baja este archivo).
//
// Se cuenta cada vez que CORRE lo pedido (un cuadro, un turno), no el pedido:
// así un pedido de antes de la ventana que corre adentro también se ve. Lo
// pedido antes de `contar` no se envuelve: se cuenta desde que se toca el ítem
// del menú. Las esperas del propio medidor van con las funciones originales
// (`esperar`) y no se cuentan.

/** Lo que se envuelve de la ventana (una falsa en los tests). */
export interface VentanaContable {
  requestAnimationFrame(cb: (t: number) => void): number;
  setTimeout(f: TimerHandler, ms?: number, ...args: unknown[]): number;
  setInterval(f: TimerHandler, ms?: number, ...args: unknown[]): number;
  requestIdleCallback?(cb: IdleRequestCallback, opciones?: IdleRequestOptions): number;
}

/** Corridas por clase: rAF (cuadros) y temporizadores (turnos). */
export interface Corridas {
  raf: number;
  timeout: number;
  interval: number;
  idle: number;
}

export interface Contador {
  /** Lo corrido desde `contar`. */
  leer(): Corridas;
  /** Espera `ms` con el `setTimeout` original (no cuenta). */
  esperar(ms: number): Promise<void>;
  /** Vuelve a poner las funciones de la ventana. */
  reponer(): void;
}

/** Cuadros = rAF; turnos = el resto. */
export const cuadros = (c: Corridas) => c.raf;
export const turnos = (c: Corridas) => c.timeout + c.interval + c.idle;
export const restar = (a: Corridas, b: Corridas): Corridas => ({ raf: a.raf - b.raf, timeout: a.timeout - b.timeout, interval: a.interval - b.interval, idle: a.idle - b.idle });

export function contar(v: VentanaContable): Contador {
  const n: Corridas = { raf: 0, timeout: 0, interval: 0, idle: 0 };
  const orig = { raf: v.requestAnimationFrame, timeout: v.setTimeout, interval: v.setInterval, idle: v.requestIdleCallback };
  const contado =
    (clase: keyof Corridas, f: TimerHandler): TimerHandler =>
    typeof f === "function"
      ? (...a: unknown[]) => {
          n[clase]++;
          (f as (...a: unknown[]) => void)(...a);
        }
      : f;
  v.requestAnimationFrame = (cb) => orig.raf.call(v, contado("raf", cb) as (t: number) => void);
  v.setTimeout = (f, ms, ...args) => orig.timeout.call(v, contado("timeout", f), ms, ...args);
  v.setInterval = (f, ms, ...args) => orig.interval.call(v, contado("interval", f), ms, ...args);
  if (orig.idle) v.requestIdleCallback = (cb, o) => orig.idle!.call(v, contado("idle", cb) as IdleRequestCallback, o);
  return {
    leer: () => ({ ...n }),
    esperar: (ms) => new Promise((r) => orig.timeout.call(v, r, ms)),
    reponer: () => {
      v.requestAnimationFrame = orig.raf;
      v.setTimeout = orig.timeout;
      v.setInterval = orig.interval;
      if (orig.idle) v.requestIdleCallback = orig.idle;
    },
  };
}
