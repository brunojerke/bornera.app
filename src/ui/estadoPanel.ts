// Cuándo se calcula el estado en Simular del componente del panel de
// propiedades (I3, ajuste 1; docs/plan-I3.md).
//
// - Solo con el panel desplegado: plegado, no se calcula y el estado queda
//   en null.
// - Como máximo una vez por cuadro: los avisos de cambio (la simulación, la
//   selección, el panel que se abre) se juntan en un solo
//   `requestAnimationFrame`. El editor avisa una vez por operación (un clic,
//   un Paso, un Play), nunca por iteración del motor.
// - Sin un único componente seleccionado, o en Editar, `calcular` devuelve
//   null (lo decide el editor) y eso es lo que se manda.
//
// El reloj se inyecta: se prueba en Node con uno falso.

/** Lo que se usa del cuadro de la ventana (uno falso en los tests). */
export interface RelojCuadro {
  pedir(f: () => void): number;
  cancelar(id: number): void;
}

export class PedidoEstado<T> {
  private pedido: number | null = null;
  private _abierto = false;
  private _calculos = 0;

  constructor(
    private readonly reloj: RelojCuadro,
    /** El estado a mostrar, o null (lo da el editor: `estadoSeleccionado`). */
    private readonly calcular: () => T | null,
    private readonly mandar: (estado: T | null) => void,
  ) {}

  /** Cuántas veces se calculó (para los tests). */
  get calculos(): number {
    return this._calculos;
  }

  /** El panel se desplegó o se plegó. Desplegado, pide un cálculo; plegado, manda null y no calcula. */
  set abierto(valor: boolean) {
    if (valor === this._abierto) return;
    this._abierto = valor;
    if (valor) this.avisar();
    else {
      this.cancelarPedido();
      this.mandar(null);
    }
  }

  get abierto(): boolean {
    return this._abierto;
  }

  /** Algo cambió (la simulación o la selección): con el panel desplegado, se calcula en el próximo cuadro. */
  avisar(): void {
    if (!this._abierto || this.pedido !== null) return;
    this.pedido = this.reloj.pedir(() => {
      this.pedido = null;
      if (!this._abierto) return;
      this._calculos++;
      this.mandar(this.calcular());
    });
  }

  /** Se deja de usar (otro editor o el lienzo se desmonta): sin cuadro pendiente. */
  soltar(): void {
    this.cancelarPedido();
  }

  private cancelarPedido(): void {
    if (this.pedido !== null) this.reloj.cancelar(this.pedido);
    this.pedido = null;
  }
}

/** El reloj de la ventana. */
export function relojCuadroDe(v: Pick<Window, "requestAnimationFrame" | "cancelAnimationFrame">): RelojCuadro {
  return { pedir: (f) => v.requestAnimationFrame(f), cancelar: (id) => v.cancelAnimationFrame(id) };
}
