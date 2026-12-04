// Avisos por documento (I4b, docs/plan-I4b.md §2 y §3): R2, R4, R5 y R10
// miran las otras hojas (`Externas`, de `EtiquetasDocumento`); sin etiqueta
// nada se asocia, tampoco entre hojas. Y el índice incremental da lo mismo
// que rearmarlo.

import { describe, expect, it } from "vitest";
import { azar } from "../sim/prueba-azar";
import { crearDocumento, hojasUnidas, type Componente, type Documento, type Hoja } from "./documento";
import { EtiquetasDocumento } from "./etiquetasDocumento";
import { textoAviso, validar, type Aviso, type Regla } from "./validaciones";

const BOBINA = "contactor.bobina";
const NA = "contactor.auxiliar_na";
const PNA = "pulsador.na";
const PNC = "pulsador.nc";
const FASE = "fuente.fase";
const TERMICO = "proteccion.termico";
const C95 = "termico.contacto_nc";
const TRIFASICA = "fuente.trifasica";

let n = 0;
const comp = (tipo: string, etiqueta: string, id = `c${++n}`): Componente => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} });

/** Un documento con una hoja por lista de componentes. */
function documento(...hojas: Componente[][]): Documento {
  const doc = crearDocumento({ titulo: "Hojas", autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas.map((componentes, i): Hoja => ({ nombre: `Hoja ${i + 1}`, componentes, cables: [] }));
  return doc;
}

/** Los avisos de cada hoja, con lo de las otras. */
function avisos(doc: Documento, reglas?: Regla[]): Aviso[][] {
  const et = new EtiquetasDocumento(doc);
  return doc.hojas.map((h) => validar(h, reglas, et.externas(h)));
}

const de = (lista: readonly Aviso[], id: string, regla: Regla) => lista.filter((a) => a.id === id && a.regla === regla);

describe("R2 entre hojas (I4b)", () => {
  it("un contacto K1 en la hoja 2 sigue a la bobina K1 de la hoja 1: sin R2", () => {
    const na = comp(NA, "K1");
    const doc = documento([comp(BOBINA, "K1")], [na]);
    const [, h2] = avisos(doc, ["R2"]);
    expect(h2).toEqual([]);
    // Solo la hoja (sin las otras), sí avisa: lo que salva R2 es la otra hoja.
    expect(de(validar(doc.hojas[1]!, ["R2"]), na.id, "R2")).toHaveLength(1);
  });

  it("sin bobina K1 en ninguna hoja, R2 en la hoja del contacto", () => {
    const na = comp(NA, "K1");
    const doc = documento([comp(BOBINA, "K2")], [na]);
    const [h1, h2] = avisos(doc, ["R2"]);
    expect(h1).toEqual([]);
    expect(h2.map(textoAviso)).toEqual(["No hay ninguna bobina K1 para este contacto."]);
  });

  it("el 95-96 F1 en la hoja 2 sigue al térmico F1 de la hoja 1; una bobina F1 no lo salva", () => {
    const c = comp(C95, "F1");
    expect(avisos(documento([comp(TERMICO, "F1")], [c]), ["R2"])[1]).toEqual([]);
    const conBobina = avisos(documento([comp(BOBINA, "F1")], [c]), ["R2"])[1]!;
    expect(conBobina.map(textoAviso)).toEqual(["No hay ningún relé térmico F1 para este contacto."]);
  });
});

describe("R4 y R5 entre hojas (I4b)", () => {
  it("dos bobinas K1 en hojas distintas: error en las dos, cada una con la hoja de la otra", () => {
    const k1a = comp(BOBINA, "K1");
    const k1b = comp(BOBINA, "K1");
    const [h1, h2] = avisos(documento([k1a], [comp(PNA, "S1"), k1b]), ["R4"]);
    expect(h1).toEqual([{ regla: "R4", severidad: "error", id: k1a.id, etiqueta: "K1", otro: "Bobina de contactor", hoja: 1 }]);
    expect(h2).toEqual([{ regla: "R4", severidad: "error", id: k1b.id, etiqueta: "K1", otro: "Bobina de contactor", hoja: 0 }]);
    expect(textoAviso(h1[0]!)).toBe("Otra bobina de contactor ya se llama K1 en la hoja 2.");
    expect(textoAviso(h2[0]!)).toBe("Otra bobina de contactor ya se llama K1 en la hoja 1.");
  });

  it("en la misma hoja, el texto no nombra hoja aunque haya otra K1 en otra hoja", () => {
    const a = comp(BOBINA, "K1");
    const b = comp(BOBINA, "K1");
    const c = comp(BOBINA, "K1");
    const [h1, h2] = avisos(documento([a, b], [c]), ["R4"]);
    // a nombra a b (el primero distinto de sí, en el orden del documento); b nombra a a; c, a a (hoja 1).
    expect(h1.map((x) => [x.id, x.regla === "R4" ? x.hoja : "-"])).toEqual([[a.id, undefined], [b.id, undefined]]);
    expect(h2.map((x) => [x.id, x.regla === "R4" ? x.hoja : "-"])).toEqual([[c.id, 0]]);
  });

  it("pulsadores S1 NA y NC en hojas distintas se permiten (doble contacto); dos NA dan aviso", () => {
    expect(avisos(documento([comp(PNA, "S1")], [comp(PNC, "S1")]), ["R4"]).flat()).toEqual([]);
    const doble = avisos(documento([comp(PNA, "S1")], [comp(PNA, "S1")]), ["R4"]).flat();
    expect(doble.map((a) => a.severidad)).toEqual(["aviso", "aviso"]);
    expect(doble.map(textoAviso)).toEqual(["Otro pulsador NA ya se llama S1 en la hoja 2.", "Otro pulsador NA ya se llama S1 en la hoja 1."]);
  });

  it("R5 no se suma al error R4 que da la bobina K1 de otra hoja", () => {
    const s = comp(PNA, "K1");
    const solo = validar(documento([s]).hojas[0]!, ["R4", "R5"]);
    expect(solo.map((a) => a.regla)).toEqual(["R5"]);
    const [, h2] = avisos(documento([comp(BOBINA, "K1")], [s]), ["R4", "R5"]);
    expect(h2.map((a) => [a.regla, a.severidad])).toEqual([["R4", "error"]]);
  });
});

describe("R10 entre hojas (I4b)", () => {
  it("Fase L en la hoja 1 y Fase L1 en la hoja 2: R10 en la Fase L", () => {
    const l = comp(FASE, "L");
    const [h1, h2] = avisos(documento([l], [comp(FASE, "L1")]), ["R10"]);
    expect(h1).toEqual([{ regla: "R10", severidad: "aviso", id: l.id, otras: "L1" }]);
    expect(h2).toEqual([]);
  });

  it("la trifásica de otra hoja cuenta con sus tres fases", () => {
    const [h1] = avisos(documento([comp(FASE, "L")], [comp(TRIFASICA, "M1")]), ["R10"]);
    expect(h1.map(textoAviso)).toEqual(["Fase L junto con L1, L2 y L3: para Bornera son fases distintas."]);
  });

  it("sin fases numeradas en ninguna hoja, nada", () => {
    expect(avisos(documento([comp(FASE, "L")], [comp(FASE, "L")]), ["R10"]).flat()).toEqual([]);
  });
});

describe("sin etiqueta no se asocia, tampoco entre hojas (I4b)", () => {
  it("una bobina y un contacto sin etiqueta en hojas distintas: R3 y R1, y nada entre hojas", () => {
    const bob = comp(BOBINA, "");
    const na = comp(NA, "");
    const doc = documento([bob], [na]);
    const et = new EtiquetasDocumento(doc);
    expect(et.hayOtras(doc.hojas[0]!)).toBe(false);
    expect(et.externas(doc.hojas[1]!).conEtiqueta("")).toEqual([]);
    const [h1, h2] = avisos(doc, ["R1", "R2", "R3", "R4"]);
    expect(h1.map((a) => a.regla)).toEqual(["R3"]);
    expect(h2.map((a) => a.regla)).toEqual(["R1"]);
  });

  it("dos bobinas sin etiqueta en hojas distintas no se repiten (R4)", () => {
    expect(avisos(documento([comp(BOBINA, "")], [comp(BOBINA, "")]), ["R4"]).flat()).toEqual([]);
  });

  it("una sola hoja: nada de otras", () => {
    const doc = documento([comp(BOBINA, "K1"), comp(NA, "K1")]);
    const et = new EtiquetasDocumento(doc);
    expect(et.hayOtras(doc.hojas[0]!)).toBe(false);
    expect(validar(doc.hojas[0]!, undefined, et.externas(doc.hojas[0]!))).toEqual(validar(doc.hojas[0]!));
  });
});

describe("EtiquetasDocumento incremental (I4b)", () => {
  /** Todo lo que `externas` dice de cada hoja, para comparar dos índices. */
  function vista(et: EtiquetasDocumento, doc: Documento, etiquetas: readonly string[]): unknown {
    return doc.hojas.map((h) => {
      const x = et.externas(h);
      return {
        hoja: x.hoja,
        hayOtras: et.hayOtras(h),
        etiquetas: etiquetas.map((e) => x.conEtiqueta(e).map((y) => `${y.hoja}:${y.tipo}`)),
        numeradas: ["L1", "L2", "L3"].map((f) => x.numerada(f)),
      };
    });
  }

  it("cambios al azar reflejados de a uno dan lo mismo que rearmar, y los avisos de las hojas unidas", () => {
    const r = azar(4403);
    const tipos = [BOBINA, NA, PNA, PNC, FASE, TERMICO, C95, TRIFASICA, "senalizacion.lampara"];
    const etiquetas = ["", "K1", "K2", "S1", "F1", "L", "L1", "L2", "H1"];
    const elegir = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
    const doc = documento([], [], []);
    const et = new EtiquetasDocumento(doc);
    for (let paso = 0; paso < 600; paso++) {
      const h = elegir(doc.hojas);
      const quitar = h.componentes.length > 0 && r() < 0.3;
      const cambiar = !quitar && h.componentes.length > 0 && r() < 0.5;
      let id: string;
      if (quitar) {
        const i = Math.floor(r() * h.componentes.length);
        id = h.componentes[i]!.id;
        h.componentes.splice(i, 1);
      } else if (cambiar) {
        const i = Math.floor(r() * h.componentes.length);
        const viejo = h.componentes[i]!;
        id = viejo.id;
        h.componentes[i] = { ...viejo, etiqueta: elegir(etiquetas) };
      } else {
        const c = comp(elegir(tipos), elegir(etiquetas));
        id = c.id;
        h.componentes.splice(Math.floor(r() * (h.componentes.length + 1)), 0, c);
      }
      et.reflejar(h, id, h.componentes.find((c) => c.id === id));
      expect(vista(et, doc, etiquetas), `paso ${paso}`).toEqual(vista(new EtiquetasDocumento(doc), doc, etiquetas));
      if (paso % 25 === 0) {
        const unidas = validar(hojasUnidas(doc)).map((a) => JSON.stringify(a.regla === "R4" ? { ...a, hoja: undefined } : a)).sort();
        const deHojas = doc.hojas.flatMap((x) => validar(x, undefined, et.externas(x))).map((a) => JSON.stringify(a.regla === "R4" ? { ...a, hoja: undefined } : a)).sort();
        expect(deHojas, `paso ${paso}`).toEqual(unidas);
      }
    }
  });

  it("sucias: un cambio de etiqueta anota en las otras hojas las dos etiquetas; una fase numerada, R10", () => {
    const k = comp(BOBINA, "K1");
    const f = comp(FASE, "L");
    const doc = documento([k, f], [comp(NA, "K1")], []);
    const [h1, h2, h3] = doc.hojas as [Hoja, Hoja, Hoja];
    const et = new EtiquetasDocumento(doc);
    expect(et.tomarSucias(h2)).toBeNull();

    h1.componentes[0] = { ...k, etiqueta: "K2" };
    expect(et.reflejar(h1, k.id, h1.componentes[0])).toBe(true);
    expect(et.tomarSucias(h1)).toBeNull();
    expect(et.tomarSucias(h2)).toEqual({ todas: false, etiquetas: new Set(["K1", "K2"]), r10: false });
    expect(et.tomarSucias(h2)).toBeNull();
    expect(et.tomarSucias(h3)).toEqual({ todas: false, etiquetas: new Set(["K1", "K2"]), r10: false });

    // La misma etiqueta otra vez, o una que no cuenta: nada.
    expect(et.reflejar(h1, k.id, h1.componentes[0])).toBe(false);
    h1.componentes[1] = { ...f, etiqueta: "N" };
    expect(et.reflejar(h1, f.id, h1.componentes[1])).toBe(false);
    expect(et.tomarSucias(h2)).toBeNull();

    // Una Fase L1 (numerada): R10 en las otras.
    h1.componentes[1] = { ...f, etiqueta: "L1" };
    expect(et.reflejar(h1, f.id, h1.componentes[1])).toBe(true);
    expect(et.tomarSucias(h2)).toEqual({ todas: false, etiquetas: new Set(), r10: true });

    // Rearmar (un comando de hoja): todas para recalcular entero.
    et.rearmar();
    for (const h of doc.hojas) expect(et.tomarSucias(h)).toEqual({ todas: true, etiquetas: new Set(), r10: true });
  });

  it("externas va en el orden del documento: por hoja y, en cada una, por su orden", () => {
    const a = comp(BOBINA, "K1");
    const b = comp(PNA, "K1");
    const c = comp(BOBINA, "K1");
    const doc = documento([], [b, a], [c]);
    const et = new EtiquetasDocumento(doc);
    expect(et.externas(doc.hojas[0]!).conEtiqueta("K1").map((x) => `${x.hoja}:${x.tipo}`)).toEqual([`1:${PNA}`, `1:${BOBINA}`, `2:${BOBINA}`]);
    expect(et.externas(doc.hojas[2]!).conEtiqueta("K1").map((x) => `${x.hoja}:${x.tipo}`)).toEqual([`1:${PNA}`, `1:${BOBINA}`]);
  });
});
