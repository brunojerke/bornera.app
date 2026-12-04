// Archivos viejos con la simulación de todas las hojas (I4b, docs/plan-I4b.md
// §6): el formato no cambia (versión 1). Un archivo de una hoja (el corpus
// formato-v1 y los .brn de tests/circuitos, de la 0.1.3 a la 0.1.7) simula
// exactamente como en c1cbacc, que simulaba la hoja activa: las hojas unidas
// son esa misma hoja. Con varias hojas sin etiquetas compartidas, cada hoja
// simula como sola; con etiquetas compartidas cambia, a propósito.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar } from "../../src/core/io";
import { hojasUnidas, type Documento, type Hoja } from "../../src/core/model/documento";
import { normalizarEtiqueta } from "../../src/core/model/etiquetas";
import { entrarSimulacion, type Simulacion } from "../../src/core/sim/motor";
import { desempaquetar } from "../../src/ui/brn";

const CARPETAS = [new URL("./", import.meta.url), new URL("./formato-v1/", import.meta.url)];

const ARCHIVOS: [nombre: string, url: URL][] = CARPETAS.flatMap((c) =>
  (readdirSync(c) as string[]).filter((f) => f.endsWith(".brn") || f.endsWith(".brn.json")).map((f): [string, URL] => [f, new URL(f, c)]),
);

async function abrir(url: URL): Promise<Documento> {
  const paquete = await desempaquetar(Uint8Array.from(readFileSync(url) as Uint8Array));
  if (!paquete.ok) throw new Error(`no se pudo leer: ${paquete.error}`);
  const r = deserializar(paquete.texto);
  if (!r.ok) throw new Error(`no abre: ${JSON.stringify(r.errores)}`);
  return r.documento;
}

/** El potencial de cada borne de los componentes de `hoja`, y lo que se enciende o tiene tensión. */
function vistaDe(s: Simulacion, hoja: Hoja): string[] {
  const n = s.netlist;
  const ids = new Set(hoja.componentes.map((c) => c.id));
  const salida: string[] = [];
  for (const [c, m] of n.redDeBorne) {
    if (!ids.has(c)) continue;
    for (const [b, r] of m) {
      const p = s.potencialDeRed[r];
      salida.push(`${c}.${b}=${p === null || p === undefined ? "-" : n.potenciales[p]!.nombre}`);
    }
  }
  n.cargas.forEach((c, i) => ids.has(c.comp) && salida.push(`${c.comp}:${s.encendidas[i]}`));
  return salida.sort();
}

describe("archivos del formato 1 con la simulación de todas las hojas (I4b)", () => {
  it("están los .brn de la 0.1.7 y el corpus", () => {
    const nombres = ARCHIVOS.map(([f]) => f);
    expect(nombres).toContain("inversion-fases.brn");
    expect(nombres).toContain("varias-hojas.brn.json");
    expect(ARCHIVOS.length).toBeGreaterThanOrEqual(20);
  });

  it.each(ARCHIVOS)("%s: con una hoja, las hojas unidas son la misma hoja (simula como en c1cbacc)", async (_, url) => {
    const doc = await abrir(url);
    if (doc.hojas.length !== 1) return;
    expect(hojasUnidas(doc)).toBe(doc.hojas[0]);
    expect(entrarSimulacion(hojasUnidas(doc))).toEqual(entrarSimulacion(doc.hojas[0]!));
  });

  it("varias-hojas.brn.json: sin etiquetas compartidas, cada hoja simula como sola", async () => {
    const doc = await abrir(new URL("varias-hojas.brn.json", CARPETAS[1]));
    expect(doc.hojas).toHaveLength(3);
    const etiquetas = doc.hojas.map((h) => new Set(h.componentes.map((c) => normalizarEtiqueta(c.etiqueta)).filter((e) => e !== "")));
    for (let i = 0; i < etiquetas.length; i++) for (let j = i + 1; j < etiquetas.length; j++) for (const e of etiquetas[i]!) expect(etiquetas[j]!.has(e)).toBe(false);
    const todas = entrarSimulacion(hojasUnidas(doc));
    if (!todas.ok) throw new Error("no entra");
    for (const h of doc.hojas) {
      const sola = entrarSimulacion(h);
      if (!sola.ok) throw new Error("no entra");
      expect(vistaDe(todas.sim, h)).toEqual(vistaDe(sola.sim, h));
    }
  });
});
