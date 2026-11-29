// «Probar la fase 6b» (T47; docs/plan-T47.md §2): S7 y S8 del texto de
// «Copiar» y su juicio en la PC (la regla de S6: decide la mediana de las
// calientes ≤ tope; el máximo ≤ tope + máx(1 ms, 10 %) aparte). Lo de la
// fase 5 y la 6 se juzga igual con o sin las filas nuevas.

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import { filasS as filasDeApp, notasS, type MuestrasS } from "../../src/ui/fase5";
import { filasFase6, notasFase6 } from "../../src/ui/fase6";
import { filasFase6b, K_FASE6B, notasFase6b, TOPES_FASE6B_NETBOOK } from "../../src/ui/fase6b";
import { candidatasS8, conMargen, filasS, juzgarS, juzgarS6, juzgarS7S8, noRegresionS7S8, TOPES_S7S8_PC } from "./compararB.mjs";

const mando: MuestrasS = {
  s1: [{ r4: 0.5, netlist: 4.25, iniciar: 1, cuadro: 20, total: 25.75, cuadros: 3 }],
  s2: [0.2, 0.3],
  s3: [3],
  s4: [{ cuadro: 2, gesto: 3, cuadros: 2 }],
  s4Cadena: [{ cuadro: 5, gesto: 14, cuadros: 9 }],
  s5: [{ trabajo: 46, pared: 150, tramos: 10, avisos: 0 }],
};
const potencia = { componentes: 2000, cables: 3519, trifasicas: 95, redes: 1526 };
const m6 = { s6: [{ r4: 1, netlist: 9, iniciar: 2, cuadro: 8, total: 20, cuadros: 4 }], p1: { vueltas: [2, 3], miniaturas: 32 }, p2: 800 };
const escena = { componentes: 2000, cables: 3520, motores: 95, q: "Q1" };

/** Un texto de «Probar la fase 6»: S1–S6, P1 y P2. */
const texto6 = () => textoFase4([...filasDeApp(mando), ...filasFase6(m6, 32)], "Probar la fase 6 · prueba", [...notasS(mando, { componentes: 2000, cables: 2200, bobinas: 300 }), ...notasFase6(m6, potencia)]);

/** Un texto de «Probar la fase 6b»: el de la fase 6 más S7 (mediana `s7`, máx. `s7max`) y S8 (máx. `s8`). */
function texto6b(s7: number, s7max: number, s8: number): string {
  const m = { s7: [s7, s7, s7max], s8: [s8 - 2, s8 - 1, s8], candidatas: 191, recalculos: 191 };
  return textoFase4(
    [...filasDeApp(mando), ...filasFase6(m6, 32), ...filasFase6b(m, escena)],
    "Probar la fase 6b · prueba",
    [...notasS(mando, { componentes: 2000, cables: 2200, bobinas: 300 }), ...notasFase6(m6, potencia), ...notasFase6b(m, escena)],
  );
}

describe("topes de S7 y S8 en la PC", () => {
  it("son los de la netbook / K1, con un decimal: 1,7 / 5,3 y 16,7; márgenes 2,7, 6,3 y 18,37", () => {
    expect(K_FASE6B).toEqual({ S7: "K1", S8: "K1" });
    const r = (x: number) => Math.round((x / 3) * 10) / 10;
    expect(TOPES_S7S8_PC.S7.map((x) => x.tope)).toEqual(TOPES_FASE6B_NETBOOK.S7.map(r));
    expect(TOPES_S7S8_PC.S8[0]!.tope).toBe(r(TOPES_FASE6B_NETBOOK.S8));
    expect(TOPES_S7S8_PC.S8[0]!.tope).toBe(16.7);
    expect(TOPES_S7S8_PC.S7.map((x) => conMargen(x.tope))).toEqual([2.7, 6.3]);
    expect(conMargen(16.7)).toBeCloseTo(18.37);
  });
});

describe("lo de antes, con las filas nuevas", () => {
  it("las S de la fase 5 y S6 salen iguales del texto de la 6b y del de la 6", () => {
    const a = texto6b(0.3, 1, 10);
    const b = texto6();
    for (const id of ["S1", "S2", "S3", "S4", "S5", "S6"]) expect(filasS(a).get(id)).toEqual(filasS(b).get(id));
    expect(juzgarS([a], [a, a])).toEqual(juzgarS([b], [b, b]));
    expect(juzgarS6([a], [a, a])).toEqual(juzgarS6([b], [b, b]));
  });
});

describe("juzgarS7S8", () => {
  it("lee S7 (mediana / máx.) y S8 (máx. / mediana) del texto, y la nota de las candidatas", () => {
    const t = texto6b(0.3, 1.25, 10);
    expect(filasS(t).get("S7")).toEqual([0.3, 1.3]);
    expect(filasS(t).get("S8")).toEqual([10, 9]);
    expect(candidatasS8(t)).toEqual({ candidatas: 191, recalculos: 191 });
    expect(candidatasS8(texto6())).toBeNull();
  });

  it("pasa con las medianas de las calientes bajo el tope y ningún máximo sobre el margen", () => {
    const r = juzgarS7S8([texto6b(0.5, 2, 12)], [texto6b(0.3, 1, 10), texto6b(0.4, 1.2, 11), texto6b(0.3, 6, 16)]);
    expect(r.filas.map((f) => [f.id, f.nombre, f.mediana, f.estado])).toEqual([
      ["S7", "mediana", 0.3, "pasa"],
      ["S7", "máx.", 1.2, "pasa"],
      ["S8", "máx.", 11, "pasa"],
    ]);
    expect(r.estado).toBe("pasa");
  });

  it("un pico aislado sobre el margen: «repetir»; dos: «no pasa»; la mediana sobre el tope: «no pasa»", () => {
    const bien = texto6b(0.3, 1, 10);
    expect(juzgarS7S8([], [bien, bien, texto6b(0.3, 1, 19)]).estado).toBe("repetir");
    expect(juzgarS7S8([], [bien, texto6b(0.3, 1, 19), texto6b(0.3, 1, 19)]).estado).toBe("no pasa");
    expect(juzgarS7S8([], [texto6b(0.3, 1, 17), texto6b(0.3, 1, 17), bien]).estado).toBe("no pasa");
    expect(juzgarS7S8([], [bien, bien, texto6b(0.3, 6.4, 10)]).estado).toBe("repetir");
    // Las frías no deciden.
    expect(juzgarS7S8([texto6b(3, 30, 40)], [bien]).estado).toBe("pasa");
  });

  it("sin S7 en las calientes, tira", () => {
    expect(() => juzgarS7S8([], [texto6()])).toThrow(/Falta S7/);
  });

  it("la no regresión (--base-fase6b): mediana de A ≤ la de B + máx(1 ms, 10 %)", () => {
    const b = [texto6b(0.3, 1, 10)];
    expect(noRegresionS7S8(b, [texto6b(1.3, 2, 11)]).pasa).toBe(true);
    expect(noRegresionS7S8(b, [texto6b(0.3, 1, 11.1)]).pasa).toBe(false);
  });
});
