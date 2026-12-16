// Relés temporizadores en Simular (T55, docs/plan-T55.md; con reloj desde T56,
// docs/plan-T56.md). S1 (13-14) da tensión a la bobina KT1; su 15 va a L, el
// 16 (NC) a H1 y el 18 (NA) a H2. A la conexión, el 15-18 cierra T después de
// dar tensión y vuelve en el acto al quitarla; a la desconexión, pasa a 15-18
// en el acto y vuelve T después de quitarla. Nunca los dos polos ni ninguno.
// Cada paso se compara con el cálculo lento, también el reloj (`reloj()`).
// Entrar a Simular frena con un R2 de error (ajustes 2 y 3 de T55); el texto
// de la barra, en src/editor/kt.test.ts.
import { describe, expect, it, vi } from "vitest";
import type { Cable, Componente, Hoja } from "../model/documento";
import { avanzar, entrarSimulacion, pausar, paso, proximo, pulsar, reanudar, soltar, temporizadores, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";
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
    expect([[...s.pulsados].sort(), s.tension, s.conducen, s.encendidas, s.detenida, s.avisos, s.nuevos]).toEqual([f.pulsados, f.tension, f.conducen, f.encendidas, f.detenida, f.avisos, f.nuevos]);
    expect({ tiempo: s.tiempo, salidas: s.salidas, vencen: s.vencen, vencidos: s.vencidos, vencenFalta: s.vencenFalta, faltasVencidas: s.faltasVencidas, proximo: proximo(s), espera: s.enCurso !== null }).toEqual({
      ...this.lenta.reloj(),
      proximo: this.lenta.proximo(),
      espera: this.lenta.espera,
    });
    return this;
  }
  encendido(comp: string): boolean {
    return this.s.encendidas[this.s.netlist.cargas.findIndex((k) => k.comp === comp)] === true;
  }
  /** Lo que conduce cada polo del 15-16-18 `comp`: [15-16, 15-18]. */
  polosDe(comp: string): boolean[] {
    return this.s.netlist.contactos.flatMap((c, i) => (c.comp === comp ? [this.s.conducen[i]!] : []));
  }
  get polos(): boolean[] {
    return this.polosDe("c");
  }
  /** [polos, H1, H2, bobina KT1]. */
  get estado(): [boolean[], boolean, boolean, boolean] {
    return [this.polos, this.encendido("h1"), this.encendido("h2"), this.encendido("t")];
  }
}

const KT_CON = "kt.bobina_conexion";
const KT_DES = "kt.bobina_desconexion";
const C_CON = "kt.conmutado_conexion";
const C_DES = "kt.conmutado_desconexion";
const FASE: Comp = ["l", "fuente.fase", "L"];
const NEUTRO: Comp = ["n", "fuente.neutro", "N"];

/** S1 → KT1 (del tipo `bobina`); su 15-16-18 (del tipo `contacto`): 15 a L, 16 a H1, 18 a H2. */
function kt(bobina: string, contacto: string, etiquetaContacto = "KT1", tiempo?: string): Hoja {
  return circuito(
    [FASE, NEUTRO, ["s", "pulsador.na", "S1"], ["t", bobina, "KT1", tiempo], ["c", contacto, etiquetaContacto], ["h1", "senalizacion.lampara", "H1"], ["h2", "senalizacion.lampara", "H2"]],
    [
      ["l:L", "s:13", "c:15"],
      ["s:14", "t:A1"],
      ["c:16", "h1:X1"],
      ["c:18", "h2:X1"],
      ["t:A2", "h1:X2", "h2:X2", "n:N"],
    ],
  );
}

const TIPOS = [
  ["a la conexión", KT_CON, C_CON],
  ["a la desconexión", KT_DES, C_DES],
] as const;

/** El tiempo de colocar (5 s), el de los KT sin `tiempo`. */
const T = 5000;

