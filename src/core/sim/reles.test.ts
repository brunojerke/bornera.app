// Relés (T46; D-6b-3, D-6b-14 A, ajuste 4 de la fase; docs/plan-T46.md): el
// de control de fases acciona sus 11-14 y 11-12 con tres fases distintas en
// secuencia directa, itera con las bobinas (un contacto suyo que corta su
// medición oscila) y avisa la falta o la secuencia invertida solo en el estado
// final; el de sobrecorriente se dispara y se rearma a mano como el térmico,
// sus polos conducen siempre y no corta un corto. Las etiquetas cruzadas
// quedan en reposo con R2 (ajuste 1 de Bruno). Nada de esto va al documento.
import { describe, expect, it } from "vitest";
import { serializar } from "../io";
import { crearDocumento, type Cable, type Componente, type Hoja } from "../model/documento";
import { textoAviso, validar } from "../model/validaciones";
import { accionDe, entrarSimulacion, iniciar, pulsar, soltar, textoAvisoSim, topePorDefecto, tocar, type Simulacion, type Toque } from "./motor";
import { armarNetlist } from "./netlist";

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

const CLIC: Toque = { disparo: false, polo: 0 };
const textos = (s: Simulacion) => s.nuevos.map(textoAvisoSim);
const todos = (s: Simulacion) => s.avisos.map(textoAvisoSim);
const encendida = (s: Simulacion, comp: string) => s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === comp)]!;
const conduce = (s: Simulacion, comp: string) => s.conducen[s.netlist.contactos.findIndex((c) => c.comp === comp)]!;
const conducenPolos = (s: Simulacion, comp: string) => s.netlist.contactos.flatMap((c, i) => (c.comp === comp ? [s.conducen[i]!] : []));
const fases = (s: Simulacion, comp: string) => s.fases[s.netlist.relesFases.findIndex((r) => r.comp === comp)]!;
const tension = (s: Simulacion, etiqueta: string) => s.tension[s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta)]!;
const giro = (s: Simulacion, comp: string) => s.giros[s.netlist.motores.findIndex((m) => m.comp === comp)]!;

/**
 * Trifásica con neutro → relé de fases F3 con L1, L2 y L3 en los bornes de `medida` (de la fuente:
 * "L1", "L2", "L3", "N" o null, suelto). Su 11-14 prende H1 y su 11-12, H2, desde L1.
 */
function rele(medida: (string | null)[], etiqueta = "F3"): Hoja {
  const nodos: string[][] = [
    ["t:L1", "na:11", "nc:11"],
    ["na:14", "h1:X1"],
    ["nc:12", "h2:X1"],
    ["t:N", "h1:X2", "h2:X2"],
  ];
  medida.forEach((b, k) => {
    if (b === null) return;
    const nodo = nodos.find((x) => x[0] === `t:${b}`);
    if (nodo) nodo.push(`f:L${k + 1}`);
    else nodos.push([`t:${b}`, `f:L${k + 1}`]);
  });
  return circuito(
    [
      ["t", "fuente.trifasica_n", ""],
      ["f", "rele.fases", etiqueta],
      ["na", "rele.contacto_na", etiqueta],
      ["nc", "rele.contacto_nc", etiqueta],
      ["h1", "senalizacion.lampara", "H1"],
      ["h2", "senalizacion.lampara", "H2"],
    ],
    nodos,
  );
}

