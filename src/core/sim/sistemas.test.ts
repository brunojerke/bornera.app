// Sistemas por fuente (T49, fase 6c; D-6c-9 B, D-T49-1 B; docs/plan-T49.md).
// La red es un sistema y cada G o T con etiqueta, otro. Un cable entre dos
// sistemas los une y equipara esos dos potenciales: no es corto. Otro entre
// potenciales distintos no equiparados del sistema unido sí lo es, de todo el
// lazo. Una carga enciende solo entre potenciales de un sistema (o de uno
// unido) y el motor gira solo con las tres fases de su propio sistema.
//
// Cada caso se arma también con los componentes y los cables al revés (y cada
// cable dado vuelta): tiene que dar lo mismo. Sin contactos en el lazo, el
// corto por cables de la netlist (`enCorto`) y el del motor coinciden, red por red.
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { entrarSimulacion, textoAvisoSim, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";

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

/** La misma hoja con los componentes y los cables en el orden inverso, y cada cable dado vuelta. */
function alReves(h: Hoja): Hoja {
  return { ...h, componentes: [...h.componentes].reverse(), cables: [...h.cables].reverse().map((c) => ({ ...c, desde: c.hasta, hasta: c.desde })) };
}

function entrar(h: Hoja): Simulacion {
  const e = entrarSimulacion(h);
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

/** Lo que importa de una hoja al entrar a Simular, sin índices (que dependen del orden). */
function resumen(h: Hoja) {
  const s = entrar(h);
  const n = s.netlist;
  const bornesDe = (redes: readonly number[]) => redes.flatMap((i) => n.redes[i]!.bornes.map((b) => `${b.comp}:${b.borne}`)).sort();
  const d = s.detenida;
  return {
    enCorto: bornesDe(n.enCorto),
    corto: d?.tipo === "corto" ? { bornes: bornesDe(d.redes), nombres: [...d.nombres].sort() } : null,
    avisos: s.avisos.map(textoAvisoSim).sort(),
    encendidas: n.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])).sort(),
    giros: Object.fromEntries(n.motores.map((m, i) => [m.comp, s.giros[i]])),
    fundidos: [...s.fundidos.keys()].sort(),
  };
}

/** El resumen, igual con la hoja al revés. Con `soloCables`, el corto de la netlist y el del motor, red por red. */
function caso(h: Hoja, soloCables = true) {
  const r = resumen(h);
  expect(resumen(alReves(h)), "al revés").toEqual(r);
  if (soloCables) expect(r.enCorto, "enCorto = corto del motor").toEqual(r.corto?.bornes ?? []);
  return r;
}

// L y N de la red; T1 con el primario en L-N.
const RED: [string, string, string?][] = [["l", "fuente.fase", "L"], ["n", "fuente.neutro", "N"], ["t1", MONO, "T1"]];
const PRIMARIO = [["l:L", "t1:1U1"], ["n:N", "t1:1U2"]];

describe("sistemas: unión por un cable y corto con el segundo (D-6c-9 B)", () => {
  it("2U2 de T1 a N: no es corto, y H1 entre 2U1 y N enciende; sin ese cable, no", () => {
    const comps: [string, string, string?][] = [...RED, ["h1", LAMPARA, "H1"]];
    const unida = caso(circuito(comps, [...PRIMARIO, ["t1:2U2", "n:N"], ["t1:2U1", "h1:X1"], ["h1:X2", "n:N"]]));
    expect(unida.corto).toBeNull();
    expect(unida.encendidas).toEqual(["h1", "t1"]);
    const sola = caso(circuito(comps, [...PRIMARIO, ["t1:2U1", "h1:X1"], ["h1:X2", "n:N"]]));
    expect(sola.corto).toBeNull();
    expect(sola.encendidas).toEqual(["t1"]);
  });

  it("además 2U1 a L: corto de todo el lazo (L, T1.2U1, N y T1.2U2), con las dos redes", () => {
    const r = caso(circuito(RED, [...PRIMARIO, ["t1:2U2", "n:N"], ["t1:2U1", "l:L"]]));
    expect(r.corto?.nombres).toEqual(["L", "N", "T1.2U1", "T1.2U2"]);
    expect(r.enCorto).toEqual(["l:L", "n:N", "t1:1U1", "t1:1U2", "t1:2U1", "t1:2U2"]);
  });

  it("dos cables al mismo potencial (2U2 a dos Neutro «N»): no es corto", () => {
    const comps: [string, string, string?][] = [...RED, ["n2", "fuente.neutro", "N"]];
    const r = caso(circuito(comps, [...PRIMARIO, ["t1:2U2", "n:N"], ["t1:2U2", "n2:N"]]));
    expect(r.corto).toBeNull();
    expect(r.enCorto).toEqual([]);
  });

  it("con un fusible en el segundo cable, o en el primero, lo funde y sigue (todo el lazo; el fusible es un contacto: enCorto no lo ve)", () => {
    const comps: [string, string, string?][] = [...RED, ["f1", "proteccion.fusible", "F1"]];
    const enElSegundo = caso(circuito(comps, [...PRIMARIO, ["t1:2U2", "n:N"], ["t1:2U1", "f1:1"], ["f1:2", "l:L"]]), false);
    const enElPrimero = caso(circuito(comps, [...PRIMARIO, ["t1:2U2", "f1:1"], ["f1:2", "n:N"], ["t1:2U1", "l:L"]]), false);
    for (const r of [enElSegundo, enElPrimero]) {
      expect(r.enCorto).toEqual([]);
      expect(r.corto).toBeNull();
      expect(r.fundidos).toEqual(["f1"]);
    }
    expect(enElSegundo.avisos).toEqual(["F1 fundido en T1.2U1: cortocircuito entre L, T1.2U1, N y T1.2U2"]);
    expect(enElPrimero.avisos).toEqual(["F1 fundido en T1.2U2: cortocircuito entre L, T1.2U1, N y T1.2U2"]);
  });
});

