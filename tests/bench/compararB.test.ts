import { describe, expect, it } from "vitest";
import menu from "../../src/ui/MenuDesarrollo.svelte?raw";
import { compararB, filasB, filasF, friasCon, friasFuera, ITEM_G, juzgar, juzgarB15, juzgarF, mediana, metricas, planApertura, planCorridas, resumenHeap } from "./compararB.mjs";

/** Una tabla de «Copiar» con B1–B16, como la arma la app, con los valores de `celdas`. */
function tabla(celdas: Record<string, string>): string {
  const lineas = ["Probar la fase 3b · Bornera x · …", "", "| # | Escenario | Medida | Tope netbook | Netbook | Resultado |", "|---|---|---|---|---|---|"];
  for (const [id, valor] of Object.entries(celdas)) lineas.push(`| ${id} | e | m | t | ${valor.replace(/\|/g, "\\|")} | pasa |`);
  return lineas.join("\n");
}

const BASE: Record<string, string> = {
  B1: "45,2 / 53,9 ms",
  B3: "0 por gesto (0 en total); máx. 9,7 ms",
  B8: "máx. 4,4 ms; 0,0 % > 16,7 ms (0 de 120)",
  B9: "N = 500",
  B10: "22,6 ms",
  B15: "0 lentos; máx. 6,1 ms",
  B16: "0 lentos; 10,0 ms",
};

describe("compararB (T23, etapa 5: regla D6b-C)", () => {
  it("lee los formatos de cada fila", () => {
    expect(metricas("45,2 / 53,9 ms").map((m) => m.valor)).toEqual([45.2, 53.9]);
    expect(metricas("1 por gesto (3 en total); máx. 9,7 ms").map((m) => [m.tipo, m.valor])).toEqual([
      ["lentos", 1],
      ["lentos", 3],
      ["ms", 9.7],
    ]);
    expect(metricas("máx. 4,4 ms; 0,8 % > 16,7 ms (1 de 120)").map((m) => m.tipo)).toEqual(["ms", "info", "lentos", "info"]);
    expect(metricas("N = 500").map((m) => m.valor)).toEqual(["500"]);
    expect(metricas("N = ninguno; menos de 500: revisar `TOPE_PREVIA_PEGAR`")[0]?.valor).toBe("ninguno");
    expect(metricas("2 lentos; máx. 17,6 ms").map((m) => m.valor)).toEqual([2, 17.6]);
    expect(metricas("0 lentos; 98,0 ms").map((m) => m.nombre)).toEqual(["lentos", "por gesto"]);
    expect(() => metricas("otra cosa")).toThrow();
    // La columna de lo medido, con las barras escapadas de Markdown.
    expect(filasB(tabla({ B1: "45,2 / 53,9 ms" })).get("B1")).toBe("45,2 / 53,9 ms");
  });

  it("piso de 1 ms o 10 %, lentos ±1, B9 el mismo escalón", () => {
    expect(juzgar("ms", 5, 5.9)).toBe("igual");
    expect(juzgar("ms", 5, 6.2)).toBe("sube");
    expect(juzgar("ms", 50, 54.9)).toBe("igual");
    expect(juzgar("ms", 50, 55.1)).toBe("sube");
    expect(juzgar("ms", 50, 40)).toBe("baja");
    expect(juzgar("lentos", 0, 1)).toBe("igual");
    expect(juzgar("lentos", 0, 2)).toBe("sube");
    expect(juzgar("escalon", "500", "400")).toBe("distinto");
    expect(juzgar("info", 1, 9)).toBeNull();
  });

  it("decide con la mediana de las corridas, y pasa si nada sube", () => {
    expect(mediana([3, 1, 2, 10])).toBe(2.5);
    const base = [tabla(BASE), tabla(BASE)];
    // Una corrida suelta alta no mueve la mediana de tres.
    expect(compararB(base, [tabla(BASE), tabla(BASE), tabla({ ...BASE, B10: "30,0 ms" })]).pasa).toBe(true);
    const sube = compararB(base, [tabla({ ...BASE, B10: "30,0 ms" }), tabla({ ...BASE, B10: "30,0 ms" })]);
    expect(sube.pasa).toBe(false);
    expect(sube.filas.find((f) => f.id === "B10")).toMatchObject({ base: 22.6, head: 30, juicio: "sube" });
    expect(compararB(base, [tabla({ ...BASE, B9: "N = 400" })]).pasa).toBe(false);
  });

  it("sin corridas de un lado no da «pasa»: falla", () => {
    expect(() => compararB([], [tabla(BASE)])).toThrow(/corridas/);
    expect(() => compararB([tabla(BASE)], [])).toThrow(/corridas/);
  });
});

