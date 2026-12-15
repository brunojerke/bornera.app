import { describe, expect, it } from "vitest";
import { validarHoja } from "../core/model/cables";
import { VERSION_FORMATO } from "../core/model/documento";
import { validar } from "../core/model/validaciones";
import { entrarSimulacion, pulsar, soltar } from "../core/sim/motor";
import { buscarSimbolo } from "../core/symbols";
import { CELDAS_X, escenaX } from "./bancoTemporizadores";
import fuente from "./bancoTemporizadores.ts?raw";
import { Editor } from "./editor";

describe("escena X (T54)", () => {
  it("12 símbolos y 9 cables por celda; un S1 por celda", () => {
    const { doc, s1 } = escenaX();
    const hoja = doc.hojas[0]!;
    expect([hoja.componentes.length, hoja.cables.length, s1.length]).toEqual([12 * CELDAS_X, 9 * CELDAS_X, CELDAS_X]);
    expect(doc.version).toBe(VERSION_FORMATO);
    expect(doc.contadores).toEqual({ c: hoja.componentes.length + 1, w: hoja.cables.length + 1 });
    expect(new Set(hoja.componentes.map((c) => c.id)).size).toBe(hoja.componentes.length);
  });

  it("cada cable une el borne de abajo de un elemento con el de arriba del siguiente, y W lo deja", () => {
    const hoja = escenaX(3).doc.hojas[0]!;
    const tipos = new Map(hoja.componentes.map((c) => [c.id, c.tipo]));
    for (const w of hoja.cables) {
      for (const [x, i] of [[w.desde, 1], [w.hasta, 0]] as const) {
        if (x.tipo !== "borne") throw new Error(`${w.id} no va a un borne`);
        const bornes = buscarSimbolo(tipos.get(x.comp)!)!.bornes.map((b) => b.nombre);
        // Fase y Neutro tienen un solo borne.
        expect(x.borne).toBe(bornes.length === 1 ? bornes[0] : bornes[i]);
      }
    }
    expect(validarHoja(hoja)).toEqual([]);
    expect(validar(hoja)).toEqual([]);
  });

  it("se simula: S1 enciende H1 por K1 y K2, y al soltar se apaga", () => {
    const { doc, s1 } = escenaX(2);
    const e = entrarSimulacion(doc.hojas[0]!);
    if (!e.ok) throw new Error(e.errores.map((a) => a.regla).join(", "));
    const lit = (s: typeof e.sim) => s.encendidas.filter(Boolean).length;
    expect(lit(e.sim)).toBe(0);
    const apretado = pulsar(e.sim, s1[0]!);
    expect(lit(apretado)).toBe(3); // las cargas: K1, K2 y H1
    expect(lit(soltar(apretado, s1[0]!))).toBe(0);
  });

  it("entra a Simular en el Editor sin avisos ni nada en reposo", () => {
    const ed = new Editor(escenaX(2).doc);
    expect(ed.entrarSimulacion()).toBeNull();
  });

  it("no importa nada al ejecutarse (va en el trozo de R12)", () => {
    expect([...fuente.matchAll(/^import (?!type\b)/gm)]).toEqual([]);
  });
});
