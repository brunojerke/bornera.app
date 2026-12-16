// Protecciones a mano (T44; docs/plan-T44.md): cada clase y cada estado en el
// motor. Abierta: sus polos no conducen; disparada o fundida, además avisa. El
// térmico disparado no abre sus polos: abre 95-96, cierra 97-98 y el
// contactor corta. El guardamotor disparado abre los suyos; con falta de fase
// no se dispara al instante (desde T60, a los 10 s). Cada entrada arranca con todo cerrado (D-6b-11), y
// nada de esto va al documento.
import { describe, expect, it } from "vitest";
import { corto } from "../circuitos/sim";
import { inversionPotencia } from "../circuitos/inversionPotencia";
import { serializar } from "../io";
import type { Cable, Componente, Hoja } from "../model/documento";
import { SIMBOLOS } from "../symbols";
import { accionDe, entrarSimulacion, pulsar, textoAvisoSim, tocar, type Simulacion, type Toque } from "./motor";
import { CLASE_PROTECCION } from "./netlist";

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

const PALANCA: Toque = { disparo: false, polo: 0 };
const DISPARO: Toque = { disparo: true, polo: 0 };
const polo = (p: number): Toque => ({ disparo: false, polo: p });

const textos = (s: Simulacion) => s.nuevos.map(textoAvisoSim);
const encendida = (s: Simulacion, comp: string) => s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === comp)]!;
/** Lo que conduce cada polo de `comp`, por polo. */
const conducen = (s: Simulacion, comp: string) => s.netlist.contactos.flatMap((c, i) => (c.comp === comp ? [s.conducen[i]!] : []));
const giro = (s: Simulacion, comp: string) => s.giros[s.netlist.motores.findIndex((m) => m.comp === comp)]!;
const tension = (s: Simulacion, etiqueta: string) => s.tension[s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta)]!;

/** L1 → polo 1-2 de `tipo` → lámpara → N. */
function lampara(tipo: string, etiqueta = "Q1"): Hoja {
  return circuito(
    [
      ["l", "fuente.fase", "L1"],
      ["n", "fuente.neutro", "N"],
      ["q", tipo, etiqueta],
      ["h", "senalizacion.lampara", "H1"],
    ],
    [
      ["l:L", "q:1"],
      ["q:2", "h:X1"],
      ["h:X2", "n:N"],
    ],
  );
}

/** Trifásica → `tipo` (1-2, 3-4, 5-6; sin `sin`) → M de 3 bornes. */
function motor(tipo: string, etiqueta = "Q1", sin: string[] = []): Hoja {
  const nodos = [
    ["t:L1", "q:1"],
    ["t:L2", "q:3"],
    ["t:L3", "q:5"],
    ["q:2", "m:U"],
    ["q:4", "m:V"],
    ["q:6", "m:W"],
  ].filter((n) => !n.some((b) => sin.includes(b)));
  return circuito(
    [
      ["t", "fuente.trifasica", ""],
      ["q", tipo, etiqueta],
      ["m", "motor.trifasico", "M1"],
    ],
    nodos,
  );
}

describe("protecciones (T44): qué responde al clic", () => {
  it("CLASE_PROTECCION tiene todas las de `elemento: \"proteccion\"` y solo esas (plan §1)", () => {
    const tipos = SIMBOLOS.filter((d) => d.elemento === "proteccion").map((d) => d.tipo);
    expect(Object.keys(CLASE_PROTECCION).sort()).toEqual([...tipos].sort());
    expect(tipos.sort()).toEqual(
      [
        "proteccion.termomagnetica_unipolar",
        "proteccion.termomagnetica_bipolar",
        "proteccion.termomagnetica_tripolar",
        "proteccion.termomagnetica_tetrapolar",
        "maniobra.seccionador",
        "proteccion.diferencial_bipolar",
        "proteccion.diferencial_tripolar",
        "proteccion.diferencial_tetrapolar",
        "proteccion.guardamotor",
        "proteccion.fusible",
        "proteccion.fusible_tripolar",
        "proteccion.termico",
        "proteccion.sobrecorriente",
      ].sort(),
    );
  });

  it("al entrar todo está cerrado (D-6b-11) y la netlist lista cada protección, con o sin cables (un borne suelto es una red propia)", () => {
    const s = entrar(motor("proteccion.fusible_tripolar", "F1", ["q:5", "q:6"]));
    expect([s.protecciones.size, s.fundidos.size]).toEqual([0, 0]);
    expect(conducen(s, "q")).toEqual([true, true, true]);
    expect(s.netlist.protecciones).toEqual([{ comp: "q", tipo: "proteccion.fusible_tripolar", etiqueta: "F1", clase: "fusible", polos: [0, 1, 2], bornes: [["1", "2"], ["3", "4"], ["5", "6"]], contactosTermico: [] }]);
  });

  it("un pulsador, una bobina o un componente que no está no son protecciones: tocar no hace nada", () => {
    const s = entrar(inversionPotencia().doc.hojas[0]!);
    const { comp } = inversionPotencia();
    for (const id of [comp.s1, comp.k1Bobina, comp.m1, "nada"]) {
      expect(accionDe(s, id, PALANCA)).toBeNull();
      expect(tocar(s, id, PALANCA)).toBe(s);
    }
  });
});

