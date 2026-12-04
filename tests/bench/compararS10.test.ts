// S10 (I2; docs/plan-I2.md §7): la fila del texto de «Copiar» y su juicio en
// la PC (la regla de S6).

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import { filasInterfaz, filasS10, notasS10, TOPES_INTERFAZ_NETBOOK } from "../../src/ui/faseInterfaz";
import { conMargen, filasS, juzgarS10, juzgarS9, noRegresionS10, TOPES_S10_PC, traenS10 } from "./compararB.mjs";

const s9 = filasInterfaz([{ cuadro: 2, gesto: 9, cuadros: 3 }], { componentes: 2000, cables: 2200, cadena: 100 });
const texto = (...cuadros: number[]) => {
  const m = { cuadros, clics: [2], componentes: 2000, cables: 3512 };
  return textoFase4([...s9, ...filasS10(m)], "Probar la fase Interfaz · prueba", notasS10(m));
};
const sinS10 = textoFase4(s9, "Probar la fase Interfaz · prueba", []);

describe("S10 en la PC", () => {
  it("el tope es el de la netbook / K2 (5,5), con un decimal; el máximo aparte, 7,0", () => {
    expect(TOPES_S10_PC.S10.map((x) => x.tope)).toEqual([Math.round((TOPES_INTERFAZ_NETBOOK.S10 / 5.5) * 10) / 10]);
    expect(conMargen(6)).toBeCloseTo(7);
  });

  it("lee la fila (y no la confunde con S1 ni S9) y aplica la regla de S6 al máximo", () => {
    expect(filasS(texto(1, 2, 3)).get("S10")).toEqual([2, 3]);
    expect(filasS(texto(1, 2, 3)).get("S9")).toEqual([2, 9]);
    expect(juzgarS9([], [texto(50)]).estado).toBe("pasa");
    expect(juzgarS10([texto(50)], [texto(2), texto(1, 5.9), texto(2)]).estado).toBe("pasa");
    expect(juzgarS10([], [texto(2), texto(1, 7.5), texto(2)]).estado).toBe("repetir");
    expect(juzgarS10([], [texto(7.5), texto(7.5), texto(2)]).estado).toBe("no pasa");
    expect(juzgarS10([], []).estado).toBe("no pasa");
  });

  it("solo se juzga si A la trae; no regresión: A ≤ B + máx(1 ms, 10 %)", () => {
    expect([traenS10([texto(1)]), traenS10([texto(1), sinS10]), traenS10([])]).toEqual([true, false, false]);
    expect(noRegresionS10([texto(2)], [texto(3)]).pasa).toBe(true);
    expect(noRegresionS10([texto(2)], [texto(3.1)]).pasa).toBe(false);
  });
});
