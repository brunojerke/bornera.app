// Escena G (T62, docs/plan-T62.md §3): la escena, las filas con sus topes y la
// netlist comparada dentro de la corrida (ajuste 3).
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../core/io";
import { problemasDibujo, problemasPlano } from "../core/model/dibujos";
import { hojasUnidas, type Documento } from "../core/model/documento";
import { cajaRotulo } from "../core/model/plano";
import { entrarSimulacion } from "../core/sim/motor";
import { armarNetlist } from "../core/sim/netlist";
import { documentoBancoCables } from "../editor/banco";
import { DIBUJOS_G, escenaDibujos } from "../editor/bancoDibujos";
import escena from "../editor/bancoDibujos.ts?raw";
import { Editor } from "../editor/editor";
import { mediana } from "./diagnostico";
import { CLICS_G2, filasG, IDS_G, notasG, type MuestrasG } from "./filasG";
import filas from "./filasG.ts?raw";
import { medirG4, puntosG2, textoNetlist } from "./medirDibujos";
import medir from "./medirDibujos.ts?raw";
import probar from "./probarG.ts?raw";
import interfaz from "./probarInterfaz.ts?raw";

const partes = { hojasUnidas, armarNetlist, entrarSimulacion };

describe("escena G", () => {
  const base = documentoBancoCables(2000);
  const antes = serializar(base);
  const { con, sin } = escenaDibujos(base);

  it("500 dibujos válidos, marco en las 4 hojas, y no cambia el banco", () => {
    const ds = con.hojas[0]!.dibujos!;
    expect({ linea: ds.filter((d) => d.tipo === "linea").length, rectangulo: ds.filter((d) => d.tipo === "rectangulo").length, texto: ds.filter((d) => d.tipo === "texto").length }).toEqual(DIBUJOS_G);
    expect(ds.flatMap(problemasDibujo)).toEqual([]);
    expect(con.hojas.map((h) => problemasPlano(h.plano!))).toEqual([[], [], [], []]);
    const r = deserializar(serializar(con));
    expect(r.ok && serializar(r.documento)).toBe(serializar(con));
    expect([JSON.parse(serializar(con)).version, JSON.parse(serializar(sin)).version]).toEqual([2, 1]);
    expect(serializar(base)).toBe(antes);
  });

  it("es siempre la misma, y con y sin dibujos tienen la misma caja (la misma vista)", () => {
    expect(serializar(escenaDibujos(base).con)).toBe(serializar(con));
    const [a, b] = [new Editor(con).escena, new Editor(sin).escena];
    expect(a.caja).toEqual(b.caja);
    expect([a.cantidadDibujos, b.cantidadDibujos]).toEqual([500, 0]);
  });

  it("G1 (T68): el rótulo cae entero en la vista del 31 % a 1366×768", () => {
    const { x, y, ancho, alto } = new Editor(con).escena.caja!;
    const [cx, cy, medio, medioAlto] = [x + ancho / 2, y + alto / 2, 1366 / 6.2 / 2, 768 / 6.2 / 2];
    const r = cajaRotulo(con.hojas[0]!.plano!);
    expect(r.x > cx - medio && r.x + r.ancho < cx + medio && r.y > cy - medioAlto && r.y + r.alto < cy + medioAlto).toBe(true);
  });

  it("G2 (T64): clics en un símbolo, en un dibujo y en el vacío, los mismos puntos en las dos", () => {
    const lados = { con: new Editor(con), sin: new Editor(sin) };
    const p = puntosG2(lados, { con, sin }, 6.2);
    for (const lista of Object.values(p)) expect(lista.length).toBeGreaterThanOrEqual(CLICS_G2);
    expect([lados.con.puedeDeshacer, lados.sin.puedeDeshacer]).toEqual([false, false]);
  });

  it("los mismos avisos con y sin dibujos", () => {
    expect(new Editor(con).avisos.lista()).toEqual(new Editor(sin).avisos.lista());
  });

  it("G4: la netlist es idéntica; si un dibujo la cambiara, la comparación lo ve", async () => {
    expect((await medirG4(partes, { con, sin }, 1)).igual).toBe(true);
    const otro: Documento = structuredClone(con);
    otro.hojas[0]!.cables.pop();
    expect((await medirG4(partes, { con: otro, sin }, 1)).igual).toBe(false);
    expect(textoNetlist(new Map([["a", new Set([1])]]))).toBe('{"mapa":[["a",{"conjunto":[1]}]]}');
  });
});