describe("KT en Simular (T55; con reloj desde T56)", () => {
  it.each(TIPOS)("%s: la netlist, dos polos que comparten la red del 15, el 15-16 NC y el 15-18 NA; la bobina lleva su tipo y su tiempo", (_, bobina, contacto) => {
    const n = armarNetlist(kt(bobina, contacto));
    const polos = n.contactos.filter((c) => c.comp === "c");
    expect(polos.map((c) => [c.polo, c.bornes, c.na, c.accionamiento])).toEqual([
      [0, ["15", "16"], false, "bobina"],
      [1, ["15", "18"], true, "bobina"],
    ]);
    expect(polos[0]!.a).toBe(polos[1]!.a);
    expect(n.bobinas.map((b) => b.kt)).toEqual([{ comp: "t", conexion: bobina === KT_CON, ms: T }]);
  });

  // T56 cambia el test de T55 (D-T55-3 A, sin reloj: conmutaba en el acto). Ahora, con el retardo.
  it("a la conexión: con tensión cuenta T y recién al vencer pasa a 15-18 (H2); soltar vuelve en el acto", () => {
    const d = new Doble(kt(KT_CON, C_CON));
    expect(d.estado).toEqual([[true, false], true, false, false]);
    d.pulsar("s");
    expect(d.estado).toEqual([[true, false], true, false, true]);
    expect([d.s.vencen, proximo(d.s)]).toEqual([[T], T]);
    d.avanzar(T - 1);
    expect(d.estado).toEqual([[true, false], true, false, true]);
    d.avanzar(T);
    expect(d.estado).toEqual([[false, true], false, true, true]);
    expect([d.s.vencidos, d.s.vencen, proximo(d.s), d.s.tiempo]).toEqual([[0], [-1], null, T]);
    d.soltar("s");
    expect(d.estado).toEqual([[true, false], true, false, false]);
    expect([d.s.vencen, d.s.vencidos, d.s.avisos]).toEqual([[-1], [], []]);
  });

  it("a la desconexión: con tensión, 15-18 en el acto y sin cuenta; al soltar sigue en 15-18 T y vuelve", () => {
    const d = new Doble(kt(KT_DES, C_DES));
    d.pulsar("s");
    expect(d.estado).toEqual([[false, true], false, true, true]);
    expect(d.s.vencen).toEqual([-1]);
    d.avanzar(1000).soltar("s");
    expect(d.estado).toEqual([[false, true], false, true, false]);
    expect(d.s.vencen).toEqual([1000 + T]);
    d.avanzar(999 + T);
    expect(d.polos).toEqual([false, true]);
    d.avanzar(1000 + T);
    expect(d.estado).toEqual([[true, false], true, false, false]);
    expect([d.s.vencidos, d.s.vencen, d.s.avisos]).toEqual([[0], [-1], []]);
  });

  it("a la conexión: soltar antes de vencer cancela; volver a dar tensión cuenta de cero", () => {
    const d = new Doble(kt(KT_CON, C_CON)).pulsar("s").avanzar(2500).soltar("s");
    expect([d.polos, d.s.vencen]).toEqual([[true, false], [-1]]);
    d.pulsar("s");
    expect(d.s.vencen).toEqual([2500 + T]);
    d.avanzar(T);
    expect(d.polos).toEqual([true, false]);
    d.avanzar(2500 + T);
    expect(d.polos).toEqual([false, true]);
  });

  it("a la desconexión: volver a dar tensión antes de vencer cancela; al soltar otra vez, cuenta de cero", () => {
    const d = new Doble(kt(KT_DES, C_DES)).pulsar("s").soltar("s").avanzar(2000).pulsar("s");
    expect([d.polos, d.s.vencen]).toEqual([[false, true], [-1]]);
    d.soltar("s");
    expect(d.s.vencen).toEqual([2000 + T]);
    d.avanzar(T);
    expect(d.polos).toEqual([false, true]);
    d.avanzar(2000 + T);
    expect(d.polos).toEqual([true, false]);
  });

  it.each(TIPOS)("%s: nunca los dos polos a la vez ni ninguno, al pulsar, soltar y avanzar", (_, bobina, contacto) => {
    const d = new Doble(kt(bobina, contacto, "KT1", "0,5"));
    for (let i = 0; i < 8; i++) {
      if (i % 4 === 0) d.pulsar("s");
      else if (i % 4 === 2) d.soltar("s");
      else d.avanzar(d.s.tiempo + 300);
      expect(d.polos.filter(Boolean)).toHaveLength(1);
    }
  });

  it("sin etiqueta, el 15-16-18 queda en reposo (como un auxiliar sin bobina), también al vencer", () => {
    const d = new Doble(kt(KT_CON, C_CON, ""));
    d.pulsar("s").avanzar(T);
    expect([d.polos, d.encendido("h1"), d.encendido("h2")]).toEqual([[true, false], true, false]);
  });

  it("no entra con un contacto de otro tipo (R2, error)", () => {
    const e = entrarSimulacion(kt(KT_DES, C_CON));
    expect(e.ok).toBe(false);
    if (e.ok) return;
    expect(e.errores.map((a) => [a.regla, a.severidad, a.id])).toEqual([["R2", "error", "c"]]);
  });

  it("no entra con un 13-14 en un KT, ni con dos 15-16-18 de la misma etiqueta; un 15-16-18 sin bobina, sí (aviso)", () => {
    const conAuxiliar = kt(KT_CON, "contactor.auxiliar_na");
    conAuxiliar.cables = conAuxiliar.cables.filter((w) => w.desde.tipo !== "borne" || w.desde.comp !== "c");
    expect(entrarSimulacion(conAuxiliar).ok).toBe(false);
    const dos = kt(KT_CON, C_CON);
    dos.componentes.push({ ...dos.componentes.find((c) => c.id === "c")!, id: "c2" });
    const e = entrarSimulacion(dos);
    expect(e.ok ? [] : e.errores.map((a) => a.id)).toEqual(["c", "c2"]);
    const suelto = kt(KT_CON, C_CON, "KT9");
    expect(entrarSimulacion(suelto).ok).toBe(true);
  });
});

