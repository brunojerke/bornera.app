// Sensor alimentado (T52, docs/plan-T52.md; D-6c-6 A, D-T52-1 B, D-T52-2 A y
// D-T52-3 A). El PNP conduce accionado y con su carga BN-BU encendida: dos
// potenciales distintos de un sistema con tensión (o unido), corriente
// aceptada (continua) y la polaridad (BN en el +, que es fase, y BU en el −,
// neutro). Su estado entra en la iteración como el del relé de fases; al
// accionarlo arranca con la alimentación del último cálculo. Accionado sin
// conducir avisa «B1 no conmuta: sin alimentación» al pasar, salvo que la
// causa sea la corriente: entonces, el aviso de T51. Cada caso se compara con
// el cálculo lento.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, paso, pulsar, sensores, soltar, textoAvisoSim, topePorDefecto, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";
import { SimulacionLenta } from "./prueba-motor";

/** Un circuito sin geometría: componentes [id, tipo, etiqueta] y nodos de bornes "id:borne" unidos por cables. */
function circuito(comps: [string, string, string?][], nodos: string[][] = []): Hoja {
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta = ""]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

/** Una simulación y su cálculo lento, movidos juntos: cada operación se compara campo por campo. */
class Doble {
  s: Simulacion;
  readonly lenta: SimulacionLenta;
  constructor(h: Hoja, pausada = false) {
    const e = entrarSimulacion(h, { pausada });
    if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
    this.s = e.sim;
    this.lenta = new SimulacionLenta(e.sim.netlist, undefined, pausada);
    this.comparar();
  }
  pulsar(...c: string[]): this {
    this.s = pulsar(this.s, ...c);
    this.lenta.pulsar(...c);
    return this.comparar();
  }
  soltar(...c: string[]): this {
    this.s = soltar(this.s, ...c);
    this.lenta.soltar(...c);
    return this.comparar();
  }
  paso(): this {
    this.s = paso(this.s);
    this.lenta.paso();
    return this.comparar();
  }
  private comparar(): this {
    const f = this.lenta.foto();
    const s = this.s;
    expect([[...s.pulsados].sort(), s.tension, s.fases, s.sensores, s.conducen, s.encendidas, s.detenida, s.avisos, s.nuevos]).toEqual([
      f.pulsados,
      f.tension,
      f.fases,
      f.sensores,
      f.conducen,
      f.encendidas,
      f.detenida,
      f.avisos,
      f.nuevos,
    ]);
    return this;
  }
  encendido(comp: string): boolean {
    return this.s.encendidas[this.s.netlist.cargas.findIndex((k) => k.comp === comp)] === true;
  }
  /** El polo del sensor (o de cualquier contacto de un polo) conduce. */
  conduce(comp: string): boolean {
    return this.s.conducen[this.s.netlist.contactos.findIndex((c) => c.comp === comp)] === true;
  }
  get nuevos(): string[] {
    return this.s.nuevos.map(textoAvisoSim);
  }
  get avisos(): string[] {
    return this.s.avisos.map(textoAvisoSim);
  }
}

// G1 (continua) alimenta al PNP B1 (BN a L+, BU a M); BK a la bobina K1 (A2 a M).
const BASE: [string, string, string?][] = [
  ["g", "fuente.continua", "G1"],
  ["b", "sensor.inductivo", "B1"],
  ["k", "contactor.bobina", "K1"],
];
const NODOS: string[][] = [
  ["g:L+", "b:BN"],
  ["b:BU", "g:M", "k:A2"],
  ["b:BK", "k:A1"],
];
const SIN_ALIMENTACION = "B1 no conmuta: sin alimentación";

