// Redes entre hojas (I4b, docs/plan-I4b.md §2 y §4): una sola simulación con
// las hojas unidas (`hojasUnidas`). Entre hojas unen los nombres: la misma
// fuente es la misma red, la bobina K1 manda los contactos K1 de cualquier
// hoja, y el térmico sus 95-96. Sin etiqueta, nada se asocia.

import { describe, expect, it } from "vitest";
import { compararRedes } from "../circuitos/compararRedes";
import { inversionPotencia } from "../circuitos/inversionPotencia";
import { crearDocumento, hojasUnidas, type Cable, type Componente, type Documento, type Hoja } from "../model/documento";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, tocar, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";
import { partir } from "./prueba-hojas";

let n = 0;
const comp = (tipo: string, etiqueta: string, id = `c${++n}`): Componente => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
const cable = (a: Componente, ba: string, b: Componente, bb: string): Cable => ({
  id: `w${++n}`,
  desde: { tipo: "borne", comp: a.id, borne: ba },
  hasta: { tipo: "borne", comp: b.id, borne: bb },
  codos: [],
});

/** Una hoja: componentes y cables. */
const hoja = (componentes: Componente[], cables: Cable[]): Hoja => ({ nombre: "", componentes, cables });

function documento(...hojas: Hoja[]): Documento {
  const doc = crearDocumento({ titulo: "Hojas", autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas.map((h, i) => ({ ...h, nombre: `Hoja ${i + 1}` }));
  return doc;
}

function entrar(doc: Documento): Simulacion {
  const e = entrarSimulacion(hojasUnidas(doc));
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

const tension = (s: Simulacion, e: string) => s.tension[s.netlist.bobinas.findIndex((b) => b.etiqueta === e)];
const encendida = (s: Simulacion, id: string) => s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === id)];

/** El nombre del potencial de `comp:borne`, o null. */
function potencial(s: Simulacion, c: string, borne: string): string | null {
  const r = s.netlist.redDeBorne.get(c)!.get(borne)!;
  const p = s.potencialDeRed[r];
  return p === null || p === undefined ? null : s.netlist.potenciales[p]!.nombre;
}

/**
 * Hoja 1: Fase L1 → S1 (NA) → bobina `etiquetaBobina` → Neutro N. Hoja 2:
 * Fase L1 → un NA y un NC con `etiquetaContactos` → una lámpara cada uno →
 * Neutro N.
 */
function mandoEnDosHojas(etiquetaBobina: string, etiquetaContactos: string) {
  const f1 = comp("fuente.fase", "L1");
  const s1 = comp("pulsador.na", "S1");
  const k = comp("contactor.bobina", etiquetaBobina);
  const n1 = comp("fuente.neutro", "N");
  const f2 = comp("fuente.fase", "L1");
  const na = comp("contactor.auxiliar_na", etiquetaContactos);
  const nc = comp("contactor.auxiliar_nc", etiquetaContactos);
  const h1 = comp("senalizacion.lampara", "H1");
  const h2 = comp("senalizacion.lampara", "H2");
  const n2 = comp("fuente.neutro", "N");
  const doc = documento(
    hoja([f1, s1, k, n1], [cable(f1, "L", s1, "13"), cable(s1, "14", k, "A1"), cable(k, "A2", n1, "N")]),
    hoja(
      [f2, na, nc, h1, h2, n2],
      [
        cable(f2, "L", na, "13"),
        cable(f2, "L", nc, "21"),
        cable(na, "14", h1, "X1"),
        cable(nc, "22", h2, "X1"),
        cable(h1, "X2", n2, "N"),
        cable(h2, "X2", n2, "N"),
      ],
    ),
  );
  return { doc, s1: s1.id, f1: f1.id, f2: f2.id, h1: h1.id, h2: h2.id };
}

describe("simular varias hojas (I4b)", () => {
  it("la bobina K1 de la hoja 1 manda los contactos K1 de la hoja 2", () => {
    const m = mandoEnDosHojas("K1", "K1");
    let s = entrar(m.doc);
    expect([tension(s, "K1"), encendida(s, m.h1), encendida(s, m.h2)]).toEqual([false, false, true]);
    s = pulsar(s, m.s1);
    expect([tension(s, "K1"), encendida(s, m.h1), encendida(s, m.h2)]).toEqual([true, true, false]);
    s = soltar(s, m.s1);
    expect([tension(s, "K1"), encendida(s, m.h1), encendida(s, m.h2)]).toEqual([false, false, true]);
    expect(s.avisos).toEqual([]);
  });

  it("la Fase L1 de dos hojas es el mismo potencial", () => {
    const m = mandoEnDosHojas("K1", "K1");
    const s = entrar(m.doc);
    const red = (c: string) => s.netlist.redDeBorne.get(c)!.get("L")!;
    expect(s.netlist.potenciales.filter((p) => p.nombre === "L1")).toHaveLength(1);
    expect(s.potencialDeRed[red(m.f1)]).toBe(s.potencialDeRed[red(m.f2)]);
    expect([potencial(s, m.f1, "L"), potencial(s, m.f2, "L")]).toEqual(["L1", "L1"]);
  });

  it("los contactos sin etiqueta quedan en reposo, aunque haya una bobina sin etiqueta con tensión (supuesto del plan)", () => {
    const m = mandoEnDosHojas("", "");
    let s = entrar(m.doc);
    s = pulsar(s, m.s1);
    // La bobina sin etiqueta tiene tensión (es una carga), pero no mueve nada: el NA abierto, el NC cerrado.
    expect(s.netlist.cargas.some((c) => c.tipo === "bobina" && c.etiqueta === "")).toBe(true);
    expect([encendida(s, m.h1), encendida(s, m.h2)]).toEqual([false, true]);
    s = soltar(s, m.s1);
    expect([encendida(s, m.h1), encendida(s, m.h2)]).toEqual([false, true]);
  });

  it("con otra etiqueta en los contactos, tampoco siguen a K1", () => {
    const m = mandoEnDosHojas("K1", "K2");
    const s = pulsar(entrar(m.doc), m.s1);
    expect([tension(s, "K1"), encendida(s, m.h1), encendida(s, m.h2)]).toEqual([true, false, true]);
  });

  it("dos bobinas K1 en hojas distintas no simulan: R4 de las dos", () => {
    const a = comp("contactor.bobina", "K1");
    const b = comp("contactor.bobina", "K1");
    const e = entrarSimulacion(hojasUnidas(documento(hoja([a], []), hoja([b], []))));
    expect(e.ok).toBe(false);
    expect(!e.ok && e.errores.map((x) => [x.regla, x.id])).toEqual([["R4", a.id], ["R4", b.id]]);
  });

  it("con una hoja, las hojas unidas son la misma hoja y la netlist es idéntica", () => {
    const { doc } = inversionPotencia();
    expect(hojasUnidas(doc)).toBe(doc.hojas[0]);
    expect(armarNetlist(hojasUnidas(doc))).toEqual(armarNetlist(doc.hojas[0]!));
  });
});

describe("inversión con potencia en dos hojas (I4b)", () => {
  /** El mando en la hoja 1 y la potencia (con la trifásica) en la hoja 2. */
  function enDosHojas() {
    const base = inversionPotencia();
    const potencia = new Set([base.comp.trifasica, base.comp.q1, base.comp.k1Principal, base.comp.k2Principal, base.comp.f2, base.comp.m1]);
    const p = partir(base.doc.hojas[0]!, 2, (comps) => (comps.some((c) => potencia.has(c.id)) ? 1 : 0));
    return { base, ...p };
  }

  /** Lo que se ve, sin depender del orden de los componentes. */
  function estado(s: Simulacion): unknown {
    const n = s.netlist;
    const bornes: string[] = [];
    for (const [c, m] of n.redDeBorne) for (const b of m.keys()) bornes.push(`${c}.${b}=${potencial(s, c, b) ?? "-"}`);
    return {
      bobinas: n.bobinas.map((b, i) => `${b.etiqueta}=${s.tension[i]}`).sort(),
      cargas: n.cargas.map((c, i) => `${c.comp}=${s.encendidas[i]}`).sort(),
      giros: n.motores.map((m, i) => `${m.comp}=${s.giros[i]}`).sort(),
      protecciones: [...s.protecciones].sort(),
      bornes: bornes.sort(),
      avisos: s.avisos.map(textoAvisoSim),
      detenida: s.detenida && textoAvisoSim(s.detenida),
    };
  }

  it("parte sin copias: el mando en la hoja 1, la potencia en la 2; K1, F2 y sus contactos quedan entre hojas", () => {
    const { base, doc } = enDosHojas();
    const [h1, h2] = doc.hojas as [Hoja, Hoja];
    const en = (h: Hoja, id: string) => h.componentes.some((c) => c.id === id);
    expect(doc.hojas.flatMap((h) => h.componentes).some((c) => c.id.startsWith("x"))).toBe(false);
    expect([en(h1, base.comp.k1Bobina), en(h2, base.comp.k1Principal), en(h1, base.comp.f2Contacto), en(h2, base.comp.f2)]).toEqual([true, true, true, true]);
    expect(h1.componentes.length + h2.componentes.length).toBe(21);
  });

  it("compararRedes contra la de una hoja: sin diferencias", () => {
    const { base, doc } = enDosHojas();
    expect(compararRedes(doc, base.doc)).toEqual([]);
    expect(compararRedes(base.doc, doc)).toEqual([]);
  });

  it("simula igual que en una hoja: arrancar, invertir, parar y disparar F2", () => {
    const { base, doc } = enDosHojas();
    const c = base.comp;
    let a = entrar(doc);
    let b = entrar(base.doc);
    const pasos: ((s: Simulacion) => Simulacion)[] = [
      (s) => pulsar(s, c.s1),
      (s) => soltar(s, c.s1),
      (s) => pulsar(s, c.s2),
      (s) => soltar(s, c.s2),
      (s) => soltar(pulsar(s, c.s0), c.s0),
      (s) => soltar(pulsar(s, c.s2), c.s2),
      (s) => tocar(s, c.f2, { disparo: true, polo: 0 }),
      (s) => soltar(pulsar(s, c.s1), c.s1),
    ];
    expect(estado(a)).toEqual(estado(b));
    const giros: unknown[] = [];
    for (const [i, p] of pasos.entries()) {
      a = p(a);
      b = p(b);
      expect(estado(a), `paso ${i}`).toEqual(estado(b));
      giros.push(a.giros[a.netlist.motores.findIndex((m) => m.comp === c.m1)]);
    }
    // Que la secuencia muestre algo: gira a un lado, al otro, para, y F2 disparado no deja arrancar.
    expect(giros).toEqual([1, 1, 1, 1, 0, -1, 0, 0]);
    expect(a.protecciones.get(c.f2)).toBe("disparada");
  });
});
