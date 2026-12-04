// Cuándo se calcula el estado del panel (I3, ajuste 1; docs/plan-I3.md):
// solo desplegado, como máximo una vez por cuadro, y sin cuadro pendiente al soltar.
import { describe, expect, it } from "vitest";
import { PedidoEstado, type RelojCuadro } from "./estadoPanel";

/** Reloj de cuadros falso: `cuadro()` corre lo pedido, como un requestAnimationFrame. */
class RelojFalso implements RelojCuadro {
  private siguiente = 1;
  pendientes = new Map<number, () => void>();
  pedir(f: () => void): number {
    const id = this.siguiente++;
    this.pendientes.set(id, f);
    return id;
  }
  cancelar(id: number): void {
    this.pendientes.delete(id);
  }
  cuadro(): void {
    const fs = [...this.pendientes.values()];
    this.pendientes.clear();
    for (const f of fs) f();
  }
}

function armar(valor: () => string | null = () => "K1 con tensión") {
  const reloj = new RelojFalso();
  const mandados: (string | null)[] = [];
  const pedido = new PedidoEstado(reloj, valor, (e) => mandados.push(e));
  return { reloj, mandados, pedido };
}

describe("PedidoEstado (I3, ajuste 1)", () => {
  it("plegado no calcula ni pide cuadro", () => {
    const { reloj, mandados, pedido } = armar();
    for (let i = 0; i < 5; i++) pedido.avisar();
    reloj.cuadro();
    expect([pedido.calculos, reloj.pendientes.size, mandados]).toEqual([0, 0, []]);
  });

  it("desplegado: muchos avisos en un cuadro dan un solo cálculo", () => {
    const { reloj, mandados, pedido } = armar();
    pedido.abierto = true;
    for (let i = 0; i < 100; i++) pedido.avisar();
    expect(reloj.pendientes.size).toBe(1);
    reloj.cuadro();
    expect([pedido.calculos, mandados]).toEqual([1, ["K1 con tensión"]]);
    // Sin avisos nuevos, el cuadro siguiente no calcula.
    reloj.cuadro();
    expect(pedido.calculos).toBe(1);
    pedido.avisar();
    pedido.avisar();
    reloj.cuadro();
    expect(pedido.calculos).toBe(2);
  });

  it("desplegar pide un cálculo; plegar cancela el pendiente y manda null", () => {
    const { reloj, mandados, pedido } = armar();
    pedido.abierto = true;
    expect(reloj.pendientes.size).toBe(1);
    pedido.abierto = false;
    expect([reloj.pendientes.size, mandados]).toEqual([0, [null]]);
    reloj.cuadro();
    expect(pedido.calculos).toBe(0);
  });

  it("sin un único seleccionado (el editor da null), se manda null", () => {
    const { reloj, mandados, pedido } = armar(() => null);
    pedido.abierto = true;
    reloj.cuadro();
    expect([pedido.calculos, mandados]).toEqual([1, [null]]);
  });

  it("soltar no deja cuadros pendientes", () => {
    const { reloj, pedido } = armar();
    pedido.abierto = true;
    pedido.avisar();
    pedido.soltar();
    expect(reloj.pendientes.size).toBe(0);
  });
});
