// El archivo congelado del circuito de los temporizadores (§0 de
// docs/plan-fase-temporizadores.md; C1 de la fase) abre igual que el armado,
// como `sistemas.test.ts`. Es el primer `.brn` del repo con KT: 0.1.9 no lo
// abre (nota (a) de 0.1.10, docs/ideas.md). Si falla porque el
// armado cambió a propósito, se regenera con el comando del mensaje y se
// commitea; si el cambio no era a propósito, el armado o la lectura del
// formato se rompieron. Ver temporizadores.mjs.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compararRedes } from "../../src/core/circuitos/compararRedes";
import { sistemas } from "../../src/core/circuitos/sistemas";
import { temporizadores } from "../../src/core/circuitos/temporizadores";
import { deserializar, serializar } from "../../src/core/io";
import { validarHoja } from "../../src/core/model/cables";
import { desempaquetar } from "../../src/ui/brn";

// Los mismos que exporta temporizadores.mjs (importarlo traería sus módulos de Node al chequeo de tipos).
const NOMBRE = "temporizadores.brn";
const RUTA = new URL(`./${NOMBRE}`, import.meta.url);
const REGENERAR = "node tests/circuitos/temporizadores.mjs";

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
  it("es gzip, formato versión 1, y abre sin avisos igual que temporizadores()", async () => {
    const { bytes, texto, r } = await abrirCongelado();
    expect([bytes[0], bytes[1]], "No empieza con la marca de gzip (1f 8b)").toEqual([0x1f, 0x8b]);
    expect(JSON.parse(texto).version).toBe(1);
    expect(r.avisos).toEqual([]);
    expect(validarHoja(r.documento.hojas[0]!)).toEqual([]);
    expect(
      r.documento,
      `El armado de temporizadores() cambió y ${NOMBRE} no. Si el cambio es a propósito, regeneralo con \`${REGENERAR}\` y commitealo; si no, revisá el cambio`,
    ).toEqual(temporizadores().doc);
    expect(serializar(temporizadores().doc)).toBe(texto);
  });

  it("compararRedes contra temporizadores(): 0 diferencias; contra la de sistemas, las hay", async () => {
    const { r } = await abrirCongelado();
    expect(compararRedes(r.documento, temporizadores().doc)).toEqual([]);
    expect(compararRedes(r.documento, sistemas().doc).length).toBeGreaterThan(0);
  });
});
