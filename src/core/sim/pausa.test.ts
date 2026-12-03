// Pausa y Paso (I1a, docs/plan-I1a.md): casos fijos, con la lista de pasos
// escrita a mano. Al azar, en pausa-azar.test.ts.
import { describe, expect, it } from "vitest";
import { cadena, carrera, corto, oscilante } from "../circuitos/sim";
import { marchaParada } from "../circuitos/marchaParada";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, paso, pausar, pulsar, reanudar, soltar, textoAvisoSim, tocar, type Simulacion } from "./motor";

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

function entrar(h: Hoja, pausada: boolean, tope?: number): Simulacion {
  const e = entrarSimulacion(h, tope === undefined ? { pausada } : { pausada, tope });
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

const conTension = (s: Simulacion) => s.netlist.bobinas.filter((_, g) => s.tension[g]).map((b) => b.etiqueta);
const textos = (s: Simulacion) => s.nuevos.map(textoAvisoSim);
const espera = (s: Simulacion) => s.enCurso !== null;
/** Lo que se ve: bobinas con tensión, avisos de la operación, si hay bobinas esperando y por qué se detuvo. */
const foto = (s: Simulacion) => [conTension(s), textos(s), espera(s), s.detenida?.tipo ?? null];
const CLIC = { disparo: false, polo: 0 };

/** L1 → Q1 (TM tripolar, si `con`) → K1 y K2 sin enclavamiento (L1 con L3): los dos cerrados, corto. Mando: S1 → K1 y S2 → K2. */
function dosContactores(con: boolean): Hoja {
  const comps: [string, string, string?][] = [
    ["t", "fuente.trifasica"],
    ["f", "fuente.fase", "L1"],
    ["n", "fuente.neutro", "N"],
    ["s1", "pulsador.na", "S1"],
    ["s2", "pulsador.na", "S2"],
    ["k1b", "contactor.bobina", "K1"],
    ["k2b", "contactor.bobina", "K2"],
    ["k1", "contactor.principal", "K1"],
    ["k2", "contactor.principal", "K2"],
  ];
  const nodos = [["f:L", "s1:13", "s2:13"], ["s1:14", "k1b:A1"], ["s2:14", "k2b:A1"], ["k1b:A2", "k2b:A2", "n:N"], ["k1:2", "k2:6"], ["k1:4", "k2:4"], ["k1:6", "k2:2"]];
  let linea = ["t:L1", "t:L2", "t:L3"];
  if (con) {
    comps.push(["q1", "proteccion.termomagnetica_tripolar", "Q1"]);
    linea.forEach((x, i) => nodos.push([x, `q1:${2 * i + 1}`]));
    linea = ["q1:2", "q1:4", "q1:6"];
  }
  linea.forEach((x, i) => nodos.push([x, `k1:${2 * i + 1}`, `k2:${2 * i + 1}`]));
  return circuito(comps, nodos);
}

// ── Un paso, una bobina ───────────────────────────────────────────────────

describe("Pausa y Paso: una bobina por paso", () => {
  it("cadena: al pulsar S1 no se mueve nada; cada paso suma una, y el sexto no hace nada", () => {
    const { doc, comp } = cadena();
    let s = pulsar(entrar(doc.hojas[0]!, true), comp["s1"]!);
    expect(foto(s)).toEqual([[], [], true, null]);
    expect([s.pulsados.has(comp["s1"]!), s.pausada]).toEqual([true, true]);
    const pasos: string[][] = [];
    while (espera(s)) pasos.push(conTension((s = paso(s))));
    expect(pasos).toEqual([["K1"], ["K1", "K2"], ["K1", "K2", "K3"], ["K1", "K2", "K3", "K4"], ["K1", "K2", "K3", "K4", "K5"]]);
    expect(paso(s)).toBe(s);
    // Al soltar, caen de a una.
    s = soltar(s, comp["s1"]!);
    expect(foto(s)).toEqual([["K1", "K2", "K3", "K4", "K5"], [], true, null]);
    expect(conTension(paso(s))).toEqual(["K2", "K3", "K4", "K5"]);
  });

  it("marcha-parada: con el clic llega tensión a la bobina (y a H1, en paralelo); su contacto de retención conduce con el paso", () => {
    const { doc, comp } = marchaParada();
    let s = pulsar(entrar(doc.hojas[0]!, true), comp.s1);
    const bobina = s.netlist.bobinas[0]!.cargas[0]!;
    const h1 = s.netlist.cargas.findIndex((c) => c.comp === comp.h1);
    const retencion = s.netlist.contactos.findIndex((c) => c.accionamiento === "bobina" && c.na);
    const ver = () => [s.encendidas[bobina], s.encendidas[h1], s.conducen[retencion], conTension(s), espera(s)];
    expect(ver()).toEqual([true, true, false, [], true]);
    s = paso(s);
    expect(ver()).toEqual([true, true, true, ["K1"], false]);
  });

  it("carrera: el primer paso mueve K1, avisa la carrera y queda quieto", () => {
    const { doc, comp } = carrera();
    let s = pulsar(entrar(doc.hojas[0]!, true), comp["s1"]!);
    expect(foto(s)).toEqual([[], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], ["Carrera entre K1 y K2"], false, null]);
  });

  it("oscilante (D7 A): se detiene en el paso que repite el estado; después, Paso, Pausa y Play no hacen nada", () => {
    let s = entrar(oscilante().doc.hojas[0]!, true);
    expect(foto(s)).toEqual([[], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([[], ["Oscila: K1"], false, "oscila"]);
    for (const f of [paso, pausar, reanudar]) expect({ ...f(s), nuevos: s.nuevos }).toEqual(s);
    // Lo mismo que Play.
    const play = entrar(oscilante().doc.hojas[0]!, false);
    expect([s.detenida, s.avisos, conTension(s)]).toEqual([play.detenida, play.avisos, conTension(play)]);
  });

  it("el tope cuenta los pasos", () => {
    const { doc, comp } = cadena();
    let s = pulsar(entrar(doc.hojas[0]!, true, 2), comp["s1"]!);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1", "K2"], ["No se estabilizó en 2 pasos"], false, "tope"]);
  });

  it("un paso no cambia la simulación de antes: dos pasos desde la misma dan lo mismo", () => {
    const antes = paso(entrar(oscilante().doc.hojas[0]!, true));
    expect(espera(antes)).toBe(true);
    const uno = paso(antes);
    expect(paso(antes)).toEqual(uno);
    expect(reanudar(antes).detenida).toEqual(uno.detenida);
    expect(foto(antes)).toEqual([["K1"], [], true, null]);
  });
});

// ── Entrar, pausar y volver a Play ────────────────────────────────────────

describe("Pausa: entrar en Pausa (D9 A), pausar y volver a Play", () => {
  /** K1 alimentada siempre y K2 por un NA de K1: el reposo mueve las dos. */
  const reposo = () =>
    circuito(
      [
        ["f", "fuente.fase", "L"],
        ["n", "fuente.neutro", "N"],
        ["k1b", "contactor.bobina", "K1"],
        ["k1", "contactor.auxiliar_na", "K1"],
        ["k2b", "contactor.bobina", "K2"],
      ],
      [
        ["f:L", "k1b:A1", "k1:13"],
        ["k1:14", "k2b:A1"],
        ["k1b:A2", "k2b:A2", "n:N"],
      ],
    );

  it("entrar en Pausa no mueve ninguna bobina y por pasos se llega a lo mismo que en Play", () => {
    let s = entrar(reposo(), true);
    expect(foto(s)).toEqual([[], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1", "K2"], [], false, null]);
    const play = entrar(reposo(), false);
    expect({ ...s, netlist: null, pausada: false }).toEqual({ ...play, netlist: null });
  });

  it("volver a Play da los pasos que faltan; Pausa sin bobinas esperando solo cambia la Pausa", () => {
    const { doc, comp } = cadena();
    const play = entrar(doc.hojas[0]!, false);
    expect([play.pausada, play.enCurso]).toEqual([false, null]);
    let s = pausar(play);
    expect({ ...s, pausada: false }).toEqual(play);
    expect(pausar(s)).toBe(s);
    expect(paso(s)).toBe(s);
    s = paso(paso(pulsar(s, comp["s1"]!)));
    expect(conTension(s)).toEqual(["K1", "K2"]);
    s = reanudar(s);
    expect([foto(s), s.pausada]).toEqual([[["K1", "K2", "K3", "K4", "K5"], [], false, null], false]);
    expect(reanudar(s)).toBe(s);
    expect(paso(s)).toBe(s);
    // En Play, otra vez de una.
    expect(conTension(soltar(s, comp["s1"]!))).toEqual([]);
  });

  it("volver a Play recuerda los pasos: oscila sin dar otra vuelta de más", () => {
    const s = reanudar(paso(entrar(oscilante().doc.hojas[0]!, true)));
    expect([foto(s), s.pausada]).toEqual([[[], ["Oscila: K1"], false, "oscila"], false]);
  });

  it("un clic con bobinas esperando empieza otro recorrido (D-I1a-1 A): la oscilación se cuenta desde el clic", () => {
    const h = circuito(
      [
        ["f", "fuente.fase", "L"],
        ["n", "fuente.neutro", "N"],
        ["k1", "contactor.auxiliar_nc", "K1"],
        ["k1b", "contactor.bobina", "K1"],
        ["s1", "pulsador.na", "S1"],
        ["h1", "senalizacion.lampara", "H1"],
      ],
      [
        ["f:L", "k1:21", "s1:13"],
        ["k1:22", "k1b:A1"],
        ["s1:14", "h1:X1"],
        ["k1b:A2", "h1:X2", "n:N"],
      ],
    );
    let s = paso(entrar(h, true));
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = pulsar(s, "s1");
    expect([foto(s), s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === "h1")]]).toEqual([[["K1"], [], true, null], true]);
    s = paso(s); // sin el clic, oscilaría acá
    expect(foto(s)).toEqual([[], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], ["Oscila: K1"], false, "oscila"]);
  });
});

// ── Corto (D6 A) ──────────────────────────────────────────────────────────

describe("Pausa: corto (D6 A)", () => {
  it("corto.brn: sin protección, se detiene en el clic", () => {
    const { doc, comp } = corto();
    const s = pulsar(entrar(doc.hojas[0]!, true), comp["s1"]!);
    expect(foto(s)).toEqual([[], ["Cortocircuito entre L y N"], false, "corto"]);
    expect(paso(s).detenida).toBe(s.detenida);
  });

  it("la protección dispara en el mismo paso que cierra el segundo contactor, y la simulación sigue", () => {
    let s = paso(pulsar(entrar(dosContactores(true), true), "s1"));
    expect(foto(s)).toEqual([["K1"], [], false, null]);
    s = pulsar(s, "s2");
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1", "K2"], ["Q1 disparó: cortocircuito entre L1 y L3"], false, null]);
    expect([...s.protecciones]).toEqual([["q1", "disparada"]]);
    // Rearmar sobre el corto: dispara otra vez en el mismo clic, en Pausa.
    s = tocar(s, "q1", CLIC);
    expect(foto(s)).toEqual([["K1", "K2"], ["Q1 disparó: cortocircuito entre L1 y L3"], false, null]);
    expect([[...s.protecciones], s.pausada]).toEqual([[["q1", "disparada"]], true]);
  });

  it("sin protección, se detiene en el paso", () => {
    let s = pulsar(paso(pulsar(entrar(dosContactores(false), true), "s1")), "s2");
    expect(foto(s)).toEqual([["K1"], [], true, null]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1", "K2"], ["Cortocircuito entre L1 y L3"], false, "corto"]);
  });

  it("abrir la protección con bobinas esperando se aplica en el clic; las bobinas siguen esperando", () => {
    let s = pulsar(entrar(dosContactores(true), true), "s1");
    s = tocar(s, "q1", CLIC);
    expect([foto(s), [...s.protecciones]]).toEqual([[[], [], true, null], [["q1", "abierta"]]]);
    s = paso(s);
    expect(foto(s)).toEqual([["K1"], [], false, null]);
  });
});
