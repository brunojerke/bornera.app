// Final de carrera conmutado en Simular (T53, docs/plan-T53.md; D-6c-8 A).
// El común 11 va a L; el 12 (NC) a la lámpara H1 y el 14 (NA) a la bobina
// K1. En reposo conduce 11-12 (H1 encendida, K1 sin tensión); accionado, como
// los otros finales (se mantiene mientras se aprieta), conduce 11-14; nunca
// los dos a la vez ni ninguno. Cada caso se compara con el cálculo lento.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, pulsar, pulsables, soltar, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";
import { SimulacionLenta } from "./prueba-motor";

/** Un circuito sin geometría: componentes [id, tipo, etiqueta] y nodos de bornes "id:borne" unidos por cables. */
function circuito(comps: [string, string, string?][], nodos: string[][]): Hoja {
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta = ""]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

/** La simulación y su cálculo lento, movidos juntos. */
class Doble {
  s: Simulacion;
  readonly lenta: SimulacionLenta;
  constructor(h: Hoja) {
    const e = entrarSimulacion(h);
    if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
    this.s = e.sim;
    this.lenta = new SimulacionLenta(e.sim.netlist);
    this.comparar();
  }
  pulsar(c: string): this {
    this.s = pulsar(this.s, c);
    this.lenta.pulsar(c);
    return this.comparar();
  }
  soltar(c: string): this {
    this.s = soltar(this.s, c);
    this.lenta.soltar(c);
    return this.comparar();
  }
  private comparar(): this {
    const f = this.lenta.foto();
    const s = this.s;
    expect([[...s.pulsados].sort(), s.tension, s.conducen, s.encendidas, s.detenida, s.avisos]).toEqual([f.pulsados, f.tension, f.conducen, f.encendidas, f.detenida, f.avisos]);
    return this;
  }
  encendido(comp: string): boolean {
    return this.s.encendidas[this.s.netlist.cargas.findIndex((k) => k.comp === comp)] === true;
  }
  /** Lo que conduce cada polo del final: [11-12, 11-14]. */
  get polos(): boolean[] {
    return this.s.netlist.contactos.flatMap((c, i) => (c.comp === "s" ? [this.s.conducen[i]!] : []));
  }
}

const COMPS: [string, string, string?][] = [
  ["l", "fuente.fase", "L"],
  ["n", "fuente.neutro", "N"],
  ["s", "mando.final_conmutado", "S1"],
  ["h", "senalizacion.lampara", "H1"],
  ["k", "contactor.bobina", "K1"],
];
const NODOS: string[][] = [
  ["l:L", "s:11"],
  ["s:12", "h:X1"],
  ["s:14", "k:A1"],
  ["h:X2", "n:N", "k:A2"],
];

describe("final de carrera conmutado (T53)", () => {
  it("la netlist: dos polos que comparten la red del 11, el 11-12 NC y el 11-14 NA; a mano, se pulsa", () => {
    const n = armarNetlist(circuito(COMPS, NODOS));
    const polos = n.contactos.filter((c) => c.comp === "s");
    expect(polos.map((c) => [c.polo, c.bornes, c.na, c.accionamiento])).toEqual([
      [0, ["11", "12"], false, "manual_momentaneo"],
      [1, ["11", "14"], true, "manual_momentaneo"],
    ]);
    expect(polos[0]!.a).toBe(polos[1]!.a);
    expect(pulsables(n).has("s")).toBe(true);
  });

  it("reposo: H1 (por el NC) encendida y K1 (por el NA) apagada; accionado, al revés; soltar vuelve", () => {
    const d = new Doble(circuito(COMPS, NODOS));
    expect([d.polos, d.encendido("h"), d.encendido("k")]).toEqual([[true, false], true, false]);
    d.pulsar("s");
    expect([d.polos, d.encendido("h"), d.encendido("k")]).toEqual([[false, true], false, true]);
    d.soltar("s");
    expect([d.polos, d.encendido("h"), d.encendido("k")]).toEqual([[true, false], true, false]);
    expect(d.s.avisos).toEqual([]);
  });

  it("con las salidas al revés (14 a H1, 12 a K1): en reposo K1, accionado H1", () => {
    const d = new Doble(circuito(COMPS, [["l:L", "s:11"], ["s:14", "h:X1"], ["s:12", "k:A1"], ["h:X2", "n:N", "k:A2"]]));
    expect([d.encendido("h"), d.encendido("k")]).toEqual([false, true]);
    d.pulsar("s");
    expect([d.encendido("h"), d.encendido("k")]).toEqual([true, false]);
  });

  it("con el 12 sin cablear, el 11-14 conmuta igual (el 12 suelto es su propia red)", () => {
    const d = new Doble(circuito(COMPS, [["l:L", "s:11"], ["s:14", "k:A1"], ["h:X1", "h:X2"], ["n:N", "k:A2"]]));
    expect([d.polos, d.encendido("k")]).toEqual([[true, false], false]);
    d.pulsar("s");
    expect([d.polos, d.encendido("k")]).toEqual([[false, true], true]);
  });

  it("nunca los dos polos a la vez ni ninguno, al pulsar y soltar varias veces", () => {
    const d = new Doble(circuito(COMPS, NODOS));
    for (let i = 0; i < 4; i++) {
      (i % 2 === 0 ? d.pulsar("s") : d.soltar("s"));
      expect(d.polos.filter(Boolean)).toHaveLength(1);
    }
  });
});