describe("sensor alimentado (T52)", () => {
  it("en G1, alimentado: el clic conmuta en ese cálculo (K1 entra), sin avisos; soltarlo abre y K1 cae", () => {
    const d = new Doble(circuito(BASE, NODOS));
    expect([d.encendido("b"), d.conduce("b"), d.encendido("k")]).toEqual([true, false, false]);
    d.pulsar("b");
    expect([d.conduce("b"), d.encendido("k"), d.s.sensores]).toEqual([true, true, [true]]);
    expect(d.avisos).toEqual([]);
    d.soltar("b");
    expect([d.conduce("b"), d.encendido("k"), d.s.sensores]).toEqual([false, false, [false]]);
    expect(d.avisos).toEqual([]);
  });

  it("sin BU: su carga no enciende, accionado no conmuta y avisa; en cada paso a ese estado", () => {
    const d = new Doble(circuito(BASE, [["g:L+", "b:BN"], ["g:M", "k:A2"], ["b:BK", "k:A1"]]));
    d.pulsar("b");
    expect([d.encendido("b"), d.conduce("b"), d.encendido("k")]).toEqual([false, false, false]);
    expect(d.nuevos).toEqual([SIN_ALIMENTACION]);
    d.soltar("b");
    expect(d.nuevos).toEqual([]);
    d.pulsar("b");
    expect(d.avisos).toEqual([SIN_ALIMENTACION, SIN_ALIMENTACION]);
  });

  it("al revés (ajuste 2: BN en M y BU en L+): su carga no enciende y accionado no conmuta, con «sin alimentación»", () => {
    const d = new Doble(circuito(BASE, [["g:M", "b:BN", "k:A2"], ["b:BU", "g:L+"], ["b:BK", "k:A1"]]));
    expect(d.encendido("b")).toBe(false);
    d.pulsar("b");
    expect([d.conduce("b"), d.encendido("k")]).toEqual([false, false]);
    expect(d.nuevos).toEqual([SIN_ALIMENTACION]);
  });

  it("la polaridad, también en la variable (V+ / V−) y la conmutada (+V / −V): al derecho conmuta, al revés no", () => {
    for (const [tipo, mas, menos, extra] of [
      ["fuente.variable", "V+", "V-", []],
      ["fuente.conmutada", "+V", "-V", [["l", "fuente.fase", "L1"], ["n", "fuente.neutro", "N"]]],
    ] as const) {
      const comps: [string, string, string?][] = [["g", tipo, "G1"], ["b", "sensor.inductivo", "B1"], ["k", "contactor.bobina", "K1"], ...extra.map(([a, b, c]) => [a, b, c] as [string, string, string])];
      const entrada = extra.length > 0 ? [["l:L", "g:L"], ["n:N", "g:N"]] : [];
      const derecho = new Doble(circuito(comps, [[`g:${mas}`, "b:BN"], ["b:BU", `g:${menos}`, "k:A2"], ["b:BK", "k:A1"], ...entrada]));
      derecho.pulsar("b");
      expect([tipo, derecho.encendido("k")]).toEqual([tipo, true]);
      const reves = new Doble(circuito(comps, [[`g:${menos}`, "b:BN", "k:A2"], ["b:BU", `g:${mas}`], ["b:BK", "k:A1"], ...entrada]));
      reves.pulsar("b");
      expect([tipo, reves.encendido("k"), reves.nuevos]).toEqual([tipo, false, [SIN_ALIMENTACION]]);
    }
  });

  it("en T1 (alterna): no conmuta y sale un solo aviso, el de T51, al entrar y otra vez al accionarlo (D-T52-3 A)", () => {
    const comps: [string, string, string?][] = [["l", "fuente.fase", "L1"], ["n", "fuente.neutro", "N"], ["t", "transformador.monofasico", "T1"], ["b", "sensor.inductivo", "B1"], ["k", "contactor.bobina", "K1"]];
    const d = new Doble(circuito(comps, [["l:L", "t:1U1"], ["n:N", "t:1U2"], ["t:2U1", "b:BN"], ["b:BU", "t:2U2", "k:A2"], ["b:BK", "k:A1"]]));
    const T51 = "B1 es de continua: no anda con alterna";
    expect(d.avisos).toEqual([T51]);
    d.pulsar("b");
    expect([d.conduce("b"), d.encendido("k")]).toEqual([false, false]);
    expect(d.nuevos).toEqual([T51]);
    expect(d.s.avisos.some((a) => a.tipo === "sin_alimentacion")).toBe(false);
  });

  it("cortar la alimentación con el clic puesto abre el contacto y avisa; volverla lo cierra sin otro clic", () => {
    // BU a M por S2 (pulsador NC): pulsar S2 corta la alimentación.
    const comps: [string, string, string?][] = [...BASE, ["s", "pulsador.nc", "S2"]];
    const d = new Doble(circuito(comps, [["g:L+", "b:BN"], ["b:BU", "s:11"], ["s:12", "g:M", "k:A2"], ["b:BK", "k:A1"]]));
    d.pulsar("b");
    expect(d.encendido("k")).toBe(true);
    d.pulsar("s");
    expect([d.encendido("b"), d.conduce("b"), d.encendido("k"), d.s.sensores]).toEqual([false, false, false, [false]]);
    expect(d.nuevos).toEqual([SIN_ALIMENTACION]);
    d.soltar("s");
    expect([d.encendido("b"), d.conduce("b"), d.encendido("k"), d.s.sensores]).toEqual([true, true, true, [true]]);
    expect(d.nuevos).toEqual([]);
    d.pulsar("s");
    expect(d.nuevos).toEqual([SIN_ALIMENTACION]);
  });

  it("lazo: BU por un NC de K1 que él mismo activa oscila y se detiene (Oscila: B1 y K1)", () => {
    const comps: [string, string, string?][] = [...BASE, ["kn", "contactor.auxiliar_nc", "K1"]];
    const d = new Doble(circuito(comps, [["g:L+", "b:BN"], ["b:BU", "kn:21"], ["kn:22", "g:M", "k:A2"], ["b:BK", "k:A1"]]));
    d.pulsar("b");
    expect(d.s.detenida).toEqual({ tipo: "oscila", etiquetas: ["B1", "K1"] });
    expect(d.nuevos).toEqual(["Oscila: B1 y K1"]);
  });

  it("lazo: alimentado solo por su BK no arranca (estable, avisa); con S1 en paralelo a BN entra y queda al soltar S1", () => {
    // BK a L+; BN solo por el polo del sensor o por S1 (NA) desde L+.
    const comps: [string, string, string?][] = [["g", "fuente.continua", "G1"], ["b", "sensor.inductivo", "B1"], ["h", "senalizacion.lampara", "H1"], ["s", "pulsador.na", "S1"]];
    const d = new Doble(circuito(comps, [["g:L+", "b:BK", "s:13"], ["s:14", "b:BN", "h:X1"], ["b:BU", "g:M", "h:X2"]]));
    d.pulsar("b");
    expect([d.s.detenida, d.conduce("b"), d.encendido("h")]).toEqual([null, false, false]);
    expect(d.nuevos).toEqual([SIN_ALIMENTACION]);
    d.pulsar("s");
    expect([d.conduce("b"), d.encendido("h")]).toEqual([true, true]);
    d.soltar("s");
    expect([d.s.detenida, d.conduce("b"), d.encendido("h"), d.s.sensores]).toEqual([null, true, true, [true]]);
    expect(d.nuevos).toEqual([]);
  });

  it("en Pausa: el clic conmuta en el mismo paso (D-T52-2 A) y K1 espera; sin alimentación, el sensor espera el Paso y avisa al quedar estable", () => {
    const comps: [string, string, string?][] = [...BASE, ["s", "pulsador.nc", "S2"]];
    const d = new Doble(circuito(comps, [["g:L+", "b:BN"], ["b:BU", "s:11"], ["s:12", "g:M", "k:A2"], ["b:BK", "k:A1"]]), true);
    d.pulsar("b");
    expect([d.conduce("b"), d.s.sensores, d.s.tension, d.s.enCurso?.anteriores]).toEqual([true, [true], [false], [0]]);
    d.paso();
    expect([d.s.tension, d.s.enCurso]).toEqual([[true], null]);
    d.pulsar("s");
    // El sensor (índice 1 del estado: después de K1) espera; su contacto sigue cerrado hasta el Paso.
    expect([d.conduce("b"), d.s.sensores, d.s.enCurso?.anteriores, d.nuevos]).toEqual([true, [true], [1], []]);
    d.paso();
    expect([d.conduce("b"), d.s.sensores, d.s.enCurso?.anteriores, d.nuevos]).toEqual([false, [false], [0], []]);
    d.paso();
    expect([d.s.tension, d.s.enCurso, d.nuevos]).toEqual([[false], null, [SIN_ALIMENTACION]]);
  });

  it("sin etiqueta: «Un sensor sin etiqueta no conmuta…» y, en «Oscila», «un sensor sin etiqueta»", () => {
    const sinBu = new Doble(circuito([["g", "fuente.continua", "G1"], ["b", "sensor.inductivo", ""]], [["g:L+", "b:BN"]]));
    sinBu.pulsar("b");
    expect(sinBu.nuevos).toEqual(["Un sensor sin etiqueta no conmuta: sin alimentación"]);
    const comps: [string, string, string?][] = [["g", "fuente.continua", "G1"], ["b", "sensor.inductivo", ""], ["k", "contactor.bobina", "K1"], ["kn", "contactor.auxiliar_nc", "K1"]];
    const lazo = new Doble(circuito(comps, [["g:L+", "b:BN"], ["b:BU", "kn:21"], ["kn:22", "g:M", "k:A2"], ["b:BK", "k:A1"]]));
    lazo.pulsar("b");
    expect(lazo.nuevos).toEqual(["Oscila: un sensor sin etiqueta y K1"]);
  });

  it("los sensores de la netlist: los 3 PNP, no el presostato ni el termostato; el tope suma uno por sensor", () => {
    const comps: [string, string, string?][] = [
      ["b1", "sensor.inductivo", "B1"],
      ["b2", "sensor.capacitivo", "B2"],
      ["b3", "sensor.fotoelectrico", "B3"],
      ["b4", "sensor.presostato_na", "B4"],
      ["b5", "sensor.termostato_nc", "B5"],
      ["k", "contactor.bobina", "K1"],
    ];
    const n = armarNetlist(circuito(comps));
    expect(sensores(n).map((x) => [x.comp, x.etiqueta, n.cargas[x.carga]!.bornes, x.bnEnA])).toEqual([
      ["b1", "B1", ["BN", "BU"], true],
      ["b2", "B2", ["BN", "BU"], true],
      ["b3", "B3", ["BN", "BU"], true],
    ]);
    expect(topePorDefecto(n)).toBe(2 * (1 + 3) + 50);
  });
});
