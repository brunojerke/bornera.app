// Motor trifásico como carga (T43; docs/plan-T43.md, D-6b-2 A, D-6b-12 A,
// D-6b-13 A): gira con tres fases distintas, el sentido por la paridad del
// orden natural (par: horario), «Falta de fase en M1» con 1 o 2 fases (en cada
// paso a falta, ajuste 1), el de 6 bornes solo en estrella o en triángulo, y
// sin «Cortocircuito» ni «Cargas en serie» falsas.
import { describe, expect, it } from "vitest";
import { inversionPotencia } from "../circuitos/inversionPotencia";
import { serializar } from "../io";
import type { Cable, Componente, Hoja } from "../model/documento";
import { buscarSimbolo, SIMBOLOS } from "../symbols";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, type Giro, type Simulacion } from "./motor";
import { BORNES_MOTOR } from "./netlist";

// ── Ayudas ────────────────────────────────────────────────────────────────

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

function entrar(h: Hoja): Simulacion {
  const e = entrarSimulacion(h);
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

/** Giro del motor `comp`. */
function giro(s: Simulacion, comp: string): Giro {
  const i = s.netlist.motores.findIndex((m) => m.comp === comp);
  if (i < 0) throw new Error(`Sin motor ${comp}`);
  return s.giros[i]!;
}

const textos = (avisos: Simulacion["avisos"]) => avisos.map(textoAvisoSim);

/** La trifásica `t` y el motor de 3 bornes `m` (M1): `fases[k]` va a U, V y W ("" deja el borne suelto). */
function directo(fases: readonly string[], extra: [string, string, string?][] = []): Hoja {
  const nodos = fases.flatMap((f, k) => (f === "" ? [] : [[f.includes(":") ? f : `t:${f}`, `m:${"UVW"[k]}`]]));
  return circuito([["t", "fuente.trifasica_n"], ["m", "motor.trifasico", "M1"], ...extra], nodos);
}

/** El de 6 bornes `m` (M1) con U1, V1 y W1 en `fases` y los puentes dados (pares de bornes del motor). */
function seis(fases: readonly string[], puentes: [string, string][]): Hoja {
  const nodos = [...fases.map((f, k) => [`t:${f}`, `m:${"UVW"[k]}1`]), ...puentes.map(([a, b]) => [`m:${a}`, `m:${b}`])];
  return circuito(
    [
      ["t", "fuente.trifasica"],
      ["m", "motor.estrella_triangulo", "M1"],
    ],
    nodos,
  );
}

const ESTRELLA: [string, string][] = [
  ["U2", "V2"],
  ["V2", "W2"],
];
const TRIANGULO: [string, string][] = [
  ["U1", "W2"],
  ["V1", "U2"],
  ["W1", "V2"],
];

const PARES = [
  ["L1", "L2", "L3"],
  ["L2", "L3", "L1"],
  ["L3", "L1", "L2"],
];
const IMPARES = [
  ["L2", "L1", "L3"],
  ["L3", "L2", "L1"],
  ["L1", "L3", "L2"],
];

// ── Sentido ───────────────────────────────────────────────────────────────

describe("motor trifásico: sentido por la paridad (D-6b-12 A)", () => {
  it.each(PARES)("U V W = %s %s %s (par): horario, sin avisos", (...fases) => {
    const s = entrar(directo(fases));
    expect([giro(s, "m"), s.detenida, s.avisos]).toEqual([1, null, []]);
  });

  it.each(IMPARES)("U V W = %s %s %s (impar): antihorario, sin avisos", (...fases) => {
    const s = entrar(directo(fases));
    expect([giro(s, "m"), s.detenida, s.avisos]).toEqual([-1, null, []]);
  });

  it("los bornes de la tabla son los de cada motor, en su orden: U, V, W y en el de 6, U2, V2, W2 después", () => {
    expect(Object.keys(BORNES_MOTOR).sort()).toEqual(["motor.estrella_triangulo", "motor.trifasico"]);
    for (const [tipo, bornes] of Object.entries(BORNES_MOTOR)) expect(buscarSimbolo(tipo)!.bornes.map((b) => b.nombre).sort()).toEqual([...bornes].sort());
    expect(BORNES_MOTOR["motor.estrella_triangulo"]).toEqual(["U1", "V1", "W1", "U2", "V2", "W2"]);
  });
});

// ── Una carga: ni corto ni «cargas en serie» (riesgo §5) ─────────────────

describe("motor trifásico: carga entre fases, sin «Cortocircuito» ni «Cargas en serie»", () => {
  it("M1 de 3 bornes en L1, L2 y L3: no une las fases", () => {
    const s = entrar(directo(["L1", "L2", "L3"]));
    expect([s.detenida, s.netlist.enCorto, s.avisos]).toEqual([null, [], []]);
  });

  it("estrella con el centro flotante (U2, V2 y W2 sin potencial, solo el motor): sin «Cargas en serie»", () => {
    const s = entrar(seis(["L1", "L2", "L3"], ESTRELLA));
    expect([giro(s, "m"), s.detenida, s.avisos]).toEqual([1, null, []]);
  });

  it("triángulo (U1-W2, V1-U2, W1-V2) en L1, L2 y L3: sin corto", () => {
    const s = entrar(seis(["L1", "L2", "L3"], TRIANGULO));
    expect([giro(s, "m"), s.detenida, s.netlist.enCorto, s.avisos]).toEqual([1, null, [], []]);
  });

  it("dos motores en paralelo, uno en cada sentido: los dos giran, sin avisos", () => {
    const h = circuito(
      [
        ["t", "fuente.trifasica"],
        ["m", "motor.trifasico", "M1"],
        ["m2", "motor.trifasico", "M2"],
      ],
      [
        ["t:L1", "m:U", "m2:W"],
        ["t:L2", "m:V", "m2:V"],
        ["t:L3", "m:W", "m2:U"],
      ],
    );
    const s = entrar(h);
    expect([giro(s, "m"), giro(s, "m2"), s.detenida, s.avisos]).toEqual([1, -1, null, []]);
  });

  it("dos de 6 en estrella con los centros unidos entre sí: sin «Cargas en serie»", () => {
    const h = circuito(
      [
        ["t", "fuente.trifasica"],
        ["m", "motor.estrella_triangulo", "M1"],
        ["m2", "motor.estrella_triangulo", "M2"],
      ],
      [
        ["t:L1", "m:U1", "m2:U1"],
        ["t:L2", "m:V1", "m2:V1"],
        ["t:L3", "m:W1", "m2:W1"],
        ["m:U2", "m:V2", "m:W2", "m2:U2", "m2:V2", "m2:W2"],
      ],
    );
    const s = entrar(h);
    expect([giro(s, "m"), giro(s, "m2"), s.detenida, s.avisos]).toEqual([1, 1, null, []]);
  });

  it("el motor no es carga ni contacto de la netlist: va aparte, con la red de cada borne (sin cable, una propia)", () => {
    const s = entrar(directo(["L1", "", "L3"]));
    expect(s.netlist.cargas).toEqual([]);
    expect(s.netlist.contactos).toEqual([]);
    const m = s.netlist.motores[0]!;
    expect([m.comp, m.etiqueta]).toEqual(["m", "M1"]);
    expect(m.redes.map((r) => s.netlist.redes[r]!.bornes.filter((b) => b.comp === "m").map((b) => b.borne))).toEqual([["U"], ["V"], ["W"]]);
    expect(s.netlist.redes[m.redes[1]!]!).toMatchObject({ bornes: [{ comp: "m", borne: "V" }], potenciales: [] });
  });
});

// ── Falta de fase ─────────────────────────────────────────────────────────

describe("motor trifásico: falta de fase", () => {
  it.each([
    ["1 fase (L1)", ["L1", "", ""]],
    ["2 fases (L1 y L2)", ["L1", "L2", ""]],
    ["L1, L1 y L2", ["L1", "L1", "L2"]],
    ["L1, L1 y L1", ["L1", "L1", "L1"]],
    ["L1, L2 y N (el neutro no es fase; ajuste 2)", ["L1", "L2", "N"]],
  ])("%s: quieto y «Falta de fase en M1»", (_, fases) => {
    const s = entrar(directo(fases));
    expect([giro(s, "m"), s.detenida]).toEqual([0, null]);
    expect(textos(s.avisos)).toEqual(["Falta de fase en M1"]);
  });

  it.each([
    ["sin cables", ["", "", ""]],
    ["solo el neutro", ["N", "N", "N"]],
    ["el neutro en U", ["N", "", ""]],
  ])("%s: quieto y sin aviso", (_, fases) => {
    const s = entrar(directo(fases));
    expect([giro(s, "m"), s.detenida, s.avisos]).toEqual([0, null, []]);
  });

  it("sin etiqueta: «Falta de fase en un motor sin etiqueta»", () => {
    const h = circuito(
      [
        ["t", "fuente.trifasica"],
        ["m", "motor.trifasico", ""],
      ],
      [["t:L1", "m:U"]],
    );
    expect(textos(entrar(h).avisos)).toEqual(["Falta de fase en un motor sin etiqueta"]);
  });

  it("perder, recuperar y volver a perder una fase: dos avisos, uno en cada paso a falta (ajuste 1)", () => {
    // W de L3 por el NC de S1: apretado, W pierde L3.
    let s = entrar(conNC());
    expect([giro(s, "m"), s.avisos]).toEqual([1, []]);
    s = pulsar(s, "s");
    expect(giro(s, "m")).toBe(0);
    expect(textos(s.nuevos)).toEqual(["Falta de fase en M1"]);
    s = soltar(s, "s");
    expect([giro(s, "m"), s.nuevos]).toEqual([1, []]);
    s = pulsar(s, "s");
    expect(textos(s.nuevos)).toEqual(["Falta de fase en M1"]);
    expect(textos(s.avisos)).toEqual(["Falta de fase en M1", "Falta de fase en M1"]);
  });

  it("si la falta sigue de un paso al otro, no vuelve a avisar", () => {
    let s = entrar(conNC(["L1", "", "s:12"]));
    expect(textos(s.nuevos)).toEqual(["Falta de fase en M1"]);
    s = pulsar(s, "s");
    expect([giro(s, "m"), s.nuevos]).toEqual([0, []]);
    s = soltar(s, "s");
    expect([giro(s, "m"), s.nuevos]).toEqual([0, []]);
  });
});

/** U y V directos y W de L3 por el NC de S1 (`s`), como en `directo`. */
function conNC(fases: readonly string[] = ["L1", "L2", "s:12"]): Hoja {
  const h = directo(fases, [["s", "pulsador.nc", "S1"]]);
  h.cables.push({ id: "wnc", desde: { tipo: "borne", comp: "t", borne: "L3" }, hasta: { tipo: "borne", comp: "s", borne: "11" }, codos: [] });
  return h;
}

// ── 6 bornes ──────────────────────────────────────────────────────────────

describe("motor de 6 bornes: estrella o triángulo (D-6b-13 A)", () => {
  it.each([...PARES.map((f) => [f, 1] as const), ...IMPARES.map((f) => [f, -1] as const)])("U1 V1 W1 = %j: estrella y triángulo, el mismo sentido (%i)", (fases, sentido) => {
    expect(giro(entrar(seis(fases, ESTRELLA)), "m")).toBe(sentido);
    expect(giro(entrar(seis(fases, TRIANGULO)), "m")).toBe(sentido);
  });

  it.each([
    ["sin puentes", []],
    ["estrella con 1 de 2 puentes (U2-V2)", [ESTRELLA[0]!]],
    ["triángulo con 2 de 3 puentes", TRIANGULO.slice(0, 2)],
    ["un solo puente (U2-W2)", [["U2", "W2"]]],
  ] as [string, [string, string][]][])("%s, con L1, L2 y L3: quieto y sin aviso", (_, puentes) => {
    const s = entrar(seis(["L1", "L2", "L3"], puentes));
    expect([giro(s, "m"), s.detenida, s.avisos]).toEqual([0, null, []]);
  });

  it("en estrella con 2 fases: «Falta de fase en M1»", () => {
    const h = seis(["L1", "L2", "L3"], ESTRELLA);
    h.cables = h.cables.filter((w) => !(w.desde.tipo === "borne" && w.desde.borne === "L3"));
    const s = entrar(h);
    expect([giro(s, "m"), textos(s.avisos)]).toEqual([0, ["Falta de fase en M1"]]);
  });

  it("arranque a mano con contactores: K1 línea, K2 estrella, K3 triángulo; pasa de estrella a triángulo con el mismo sentido", () => {
    const h = circuito(
      [
        ["t", "fuente.trifasica"],
        ["n", "fuente.neutro", "N"],
        ["s1", "pulsador.na", "S1"],
        ["s2", "pulsador.na", "S2"],
        ["s3", "pulsador.na", "S3"],
        ["b1", "contactor.bobina", "K1"],
        ["b2", "contactor.bobina", "K2"],
        ["b3", "contactor.bobina", "K3"],
        ["k1", "contactor.principal", "K1"],
        ["k2", "contactor.principal", "K2"],
        ["k3", "contactor.principal", "K3"],
        ["m", "motor.estrella_triangulo", "M1"],
      ],
      [
        // Mando: L1 → S → bobina → N.
        ["t:L1", "s1:13", "s2:13", "s3:13", "k1:1"],
        ["s1:14", "b1:A1"],
        ["s2:14", "b2:A1"],
        ["s3:14", "b3:A1"],
        ["b1:A2", "b2:A2", "b3:A2", "n:N"],
        // Línea: K1 lleva L1, L2 y L3 a U1, V1 y W1.
        ["t:L2", "k1:3"],
        ["t:L3", "k1:5"],
        ["k1:2", "m:U1", "k3:1"],
        ["k1:4", "m:V1", "k3:3"],
        ["k1:6", "m:W1", "k3:5"],
        // K2 une U2, V2 y W2; K3 lleva U1 a W2, V1 a U2 y W1 a V2.
        ["m:U2", "k2:1", "k3:4"],
        ["m:V2", "k2:3", "k3:6"],
        ["m:W2", "k2:5", "k3:2"],
        ["k2:2", "k2:4", "k2:6"],
      ],
    );
    let s = entrar(h);
    expect([giro(s, "m"), s.avisos]).toEqual([0, []]);
    s = pulsar(s, "s1");
    expect([giro(s, "m"), s.nuevos]).toEqual([0, []]); // sin puentes: quieto y mudo
    s = pulsar(s, "s2");
    expect([giro(s, "m"), s.nuevos]).toEqual([1, []]); // estrella
    s = soltar(s, "s2");
    expect([giro(s, "m"), s.nuevos]).toEqual([0, []]);
    s = pulsar(s, "s3");
    expect([giro(s, "m"), s.nuevos, s.detenida]).toEqual([1, [], null]); // triángulo, el mismo sentido
    s = pulsar(s, "s2");
    expect(s.detenida?.tipo).toBe("corto"); // estrella y triángulo a la vez: L1, L2 y L3 unidas
    expect(giro(s, "m")).toBe(0);
  });
});

// ── Circuito de referencia y motor de continua ────────────────────────────

describe("motor trifásico: inversión con potencia (T36)", () => {
  it("S1: horario (K1, L1 L2 L3); S0 lo para; S2: antihorario (K2, L3 L2 L1); el documento no cambia", () => {
    const { doc, comp } = inversionPotencia();
    const antes = serializar(doc);
    let s = entrar(doc.hojas[0]!);
    expect([giro(s, comp.m1), s.avisos]).toEqual([0, []]);
    s = soltar(pulsar(s, comp.s1), comp.s1);
    expect([giro(s, comp.m1), s.avisos]).toEqual([1, []]);
    s = soltar(pulsar(s, comp.s0), comp.s0);
    expect(giro(s, comp.m1)).toBe(0);
    s = soltar(pulsar(s, comp.s2), comp.s2);
    expect([giro(s, comp.m1), s.avisos]).toEqual([-1, []]);
    expect(serializar(doc)).toBe(antes);
  });
});

describe("motor de continua: como antes (ajuste 4)", () => {
  it("carga A1-A2 entre L1 y N: no es motor trifásico, sin giro ni aviso de fases; desde T51 no se enciende con alterna y avisa", () => {
    const h = circuito(
      [
        ["f", "fuente.fase", "L1"],
        ["n", "fuente.neutro", "N"],
        ["m", "motor.continua", "M1"],
      ],
      [
        ["f:L", "m:A1"],
        ["m:A2", "n:N"],
      ],
    );
    const s = entrar(h);
    expect(s.netlist.motores).toEqual([]);
    expect(s.giros).toEqual([]);
    expect(s.netlist.cargas.map((c) => [c.comp, c.bornes])).toEqual([["m", ["A1", "A2"]]]);
    // T51 (D-6c-2 A): es de continua; con la red (alterna), apagado y con aviso. Antes se encendía.
    expect([s.encendidas, s.avisos.map(textoAvisoSim)]).toEqual([[false], ["M1 es de continua: no anda con alterna"]]);
  });

  it("con un solo borne en la fase: apagado y sin aviso", () => {
    const h = circuito(
      [
        ["f", "fuente.fase", "L1"],
        ["m", "motor.continua", "M1"],
      ],
      [["f:L", "m:A1"]],
    );
    const s = entrar(h);
    expect([s.encendidas, s.avisos]).toEqual([[false], []]);
  });

  it("no tiene flecha de giro: solo los dos trifásicos la tienen", () => {
    expect(SIMBOLOS.filter((d) => d.primitivasGiro !== undefined).map((d) => d.tipo).sort()).toEqual(["motor.estrella_triangulo", "motor.trifasico"]);
  });
});
