import { describe, expect, it } from "vitest";
import { aMm, pxPorMm, textoCuadricula, textoMm, textoNumeroRegla } from "./escala";

describe("escala en mm (I5b2)", () => {
  it("1 unidad = 2,5 mm y 8 px por mm al 100 %", () => {
    expect(aMm(1)).toBe(2.5);
    expect(aMm(86.16)).toBeCloseTo(215.4, 9);
    expect(pxPorMm(1)).toBe(8);
    expect(pxPorMm(0.5)).toBe(4);
    expect(pxPorMm(8)).toBe(64);
  });

  it("las coordenadas, con un decimal, coma y signo menos", () => {
    expect(textoMm(86.16)).toBe("215,4 mm");
    expect(textoMm(0)).toBe("0,0 mm");
    expect(textoMm(-5)).toBe("−12,5 mm");
    expect(textoMm(29.12)).toBe("72,8 mm");
    // Redondear a −0 no deja un «−0,0».
    expect(textoMm(-0.001)).toBe("0,0 mm");
  });

  it("la cuadrícula y los números de la regla", () => {
    expect(textoCuadricula()).toBe("2,5 mm");
    expect(textoCuadricula(2)).toBe("5 mm");
    expect(textoCuadricula(4)).toBe("10 mm");
    expect(textoNumeroRegla(150)).toBe("150");
    expect(textoNumeroRegla(-50)).toBe("−50");
    expect(textoNumeroRegla(0)).toBe("0");
  });
});
