// S12 (I4b; docs/plan-I4b.md §8): la fila del texto de «Copiar» y su juicio
// en la PC (la regla de S6 y S12 ≤ 1,5 × S6 de A), fijados antes de medir.

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import type { MuestraS1 } from "../../src/ui/fase5";
import { filasFase6 } from "../../src/ui/fase6";
import { filasS12, notasS12, NOTA_DESGLOSE_S12, TOPES_INTERFAZ_NETBOOK, VUELTAS_S12, type MuestrasS12 } from "../../src/ui/faseInterfaz";
import { conMargen, FACTOR_S12_S6, filasS, juzgarS12, noRegresionS12, s12ContraS6, TOPES_S12_PC, traenS12 } from "./compararB.mjs";

const s1 = (total: number): MuestraS1 => ({ r4: 1, netlist: 2, iniciar: 3, cuadro: total - 6, total, cuadros: 2 });
const m = (...totales: number[]): MuestrasS12 => ({ vueltas: totales.map(s1), unir: 0.04, porHoja: [504, 504, 504, 488], cables: 3517 });
/** Un texto con S6 (máx. `s6`) y S12 (máx. `s12`). */
const texto = (s6: number, s12: number) =>
  textoFase4([...filasFase6({ s6: [s1(s6)], p1: { vueltas: [1], miniaturas: 0 }, p2: null }, 0), ...filasS12(m(s12))], "Probar la fase Interfaz · prueba", notasS12(m(s12)));

describe("filasS12", () => {
  it("máx. / mediana con el tope de la netbook (el de S6, 300); entra en la tabla", () => {
    const [f] = filasS12(m(40, 50.04, 45));
    expect([f!.id, f!.escenario, f!.medida, f!.tope, f!.valor, f!.resultado]).toEqual(["S12", "Entrar a Simular, potencia 2000 en 4 hojas, al 31 %, hasta nítido", "máx. / mediana de 3", "≤ 300 ms (máx.)", "50,0 / 45,0 ms", "pasa"]);
    expect(filasS12(m(300.1))[0]!.resultado).toBe("no pasa");
    expect(filasS12(m())[0]!.resultado).toBe("no pasa");
    expect(VUELTAS_S12).toBe(5);
    const n = notasS12(m(40));
    expect(n[0]).toContain("4 hojas de 504, 504, 504, 488 componentes");
    expect(n[1]!.startsWith(NOTA_DESGLOSE_S12)).toBe(true);
  });
});

describe("S12 en la PC", () => {
  it("el tope es el de S6 (54,5; máx. 60,0 aparte) y el factor contra S6, 1,5", () => {
    expect(TOPES_S12_PC.S12[0]!.tope).toBe(Math.round((TOPES_INTERFAZ_NETBOOK.S12 / 5.5) * 10) / 10);
    expect(conMargen(54.5)).toBeCloseTo(59.95);
    expect(FACTOR_S12_S6).toBe(1.5);
  });

  it("lee S12 sin confundirla con S1", () => {
    const t = texto(30, 40);
    expect(filasS(t).get("S12")).toEqual([40, 40]);
    expect(filasS(t).get("S6")).toEqual([30, 30]);
    expect(filasS(t).has("S1")).toBe(false);
  });

  it("la regla de S6: decide la mediana; un máximo sobre 60,0 en una sola caliente pide repetir", () => {
    expect(juzgarS12([texto(1, 290)], [texto(1, 40), texto(1, 54.5), texto(1, 50)]).estado).toBe("pasa");
    expect(juzgarS12([], [texto(1, 40), texto(1, 61), texto(1, 40)]).estado).toBe("repetir");
    expect(juzgarS12([], [texto(1, 55), texto(1, 56), texto(1, 40)]).estado).toBe("no pasa");
  });

  it("S12 ≤ 1,5 × S6 de A, por medianas; traen S12 y no regresión", () => {
    expect(s12ContraS6([texto(30, 45), texto(32, 40), texto(28, 44)])).toEqual({ s6: 30, s12: 44, limite: 45, pasa: true });
    expect(s12ContraS6([texto(30, 46), texto(30, 46)]).pasa).toBe(false);
    const sinS12 = textoFase4([], "Probar la fase Interfaz · B", []);
    expect([traenS12([texto(1, 1)]), traenS12([texto(1, 1), sinS12]), traenS12([])]).toEqual([true, false, false]);
    expect(noRegresionS12([texto(1, 40)], [texto(1, 41)]).pasa).toBe(true);
    expect(noRegresionS12([texto(1, 40)], [texto(1, 44.1)]).pasa).toBe(false);
  });

  it("no regresión con la mediana de las 5 vueltas (D1 A de C1 de Dibujo): un pico suelto no la hace fallar; una suba de 2 ms, sí; el tope sigue con el máximo", () => {
    const vueltas = (...t: number[]) => textoFase4(filasS12(m(...t)), "Probar la fase Interfaz · prueba", notasS12(m(...t)));
    const base = [vueltas(12.4, 12.6, 12.5, 12.7, 13)];
    const pico = [vueltas(12.4, 12.6, 12.5, 12.7, 20)];
    expect(noRegresionS12(base, pico)).toEqual({ filas: [{ id: "S12", nombre: "mediana de 5", base: 12.6, head: 12.6, limite: conMargen(12.6), pasa: true }], pasa: true });
    expect(noRegresionS12(base, [vueltas(14.4, 14.6, 14.5, 14.7, 15)]).pasa).toBe(false);
    expect(juzgarS12([], pico).filas[0]!.mediana).toBe(20);
  });
});
