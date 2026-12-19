// El corpus congelado del formato 2 (T61, docs/plan-T61.md), como
// formato-v1.test.ts con el del 1: cada archivo de tests/circuitos/formato-v2/
// abre sin avisos, es igual a su JSON y se guarda igual. Ver formato-v2.mjs.
//
// Y los archivos del formato 1 que hay en el repo se vuelven a guardar como
// los escribe `a8af81e` (la 0.1.10), con los tres escritores: sin dibujos, el
// formato 2 no cambia ni un byte (D-DD-7 C).
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar, serializar, serializarPorLineas, serializarPorPartes } from "../../src/core/io";
import { sinVacios } from "../../src/core/io/prueba-dibujos";
import type { Documento } from "../../src/core/model/documento";
import { desempaquetar, empaquetar } from "../../src/ui/brn";

const CARPETA = new URL("./formato-v2/", import.meta.url);

/** El largo y el sha256 de cada archivo: regenerarlos pide el OK de Bruno y se ve en el diff de este test. */
const CORPUS: Record<string, { largo: number; sha256: string }> = {
  "marcha-parada-dibujada.brn.json": { largo: 2274, sha256: "9feb5de1df69568f3ada0ba9bcc02300e54d7fcc185dc661d4f055eaabb688c3" },
  "solo-revision.brn.json": { largo: 3827, sha256: "91b12c5d01d320e78e9c85123e57c7ad120fe35f23d81bb37026b9251bd8d86d" },
  "todo.brn.json": { largo: 1787, sha256: "81986782574cad9534881c43b8187248da1b32dd63d90d1605688fa9ac60ab52" },
};
const NOMBRES = Object.keys(CORPUS);

const leer = (url: URL): Uint8Array<ArrayBuffer> => Uint8Array.from(readFileSync(url) as Uint8Array);

async function textoDe(bytes: Uint8Array): Promise<string> {
  const p = await desempaquetar(bytes);
  if (!p.ok) throw new Error(p.error);
  return p.texto;
}

function abrir(texto: string): Documento {
  const r = deserializar(texto);
  if (!r.ok) throw new Error(`no abre: ${JSON.stringify(r.errores)}`);
  return r.documento;
}

async function sha256(bytes: Uint8Array<ArrayBuffer>): Promise<string> {
  const h = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

describe("tests/circuitos/formato-v2/: el corpus congelado del formato 2 (T61)", () => {
  it("tiene exactamente los archivos fijados", () => {
    expect((readdirSync(CARPETA) as string[]).sort()).toEqual([...NOMBRES].sort());
  });

  it.each(NOMBRES)("%s: no cambió ni un byte (regenerarlo pide el OK de Bruno)", async (nombre) => {
    const bytes = leer(new URL(nombre, CARPETA));
    expect({ largo: bytes.length, sha256: await sha256(bytes) }).toEqual(CORPUS[nombre]);
  });

  it.each(NOMBRES)("%s: es del formato 2, abre sin avisos, es igual a su JSON y se guarda igual", async (nombre) => {
    const bytes = leer(new URL(nombre, CARPETA));
    const texto = await textoDe(bytes);
    expect(JSON.parse(texto).version).toBe(2);
    const r = deserializar(texto);
    expect(r.ok ? r.avisos : r.errores).toEqual([]);
    if (!r.ok) return;
    expect(r.documento).toEqual(sinVacios(JSON.parse(texto) as Documento));
    expect(new TextEncoder().encode(serializarPorLineas(r.documento))).toEqual(bytes);
    const compacto = serializar(r.documento);
    expect(compacto).toBe(texto.replaceAll("\n", ""));
    expect([...serializarPorPartes(r.documento)].join("")).toBe(compacto);
    // Ida y vuelta por el .brn, con gzip.
    expect(abrir(await textoDe((await empaquetar(compacto)).bytes))).toEqual(r.documento);
  });

  it("la marcha-parada dibujada, sin sus dibujos, plano ni rótulo, es la del corpus del formato 1 (más contadores.d)", async () => {
    const doc = abrir(await textoDe(leer(new URL("marcha-parada-dibujada.brn.json", CARPETA))));
    const v1 = abrir(await textoDe(leer(new URL("../formato-v1/marcha-parada.brn.json", CARPETA))));
    doc.hojas[0]!.dibujos = [];
    doc.hojas[0]!.plano = null;
    Object.assign(doc.meta, { autor: v1.meta.autor, cliente: "", numero: "", revision: "" });
    expect(doc.contadores["d"]).toBe(3);
    v1.contadores["d"] = 3;
    expect(JSON.parse(serializar(doc)).version).toBe(1);
    expect(serializar(doc)).toBe(serializar(v1));
  });
});

describe("los archivos del formato 1 se vuelven a guardar como en a8af81e", () => {
  const AQUI = new URL("./", import.meta.url);
  const ARCHIVOS: [string, URL][] = [new URL("./", AQUI), new URL("./formato-v1/", AQUI), new URL("../humo/datos/", AQUI)].flatMap((c) =>
    (readdirSync(c) as string[]).filter((f) => f.endsWith(".brn") || f.endsWith(".brn.json")).map((f): [string, URL] => [f, new URL(f, c)]),
  );

  it("están los 15 .brn y los 10 .brn.json", () => {
    expect(ARCHIVOS.filter(([f]) => f.endsWith(".brn"))).toHaveLength(15);
    expect(ARCHIVOS.filter(([f]) => f.endsWith(".brn.json"))).toHaveLength(10);
  });

  // La referencia es el archivo: a8af81e los reescribe todos iguales, salvo
  // avisos-fase5.brn, que tiene un salto de línea final que se pierde (va en
  // docs/ideas.md). Comparado con el código de a8af81e al cerrar T61
  // (docs/bench.md). Un .brn va en gzip: se compara su texto.
  it.each(ARCHIVOS)("%s", async (nombre, url) => {
    const texto = await textoDe(leer(url));
    const doc = abrir(texto);
    const compacto = texto.replaceAll("\n", "");
    expect(texto === compacto, "solo tienen saltos los .brn.json y avisos-fase5.brn").toBe(!nombre.endsWith(".json") && nombre !== "avisos-fase5.brn");
    expect(serializar(doc)).toBe(compacto);
    expect([...serializarPorPartes(doc)].join("")).toBe(compacto);
    const lineas = serializarPorLineas(doc);
    expect(lineas.replaceAll("\n", "")).toBe(compacto);
    if (nombre.endsWith(".json")) expect(lineas).toBe(texto);
    expect(doc.contadores).not.toHaveProperty("d");
  });
});
