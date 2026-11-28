// El `.brn` de referencia del corto con disparo (fase 6b, T45; ajuste 6): la
// inversión con potencia sin enclavamiento. Abre igual que `inversionCorto()`
// y, en Simular, apretar S1 y S2 cierra K1 y K2 (corto entre L1 y L3): Q1
// dispara, M1 se para y la simulación sigue. Si falla porque el armado cambió
// a propósito, se regenera con el comando del mensaje y se commitea. Ver
// inversion-corto.mjs.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compararRedes } from "../../src/core/circuitos/compararRedes";
import { inversionCorto, inversionPotencia } from "../../src/core/circuitos/inversionPotencia";
import { deserializar, serializar } from "../../src/core/io";
import { validarHoja } from "../../src/core/model/cables";
import { validar } from "../../src/core/model/validaciones";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, tocar } from "../../src/core/sim/motor";
import { desempaquetar } from "../../src/ui/brn";

// Los mismos que exporta inversion-corto.mjs (importarlo traería sus módulos de Node al chequeo de tipos).
const NOMBRE = "inversion-corto.brn";
const RUTA = new URL(`./${NOMBRE}`, import.meta.url);
const REGENERAR = "node tests/circuitos/inversion-corto.mjs";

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
  it("es gzip, formato versión 1, y abre sin avisos igual que inversionCorto()", async () => {
    const { bytes, texto, r } = await abrirCongelado();
    expect([bytes[0], bytes[1]], "No empieza con la marca de gzip (1f 8b)").toEqual([0x1f, 0x8b]);
    expect(JSON.parse(texto).version).toBe(1);
    expect(r.avisos).toEqual([]);
    expect(
      r.documento,
      `El armado de inversionCorto() cambió y ${NOMBRE} no. Si el cambio es a propósito, regeneralo con \`${REGENERAR}\` y commitealo; si no, revisá el cambio`,
    ).toEqual(inversionCorto().doc);
    expect(serializar(inversionCorto().doc)).toBe(texto);
  });

  it("compararRedes: igual a inversionCorto(); contra la de T36 (con enclavamiento), distinta", async () => {
    const { r } = await abrirCongelado();
    expect(compararRedes(r.documento, inversionCorto().doc)).toEqual([]);
    expect(compararRedes(r.documento, inversionPotencia().doc).length).toBeGreaterThan(0);
  });

  it("«nada naranja»: R1 a R10 dan cero, y la hoja es válida", async () => {
    const { r } = await abrirCongelado();
    const hoja = r.documento.hojas[0]!;
    expect(validar(hoja)).toEqual([]);
    expect(validarHoja(hoja)).toEqual([]);
  });

  it("Simular: S1 gira; S2 dispara Q1 («Q1 disparó: cortocircuito entre L1 y L3»), M1 se para y sigue; rearmar con los dos apretados vuelve a disparar; S0 para", async () => {
    const { r } = await abrirCongelado();
    const comp = inversionCorto().comp;
    const e = entrarSimulacion(r.documento.hojas[0]!);
    if (!e.ok) throw new Error(JSON.stringify(e.errores));
    let s = pulsar(e.sim, comp.s1);
    expect([s.giros, s.nuevos]).toEqual([[1], []]);
    s = pulsar(s, comp.s2);
    expect([s.detenida, s.protecciones.get(comp.q1), s.giros, s.nuevos.map(textoAvisoSim)]).toEqual([null, "disparada", [0], ["Q1 disparó: cortocircuito entre L1 y L3"]]);
    // Con S1 y S2 apretados, rearmar Q1 lo vuelve a disparar.
    s = tocar(s, comp.q1, { disparo: false, polo: 0 });
    expect([s.detenida, s.protecciones.get(comp.q1), s.giros, s.nuevos.map(textoAvisoSim)]).toEqual([null, "disparada", [0], ["Q1 disparó: cortocircuito entre L1 y L3"]]);
    // Sigue: soltar y S0 responden; sin K1 ni K2, rearmar cierra Q1 y no dispara.
    s = pulsar(soltar(s, comp.s1, comp.s2), comp.s0);
    expect(s.tension).toEqual([false, false]);
    s = tocar(soltar(s, comp.s0), comp.q1, { disparo: false, polo: 0 });
    expect([s.protecciones.size, s.nuevos]).toEqual([0, []]);
  });
});
