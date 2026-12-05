// El ΔE00 del humo de I5b2 (tests/humo/color.mjs), con pares de Sharma, Wu y Dalal (2005).
import { describe, expect, it } from "vitest";
import { aRgb, deltaE00, deltaE00Lab } from "./color.mjs";

describe("ΔE00", () => {
  it.each([
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425],
    [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, -1.3802, -84.2814], [50, 0, -82.7485], 1.0],
    [[50, 2.5, 0], [73, 25, -18], 27.1492],
    [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[22.7233, 20.0904, -46.694], [23.0331, 14.973, -42.5619], 2.0373],
  ])("%j contra %j: %s", (a, b, esperado) => {
    expect(deltaE00Lab(a as number[], b as number[])).toBeCloseTo(esperado as number, 3);
  });

  it("negro contra blanco da 100 y un color contra sí mismo, 0", () => {
    expect(deltaE00("#000000", "#ffffff")).toBeCloseTo(100, 1);
    expect(deltaE00("#3f8ffe", "rgb(63, 143, 254)")).toBe(0);
    expect(aRgb("rgb(1, 2, 3)")).toEqual([1, 2, 3]);
  });
});
