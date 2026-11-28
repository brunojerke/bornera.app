// El `.brn` de referencia del relé de control de fases (fase 6b, T46): la
// inversión con potencia de T36 con F3 después de Q1 y su 11-14 en el mando
// común. Abre igual que `inversionFases()`; en Simular, S1 y S2 giran en los
// dos sentidos y, con L1 y L2 cruzadas a la entrada (los cables de la
// trifásica a Q1 intercambiados: la simulación es por conexiones), F3 no
// acciona, avisa «Secuencia invertida en F3» y nada arranca. Si falla porque
// el armado cambió a propósito, se regenera con el comando del mensaje y se
// commitea. Ver inversion-fases.mjs.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compararRedes } from "../../src/core/circuitos/compararRedes";
import { inversionFases, inversionPotencia } from "../../src/core/circuitos/inversionPotencia";
import { deserializar, serializar } from "../../src/core/io";
import { validarHoja } from "../../src/core/model/cables";
import type { Hoja } from "../../src/core/model/documento";
import { validar } from "../../src/core/model/validaciones";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, type Simulacion } from "../../src/core/sim/motor";
import { desempaquetar } from "../../src/ui/brn";

// Los mismos que exporta inversion-fases.mjs (importarlo traería sus módulos de Node al chequeo de tipos).
const NOMBRE = "inversion-fases.brn";
const RUTA = new URL(`./${NOMBRE}`, import.meta.url);
const REGENERAR = "node tests/circuitos/inversion-fases.mjs";

async function abrirCongelado() {
  if (!existsSync(RUTA)) throw new Error(`Falta tests/circuitos/${NOMBRE}. Generalo con: ${REGENERAR}`);
  const bytes = new Uint8Array(readFileSync(RUTA));
  const abierto = await desempaquetar(bytes);
  if (!abierto.ok) throw new Error(`No se pudo descomprimir: ${abierto.error}`);
  const r = deserializar(abierto.texto);
  if (!r.ok) throw new Error(`No abre: ${JSON.stringify(r.errores)}`);
  return { bytes, texto: abierto.texto, r };
}

function entrar(hoja: Hoja): Simulacion {
  const e = entrarSimulacion(hoja);
  if (!e.ok) throw new Error(JSON.stringify(e.errores));
  return e.sim;
}

/** La hoja con L1 y L2 cruzadas a la entrada: los cables de la trifásica a Q1·1 y Q1·3 intercambian su borne de la fuente. */
function cruzarL1L2(hoja: Hoja, trifasica: string): Hoja {
  const copia: Hoja = JSON.parse(JSON.stringify(hoja));
  let cruzados = 0;
  for (const w of copia.cables) {
    for (const x of [w.desde, w.hasta]) {
      if (x.tipo !== "borne" || x.comp !== trifasica) continue;
      if (x.borne === "L1") x.borne = "L2";
      else if (x.borne === "L2") x.borne = "L1";
      else continue;
      cruzados++;
    }
  }
  if (cruzados !== 2) throw new Error(`Se esperaban 2 cables de L1 y L2 de la trifásica (hay ${cruzados}).`);
  return copia;
}

describe(`tests/circuitos/${NOMBRE}: el archivo congelado`, () => {
  it("es gzip, formato versión 1, y abre sin avisos igual que inversionFases()", async () => {
    const { bytes, texto, r } = await abrirCongelado();
    expect([bytes[0], bytes[1]], "No empieza con la marca de gzip (1f 8b)").toEqual([0x1f, 0x8b]);
    expect(JSON.parse(texto).version).toBe(1);
    expect(r.avisos).toEqual([]);
    expect(
      r.documento,
      `El armado de inversionFases() cambió y ${NOMBRE} no. Si el cambio es a propósito, regeneralo con \`${REGENERAR}\` y commitealo; si no, revisá el cambio`,
    ).toEqual(inversionFases().doc);
    expect(serializar(inversionFases().doc)).toBe(texto);
  });

  it("compararRedes: igual a inversionFases(); contra la de T36 (sin F3), distinta", async () => {
    const { r } = await abrirCongelado();
    expect(compararRedes(r.documento, inversionFases().doc)).toEqual([]);
    expect(compararRedes(r.documento, inversionPotencia().doc).length).toBeGreaterThan(0);
  });

  it("«nada naranja»: R1 a R10 dan cero, y la hoja es válida", async () => {
    const { r } = await abrirCongelado();
    const hoja = r.documento.hojas[0]!;
    expect(validar(hoja)).toEqual([]);
    expect(validarHoja(hoja)).toEqual([]);
  });

  it("Simular con las fases bien: F3 accionado al entrar; S1 gira horario, S0 para, S2 antihorario; sin avisos", async () => {
    const { r } = await abrirCongelado();
    const comp = inversionFases().comp;
    let s = entrar(r.documento.hojas[0]!);
    expect([s.fases, s.avisos]).toEqual([[true], []]);
    s = soltar(pulsar(s, comp.s1), comp.s1);
    expect([s.tension, s.giros]).toEqual([[true, false], [1]]);
    s = soltar(pulsar(s, comp.s0), comp.s0);
    expect([s.tension, s.giros]).toEqual([[false, false], [0]]);
    s = soltar(pulsar(s, comp.s2), comp.s2);
    expect([s.tension, s.giros, s.avisos]).toEqual([[false, true], [-1], []]);
  });

  it("con L1 y L2 cruzadas a la entrada: F3 en reposo, «Secuencia invertida en F3», y ni S1 ni S2 arrancan", async () => {
    const { r } = await abrirCongelado();
    const comp = inversionFases().comp;
    let s = entrar(cruzarL1L2(r.documento.hojas[0]!, comp.trifasica));
    expect([s.fases, s.nuevos.map(textoAvisoSim)]).toEqual([[false], ["Secuencia invertida en F3"]]);
    for (const p of [comp.s1, comp.s2]) {
      s = pulsar(s, p);
      expect([s.tension, s.giros, s.nuevos]).toEqual([[false, false], [0], []]);
      s = soltar(s, p);
    }
    expect(s.detenida).toBeNull();
  });
});