describe("filas de G", () => {
  const muestras = (cambios: Partial<Record<(typeof IDS_G)[number], [number, number]>> = {}, netlistIgual = true): MuestrasG => {
    const base = { G1: [33, 27], G2a: [0.05, 0.05], G2b: [0.06, 0.05], G2c: [0.05, 0.04], G3a: [22, 20], G3b: [46, 40], G4a: [5.2, 5], G4b: [13, 12.5], G5a: [1.4, 1.3], G5b: [1.5, 1.3], G6a: [1.5, 1.4], G6b: [1.6, 1.4], G7: [0.4, 0.3], G8: [0.6, 0.5], G9a: [12, 10], G9b: [24, 20], ...cambios } as Record<(typeof IDS_G)[number], [number, number]>;
    const tiempos = Object.fromEntries(IDS_G.map((id) => [id, { con: [base[id][0]], sin: [base[id][1]] }])) as unknown as MuestrasG["tiempos"];
    return { tiempos, frio: { con: [50], sin: [40] }, marco: { con: [28.5], sin: [27] }, kt: { todos: { G9a: { con: [9], sin: [8] }, G9b: { con: [19], sin: [15] } }, enVista: 35, arranque: [{ maximo: 21, cuadros: 4 }] }, netlistIgual, maximos: { G2a: { con: 9, sin: 8 }, G2b: { con: 7, sin: 6 }, G2c: { con: 5, sin: 4 }, G5a: { con: 3, sin: 2 }, G5b: { con: 4, sin: 2 }, G6a: { con: 5, sin: 3 }, G6b: { con: 6, sin: 3 }, G7: { con: 0.9, sin: 0.5 }, G8: { con: 1.1, sin: 0.7 } }, componentes: 2000, cables: 3030, dibujos: 500, enVista: 90 };
  };
  const resultados = (m: MuestrasG) => Object.fromEntries(filasG(m, mediana).map((f) => [f.id, f.resultado]));

  it("los topes del plan de fase", () => {
    expect(filasG(muestras(), mediana).map((f) => [f.id, f.tope])).toEqual([
      ["G1", "con − sin ≤ máx(1 ms, 25 %); con ≤ 300 ms"],
      ["G2a", "con − sin ≤ 1 ms; con ≤ 5 ms"],
      ["G2b", "con − sin ≤ 1 ms; con ≤ 5 ms"],
      ["G2c", "con − sin ≤ 1 ms; con ≤ 5 ms"],
      ["G3a", "con − sin ≤ máx(1 ms, 15 %); con ≤ 1000 ms"],
      ["G3b", "con − sin ≤ máx(1 ms, 15 %); con ≤ 3000 ms"],
      ["G4a", "con − sin ≤ 1 ms; misma netlist"],
      ["G4b", "con − sin ≤ 1 ms; misma netlist"],
      ["G5a", "con − sin ≤ 1 ms"],
      ["G5b", "con − sin ≤ 1 ms"],
      ["G6a", "con − sin ≤ 1 ms"],
      ["G6b", "con − sin ≤ 1 ms"],
      ["G7", "con − sin ≤ 1 ms"],
      ["G8", "con − sin ≤ 1 ms"],
      ["G9a", "con − sin ≤ máx(1 ms, 25 %)"],
      ["G9b", "con − sin ≤ máx(1 ms, 25 %)"],
    ]);
    expect(new Set(Object.values(resultados(muestras())))).toEqual(new Set(["pasa"]));
  });

  it("la diferencia y el tope deciden, y con la netlist distinta G4 falla aunque el tiempo pase", () => {
    expect(resultados(muestras({ G1: [34, 27] })).G1).toBe("no pasa");
    expect(resultados(muestras({ G1: [301, 300] })).G1).toBe("no pasa");
    expect(resultados(muestras({ G4a: [6.1, 5] })).G4a).toBe("no pasa");
    // G2: cada clic por su mediana; el máximo solo se anota (aj. 7).
    expect(resultados(muestras({ G2c: [1.2, 0.1] })).G2c).toBe("no pasa");
    expect(notasG(muestras(), mediana).join()).toContain("G2a 9,00 / 8,00 · G2b 7,00 / 6,00 · G2c 5,00 / 4,00");
    expect(resultados(muestras({ G5b: [2.4, 1.3] })).G5b).toBe("no pasa");
    expect(notasG(muestras(), mediana).join()).toContain("G5a 3,00 / 2,00 · G5b 4,00 / 2,00");
    expect(resultados(muestras({ G6a: [2.5, 1.4] })).G6a).toBe("no pasa");
    expect(notasG(muestras(), mediana).join()).toContain("G6a 5,00 / 3,00 · G6b 6,00 / 3,00");
    expect(resultados(muestras({ G7: [1.4, 0.3] })).G7).toBe("no pasa");
    expect(notasG(muestras(), mediana).join()).toContain("G7 0,90 / 0,50");
    expect(resultados(muestras({ G8: [1.6, 0.5] })).G8).toBe("no pasa");
    expect(notasG(muestras(), mediana).join()).toContain("G8 1,10 / 0,70");
    expect(notasG(muestras(), mediana).join()).toContain("el marco y el rótulo solos (informa): 28,50 con / 27,00 sin");
    expect([resultados(muestras({ G9a: [12.6, 10] })).G9a, resultados(muestras({ G9b: [25.1, 20] })).G9b, resultados(muestras({ G9b: [2.9, 2] })).G9b]).toEqual(["no pasa", "no pasa", "pasa"]);
    expect(notasG(muestras(), mediana).join()).toContain("35 KT tocan la vista. Con los 200 a la vista y sin cables, con / sin tiempo (informa): G9a 9,00 / 8,00 · G9b 19,00 / 15,00");
    expect(notasG(muestras(), mediana).join()).toContain("cuadro más largo 21,00 ms, nítido en 4 cuadros");
    const r = resultados(muestras({}, false));
    expect([r.G1, r.G4a, r.G4b]).toEqual(["pasa", "no pasa", "no pasa"]);
    expect(notasG(muestras({}, false), mediana).at(-1)).toContain("NO es idéntica (MAL)");
  });
});

describe("nada de G en el JS de arranque", () => {
  const importa = (texto: string) => [...texto.matchAll(/^import (?!type\b)[^;]*? from "([^"]+)";/gm)].map((x) => x[1]!);
  it("el trozo solo importa lo suyo, y «Probar» lo trae con import()", () => {
    expect(importa(medir).sort()).toEqual(["../editor/bancoDibujos", "../editor/bancoTemporizadores", "./filasG"]);
    expect([...importa(escena), ...importa(filas)]).toEqual([]);
    expect(importa(probar).filter((x) => /bancoDibujos|filasG|medirDibujos/.test(x))).toEqual([]);
    expect(probar).toContain('await import("./medirDibujos")');
    // La fase Interfaz no corre G: le dejaba carga al B15 de la corrida siguiente (docs/plan-banco.md).
    expect(interfaz).not.toMatch(/import\W.*(bancoDibujos|filasG|medirDibujos|probarG)/);
  });
});
