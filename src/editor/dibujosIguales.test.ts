// Ajuste 1 de T62 (docs/plan-T62.md): una hoja sin dibujos se pinta con las
// mismas órdenes que en `4063111`, en el mismo orden, en cada mosaico y en el
// caché de textos; también dónde se vuelcan los textos. Los sha256 se sacaron
// corriendo este archivo sobre el código de `4063111`. Si cambian por una
// tarea que cambia el dibujo a propósito, se vuelven a sacar.

// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { createHash } from "node:crypto";
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { deserializar } from "../core/io";
import type { Documento } from "../core/model/documento";
import { Path2DFalso } from "../render/falsos";
import { documentoBancoCables } from "./banco";
import { ordenesDibujo } from "./ordenesMosaico";

const marchaParada = (): Documento => {
  const r = deserializar(readFileSync(new URL("../../tests/circuitos/formato-v1/marcha-parada.brn.json", import.meta.url), "utf8") as string);
  if (!r.ok) throw new Error("no abre");
  return r.documento;
};

describe("sin dibujos, las órdenes de pintado son las de 4063111", () => {
  beforeEach(() => vi.stubGlobal("Path2D", Path2DFalso));
  afterEach(() => vi.unstubAllGlobals());

  it.each<[string, () => Documento, number, boolean, string]>([
    ["marcha-parada al 100 %", marchaParada, 1, false, "39 1644 7b8eae347cc20330e639a80c"],
    ["marcha-parada en Simular", marchaParada, 1, true, "39 1713 ba5f1bdc3ae0ea5c8daa09d0"],
    ["banco 2000 + cables al 31 %", () => documentoBancoCables(2000), 0.31, false, "39 21075 7be17a82f55bac2b9045e14f"],
    ["banco 2000 + cables al 100 %", () => documentoBancoCables(2000), 1, false, "39 4683 f533064ad8c09927800bc1c1"],
    ["banco 2000 + cables al 15 %, sin textos", () => documentoBancoCables(2000), 0.15, false, "44 33699 b0d96d4e20017cebd7d96f50"],
  ])("%s", (_, doc, zoom, simular, esperado) => {
    const ordenes = ordenesDibujo(doc(), zoom, simular);
    const n = ordenes.reduce((s, o) => s + o.length, 0);
    const sha = createHash("sha256").update(JSON.stringify(ordenes)).digest("hex") as string;
    expect(`${ordenes.length} ${n} ${sha.slice(0, 24)}`).toBe(esperado);
  });
  it("con un dibujo, no: la comparación lo ve", () => {
    const doc = marchaParada();
    const sin = ordenesDibujo(marchaParada(), 1);
    doc.hojas[0]!.dibujos = [{ id: "d1", tipo: "linea", x1: 0, y1: 0, x2: 4, y2: 0, trazo: "continuo" }];
    expect(ordenesDibujo(doc, 1)).not.toEqual(sin);
  });
});
