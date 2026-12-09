// Corriente (T51, fase 6c; D-6c-2 A, D-T51-1 A; docs/plan-T51.md). La red, el
// mono, el variac y el trifásico dan alterna; la G de continua, la variable y
// la conmutada, continua. El PNP y el motor de continua aceptan continua; la
// entrada del mono y del variac, alterna; bobinas, lámparas, bocina,
// electroválvulas y la entrada de la conmutada, las dos. A una carga le llega
// la corriente del sistema de cada fase de sus bornes (el neutro no aporta):
// si no la acepta, no enciende y avisa en cada paso a ese estado.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, iniciar, paso, pulsar, soltar, textoAvisoSim, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";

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

const encendido = (s: Simulacion, comp: string) => s.encendidas[s.netlist.cargas.findIndex((k) => k.comp === comp)] === true;
const avisos = (s: Simulacion) => s.avisos.map(textoAvisoSim);

// La red (L1 y N), G1 de continua, G2 conmutada y T1 mono, las dos con la entrada en L1-N.
const FUENTES: [string, string, string?][] = [
  ["l", "fuente.fase", "L1"],
  ["n", "fuente.neutro", "N"],
  ["g1", "fuente.continua", "G1"],
  ["g2", "fuente.conmutada", "G2"],
  ["t1", "transformador.monofasico", "T1"],
];
const ENTRADAS = [
  ["l:L", "g2:L", "t1:1U1"],
  ["n:N", "g2:N", "t1:1U2"],
];
const con = (comps: [string, string, string?][], nodos: string[][]) => circuito([...FUENTES, ...comps], [...ENTRADAS, ...nodos]);

describe("corriente: cada carga con la suya (D-6c-2 A)", () => {
  it("M de continua en T1: no gira (apagado) y avisa; en G1, gira sin avisos", () => {
    const s = entrar(
      con(
        [["m1", "motor.continua", "M1"], ["m2", "motor.continua", "M2"]],
        [["t1:2U1", "m1:A1"], ["t1:2U2", "m1:A2"], ["g1:L+", "m2:A1"], ["g1:M", "m2:A2"]],
      ),
    );
    expect([encendido(s, "m1"), encendido(s, "m2")]).toEqual([false, true]);
    expect(avisos(s)).toEqual(["M1 es de continua: no anda con alterna"]);
  });

  it("PNP B1 en G2 conmutada: enciende; B2 en T1: no enciende y avisa", () => {
    const s = entrar(
      con(
        [["b1", "sensor.inductivo", "B1"], ["b2", "sensor.inductivo", "B2"]],
        [["g2:+V", "b1:BN"], ["g2:-V", "b1:BU"], ["t1:2U1", "b2:BN"], ["t1:2U2", "b2:BU"]],
      ),
    );
    expect([encendido(s, "b1"), encendido(s, "b2")]).toEqual([true, false]);
    expect(avisos(s)).toEqual(["B2 es de continua: no anda con alterna"]);
  });

  it("lámpara, bobina y electroválvula andan con las dos: en G1 y en T1", () => {
    const comps: [string, string, string?][] = [
      ["h1", "senalizacion.lampara", "H1"],
      ["h2", "senalizacion.lampara", "H2"],
      ["k1", "contactor.bobina", "K1"],
      ["k2", "contactor.bobina", "K2"],
      ["y1", "valvula.monoestable", "Y1"],
    ];
    const s = entrar(
      con(comps, [
        ["g1:L+", "h1:X1", "k1:A1", "y1:A1"],
        ["g1:M", "h1:X2", "k1:A2", "y1:A2"],
        ["t1:2U1", "h2:X1", "k2:A1"],
        ["t1:2U2", "h2:X2", "k2:A2"],
      ]),
    );
    expect(["h1", "h2", "k1", "k2", "y1"].map((c) => encendido(s, c))).toEqual([true, true, true, true, true]);
    expect(s.tension).toEqual([true, true]);
    expect(avisos(s)).toEqual([]);
  });

  it("un mono con la entrada en G1: no enciende, su secundario queda sin tensión y avisa; su lámpara, apagada", () => {
    const s = entrar(
      con(
        [["t2", "transformador.monofasico", "T2"], ["h", "senalizacion.lampara", "H1"]],
        [["g1:L+", "t2:1U1"], ["g1:M", "t2:1U2"], ["t2:2U1", "h:X1"], ["t2:2U2", "h:X2"]],
      ),
    );
    expect([encendido(s, "t2"), encendido(s, "h")]).toEqual([false, false]);
    expect(s.potencialDeRed[s.netlist.redDeBorne.get("t2")!.get("2U1")!]).toBeNull();
    expect(avisos(s)).toEqual(["T2 es de alterna: no anda con continua"]);
  });

  it("los textos: sin etiqueta, «Una carga sin etiqueta»; con las dos, «alterna y continua»", () => {
    expect(textoAvisoSim({ tipo: "corriente", comp: "b", etiqueta: "", acepta: "continua", llega: "alterna" })).toBe("Una carga sin etiqueta es de continua: no anda con alterna");
    expect(textoAvisoSim({ tipo: "corriente", comp: "b", etiqueta: "B1", acepta: "continua", llega: "mixta" })).toBe("B1 es de continua: no anda con alterna y continua");
  });
});

