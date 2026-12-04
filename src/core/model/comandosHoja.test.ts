// Comandos de hoja (I4a): agregar, renombrar, borrar y mover, exactos al
// aplicar, deshacer y rehacer; nombres vacíos o repetidos; «Hoja N»; la hoja
// de cada paso en el Historial y en `unirCambios`.

import { describe, expect, it } from "vitest";
import { colocar, Grupo, unirCambios, type Cambio } from "./comandos";
import {
  agregarHoja,
  AgregarHoja,
  BorrarHoja,
  esComandoDeHojas,
  motivoNombreHoja,
  MoverHoja,
  nombreHojaNueva,
  normalizarNombreHoja,
  RenombrarHoja,
} from "./comandosHoja";
import { crearDocumento, type Documento, type Hoja } from "./documento";
import { Historial } from "./historial";

const meta = { titulo: "Prueba", autor: "Bruno Jerke", fecha: "2026-12-04" };

/** Un documento con las hojas `nombres`; la segunda con una lámpara. */
function conHojas(...nombres: string[]): Documento {
  const doc = crearDocumento(meta);
  doc.hojas[0]!.nombre = nombres[0] ?? "Hoja 1";
  for (const n of nombres.slice(1)) doc.hojas.push({ nombre: n, componentes: [], cables: [] });
  if (doc.hojas[1]) colocar(doc, { tipo: "senalizacion.lampara", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "H1", params: {} }, 1).aplicar(doc);
  return doc;
}

const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const nombres = (doc: Documento) => doc.hojas.map((h) => h.nombre);

describe("nombres de hoja", () => {
  it("se recortan los espacios; vacío o repetido (sin mirar mayúsculas) no entra, con el nombre de la que ya está", () => {
    const doc = conHojas("Hoja 1", "Potencia");
    expect(normalizarNombreHoja("  Mando  ")).toBe("Mando");
    expect(motivoNombreHoja(doc, "Mando", 0)).toBeNull();
    expect(motivoNombreHoja(doc, "   ", 0)).toBe("El nombre de la hoja no puede quedar vacío");
    expect(motivoNombreHoja(doc, "potencia ", 0)).toBe("Ya hay una hoja «Potencia»");
    // La misma hoja puede quedarse con su nombre (o cambiarle las mayúsculas).
    expect(motivoNombreHoja(doc, "POTENCIA", 1)).toBeNull();
    // Para una hoja nueva (-1), choca con todas.
    expect(motivoNombreHoja(doc, "hoja 1", -1)).toBe("Ya hay una hoja «Hoja 1»");
  });

  it("«Hoja N»: el menor N libre, sin mirar mayúsculas", () => {
    expect(nombreHojaNueva(conHojas("Hoja 1"))).toBe("Hoja 2");
    expect(nombreHojaNueva(conHojas("Mando", "Potencia"))).toBe("Hoja 1");
    expect(nombreHojaNueva(conHojas("Hoja 1", "hoja 2", "Hoja 4"))).toBe("Hoja 3");
  });
});

describe("AgregarHoja", () => {
  it("agrega una hoja vacía en su lugar; deshacer la saca y rehacer pone el mismo objeto", () => {
    const doc = conHojas("Hoja 1", "Hoja 2");
    const antes = copia(doc);
    const c = new AgregarHoja("  Mando ", 1);
    const cambio = c.aplicar(doc);
    expect(nombres(doc)).toEqual(["Hoja 1", "Mando", "Hoja 2"]);
    expect(doc.hojas[1]).toBe(c.hoja);
    expect(c.hoja).toEqual({ nombre: "Mando", componentes: [], cables: [] });
    expect(cambio).toEqual({ componentes: [], cables: [], hoja: c.hoja, hojas: true });
    expect(c.deshacer(doc).hoja).toBe(c.hoja);
    expect(doc).toEqual(antes);
    c.aplicar(doc);
    expect(doc.hojas[1]).toBe(c.hoja);
  });

  it("agregarHoja: «Hoja N» al final", () => {
    const doc = conHojas("Hoja 1", "Hoja 3");
    const c = agregarHoja(doc);
    c.aplicar(doc);
    expect(nombres(doc)).toEqual(["Hoja 1", "Hoja 3", "Hoja 2"]);
  });

  it("con un nombre repetido o un lugar que no existe, tira y no cambia nada", () => {
    const doc = conHojas("Hoja 1", "Hoja 2");
    const antes = copia(doc);
    expect(() => new AgregarHoja("hoja 2", 0).aplicar(doc)).toThrow("Ya hay una hoja «Hoja 2»");
    expect(() => new AgregarHoja("Otra", 3).aplicar(doc)).toThrow(RangeError);
    expect(() => new AgregarHoja("Otra", -1).aplicar(doc)).toThrow(RangeError);
    expect(doc).toEqual(antes);
  });
});

