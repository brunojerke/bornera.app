// Relés temporizadores en Simular, sin reloj (T55, docs/plan-T55.md; D-T55-3 A).
// S1 (13-14) da tensión a la bobina KT1; su 15 va a L, el 16 (NC) a H1 y el
// 18 (NA) a H2. En reposo conduce 15-16; con la bobina con tensión, 15-18;
// nunca los dos ni ninguno. Cada caso se compara con el cálculo lento.
// Entrar a Simular frena con un R2 de error (ajustes 2 y 3); el texto de la
// barra, en src/editor/kt.test.ts.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, pulsar, soltar, type Simulacion } from "./motor";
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
  /** Lo que conduce cada polo del 15-16-18: [15-16, 15-18]. */
  get polos(): boolean[] {
    return this.s.netlist.contactos.flatMap((c, i) => (c.comp === "c" ? [this.s.conducen[i]!] : []));
  }
}

/** S1 → KT1 (del tipo `bobina`); su 15-16-18 (del tipo `contacto`): 15 a L, 16 a H1, 18 a H2. */
function kt(bobina: string, contacto: string, etiquetaContacto = "KT1"): Hoja {
  return circuito(
    [
      ["l", "fuente.fase", "L"],
      ["n", "fuente.neutro", "N"],
      ["s", "pulsador.na", "S1"],
      ["t", bobina, "KT1"],
      ["c", contacto, etiquetaContacto],
      ["h1", "senalizacion.lampara", "H1"],
      ["h2", "senalizacion.lampara", "H2"],
    ],
    [
      ["l:L", "s:13", "c:15"],
      ["s:14", "t:A1"],
      ["c:16", "h1:X1"],
      ["c:18", "h2:X1"],
      ["t:A2", "h1:X2", "h2:X2", "n:N"],
    ],
  );
}

const TIPOS = [
  ["a la conexión", "kt.bobina_conexion", "kt.conmutado_conexion"],
  ["a la desconexión", "kt.bobina_desconexion", "kt.conmutado_desconexion"],
] as const;

describe("KT en Simular, sin reloj (T55)", () => {
  it.each(TIPOS)("%s: la netlist, dos polos que comparten la red del 15, el 15-16 NC y el 15-18 NA, que siguen a la bobina", (_, bobina, contacto) => {
    const n = armarNetlist(kt(bobina, contacto));
    const polos = n.contactos.filter((c) => c.comp === "c");
    expect(polos.map((c) => [c.polo, c.bornes, c.na, c.accionamiento])).toEqual([
      [0, ["15", "16"], false, "bobina"],
      [1, ["15", "18"], true, "bobina"],
    ]);
    expect(polos[0]!.a).toBe(polos[1]!.a);
  });

  // D-T55-3 A: sin reloj, el KT conmuta sin demora (como un relé instantáneo, tiempo 0).
  // **T56 cambia este test**: a la conexión, el 15-18 cierra T después de dar tensión;
  // a la desconexión, vuelve al 15-16 T después de quitarla.
  it.each(TIPOS)("%s, sin reloj (T56 lo cambia): reposo 15-16 (H1); con tensión en A1-A2, 15-18 (H2) en el acto; soltar vuelve en el acto", (_, bobina, contacto) => {
    const d = new Doble(kt(bobina, contacto));
    expect([d.polos, d.encendido("h1"), d.encendido("h2"), d.encendido("t")]).toEqual([[true, false], true, false, false]);
    d.pulsar("s");
    expect([d.polos, d.encendido("h1"), d.encendido("h2"), d.encendido("t")]).toEqual([[false, true], false, true, true]);
    d.soltar("s");
    expect([d.polos, d.encendido("h1"), d.encendido("h2"), d.encendido("t")]).toEqual([[true, false], true, false, false]);
    expect(d.s.avisos).toEqual([]);
  });

  it.each(TIPOS)("%s: nunca los dos polos a la vez ni ninguno, al pulsar y soltar varias veces", (_, bobina, contacto) => {
    const d = new Doble(kt(bobina, contacto));
    for (let i = 0; i < 4; i++) {
      (i % 2 === 0 ? d.pulsar("s") : d.soltar("s"));
      expect(d.polos.filter(Boolean)).toHaveLength(1);
    }
  });

  it("sin etiqueta, el 15-16-18 queda en reposo (como un auxiliar sin bobina)", () => {
    const d = new Doble(kt("kt.bobina_conexion", "kt.conmutado_conexion", ""));
    d.pulsar("s");
    expect([d.polos, d.encendido("h1"), d.encendido("h2")]).toEqual([[true, false], true, false]);
  });

  it("no entra con un contacto de otro tipo (R2, error)", () => {
    const e = entrarSimulacion(kt("kt.bobina_desconexion", "kt.conmutado_conexion"));
    expect(e.ok).toBe(false);
    if (e.ok) return;
    expect(e.errores.map((a) => [a.regla, a.severidad, a.id])).toEqual([["R2", "error", "c"]]);
  });

  it("no entra con un 13-14 en un KT, ni con dos 15-16-18 de la misma etiqueta; un 15-16-18 sin bobina, sí (aviso)", () => {
    const conAuxiliar = kt("kt.bobina_conexion", "contactor.auxiliar_na");
    conAuxiliar.cables = conAuxiliar.cables.filter((w) => w.desde.tipo !== "borne" || w.desde.comp !== "c");
    expect(entrarSimulacion(conAuxiliar).ok).toBe(false);
    const dos = kt("kt.bobina_conexion", "kt.conmutado_conexion");
    dos.componentes.push({ ...dos.componentes.find((c) => c.id === "c")!, id: "c2" });
    const e = entrarSimulacion(dos);
    expect(e.ok ? [] : e.errores.map((a) => a.id)).toEqual(["c", "c2"]);
    const suelto = kt("kt.bobina_conexion", "kt.conmutado_conexion", "KT9");
    expect(entrarSimulacion(suelto).ok).toBe(true);
  });
});
