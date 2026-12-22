// El trazo de las líneas y los rectángulos elegidos (T67, D3 A).

import { describe, expect, it } from "vitest";
import { marchaParada } from "../core/circuitos/marchaParada";
import { deserializar, serializar } from "../core/io";
import { colocarDibujo, type DatosDibujo } from "../core/model/comandosDibujo";
import type { Trazo } from "../core/model/dibujos";
import { Editor } from "./editor";

const linea = (y: number, trazo: Trazo): DatosDibujo => ({ tipo: "linea", x1: 200, y1: y, x2: 210, y2: y, trazo });
const rect = (y: number, trazo: Trazo): DatosDibujo => ({ tipo: "rectangulo", x: 200, y, ancho: 10, alto: 5, trazo });
const texto = (y: number): DatosDibujo => ({ tipo: "texto", x: 200, y, texto: "Tablero", tamano: "chico" });

function armar(...datos: DatosDibujo[]) {
  const doc = marchaParada().doc;
  const ids = datos.map((d) => {
    const c = colocarDibujo(doc, d);
    c.aplicar(doc);
    return c.id;
  });
  const editor = new Editor(doc);
  const elegir = (...cuales: number[]) => editor.seleccionarIds(cuales.map((i) => ids[i]!));
  const trazos = () => doc.hojas[0]!.dibujos!.map((d) => (d.tipo === "texto" ? "-" : d.trazo));
  const pasos = () => editor.historial["hechos"].length as number;
  return { doc, ids, editor, elegir, trazos, pasos, trazo: () => editor.resumenSeleccion().trazo };
}

describe("trazo (T67)", () => {
  it.each([["línea", linea(0, "continuo")], ["rectángulo", rect(0, "continuo")]] as const)("una %s: a rayas en un paso; igual, sin paso; se guarda y abre igual", (_n, d) => {
    const t = armar(d);
    t.elegir(0);
    expect([t.trazo(), t.editor.cambiarTrazo("continuo"), t.pasos()]).toEqual(["continuo", false, 0]);
    const antes = serializar(t.doc);
    expect([t.editor.cambiarTrazo("rayas"), t.trazo(), t.pasos()]).toEqual([true, "rayas", 1]);
    const despues = serializar(t.doc);
    const r = deserializar(despues);
    expect(r.ok && serializar(r.documento)).toBe(despues);
    expect(r.ok && r.documento.hojas[0]!.dibujos).toEqual(t.doc.hojas[0]!.dibujos);
    t.editor.deshacer();
    expect([serializar(t.doc), t.trazo()]).toEqual([antes, "continuo"]);
    t.editor.rehacer();
    expect(serializar(t.doc)).toBe(despues);
  });

  it("mezcla: «varios»; elegir uno cambia todas las líneas y rectángulos en un paso, y deja el símbolo y el texto", () => {
    const t = armar(linea(0, "continuo"), rect(10, "rayas"), texto(20), linea(30, "continuo"));
    const c = t.doc.hojas[0]!.componentes[0]!;
    const simbolo = JSON.stringify(c);
    t.editor.seleccionarIds([t.ids[0]!, t.ids[1]!, t.ids[2]!, c.id]);
    expect(t.trazo()).toBe("varios");
    expect([t.editor.cambiarTrazo("rayas"), t.trazos(), t.trazo(), t.pasos()]).toEqual([true, ["rayas", "rayas", "-", "continuo"], "rayas", 1]);
    expect(JSON.stringify(c)).toBe(simbolo);
    t.editor.deshacer();
    expect([t.trazos(), t.trazo()]).toEqual([["continuo", "rayas", "-", "continuo"], "varios"]);
  });

  it("sin líneas ni rectángulos elegidos no hay trazo; en Simular no cambia", () => {
    const t = armar(linea(0, "continuo"), texto(20));
    expect([t.trazo(), t.editor.cambiarTrazo("rayas")]).toEqual([undefined, false]);
    t.elegir(1);
    expect([t.trazo(), t.editor.cambiarTrazo("rayas")]).toEqual([undefined, false]);
    t.elegir(0);
    t.editor.entrarSimulacion();
    expect([t.editor.simulacion !== null, t.editor.cambiarTrazo("rayas"), t.trazos()]).toEqual([true, false, ["continuo", "-"]]);
  });
});
