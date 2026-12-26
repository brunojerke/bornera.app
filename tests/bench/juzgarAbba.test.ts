// El juicio de C1 de la fase Dibujo (juzgarAbba.mjs; docs/plan-C1-dibujo.md
// §2, D4 A): qué decide contra B, qué solo por tope y qué informa.

import { describe, expect, it } from "vitest";
import { juzgarAbba } from "./juzgarAbba.mjs";

/** Los valores de una caliente de la PC (bornera-exes\banco, AA 1). */
const NORMAL: Record<string, string> = {
  B1: "48,3 / 49,6 ms",
  B2: "10,6 / 12,8 ms",
  B3: "0 por gesto (0 en total); máx. 10,1 ms",
  B4: "5,7 / 7,6 ms",
  B5: "1,7 / 2,7 ms",
  B6: "0 por gesto (0 en total); máx. 8,6 ms",
  B7: "1,1 ms",
  B8: "máx. 3,4 ms; 0,0 % > 16,7 ms (0 de 600)",
  B9: "N = 500",
  B10: "22,6 ms",
  B11: "máx. 9,1 ms; 0,0 % > 16,7 ms (0 de 36)",
  B12: "1,1 ms",
  B13: "0,1 / 0,1 ms",
  B14: "máx. 0,8 ms; 0,0 % > 16,7 ms (0 de 30)",
  B15: "0 lentos; máx. 6,6 ms",
  B16: "0 lentos; 8,6 ms",
  F1: "3,0 / 2,7 ms",
  F2: "48,8 / 37,6 ms",
  F3: "54,9 / 53,5 ms",
  P1: "0,4 / 0,3 ms",
  S1: "21,7 / 18,4 ms",
  S2: "0,2 / 0,4 ms",
  S3: "3,1 / 2,8 ms",
  S4: "2,0 / 2,3 ms",
  S5: "45,5 / 44,2 ms",
  S6: "18,6 / 16,5 ms",
  S7: "0,2 / 0,4 ms",
  S8: "8,9 / 8,3 ms",
  S9: "3,2 / 3,5 ms",
  S10: "1,2 / 1,5 ms",
  S11a: "52,2 / 49,9 ms",
  S11b: "25,8 / 24,3 ms",
  S12: "12,9 / 12,8 ms",
  S13: "0,10 / 0,50 ms",
  S14: "1 / 1 por cuadro",
};
const texto = (cambios: Record<string, string> = {}, noPasan: string[] = []) =>
  Object.entries({ ...NORMAL, ...cambios })
    .map(([id, v]) => `| ${id} | e | m | t | ${v} | ${noPasan.includes(id) ? "no pasa" : "pasa"} |`)
    .join("\n");
/** 3 bloques A B B A: la fría y la caliente de A con sus cambios. */
const abba = (caliente: Record<string, string>, fria: Record<string, string> = {}, noPasan: string[] = []) =>
  ["A", "B", "B", "A", "A", "B", "B", "A", "A", "B", "B", "A"].map((exe) => ({ exe, textos: exe === "A" ? [texto(fria), texto(caliente, noPasan)] : [texto(), texto()] }));

describe("juzgarAbba", () => {
  it("lo mismo en A y en B pasa; las filas de cada grupo son las del plan", () => {
    const j = juzgarAbba(abba({}));
    expect([j.pasa, j.fallan]).toEqual([true, []]);
    const ids = (filas: { id: string }[]) => [...new Set(filas.map((f) => f.id))].sort();
    expect(ids(j.contraB)).toEqual(["B1", "B10", "B12", "B13", "B15", "B16", "B2", "B4", "B5", "B7", "S1", "S12", "S2", "S3", "S4"]);
    expect(ids(j.tope)).toEqual(["B11", "B14", "B15", "B3", "B6", "B8", "B9", "F1", "F2", "F3", "P1", "S1", "S10", "S11a", "S11b", "S12", "S13", "S14", "S2", "S3", "S4", "S5", "S6", "S7", "S8", "S9"]);
  });

  it("S1 y S4 deciden contra B, aunque estén lejos del tope", () => {
    expect(juzgarAbba(abba({ S1: "25,0 / 20,0 ms" })).fallan).toEqual(["S1 máx."]);
    expect(juzgarAbba(abba({ S4: "3,2 / 3,3 ms" })).fallan).toEqual(["S4 cuadro"]);
  });

  it("S6 a S11 no se comparan contra B: solo su tope, y un pico aislado no pasa", () => {
    expect(juzgarAbba(abba({ S6: "30,0 / 28,0 ms", S9: "5,9 / 9,0 ms", S11b: "40,0 / 39,0 ms" })).pasa).toBe(true);
    expect(juzgarAbba(abba({ S9: "6,1 / 9,0 ms" })).fallan).toEqual(["S9 cuadro máx."]);
    const pico = abba({});
    pico[0]!.textos[1] = texto({ S6: "61,0 / 16,5 ms" });
    expect(juzgarAbba(pico).fallan).toEqual(["S6 máx."]);
  });

  it("S12 contra B va por la mediana de las 5 vueltas; el tope y 1,5 × S6, por el máximo", () => {
    expect(juzgarAbba(abba({ S12: "20,0 / 12,8 ms" })).pasa).toBe(true);
    expect(juzgarAbba(abba({ S12: "15,0 / 14,8 ms" })).fallan).toEqual(["S12 mediana de 5"]);
    expect(juzgarAbba(abba({ S12: "28,0 / 12,8 ms" })).fallan).toEqual(["S12 ≤ 1,5 × S6"]);
  });

  it("B15 contra B va por las frías; el 2.º número de B1, B2 y B4 informa; B3 y las otras, por su tope", () => {
    expect(juzgarAbba(abba({}, { B15: "0 lentos; máx. 7,7 ms" })).fallan).toEqual(["B15 máx."]);
    expect(juzgarAbba(abba({ B1: "48,3 / 70,0 ms", B2: "10,6 / 20,0 ms", B4: "5,7 / 12,0 ms" })).pasa).toBe(true);
    expect(juzgarAbba(abba({}, {}, ["B11"])).fallan).toEqual(["B11 el tope de su fila"]);
  });

  it("S3 sale siempre con las medianas de B y de A, aunque pase", () => {
    const j = juzgarAbba(abba({ S3: "3,9 / 3,1 ms" }));
    expect(j.pasa).toBe(true);
    expect(j.informan[0]).toBe("S3, siempre (ajuste 2): B 3,10 · A 3,90 · límite 4,10");
  });

  it("B15 caliente: solo las aperturas de A con B1 < 56; con 4 de 6 decide y con 3 informa", () => {
    const lentas = (cuantas: number) => {
      const a = abba({ B15: "0 lentos; máx. 9,0 ms" });
      a.filter((x) => x.exe === "A").slice(0, cuantas).forEach((x) => (x.textos[1] = texto({ B1: "56,0 / 60,0 ms", B15: "0 lentos; máx. 9,0 ms" })));
      return juzgarAbba(a);
    };
    expect(lentas(2).fallan).toEqual(["B15 caliente, sin G antes"]);
    expect(lentas(3).pasa).toBe(true);
    expect(lentas(3).informan[1]).toContain("cuentan 3 de 6 aperturas de A");
  });
});