describe("tarea del banco (docs/plan-banco.md): B15 con las frías y G al final", () => {
  const conB15 = (...valores: string[]) => valores.map((B15) => tabla({ ...BASE, B15 }));

  it("B15 la deciden las frías: las calientes en el grupo de 9 ms no frenan", () => {
    const base = conB15("0 lentos; máx. 6,3 ms", "0 lentos; máx. 5,7 ms");
    const altas = conB15("0 lentos; máx. 9,6 ms", "0 lentos; máx. 9,2 ms");
    expect(compararB(base, altas).pasa).toBe(false);
    const calientes = compararB(base, altas, ["B15"]);
    expect(calientes.pasa).toBe(true);
    expect(calientes.filas.filter((f) => f.id === "B15").map((f) => f.juicio)).toEqual([null, null]);
    // Lo demás de las calientes sigue decidiendo.
    expect(compararB(base, conB15("0 lentos; máx. 6,0 ms").map((t) => t.replace("22,6 ms", "30,0 ms")), ["B15"]).pasa).toBe(false);
  });

  it("frías: máx. hasta B + 1 ms y lentos hasta uno más, por medianas", () => {
    const base = conB15("0 lentos; máx. 5,0 ms", "0 lentos; máx. 6,0 ms");
    const pasa = (...v: string[]) => juzgarB15(base, conB15(...v)).pasa;
    expect(juzgarB15(base, base).filas.map((f) => [f.nombre, f.base])).toEqual([["lentos", 0], ["máx.", 5.5]]);
    expect([pasa("0 lentos; máx. 6,5 ms"), pasa("0 lentos; máx. 6,7 ms"), pasa("1 lentos; máx. 5,5 ms"), pasa("2 lentos; máx. 5,5 ms"), pasa("0 lentos; máx. 3,0 ms")]).toEqual([true, false, true, false, true]);
    // Una fría suelta en el grupo alto no mueve la mediana.
    expect(pasa("0 lentos; máx. 5,5 ms", "0 lentos; máx. 5,6 ms", "0 lentos; máx. 9,4 ms")).toBe(true);
    expect(() => juzgarB15([], base)).toThrow(/corridas/);
  });

  it("G va dos veces, después de la última caliente, y solo si el exe la tiene", () => {
    const lista = planCorridas(["Probar la fase Interfaz", "Probar la fase 6b"], 2, true).A;
    expect(planApertura(lista, true)).toEqual(["Probar la fase 6b", "Probar la fase Interfaz", ITEM_G, ITEM_G]);
    expect(planApertura(lista, false)).toEqual(lista);
    expect(menu).toContain(`${ITEM_G}…`);
  });
});