/**
 * KT1 (a la conexión) con A1 por S2 (NC) o por el 13-14 de KX1, que da S3.
 * Apretar S2 y S3 juntos hace caer a KT1 dentro de la iteración (KT1 va antes
 * que KX1 por etiqueta) y volver con KX1. Su 18 a H2; su 16, suelto.
 */
function caeYVuelve(): Hoja {
  return circuito(
    [FASE, NEUTRO, ["s2", "pulsador.nc", "S2"], ["s3", "pulsador.na", "S3"], ["t", KT_CON, "KT1"], ["c", C_CON, "KT1"], ["x", "contactor.bobina", "KX1"], ["xa", "contactor.auxiliar_na", "KX1"], ["h2", "senalizacion.lampara", "H2"]],
    [
      ["l:L", "s2:11", "s3:13", "xa:13", "c:15"],
      ["s2:12", "xa:14", "t:A1"],
      ["s3:14", "x:A1"],
      ["c:18", "h2:X1"],
      ["t:A2", "x:A2", "h2:X2", "n:N"],
    ],
  );
}

describe("reloj en el motor (T56)", () => {
  it("el tiempo de cada KT, de su `tiempo` («0,5», «2.5»); sin él o con uno que no vale, 5 s; los KT van por id interno, no por etiqueta", () => {
    const h = circuito(
      [FASE, NEUTRO, ["s", "pulsador.na", "S1"], ["b", KT_CON, "KT1", "0,5"], ["a", KT_DES, "KT2", "2.5"], ["d", KT_CON, "KT3"], ["c", KT_DES, "KT4", "abc"]],
      [["l:L", "s:13"], ["s:14", "a:A1", "b:A1", "c:A1", "d:A1"], ["a:A2", "b:A2", "c:A2", "d:A2", "n:N"]],
    );
    const n = armarNetlist(h);
    expect(temporizadores(n).map((k) => [k.comp, k.etiqueta, k.conexion, k.ms])).toEqual([
      ["a", "KT2", false, 2500],
      ["b", "KT1", true, 500],
      ["c", "KT4", false, T],
      ["d", "KT3", true, T],
    ]);
    // Entra con el R2 de aviso (no impide Simular); con todos a la vez, cada uno cuenta su tiempo.
    const d = new Doble(h).pulsar("s").soltar("s");
    expect(d.s.vencen).toEqual([2500, -1, T, -1]);
  });

  it("cae y vuelve en la iteración, contando: la cuenta sigue (solo los estados estables la tocan)", () => {
    const d = new Doble(caeYVuelve());
    expect([d.encendido("t"), d.s.vencen]).toEqual([true, [T]]);
    d.avanzar(1000).pulsar("s2", "s3");
    expect([d.encendido("t"), d.encendido("x"), d.polos, d.s.vencen, d.s.avisos]).toEqual([true, true, [true, false], [T], []]);
    d.avanzar(T);
    expect([d.polos, d.encendido("h2")]).toEqual([[false, true], true]);
    // Por pasos se ve que cae: en Pausa, el primer Paso la suelta y el tercero la vuelve a dar.
    const p = new Doble(caeYVuelve(), true).paso();
    expect([p.encendido("t"), p.s.vencen]).toEqual([true, [T]]);
    p.pulsar("s2", "s3").paso();
    expect([p.s.tension, p.s.vencen]).toEqual([[false, false], [T]]);
    p.paso().paso();
    expect([p.s.tension, p.s.vencen, p.s.enCurso]).toEqual([[true, true], [T], null]);
  });

  it("cae y vuelve en la iteración, ya en 15-18: vuelve a reposo y recuenta, como un K (ajuste 3)", () => {
    const d = new Doble(caeYVuelve()).avanzar(T);
    expect([d.polos, d.encendido("h2")]).toEqual([[false, true], true]);
    d.avanzar(6000).pulsar("s2", "s3");
    expect([d.encendido("t"), d.polos, d.encendido("h2"), d.s.vencen]).toEqual([true, [true, false], false, [6000 + T]]);
    d.avanzar(5999 + T);
    expect(d.polos).toEqual([true, false]);
    d.avanzar(6000 + T);
    expect(d.polos).toEqual([false, true]);
  });

  it("los del mismo ms vencen juntos, con un solo recálculo (ajuste 1): el 18 de KT2 cierra y K3 se enclava aunque KT1 le quite la tensión", () => {
    // Uno por uno, KT1 primero, KT2 caería antes de vencer y K3 no se enclavaría.
    const h = circuito(
      [FASE, NEUTRO, ["s", "pulsador.na", "S1"], ["t1", KT_CON, "KT1", "1"], ["c1", C_CON, "KT1"], ["t2", KT_CON, "KT2", "1"], ["c2", C_CON, "KT2"], ["k3", "contactor.bobina", "K3"], ["a3", "contactor.auxiliar_na", "K3"]],
      [
        ["l:L", "s:13", "c2:15", "a3:13"],
        ["s:14", "t1:A1", "c1:15"],
        ["c1:16", "t2:A1"],
        ["c2:18", "a3:14", "k3:A1"],
        ["t1:A2", "t2:A2", "k3:A2", "n:N"],
      ],
    );
    const d = new Doble(h).pulsar("s");
    expect(d.s.vencen).toEqual([1000, 1000]);
    d.avanzar(1000);
    expect([d.s.vencidos, d.encendido("k3"), d.encendido("t2"), d.polosDe("c1"), d.polosDe("c2"), d.s.vencen, d.s.avisos]).toEqual([
      [0, 1],
      true,
      false,
      [false, true],
      [true, false],
      [-1, -1],
      [],
    ]);
  });

  it("cascada: KT1 da tensión a KT2 (cuenta desde que vence KT1) y a KT3 (a la desconexión: 15-18 en ese mismo recálculo); un avanzar los vence en orden", () => {
    const h = circuito(
      [
        FASE,
        NEUTRO,
        ["s", "pulsador.na", "S1"],
        ["t1", KT_CON, "KT1", "1"],
        ["c1", C_CON, "KT1"],
        ["t2", KT_CON, "KT2", "2"],
        ["c2", C_CON, "KT2"],
        ["t3", KT_DES, "KT3", "3"],
        ["c3", C_DES, "KT3"],
        ["h2", "senalizacion.lampara", "H2"],
        ["h3", "senalizacion.lampara", "H3"],
      ],
      [
        ["l:L", "s:13", "c1:15", "c2:15", "c3:15"],
        ["s:14", "t1:A1"],
        ["c1:18", "t2:A1", "t3:A1"],
        ["c2:18", "h2:X1"],
        ["c3:18", "h3:X1"],
        ["t1:A2", "t2:A2", "t3:A2", "h2:X2", "h3:X2", "n:N"],
      ],
    );
    const d = new Doble(h).pulsar("s").avanzar(1000);
    expect([d.s.vencidos, d.encendido("h3"), d.encendido("h2"), d.s.vencen]).toEqual([[0], true, false, [-1, 3000, -1]]);
    const una = new Doble(h).pulsar("s").avanzar(10_000);
    expect([una.s.vencidos, una.encendido("h2"), una.encendido("h3"), una.s.vencen, una.s.tiempo]).toEqual([[0, 1], true, true, [-1, -1, -1], 10_000]);
    una.soltar("s");
    expect([una.encendido("h2"), una.encendido("h3"), una.s.vencen]).toEqual([false, true, [-1, -1, 13_000]]);
    una.avanzar(13_000);
    expect(una.encendido("h3")).toBe(false);
  });

  it.each(TIPOS)("intermitente %s (el KT por su propio 16): cada vencimiento da un pulso y otra cuenta, sin oscilar", (_, bobina, contacto) => {
    const h = circuito([FASE, NEUTRO, ["t", bobina, "KT1", "1"], ["c", contacto, "KT1"], ["h2", "senalizacion.lampara", "H2"]], [["l:L", "c:15"], ["c:16", "t:A1"], ["c:18", "h2:X1"], ["t:A2", "h2:X2", "n:N"]]);
    const d = new Doble(h);
    expect(d.s.vencen).toEqual([1000]);
    d.avanzar(10_000);
    expect([d.s.vencidos, d.s.vencen, d.s.detenida, d.s.avisos]).toEqual([Array(10).fill(0), [11_000], null, []]);
    expect(d.encendido("h2")).toBe(bobina === KT_DES);
  });

  it("avanzar 1 h de una vez: 3600 vencimientos en orden, cada uno con su recálculo", () => {
    const h = circuito([FASE, NEUTRO, ["t", KT_CON, "KT1", "1"], ["c", C_CON, "KT1"], ["h2", "senalizacion.lampara", "H2"]], [["l:L", "c:15"], ["c:16", "t:A1"], ["c:18", "h2:X1"], ["t:A2", "h2:X2", "n:N"]]);
    const d = new Doble(h).avanzar(3_600_000);
    expect([d.s.vencidos.length, d.s.vencen, d.s.tiempo, d.s.detenida]).toEqual([3600, [3_601_000], 3_600_000, null]);
  });

  it("en Pausa avanzar no hace nada; Paso, sin bobinas esperando y con cuenta, salta al vencimiento y lo que mueve espera (D-T56-2 B)", () => {
    const h = circuito(
      [FASE, NEUTRO, ["s", "pulsador.na", "S1"], ["t", KT_CON, "KT1"], ["c", C_CON, "KT1"], ["k", "contactor.bobina", "K2"], ["a", "contactor.auxiliar_na", "K2"], ["h1", "senalizacion.lampara", "H1"]],
      [
        ["l:L", "s:13", "c:15", "a:13"],
        ["s:14", "t:A1"],
        ["c:18", "k:A1"],
        ["a:14", "h1:X1"],
        ["t:A2", "k:A2", "h1:X2", "n:N"],
      ],
    );
    const d = new Doble(h, true).pulsar("s");
    expect([d.s.enCurso !== null, d.s.vencen]).toEqual([true, [-1]]);
    d.avanzar(1000);
    expect(d.s.tiempo).toBe(0);
    d.paso();
    expect([d.encendido("t"), d.s.enCurso, d.s.vencen]).toEqual([true, null, [T]]);
    d.avanzar(T);
    expect([d.s.tiempo, d.polos]).toEqual([0, [true, false]]);
    // Las bobinas, en orden natural: [K2, KT1]. K2 ya tiene tensión en sus bornes, pero espera el Paso.
    d.paso();
    expect([d.s.tiempo, d.s.vencidos, d.polos, d.s.tension, d.s.enCurso !== null]).toEqual([T, [0], [false, true], [false, true], true]);
    d.paso();
    expect([d.s.tension, d.encendido("h1"), d.s.enCurso, d.s.vencidos]).toEqual([[true, true], true, null, []]);
    const quieta = d.s;
    d.paso();
    expect(d.s).toBe(quieta);
    // Con una bobina esperando y la cuenta en marcha, Paso mueve la bobina: no salta.
    const e = new Doble(h, true).pulsar("s").paso();
    e.soltar("s").paso();
    expect([e.s.tiempo, e.encendido("t"), e.s.vencen, e.s.vencidos]).toEqual([0, false, [-1], []]);
    // Sin Pausa, Paso no hace nada; reanudar y avanzar, sí.
    const f = new Doble(h).pulsar("s").paso();
    expect(f.s.tiempo).toBe(0);
    f.pausar().reanudar().avanzar(T);
    expect([f.s.tiempo, f.encendido("h1")]).toEqual([T, true]);
  });

  it("detenida: sin próximo, y avanzar y Paso no hacen nada", () => {
    const h = circuito(
      [FASE, NEUTRO, ["s", "pulsador.na", "S1"], ["s9", "pulsador.na", "S9"], ["t", KT_CON, "KT1"], ["c", C_CON, "KT1"], ["h2", "senalizacion.lampara", "H2"]],
      [["l:L", "s:13", "c:15", "s9:13"], ["s:14", "t:A1"], ["c:18", "h2:X1"], ["t:A2", "h2:X2", "n:N", "s9:14"]],
    );
    const d = new Doble(h).pulsar("s").pulsar("s9");
    expect([d.s.detenida?.tipo, proximo(d.s), d.s.vencen]).toEqual(["corto", null, [T]]);
    const antes = d.s;
    d.avanzar(10_000);
    expect([d.s.tiempo, d.s.conducen]).toEqual([antes.tiempo, antes.conducen]);
  });

  it("avanzar pide ms enteros y no vuelve atrás", () => {
    const s = new Doble(kt(KT_CON, C_CON)).s;
    expect(() => avanzar(s, 1.5)).toThrow(RangeError);
    expect(() => avanzar(avanzar(s, 1000), 999)).toThrow(RangeError);
    expect(avanzar(s, 0)).toBe(s);
  });

  it("no lee la hora: con Date.now, performance.now, setTimeout y setInterval que fallan, da lo mismo", () => {
    const h = kt(KT_DES, C_DES, "KT1", "0,5");
    const correr = () => {
      const e = entrarSimulacion(h);
      if (!e.ok) throw new Error("No entra");
      let s = avanzar(soltar(pulsar(e.sim, "s"), "s"), 400);
      s = paso(pulsar(pausar(s), "s"));
      return avanzar(soltar(reanudar(s), "s"), 2000);
    };
    const libre = correr();
    const falla = () => {
      throw new Error("el motor leyó la hora");
    };
    vi.spyOn(Date, "now").mockImplementation(falla);
    vi.stubGlobal("performance", { now: falla });
    vi.stubGlobal("setTimeout", falla);
    vi.stubGlobal("setInterval", falla);
    let atado: Simulacion;
    try {
      atado = correr();
    } finally {
      vi.restoreAllMocks();
      vi.unstubAllGlobals();
    }
    expect([atado.tiempo, atado.salidas, atado.vencen, atado.conducen]).toEqual([libre.tiempo, libre.salidas, libre.vencen, libre.conducen]);
    expect([atado.tiempo, atado.vencen]).toEqual([2000, [-1]]);
  });
});
