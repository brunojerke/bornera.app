// Referencias entre hojas en el núcleo (I4b2, docs/plan-I4b.md §5): las
// listas suman los contactos de otras hojas con su número («(2: 10, 11)»),
// ReferenciasDocumento se arma recién con más de una hoja y anota en las
// otras hojas las etiquetas que tocó cada cambio.

import { describe, expect, it } from "vitest";
import { crearDocumento, type Componente, type Documento } from "./documento";
import { referenciasCruzadas, textoFila, textoFilaDesde, textoUbicacion } from "./referencias";
import { ReferenciasDocumento } from "./referenciasDocumento";

const comp = (id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente => ({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });

function documento(...hojas: Componente[][]): Documento {
  const doc = crearDocumento({ titulo: "Referencias", autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas.map((componentes, i) => ({ nombre: `Hoja ${i + 1}`, componentes, cables: [] }));
  return doc;
}

/** Hoja 1: bobina K1 y su NA; hoja 2: un NA y un NC de K1; hoja 3: el NC de K2 (sin bobina). */
function tresHojas(): Documento {
  return documento(
    [comp("b1", "contactor.bobina", "K1", 0, 20), comp("a1", "contactor.auxiliar_na", "K1", 10, 11)],
    [comp("a2", "contactor.auxiliar_na", "K1", 4, 6), comp("c2", "contactor.auxiliar_nc", "K1", 8, 2)],
    [comp("c3", "contactor.auxiliar_nc", "K2", 1, 1)],
  );
}

const lineas = (doc: Documento, i: number, docu = new ReferenciasDocumento(doc)) => {
  const h = doc.hojas[i]!;
  const refs = referenciasCruzadas(h, i, (e) => docu.contactosFuera(h, e));
  return new Map([...refs].map(([id, filas]) => [id, filas.map((f) => textoFilaDesde(f, i))]));
};

describe("textos con la hoja (D15 A)", () => {
  it("solo un contacto de otra hoja lleva el número de su hoja, desde 1", () => {
    expect(textoUbicacion({ hoja: 1, x: 10, y: 11 }, 0)).toBe("(2: 10, 11)");
    expect(textoUbicacion({ hoja: 1, x: 10, y: 11 }, 1)).toBe("(10, 11)");
    expect(textoUbicacion({ hoja: 3, x: -4, y: 0 })).toBe("(-4, 0)");
    const f = { contacto: "a", clase: "NA" as const, bornes: ["13", "14"], polos: [["13", "14"]] as const, ubicacion: { hoja: 1, x: 10, y: 11 } };
    expect(textoFilaDesde(f, 0)).toBe("NA 13-14 (2: 10, 11)");
    expect(textoFila(f)).toBe("NA 13-14 (10, 11)");
  });
});

describe("referenciasCruzadas con contactos de otras hojas", () => {
  it("la lista suma los de otras hojas, por borne y después por hoja", () => {
    const doc = tresHojas();
    expect(lineas(doc, 0)).toEqual(new Map([["b1", ["NA 13-14 (10, 11)", "NA 13-14 (2: 4, 6)", "NC 21-22 (2: 8, 2)"]]]));
  });

  it("una bobina sin contactos en su hoja tiene lista si los hay en otra", () => {
    const doc = documento([comp("b1", "contactor.bobina", "K1")], [comp("a2", "contactor.auxiliar_na", "K1", 4, 6)]);
    expect(lineas(doc, 0)).toEqual(new Map([["b1", ["NA 13-14 (2: 4, 6)"]]]));
  });

  it("sin contactos en ninguna hoja no hay lista, y un contacto sin etiqueta no entra", () => {
    const doc = documento([comp("b1", "contactor.bobina", "K1")], [comp("a2", "contactor.auxiliar_na", "", 4, 6)]);
    expect(lineas(doc, 0).size).toBe(0);
  });

  it("K1 repetida entre hojas: las dos bobinas listan los mismos contactos, cada una desde su hoja", () => {
    const doc = documento(
      [comp("b1", "contactor.bobina", "K1", 0, 20), comp("a1", "contactor.auxiliar_na", "K1", 10, 11)],
      [comp("b2", "contactor.bobina", "K1", 0, 20), comp("a2", "contactor.auxiliar_na", "K1", 4, 6)],
    );
    const h1 = doc.hojas[0]!;
    const h2 = doc.hojas[1]!;
    const docu = new ReferenciasDocumento(doc);
    const de1 = referenciasCruzadas(h1, 0, (e) => docu.contactosFuera(h1, e)).get("b1")!;
    const de2 = referenciasCruzadas(h2, 1, (e) => docu.contactosFuera(h2, e)).get("b2")!;
    expect(de1.map((f) => f.contacto)).toEqual(["a1", "a2"]);
    expect(de2.map((f) => f.contacto)).toEqual(["a1", "a2"]);
    expect(lineas(doc, 0, docu).get("b1")).toEqual(["NA 13-14 (10, 11)", "NA 13-14 (2: 4, 6)"]);
    expect(lineas(doc, 1, docu).get("b2")).toEqual(["NA 13-14 (1: 10, 11)", "NA 13-14 (4, 6)"]);
  });
});

describe("ReferenciasDocumento", () => {
  it("con una hoja no se arma: no anota ni conoce hojas (B10)", () => {
    const doc = documento([comp("b1", "contactor.bobina", "K1"), comp("a1", "contactor.auxiliar_na", "K1")]);
    const docu = new ReferenciasDocumento(doc);
    expect(docu.activo).toBe(false);
    expect(docu.contactosFuera(doc.hojas[0]!, "K1")).toEqual([]);
    expect(docu.reflejar(doc.hojas[0]!, "a1", { ...doc.hojas[0]!.componentes[1]!, x: 5 })).toBe(false);
    expect(docu.hojaDe("a1")).toBeUndefined();
    // El panel de un contacto, igual: una pasada por la hoja.
    expect(docu.bobinas("K1")).toEqual([{ hoja: 0, x: 0, y: 0 }]);
  });

  it("anota en las otras hojas las etiquetas tocadas, viejas y nuevas; mover también", () => {
    const doc = tresHojas();
    const [h1, h2, h3] = doc.hojas as [typeof doc.hojas[0], typeof doc.hojas[0], typeof doc.hojas[0]];
    const docu = new ReferenciasDocumento(doc);
    expect(docu.activo).toBe(true);
    expect(docu.hojaDe("c2")).toBe(h2);
    // Mover el NA de la hoja 2.
    const a2 = h2!.componentes[0]!;
    a2.x = 30;
    expect(docu.reflejar(h2!, "a2", a2)).toBe(true);
    expect(docu.tomarSucias(h1!)).toEqual({ todas: false, etiquetas: new Set(["K1"]) });
    expect(docu.tomarSucias(h1!)).toBeNull();
    expect(docu.tomarSucias(h2!)).toBeNull();
    expect(docu.tomarSucias(h3!)!.etiquetas).toEqual(new Set(["K1"]));
    // Sin cambio, nada.
    expect(docu.reflejar(h2!, "a2", a2)).toBe(false);
    // Cambiar de K1 a K2: las dos.
    a2.etiqueta = "K2";
    docu.reflejar(h2!, "a2", a2);
    expect(docu.tomarSucias(h1!)!.etiquetas).toEqual(new Set(["K1", "K2"]));
    expect(docu.contactosFuera(h1!, "K2").map((f) => f.contacto).sort()).toEqual(["a2", "c3"]);
    // Borrarlo.
    h2!.componentes.splice(0, 1);
    docu.reflejar(h2!, "a2", undefined);
    expect(docu.hojaDe("a2")).toBeUndefined();
    expect(docu.contactosFuera(h1!, "K2").map((f) => f.contacto)).toEqual(["c3"]);
  });

  it("rearmar deja todas las hojas para recalcular entero y lee los números nuevos", () => {
    const doc = tresHojas();
    const docu = new ReferenciasDocumento(doc);
    expect(docu.contactosFuera(doc.hojas[0]!, "K1").map((f) => f.ubicacion.hoja)).toEqual([1, 1]);
    // Reordenar: la hoja 2 pasa a ser la 3.
    doc.hojas = [doc.hojas[0]!, doc.hojas[2]!, doc.hojas[1]!];
    docu.rearmar();
    for (const h of doc.hojas) expect(docu.tomarSucias(h)!.todas).toBe(true);
    expect(docu.contactosFuera(doc.hojas[0]!, "K1").map((f) => f.ubicacion.hoja)).toEqual([2, 2]);
  });

  it("bobinas: las de la etiqueta en todas las hojas, en orden de hoja y de (y, x)", () => {
    const doc = documento(
      [comp("a1", "contactor.auxiliar_na", "K1")],
      [comp("b3", "contactor.bobina", "K1", 5, 9), comp("b2", "contactor.bobina", "K1", 7, 3)],
      [comp("b1", "contactor.bobina", "K1", 1, 1)],
    );
    const docu = new ReferenciasDocumento(doc);
    expect(docu.bobinas("K1")).toEqual([
      { hoja: 1, x: 7, y: 3 },
      { hoja: 1, x: 5, y: 9 },
      { hoja: 2, x: 1, y: 1 },
    ]);
    expect(docu.bobinas("K9")).toEqual([]);
    expect(docu.bobinas("")).toEqual([]);
  });
});
