// Referencias entre hojas en el editor (I4b2, docs/plan-I4b.md §5, D15 A y
// D-I4b-3 A): la lista bajo la bobina suma los contactos de otras hojas con
// su número («NA 13-14 (2: 4, 6)»); mover, borrar y deshacer la recalculan,
// renombrar una hoja no y reordenarlas cambia el número. El panel de un
// contacto muestra dónde está su bobina. Renombrar la bobina arrastra los
// contactos de otras hojas en un solo paso, y el editor de esa hoja se pone
// al día al volver a verla.

import { describe, expect, it, vi } from "vitest";
import { Borrar, colocar, Mover } from "../core/model/comandos";
import { crearDocumento, type Componente, type Documento } from "../core/model/documento";
import { normalizarEtiqueta } from "../core/model/etiquetas";
import { filaDeContacto, referenciasCruzadas, textoFilaDesde, type FilaReferencia } from "../core/model/referencias";
import { ReferenciasDocumento } from "../core/model/referenciasDocumento";
import { buscarSimbolo } from "../core/symbols";
import { DocumentoAbierto } from "./documentoAbierto";
import type { Editor } from "./editor";

const comp = (id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente => ({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });

function documento(...hojas: Componente[][]): Documento {
  const doc = crearDocumento({ titulo: "Referencias entre hojas", autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas.map((componentes, i) => ({ nombre: `Hoja ${i + 1}`, componentes, cables: [] }));
  return doc;
}

/** Hoja 1: bobina K1 y su NA; hoja 2: un NA y un NC de K1 y un pulsador. */
function dosHojas(): Documento {
  return documento(
    [comp("b1", "contactor.bobina", "K1", 0, 20), comp("a1", "contactor.auxiliar_na", "K1", 10, 11)],
    [comp("a2", "contactor.auxiliar_na", "K1", 4, 6), comp("c2", "contactor.auxiliar_nc", "K1", 8, 2), comp("s2", "pulsador.na", "S1", 20, 0)],
  );
}

const CON_2 = ["NA 13-14 (10, 11)", "NA 13-14 (2: 4, 6)", "NC 21-22 (2: 8, 2)"];

/** Las líneas de la bobina en el editor y en la escena (deben ser las mismas). */
function lineasDe(ed: Editor, id: string): readonly string[] | undefined {
  const l = ed.referencias.lineas(id);
  expect(ed.escena.obtener(id)?.referencias, `escena de ${id}`).toEqual(l);
  return l;
}

/** Lo que el panel muestra de la bobina del contacto `id`, como texto. */
function panelBobina(ed: Editor, id: string): string[] | null {
  ed.seleccionarIds([id]);
  const u = ed.resumenSeleccion().unico!;
  if (u.bobinas === null) return null;
  return u.bobinas.map((b) => (b.hoja === u.hoja ? `(${b.x}, ${b.y})` : `(${b.hoja + 1}: ${b.x}, ${b.y})`));
}

const r2 = (ed: Editor, id: string) => ed.avisos.de(id).filter((a) => a.regla === "R2").length;

describe("referencias con contactos de otras hojas", () => {
  it("la bobina lista los de la hoja 2 con «2:», en la escena también", () => {
    const da = new DocumentoAbierto(dosHojas());
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
  });

  it("el panel de la bobina muestra los contactos con «2:»; el del contacto, dónde está su bobina", () => {
    const da = new DocumentoAbierto(dosHojas());
    const ed = da.editor;
    ed.seleccionarIds(["b1"]);
    const u = ed.resumenSeleccion().unico!;
    expect(u.hoja).toBe(0);
    expect(u.contactos!.map((f) => f.contacto)).toEqual(["a1", "a2", "c2"]);
    expect(u.bobinas).toBeNull();
    expect(panelBobina(ed, "a1")).toEqual(["(0, 20)"]);
    da.elegir(1);
    expect(panelBobina(da.editor, "a2")).toEqual(["(1: 0, 20)"]);
    // Un pulsador no es contacto de bobina: sin sección.
    expect(panelBobina(da.editor, "s2")).toBeNull();
  });

  it("supuesto 1: K1 repetida entre hojas muestra la misma lista en las dos bobinas", () => {
    const doc = dosHojas();
    doc.hojas[1]!.componentes.push(comp("b2", "contactor.bobina", "K1", 30, 20));
    const da = new DocumentoAbierto(doc);
    const de1 = da.editor.referencias.filas("b1")!.map((f) => f.contacto);
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
    da.elegir(1);
    expect(da.editor.referencias.filas("b2")!.map((f) => f.contacto)).toEqual(de1);
    expect(lineasDe(da.editor, "b2")).toEqual(["NA 13-14 (1: 10, 11)", "NA 13-14 (4, 6)", "NC 21-22 (8, 2)"]);
  });

  it("supuesto 2: un contacto sin bobina muestra «Sin bobina» (lista vacía); con la bobina repetida, las dos ubicaciones", () => {
    const doc = dosHojas();
    doc.hojas[1]!.componentes.push(comp("x2", "contactor.auxiliar_na", "K9", 2, 2), comp("v2", "contactor.auxiliar_na", "", 3, 3));
    doc.hojas[1]!.componentes.push(comp("b2", "contactor.bobina", "K1", 30, 20));
    const da = new DocumentoAbierto(doc);
    da.elegir(1);
    const ed = da.editor;
    expect(panelBobina(ed, "x2")).toEqual([]);
    expect(panelBobina(ed, "v2")).toEqual([]);
    expect(panelBobina(ed, "a2")).toEqual(["(1: 0, 20)", "(30, 20)"]);
  });

  it("mover y borrar un contacto de la hoja 2 cambia la lista de la hoja 1; deshacer la restaura", () => {
    const da = new DocumentoAbierto(dosHojas());
    da.elegir(1);
    da.editor.ejecutar(new Mover(["a2"], 1, 0));
    da.editor.ejecutar(new Borrar(["c2"]));
    da.elegir(0);
    expect(lineasDe(da.editor, "b1")).toEqual(["NA 13-14 (10, 11)", "NA 13-14 (2: 5, 6)"]);
    // Deshacer salta a la hoja 2; al volver a la 1, la lista de antes.
    da.deshacer();
    da.deshacer();
    expect(da.indiceActiva).toBe(1);
    da.elegir(0);
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
    // Rehacer rehace solo el Mover.
    da.rehacer();
    da.elegir(0);
    expect(lineasDe(da.editor, "b1")).toEqual(["NA 13-14 (10, 11)", "NA 13-14 (2: 5, 6)", "NC 21-22 (2: 8, 2)"]);
  });

  it("mover la bobina en su hoja no cambia sus filas de otra hoja; el panel del contacto sigue a la bobina", () => {
    const da = new DocumentoAbierto(dosHojas());
    da.editor.ejecutar(new Mover(["b1"], 3, 0));
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
    da.elegir(1);
    expect(panelBobina(da.editor, "c2")).toEqual(["(1: 3, 20)"]);
  });

  it("renombrar una hoja no cambia las referencias ni redibuja la bobina", () => {
    const da = new DocumentoAbierto(dosHojas());
    const ed = da.editor;
    const antes = ed.referencias.lineas("b1");
    expect(da.renombrar(1, "Potencia")).toBeNull();
    expect(ed.referencias.lineas("b1")).toBe(antes);
    expect(lineasDe(ed, "b1")).toEqual(CON_2);
  });

  it("agregado 3: reordenar las hojas cambia el número en las referencias y en el panel del contacto", () => {
    const doc = dosHojas();
    doc.hojas.push({ nombre: "Hoja 3", componentes: [], cables: [] });
    const da = new DocumentoAbierto(doc);
    da.elegir(1);
    expect(panelBobina(da.editor, "a2")).toEqual(["(1: 0, 20)"]);
    const contactos = da.editor;
    // La hoja 1 pasa al final: la de los contactos queda primera y la de la bobina, tercera.
    expect(da.mover(0, 2)).toBe(true);
    expect(da.indiceActiva).toBe(2);
    da.elegir(0);
    expect(da.editor).toBe(contactos);
    expect(panelBobina(da.editor, "a2")).toEqual(["(3: 0, 20)"]);
    da.elegir(2);
    // Por borne y después por hoja: los de la hoja 1 van antes que el propio.
    expect(lineasDe(da.editor, "b1")).toEqual(["NA 13-14 (1: 4, 6)", "NA 13-14 (10, 11)", "NC 21-22 (1: 8, 2)"]);
    // Deshacer el reordenar: los números de antes.
    da.deshacer();
    expect(da.indiceActiva).toBe(0);
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
  });

  it("agregado 2: borrar la hoja de la bobina deja sus contactos con «Sin bobina» y R2; deshacer restaura «2:»", () => {
    const da = new DocumentoAbierto(dosHojas());
    da.elegir(1);
    expect(r2(da.editor, "a2")).toBe(0);
    da.elegir(0);
    expect(da.borrar(0)).toBe(true);
    expect(da.indiceActiva).toBe(0);
    const ed = da.editor;
    expect(panelBobina(ed, "a2")).toEqual([]);
    expect(panelBobina(ed, "c2")).toEqual([]);
    expect(r2(ed, "a2")).toBe(1);
    expect(r2(ed, "c2")).toBe(1);
    da.deshacer();
    expect(da.documento.hojas).toHaveLength(2);
    expect(lineasDe(da.editor, "b1")).toEqual(CON_2);
    da.elegir(1);
    expect(panelBobina(da.editor, "a2")).toEqual(["(1: 0, 20)"]);
    expect(r2(da.editor, "a2")).toBe(0);
  });

  it("una bobina colocada en otra hoja da lista a los contactos de la hoja a la vista al volver", () => {
    const doc = documento([comp("a1", "contactor.auxiliar_na", "K3", 2, 2)], []);
    const da = new DocumentoAbierto(doc);
    expect(panelBobina(da.editor, "a1")).toEqual([]);
    da.elegir(1);
    const c = colocar(doc, { tipo: "contactor.bobina", x: 5, y: 5, rot: 0, espejado: false, etiqueta: "K3", params: {} }, 1);
    da.editor.ejecutar(c);
    expect(lineasDe(da.editor, c.id)).toEqual(["NA 13-14 (1: 2, 2)"]);
    da.elegir(0);
    expect(panelBobina(da.editor, "a1")).toEqual(["(2: 5, 5)"]);
  });
});

describe("renombrar la bobina con contactos en otras hojas", () => {
  it("arrastra los de todas las hojas en un solo paso; la otra hoja se pone al día al verla; deshacer y rehacer", () => {
    const da = new DocumentoAbierto(dosHojas());
    da.elegir(1);
    const ed2 = da.editor;
    expect(ed2.escena.obtener("a2")?.etiqueta).toBe("K1");
    da.elegir(0);
    const ed = da.editor;
    const pasos = da.historial.cambios;
    ed.seleccionarIds(["b1"]);
    expect(ed.cambiarEtiqueta("b1", "K5")).toBe(true);
    expect(da.historial.cambios).toBe(pasos + 1);
    expect(ed.resumenSeleccion().unico!.renombre).toEqual({ vieja: "K1", nueva: "K5", contactos: 3, motivo: null });
    expect(da.documento.hojas[1]!.componentes.map((c) => c.etiqueta)).toEqual(["K5", "K5", "S1"]);
    expect(lineasDe(ed, "b1")).toEqual(CON_2);
    // La hoja 2 (su editor ya armado) se pone al día al verla: etiqueta en la escena, sin R2, panel.
    da.elegir(1);
    expect(da.editor).toBe(ed2);
    expect(ed2.escena.obtener("a2")?.etiqueta).toBe("K5");
    expect(ed2.escena.obtener("c2")?.etiqueta).toBe("K5");
    expect(r2(ed2, "a2")).toBe(0);
    expect(panelBobina(ed2, "a2")).toEqual(["(1: 0, 20)"]);
    // Deshacer desde la hoja 2: salta a la 1 y deshace todo el paso.
    da.deshacer();
    expect(da.indiceActiva).toBe(0);
    expect(da.documento.hojas.flatMap((h) => h.componentes.map((c) => c.etiqueta))).toEqual(["K1", "K1", "K1", "K1", "S1"]);
    da.elegir(1);
    expect(ed2.escena.obtener("a2")?.etiqueta).toBe("K1");
    expect(r2(ed2, "a2")).toBe(0);
    da.rehacer();
    da.elegir(1);
    expect(ed2.escena.obtener("c2")?.etiqueta).toBe("K5");
  });

  it("sin el editor de la hoja 2 armado, al verla por primera vez ya está al día", () => {
    const da = new DocumentoAbierto(dosHojas());
    da.editor.cambiarEtiqueta("b1", "K7");
    expect(da.armados).toBe(1);
    da.elegir(1);
    expect(da.editor.escena.obtener("a2")?.etiqueta).toBe("K7");
    expect(panelBobina(da.editor, "a2")).toEqual(["(1: 0, 20)"]);
  });

  it("con otra bobina K1 en otra hoja no hay arrastre (R4): cambia solo la bobina", () => {
    const doc = dosHojas();
    doc.hojas[1]!.componentes.push(comp("b2", "contactor.bobina", "K1", 30, 20));
    const da = new DocumentoAbierto(doc);
    da.editor.seleccionarIds(["b1"]);
    da.editor.cambiarEtiqueta("b1", "K5");
    expect(da.editor.resumenSeleccion().unico!.renombre).toMatchObject({ contactos: 0, motivo: "otra_bobina_vieja" });
    expect(da.documento.hojas[1]!.componentes.map((c) => c.etiqueta)).toEqual(["K1", "K1", "S1", "K1"]);
  });

  it("con una bobina K5 en otra hoja tampoco: ya hay una K5", () => {
    const doc = dosHojas();
    doc.hojas[1]!.componentes.push(comp("b2", "contactor.bobina", "K5", 30, 20));
    const da = new DocumentoAbierto(doc);
    da.editor.seleccionarIds(["b1"]);
    da.editor.cambiarEtiqueta("b1", "K5");
    expect(da.editor.resumenSeleccion().unico!.renombre).toMatchObject({ contactos: 0, motivo: "otra_bobina_nueva" });
  });
});

describe("con una hoja", () => {
  it("las referencias del documento no se arman al editar (B10)", () => {
    const doc = documento([comp("b1", "contactor.bobina", "K1", 0, 20), comp("a1", "contactor.auxiliar_na", "K1", 10, 11)]);
    const da = new DocumentoAbierto(doc);
    da.editor.ejecutar(new Mover(["a1"], 1, 0));
    da.editor.cambiarEtiqueta("b1", "K2");
    expect(da.referencias.hojaDe("a1")).toBeUndefined();
    expect(lineasDe(da.editor, "b1")).toEqual(["NA 13-14 (11, 11)"]);
    // Agregar una hoja lo arma.
    da.agregar();
    da.elegir(0);
    expect(da.referencias.hojaDe("a1")).toBe(doc.hojas[0]);
  });
});

// ── Al azar: cada editor, al verse, igual que calcular todo de cero ─────────

/** Las líneas de cada bobina de la hoja `i`, de cero (sin cachés). */
function esperado(doc: Documento, i: number): Map<string, string[]> {
  const h = doc.hojas[i]!;
  const externos = (e: string): FilaReferencia[] => {
    const salida: FilaReferencia[] = [];
    doc.hojas.forEach((otra, j) => {
      if (j === i) return;
      for (const c of otra.componentes) {
        if (normalizarEtiqueta(c.etiqueta) !== e) continue;
        const f = filaDeContacto(c.id, buscarSimbolo(c.tipo), j, c.x, c.y);
        if (f) salida.push(f);
      }
    });
    return salida;
  };
  return new Map([...referenciasCruzadas(h, i, externos)].map(([id, filas]) => [id, filas.map((f) => textoFilaDesde(f, i))]));
}

function azar(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/** 300 pasos al azar en 3 hojas; devuelve cuántas veces la hoja a la vista no coincidió con el cálculo de cero. */
function recorrer(semilla: number): { diferencias: number; hechas: Record<string, number> } {
  const r = azar(semilla);
  const elegir = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const doc = documento(
    [comp("b1", "contactor.bobina", "K1", 0, 0), comp("a1", "contactor.auxiliar_na", "K2", 5, 5)],
    [comp("b2", "contactor.bobina", "K2", 0, 0), comp("a2", "contactor.auxiliar_nc", "K1", 5, 5)],
    [comp("a3", "contactor.auxiliar_na", "K1", 5, 5), comp("a4", "contactor.principal", "K3", 9, 9)],
  );
  const da = new DocumentoAbierto(doc);
  const tipos = ["contactor.bobina", "contactor.auxiliar_na", "contactor.auxiliar_nc", "contactor.principal", "pulsador.na"];
  const etiquetas = ["K1", "K2", "K3", ""];
  const hechas: Record<string, number> = {};
  let diferencias = 0;
  for (let paso = 0; paso < 300; paso++) {
    const ed = da.editor;
    const i = da.indiceActiva;
    const propios = doc.hojas[i]!.componentes;
    const op = elegir(["colocar", "mover", "borrar", "etiqueta", "renombrar", "deshacer", "rehacer", "elegir", "elegir", "reordenar", "nombre"]);
    if (op === "colocar") {
      ed.ejecutar(colocar(doc, { tipo: elegir(tipos), x: Math.floor(r() * 40), y: Math.floor(r() * 40), rot: 0, espejado: false, etiqueta: elegir(etiquetas), params: {} }, i));
    } else if (op === "mover" && propios.length > 0) {
      ed.ejecutar(new Mover([elegir(propios).id], Math.floor(r() * 7) - 3, Math.floor(r() * 7) - 3));
    } else if (op === "borrar" && propios.length > 0) {
      ed.ejecutar(new Borrar([elegir(propios).id]));
    } else if ((op === "etiqueta" || op === "renombrar") && propios.length > 0) {
      const c = op === "renombrar" ? propios.find((k) => k.tipo === "contactor.bobina") : elegir(propios);
      if (c) ed.cambiarEtiqueta(c.id, elegir(etiquetas));
    } else if (op === "deshacer") {
      da.deshacer();
    } else if (op === "rehacer") {
      da.rehacer();
    } else if (op === "elegir") {
      da.elegir(Math.floor(r() * doc.hojas.length));
    } else if (op === "reordenar") {
      da.mover(Math.floor(r() * 3), Math.floor(r() * 3));
    } else if (op === "nombre") {
      da.renombrar(Math.floor(r() * 3), `H${paso}`);
    } else continue;
    hechas[op] = (hechas[op] ?? 0) + 1;
    const v = da.editor;
    const e = esperado(doc, da.indiceActiva);
    let igual = JSON.stringify([...v.referencias.todas()]) === JSON.stringify([...e]);
    for (const [id, l] of e) if (JSON.stringify(v.escena.obtener(id)?.referencias) !== JSON.stringify(l)) igual = false;
    if (!igual) diferencias++;
  }
  return { diferencias, hechas };
}

describe("al azar", () => {
  it("300 pasos en 3 hojas: la hoja a la vista coincide siempre con el cálculo de cero", () => {
    const { diferencias, hechas } = recorrer(4402);
    expect(diferencias).toBe(0);
    for (const op of ["colocar", "mover", "borrar", "etiqueta", "renombrar", "deshacer", "rehacer", "elegir", "reordenar", "nombre"]) {
      expect(hechas[op], op).toBeGreaterThan(0);
    }
  });

  it("a propósito: sin las anotaciones entre hojas, el recorrido encuentra diferencias", () => {
    vi.spyOn(ReferenciasDocumento.prototype, "tomarSucias").mockReturnValue(null);
    expect(recorrer(4402).diferencias).toBeGreaterThan(0);
    vi.restoreAllMocks();
  });
});
