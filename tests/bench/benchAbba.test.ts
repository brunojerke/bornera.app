// El juicio de `bench-abba.mjs` (juzgarBench.mjs; docs/plan-banco.md).
import { describe, expect, it } from "vitest";
import { DECIDEN, juzgarBench, ordenAbba, tablaBench } from "./juzgarBench.mjs";

const TODO = "Soltar con todo seleccionado al 31 %";
type Valores = Partial<{ mediana: number; porGesto: number; lentos: number }>;
const m = (componentes: number | string, escenario: string, v: Valores = {}, modo = "optimizado") => ({ componentes, escenario, modo, mediana: 2, porGesto: 20, lentos: 0, ...v });
const corridas = (n: number, ...filas: ReturnType<typeof m>[]) => Array.from({ length: n }, () => filas);

describe("bench-abba", () => {
  it("bloques A B B A, 8 por árbol", () => {
    expect(ordenAbba(2).join("")).toBe("abbaabba");
    expect(ordenAbba(4).filter((x) => x === "a")).toHaveLength(8);
  });

  it("decide por gesto, con el límite incluido: B + máx(1 ms, 10 %)", () => {
    const juicio = (b: number, a: number) => juzgarBench(corridas(8, m(500, "Mover 1", { porGesto: b })), corridas(8, m(500, "Mover 1", { porGesto: a }))).pasa;
    expect([juicio(20, 22), juicio(20, 22.1), juicio(5.7, 6.7), juicio(5.7, 6.8)]).toEqual([true, false, true, false]);
    // Lo que sube solo por cuadro no decide.
    expect(juzgarBench(corridas(8, m(500, "Mover 1")), corridas(8, m(500, "Mover 1", { mediana: 9 }))).pasa).toBe(true);
  });

  it("la mediana de 8 es el promedio de las dos del medio", () => {
    const a = [30, 30, 30, 30, 20, 20, 20, 20].map((porGesto) => [m(500, "Mover 1", { porGesto })]);
    const j = juzgarBench(corridas(8, m(500, "Mover 1")), a);
    expect([j.filas[0]!.head, j.pasa]).toEqual([25, false]);
  });

  it("lentos ±1", () => {
    const con = (lentos: number) => juzgarBench(corridas(8, m(500, "Mover 1")), corridas(8, m(500, "Mover 1", { lentos }))).pasa;
    expect([con(1), con(2)]).toEqual([true, false]);
  });

  it("las de 100 informan; las demás escenas deciden", () => {
    const b = corridas(8, m(100, "Mover 1"), m(500, "Mover 1"), m(2000, "Mover 1"));
    const a = corridas(8, m(100, "Mover 1", { porGesto: 90 }), m(500, "Mover 1"), m(2000, "Mover 1"));
    const j = juzgarBench(b, a);
    expect(j.pasa).toBe(true);
    expect(j.filas.map((f) => [f.componentes, f.decide, f.pasa])).toEqual([["100", false, false], ["500", true, true], ["2000", true, true]]);
    expect(tablaBench(j)).toContain("| 100 | Mover 1 | por gesto | 20,00 | 90,00 | 22,00 | 0 / 0 | informa (sobre el límite) |");
  });

  it("«Soltar con todo» decide por gesto y sale por cuadro, que solo informa", () => {
    const j = juzgarBench(corridas(8, m("2000 + 3000 cables", TODO)), corridas(8, m("2000 + 3000 cables", TODO, { mediana: 9 })));
    expect(j.filas.map((f) => [f.medida, f.decide, f.pasa])).toEqual([["por gesto", true, true], ["por cuadro", false, false]]);
    expect(j.pasa).toBe(true);
  });

  it("nombra lo que falla y no pasa sin corridas, sin filas o con una fila de menos en B", () => {
    const b = corridas(8, m(500, "Mover 1"));
    const texto = tablaBench(juzgarBench(b, corridas(8, m(500, "Mover 1", { porGesto: 40 }))));
    expect(texto).toContain("NO PASA: Mover 1 (500).");
    expect(() => juzgarBench([], b)).toThrow();
    expect(() => juzgarBench(b, corridas(8, m(500, "Mover 1"), m(500, "Girar 1")))).toThrow("Falta «500|Girar 1»");
    expect(juzgarBench(corridas(8, m(500, "Zoom")), corridas(8, m(500, "Zoom"))).pasa).toBe(false);
  });

  it("elige los escenarios de editar y no los de mirar", () => {
    for (const s of ["Arrastre al 31 %", "Previa de pegar 40 al 31 %", "Cable en curso al 58 %", TODO]) expect(DECIDEN.test(s)).toBe(true);
    for (const s of ["Zoom", "Vista quieta", "Pegar 40"]) expect(DECIDEN.test(s)).toBe(false);
  });
});
