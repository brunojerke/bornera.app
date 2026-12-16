import { describe, expect, it } from "vitest";
import { validarHoja } from "../core/model/cables";
import { VERSION_FORMATO } from "../core/model/documento";
import { validar } from "../core/model/validaciones";
import type { Documento } from "../core/model/documento";
import { avanzar, entrarSimulacion, proximo, pulsar, soltar, tocar } from "../core/sim/motor";
import { buscarSimbolo } from "../core/symbols";
import { CELDAS_FF, CELDAS_X, escenaFF, escenaX, TIEMPO_X } from "./bancoTemporizadores";
import fuente from "./bancoTemporizadores.ts?raw";
import { Editor } from "./editor";

const hojaDe = (doc: Documento) => doc.hojas[0]!;

describe("escena X (T54; con KT desde T56)", () => {
  it("14 símbolos y 11 cables por celda; un S1 por celda; mitad de los KT de cada tipo, con 5 s", () => {
    const { doc, s1 } = escenaX();
    const hoja = doc.hojas[0]!;
    expect([hoja.componentes.length, hoja.cables.length, s1.length]).toEqual([14 * CELDAS_X, 11 * CELDAS_X, CELDAS_X]);
    const kts = hoja.componentes.filter((c) => c.tipo.startsWith("kt.bobina_"));
    expect([kts.filter((c) => c.tipo === "kt.bobina_conexion").length, kts.filter((c) => c.tipo === "kt.bobina_desconexion").length]).toEqual([CELDAS_X / 2, CELDAS_X / 2]);
    expect(new Set(kts.map((c) => c.params["tiempo"]))).toEqual(new Set([TIEMPO_X]));
    expect(doc.version).toBe(VERSION_FORMATO);
    expect(doc.contadores).toEqual({ c: hoja.componentes.length + 1, w: hoja.cables.length + 1 });
    expect(new Set(hoja.componentes.map((c) => c.id)).size).toBe(hoja.componentes.length);
  });

  it("cada cable une el borne de abajo de un elemento con el de arriba del siguiente, y W lo deja", () => {
    const hoja = escenaX(3).doc.hojas[0]!;
    const tipos = new Map(hoja.componentes.map((c) => [c.id, c.tipo]));
    for (const w of hoja.cables) {
      for (const [x, hacia] of [[w.desde, "abajo"], [w.hasta, "arriba"]] as const) {
        if (x.tipo !== "borne") throw new Error(`${w.id} no va a un borne`);
        const tipo = tipos.get(x.comp)!;
        const borne = buscarSimbolo(tipo)!.bornes.find((b) => b.nombre === x.borne);
        // El Neutro, girado, tiene su único borne arriba.
        expect(tipo === "fuente.neutro" ? x.borne === "N" : borne?.direccion === hacia, `${w.id}: ${tipo} ${x.borne}`).toBe(true);
      }
    }
    expect(validarHoja(hoja)).toEqual([]);
    expect(validar(hoja)).toEqual([]);
  });

  it("se simula: a la conexión, S1 enciende H1 por K1 5 s después y al soltar se apaga en el acto; a la desconexión, al revés", () => {
    const { doc, s1 } = escenaX(2);
    const e = entrarSimulacion(doc.hojas[0]!);
    if (!e.ok) throw new Error(e.errores.map((a) => a.regla).join(", "));
    // Las cargas encendidas, por etiqueta.
    const lit = (s: typeof e.sim) => s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [hojaDe(doc).componentes.find((c) => c.id === k.comp)!.etiqueta] : [])).sort();
    expect(lit(e.sim)).toEqual(["H2", "H4"]);
    let s = pulsar(e.sim, s1[0]!, s1[1]!);
    expect(lit(s)).toEqual(["H2", "H3", "K2", "KT1", "KT2"]);
    s = avanzar(s, 5000);
    expect(lit(s)).toEqual(["H1", "H3", "K1", "K2", "KT1", "KT2"]);
    s = soltar(s, s1[0]!, s1[1]!);
    expect(lit(s)).toEqual(["H2", "H3", "K2"]);
    s = avanzar(s, 10_000);
    expect(lit(s)).toEqual(["H2", "H4"]);
  });

  it("entra a Simular en el Editor sin avisos ni nada en reposo", () => {
    const ed = new Editor(escenaX(2).doc);
    expect(ed.entrarSimulacion()).toBeNull();
  });

  it("no importa nada al ejecutarse (va en el trozo de R12)", () => {
    expect([...fuente.matchAll(/^import (?!type\b)/gm)]).toEqual([]);
  });
});

describe("escena FF (T60)", () => {
  it("10 símbolos y 15 cables por celda; un S1 y un F por celda; cables rectos", () => {
    const { doc, s1, f } = escenaFF();
    const hoja = doc.hojas[0]!;
    expect([hoja.componentes.length, hoja.cables.length, s1.length, f.length]).toEqual([10 * CELDAS_FF, 15 * CELDAS_FF, CELDAS_FF, CELDAS_FF]);
    expect(doc.contadores).toEqual({ c: hoja.componentes.length + 1, w: hoja.cables.length + 1 });
    expect(validarHoja(hoja)).toEqual([]);
  });

  it("se simula: con los S1, cada M en falta cuenta 10 s; al vencer disparan los F y caen los K; rearmar uno vuelve a contar", () => {
    const { doc, s1, f } = escenaFF(3);
    const e = entrarSimulacion(doc.hojas[0]!);
    if (!e.ok) throw new Error(e.errores.map((a) => a.regla).join(", "));
    expect([e.sim.detenida, [...e.sim.vencenFalta], e.sim.tension.filter(Boolean).length]).toEqual([null, [-1, -1, -1], 0]);
    const conS1 = pulsar(e.sim, ...s1);
    expect([[...conS1.vencenFalta], conS1.tension.filter(Boolean).length, conS1.giros]).toEqual([[10_000, 10_000, 10_000], 3, [0, 0, 0]]);
    const vencida = avanzar(conS1, 10_000);
    expect([[...vencida.faltasVencidas], f.map((id) => vencida.protecciones.get(id)), vencida.tension.filter(Boolean).length, proximo(vencida)]).toEqual([[0, 1, 2], ["disparada", "disparada", "disparada"], 0, null]);
    const rearmada = tocar(vencida, f[0]!, { disparo: false, polo: 0 });
    expect([[...rearmada.vencenFalta], rearmada.tension.filter(Boolean).length]).toEqual([[20_000, -1, -1], 1]);
  });

  it("entra a Simular en el Editor", () => {
    expect(new Editor(escenaFF(2).doc).entrarSimulacion()).toBeNull();
  });
});