describe("«Probar la fase 4» (C1): F en la PC y frías con la regla de C4", () => {
  /** Una corrida de la fase 4 con F1–F3 (máx. / mediana) y las B de `celdas`. */
  const fase4 = (f: [number, number, number], celdas: Record<string, string> = BASE) =>
    [
      tabla(celdas),
      ...f.map((m, i) => `| F${i + 1} | e | m | t | ${String(m).replace(".", ",")} / 1,0 ms | pasa | K1: 1,0 |`),
    ].join("\n");

  it("lee F1–F3 y juzga F1 solo en las calientes, F2 y F3 en todas", () => {
    expect(filasF(fase4([8.5, 300, 400])).get("F1")).toEqual({ maximo: 8.5, mediana: 1 });
    // F1 fría de 12 ms: informa, no decide.
    const bien = juzgarF([fase4([12, 900, 999])], [fase4([9, 300, 1000]), fase4([8.9, 200, 300])]);
    expect(bien.pasa).toBe(true);
    expect(bien.filas.map((f) => [f.id, f.deciden, f.informan])).toEqual([
      ["F1", [9, 8.9], [12]],
      ["F2", [900, 300, 200], []],
      ["F3", [999, 1000, 300], []],
    ]);
    // F2 frío de 1000,1: no pasa (decide en todas). F1 caliente de 9,1: no pasa.
    expect(juzgarF([fase4([1, 1000.1, 1])], [fase4([1, 1, 1])]).filas.map((f) => f.pasa)).toEqual([true, false, true]);
    expect(juzgarF([fase4([1, 1, 1])], [fase4([9.1, 1, 1])]).pasa).toBe(false);
  });

  it("un texto de la fase 3b no tiene F: falla en vez de dar «pasa»", () => {
    expect(() => juzgarF([tabla(BASE)], [tabla(BASE)])).toThrow(/F1/);
  });

  it("las frías fuera del rango de las calientes, más 1 ms; los lentos no cuentan", () => {
    const con = (b1: string, b3: string) => tabla({ ...BASE, B1: b1, B3: b3 });
    const calientes = [con("45,0 / 50,0 ms", "0 por gesto (0 en total); máx. 9,0 ms"), con("47,0 / 52,0 ms", "0 por gesto (0 en total); máx. 10,0 ms")];
    const frias = [con("48,0 / 53,0 ms", "1 por gesto (1 en total); máx. 11,0 ms"), con("48,1 / 50,0 ms", "0 por gesto (0 en total); máx. 11,1 ms")];
    expect(friasFuera(frias, calientes)).toEqual([
      { id: "B1", nombre: "1.º", fuera: [48.1], min: 45, max: 47 },
      { id: "B3", nombre: "máx.", fuera: [11.1], min: 9, max: 10 },
    ]);
  });
});

describe("T48: la misma carga previa en B1–B16", () => {
  const items: [string, string] = ["Probar la fase Interfaz", "Probar la fase 6b"];

  it("igualada, la fría corre en los dos exes el ítem de la base", () => {
    expect(planCorridas(items, 2, true)).toEqual({
      A: ["Probar la fase 6b", "Probar la fase Interfaz"],
      B: ["Probar la fase 6b", "Probar la fase 6b"],
    });
    expect(planCorridas(items, 3, true).A).toEqual(["Probar la fase 6b", "Probar la fase Interfaz", "Probar la fase Interfaz"]);
  });

  it("con --sin-igualar, como antes: cada exe su ítem en todas", () => {
    expect(planCorridas(items, 2, false)).toEqual({
      A: ["Probar la fase Interfaz", "Probar la fase Interfaz"],
      B: ["Probar la fase 6b", "Probar la fase 6b"],
    });
  });

  it("con el mismo ítem en los dos, igualar no cambia nada", () => {
    const mismo: [string, string] = ["Probar la fase Interfaz", "Probar la fase Interfaz"];
    expect(planCorridas(mismo, 2, true)).toEqual(planCorridas(mismo, 2, false));
  });

  it("las frías sin las filas propias de A no informan (ni tiran)", () => {
    const con = tabla({ ...BASE, S9: "3,1 / 3,3 ms", P1: "0,5 / 0,6 ms" });
    const sin = tabla({ ...BASE, P1: "0,5 / 0,6 ms" });
    expect(friasCon([con, con], ["S9"])).toEqual([con, con]);
    expect(friasCon([con, sin], ["S9"])).toEqual([]);
    expect(friasCon([sin], ["P1"])).toEqual([sin]);
    expect(friasCon([], ["S9"])).toEqual([]);
  });

  it("resume el heap de antes de cada corrida, por exe y corrida, en MB", () => {
    const mb = 1048576;
    const r = resumenHeap([
      { exe: "A", heap: [10 * mb, 20 * mb] },
      { exe: "B", heap: [11 * mb, 12 * mb] },
      { exe: "A", heap: [12 * mb, 30 * mb] },
      { exe: "B" },
    ]);
    expect(r).toEqual([
      { exe: "A", corrida: 1, mediana: 11, min: 10, max: 12 },
      { exe: "A", corrida: 2, mediana: 25, min: 20, max: 30 },
      { exe: "B", corrida: 1, mediana: 11, min: 11, max: 11 },
      { exe: "B", corrida: 2, mediana: 12, min: 12, max: 12 },
    ]);
  });
});