describe("relé de control de fases (T46): cuándo acciona", () => {
  it("L1-L2-L3 y sus rotaciones: accionado, 11-14 cierra y 11-12 abre; sin avisos", () => {
    for (const medida of [
      ["L1", "L2", "L3"],
      ["L2", "L3", "L1"],
      ["L3", "L1", "L2"],
    ]) {
      const s = entrar(rele(medida));
      expect(fases(s, "f"), medida.join("-")).toBe(true);
      expect(conduce(s, "na")).toBe(true);
      expect(conduce(s, "nc")).toBe(false);
      expect([encendida(s, "h1"), encendida(s, "h2")]).toEqual([true, false]);
      expect(s.avisos).toEqual([]);
    }
  });

  it("secuencia invertida (cambiar dos fases): reposo y «Secuencia invertida en F3»", () => {
    for (const medida of [
      ["L2", "L1", "L3"],
      ["L1", "L3", "L2"],
      ["L3", "L2", "L1"],
    ]) {
      const s = entrar(rele(medida));
      expect(fases(s, "f"), medida.join("-")).toBe(false);
      expect([encendida(s, "h1"), encendida(s, "h2")]).toEqual([false, true]);
      expect(textos(s)).toEqual(["Secuencia invertida en F3"]);
    }
  });

  it("falta de fase (1 fase, 2 fases, L1-L1-L2, L1-L2-N): reposo y «Falta de fase en F3»", () => {
    for (const medida of [
      ["L1", null, null],
      ["L1", "L2", null],
      ["L1", "L1", "L2"],
      ["L1", "L2", "N"],
    ]) {
      const s = entrar(rele(medida));
      expect(fases(s, "f"), String(medida)).toBe(false);
      expect([encendida(s, "h1"), encendida(s, "h2")]).toEqual([false, true]);
      expect(textos(s), String(medida)).toEqual(["Falta de fase en F3"]);
    }
  });

  it("sin fases (suelto o solo N): reposo, sin aviso", () => {
    for (const medida of [
      [null, null, null],
      ["N", null, null],
    ]) {
      const s = entrar(rele(medida));
      expect(fases(s, "f")).toBe(false);
      expect(s.avisos).toEqual([]);
    }
  });

  it("sin etiqueta: «… en un relé de fases sin etiqueta»", () => {
    const h = rele(["L1", "L2", null], "F3");
    h.componentes.find((c) => c.id === "f")!.etiqueta = "";
    expect(textos(entrar(h))).toEqual(["Falta de fase en un relé de fases sin etiqueta"]);
    const g = rele(["L2", "L1", "L3"], "F3");
    g.componentes.find((c) => c.id === "f")!.etiqueta = "";
    expect(textos(entrar(g))).toEqual(["Secuencia invertida en un relé de fases sin etiqueta"]);
  });

  it("no conduce ni es carga: sin «Cortocircuito» ni «cargas en serie» nuevos", () => {
    // Los bornes del relé unen L1, L2 y L3 solo si conduce: no hay corto.
    const s = entrar(rele(["L1", "L2", "L3"]));
    expect(s.detenida).toBeNull();
    expect(s.netlist.cargas.map((c) => c.comp)).toEqual(["h1", "h2"]);
    expect(s.netlist.contactos.map((c) => c.comp)).toEqual(["na", "nc"]);
    // L1 → H1 → (nodo con L1 del relé) → H2 → N: el borne del relé es «otro», como el del M: sin «Cargas en serie»
    // (y esa red no tiene potencial: el relé queda sin fases y no avisa).
    const h = circuito(
      [
        ["l", "fuente.fase", "L1"],
        ["n", "fuente.neutro", "N"],
        ["h1", "senalizacion.lampara", "H1"],
        ["h2", "senalizacion.lampara", "H2"],
        ["f", "rele.fases", "F3"],
      ],
      [
        ["l:L", "h1:X1"],
        ["h1:X2", "h2:X1", "f:L1"],
        ["h2:X2", "n:N"],
      ],
    );
    const e = entrar(h);
    expect(todos(e)).toEqual([]);
    expect(fases(e, "f")).toBe(false);
  });

  it("perder una fase, recuperarla y volver a perderla: dos avisos; seguir en falta no repite", () => {
    // L3 del relé llega por un pulsador NC S1: apretarlo deja el relé sin L3.
    const h = circuito(
      [
        ["t", "fuente.trifasica", ""],
        ["f", "rele.fases", "F3"],
        ["s", "pulsador.nc", "S1"],
        ["s2", "pulsador.na", "S2"],
      ],
      [
        ["t:L1", "f:L1", "s2:13"],
        ["t:L2", "f:L2"],
        ["t:L3", "s:11"],
        ["s:12", "f:L3"],
      ],
    );
    let s = entrar(h);
    expect(fases(s, "f")).toBe(true);
    s = pulsar(s, "s");
    expect(textos(s)).toEqual(["Falta de fase en F3"]);
    s = pulsar(s, "s2");
    expect(textos(s)).toEqual([]);
    // Soltar S1 vuelve L3 (acciona, sin aviso); apretarlo otra vez la pierde de nuevo.
    s = soltar(s, "s");
    expect([fases(s, "f"), textos(s)]).toEqual([true, []]);
    s = pulsar(s, "s");
    expect(textos(s)).toEqual(["Falta de fase en F3"]);
    expect(todos(s).filter((t) => t === "Falta de fase en F3")).toHaveLength(2);
  });
});

