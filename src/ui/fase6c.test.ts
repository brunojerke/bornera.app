import { describe, expect, it } from "vitest";
import { filasB, filasS } from "../../tests/bench/compararB.mjs";
import { entrarSimulacion, pulsar } from "../core/sim/motor";
import escenas from "../editor/bancoSistemas.ts?raw";
import { mediana } from "./diagnostico";
import { celdaK, textoFase4 } from "./fase4";
import { filasFase6c, ITEMS_FASE6C, notasFase6c, VUELTAS_FASE6C, type MuestrasFase6c } from "./fase6c";
import filas from "./fase6c.ts?raw";
import filas13 from "./filasS13.ts?raw";
import { correrFase6c, medirFase6c } from "./medirFase6c";
import medir from "./medirFase6c.ts?raw";
import probar from "./probarInterfaz.ts?raw";

const partes = { entrarSimulacion, pulsar, mediana };
const escena = { componentes: 2000, cables: 2800, antes: 600, despues: 1000 };
const muestras = (): MuestrasFase6c => ({
  tiempos: { Y1: [9, 8.5, 12.25], Y2: [1, 2, 3], Z1: [11], Z2: [17.5, 16, 18], W1: [3.1], W2: [6] },
  y: escena,
  z: { componentes: 1800, cables: 4000, antes: 0, despues: 200 },
  w: { componentes: 1000, cables: 1400, antes: 200, despues: 600 },
});

describe("Y, Z y W en «Probar la fase Interfaz» (C2 de la fase 6c)", () => {
  it("seis filas con los nombres de simular-node; se anotan, sin tope ni K", () => {
    const f = filasFase6c(muestras(), mediana);
    expect(f.map((x) => x.id)).toEqual(["Y1", "Y2", "Z1", "Z2", "W1", "W2"]);
    expect(f[0]).toMatchObject({ medida: "mediana / máx. de 3", tope: "informa", valor: "9,00 / 12,25 ms", resultado: "se anota" });
    expect(new Set(f.map((x) => x.resultado))).toEqual(new Set(["se anota"]));
    for (const x of f) expect(celdaK(x.id, x.valor)).toBe("—");
  });

  it("la tabla no cambia el conteo de las que pasan, y `compararB` las ignora", () => {
    const t = textoFase4(filasFase6c(muestras(), mediana), "Probar la fase Interfaz · prueba", notasFase6c(muestras()));
    expect(t).toContain("Pasan 0 · no pasan 0 · se anotan 6.");
    expect(t).toContain("Y: 2000 componentes + 2800 cables, cargas 600 → 1000. Z: 1800 componentes + 4000 cables, motores girando 0 → 200.");
    expect(filasB(t).size).toBe(0);
    expect(filasS(t).size).toBe(0);
  });

  it("15 vueltas medidas y 5 sin medir, como simular-node", () => {
    expect(VUELTAS_FASE6C).toEqual({ medidas: 15, calentamiento: 5 });
  });

  it("mide las seis con los conteos de simular-node", async () => {
    const m = await medirFase6c(partes, 2, 1);
    expect(ITEMS_FASE6C.map((id) => m.tiempos[id].length)).toEqual([2, 2, 2, 2, 2, 2]);
    expect([m.y, m.z, m.w]).toEqual([muestras().y, muestras().z, muestras().w]);
  });

  it("S13 y S14, si se midieron, van antes de las seis", async () => {
    const s13 = { reglas: [0.2, 0.3, 0.1], estado: [1, 0, 1], dibujos: 3, ancho: 776, alto: 478, componentes: 2000, cables: 3030 };
    const ids = async (x: typeof s13 | null) => (await correrFase6c(partes, x)).filas.map((f) => f.id);
    expect(await ids(s13)).toEqual(["S13", "S14", ...ITEMS_FASE6C]);
    expect(await ids(null)).toEqual([...ITEMS_FASE6C]);
  }, 30_000);
});

describe("nada de esto en el JS de arranque (ajuste 1 de C2)", () => {
  const PROPIOS = ["./fase6c", "./filasS13", "../editor/bancoSistemas"];
  /** Los módulos que un archivo importa al ejecutarse (los `import type`, no). */
  const importa = (texto: string) => [...texto.matchAll(/^import (?!type\b)[^;]*? from "([^"]+)";/gm)].map((x) => x[1]!);

  it("el trozo solo importa lo suyo: un módulo compartido parte los trozos de arranque", () => {
    for (const t of [medir, filas, filas13, escenas]) for (const de of importa(t)) expect(PROPIOS).toContain(de);
    expect(importa(medir).sort()).toEqual([...PROPIOS].sort());
  });

  it("«Probar» lo trae con import()", () => {
    for (const de of [...PROPIOS, "./medirFase6c"]) expect(importa(probar)).not.toContain(de);
    expect(probar).toContain('await import("./medirFase6c")');
  });
});