describe("sistemas: tres en cadena", () => {
  // T2 con el primario en el secundario de T1 (encadenados).
  const comps: [string, string, string?][] = [...RED, ["t2", MONO, "T2"], ["n2", "fuente.neutro", "N"]];
  const cadena = [...PRIMARIO, ["t1:2U1", "t2:1U1"], ["t1:2U2", "t2:1U2"]];

  it("A–B–C por un mismo potencial y C–A al ya equiparado (un camino que vuelve a N): no es corto", () => {
    const r = caso(circuito(comps, [...cadena, ["n:N", "t1:2U2"], ["t1:2U2", "t2:2U2"], ["t2:2U2", "n2:N"]]));
    expect(r.corto).toBeNull();
    expect(r.encendidas).toEqual(["t1", "t2"]);
  });

  it("A–B–C por potenciales distintos sin corto; C–A a otro potencial: corto de los tres cables", () => {
    const sin = [...cadena, ["n:N", "t1:2U2"], ["t1:2U1", "t2:2U2"]];
    expect(caso(circuito(comps, sin)).corto).toBeNull();
    const r = caso(circuito(comps, [...sin, ["t2:2U1", "l:L"]]));
    expect(r.corto?.nombres).toEqual(["L", "N", "T1.2U1", "T1.2U2", "T2.2U1", "T2.2U2"]);
  });

  it("A–B–C por un mismo potencial; C–A a otro potencial: corto", () => {
    const r = caso(circuito(comps, [...cadena, ["n:N", "t1:2U2"], ["t1:2U2", "t2:2U2"], ["t2:2U1", "l:L"]]));
    expect(r.corto?.nombres).toEqual(["L", "N", "T1.2U2", "T2.2U1", "T2.2U2"]);
  });
});

describe("sistemas: cargas entre fuentes", () => {
  it("H1 entre 2U1 y 2U2 sin unión: enciende (el secundario solo alimenta); entre L y 2U1, no", () => {
    const comps: [string, string, string?][] = [...RED, ["h1", LAMPARA, "H1"], ["h2", LAMPARA, "H2"]];
    const r = caso(circuito(comps, [...PRIMARIO, ["t1:2U1", "h1:X1"], ["h1:X2", "t1:2U2"], ["l:L", "h2:X1"], ["h2:X2", "t1:2U1"]]));
    expect(r.corto).toBeNull();
    expect(r.encendidas).toEqual(["h1", "t1"]);
    expect(r.avisos).toEqual([]);
  });

  it("G1 sola: L+ y M encienden H1; entre L+ y N, no (antes de T49 encendía)", () => {
    const comps: [string, string, string?][] = [["n", "fuente.neutro", "N"], ["g1", "fuente.continua", "G1"], ["h1", LAMPARA, "H1"], ["h2", LAMPARA, "H2"]];
    const r = caso(circuito(comps, [["g1:L+", "h1:X1", "h2:X1"], ["h1:X2", "g1:M"], ["h2:X2", "n:N"]]));
    expect(r.encendidas).toEqual(["h1"]);
  });
});

