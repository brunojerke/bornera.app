// Falta de fase con retardo (T60; D-TM-4 A, D-T60-1 y 2 A, ajustes 1 a 5 de
// Bruno, docs/plan-T60.md). Un motor en falta en un estado estable, con una
// protección que la dispare en su camino (térmico, guardamotor o 51), cuenta
// 10 s fijos; al vencer dispara la más cercana al motor y avisa «F1 disparó:
// falta de fase en M1». Cada paso se compara con el cálculo lento, también el
// reloj (`reloj()`), como en kt.test.ts.
import { describe, expect, it } from "vitest";
import { serializar } from "../io";
import { crearDocumento, type Cable, type Componente, type Hoja } from "../model/documento";
import { avanzar, entrarSimulacion, MS_FALTA, pausar, paso, proximo, pulsar, reanudar, soltar, textoAvisoSim, tocar, type Simulacion, type Toque } from "./motor";
import { SimulacionLenta } from "./prueba-motor";

/** Un componente: id, tipo, etiqueta y, en la bobina KT, su `tiempo`. */
type Comp = [id: string, tipo: string, etiqueta?: string, tiempo?: string];

/** Un circuito sin geometría: componentes y nodos de bornes "id:borne" unidos por cables. */
function circuito(comps: Comp[], nodos: string[][]): Hoja {
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta = "", tiempo]): Componente => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: tiempo === undefined ? {} : { tiempo } }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

const PALANCA: Toque = { disparo: false, polo: 0 };

/** La simulación y su cálculo lento, movidos juntos; cada paso compara también el reloj. */
class Doble {
  s: Simulacion;
  readonly lenta: SimulacionLenta;
  constructor(h: Hoja, pausada = false) {
    const e = entrarSimulacion(h, { pausada });
    if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
    this.s = e.sim;
    this.lenta = new SimulacionLenta(e.sim.netlist, undefined, pausada);
    this.comparar();
  }
  pulsar(...c: string[]): this {
    this.s = pulsar(this.s, ...c);
    this.lenta.pulsar(...c);
    return this.comparar();
  }
  soltar(...c: string[]): this {
    this.s = soltar(this.s, ...c);
    this.lenta.soltar(...c);
    return this.comparar();
  }
  tocar(comp: string, t: Toque = PALANCA): this {
    this.s = tocar(this.s, comp, t);
    this.lenta.tocar(comp, t);
    return this.comparar();
  }
  avanzar(hasta: number): this {
    this.s = avanzar(this.s, hasta);
    this.lenta.avanzar(hasta);
    return this.comparar();
  }
  paso(): this {
    this.s = paso(this.s);
    this.lenta.paso();
    return this.comparar();
  }
  pausar(): this {
    this.s = pausar(this.s);
    this.lenta.pausar();
    return this.comparar();
  }
  reanudar(): this {
    this.s = reanudar(this.s);
    this.lenta.reanudar();
    return this.comparar();
  }
  private comparar(): this {
    const f = this.lenta.foto();
    const s = this.s;
    expect([[...s.pulsados].sort(), s.tension, s.conducen, s.encendidas, s.giros, [...s.protecciones].sort(), s.detenida, s.avisos, s.nuevos]).toEqual([
      f.pulsados,
      f.tension,
      f.conducen,
      f.encendidas,
      f.giros,
      f.protecciones,
      f.detenida,
      f.avisos,
      f.nuevos,
    ]);
    expect({ tiempo: s.tiempo, salidas: s.salidas, vencen: s.vencen, vencidos: s.vencidos, vencenFalta: s.vencenFalta, faltasVencidas: s.faltasVencidas, proximo: proximo(s), espera: s.enCurso !== null }).toEqual({
      ...this.lenta.reloj(),
      proximo: this.lenta.proximo(),
      espera: this.lenta.espera,
    });
    return this;
  }
  /** Los textos de los avisos de la última operación. */
  get textos(): string[] {
    return this.s.nuevos.map(textoAvisoSim);
  }
  /** El estado de la protección `comp`: "cerrada", "abierta" o "disparada". */
  estado(comp: string): string {
    return this.s.protecciones.get(comp) ?? "cerrada";
  }
  giro(comp: string): number {
    return this.s.giros[this.s.netlist.motores.findIndex((m) => m.comp === comp)]!;
  }
  tension(etiqueta: string): boolean {
    return this.s.tension[this.s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta)]!;
  }
}