describe("maniobra (TM 1P–4P y seccionador): abre y cierra", () => {
  it.each([
    "proteccion.termomagnetica_unipolar",
    "proteccion.termomagnetica_bipolar",
    "proteccion.termomagnetica_tripolar",
    "proteccion.termomagnetica_tetrapolar",
    "maniobra.seccionador",
  ])("%s: abierta apaga, cerrada prende, sin avisos; el toque de disparo también abre", (tipo) => {
    let s = entrar(lampara(tipo));
    expect([encendida(s, "h"), conducen(s, "q")[0]]).toEqual([true, true]);
    expect(accionDe(s, "q", DISPARO)).toBe("abrir");
    s = tocar(s, "q", PALANCA);
    expect([encendida(s, "h"), conducen(s, "q")[0], s.protecciones.get("q"), textos(s)]).toEqual([false, false, "abierta", []]);
    expect(accionDe(s, "q", PALANCA)).toBe("cerrar");
    s = tocar(s, "q", DISPARO);
    expect([encendida(s, "h"), s.protecciones.size, textos(s)]).toEqual([true, 0, []]);
  });

  it("los tres polos se abren juntos: el motor queda quieto, sin «Falta de fase»", () => {
    let s = entrar(motor("proteccion.termomagnetica_tripolar"));
    expect(giro(s, "m")).toBe(1);
    s = tocar(s, "q", polo(2));
    expect([conducen(s, "q"), giro(s, "m"), textos(s)]).toEqual([[false, false, false], 0, []]);
  });
});

describe("diferencial (D-6b-9): la palanca abre y cierra, el «T» dispara", () => {
  it.each(["proteccion.diferencial_bipolar", "proteccion.diferencial_tripolar", "proteccion.diferencial_tetrapolar"])("%s", (tipo) => {
    let s = entrar(lampara(tipo));
    s = tocar(s, "q", PALANCA);
    expect([encendida(s, "h"), s.protecciones.get("q"), textos(s)]).toEqual([false, "abierta", []]);
    // Abierto, el «T» no hace nada.
    expect([accionDe(s, "q", DISPARO), tocar(s, "q", DISPARO).protecciones.get("q")]).toEqual([null, "abierta"]);
    s = tocar(s, "q", PALANCA);
    expect([encendida(s, "h"), s.protecciones.size]).toEqual([true, 0]);
    s = tocar(s, "q", DISPARO);
    expect([encendida(s, "h"), conducen(s, "q")[0], s.protecciones.get("q"), textos(s)]).toEqual([false, false, "disparada", ["Q1 disparó (prueba)"]]);
    // Disparado: el «T» otra vez, nada; la palanca rearma y cierra, sin aviso.
    expect(accionDe(s, "q", DISPARO)).toBeNull();
    expect(accionDe(s, "q", PALANCA)).toBe("rearmar");
    s = tocar(s, "q", PALANCA);
    expect([encendida(s, "h"), s.protecciones.size, textos(s)]).toEqual([true, 0, []]);
  });

  it("sin etiqueta: «Diferencial sin etiqueta disparó (prueba)»", () => {
    const s = tocar(entrar(lampara("proteccion.diferencial_bipolar", "")), "q", DISPARO);
    expect(textos(s)).toEqual(["Diferencial sin etiqueta disparó (prueba)"]);
  });
});

