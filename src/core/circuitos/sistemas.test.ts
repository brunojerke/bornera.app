// El circuito de los sistemas por fuente (§0 de docs/plan-fase6c.md; C1 de la
// fase 6c): se arma con W, abre sin avisos y simula como pide el §0. Las
// fallas (D-C1-1 B: fuera de la base) se suman acá sobre una copia de la hoja.
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../io";
import { validarHoja } from "../model/cables";
import type { Extremo, Hoja } from "../model/documento";
import { validar } from "../model/validaciones";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, tocar, type Simulacion } from "../sim/motor";
import { compararRedes } from "./compararRedes";
import { sistemas } from "./sistemas";

const { comp } = sistemas();

function entrar(hoja: Hoja = sistemas().doc.hojas[0]!): Simulacion {
  const e = entrarSimulacion(hoja);
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

/** Encendida alguna carga del componente. */
function encendido(s: Simulacion, id: string): boolean {
  const ks = s.netlist.cargas.flatMap((c, k) => (c.comp === id ? [k] : []));
  if (ks.length === 0) throw new Error(`Sin carga ${id}`);
  return ks.some((k) => s.encendidas[k]!);
}

/** K1, H1, T2 alimentado y el giro de M1. */
const foto = (s: Simulacion) => ({ k1: encendido(s, comp.k1Bobina), h1: encendido(s, comp.h1), t2: s.alimentados[0], m1: s.giros[0] });
const avisos = (s: Simulacion) => s.avisos.map(textoAvisoSim);

const REPOSO = { k1: false, h1: true, t2: true, m1: 0 };

/** Una copia de la hoja con más componentes (id, tipo, etiqueta) y cables («comp:borne»). */
function conMas(comps: [string, string, string][], cables: [string, string][]): Hoja {
  const hoja: Hoja = JSON.parse(JSON.stringify(sistemas().doc.hojas[0]!));
  for (const [i, [id, tipo, etiqueta]] of comps.entries()) hoja.componentes.push({ id, tipo, x: 60 + 10 * i, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
  const extremo = (t: string): Extremo => {
    const [c, borne] = t.split(":") as [string, string];
    return { tipo: "borne", comp: c, borne };
  };
  for (const [i, [a, b]] of cables.entries()) hoja.cables.push({ id: `x${i + 1}`, desde: extremo(a), hasta: extremo(b), codos: [] });
  return hoja;
}

/** Una copia sin los cables que llegan al borne `borne` de `id`. */
function sinCable(id: string, borne: string): Hoja {
  const hoja = conMas([], []);
  const antes = hoja.cables.length;
  hoja.cables = hoja.cables.filter((w) => ![w.desde, w.hasta].some((e) => e.tipo === "borne" && e.comp === id && e.borne === borne));
  if (hoja.cables.length !== antes - 1) throw new Error(`Se esperaba un cable en ${id}:${borne}.`);
  return hoja;
}

describe("sistemas: armado", () => {
  it("se arma con W; solo avisa R7 (el 2N de T2 y el PE de G2, sin usar) y la hoja es válida", () => {
    const hoja = sistemas().doc.hojas[0]!;
    expect(validar(hoja)).toEqual([
      { regla: "R7", severidad: "aviso", id: comp.t2, borne: "2N" },
      { regla: "R7", severidad: "aviso", id: comp.g2, borne: "PE" },
    ]);
    expect(validarHoja(hoja)).toEqual([]);
    expect(hoja.componentes).toHaveLength(12);
  });

  it("guardar y abrir: el mismo documento, sin avisos; compararRedes contra sí misma, 0", () => {
    const { doc } = sistemas();
    const r = deserializar(serializar(doc));
    if (!r.ok) throw new Error("No abre");
    expect(r.avisos).toEqual([]);
    expect(r.documento).toEqual(doc);
    expect(compararRedes(r.documento, sistemas().doc)).toEqual([]);
  });
});

describe("sistemas: Simular la base", () => {
  it("al entrar: T2 alimentado, H1 por el NC de S1, K1 y M1 quietos, B1 alimentado; sin avisos", () => {
    const s = entrar();
    expect([foto(s), encendido(s, comp.b1), avisos(s), s.detenida]).toEqual([REPOSO, true, [], null]);
  });

  it("G2 da 24 V de continua al PNP: accionar B1 mete K1 y M1 gira horario; soltar vuelve", () => {
    let s = pulsar(entrar(), comp.b1);
    expect([foto(s), avisos(s)]).toEqual([{ k1: true, h1: true, t2: true, m1: 1 }, []]);
    s = soltar(s, comp.b1);
    expect(foto(s)).toEqual(REPOSO);
  });

  it("S1 conmuta: apretado, K1 por el NA y H1 apagada; soltar vuelve", () => {
    let s = pulsar(entrar(), comp.s1);
    expect([foto(s), avisos(s)]).toEqual([{ k1: true, h1: false, t2: true, m1: 1 }, []]);
    s = soltar(s, comp.s1);
    expect(foto(s)).toEqual(REPOSO);
  });

  it("M1 sigue el sentido del primario: con 1U y 1V cruzados, antihorario", () => {
    const hoja = conMas([], []);
    let cruzados = 0;
    for (const w of hoja.cables)
      for (const e of [w.desde, w.hasta]) {
        if (e.tipo !== "borne" || e.comp !== comp.t2 || (e.borne !== "1U" && e.borne !== "1V")) continue;
        e.borne = e.borne === "1U" ? "1V" : "1U";
        cruzados++;
      }
    expect(cruzados).toBe(2);
    expect(foto(pulsar(entrar(hoja), comp.s1)).m1).toBe(-1);
  });

  it("Q1 abierta: T2 sin alimentar y M1 quieto, aunque K1 esté adentro; el mando sigue", () => {
    const s = tocar(pulsar(entrar(), comp.s1), comp.q1, { polo: 0, disparo: false });
    expect([foto(s), s.detenida]).toEqual([{ k1: true, h1: false, t2: false, m1: 0 }, null]);
  });
});

describe("sistemas: las fallas del §0, sobre la base", () => {
  it("una lámpara entre +V de G2 y N no enciende, y no hay corto", () => {
    const s = entrar(conMas([["h2", "senalizacion.lampara", "H2"]], [[`${comp.g2}:+V`, "h2:X1"], ["h2:X2", `${comp.neutro}:N`]]));
    expect([encendido(s, "h2"), foto(s), avisos(s), s.detenida]).toEqual([false, REPOSO, [], null]);
  });

  it("B1 sin BU no conmuta y avisa; K1 sigue entrando por S1", () => {
    let s = pulsar(entrar(sinCable(comp.b1, "BU")), comp.b1);
    expect([foto(s), avisos(s)]).toEqual([REPOSO, ["B1 no conmuta: sin alimentación"]]);
    s = pulsar(s, comp.s1);
    expect(foto(s).k1).toBe(true);
  });

  it("T1 con 2U2 a N no es corto; un motor de continua en su secundario no gira y avisa", () => {
    const s = entrar(
      conMas(
        [["t1", "transformador.monofasico", "T1"], ["m2", "motor.continua", "M2"]],
        [[`${comp.fase}:L`, "t1:1U1"], [`${comp.neutro}:N`, "t1:1U2"], ["t1:2U1", "m2:A1"], ["t1:2U2", "m2:A2"], ["t1:2U2", `${comp.neutro}:N`]],
      ),
    );
    expect([encendido(s, "t1"), encendido(s, "m2"), foto(s), avisos(s), s.detenida]).toEqual([true, false, REPOSO, ["M2 es de continua: no anda con alterna"], null]);
  });

  it("T2 sin el cable de 1W: sin alimentar, «Falta de fase en T2»", () => {
    const s = entrar(sinCable(comp.t2, "1W"));
    expect([foto(s).t2, avisos(s)]).toEqual([false, ["Falta de fase en T2"]]);
  });
});