describe("RenombrarHoja", () => {
  it("cambia el nombre (recortado) y deshacer deja el de antes", () => {
    const doc = conHojas("Hoja 1", "Hoja 2");
    const antes = copia(doc);
    const hoja = doc.hojas[1]!;
    const c = new RenombrarHoja(1, " Potencia ");
    expect(c.aplicar(doc)).toEqual({ componentes: [], cables: [], hoja, hojas: true });
    expect(hoja.nombre).toBe("Potencia");
    c.deshacer(doc);
    expect(doc).toEqual(antes);
    c.aplicar(doc);
    expect(hoja.nombre).toBe("Potencia");
  });

  it("vacío o repetido tira y no cambia nada; deshacer sin aplicar, también", () => {
    const doc = conHojas("Hoja 1", "Hoja 2");
    const antes = copia(doc);
    expect(() => new RenombrarHoja(0, "  ").aplicar(doc)).toThrow("vacío");
    expect(() => new RenombrarHoja(0, "HOJA 2").aplicar(doc)).toThrow("Ya hay una hoja «Hoja 2»");
    expect(() => new RenombrarHoja(5, "X").aplicar(doc)).toThrow(RangeError);
    expect(() => new RenombrarHoja(0, "X").deshacer(doc)).toThrow("no se aplicó");
    expect(doc).toEqual(antes);
  });
});

describe("BorrarHoja", () => {
  it("saca la hoja con todo; deshacer la vuelve a poner (el mismo objeto) con su nombre, lugar y contenido", () => {
    const doc = conHojas("Hoja 1", "Potencia", "Hoja 3");
    const antes = copia(doc);
    const hoja = doc.hojas[1]!;
    const c = new BorrarHoja(1);
    expect(c.aplicar(doc)).toEqual({ componentes: [], cables: [], hoja, hojas: true });
    expect(nombres(doc)).toEqual(["Hoja 1", "Hoja 3"]);
    expect(c.deshacer(doc).hoja).toBe(hoja);
    expect(doc.hojas[1]).toBe(hoja);
    expect(doc).toEqual(antes);
  });

  it("no borra la única hoja", () => {
    const doc = conHojas("Hoja 1");
    expect(() => new BorrarHoja(0).aplicar(doc)).toThrow("única");
    expect(doc.hojas).toHaveLength(1);
  });
});

describe("MoverHoja", () => {
  it("lleva la hoja a su lugar (las demás se corren) y deshacer la vuelve", () => {
    const doc = conHojas("A", "B", "C", "D");
    const antes = copia(doc);
    const a = doc.hojas[0]!;
    const c = new MoverHoja(0, 2);
    expect(c.aplicar(doc).hoja).toBe(a);
    expect(nombres(doc)).toEqual(["B", "C", "A", "D"]);
    expect(c.deshacer(doc).hoja).toBe(a);
    expect(doc).toEqual(antes);
    new MoverHoja(3, 0).aplicar(doc);
    expect(nombres(doc)).toEqual(["D", "A", "B", "C"]);
  });

  it("al mismo lugar o fuera de rango, tira", () => {
    const doc = conHojas("A", "B");
    expect(() => new MoverHoja(1, 1).aplicar(doc)).toThrow("ya está ahí");
    expect(() => new MoverHoja(0, 2).aplicar(doc)).toThrow(RangeError);
    expect(nombres(doc)).toEqual(["A", "B"]);
  });
});

