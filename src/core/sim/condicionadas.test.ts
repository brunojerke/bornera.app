// Salidas condicionadas (T50, fase 6c; D-6c-7 A, D-T50-1 A; docs/plan-T50.md).
// La salida de la conmutada y de los trafos tiene tensión solo con su entrada:
// la carga de la entrada encendida (dos potenciales distintos de un mismo
// sistema con tensión, uno fase) o, en el trifásico, las tres fases de un
// sistema en el primario, que cuenta como un motor (alimentado, falta de
// fase). El secundario trifásico sigue la secuencia del primario: con dos
// fases cruzadas, al revés; en cadena, se multiplican.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { diagnosticoSistemas, entrarSimulacion, pulsar, soltar, textoAvisoSim, type Simulacion } from "./motor";

const MONO = "transformador.monofasico";
const TRIFASICO = "transformador.trifasico";
const LAMPARA = "senalizacion.lampara";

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

function entrar(h: Hoja): Simulacion {
  const e = entrarSimulacion(h);
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

// Reloj e informe sin la librería DOM (src/core se chequea sin ella), como en hojas-azar.test.ts.
const global = globalThis as { performance?: { now(): number }; console?: { info(...x: unknown[]): void } };
const ahora = () => global.performance?.now() ?? 0;
const informar = (texto: string) => global.console?.info(texto);

const encendido = (s: Simulacion, comp: string) => s.encendidas[s.netlist.cargas.findIndex((k) => k.comp === comp)] === true;
const giro = (s: Simulacion, comp: string) => s.giros[s.netlist.motores.findIndex((m) => m.comp === comp)];
const alimentado = (s: Simulacion, comp: string) => s.alimentados[s.netlist.primarios.findIndex((p) => p.comp === comp)];
const avisos = (s: Simulacion) => s.avisos.map(textoAvisoSim);

// La red trifásica con neutro; T2 con el primario en L1, L2 y L3, en ese orden o con L2 y L3 cruzadas.
const RED: [string, string, string?][] = [["t", "fuente.trifasica_n"], ["t2", TRIFASICO, "T2"]];
const DIRECTO = [["t:L1", "t2:1U"], ["t:L2", "t2:1V"], ["t:L3", "t2:1W"]];
const CRUZADO = [["t:L1", "t2:1U"], ["t:L3", "t2:1V"], ["t:L2", "t2:1W"]];
const M_EN_T2 = [["t2:2U", "m:U"], ["t2:2V", "m:V"], ["t2:2W", "m:W"]];

describe("primario trifásico: carga como un motor, y el secundario sigue su secuencia (D-6c-7)", () => {
  const comps: [string, string, string?][] = [...RED, ["m", "motor.trifasico", "M1"]];

  it("primario en L1, L2 y L3: alimentado y M1 gira horario; con L2 y L3 cruzadas, antihorario", () => {
    const s = entrar(circuito(comps, [...DIRECTO, ...M_EN_T2]));
    expect(alimentado(s, "t2")).toBe(true);
    expect(giro(s, "m")).toBe(1);
    const x = entrar(circuito(comps, [...CRUZADO, ...M_EN_T2]));
    expect(alimentado(x, "t2")).toBe(true);
    expect(giro(x, "m")).toBe(-1);
  });

  it("sin primario: no alimentado, el secundario sin potencial y M1 quieto, sin aviso", () => {
    const s = entrar(circuito(comps, M_EN_T2));
    expect(alimentado(s, "t2")).toBe(false);
    expect(giro(s, "m")).toBe(0);
    expect(s.potencialDeRed[s.netlist.redDeBorne.get("t2")!.get("2U")!]).toBeNull();
    expect(avisos(s)).toEqual([]);
  });

  it("con una fase de menos: «Falta de fase en T2», no alimentado y M1 quieto; sin etiqueta, «un trafo sin etiqueta»", () => {
    const s = entrar(circuito(comps, [["t:L1", "t2:1U"], ["t:L2", "t2:1V"], ...M_EN_T2]));
    expect(alimentado(s, "t2")).toBe(false);
    expect(giro(s, "m")).toBe(0);
    expect(avisos(s)).toEqual(["Falta de fase en T2"]);
    expect(textoAvisoSim({ tipo: "falta_fase", comp: "t2", etiqueta: "", trafo: true })).toBe("Falta de fase en un trafo sin etiqueta");
  });

  it("en cadena se multiplican: T2 cruzado y T3 cruzado, horario; T2 cruzado y T3 directo, antihorario", () => {
    const cadena: [string, string, string?][] = [...RED, ["t3", TRIFASICO, "T3"], ["m", "motor.trifasico", "M1"]];
    const m = [["t3:2U", "m:U"], ["t3:2V", "m:V"], ["t3:2W", "m:W"]];
    const cruzado3 = [["t2:2U", "t3:1U"], ["t2:2W", "t3:1V"], ["t2:2V", "t3:1W"]];
    const directo3 = [["t2:2U", "t3:1U"], ["t2:2V", "t3:1V"], ["t2:2W", "t3:1W"]];
    expect(giro(entrar(circuito(cadena, [...CRUZADO, ...cruzado3, ...m])), "m")).toBe(1);
    expect(giro(entrar(circuito(cadena, [...CRUZADO, ...directo3, ...m])), "m")).toBe(-1);
    expect(giro(entrar(circuito(cadena, [...DIRECTO, ...directo3, ...m])), "m")).toBe(1);
  });

  it("el relé de fases en el secundario de T2 acciona con el primario directo; cruzado, no", () => {
    const rel: [string, string, string?][] = [...RED, ["f", "rele.fases", "F3"]];
    const enT2 = [["t2:2U", "f:L1"], ["t2:2V", "f:L2"], ["t2:2W", "f:L3"]];
    expect(entrar(circuito(rel, [...DIRECTO, ...enT2])).fases).toEqual([true]);
    expect(entrar(circuito(rel, [...CRUZADO, ...enT2])).fases).toEqual([false]);
  });

  it("fase-fase: L1 unida a 2U de T2 y T3 en 2U, 2V y 2W: T3 con falta (fases de dos sistemas), por pasadas", () => {
    const comps3: [string, string, string?][] = [...RED, ["t3", TRIFASICO, "T3"]];
    const antes = diagnosticoSistemas.pasadas;
    const s = entrar(circuito(comps3, [...DIRECTO, ["t:L1", "t2:2U", "t3:1U"], ["t2:2V", "t3:1V"], ["t2:2W", "t3:1W"]]));
    expect(alimentado(s, "t2")).toBe(true);
    expect(alimentado(s, "t3")).toBe(false);
    expect(avisos(s)).toEqual(["Falta de fase en T3"]);
    expect(diagnosticoSistemas.pasadas).toBeGreaterThan(antes);
  });
});

describe("entrada encendida del mono, el variac y la conmutada (ajuste 2 de T50)", () => {
  const comps: [string, string, string?][] = [["l1", "fuente.fase", "L1"], ["l2", "fuente.fase", "L2"], ["n", "fuente.neutro", "N"], ["t1", MONO, "T1"], ["h1", LAMPARA, "H1"]];
  const salida = [["t1:2U1", "h1:X1"], ["t1:2U2", "h1:X2"]];

  it("L1-N y L1-L2 (dos potenciales distintos de la red, uno fase): H1 enciende", () => {
    expect(encendido(entrar(circuito(comps, [["l1:L", "t1:1U1"], ["n:N", "t1:1U2"], ...salida])), "h1")).toBe(true);
    expect(encendido(entrar(circuito(comps, [["l1:L", "t1:1U1"], ["l2:L", "t1:1U2"], ...salida])), "h1")).toBe(true);
  });

  it("los dos bornes en la misma fase (dos Fase L1): apagado", () => {
    const otra: [string, string, string?][] = [...comps, ["l1b", "fuente.fase", "L1"]];
    const s = entrar(circuito(otra, [["l1:L", "t1:1U1"], ["l1b:L", "t1:1U2"], ...salida]));
    expect(encendido(s, "t1")).toBe(false);
    expect(encendido(s, "h1")).toBe(false);
  });

  it("por un pulsador: H1 sigue al pulsador, por la cola y sin pasadas", () => {
    const conS: [string, string, string?][] = [...comps, ["s1", "pulsador.na", "S1"]];
    const h = circuito(conS, [["l1:L", "s1:13"], ["s1:14", "t1:1U1"], ["n:N", "t1:1U2"], ...salida]);
    let s = entrar(h);
    expect(encendido(s, "h1")).toBe(false);
    const antes = { ...diagnosticoSistemas };
    s = pulsar(s, "s1");
    expect(encendido(s, "h1")).toBe(true);
    expect(diagnosticoSistemas.encolados).toBeGreaterThan(antes.encolados);
    expect(diagnosticoSistemas.pasadas).toBe(antes.pasadas);
    s = soltar(s, "s1");
    expect(encendido(s, "h1")).toBe(false);
  });

  it("un corto en el secundario sin tensión no cuenta; con la entrada, sí", () => {
    const conS: [string, string, string?][] = [...comps, ["s1", "pulsador.na", "S1"], ["s2", "pulsador.na", "S2"]];
    const h = circuito(conS, [["l1:L", "s1:13"], ["s1:14", "t1:1U1"], ["n:N", "t1:1U2"], ["t1:2U1", "s2:13"], ["s2:14", "t1:2U2"]]);
    let s = entrar(h);
    s = pulsar(s, "s2");
    expect(s.detenida).toBeNull();
    s = pulsar(s, "s1");
    expect(s.detenida?.tipo).toBe("corto");
    expect(s.detenida?.tipo === "corto" && s.detenida.nombres).toEqual(["T1.2U1", "T1.2U2"]);
  });

  it("dos trafos que se alimentan entre sí, sin otra fuente: apagados", () => {
    const ciclo: [string, string, string?][] = [["t1", MONO, "T1"], ["t2", MONO, "T2"], ["h1", LAMPARA, "H1"]];
    const s = entrar(circuito(ciclo, [["t1:2U1", "t2:1U1", "h1:X1"], ["t1:2U2", "t2:1U2", "h1:X2"], ["t2:2U1", "t1:1U1"], ["t2:2U2", "t1:1U2"]]));
    expect(encendido(s, "h1")).toBe(false);
    expect(encendido(s, "t1")).toBe(false);
    expect(encendido(s, "t2")).toBe(false);
  });
});

describe("cadena de 50 trafos (ajuste 1 de T50)", () => {
  /** L-N → T1 → T2 → … → T50 → H1; con `pulsador`, la entrada de T1 por S1. */
  function cadena(pulsador: boolean): Hoja {
    const comps: [string, string, string?][] = [["l", "fuente.fase", "L"], ["n", "fuente.neutro", "N"], ["h1", LAMPARA, "H1"]];
    const nodos: string[][] = [pulsador ? ["l:L", "s1:13"] : ["l:L", "t1:1U1"], ["n:N", "t1:1U2"]];
    if (pulsador) {
      comps.push(["s1", "pulsador.na", "S1"]);
      nodos.push(["s1:14", "t1:1U1"]);
    }
    for (let i = 1; i <= 50; i++) {
      comps.push([`t${i}`, MONO, `T${i}`]);
      const sigue = i < 50 ? [`t${i + 1}:1U1`, `t${i + 1}:1U2`] : ["h1:X1", "h1:X2"];
      nodos.push([`t${i}:2U1`, sigue[0]!], [`t${i}:2U2`, sigue[1]!]);
    }
    return circuito(comps, nodos);
  }

  it("por cables: H1 enciende al entrar (la base, sin cola ni pasadas)", () => {
    const antes = { ...diagnosticoSistemas };
    const t0 = ahora();
    const s = entrar(cadena(false));
    const ms = ahora() - t0;
    expect(encendido(s, "h1")).toBe(true);
    expect(diagnosticoSistemas.pasadas).toBe(antes.pasadas);
    informar(`Cadena de 50 T por cables: entrar ${ms.toFixed(2)} ms, ${diagnosticoSistemas.encolados - antes.encolados} encolados, 0 pasadas`);
  });

  it("con S1 en la entrada de T1: H1 apagada; al pulsar, enciende por la cola (50 encendidos, sin pasadas)", () => {
    let s = entrar(cadena(true));
    expect(encendido(s, "h1")).toBe(false);
    const antes = { ...diagnosticoSistemas };
    const t0 = ahora();
    s = pulsar(s, "s1");
    const ms = ahora() - t0;
    expect(encendido(s, "h1")).toBe(true);
    expect(s.netlist.cargas.filter((k) => k.comp.startsWith("t")).every((k) => encendido(s, k.comp))).toBe(true);
    expect(diagnosticoSistemas.pasadas).toBe(antes.pasadas);
    const encolados = diagnosticoSistemas.encolados - antes.encolados;
    expect(encolados).toBeGreaterThanOrEqual(50);
    informar(`Cadena de 50 T con S1: pulsar ${ms.toFixed(2)} ms, ${encolados} encolados, 0 pasadas`);
  });
});