describe("relé de fases: el lazo y la iteración", () => {
  /** L1 del relé llega por su propio contacto `tipo` (11-12 u 11-14) desde L1; L2 y L3, directo. */
  function lazo(tipo: "rele.contacto_nc" | "rele.contacto_na"): Hoja {
    const otro = tipo === "rele.contacto_nc" ? "12" : "14";
    return circuito(
      [
        ["t", "fuente.trifasica", ""],
        ["f", "rele.fases", "F3"],
        ["c", tipo, "F3"],
      ],
      [
        ["t:L1", "c:11"],
        [`c:${otro}`, "f:L1"],
        ["t:L2", "f:L2"],
        ["t:L3", "f:L3"],
      ],
    );
  }

  it("su 11-12 corta su L1: acciona, se corta, vuelve: «Oscila: F3» y se detiene, sin avisos de fases (ajuste 4)", () => {
    const s = entrar(lazo("rele.contacto_nc"));
    expect(s.detenida).toEqual({ tipo: "oscila", etiquetas: ["F3"] });
    expect(textos(s)).toEqual(["Oscila: F3"]);
    expect(s.avisos.some((a) => a.tipo === "rele_fases")).toBe(false);
  });

  it("su 11-14 lleva su L1: queda en reposo, con «Falta de fase en F3» (no se detiene)", () => {
    const s = entrar(lazo("rele.contacto_na"));
    expect(s.detenida).toBeNull();
    expect(fases(s, "f")).toBe(false);
    expect(conduce(s, "c")).toBe(false);
    expect(textos(s)).toEqual(["Falta de fase en F3"]);
  });

  it("el relé y las K, en orden natural de etiquetas: F1 antes que K2 («Carrera entre F1 y K2»), K1 antes que Z1", () => {
    // K2 se alimenta por el 11-12 de F1: al entrar quieren cambiar F1 (fases bien) y K2; cambia F1, abre su 11-12 y K2 ya no.
    const carrera = (rel: string, k: string) =>
      circuito(
        [
          ["t", "fuente.trifasica_n", ""],
          ["f", "rele.fases", rel],
          ["c", "rele.contacto_nc", rel],
          ["k", "contactor.bobina", k],
        ],
        [
          ["t:L1", "f:L1", "c:11"],
          ["t:L2", "f:L2"],
          ["t:L3", "f:L3"],
          ["c:12", "k:A1"],
          ["k:A2", "t:N"],
        ],
      );
    const a = entrar(carrera("F1", "K2"));
    expect(todos(a)).toEqual(["Carrera entre F1 y K2"]);
    expect([fases(a, "f"), tension(a, "K2")]).toEqual([true, false]);
    // Con el relé «Z1», cambia primero K1: la bobina sube y después el relé abre su 11-12 y la baja; no hay carrera.
    const b = entrar(carrera("Z1", "K1"));
    expect(todos(b)).toEqual([]);
    expect([fases(b, "f"), tension(b, "K1")]).toEqual([true, false]);
  });

  it("el tope cuenta los relés de fases: 2 × (bobinas + relés) + 50", () => {
    expect(topePorDefecto(armarNetlist(rele(["L1", "L2", "L3"])))).toBe(2 * 1 + 50);
  });
});

/**
 * Trifásica → Q1 (TM) → F4 (sobrecorriente) → M1, y en el mando, desde L1: el 11-12 de F4 alimenta K1
 * y su 11-14, la lámpara de alarma H1.
 */
function sobre(etiqueta = "F4", conQ = true): Hoja {
  const comps: [string, string, string?][] = [
    ["t", "fuente.trifasica_n", ""],
    ["f", "proteccion.sobrecorriente", etiqueta],
    ["m", "motor.trifasico", "M1"],
    ["nc", "rele.contacto_nc", etiqueta],
    ["na", "rele.contacto_na", etiqueta],
    ["k", "contactor.bobina", "K1"],
    ["h", "senalizacion.lampara", "H1"],
  ];
  if (conQ) comps.push(["q", "proteccion.termomagnetica_tripolar", "Q1"]);
  const entrada = conQ
    ? [
        ["t:L1", "q:1", "nc:11", "na:11"],
        ["t:L2", "q:3"],
        ["t:L3", "q:5"],
        ["q:2", "f:1"],
        ["q:4", "f:3"],
        ["q:6", "f:5"],
      ]
    : [
        ["t:L1", "f:1", "nc:11", "na:11"],
        ["t:L2", "f:3"],
        ["t:L3", "f:5"],
      ];
  return circuito(comps, [
    ...entrada,
    ["f:2", "m:U"],
    ["f:4", "m:V"],
    ["f:6", "m:W"],
    ["nc:12", "k:A1"],
    ["na:14", "h:X1"],
    ["t:N", "k:A2", "h:X2"],
  ]);
}

