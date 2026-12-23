// La mediana de p2-arranque.ps1 (tarea del banco, docs/plan-banco.md): con un
// número par de valores daba el de arriba en vez del promedio de los dos del medio.
import { describe, expect, it } from "vitest";
import { mediana } from "./compararB.mjs";
import { HAY_POWERSHELL, medianasPs } from "./mediana-ps.mjs";

describe.runIf(HAY_POWERSHELL)("Mediana de p2-arranque.ps1", () => {
  it("n par e impar, sin ordenar, con uno, y vacía", () => {
    const listas = [[3, 1, 2], [4, 1, 3, 2], [10, 2], [7], [0.3, 9.8, 0.2, 3.5, 3.6, 0.1]];
    expect(medianasPs([...listas, []])).toEqual([...listas.map((v) => String(mediana(v))), "nada"]);
    expect(listas.map((v) => mediana(v))).toEqual([2, 2.5, 6, 7, 1.9]);
  }, 30_000);
});
