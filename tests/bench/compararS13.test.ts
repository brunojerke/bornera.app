// S13 y S14 (I5b2; docs/plan-I5b.md §16): las filas del texto de «Copiar» y
// su juicio en la PC (S13: mediana ≤ 1 ms; S14: máx. ≤ 1), fijados antes de medir.

import { describe, expect, it } from "vitest";
import { textoFase4 } from "../../src/ui/fase4";
import { mediana } from "../../src/ui/diagnostico";
import type { MuestrasS13 } from "../../src/ui/faseInterfaz";
import { filasS13, notasS13 } from "../../src/ui/filasS13";
import { filaS14, filasS, juzgarS13, TOPE_S13_PC, TOPE_S14_PC, traenS13 } from "./compararB.mjs";

const m = (reglas: number[], estado: number[]): MuestrasS13 => ({ reglas, estado, dibujos: reglas.length, ancho: 776, alto: 478, componentes: 2000, cables: 1980 });
const texto = (reglas: number[], estado: number[]) => textoFase4(filasS13(m(reglas, estado), mediana), "Probar la fase Interfaz · prueba", notasS13(m(reglas, estado)));

describe("S13 y S14 en la PC", () => {
  it("los topes fijados: 1 ms de mediana y 1 actualización por cuadro", () => {
    expect(TOPE_S13_PC).toBe(1);
    expect(TOPE_S14_PC).toBe(1);
  });

  it("lee las dos filas del texto", () => {
    const t = texto([0.21, 0.4, 0.3], [1, 0, 1]);
    expect(filasS(t).get("S13")).toEqual([0.3, 0.4]);
    expect(filaS14(t)).toEqual([1, 1]);
    expect(traenS13([t])).toBe(true);
    expect(traenS13([textoFase4([], "sin", [])])).toBe(false);
  });

  it("decide la mediana de S13 (no el máximo) y el máximo de S14", () => {
    const bien = juzgarS13([texto([3, 3], [1])], [texto([0.3, 0.2, 5], [1, 1]), texto([0.4, 0.5, 0.1], [0, 1])]);
    expect(bien.pasa).toBe(true);
    expect(bien.reglas.maximo).toBe(5);
    const lento = juzgarS13([], [texto([1.2, 1.3], [1]), texto([1.1, 1.4], [1])]);
    expect(lento.reglas.pasa).toBe(false);
    const doble = juzgarS13([], [texto([0.2], [1, 2])]);
    expect(doble.estado.pasa).toBe(false);
    expect(doble.pasa).toBe(false);
  });
});
