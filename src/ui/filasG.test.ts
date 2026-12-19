// Escena G (T62, docs/plan-T62.md §3): la escena, las filas con sus topes y la
// netlist comparada dentro de la corrida (ajuste 3).
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../core/io";
import { problemasDibujo, problemasPlano } from "../core/model/dibujos";
import { hojasUnidas, type Documento } from "../core/model/documento";
import { entrarSimulacion } from "../core/sim/motor";
import { armarNetlist } from "../core/sim/netlist";
import { documentoBancoCables } from "../editor/banco";
import { DIBUJOS_G, escenaDibujos } from "../editor/bancoDibujos";
import escena from "../editor/bancoDibujos.ts?raw";
import { Editor } from "../editor/editor";
import { mediana } from "./diagnostico";
import { filasG, IDS_G, notasG, type MuestrasG } from "./filasG";
import filas from "./filasG.ts?raw";
import { medirG4, textoNetlist } from "./medirDibujos";
import medir from "./medirDibujos.ts?raw";
import probar from "./probarInterfaz.ts?raw";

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
    const base = { G1: [33, 27], G2: [0.05, 0.05], G3a: [22, 20], G3b: [46, 40], G4a: [5.2, 5], G4b: [13, 12.5], ...cambios } as Record<(typeof IDS_G)[number], [number, number]>;
    const tiempos = Object.fromEntries(IDS_G.map((id) => [id, { con: [base[id][0]], sin: [base[id][1]] }])) as unknown as MuestrasG["tiempos"];
    return { tiempos, frio: { con: [50], sin: [40] }, netlistIgual, componentes: 2000, cables: 3030, dibujos: 500, enVista: 90 };
  };
  const resultados = (m: MuestrasG) => Object.fromEntries(filasG(m, mediana).map((f) => [f.id, f.resultado]));

  it("los topes del plan de fase", () => {
    expect(filasG(muestras(), mediana).map((f) => [f.id, f.tope])).toEqual([
      ["G1", "con − sin ≤ máx(1 ms, 25 %); con ≤ 300 ms"],
      ["G2", "con − sin ≤ 1 ms; con ≤ 5 ms"],
      ["G3a", "con − sin ≤ máx(1 ms, 15 %); con ≤ 1000 ms"],
      ["G3b", "con − sin ≤ máx(1 ms, 15 %); con ≤ 3000 ms"],
      ["G4a", "con − sin ≤ 1 ms; misma netlist"],
      ["G4b", "con − sin ≤ 1 ms; misma netlist"],
    ]);
    expect(new Set(Object.values(resultados(muestras())))).toEqual(new Set(["pasa"]));
  });

  it("la diferencia y el tope deciden, y con la netlist distinta G4 falla aunque el tiempo pase", () => {
    expect(resultados(muestras({ G1: [34, 27] })).G1).toBe("no pasa");
    expect(resultados(muestras({ G1: [301, 300] })).G1).toBe("no pasa");
    expect(resultados(muestras({ G4a: [6.1, 5] })).G4a).toBe("no pasa");
    const r = resultados(muestras({}, false));
    expect([r.G1, r.G4a, r.G4b]).toEqual(["pasa", "no pasa", "no pasa"]);
    expect(notasG(muestras({}, false), mediana).at(-1)).toContain("NO es idéntica (MAL)");
  });
});

describe("nada de G en el JS de arranque", () => {
  const importa = (texto: string) => [...texto.matchAll(/^import (?!type\b)[^;]*? from "([^"]+)";/gm)].map((x) => x[1]!);
  it("el trozo solo importa lo suyo, y «Probar» lo trae con import()", () => {
    expect(importa(medir).sort()).toEqual(["../editor/bancoDibujos", "./filasG"]);
    expect([...importa(escena), ...importa(filas)]).toEqual([]);
    expect(importa(probar).filter((x) => /bancoDibujos|filasG|medirDibujos/.test(x))).toEqual([]);
    expect(probar).toContain('await import("./medirDibujos")');
  });
});
