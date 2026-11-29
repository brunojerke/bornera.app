import { describe, expect, it } from "vitest";
import { celdaK, textoFase4 } from "./fase4";
import { filasFase6b, notasFase6b, NOTA_CANDIDATAS_S8, TOPES_FASE6B_NETBOOK, VUELTAS_FASE6B, type MuestrasFase6b } from "./fase6b";
import { bancoPuente, conMotores, disparoCorto, giroDe, medirS7, medirS8 } from "./medirFase6b";
import { bancoPotencia } from "../editor/bancoPotencia";
import { diagnosticoDisparo, tocar } from "../core/sim/motor";

const muestras = (cambio: Partial<MuestrasFase6b> = {}): MuestrasFase6b => ({ s7: [0.3, 0.25, 0.4], s8: [9, 12.25, 10], candidatas: 191, recalculos: 191, ...cambio });
const escena = { componentes: 2000, cables: 3520, motores: 95, q: "Q1" };
const CLIC = { disparo: false, polo: 0 };

describe("filasFase6b", () => {
  it("da S7 (mediana / máx., como S2) y S8 (máx. / mediana, como S3), con los topes de la netbook", () => {
    const f = filasFase6b(muestras(), escena);
    expect(f.map((x) => x.id)).toEqual(["S7", "S8"]);
    expect(f.map((x) => x.valor)).toEqual(["0,3 / 0,4 ms", "12,3 / 10,0 ms"]);
    expect(f.map((x) => x.tope)).toEqual(["≤ 5 / 16 ms", "≤ 50 ms (máx.)"]);
    expect(f.map((x) => x.medida)).toEqual(["mediana / máx. de 3", "máx. / mediana de 3"]);
    expect(f.map((x) => x.resultado)).toEqual(["pasa", "pasa"]);
  });

  it("juzga con la netbook; sin vueltas no pasa", () => {
    const t = TOPES_FASE6B_NETBOOK;
    expect(filasFase6b(muestras({ s7: [t.S7[0] + 0.1] }), escena)[0]!.resultado).toBe("no pasa");
    expect(filasFase6b(muestras({ s7: [1, 1, t.S7[1] + 0.1] }), escena)[0]!.resultado).toBe("no pasa");
    expect(filasFase6b(muestras({ s8: [t.S8] }), escena)[1]!.resultado).toBe("pasa");
    expect(filasFase6b(muestras({ s8: [1, t.S8 + 0.1] }), escena)[1]!.resultado).toBe("no pasa");
    expect(filasFase6b(muestras({ s7: [], s8: [] }), escena).map((x) => x.resultado)).toEqual(["no pasa", "no pasa"]);
  });

  it("sin K; entran en la tabla con 7 columnas; la nota trae las candidatas", () => {
    for (const x of filasFase6b(muestras(), escena)) expect(celdaK(x.id, x.valor)).toBe("—");
    const t = textoFase4(filasFase6b(muestras(), escena), "Probar la fase 6b · x · 1 s", notasFase6b(muestras(), escena));
    expect(t.split("\n").find((l) => l.startsWith("| S8 |"))!.split("|").slice(1, -1)).toHaveLength(7);
    expect(t).toContain(`${NOTA_CANDIDATAS_S8} 191 candidatas y 191 recálculos por clic`);
  });

  it("20 vueltas de S7 y de S8", () => {
    expect(VUELTAS_FASE6B).toEqual({ S7: 20, S8: 20 });
  });
});

describe("escenas de S7 y S8", () => {
  it("S7: con los S1 apretados giran los 95 M; abrir el Q para M1 y cerrarlo lo vuelve a hacer girar", async () => {
    const banco = bancoPotencia();
    const sim = conMotores(banco);
    expect(banco.inversiones.every((_, i) => giroDe(sim, banco, i) !== 0)).toBe(true);
    const q = banco.inversiones[0]!.q1;
    const abierta = tocar(sim, q, CLIC);
    expect(abierta.protecciones.get(q)).toBe("abierta");
    expect(giroDe(abierta, banco, 0)).toBe(0);
    expect(giroDe(abierta, banco, 1)).not.toBe(0);
    expect(giroDe(tocar(abierta, q, CLIC), banco, 0)).toBe(giroDe(sim, banco, 0));
    expect((await medirS7(2)).s7).toHaveLength(2);
  });

  it("S8: la escena es la de S6 más el puente; el Q entra disparado y rearmarlo lo vuelve a disparar", async () => {
    const base = bancoPotencia().doc.hojas[0]!;
    const banco = bancoPuente();
    const hoja = banco.doc.hojas[0]!;
    expect(hoja.componentes.length).toBe(base.componentes.length);
    expect(hoja.cables.length).toBe(base.cables.length + 1);
    const q = banco.inversiones[0]!.q1;
    let sim = conMotores(banco);
    expect(sim.detenida).toBeNull();
    expect(sim.protecciones.get(q)).toBe("disparada");
    expect([...sim.protecciones.keys()]).toEqual([q]);
    for (let i = 0; i < 2; i++) {
      sim = tocar(sim, q, CLIC);
      expect(disparoCorto(sim, q)).toBe(true);
      expect([...sim.protecciones.keys()]).toEqual([q]);
    }
  });

  it("S8 es el peor caso de T45: 191 candidatas por clic, las mismas en cada vuelta", async () => {
    const c0 = diagnosticoDisparo.candidatas;
    const r = await medirS8(2);
    expect(r.s8).toHaveLength(2);
    expect(r.candidatas).toBe(191);
    expect(r.recalculos).toBeGreaterThanOrEqual(1);
    expect(r.recalculos).toBeLessThanOrEqual(r.candidatas);
    // La entrada (entra disparado) y los 3 clics: calentamiento y 2 vueltas.
    expect(diagnosticoDisparo.candidatas - c0).toBe(4 * r.candidatas);
  });
});
