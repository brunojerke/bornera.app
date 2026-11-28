// Corto con disparo (T45; docs/plan-T45.md, D-6b-6, 7, 8 y 16 A, D-T45-1 a 3
// A): donde un corto detendría (M2-A), dispara la protección más lejana a la
// fuente que lo corta sola y la simulación sigue; si ninguna, se detiene como
// antes. Circuitos sin geometría, como en motor.test.ts.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, pulsar, soltar, textoAvisoSim, tocar, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";

type Comp = [string, string, string?];

/** Un circuito sin geometría: componentes [id, tipo, etiqueta] y nodos de bornes "id:borne" unidos por cables. */
function circuito(comps: Comp[], nodos: string[][]): Hoja {
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta = ""]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

function entrar(h: Hoja, tope?: number): Simulacion {
  const e = entrarSimulacion(h, tope === undefined ? {} : { tope });
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

const textos = (avisos: Simulacion["avisos"]) => avisos.map(textoAvisoSim);
const conTension = (s: Simulacion) => s.netlist.bobinas.filter((_, g) => s.tension[g]).map((b) => b.etiqueta);
const estados = (s: Simulacion) => Object.fromEntries([...s.protecciones, ...[...s.fundidos].map(([c, p]) => [c, [...p].sort()] as const)]);
const conducen = (s: Simulacion, comp: string) => s.netlist.contactos.flatMap((c, i) => (c.comp === comp ? [s.conducen[i]!] : []));
const CLIC = { disparo: false, polo: 0 };

/** Mando con su propia L1: S1 → K1 y S2 → K2, al neutro. */
const MANDO: Comp[] = [
  ["f", "fuente.fase", "L1"],
  ["n", "fuente.neutro", "N"],
  ["s1", "pulsador.na", "S1"],
  ["s2", "pulsador.na", "S2"],
  ["k1b", "contactor.bobina", "K1"],
  ["k2b", "contactor.bobina", "K2"],
];
const NODOS_MANDO = [["f:L", "s1:13", "s2:13"], ["s1:14", "k1b:A1"], ["s2:14", "k2b:A1"], ["k1b:A2", "k2b:A2", "n:N"]];

/** Una línea trifásica: los bornes de L1, L2 y L3. */
type Linea = [string, string, string];

/** Una protección de 3 polos en serie con la línea: la de su salida. */
function serie(nodos: string[][], id: string, linea: Linea): Linea {
  nodos.push([linea[0], `${id}:1`], [linea[1], `${id}:3`], [linea[2], `${id}:5`]);
  return [`${id}:2`, `${id}:4`, `${id}:6`];
}

/** K1 derecho y K2 con L1 y L3 cruzadas desde `linea`, sin enclavamiento: los dos cerrados, corto entre L1 y L3. */
function inversion(comps: Comp[], nodos: string[][], linea: Linea, k = ["k1", "k2"], etiquetas = ["K1", "K2"]): void {
  comps.push([k[0]!, "contactor.principal", etiquetas[0]], [k[1]!, "contactor.principal", etiquetas[1]]);
  nodos.push([linea[0], `${k[0]}:1`, `${k[1]}:1`], [linea[1], `${k[0]}:3`, `${k[1]}:3`], [linea[2], `${k[0]}:5`, `${k[1]}:5`]);
  nodos.push([`${k[0]}:2`, `${k[1]}:6`], [`${k[0]}:4`, `${k[1]}:4`], [`${k[0]}:6`, `${k[1]}:2`]);
}

/** Trifásica → `protecciones` en serie → K1 y K2 sin enclavamiento; el mando de MANDO. */
function enSerie(protecciones: Comp[], extra: (comps: Comp[], nodos: string[][], linea: Linea) => void = () => {}): Hoja {
  const comps: Comp[] = [["t", "fuente.trifasica"], ...MANDO, ...protecciones];
  const nodos = [...NODOS_MANDO];
  let linea: Linea = ["t:L1", "t:L2", "t:L3"];
  for (const [id] of protecciones) linea = serie(nodos, id, linea);
  inversion(comps, nodos, linea);
  extra(comps, nodos, linea);
  return circuito(comps, nodos);
}

/** Entra y aprieta S1 y después S2: K1 y K2 cerrados. */
const losDos = (h: Hoja, tope?: number) => pulsar(pulsar(entrar(h, tope), "s1"), "s2");

const TM = "proteccion.termomagnetica_tripolar";

// ── 1. Cuál dispara: la más lejana a la fuente de las que lo cortan solas ──

describe("corto con disparo (T45): la más cercana al corto", () => {
  it("Q1 aguas arriba de Q2: dispara Q2 (a 1 de la fuente; Q1 a 0), en el estado en que aparece (M2-A), y sigue", () => {
    let s = pulsar(entrar(enSerie([["q1", TM, "Q1"], ["q2", TM, "Q2"]])), "s1");
    expect([s.giros, s.detenida, s.nuevos]).toEqual([[], null, []]);
    s = pulsar(s, "s2");
    expect([s.detenida, estados(s), conTension(s), conducen(s, "q1"), conducen(s, "q2")]).toEqual([null, { q2: "disparada" }, ["K1", "K2"], [true, true, true], [false, false, false]]);
    expect(textos(s.nuevos)).toEqual(["Q2 disparó: cortocircuito entre L1 y L3"]);
    // Sigue: soltar y pulsar responden.
    expect(soltar(s, "s1", "s2").pulsados.size).toBe(0);
  });

  it("sin Q2, Q1; con tres en serie, la última", () => {
    expect(textos(losDos(enSerie([["q1", TM, "Q1"]])).nuevos)).toEqual(["Q1 disparó: cortocircuito entre L1 y L3"]);
    const s = losDos(enSerie([["q1", TM, "Q1"], ["q2", TM, "Q2"], ["q3", TM, "Q3"]]));
    expect([estados(s), textos(s.nuevos)]).toEqual([{ q3: "disparada" }, ["Q3 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("después del disparo la red ya no está en corto: sin «Cortocircuito», con su potencial (ajuste 2)", () => {
    const s = losDos(enSerie([["q1", TM, "Q1"]]));
    expect([s.detenida, s.avisos.some((a) => a.tipo === "corto")]).toEqual([null, false]);
    // Las salidas de Q1 quedan sin tensión; la barra de la trifásica, con la suya.
    const red = (comp: string, borne: string) => s.potencialDeRed[s.netlist.redDeBorne.get(comp)!.get(borne)!];
    expect([red("q1", "2"), red("q1", "6"), red("t", "L1"), red("t", "L3")].map((p) => (p === null ? null : s.netlist.potenciales[p!]!.nombre))).toEqual([null, null, "L1", "L3"]);
  });

  it("empate (D-T45-3 A): un fusible 1P en L1 y otro en L3, a la misma distancia, funden los dos; Q1, más cerca de la fuente, no", () => {
    // Q1 → F31 en L1 y F33 en L3 (L2 derecho) → K1 y K2.
    const comps: Comp[] = [["t", "fuente.trifasica"], ...MANDO, ["q1", TM, "Q1"], ["fa", "proteccion.fusible", "F31"], ["fb", "proteccion.fusible", "F33"]];
    const nodos = [...NODOS_MANDO];
    const q = serie(nodos, "q1", ["t:L1", "t:L2", "t:L3"]);
    nodos.push([q[0], "fa:1"], [q[2], "fb:1"]);
    inversion(comps, nodos, ["fa:2", q[1], "fb:2"]);
    const s = losDos(circuito(comps, nodos));
    expect([estados(s), textos(s.nuevos)]).toEqual([{ fa: [0], fb: [0] }, ["F31 fundido en L1: cortocircuito entre L1 y L3", "F33 fundido en L3: cortocircuito entre L1 y L3"]]);
  });
});

// ── 2. Paralelo, sin protección y dos cortos ───────────────────────────────

describe("corto con disparo (T45): cuando ninguna lo corta sola", () => {
  /** Trifásica → [Q1] → Q2 y Q3 en paralelo → K1 y K2. */
  function paralelo(conQ1: boolean): Hoja {
    const comps: Comp[] = [["t", "fuente.trifasica"], ...MANDO, ["q2", TM, "Q2"], ["q3", TM, "Q3"]];
    const nodos = [...NODOS_MANDO];
    let linea: Linea = ["t:L1", "t:L2", "t:L3"];
    if (conQ1) {
      comps.push(["q1", TM, "Q1"]);
      linea = serie(nodos, "q1", linea);
    }
    for (const [k, [a, b]] of [["1", "2"], ["3", "4"], ["5", "6"]].entries()) nodos.push([linea[k]!, `q2:${a}`, `q3:${a}`], [`q2:${b}`, `q3:${b}`]);
    inversion(comps, nodos, ["q2:2", "q2:4", "q2:6"]);
    return circuito(comps, nodos);
  }

  it("Q2 y Q3 en paralelo hacia el corto: ninguna sola; dispara Q1, aguas arriba", () => {
    const s = losDos(paralelo(true));
    expect([s.detenida, estados(s), textos(s.nuevos)]).toEqual([null, { q1: "disparada" }, ["Q1 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("sin Q1: se detiene como antes, «Cortocircuito entre L1 y L3», sin disparar", () => {
    const s = losDos(paralelo(false));
    expect([s.detenida?.tipo, estados(s), textos(s.nuevos)]).toEqual(["corto", {}, ["Cortocircuito entre L1 y L3"]]);
  });

  it("sin protección en el camino: se detiene como antes", () => {
    const s = losDos(enSerie([]));
    expect([s.detenida?.tipo, textos(s.nuevos)]).toEqual(["corto", ["Cortocircuito entre L1 y L3"]]);
  });

  it("dos cortos a la vez y uno sin protección (D-T45-2 A): se detiene sin disparar el que sí tenía", () => {
    const h = enSerie([["q1", TM, "Q1"]], (comps, nodos) => {
      // Otra trifásica con sus K1 y K2, sin protección: corto entre L1 y L3 en otro grupo.
      comps.push(["t2", "fuente.trifasica"]);
      inversion(comps, nodos, ["t2:L1", "t2:L2", "t2:L3"], ["k1x", "k2x"]);
    });
    const s = losDos(h);
    expect([s.detenida?.tipo, estados(s), textos(s.nuevos)]).toEqual(["corto", {}, ["Cortocircuito entre L1 y L3"]]);
  });

  it("diferencial, seccionador y térmico no cortan: solos se detiene; con una TM delante, dispara la TM", () => {
    const sinTM: Comp[] = [["qs", "maniobra.seccionador", "Q5"], ["qd", "proteccion.diferencial_tripolar", "Q6"], ["ft", "proteccion.termico", "F7"]];
    const s = losDos(enSerie(sinTM));
    expect([s.detenida?.tipo, estados(s), textos(s.nuevos)]).toEqual(["corto", {}, ["Cortocircuito entre L1 y L3"]]);
    const t = losDos(enSerie([["q1", TM, "Q1"], ...sinTM]));
    expect([t.detenida, estados(t), textos(t.nuevos)]).toEqual([null, { q1: "disparada" }, ["Q1 disparó: cortocircuito entre L1 y L3"]]);
  });
});

// ── 3. Dentro de la iteración (M2-A): oscila, carrera y tope ───────────────

describe("corto con disparo (T45): la iteración sigue", () => {
  it("K2 se alimenta después de Q1: al disparar, K2 cae y queda estable", () => {
    // S2 toma L1 de la salida de Q1.
    const h = enSerie([["q1", TM, "Q1"]]);
    h.cables = h.cables.map((c) => (c.desde.tipo === "borne" && c.desde.comp === "s1" && c.hasta.tipo === "borne" && c.hasta.comp === "s2" ? { ...c, desde: { tipo: "borne", comp: "q1", borne: "2" } } : c));
    const s = losDos(h);
    expect([s.detenida, estados(s), conTension(s), textos(s.nuevos)]).toEqual([null, { q1: "disparada" }, ["K1"], ["Q1 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("el tope cuenta solo cambios de bobina: K2 sube y baja (2 cambios) con el disparo en el medio", () => {
    const h = enSerie([["q1", TM, "Q1"]]);
    h.cables = h.cables.map((c) => (c.desde.tipo === "borne" && c.desde.comp === "s1" && c.hasta.tipo === "borne" && c.hasta.comp === "s2" ? { ...c, desde: { tipo: "borne", comp: "q1", borne: "2" } } : c));
    expect(losDos(h, 2).detenida).toBeNull();
    expect(losDos(h, 1).detenida).toEqual({ tipo: "tope", pasos: 1 });
  });

  it("volver tras el disparo a un estado de bobinas de antes, con algo por cambiar, no es «oscila» (otro circuito)", () => {
    // K2 (por S2) y K3 (directa) desde la salida de Q1: al disparar caen las dos; K2 primero, y en ese
    // estado (K1 y K3, el de antes de pulsar S2) K3 todavía tiene que caer.
    const h = enSerie([["q1", TM, "Q1"]], (comps, nodos) => {
      comps.push(["k3b", "contactor.bobina", "K3"]);
      nodos.push(["q1:2", "k3b:A1"], ["k3b:A2", "n:N"]);
    });
    h.cables = h.cables.map((c) => (c.desde.tipo === "borne" && c.desde.comp === "s1" && c.hasta.tipo === "borne" && c.hasta.comp === "s2" ? { ...c, desde: { tipo: "borne", comp: "q1", borne: "2" } } : c));
    let s = pulsar(entrar(h), "s1");
    expect(conTension(s)).toEqual(["K1", "K3"]);
    s = pulsar(s, "s2");
    expect([s.detenida, estados(s), conTension(s), textos(s.nuevos)]).toEqual([null, { q1: "disparada" }, ["K1"], ["Q1 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("la carrera no se compara a través de un disparo: K5 (desde la L2 de Q1) quería cambiar y el disparo le saca la tensión", () => {
    const h = enSerie([["q1", TM, "Q1"]], (comps, nodos) => {
      comps.push(["s5", "pulsador.na", "S5"], ["k5b", "contactor.bobina", "K5"]);
      nodos.push(["q1:4", "s5:13"], ["s5:14", "k5b:A1"], ["k5b:A2", "n:N"]);
    });
    // S2 y S5 a la vez: K2 cambia primero (corto), K5 seguía queriendo; Q1 dispara y abre también la L2.
    const s = pulsar(pulsar(entrar(h), "s1"), "s2", "s5");
    expect([s.detenida, estados(s), conTension(s), textos(s.nuevos)]).toEqual([null, { q1: "disparada" }, ["K1", "K2"], ["Q1 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("después de disparar, lo que oscila se detecta: K3 con su NC, alimentado por K2", () => {
    const h = enSerie([["q1", TM, "Q1"]], (comps, nodos) => {
      comps.push(["k2na", "contactor.auxiliar_na", "K2"], ["k3nc", "contactor.auxiliar_nc", "K3"], ["k3b", "contactor.bobina", "K3"]);
      nodos.push(["f:L", "k2na:13"], ["k2na:14", "k3nc:21"], ["k3nc:22", "k3b:A1"], ["k3b:A2", "n:N"]);
    });
    const s = losDos(h);
    expect([s.detenida?.tipo, estados(s), textos(s.nuevos)]).toEqual(["oscila", { q1: "disparada" }, ["Q1 disparó: cortocircuito entre L1 y L3", "Oscila: K3"]]);
  });

  it("cascada: Q2 dispara, cae K3, cierra K4 y su puente L1-L2 dispara Q3, en un solo recálculo y en orden", () => {
    const h = enSerie([["q2", TM, "Q2"]], (comps, nodos) => {
      // Otra salida de la barra por Q3; K4 puentea L1 y L2 detrás de Q3. K3 (después de Q2) la tiene abierta por su NC.
      comps.push(["q3", TM, "Q3"], ["k4", "contactor.principal", "K4"], ["k4b", "contactor.bobina", "K4"], ["k3b", "contactor.bobina", "K3"], ["k3nc", "contactor.auxiliar_nc", "K3"], ["s3", "pulsador.na", "S3"]);
      nodos.push(["t:L1", "q3:1"], ["t:L2", "q3:3"], ["t:L3", "q3:5"], ["q3:2", "k4:1"], ["q3:4", "k4:3"], ["k4:2", "k4:4"]);
      nodos.push(["q2:2", "k3b:A1"], ["k3b:A2", "n:N"], ["f:L", "s3:13"], ["s3:14", "k3nc:21"], ["k3nc:22", "k4b:A1"], ["k4b:A2", "n:N"]);
    });
    let s = pulsar(entrar(h), "s3");
    expect([conTension(s), s.avisos]).toEqual([["K3"], []]);
    s = pulsar(pulsar(s, "s1"), "s2");
    expect([s.detenida, estados(s), conTension(s)]).toEqual([null, { q2: "disparada", q3: "disparada" }, ["K1", "K2", "K4"]]);
    expect(textos(s.nuevos)).toEqual(["Q2 disparó: cortocircuito entre L1 y L3", "Q3 disparó: cortocircuito entre L1 y L2"]);
  });
});

// ── 5. Rearmar, reponer o cerrar sobre el corto ────────────────────────────

describe("corto con disparo (T45): rearmar, reponer o cerrar con el corto presente", () => {
  it("rearmar Q2 con K1 y K2 cerrados: vuelve a disparar en esa llamada, una vez", () => {
    let s = losDos(enSerie([["q1", TM, "Q1"], ["q2", TM, "Q2"]]));
    for (let i = 0; i < 3; i++) {
      s = tocar(s, "q2", CLIC);
      expect([s.detenida, estados(s), textos(s.nuevos)]).toEqual([null, { q2: "disparada" }, ["Q2 disparó: cortocircuito entre L1 y L3"]]);
    }
    expect(s.avisos.filter((a) => a.tipo === "disparo_corto")).toHaveLength(4);
  });

  it("cerrar sobre el corto una Q2 abierta a mano: dispara Q2", () => {
    let s = tocar(entrar(enSerie([["q1", TM, "Q1"], ["q2", TM, "Q2"]])), "q2", CLIC);
    s = pulsar(pulsar(s, "s1"), "s2");
    expect([s.detenida, estados(s), s.nuevos]).toEqual([null, { q2: "abierta" }, []]);
    s = tocar(s, "q2", CLIC);
    expect([estados(s), textos(s.nuevos)]).toEqual([{ q2: "disparada" }, ["Q2 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("guardamotor: dispara y la palanca, con el corto, lo vuelve a disparar; el bloque de disparo no hace nada", () => {
    let s = losDos(enSerie([["q1", TM, "Q1"], ["g", "proteccion.guardamotor", "Q2"]]));
    expect([estados(s), textos(s.nuevos)]).toEqual([{ g: "disparada" }, ["Q2 disparó: cortocircuito entre L1 y L3"]]);
    expect(tocar(s, "g", { disparo: true, polo: 0 }).nuevos).toEqual([]);
    s = tocar(s, "g", CLIC);
    expect([estados(s), textos(s.nuevos)]).toEqual([{ g: "disparada" }, ["Q2 disparó: cortocircuito entre L1 y L3"]]);
  });

  it("fusible 3P: funden L1 y L3, no L2; reponer L1 solo no vuelve el corto; reponer L3 sí: funden otra vez los dos", () => {
    let s = losDos(enSerie([["q1", TM, "Q1"], ["f1", "proteccion.fusible_tripolar", "F1"]]));
    expect([estados(s), conducen(s, "f1"), textos(s.nuevos)]).toEqual([{ f1: [0, 2] }, [false, true, false], ["F1 fundido en L1 y L3: cortocircuito entre L1 y L3"]]);
    s = tocar(s, "f1", { disparo: false, polo: 0 });
    expect([estados(s), s.nuevos]).toEqual([{ f1: [2] }, []]);
    s = tocar(s, "f1", { disparo: false, polo: 2 });
    expect([estados(s), textos(s.nuevos)]).toEqual([{ f1: [0, 2] }, ["F1 fundido en L1 y L3: cortocircuito entre L1 y L3"]]);
  });
});

// ── 6. Fase-neutro (D-6b-16) y textos ─────────────────────────────────────

describe("corto con disparo (T45): fase-neutro y avisos", () => {
  it("fase-neutro con un fusible 3P: funde solo el polo de esa fase (ajuste 3)", () => {
    // L1 después de F1 → S3 → N: al pulsar, corto entre L1 y N.
    const h = enSerie([["f1", "proteccion.fusible_tripolar", "F1"]], (comps, nodos) => {
      comps.push(["s3", "pulsador.na", "S3"]);
      nodos.push(["f1:2", "s3:13"], ["s3:14", "n:N"]);
    });
    const s = pulsar(entrar(h), "s3");
    expect([s.detenida, estados(s), conducen(s, "f1"), textos(s.nuevos)]).toEqual([null, { f1: [0] }, [false, true, true], ["F1 fundido en L1: cortocircuito entre L1 y N"]]);
  });

  it("el F1 del mando (fusible 1P) funde en un corto fase-neutro; H1 se apaga y reponer la vuelve a prender", () => {
    const h = circuito(
      [
        ["f", "fuente.fase", "L1"],
        ["n", "fuente.neutro", "N"],
        ["f1", "proteccion.fusible", "F1"],
        ["s1", "pulsador.na", "S1"],
        ["h1", "senalizacion.lampara", "H1"],
      ],
      [["f:L", "f1:1"], ["f1:2", "s1:13", "h1:X1"], ["s1:14", "n:N"], ["h1:X2", "n:N"]],
    );
    let s = entrar(h);
    expect(s.encendidas).toEqual([true]);
    s = pulsar(s, "s1");
    expect([s.detenida, estados(s), s.encendidas, textos(s.nuevos)]).toEqual([null, { f1: [0] }, [false], ["F1 fundido en L1: cortocircuito entre L1 y N"]]);
    s = tocar(soltar(s, "s1"), "f1", CLIC);
    expect([estados(s), s.encendidas, s.nuevos]).toEqual([{}, [true], []]);
  });

  it("una TM unipolar en el mando dispara igual: «Q1 disparó: cortocircuito entre L1 y N»", () => {
    const h = circuito(
      [
        ["f", "fuente.fase", "L1"],
        ["n", "fuente.neutro", "N"],
        ["q1", "proteccion.termomagnetica_unipolar", "Q1"],
        ["s1", "pulsador.na", "S1"],
      ],
      [["f:L", "q1:1"], ["q1:2", "s1:13"], ["s1:14", "n:N"]],
    );
    expect(textos(pulsar(entrar(h), "s1").nuevos)).toEqual(["Q1 disparó: cortocircuito entre L1 y N"]);
  });

  it("sin etiqueta: «Termomagnética…», «Guardamotor…» y «Fusible sin etiqueta…»", () => {
    expect(textos(losDos(enSerie([["q1", TM]])).nuevos)).toEqual(["Termomagnética sin etiqueta disparó: cortocircuito entre L1 y L3"]);
    expect(textos(losDos(enSerie([["g", "proteccion.guardamotor"]])).nuevos)).toEqual(["Guardamotor sin etiqueta disparó: cortocircuito entre L1 y L3"]);
    expect(textos(losDos(enSerie([["f1", "proteccion.fusible_tripolar"]])).nuevos)).toEqual(["Fusible sin etiqueta fundido en L1 y L3: cortocircuito entre L1 y L3"]);
  });

  it("el aviso trae los polos y el lado de la fuente de cada uno, también con el fusible dado vuelta", () => {
    // F1 1P en L1 con el borne 2 del lado de la fuente: «en L1», no la L3 que llega del otro lado del corto.
    const comps: Comp[] = [["t", "fuente.trifasica"], ...MANDO, ["fa", "proteccion.fusible", "F1"]];
    const nodos = [...NODOS_MANDO, ["t:L1", "fa:2"]];
    inversion(comps, nodos, ["fa:1", "t:L2", "t:L3"]);
    const s = losDos(circuito(comps, nodos));
    expect(s.nuevos).toEqual([{ tipo: "disparo_corto", comp: "fa", etiqueta: "F1", clase: "fusible", polos: [0], donde: ["L1"], nombres: ["L1", "L3"] }]);
  });
});

// ── 8. Fuera del documento ────────────────────────────────────────────────

describe("corto con disparo (T45): el estado es de la simulación", () => {
  it("la netlist no cambia; volver a entrar deja todo cerrado y sin avisos", () => {
    const h = enSerie([["q1", TM, "Q1"]]);
    const s = losDos(h);
    expect(estados(s)).toEqual({ q1: "disparada" });
    expect(s.netlist).toEqual(armarNetlist(h));
    const otra = entrar(h);
    expect([estados(otra), otra.avisos]).toEqual([{}, []]);
  });
});