describe("corriente: G unida a la red (D-T51-1 A, por fase)", () => {
  // M de G1 unido a N: las cuatro cargas entre L+, L1, M y N.
  const UNIDA: [string, string, string?][] = [
    ["b1", "sensor.inductivo", "B1"],
    ["h1", "senalizacion.lampara", "H1"],
    ["b2", "sensor.inductivo", "B2"],
    ["b3", "sensor.inductivo", "B3"],
  ];
  const NODOS = [
    ["g1:M", "n:N"],
    ["g1:L+", "b1:BN", "b3:BN"],
    ["n:N", "b1:BU"],
    ["l:L", "h1:X1", "b2:BN", "b3:BU"],
    ["g1:M", "h1:X2", "b2:BU"],
  ];

  it("M a N: L+–N es continua (B1 enciende); L1–M, alterna (H1 enciende, B2 no); L+–L1, las dos (B3 no)", () => {
    const s = entrar(con(UNIDA, NODOS));
    expect(s.detenida).toBeNull();
    expect(["b1", "h1", "b2", "b3"].map((c) => encendido(s, c))).toEqual([true, true, false, false]);
    expect(avisos(s)).toEqual(["B2 es de continua: no anda con alterna", "B3 es de continua: no anda con alterna y continua"]);
  });

  it("límite (contra de A): L+ con L1 por S1, el grupo toma G1.L+ (el menor): B1 entre L1 y N enciende y T1 (L1-N) se apaga, como con continua", () => {
    const h = con(
      [["s", "pulsador.na", "S1"], ["b1", "sensor.inductivo", "B1"]],
      [["g1:L+", "s:13"], ["l:L", "s:14", "b1:BN"], ["n:N", "b1:BU"]],
    );
    let s = entrar(h);
    expect([encendido(s, "b1"), avisos(s)]).toEqual([false, ["B1 es de continua: no anda con alterna"]]);
    s = pulsar(s, "s");
    const l1 = s.netlist.redDeBorne.get("l")!.get("L")!;
    expect(s.netlist.potenciales[s.potencialDeRed[l1]!]!.nombre).toBe("G1.L+");
    expect([encendido(s, "b1"), encendido(s, "t1"), s.nuevos.map(textoAvisoSim)]).toEqual([true, false, ["T1 es de alterna: no anda con continua"]]);
  });
});

describe("corriente: avisos", () => {
  it("con falta de fase a la vez (T3 trifásico desde G1), solo «Falta de fase» (ajuste 3)", () => {
    const s = entrar(
      con(
        [["t3", "transformador.trifasico", "T3"]],
        [["g1:L+", "t3:1U"], ["g1:M", "t3:1V"], ["l:L", "t3:1W"]],
      ),
    );
    expect(avisos(s)).toEqual(["Falta de fase en T3"]);
    expect(s.alimentados).toEqual([false]);
  });

  it("en cada paso a ese estado: pulsar S1 avisa; seguir, no; soltar y volver a pulsar, otra vez", () => {
    const h = con(
      [["s", "pulsador.na", "S1"], ["b1", "sensor.inductivo", "B1"]],
      [["t1:2U1", "s:13"], ["s:14", "b1:BN"], ["t1:2U2", "b1:BU"]],
    );
    let s = entrar(h);
    expect(s.avisos).toEqual([]);
    s = pulsar(s, "s");
    expect(s.nuevos.map(textoAvisoSim)).toEqual(["B1 es de continua: no anda con alterna"]);
    s = soltar(s, "s");
    expect(s.nuevos).toEqual([]);
    s = pulsar(s, "s");
    expect(s.nuevos.map(textoAvisoSim)).toEqual(["B1 es de continua: no anda con alterna"]);
    expect(s.avisos).toHaveLength(2);
  });

  it("en Pausa, con K1 esperando no avisa; el paso que lleva la alterna al PNP, sí", () => {
    const h = con(
      [["s", "pulsador.na", "S1"], ["k", "contactor.bobina", "K1"], ["ka", "contactor.auxiliar_na", "K1"], ["b1", "sensor.inductivo", "B1"]],
      [["l:L", "s:13"], ["s:14", "k:A1"], ["n:N", "k:A2"], ["t1:2U1", "ka:13"], ["ka:14", "b1:BN"], ["t1:2U2", "b1:BU"]],
    );
    let s = iniciar(armarNetlist(h), { pausada: true });
    s = pulsar(s, "s");
    expect([s.enCurso !== null, s.nuevos]).toEqual([true, []]);
    s = paso(s);
    expect(s.enCurso).toBeNull();
    expect(s.nuevos.map(textoAvisoSim)).toEqual(["B1 es de continua: no anda con alterna"]);
  });
});

describe("solo las que pueden rechazar (Y2 de T51): `netlist.rechazan`", () => {
  it("la netlist lista, en orden, las cargas que no aceptan las dos: la entrada de T1, el PNP y el motor de continua", () => {
    const n = armarNetlist(
      con(
        [["h", "senalizacion.lampara", "H1"], ["b1", "sensor.inductivo", "B1"], ["k", "contactor.bobina", "K1"], ["m1", "motor.continua", "M1"]],
        [["g1:L+", "h:X1", "b1:BN", "k:A1", "m1:A1"], ["g1:M", "h:X2", "b1:BU", "k:A2", "m1:A2"]],
      ),
    );
    expect(n.rechazan.map((i) => n.cargas[i]!.comp)).toEqual(["t1", "b1", "m1"]);
    expect([...n.rechazan].sort((a, b) => a - b)).toEqual(n.rechazan);
  });

  it("una bobina que rechaza (acepta forzado en la netlist): no recibe tensión y avisa", () => {
    const n = armarNetlist(con([["k", "contactor.bobina", "K1"]], [["g1:L+", "k:A1"], ["g1:M", "k:A2"]]));
    const i = n.cargas.findIndex((k) => k.comp === "k");
    n.acepta[i] = 2;
    n.rechazan = [...n.rechazan, i].sort((a, b) => a - b);
    const s = iniciar(n);
    expect([encendido(s, "k"), s.tension[0]]).toEqual([false, false]);
    expect(avisos(s)).toEqual(["K1 es de alterna: no anda con continua"]);
  });
});