// Potencia: trifásica → Q1 (guardamotor) → K1 (principal) → F1 (térmico) → M1. Mando: L1 → 95-96 de F1 →
// S1 (13-14) → A1 de K1; A2 al neutro. Sin `retencion`, K1 sigue a S1; con ella, su 13-14 en paralelo con S1.
const POTENCIA: Comp[] = [
  ["t", "fuente.trifasica"],
  ["q", "proteccion.guardamotor", "Q1"],
  ["km", "contactor.principal", "K1"],
  ["f", "proteccion.termico", "F1"],
  ["m", "motor.trifasico", "M1"],
];
const MANDO: Comp[] = [
  ["n", "fuente.neutro", "N"],
  ["f95", "termico.contacto_nc", "F1"],
  ["s1", "pulsador.na", "S1"],
  ["k1", "contactor.bobina", "K1"],
];
const LINEA = [
  ["t:L1", "q:1"],
  ["t:L2", "q:3"],
  ["t:L3", "q:5"],
  ["q:2", "km:1"],
  ["q:4", "km:3"],
  ["q:6", "km:5"],
  ["km:2", "f:1"],
  ["km:4", "f:3"],
  ["km:6", "f:5"],
  ["f:2", "m:U"],
  ["f:4", "m:V"],
  ["f:6", "m:W"],
];
/** Sin un cable: el par de bornes de `LINEA` que se saca (la fase que falta). */
const sin = (nodos: string[][], ...fuera: string[]) => nodos.filter((n) => !fuera.some((b) => n.includes(b)));

function marchaParada(opciones: { fuera?: string[]; con95?: boolean; retencion?: boolean; extra?: Comp[]; nodos?: string[][] } = {}): Hoja {
  const { fuera = ["t:L3"], con95 = true, retencion = false, extra = [], nodos = [] } = opciones;
  const mando = con95 ? [["t:L1", "f95:95"], ["f95:96", "s1:13"]] : [["t:L1", "s1:13"]];
  const comps: Comp[] = [...POTENCIA, ...MANDO.filter(([id]) => con95 || id !== "f95"), ...extra];
  if (retencion) comps.push(["k13", "contactor.auxiliar_na", "K1"]);
  return circuito(comps, [...sin(LINEA, ...fuera), ...mando, ["s1:14", "k1:A1"], ["k1:A2", "n:N"], ...(retencion ? [["s1:13", "k13:13"], ["s1:14", "k13:14"]] : []), ...nodos]);
}