describe("esComandoDeHojas", () => {
  it("los cuatro sí; los de componentes no", () => {
    const doc = conHojas("A", "B");
    expect(esComandoDeHojas(new AgregarHoja("C", 0))).toBe(true);
    expect(esComandoDeHojas(new RenombrarHoja(0, "C"))).toBe(true);
    expect(esComandoDeHojas(new BorrarHoja(0))).toBe(true);
    expect(esComandoDeHojas(new MoverHoja(0, 1))).toBe(true);
    expect(esComandoDeHojas(colocar(doc, { tipo: "senalizacion.lampara", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }))).toBe(false);
    expect(esComandoDeHojas(undefined)).toBe(false);
  });
});

describe("la hoja de cada paso (Historial y unirCambios)", () => {
  const lampara = (doc: Documento, hoja: number) =>
    colocar(doc, { tipo: "senalizacion.lampara", x: hoja, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }, hoja);

  it("el Historial recuerda la hoja que le dieron y la devuelve al deshacer y rehacer", () => {
    const doc = conHojas("A", "B");
    const [a, b] = doc.hojas as [Hoja, Hoja];
    const h = new Historial(doc);
    expect(h.ejecutar(lampara(doc, 0), a).hoja).toBe(a);
    expect(h.ejecutar(lampara(doc, 1), b).hoja).toBe(b);
    expect(h.hojaSiguienteDeshacer).toBe(b);
    expect(h.deshacer()!.hoja).toBe(b);
    expect(h.hojaSiguienteDeshacer).toBe(a);
    expect(h.hojaSiguienteRehacer).toBe(b);
    expect(h.rehacer()!.hoja).toBe(b);
    // Sin hoja (un comando suelto de los tests de antes): no inventa una.
    const c = h.ejecutar(lampara(doc, 0));
    expect(c.hoja).toBeUndefined();
    expect(h.hojaSiguienteDeshacer).toBeUndefined();
  });

  it("un comando de hoja trae la suya, aunque le den otra", () => {
    const doc = conHojas("A", "B");
    const [a, b] = doc.hojas as [Hoja, Hoja];
    const h = new Historial(doc);
    expect(h.ejecutar(new RenombrarHoja(1, "Potencia"), a).hoja).toBe(b);
    expect(h.hojaSiguienteDeshacer).toBe(b);
    const borrar = new BorrarHoja(0);
    expect(h.ejecutar(borrar).hoja).toBe(a);
    expect(h.deshacer()).toEqual({ componentes: [], cables: [], hoja: a, hojas: true });
  });

  it("`cambios` sube con cada paso hecho, deshecho o rehecho, también los de hoja", () => {
    const doc = conHojas("A");
    const h = new Historial(doc);
    expect(h.cambios).toBe(0);
    h.ejecutar(agregarHoja(doc));
    h.deshacer();
    h.rehacer();
    expect(h.cambios).toBe(3);
    expect(h.modificado).toBe(true);
  });

  it("agrupar en una hoja: el Grupo lleva la hoja", () => {
    const doc = conHojas("A", "B");
    const b = doc.hojas[1]!;
    const h = new Historial(doc);
    expect(h.agrupar([lampara(doc, 1), lampara(doc, 1)], b).hoja).toBe(b);
    expect(h.siguienteDeshacer).toBeInstanceOf(Grupo);
    expect(h.deshacer()!.hoja).toBe(b);
  });

  it("unirCambios conserva la hoja si todas dicen la misma, y `hojas` si alguno la trae", () => {
    const doc = conHojas("A", "B");
    const [a, b] = doc.hojas as [Hoja, Hoja];
    const de = (hoja?: Hoja, ids: string[] = []): Cambio => ({ componentes: ids, cables: [], ...(hoja ? { hoja } : {}) });
    expect(unirCambios([de(a, ["c1"]), de(a, ["c2"]), de(undefined, ["c3"])])).toEqual({ componentes: ["c1", "c2", "c3"], cables: [], hoja: a });
    expect(unirCambios([de(a), de(b)]).hoja).toBeUndefined();
    expect(unirCambios([de(a), { componentes: [], cables: [], hoja: a, hojas: true }])).toEqual({ componentes: [], cables: [], hoja: a, hojas: true });
    expect(unirCambios([de(), de()])).toEqual({ componentes: [], cables: [] });
  });
});
