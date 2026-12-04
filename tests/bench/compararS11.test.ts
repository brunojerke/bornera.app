// S11a y S11b (I4a; docs/plan-I4a.md §2.7): las filas del texto de «Copiar» y
// su juicio en la PC (S11a con la regla de S6; S11b con la de S1).

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import { filasS10, filasS11, notasS11, TOPES_INTERFAZ_NETBOOK, VUELTAS_S11, type MuestrasS11 } from "../../src/ui/faseInterfaz";
import { filasS as filasS5 } from "../../src/ui/fase5";
import { conMargen, filasS, juzgarS11a, juzgarS11b, noRegresionS11, s11bContraS1, TOPES_S11A_PC, TOPES_S11B_PC, traenS10, traenS11 } from "./compararB.mjs";

const s10 = filasS10({ cuadros: [2, 3], clics: [2], componentes: 2000, cables: 3512 });
const m = (a: number[], b: number[]): MuestrasS11 => ({ a, b, armar: a.map((x) => x / 2), cuadros: [3, 2], componentes: 2000, cables: 3512 });
const texto = (a: number[], b: number[]) => textoFase4([...s10, ...filasS11(m(a, b))], "Probar la fase Interfaz · prueba", notasS11(m(a, b)));
const sinS11 = textoFase4(s10, "Probar la fase Interfaz · prueba", []);

describe("filasS11", () => {
  it("máx. / mediana con el tope de la netbook (1000 y el de S1, 300)", () => {
    const [a, b] = filasS11(m([100, 120.04, 90], [40, 50, 45]));
    expect([a!.id, a!.medida, a!.tope, a!.valor, a!.resultado]).toEqual(["S11a", "máx. / mediana de 3", "≤ 1000 ms (máx.)", "120,0 / 100,0 ms", "pasa"]);
    expect([b!.id, b!.tope, b!.valor, b!.resultado]).toEqual(["S11b", "≤ 300 ms (máx.)", "50,0 / 45,0 ms", "pasa"]);
    expect(filasS11(m([1000.1], [1]))[0]!.resultado).toBe("no pasa");
    expect(filasS11(m([1], [300.1]))[1]!.resultado).toBe("no pasa");
    expect(filasS11(m([], []))[0]!.resultado).toBe("no pasa");
    expect(VUELTAS_S11).toBe(5);
    expect(notasS11(m([1], [1]))[0]).toContain("2000 componentes + 3512 cables");
  });
});

describe("S11 en la PC", () => {
  it("los topes: netbook / K2 (S11a 181,8) y el de S1 (S11b 54,5); los máximos, 200,0 y 59,95", () => {
    expect(TOPES_S11A_PC.S11a[0]!.tope).toBe(Math.round((TOPES_INTERFAZ_NETBOOK.S11a / 5.5) * 10) / 10);
    expect(TOPES_S11B_PC.S11b[0]!.tope).toBe(Math.round((TOPES_INTERFAZ_NETBOOK.S11b / 5.5) * 10) / 10);
    expect(conMargen(181.8)).toBeCloseTo(199.98);
    expect(conMargen(54.5)).toBeCloseTo(59.95);
  });

  it("lee las filas con letra (sin confundirlas con S1 ni S10)", () => {
    const t = texto([150, 160, 155], [40, 30, 35]);
    expect(filasS(t).get("S11a")).toEqual([160, 155]);
    expect(filasS(t).get("S11b")).toEqual([40, 35]);
    expect(filasS(t).get("S10")).toEqual([3, 3]);
    expect(filasS(t).has("S1")).toBe(false);
  });

  it("S11a con la regla de S6: decide la mediana; un máximo sobre 200,0 en una sola caliente pide repetir", () => {
    expect(juzgarS11a([texto([900], [1])], [texto([150], [1]), texto([181.8], [1]), texto([170], [1])]).estado).toBe("pasa");
    expect(juzgarS11a([], [texto([150], [1]), texto([199.9], [1]), texto([150], [1])]).estado).toBe("pasa");
    expect(juzgarS11a([], [texto([150], [1]), texto([201], [1]), texto([150], [1])]).estado).toBe("repetir");
    expect(juzgarS11a([], [texto([182], [1]), texto([183], [1]), texto([150], [1])]).estado).toBe("no pasa");
    expect(juzgarS11a([], [texto([201], [1]), texto([201], [1]), texto([150], [1])]).estado).toBe("no pasa");
  });

  it("S11b con la regla de S1: la mediana ≤ 54,5 y el máximo ≤ 59,95 deciden las dos (sin repetir)", () => {
    expect(juzgarS11b([], [texto([1], [50]), texto([1], [54.5]), texto([1], [59.9])]).pasa).toBe(true);
    expect(juzgarS11b([], [texto([1], [50]), texto([1], [50]), texto([1], [60])]).pasa).toBe(false);
    expect(juzgarS11b([], [texto([1], [55]), texto([1], [55]), texto([1], [40])]).pasa).toBe(false);
    expect(juzgarS11b([texto([1], [500])], [texto([1], [40])]).pasa).toBe(true);
  });

  it("S11b contra S1 de B informa con las medianas; solo se juzga si A las trae", () => {
    const filasMando = filasS5({ s1: [10, 20, 30].map((total) => ({ r4: 0, netlist: 0, iniciar: 0, cuadro: 0, total, cuadros: 1 })), s2: [], s3: [], s4: [], s4Cadena: [], s5: [] } as never);
    const b = textoFase4([...filasMando.filter((f) => f.id === "S1")], "Probar la fase Interfaz · B", []);
    expect(s11bContraS1([b, b], [texto([1], [40]), texto([1], [44])])).toEqual({ s1B: 30, s11bA: 42 });
    expect([traenS11([texto([1], [1])]), traenS11([texto([1], [1]), sinS11]), traenS11([])]).toEqual([true, false, false]);
    expect(traenS10([sinS11])).toBe(true);
    expect(noRegresionS11([texto([100], [40])], [texto([110], [41])]).pasa).toBe(true);
    expect(noRegresionS11([texto([100], [40])], [texto([111], [41])]).pasa).toBe(false);
  });
});