describe("falta de fase con retardo (T60)", () => {
  it("cuenta 10 s fijos desde el estado estable en falta: 9 999 no, 10 000 sí; dispara el térmico, no el guardamotor", () => {
    const d = new Doble(marchaParada());
    expect([d.s.vencenFalta, proximo(d.s)]).toEqual([[-1], null]);
    d.avanzar(2000).pulsar("s1");
    expect([d.tension("K1"), d.giro("m"), d.textos, d.s.vencenFalta]).toEqual([true, 0, ["Falta de fase en M1: dispara en 10 s"], [12_000]]);
    d.avanzar(11_999);
    expect([d.estado("f"), d.s.faltasVencidas, d.textos]).toEqual(["cerrada", [], []]);
    d.avanzar(12_000);
    expect([d.estado("f"), d.estado("q"), d.s.faltasVencidas, d.textos]).toEqual(["disparada", "cerrada", [0], ["F1 disparó: falta de fase en M1"]]);
    expect(MS_FALTA).toBe(10_000);
  });

  it("el disparo hace caer el contactor por su 95-96 y saca la falta en el mismo recorrido: sin otra cuenta", () => {
    const d = new Doble(marchaParada()).pulsar("s1").avanzar(10_000);
    expect([d.tension("K1"), d.giro("m"), d.s.vencenFalta, proximo(d.s), d.s.detenida]).toEqual([false, 0, [-1], null, null]);
    // Más tiempo: nada (sin cuenta, ni turno).
    d.avanzar(60_000);
    expect([d.textos, d.s.faltasVencidas]).toEqual([[], []]);
  });

  it("sale de la falta a los 9,9 s y vuelve: cuenta desde cero", () => {
    const d = new Doble(marchaParada()).pulsar("s1").avanzar(9900).soltar("s1");
    expect([d.s.vencenFalta, proximo(d.s)]).toEqual([[-1], null]);
    d.pulsar("s1");
    expect([d.s.vencenFalta, d.textos]).toEqual([[19_900], ["Falta de fase en M1: dispara en 10 s"]]);
    d.avanzar(19_899);
    expect(d.estado("f")).toBe("cerrada");
    d.avanzar(19_900);
    expect(d.estado("f")).toBe("disparada");
  });

  it("un clic que no saca la falta no la reinicia: sigue la cuenta de antes", () => {
    // Con retención: soltar S1 a los 5 s deja K1 y la falta; la cuenta sigue en 10 000.
    const d = new Doble(marchaParada({ retencion: true })).pulsar("s1").avanzar(5000).soltar("s1");
    expect([d.tension("K1"), d.s.vencenFalta]).toEqual([true, [10_000]]);
    d.avanzar(10_000);
    expect(d.estado("f")).toBe("disparada");
  });

  it("rearme a mano después del disparo: si la falta sigue, vuelve a contar desde el rearme", () => {
    const d = new Doble(marchaParada()).pulsar("s1").avanzar(10_000);
    expect(d.tension("K1")).toBe(false);
    d.avanzar(15_000).tocar("f");
    expect([d.estado("f"), d.tension("K1"), d.textos, d.s.vencenFalta]).toEqual(["cerrada", true, ["Falta de fase en M1: dispara en 10 s"], [25_000]]);
    d.avanzar(25_000);
    expect([d.estado("f"), d.textos]).toEqual(["disparada", ["F1 disparó: falta de fase en M1"]]);
  });

  it("con el 95-96 sin cablear el térmico disparado sigue en falta: a los 10 s más dispara la siguiente (ajuste 1)", () => {
    const d = new Doble(marchaParada({ con95: false })).pulsar("s1").avanzar(10_000);
    expect([d.estado("f"), d.estado("q"), d.tension("K1"), d.s.vencenFalta]).toEqual(["disparada", "cerrada", true, [20_000]]);
    expect(d.textos).toEqual(["F1 disparó: falta de fase en M1"]);
    d.avanzar(20_000);
    expect([d.estado("q"), d.giro("m"), d.s.vencenFalta, d.textos]).toEqual(["disparada", 0, [-1], ["Q1 disparó: falta de fase en M1"]]);
  });

  it("protección ya disparada o abierta: no es candidata; sin otra, ni cuenta ni turno", () => {
    // F1 disparado a mano (95-96 sin cablear): cuenta por Q1.
    const d = new Doble(marchaParada({ con95: false })).tocar("f").pulsar("s1");
    expect([d.s.vencenFalta, d.textos]).toEqual([[10_000], ["Falta de fase en M1: dispara en 10 s"]]);
    d.avanzar(10_000);
    expect([d.estado("q"), d.textos]).toEqual(["disparada", ["Q1 disparó: falta de fase en M1"]]);
    // Sin Q1 (un cable en su lugar) y F1 disparado: solo el aviso de hoy.
    const sinQ = circuito(
      [["t", "fuente.trifasica"], ["km", "contactor.principal", "K1"], ["f", "proteccion.termico", "F1"], ["m", "motor.trifasico", "M1"], ["s1", "pulsador.na", "S1"], ["k1", "contactor.bobina", "K1"], ["n", "fuente.neutro", "N"]],
      [["t:L1", "km:1"], ["t:L2", "km:3"], ["km:2", "f:1"], ["km:4", "f:3"], ["km:6", "f:5"], ["f:2", "m:U"], ["f:4", "m:V"], ["f:6", "m:W"], ["t:L1", "s1:13"], ["s1:14", "k1:A1"], ["k1:A2", "n:N"]],
    );
    const e = new Doble(sinQ).tocar("f").pulsar("s1");
    expect([e.s.vencenFalta, proximo(e.s), e.textos]).toEqual([[-1], null, ["Falta de fase en M1"]]);
    // Abrir Q1 mientras cuenta: sin fases, la cuenta se borra.
    const g = new Doble(marchaParada()).pulsar("s1").avanzar(4000).tocar("q");
    expect([g.estado("q"), g.giro("m"), g.s.vencenFalta, proximo(g.s)]).toEqual(["abierta", 0, [-1], null]);
  });

  it("gana la más cercana al motor, sea cual sea la clase: con el guardamotor abajo y el térmico arriba, el guardamotor", () => {
    const h = circuito(
      [["t", "fuente.trifasica"], ["f", "proteccion.termico", "F1"], ["km", "contactor.principal", "K1"], ["q", "proteccion.guardamotor", "Q1"], ["m", "motor.trifasico", "M1"], ["s1", "pulsador.na", "S1"], ["k1", "contactor.bobina", "K1"], ["n", "fuente.neutro", "N"]],
      [["t:L1", "f:1"], ["t:L2", "f:3"], ["f:2", "km:1"], ["f:4", "km:3"], ["f:6", "km:5"], ["km:2", "q:1"], ["km:4", "q:3"], ["km:6", "q:5"], ["q:2", "m:U"], ["q:4", "m:V"], ["q:6", "m:W"], ["t:L1", "s1:13"], ["s1:14", "k1:A1"], ["k1:A2", "n:N"]],
    );
    const d = new Doble(h).pulsar("s1").avanzar(10_000);
    expect([d.estado("q"), d.estado("f"), d.giro("m"), d.textos]).toEqual(["disparada", "cerrada", 0, ["Q1 disparó: falta de fase en M1"]]);
  });

  it("el 51 también dispara (D-T60-1 A); la TM y el fusible nunca: sin otra, solo el aviso de hoy", () => {
    const con = (tipo: string, etiqueta: string) =>
      circuito(
        [["t", "fuente.trifasica"], ["q", tipo, etiqueta], ["m", "motor.trifasico", "M1"]],
        [["t:L1", "q:1"], ["t:L2", "q:3"], ["q:2", "m:U"], ["q:4", "m:V"], ["q:6", "m:W"]],
      );
    const d = new Doble(con("proteccion.sobrecorriente", "F4"));
    expect([d.textos, d.s.vencenFalta]).toEqual([["Falta de fase en M1: dispara en 10 s"], [10_000]]);
    d.avanzar(10_000);
    expect([d.estado("q"), d.textos]).toEqual(["disparada", ["F4 disparó: falta de fase en M1"]]);
    // El 51 no abre sus polos: sigue en falta y no hay otra; ni cuenta ni turno.
    expect([d.giro("m"), d.s.vencenFalta, proximo(d.s)]).toEqual([0, [-1], null]);
    for (const tipo of ["proteccion.termomagnetica_tripolar", "proteccion.fusible_tripolar", "maniobra.seccionador", "proteccion.diferencial_tripolar"]) {
      const e = new Doble(con(tipo, "Q1"));
      expect([tipo, e.textos, e.s.vencenFalta, proximo(e.s)]).toEqual([tipo, ["Falta de fase en M1"], [-1], null]);
    }
  });

  it("dos motores detrás de la misma protección: un solo disparo, nombra al primero por etiqueta", () => {
    // M2 va primero en la hoja: el aviso nombra a M1 igual.
    const h = circuito(
      [["t", "fuente.trifasica"], ["q", "proteccion.guardamotor", "Q1"], ["m2", "motor.trifasico", "M2"], ["m1", "motor.trifasico", "M1"]],
      [["t:L1", "q:1"], ["t:L2", "q:3"], ["q:2", "m2:U", "m1:U"], ["q:4", "m2:V", "m1:V"], ["q:6", "m2:W", "m1:W"]],
    );
    const d = new Doble(h);
    expect([d.s.vencenFalta, d.textos]).toEqual([[10_000, 10_000], ["Falta de fase en M2: dispara en 10 s", "Falta de fase en M1: dispara en 10 s"]]);
    d.avanzar(10_000);
    expect([d.estado("q"), d.s.faltasVencidas, d.textos, d.s.vencenFalta]).toEqual(["disparada", [0, 1], ["Q1 disparó: falta de fase en M1"], [-1, -1]]);
    // Sin etiqueta, el que nombra es el de id menor.
    const sinEtiqueta = circuito(
      [["t", "fuente.trifasica"], ["q", "proteccion.guardamotor", "Q1"], ["mb", "motor.trifasico"], ["ma", "motor.trifasico"]],
      [["t:L1", "q:1"], ["t:L2", "q:3"], ["q:2", "mb:U", "ma:U"], ["q:4", "mb:V", "ma:V"], ["q:6", "mb:W", "ma:W"]],
    );
    expect(new Doble(sinEtiqueta).avanzar(10_000).textos).toEqual(["Q1 disparó: falta de fase en un motor sin etiqueta"]);
  });

  it("empate (dos ramas en paralelo hasta el motor): disparan las dos", () => {
    const h = circuito(
      [["t", "fuente.trifasica"], ["q1", "proteccion.guardamotor", "Q1"], ["q2", "proteccion.guardamotor", "Q2"], ["m", "motor.trifasico", "M1"]],
      [["t:L1", "q1:1", "q2:1"], ["t:L2", "q1:3", "q2:3"], ["q1:2", "q2:2", "m:U"], ["q1:4", "q2:4", "m:V"], ["q1:6", "q2:6", "m:W"]],
    );
    const d = new Doble(h).avanzar(10_000);
    expect([d.estado("q1"), d.estado("q2"), d.textos]).toEqual(["disparada", "disparada", ["Q1 disparó: falta de fase en M1", "Q2 disparó: falta de fase en M1"]]);
  });

  it("la protección de otra rama del mismo nodo no está en el camino: dispara la de arriba", () => {
    // Q1 → X; de X, K1 → M1 (sin protección propia) y Q3 → K2 (abierto) → M2.
    const h = circuito(
      [["t", "fuente.trifasica"], ["q1", "proteccion.guardamotor", "Q1"], ["q3", "proteccion.guardamotor", "Q3"], ["km1", "contactor.principal", "K1"], ["km2", "contactor.principal", "K2"], ["m1", "motor.trifasico", "M1"], ["m2", "motor.trifasico", "M2"], ["s1", "pulsador.na", "S1"], ["k1", "contactor.bobina", "K1"], ["k2", "contactor.bobina", "K2"], ["n", "fuente.neutro", "N"]],
      [
        ["t:L1", "q1:1"],
        ["t:L2", "q1:3"],
        ["q1:2", "km1:1", "q3:1"],
        ["q1:4", "km1:3", "q3:3"],
        ["q1:6", "km1:5", "q3:5"],
        ["km1:2", "m1:U"],
        ["km1:4", "m1:V"],
        ["km1:6", "m1:W"],
        ["q3:2", "km2:1"],
        ["q3:4", "km2:3"],
        ["q3:6", "km2:5"],
        ["km2:2", "m2:U"],
        ["km2:4", "m2:V"],
        ["km2:6", "m2:W"],
        ["t:L1", "s1:13"],
        ["s1:14", "k1:A1"],
        ["k1:A2", "k2:A2", "n:N"],
      ],
    );
    const d = new Doble(h).pulsar("s1").avanzar(10_000);
    expect([d.estado("q1"), d.estado("q3"), d.textos]).toEqual(["disparada", "cerrada", ["Q1 disparó: falta de fase en M1"]]);
  });

  it("falta y vencimiento de un KT en el mismo ms: juntos, un recálculo, con las candidatas de antes", () => {
    // S1 da tensión a K1 y a KT1 (10 s), los dos detrás del 95-96 de F1; el 18 de KT1 enciende H1. A los 10 s
    // vencen los dos en el mismo recálculo: F1 dispara, su 95-96 corta a K1 y a KT1, y H1 no llega a encender.
    const h = marchaParada({
      extra: [
        ["kt", "kt.bobina_conexion", "KT1", "10"],
        ["ktc", "kt.conmutado_conexion", "KT1"],
        ["h", "senalizacion.lampara", "H1"],
      ],
      nodos: [["s1:14", "kt:A1"], ["kt:A2", "n:N"], ["t:L2", "ktc:15"], ["ktc:18", "h:X1"], ["h:X2", "n:N"]],
    });
    const d = new Doble(h).pulsar("s1");
    expect([d.s.vencen, d.s.vencenFalta]).toEqual([[10_000], [10_000]]);
    d.avanzar(10_000);
    expect([d.s.vencidos, d.s.faltasVencidas, d.estado("f"), d.tension("K1"), d.tension("KT1"), d.s.encendidas[d.s.netlist.cargas.findIndex((k) => k.comp === "h")]]).toEqual([[0], [0], "disparada", false, false, false]);
    expect([d.s.vencen, d.s.vencenFalta, proximo(d.s)]).toEqual([[-1], [-1], null]);
    // KT1 corta a K1 por su 16 en el mismo ms: la falta se iba igual, pero las candidatas son las de antes.
    const corta = marchaParada({
      extra: [
        ["kt", "kt.bobina_conexion", "KT1", "10"],
        ["ktc", "kt.conmutado_conexion", "KT1"],
      ],
      nodos: [["s1:14", "kt:A1"], ["kt:A2", "n:N"]],
    });
    // K1 por el 15-16 de KT1: S1 → 15, 16 → A1 de K1 (en lugar de S1 → A1).
    corta.cables = corta.cables.filter((c) => !(c.desde.tipo === "borne" && c.desde.comp === "s1" && c.desde.borne === "14" && c.hasta.tipo === "borne" && c.hasta.comp === "k1"));
    corta.cables.push(
      { id: "x1", desde: { tipo: "borne", comp: "s1", borne: "14" }, hasta: { tipo: "borne", comp: "ktc", borne: "15" }, codos: [] },
      { id: "x2", desde: { tipo: "borne", comp: "ktc", borne: "16" }, hasta: { tipo: "borne", comp: "k1", borne: "A1" }, codos: [] },
    );
    const e = new Doble(corta).pulsar("s1");
    expect([e.tension("K1"), e.s.vencen, e.s.vencenFalta]).toEqual([true, [10_000], [10_000]]);
    e.avanzar(10_000);
    expect([e.estado("f"), e.tension("K1"), e.textos]).toEqual(["disparada", false, ["F1 disparó: falta de fase en M1"]]);
  });

  it("Pausa congela; Paso salta al vencimiento y la bobina que cae espera; Reanudar sigue", () => {
    const d = new Doble(marchaParada()).pulsar("s1").avanzar(3000).pausar();
    d.avanzar(50_000);
    expect([d.s.tiempo, d.estado("f"), d.s.vencenFalta]).toEqual([3000, "cerrada", [10_000]]);
    d.paso();
    expect([d.s.tiempo, d.estado("f"), d.s.faltasVencidas, d.s.enCurso !== null, d.tension("K1"), d.textos]).toEqual([10_000, "disparada", [0], true, true, ["F1 disparó: falta de fase en M1"]]);
    d.paso();
    expect([d.tension("K1"), d.s.enCurso, d.s.vencenFalta]).toEqual([false, null, [-1]]);
    d.reanudar();
    expect(proximo(d.s)).toBeNull();
  });

  it("entrar en Pausa con un motor en falta: la cuenta arranca (es estable) y Paso salta", () => {
    const h = circuito([["t", "fuente.trifasica"], ["q", "proteccion.guardamotor", "Q1"], ["m", "motor.trifasico", "M1"]], [["t:L1", "q:1"], ["t:L2", "q:3"], ["q:2", "m:U"], ["q:4", "m:V"], ["q:6", "m:W"]]);
    const d = new Doble(h, true);
    expect([d.s.vencenFalta, proximo(d.s)]).toEqual([[10_000], 10_000]);
    d.paso();
    expect([d.estado("q"), d.giro("m"), d.s.vencenFalta]).toEqual(["disparada", 0, [-1]]);
  });

  it("falta de otro sistema (T49) también cuenta (ajuste 2)", () => {
    const h = circuito(
      [["t", "fuente.trifasica"], ["t2", "transformador.trifasico", "T2"], ["f", "proteccion.termico", "F1"], ["m", "motor.trifasico", "M1"]],
      [["t:L1", "t2:1U"], ["t:L2", "t2:1V"], ["t:L3", "t2:1W"], ["t:L1", "f:1"], ["t2:2V", "f:3"], ["t2:2W", "f:5"], ["f:2", "m:U"], ["f:4", "m:V"], ["f:6", "m:W"]],
    );
    const d = new Doble(h);
    expect([d.giro("m"), d.textos, d.s.vencenFalta]).toEqual([0, ["Falta de fase en M1: dispara en 10 s"], [10_000]]);
    d.avanzar(10_000);
    expect([d.estado("f"), d.textos, d.s.vencenFalta]).toEqual(["disparada", ["F1 disparó: falta de fase en M1"], [-1]]);
  });

  it("un relé de fases en el mando corta al instante: el motor queda sin fases y no hay cuenta (ajuste 3)", () => {
    const h = marchaParada({ extra: [["rf", "rele.fases", "F3"], ["rf14", "rele.contacto_na", "F3"]], nodos: [["q:2", "rf:L1"], ["q:4", "rf:L2"], ["q:6", "rf:L3"]] });
    // El 11-14 de F3 entre el 96 y S1.
    h.cables = h.cables.filter((c) => !(c.desde.tipo === "borne" && c.desde.comp === "f95" && c.desde.borne === "96"));
    h.cables.push(
      { id: "y1", desde: { tipo: "borne", comp: "f95", borne: "96" }, hasta: { tipo: "borne", comp: "rf14", borne: "11" }, codos: [] },
      { id: "y2", desde: { tipo: "borne", comp: "rf14", borne: "14" }, hasta: { tipo: "borne", comp: "s1", borne: "13" }, codos: [] },
    );
    const d = new Doble(h);
    expect(d.textos).toEqual(["Falta de fase en F3"]);
    d.pulsar("s1");
    expect([d.tension("K1"), d.giro("m"), d.s.vencenFalta, proximo(d.s), d.textos]).toEqual([false, 0, [-1], null, []]);
    d.avanzar(30_000);
    expect([d.estado("f"), d.estado("q")]).toEqual(["cerrada", "cerrada"]);
  });

  it("el motor de continua, las cargas de una fase y el primario trifásico en falta nunca cuentan (ajuste 4)", () => {
    // No hay motor monofásico en la biblioteca: una lámpara L1-N y el motor de continua, detrás de un térmico.
    const h = circuito(
      [["l", "fuente.fase", "L1"], ["n", "fuente.neutro", "N"], ["f", "proteccion.termico", "F1"], ["h", "senalizacion.lampara", "H1"], ["mc", "motor.continua", "M2"], ["t", "fuente.trifasica"], ["t1", "transformador.trifasico", "T1"]],
      [["l:L", "f:1"], ["f:2", "h:X1", "mc:A1"], ["h:X2", "mc:A2", "n:N"], ["t:L1", "t1:1U"], ["t:L2", "t1:1V"]],
    );
    const d = new Doble(h).avanzar(60_000);
    expect([d.s.vencenFalta, proximo(d.s), d.estado("f")]).toEqual([[], null, "cerrada"]);
    expect(d.s.avisos.map(textoAvisoSim)).toContain("Falta de fase en T1");
  });

  it("el motor de 6 en triángulo con una fase menos cuenta y dispara su térmico", () => {
    const h = circuito(
      [["t", "fuente.trifasica"], ["f", "proteccion.termico", "F1"], ["m", "motor.estrella_triangulo", "M1"]],
      [["t:L1", "f:1"], ["t:L2", "f:3"], ["f:2", "m:U1", "m:W2"], ["f:4", "m:V1", "m:U2"], ["f:6", "m:W1", "m:V2"]],
    );
    const d = new Doble(h);
    expect([d.textos, d.s.vencenFalta]).toEqual([["Falta de fase en M1: dispara en 10 s"], [10_000]]);
    expect(d.avanzar(10_000).estado("f")).toBe("disparada");
  });

  it("nada va al documento: el .brn y la hoja quedan iguales; al volver a entrar, sin cuentas", () => {
    const h = marchaParada({ con95: false });
    const doc = { ...crearDocumento({ titulo: "T60", autor: "", fecha: "2026-12-16" }), hojas: [h] };
    const antes = serializar(doc);
    const d = new Doble(h).pulsar("s1").avanzar(20_000);
    expect([d.estado("f"), d.estado("q")]).toEqual(["disparada", "disparada"]);
    expect(serializar(doc)).toBe(antes);
    expect(antes).not.toMatch(/disparada|vencen|falta/);
    const otra = new Doble(h);
    expect([otra.s.vencenFalta, otra.s.protecciones.size]).toEqual([[-1], 0]);
  });
});
