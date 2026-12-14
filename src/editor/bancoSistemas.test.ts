import { describe, expect, it } from "vitest";
import { buscarSimbolo } from "../core/symbols";
import { escenaSensores, escenaSistemas, escenaTrifasica } from "./bancoSistemas";

/** Los primeros 16 dígitos del SHA-256 del JSON. */
async function huella(x: unknown): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(x)));
  return [...new Uint8Array(h)].slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("escenas Y, Z y W (C2 de la fase 6c)", () => {
  it("son las de `simular-node` en 3b0db5c, byte a byte (si cambian, sus filas no se comparan con las de antes)", async () => {
    expect(await huella(escenaSistemas())).toBe("f9c072ee8e662f09");
    expect(await huella(escenaTrifasica())).toBe("ea60bbe074ee437e");
    expect(await huella(escenaSensores())).toBe("4a43ed20a33fb237");
  });

  it("símbolos, cables y lo que se aprieta", () => {
    const y = escenaSistemas();
    const z = escenaTrifasica();
    const w = escenaSensores();
    expect([y, z, w].map((x) => [x.hoja.componentes.length, x.hoja.cables.length])).toEqual([
      [2000, 2800],
      [1800, 4000],
      [1000, 1400],
    ]);
    expect([y.s1.length, z.s1.length, w.b.length]).toEqual([200, 200, 200]);
  });

  it("cada cable va de un borne que existe a otro", () => {
    for (const { hoja } of [escenaSistemas(2), escenaTrifasica(2), escenaSensores(2)]) {
      const tipos = new Map(hoja.componentes.map((c) => [c.id, c.tipo]));
      for (const c of hoja.cables) {
        for (const x of [c.desde, c.hasta]) {
          if (x.tipo !== "borne") throw new Error(`${c.id} no va a un borne`);
          expect(buscarSimbolo(tipos.get(x.comp)!)!.bornes.map((b) => b.nombre)).toContain(x.borne);
        }
      }
    }
  });
});