describe("relé de sobrecorriente (T46)", () => {
  it("al entrar está rearmado (D-6b-11): sus polos conducen, M1 gira, 11-12 cerrado y 11-14 abierto", () => {
    const s = entrar(sobre());
    expect(s.protecciones.size).toBe(0);
    expect(conducenPolos(s, "f")).toEqual([true, true, true]);
    expect(giro(s, "m")).toBe(1);
    expect([tension(s, "K1"), encendida(s, "h")]).toEqual([true, false]);
  });

  it("un clic lo dispara: «F4 disparó (sobrecorriente)», sus polos siguen cerrados, 11-12 abre (K1 cae) y 11-14 cierra (H1)", () => {
    const s0 = entrar(sobre());
    expect(accionDe(s0, "f", CLIC)).toBe("disparar");
    const s = tocar(s0, "f", CLIC);
    expect(textos(s)).toEqual(["F4 disparó (sobrecorriente)"]);
    expect(s.protecciones.get("f")).toBe("disparada");
    expect(conducenPolos(s, "f")).toEqual([true, true, true]);
    expect([conduce(s, "nc"), conduce(s, "na")]).toEqual([false, true]);
    expect([tension(s, "K1"), encendida(s, "h")]).toEqual([false, true]);
    // Otro clic, también en sus contactos, rearma sin aviso.
    for (const comp of ["f", "nc", "na"]) {
      expect(accionDe(s, comp, CLIC)).toBe("rearmar");
      const r = tocar(s, comp, CLIC);
      expect(textos(r)).toEqual([]);
      expect(r.protecciones.size).toBe(0);
      expect([tension(r, "K1"), encendida(r, "h")]).toEqual([true, false]);
    }
    // Y un clic en un contacto también dispara.
    expect(textos(tocar(s0, "na", CLIC))).toEqual(["F4 disparó (sobrecorriente)"]);
  });

  it("sin etiqueta: «Relé de sobrecorriente sin etiqueta disparó (sobrecorriente)»", () => {
    const h = circuito([["f", "proteccion.sobrecorriente", ""]], []);
    expect(textos(tocar(entrar(h), "f", CLIC))).toEqual(["Relé de sobrecorriente sin etiqueta disparó (sobrecorriente)"]);
  });

  it("no corta un corto: L1-L2 detrás de F4 lo corta Q1; sin Q1, se detiene", () => {
    const conCorto = (conQ: boolean) => {
      const h = sobre("F4", conQ);
      h.cables.push({ id: "corto", desde: { tipo: "borne", comp: "f", borne: "2" }, hasta: { tipo: "borne", comp: "f", borne: "4" }, codos: [] });
      return h;
    };
    const s = entrar(conCorto(true));
    expect(textos(s)).toContain("Q1 disparó: cortocircuito entre L1 y L2");
    expect(s.protecciones.get("q")).toBe("disparada");
    expect(s.protecciones.has("f")).toBe(false);
    const t = entrar(conCorto(false));
    expect(t.detenida?.tipo).toBe("corto");
    expect(t.protecciones.size).toBe(0);
  });

  it("salir y entrar: rearmado otra vez; el documento y su `.brn` no cambian", () => {
    const h = sobre();
    const doc = crearDocumento({ titulo: "Relés", autor: "", fecha: "2026-11-28" });
    doc.hojas[0] = h;
    const antes = serializar(doc);
    const s = tocar(entrar(h), "f", CLIC);
    expect(s.protecciones.get("f")).toBe("disparada");
    expect(serializar(doc)).toBe(antes);
    expect(entrar(h).protecciones.size).toBe(0);
  });
});