describe("sistemas: M y relé de fases con las fases de su propio sistema (nota (c) de 0.1.7)", () => {
  const comps: [string, string, string?][] = [["t", "fuente.trifasica_n"], ["t2", TRIFASICO, "T2"], ["m", "motor.trifasico", "M1"]];
  // T50: el primario de T2 en L1, L2 y L3 (sin él, el secundario no tiene tensión).
  const P = [["t:L1", "t2:1U"], ["t:L2", "t2:1V"], ["t:L3", "t2:1W"]];

  it("M1 en 2U, 2V y 2W de T2: gira horario; en 2U, 2W y 2V, antihorario", () => {
    expect(caso(circuito(comps, [...P, ["t2:2U", "m:U"], ["t2:2V", "m:V"], ["t2:2W", "m:W"]])).giros).toEqual({ m: 1 });
    expect(caso(circuito(comps, [...P, ["t2:2U", "m:U"], ["t2:2W", "m:V"], ["t2:2V", "m:W"]])).giros).toEqual({ m: -1 });
  });

  it("M1 en L1 de la red y 2V y 2W de T2: no gira y avisa falta de fase, también con 2N unido a N", () => {
    for (const extra of [[], [["t2:2N", "t:N"]]]) {
      const r = caso(circuito(comps, [...P, ["t:L1", "m:U"], ["t2:2V", "m:V"], ["t2:2W", "m:W"], ...extra]));
      expect(r.giros).toEqual({ m: 0 });
      expect(r.avisos).toEqual(["Falta de fase en M1"]);
      expect(r.corto).toBeNull();
    }
  });

  it("fase-fase: L1 unida a 2U de T2 y M1 en L1, 2V y 2W: el grupo toma L1, la menor, y avisa falta de fase; una lámpara entre L1 y 2V enciende (unidos)", () => {
    const r = caso(circuito([...comps, ["h1", LAMPARA, "H1"]], [...P, ["t:L1", "t2:2U", "m:U", "h1:X1"], ["t2:2V", "m:V", "h1:X2"], ["t2:2W", "m:W"]]));
    expect(r.corto).toBeNull();
    expect(r.giros).toEqual({ m: 0 });
    expect(r.avisos).toEqual(["Falta de fase en M1"]);
    expect(r.encendidas).toEqual(["h1"]);
  });

  it("el relé de fases en 2U, 2V y 2W de T2 acciona; en L1, 2V y 2W, no", () => {
    const rel: [string, string, string?][] = [["t", "fuente.trifasica_n"], ["t2", TRIFASICO, "T2"], ["f", "rele.fases", "F3"]];
    expect(entrar(circuito(rel, [...P, ["t2:2U", "f:L1"], ["t2:2V", "f:L2"], ["t2:2W", "f:L3"]])).fases).toEqual([true]);
    expect(entrar(circuito(rel, [...P, ["t:L1", "f:L1"], ["t2:2V", "f:L2"], ["t2:2W", "f:L3"]])).fases).toEqual([false]);
  });
});

describe("sistemas: la netlist", () => {
  it("«sistemas» y «sistemaDe»: por primera aparición en los potenciales, el mismo orden con los cables y los componentes en otro orden; una Fase «T1.2U1» es de T1", () => {
    const h = circuito(
      [...RED, ["g10", "fuente.continua", "G10"], ["g2", "fuente.continua", "G2"], ["f", "fuente.fase", "T1.2U1"], ["h", LAMPARA, "H1"]],
      [...PRIMARIO, ["t1:2U1", "f:L", "h:X1"], ["h:X2", "t1:2U2", "n:N"], ["g2:M", "n:N"], ["g10:L+", "h:X1"]],
    );
    /** Los componentes y los cables corridos a la mitad (otro orden que `alReves`). */
    const corrida = (x: Hoja): Hoja => {
      const rotar = <T>(v: readonly T[]) => [...v.slice(v.length >> 1), ...v.slice(0, v.length >> 1)];
      return { ...x, componentes: rotar(x.componentes), cables: rotar(x.cables) };
    };
    const n = armarNetlist(h);
    expect(n.sistemas).toEqual(["", "G2", "G10", "T1"]);
    expect(n.potenciales.map((p, i) => `${p.nombre}:${n.sistemas[n.sistemaDe[i]!]}`)).toEqual(["G2.L+:G2", "G10.L+:G10", "L:", "T1.2U1:T1", "G2.M:G2", "G10.M:G10", "N:", "T1.2U2:T1"]);
    for (const [nombre, otra] of [["al revés", alReves(h)], ["corrida", corrida(h)], ["corrida al revés", corrida(alReves(h))]] as const) {
      const m = armarNetlist(otra);
      expect(m.sistemas, nombre).toEqual(n.sistemas);
      expect(m.potenciales.map((p) => p.nombre), nombre).toEqual(n.potenciales.map((p) => p.nombre));
      expect(m.sistemaDe, nombre).toEqual(n.sistemaDe);
    }
  });
});
