// El archivo congelado del circuito de los sistemas por fuente (§0 de
// docs/plan-fase6c.md; C1 de la fase 6c) abre igual que el armado, como
// `biblioteca2.test.ts`. Es el primer `.brn` del repo con el final conmutado:
// 0.1.8 no lo abre (nota (a) de 0.1.9, docs/ideas.md). Si falla porque el
// armado cambió a propósito, se regenera con el comando del mensaje y se
// commitea; si el cambio no era a propósito, el armado o la lectura del
// formato se rompieron. Ver sistemas.mjs.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { biblioteca2 } from "../../src/core/circuitos/biblioteca2";
import { compararRedes } from "../../src/core/circuitos/compararRedes";
import { sistemas } from "../../src/core/circuitos/sistemas";
import { deserializar, serializar } from "../../src/core/io";
import { validarHoja } from "../../src/core/model/cables";
import { desempaquetar } from "../../src/ui/brn";

// Los mismos que exporta sistemas.mjs (importarlo traería sus módulos de Node al chequeo de tipos).
const NOMBRE = "sistemas.brn";
const RUTA = new URL(`./${NOMBRE}`, import.meta.url);
const REGENERAR = "node tests/circuitos/sistemas.mjs";

async function abrirCongelado() {
  if (!existsSync(RUTA)) throw new Error(`Falta tests/circuitos/${NOMBRE}. Generalo con: ${REGENERAR}`);
  const bytes = new Uint8Array(readFileSync(RUTA));
  const abierto = await desempaquetar(bytes);
  if (!abierto.ok) throw new Error(`No se pudo descomprimir: ${abierto.error}`);
  const r = deserializar(abierto.texto);
  if (!r.ok) throw new Error(`No abre: ${JSON.stringify(r.errores)}`);
  return { bytes, texto: abierto.texto, r };
}

describe(`tests/circuitos/${NOMBRE}: el archivo congelado`, () => {
  it("es gzip, formato versión 1, y abre sin avisos igual que sistemas()", async () => {
    const { bytes, texto, r } = await abrirCongelado();
    expect([bytes[0], bytes[1]], "No empieza con la marca de gzip (1f 8b)").toEqual([0x1f, 0x8b]);
    expect(JSON.parse(texto).version).toBe(1);
    expect(r.avisos).toEqual([]);
    expect(validarHoja(r.documento.hojas[0]!)).toEqual([]);
    expect(
      r.documento,
      `El armado de sistemas() cambió y ${NOMBRE} no. Si el cambio es a propósito, regeneralo con \`${REGENERAR}\` y commitealo; si no, revisá el cambio`,
    ).toEqual(sistemas().doc);
    expect(serializar(sistemas().doc)).toBe(texto);
  });

  it("compararRedes contra sistemas(): 0 diferencias; contra la biblioteca 2, las hay", async () => {
    const { r } = await abrirCongelado();
    expect(compararRedes(r.documento, sistemas().doc)).toEqual([]);
    expect(compararRedes(r.documento, biblioteca2().doc).length).toBeGreaterThan(0);
  });
});