describe("guardamotor (opción 1): el bloque dispara, el resto abre y cierra", () => {
  it("disparado abre sus polos: el motor queda quieto y sin «Falta de fase»; la palanca rearma y cierra", () => {
    let s = entrar(motor("proteccion.guardamotor"));
    expect(giro(s, "m")).toBe(1);
    s = tocar(s, "q", PALANCA);
    expect([conducen(s, "q"), giro(s, "m"), s.protecciones.get("q"), textos(s)]).toEqual([[false, false, false], 0, "abierta", []]);
    s = tocar(s, "q", PALANCA);
    expect(giro(s, "m")).toBe(1);
    s = tocar(s, "q", DISPARO);
    expect([conducen(s, "q"), giro(s, "m"), s.protecciones.get("q"), textos(s)]).toEqual([[false, false, false], 0, "disparada", ["Q1 disparó (sobrecarga)"]]);
    expect(accionDe(s, "q", DISPARO)).toBeNull();
    s = tocar(s, "q", PALANCA);
    expect([conducen(s, "q"), giro(s, "m"), s.protecciones.size, textos(s)]).toEqual([[true, true, true], 1, 0, []]);
  });

  // Cambia en T60 (D-TM-4 A, docs/plan-T60.md): la falta de fase ya no solo avisa; cuenta 10 s y lo dispara.
  it("con falta de fase no se dispara al instante: cerrado, el aviso de T43 con la cuenta (T60)", () => {
    const s = entrar(motor("proteccion.guardamotor", "Q1", ["t:L3"]));
    expect([giro(s, "m"), s.protecciones.size, s.avisos.map(textoAvisoSim), s.vencenFalta]).toEqual([0, 0, ["Falta de fase en M1: dispara en 10 s"], [10_000]]);
    expect(conducen(s, "q")).toEqual([true, true, true]);
  });

  it("sin etiqueta: «Guardamotor sin etiqueta disparó (sobrecarga)»", () => {
    expect(textos(tocar(entrar(motor("proteccion.guardamotor", "")), "q", DISPARO))).toEqual(["Guardamotor sin etiqueta disparó (sobrecarga)"]);
  });
});

describe("fusible (D-6b-8): un clic funde el polo tocado y otro lo repone", () => {
  it("tripolar: fundir L2 deja el motor con falta de fase; reponer lo vuelve a girar, sin avisos", () => {
    let s = entrar(motor("proteccion.fusible_tripolar", "F1"));
    expect(giro(s, "m")).toBe(1);
    s = tocar(s, "q", polo(1));
    expect([conducen(s, "q"), giro(s, "m"), [...s.fundidos.get("q")!], textos(s)]).toEqual([[true, false, true], 0, [1], ["F1 fundido en L2", "Falta de fase en M1"]]);
    s = tocar(s, "q", polo(2));
    expect([conducen(s, "q"), [...s.fundidos.get("q")!].sort(), textos(s)]).toEqual([[true, false, false], [1, 2], ["F1 fundido en L3"]]);
    expect(accionDe(s, "q", polo(1))).toBe("reponer");
    s = tocar(s, "q", polo(1));
    expect([conducen(s, "q"), [...s.fundidos.get("q")!], textos(s)]).toEqual([[true, true, false], [2], []]);
    s = tocar(s, "q", polo(2));
    expect([conducen(s, "q"), giro(s, "m"), s.fundidos.size, textos(s)]).toEqual([[true, true, true], 1, 0, []]);
  });

  it("sin potencial en el polo: «F1 fundido en 3-4»; el polo fuera de rango va al último", () => {
    let s = entrar(motor("proteccion.fusible_tripolar", "F1", ["t:L2"]));
    s = tocar(s, "q", polo(1));
    expect(textos(s)).toEqual(["F1 fundido en 3-4"]);
    s = tocar(s, "q", polo(7));
    expect([...s.fundidos.get("q")!].sort()).toEqual([1, 2]);
  });

  it("de un polo (mando): «F1 fundido en L1»; sin etiqueta, «Fusible sin etiqueta fundido en L1»", () => {
    const s = tocar(entrar(lampara("proteccion.fusible", "F1")), "q", polo(2));
    expect([encendida(s, "h"), [...s.fundidos.get("q")!], textos(s)]).toEqual([false, [0], ["F1 fundido en L1"]]);
    expect(textos(tocar(entrar(lampara("proteccion.fusible", "")), "q", PALANCA))).toEqual(["Fusible sin etiqueta fundido en L1"]);
  });
});

