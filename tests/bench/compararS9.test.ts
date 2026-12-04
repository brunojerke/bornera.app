// «Probar la fase Interfaz» (I1b; docs/plan-I1b.md §4): S9 del texto de
// «Copiar» y su juicio en la PC (la regla de S6).

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import { filasInterfaz, K_INTERFAZ, notasInterfaz, TOPES_INTERFAZ_NETBOOK } from "../../src/ui/faseInterfaz";
import { conMargen, filasS, juzgarS9, noRegresionS9, TOPES_S9_PC } from "./compararB.mjs";

const escena = { componentes: 2000, cables: 2200, cadena: 100 };
const texto = (cuadro: number, gesto: number) => {
  const s9 = [{ cuadro, gesto, cuadros: 3 }];
  return textoFase4(filasInterfaz(s9, escena), "Probar la fase Interfaz · prueba", notasInterfaz(s9, escena));
};

describe("S9 en la PC", () => {
  it("los topes son los de la netbook / K2 (5,5), con un decimal", () => {
    expect(K_INTERFAZ).toEqual({ S9: "K2", S10: "K2" });
    expect(TOPES_S9_PC.S9.map((x) => x.tope)).toEqual(TOPES_INTERFAZ_NETBOOK.S9.map((x) => Math.round((x / 5.5) * 10) / 10));
    expect(TOPES_S9_PC.S9.map((x) => conMargen(x.tope))[0]).toBeCloseTo(7);
  });

  it("lee la fila y aplica la regla de S6: mediana, pico aislado y no pasa", () => {
    expect(filasS(texto(2.5, 9)).get("S9")).toEqual([2.5, 9]);
    expect(juzgarS9([texto(9, 30)], [texto(2, 9), texto(3, 10), texto(2, 9)]).estado).toBe("pasa");
    expect(juzgarS9([], [texto(2, 9), texto(7.5, 10), texto(2, 9)]).estado).toBe("repetir");
    expect(juzgarS9([], [texto(7.5, 9), texto(7.5, 10), texto(2, 9)]).estado).toBe("no pasa");
    expect(juzgarS9([], [texto(2, 18.3), texto(2, 18.3), texto(2, 9)]).estado).toBe("no pasa");
    expect(juzgarS9([], []).estado).toBe("no pasa");
  });

  it("no regresión: A ≤ B + máx(1 ms, 10 %); sin S9 en la base, falla", () => {
    expect(noRegresionS9([texto(2, 9)], [texto(3, 10)]).pasa).toBe(true);
    expect(noRegresionS9([texto(2, 9)], [texto(3.1, 10)]).pasa).toBe(false);
    expect(() => noRegresionS9(["| S1 | x |"], [texto(2, 9)])).toThrow(/Falta S9/);
  });
});