describe("etiquetas cruzadas (ajuste 1 de T46): reposo y R2", () => {
  /** L1 → contacto `tipo` con `etiqueta` → H1 → N, más `extra` (componentes y nodos). */
  function cruzado(tipo: string, etiqueta: string, extra: [string, string, string?][], nodos: string[][]): Hoja {
    const [a, b] = tipo === "rele.contacto_na" ? ["11", "14"] : tipo === "rele.contacto_nc" ? ["11", "12"] : tipo === "termico.contacto_nc" ? ["95", "96"] : ["97", "98"];
    return circuito(
      [["t", "fuente.trifasica_n", ""], ["c", tipo, etiqueta], ["h", "senalizacion.lampara", "H1"], ...extra],
      [["t:L1", `c:${a}`], [`c:${b}`, "h:X1"], ["h:X2", "t:N"], ...nodos],
    );
  }
  const r2 = (h: Hoja) => validar(h, ["R2"]).map(textoAviso);

  it("11-14 con la etiqueta de una K con tensión: abierto, «No hay ningún relé K1 para este contacto.»", () => {
    const h = cruzado("rele.contacto_na", "K1", [["k", "contactor.bobina", "K1"]], [["t:L2", "k:A1"], ["k:A2", "t:N"]]);
    const s = entrar(h);
    expect(tension(s, "K1")).toBe(true);
    expect(conduce(s, "c")).toBe(false);
    expect(r2(h)).toEqual(["No hay ningún relé K1 para este contacto."]);
  });

  it("11-12 con la etiqueta de una K con tensión: cerrado (en reposo), con R2", () => {
    const h = cruzado("rele.contacto_nc", "K1", [["k", "contactor.bobina", "K1"]], [["t:L2", "k:A1"], ["k:A2", "t:N"]]);
    const s = entrar(h);
    expect(conduce(s, "c")).toBe(true);
    expect(r2(h)).toEqual(["No hay ningún relé K1 para este contacto."]);
  });

  it("11-14 con la etiqueta de un térmico disparado: abierto, con R2", () => {
    const h = cruzado("rele.contacto_na", "F2", [["f", "proteccion.termico", "F2"]], []);
    const s = tocar(entrar(h), "f", CLIC);
    expect(s.protecciones.get("f")).toBe("disparada");
    expect(conduce(s, "c")).toBe(false);
    expect(r2(h)).toEqual(["No hay ningún relé F2 para este contacto."]);
  });

  it("95-96 con la etiqueta de un relé de fases accionado: cerrado (en reposo), «No hay ningún relé térmico F3…»", () => {
    const h = cruzado("termico.contacto_nc", "F3", [["f", "rele.fases", "F3"]], [["t:L1", "f:L1"], ["t:L2", "f:L2"], ["t:L3", "f:L3"]]);
    const s = entrar(h);
    expect(fases(s, "f")).toBe(true);
    expect(conduce(s, "c")).toBe(true);
    expect(r2(h)).toEqual(["No hay ningún relé térmico F3 para este contacto."]);
  });

  it("97-98 con la etiqueta de un relé de sobrecorriente disparado: abierto, con R2, y el clic en él no lo maneja", () => {
    const h = cruzado("termico.contacto_na", "F4", [["f", "proteccion.sobrecorriente", "F4"]], []);
    const s = tocar(entrar(h), "f", CLIC);
    expect(s.protecciones.get("f")).toBe("disparada");
    expect(conduce(s, "c")).toBe(false);
    expect(accionDe(s, "c", CLIC)).toBeNull();
    expect(r2(h)).toEqual(["No hay ningún relé térmico F4 para este contacto."]);
  });

  it("con su relé, sin R2: 11-14 y 11-12 del relé de fases y del de sobrecorriente", () => {
    expect(r2(rele(["L1", "L2", "L3"]))).toEqual([]);
    expect(r2(sobre())).toEqual([]);
  });

  it("R4: un relé y un térmico con la misma etiqueta no entran a Simular", () => {
    const h = circuito(
      [
        ["f", "rele.fases", "F3"],
        ["g", "proteccion.termico", "F3"],
      ],
      [],
    );
    expect(validar(h, ["R4"]).map((a) => a.severidad)).toEqual(["error", "error"]);
    expect(entrarSimulacion(h).ok).toBe(false);
  });
});

describe("el estado de los relés no va al documento (T46, §1.3)", () => {
  it("la netlist lleva solo lo fijo; `.brn` igual; cada entrada recalcula desde el reposo", () => {
    const h = rele(["L1", "L2", "L3"]);
    const n = armarNetlist(h);
    expect(n.relesFases).toEqual([{ comp: "f", etiqueta: "F3", redes: [0, n.redDeBorne.get("f")!.get("L2")!, n.redDeBorne.get("f")!.get("L3")!] }]);
    const doc = crearDocumento({ titulo: "Relés", autor: "", fecha: "2026-11-28" });
    doc.hojas[0] = h;
    const antes = serializar(doc);
    const s = iniciar(n);
    expect(fases(s, "f")).toBe(true);
    expect(serializar(doc)).toBe(antes);
    // Una entrada nueva parte del reposo y recalcula: el mismo resultado, sin arrastrar nada.
    expect(entrar(h).fases).toEqual([true]);
  });
});