describe("térmico: un clic lo dispara y otro lo rearma (ajuste 2)", () => {
  it("disparado: sus polos siguen cerrados, 95-96 abre, K1 cae y M1 para; rearmado, K1 no vuelve solo", () => {
    const { doc, comp } = inversionPotencia();
    let s = pulsar(entrar(doc.hojas[0]!), comp.s1);
    expect([tension(s, "K1"), giro(s, comp.m1)]).toEqual([true, 1]);
    s = tocar(s, comp.f2, PALANCA);
    expect(conducen(s, comp.f2)).toEqual([true, true, true]);
    expect([conducen(s, comp.f2Contacto), tension(s, "K1"), giro(s, comp.m1), s.protecciones.get(comp.f2), textos(s)]).toEqual([[false], false, 0, "disparada", ["F2 disparó (sobrecarga)"]]);
    expect(accionDe(s, comp.f2, DISPARO)).toBe("rearmar");
    s = tocar(s, comp.f2, DISPARO);
    expect([conducen(s, comp.f2Contacto), tension(s, "K1"), s.protecciones.size, textos(s)]).toEqual([[true], true, 0, []]);
  });

  it("el clic en 95-96 también lo dispara y lo rearma", () => {
    const { doc, comp } = inversionPotencia();
    let s = pulsar(entrar(doc.hojas[0]!), comp.s1);
    s = tocar(s, comp.f2Contacto, PALANCA);
    expect([s.protecciones.get(comp.f2), tension(s, "K1"), textos(s)]).toEqual(["disparada", false, ["F2 disparó (sobrecarga)"]]);
    s = tocar(s, comp.f2Contacto, PALANCA);
    expect(s.protecciones.size).toBe(0);
  });

  it("97-98 cierra con el térmico disparado; el clic en 97-98 o en F2 lo maneja; sin su F, nada", () => {
    const h = circuito(
      [
        ["l", "fuente.fase", "L1"],
        ["n", "fuente.neutro", "N"],
        ["f", "proteccion.termico", "F2"],
        ["a", "termico.contacto_na", "F2"],
        ["b", "termico.contacto_nc", "F3"],
        ["h", "senalizacion.lampara", "H1"],
      ],
      [
        ["l:L", "a:97", "b:95"],
        ["a:98", "h:X1"],
        ["h:X2", "n:N"],
      ],
    );
    let s = entrar(h);
    expect([encendida(s, "h"), conducen(s, "a"), conducen(s, "f")]).toEqual([false, [false], [true, true, true]]);
    s = tocar(s, "a", PALANCA);
    expect([encendida(s, "h"), conducen(s, "a"), s.protecciones.get("f"), textos(s)]).toEqual([true, [true], "disparada", ["F2 disparó (sobrecarga)"]]);
    s = tocar(s, "f", PALANCA);
    expect([encendida(s, "h"), s.protecciones.size]).toEqual([false, 0]);
    // 95-96 de F3: no hay térmico F3, no responde.
    expect(accionDe(s, "b", PALANCA)).toBeNull();
  });

  it("sin etiqueta: «Relé térmico sin etiqueta disparó (sobrecarga)»", () => {
    expect(textos(tocar(entrar(motor("proteccion.termico", "")), "q", PALANCA))).toEqual(["Relé térmico sin etiqueta disparó (sobrecarga)"]);
  });
});

describe("protecciones: detenida, reentrada y documento", () => {
  it("detenida (corto), tocar no hace nada", () => {
    const { doc, comp } = corto();
    const h = doc.hojas[0]!;
    const s = pulsar(entrar({ ...h, componentes: [...h.componentes, { id: "qx", tipo: "proteccion.termomagnetica_unipolar", x: 50, y: 50, rot: 0, espejado: false, etiqueta: "Q9", params: {} }] }), comp.s1!);
    expect(s.detenida?.tipo).toBe("corto");
    expect([accionDe(s, "qx", PALANCA), tocar(s, "qx", PALANCA).protecciones.size]).toEqual([null, 0]);
  });

  it("volver a entrar: todo cerrado; la hoja y el documento no cambian (no van al .brn)", () => {
    const { doc, comp } = inversionPotencia();
    const antes = serializar(doc);
    let s = entrar(doc.hojas[0]!);
    s = tocar(tocar(tocar(s, comp.q1, PALANCA), comp.f2, PALANCA), comp.f1, PALANCA);
    expect([s.protecciones.size, s.fundidos.size]).toEqual([2, 1]);
    expect(serializar(doc)).toBe(antes);
    expect(antes).not.toMatch(/abierta|disparada|fundid/);
    const otra = entrar(doc.hojas[0]!);
    expect([otra.protecciones.size, otra.fundidos.size, conducen(otra, comp.q1)]).toEqual([0, 0, [true, true, true]]);
  });
});
