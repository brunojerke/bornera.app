// Escena G (T62): las filas del texto de «Copiar» y su juicio en la PC.
import { describe, expect, it } from "vitest";
import { mediana } from "../../src/ui/diagnostico";
import { textoFase4 } from "../../src/ui/fase4";
import { filasG, IDS_G, notasG, TOPES_G, type MuestrasG } from "../../src/ui/filasG";
import { juzgarG, TOPES_G_PC, traenG } from "./compararB.mjs";

const texto = (g1: [number, number], netlistIgual = true): string => {
  const tiempos = Object.fromEntries(IDS_G.map((id) => [id, { con: [id === "G1" ? g1[0] : 1.5], sin: [id === "G1" ? g1[1] : 1.25] }])) as unknown as MuestrasG["tiempos"];
  const m: MuestrasG = { tiempos, frio: { con: [1], sin: [1] }, marco: { con: [1], sin: [1] }, kt: { todos: { G9a: { con: [1], sin: [1] }, G9b: { con: [1], sin: [1] } }, enVista: 35, arranque: [{ maximo: 1, cuadros: 1 }] }, netlistIgual, maximos: { G2a: { con: 1, sin: 1 }, G2b: { con: 1, sin: 1 }, G2c: { con: 1, sin: 1 }, G5a: { con: 1, sin: 1 }, G5b: { con: 1, sin: 1 }, G6a: { con: 1, sin: 1 }, G6b: { con: 1, sin: 1 }, G7: { con: 1, sin: 1 }, G8: { con: 1, sin: 1 } }, componentes: 2000, cables: 3030, dibujos: 500, enVista: 90 };
  return textoFase4(filasG(m, mediana), "Probar la fase Interfaz · prueba", notasG(m, mediana));
};

describe("G en la PC", () => {
  it("las mismas partes que en la app y los topes de PC del plan de fase", () => {
    expect(Object.keys(TOPES_G_PC)).toEqual([...IDS_G]);
    for (const id of IDS_G) expect(TOPES_G_PC[id]!.parte).toBe(TOPES_G[id].parte);
    expect(Object.values(TOPES_G_PC).map((t) => t.tope)).toEqual([54.5, 1.7, 1.7, 1.7, 1000, 1000, null, null, null, null, null, null, null, null, null, null]);
  });

  it("deciden las medianas de las calientes", () => {
    const j = juzgarG([texto([30, 25]), texto([31, 26]), texto([60, 26])]);
    expect(j.filas[0]).toMatchObject({ id: "G1", con: 31, sin: 26, diferencia: 5, limite: 6.5, pasa: true });
    expect(j.pasa).toBe(true);
    expect(juzgarG([texto([33, 26])]).filas[0]!.pasa).toBe(false);
    expect(juzgarG([texto([55, 50])]).filas[0]!.pasa).toBe(false);
  });

  it("una sola netlist distinta alcanza para que G4 no pase", () => {
    const j = juzgarG([texto([30, 25]), texto([30, 25], false)]);
    expect([j.netlist, j.pasa, j.filas.filter((f) => !f.pasa).map((f) => f.id).join()]).toEqual([false, false, "G4a,G4b"]);
  });

  it("sin G en el texto, no la trae", () => {
    expect([traenG([texto([1, 1])]), traenG([textoFase4([], "sin", [])]), traenG([])]).toEqual([true, false, false]);
  });
});
