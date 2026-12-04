// Parpadeo de lo que acaba de disparar (I2, D12 A; docs/plan-I2.md): la
// operación lo dibuja con su contorno y después, cada 100 ms, se apaga y se
// prende tres veces: 6 redibujos en 0,6 s. Queda fijo.
//
// - Un solo reloj vivo, y ninguno cuando terminó: no hay bucle de dibujo.
// - El paso sale de la hora: si un aviso llega tarde, saltea lo perdido. Nunca
//   son más de 6 redibujos y siempre termina con el contorno puesto.
// - Un disparo nuevo deja fijo lo que parpadeaba y empieza de cero con lo
//   suyo (D-I2-3 A). Los de una misma operación parpadean juntos.
// - Con las animaciones apagadas no parpadea (D-I2-5 A).
//
// Sin DOM: el reloj se recibe, y se prueba en Node con `RelojSimulado`.

/** El reloj del parpadeo: el de la ventana (`ui/relojParpadeo.ts`) o uno simulado. */
export interface RelojParpadeo {
  /** La hora, en ms. */
  ahora(): number;
  programar(f: () => void, ms: number): unknown;
  cancelar(t: unknown): void;
  /** El sistema pide no animar (D-I2-5 A): el contorno queda fijo. */
  sinAnimaciones(): boolean;
}

/** Cada cuánto se apaga o se prende (ms). */
export const PASO_PARPADEO_MS = 100;
/** Cuántas veces cambia: no, sí, no, sí, no, sí. */
export const PASOS_PARPADEO = 6;

export class Parpadeo {
  private ids: ReadonlySet<string> = new Set();
  private reloj: RelojParpadeo | null = null;
  private turno: unknown = null;
  private inicio = 0;
  private paso = 0;

  /** `alCambiar`: pedir un redibujo. */
  constructor(private readonly alCambiar: () => void) {}

  /** Hay algo parpadeando. */
  get activo(): boolean {
    return this.reloj !== null;
  }

  /** El contorno de `id` está apagado en este momento. */
  oculta(id: string): boolean {
    return this.paso % 2 === 1 && this.ids.has(id);
  }

  /** Empiezan a parpadear `ids` (ya dibujados con su contorno); lo que parpadeaba queda fijo. */
  empezar(ids: readonly string[], reloj: RelojParpadeo): void {
    this.cortar();
    if (ids.length === 0 || reloj.sinAnimaciones()) return;
    this.ids = new Set(ids);
    this.reloj = reloj;
    this.inicio = reloj.ahora();
    this.programar(reloj);
  }

  /** Dejan de parpadear los que no están en `quedan` (rearmados); si no queda ninguno, se corta. */
  conservar(quedan: readonly string[]): void {
    if (!this.reloj) return;
    const ids = quedan.filter((id) => this.ids.has(id));
    if (ids.length === 0) this.cortar();
    else if (ids.length < this.ids.size) this.ids = new Set(ids);
  }

  /** Se corta: sin reloj pendiente y todo fijo. No pide un redibujo. */
  cortar(): void {
    if (!this.reloj) return;
    this.reloj.cancelar(this.turno);
    this.terminar();
  }

  private terminar(): void {
    this.reloj = null;
    this.turno = null;
    this.ids = new Set();
    this.paso = 0;
  }

  private programar(reloj: RelojParpadeo): void {
    const falta = this.inicio + (this.paso + 1) * PASO_PARPADEO_MS - reloj.ahora();
    this.turno = reloj.programar(() => this.avanzar(reloj), Math.max(0, falta));
  }

  private avanzar(reloj: RelojParpadeo): void {
    const antes = this.paso % 2;
    // Un aviso un poco antes de hora cuenta igual: si no, el paso no avanzaría.
    const porHora = Math.floor((reloj.ahora() - this.inicio) / PASO_PARPADEO_MS);
    this.paso = Math.min(PASOS_PARPADEO, Math.max(this.paso + 1, porHora));
    const cambia = this.paso % 2 !== antes;
    if (this.paso >= PASOS_PARPADEO) this.terminar();
    else this.programar(reloj);
    if (cambia) this.alCambiar();
  }
}

/** Un reloj que solo avanza cuando se le pide: para los tests y para S10. */
export class RelojSimulado implements RelojParpadeo {
  private hora = 0;
  private proximo = 1;
  private readonly turnos = new Map<number, { cuando: number; f: () => void }>();

  constructor(private readonly quieto = false) {}

  /** Cuántos avisos quedan programados. */
  get pendientes(): number {
    return this.turnos.size;
  }

  ahora(): number {
    return this.hora;
  }

  programar(f: () => void, ms: number): unknown {
    const id = this.proximo++;
    this.turnos.set(id, { cuando: this.hora + ms, f });
    return id;
  }

  cancelar(t: unknown): void {
    this.turnos.delete(t as number);
  }

  sinAnimaciones(): boolean {
    return this.quieto;
  }

  /** Pasan `ms`: cada aviso corre a su hora. */
  avanzar(ms: number): void {
    const hasta = this.hora + ms;
    for (;;) {
      let cual: number | null = null;
      for (const [id, t] of this.turnos) if (t.cuando <= hasta && (cual === null || t.cuando < this.turnos.get(cual)!.cuando)) cual = id;
      if (cual === null) break;
      const { cuando, f } = this.turnos.get(cual)!;
      this.turnos.delete(cual);
      this.hora = Math.max(this.hora, cuando);
      f();
    }
    this.hora = hasta;
  }

  /** Pasan `ms` con la máquina trabada: los avisos vencidos corren recién al final. */
  trabar(ms: number): void {
    this.hora += ms;
    this.avanzar(0);
  }
}
