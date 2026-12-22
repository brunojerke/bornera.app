// Los datos del documento y de la hoja en Propiedades (T67), sin DOM: el
// borrador de cada campo contra un documento abierto de verdad, como lo usa
// FichaDocumento.svelte; deshacer, guardar (v1 o v2) y el título de la ventana.

// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar, serializar, serializarPorLineas } from "../core/io";
import { crearDocumento, type Documento } from "../core/model/documento";
import { DocumentoAbierto } from "../editor/documentoAbierto";
import type { DestinoVista } from "../editor/editor";
import { nombreDocumento, tituloVentana } from "./archivo";
import { nombreArchivo } from "./brn";
import { EdicionCampo } from "./edicionEtiqueta";
import { CAMPOS_DOCUMENTO, fechaRara, mostrarDato, reglasDato, topeDato, type CambiarDato, type CampoFicha } from "./ficha";

const RAROS = readFileSync(new URL("../../tests/circuitos/formato-v1/textos-raros.brn.json", import.meta.url), "utf8") as string;

function abrir(texto: string): Documento {
  const r = deserializar(texto);
  if (!r.ok) throw new Error(r.errores.map((e) => e.mensaje).join("; "));
  return r.documento;
}

function armar(doc: Documento = crearDocumento({ titulo: "Marcha", autor: "", fecha: "2026-12-22" })) {
  const da = new DocumentoAbierto(doc);
  let cuadros = 0;
  const contar = () => void cuadros++;
  da.editor.vista = { invalidar: contar, invalidarRegion: contar } satisfies DestinoVista;
  /** Los títulos de la ventana sin archivo, como los arma Ventana con cada aviso del historial. */
  const titulos: string[] = [];
  da.alCambiarHistorial = () => titulos.push(tituloVentana({ archivo: null, titulo: doc.meta.titulo, modificado: da.modificado }));
  const cambiar: CambiarDato = (campo, valor, hoja) => (campo === "hoja" ? da.renombrar(hoja, valor) === null : da.cambiarMeta(campo, valor));
  const mostrar = (campo: CampoFicha) => mostrarDato(campo, doc.meta, da.activa.nombre);
  /** Entra al campo, escribe (o no) y sale o aprieta Enter. */
  const editar = (campo: CampoFicha, escrito?: string, modo: "enter" | "salir" = "salir") => {
    const e = new EdicionCampo(reglasDato(campo, doc, da.indiceActiva));
    e.empezar(cambiar, campo, mostrar(campo));
    if (escrito !== undefined) e.escribir(escrito);
    return e.confirmar(modo);
  };
  const pasos = () => da.historial["hechos"].length as number;
  const version = () => (JSON.parse(serializar(doc)) as { version: number }).version;
  return { da, doc, titulos, mostrar, editar, pasos, version, cuadros: () => cuadros };
}

const TODOS: CampoFicha[] = [...CAMPOS_DOCUMENTO.map(([c]) => c), "hoja"];
const valorDe = (c: CampoFicha) => (c === "fecha" ? "2020-02-29" : "Otro");

describe("editar un dato (T67)", () => {
  it.each(TODOS)("%s: un paso, deshacer y rehacer iguales; sin cambio, sin paso", (campo) => {
    const t = armar();
    const antes = serializar(t.doc);
    expect(t.editar(campo)).toBe("sinCambios");
    expect(t.editar(campo, t.mostrar(campo) + " ")).toBe("sinCambios");
    expect(t.pasos()).toBe(0);
    expect(t.editar(campo, valorDe(campo), "enter")).toBe("aplicado");
    expect([t.pasos(), t.mostrar(campo)]).toEqual([1, valorDe(campo)]);
    const despues = serializar(t.doc);
    t.da.deshacer();
    expect([serializar(t.doc), t.da.modificado]).toEqual([antes, false]);
    t.da.rehacer();
    expect(serializar(t.doc)).toBe(despues);
    expect(serializar(abrir(despues))).toBe(despues);
  });

  it("título, autor, fecha y hoja siguen en v1; cliente, número y revisión pasan a v2 y vacíos vuelven", () => {
    for (const campo of TODOS) {
      const t = armar();
      t.editar(campo, valorDe(campo));
      const v2 = ["cliente", "numero", "revision"].includes(campo);
      expect([campo, t.version()]).toEqual([campo, v2 ? 2 : 1]);
      if (v2) t.editar(campo, "");
      expect([campo, t.version()]).toEqual([campo, 1]);
    }
  });

  it("no pide ni un cuadro del lienzo: tampoco deshacer ni rehacer", () => {
    const t = armar();
    for (const [campo] of CAMPOS_DOCUMENTO) t.editar(campo, valorDe(campo));
    for (let i = 0; i < 6; i++) t.da.deshacer();
    for (let i = 0; i < 6; i++) t.da.rehacer();
    expect(t.cuadros()).toBe(0);
  });

  it("deshacer un dato no cambia de hoja, desde el teclado (Editor) ni desde el documento", () => {
    const t = armar();
    t.editar("autor", "Ana");
    t.editar("autor", "Bruno");
    t.doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    t.da.elegir(1);
    t.da.editor.deshacer();
    expect([t.doc.meta.autor, t.da.indiceActiva]).toEqual(["Ana", 1]);
    t.da.deshacer();
    expect([t.doc.meta.autor, t.da.indiceActiva]).toEqual(["", 1]);
    t.da.editor.rehacer();
    expect([t.doc.meta.autor, t.da.indiceActiva]).toEqual(["Ana", 1]);
  });

  it("topes: Enter avisa y sigue, salir vuelve; uno más largo de un archivo se conserva", () => {
    for (const [campo] of CAMPOS_DOCUMENTO.filter(([c]) => c !== "fecha")) {
      const t = armar();
      const largo = "a".repeat(topeDato(campo) + 1);
      expect([t.editar(campo, largo, "enter"), t.editar(campo, largo), t.pasos()]).toEqual(["error", "revertido", 0]);
      expect(t.editar(campo, largo.slice(1))).toBe("aplicado");
    }
    const t = armar(crearDocumento({ titulo: "x".repeat(200), autor: "", fecha: "" }));
    expect([t.editar("titulo"), t.doc.meta.titulo.length]).toEqual(["sinCambios", 200]);
  });

  it("hoja: vacía o repetida no entra", () => {
    const t = armar();
    t.doc.hojas.push({ nombre: "Mando", componentes: [], cables: [] });
    expect([t.editar("hoja", " ", "enter"), t.editar("hoja", "mando"), t.pasos()]).toEqual(["error", "revertido", 0]);
  });

  it("en Simular no cambia nada", () => {
    const t = armar();
    t.da.editor.entrarSimulacion();
    expect(t.da.simulacion).not.toBeNull();
    for (const campo of TODOS) expect([campo, t.editar(campo, valorDe(campo))]).not.toEqual([campo, "error"]);
    expect([t.pasos(), t.doc.meta.titulo, t.da.activa.nombre]).toEqual([0, "Marcha", "Hoja 1"]);
  });
});

describe("lo que trae un archivo viejo (aj. 1 y 3)", () => {
  it("textos-raros del corpus v1: el título con saltos se ve con espacios, y entrar y salir no cambia el archivo", () => {
    const doc = abrir(RAROS);
    expect(doc.meta.titulo).toMatch(/[\r\n]/);
    const antes = serializarPorLineas(doc);
    const t = armar(doc);
    for (const campo of TODOS) {
      expect(t.mostrar(campo)).not.toMatch(/[\r\n]/);
      expect([campo, t.editar(campo)]).toEqual([campo, "sinCambios"]);
      expect([campo, t.editar(campo, undefined, "enter")]).toEqual([campo, "sinCambios"]);
    }
    expect(t.mostrar("titulo")).toBe(doc.meta.titulo.replace(/\r\n?|\n/g, " "));
    expect([t.pasos(), t.da.modificado, serializarPorLineas(doc)]).toEqual([0, false, antes]);
  });

  it("\\r en cada campo: se ve con espacio, sin tocar se conserva y lo escrito entra normalizado", () => {
    for (const campo of TODOS.filter((c) => c !== "fecha")) {
      const doc = crearDocumento({ titulo: "", autor: "", fecha: "" });
      if (campo === "hoja") doc.hojas[0]!.nombre = "Uno\r\nDos";
      else doc.meta[campo as "titulo"] = "Uno\r\nDos";
      const t = armar(abrir(serializar(doc)));
      const antes = serializar(t.doc);
      expect([campo, t.mostrar(campo), t.editar(campo), serializar(t.doc)]).toEqual([campo, "Uno Dos", "sinCambios", antes]);
      expect([t.editar(campo, "Tr\rCu\n"), t.mostrar(campo), t.pasos()]).toEqual(["aplicado", "Tr Cu", 1]);
      expect(serializar(t.doc)).not.toMatch(/\\[rn]/);
    }
  });

  it("la pestaña: un nombre con saltos sin tocar no da paso; escrito, se normaliza", () => {
    const doc = crearDocumento({ titulo: "", autor: "", fecha: "" });
    doc.hojas[0]!.nombre = "Hoja\nuno";
    const t = armar(doc);
    for (const borrador of ["Hoja uno", "Hoja\nuno"]) expect(t.da.renombrar(0, borrador)).toBeNull();
    expect([doc.hojas[0]!.nombre, t.pasos()]).toEqual(["Hoja\nuno", 0]);
    expect(t.da.renombrar(0, "Hoja\r\ndos")).toBeNull();
    expect([doc.hojas[0]!.nombre, t.pasos()]).toEqual(["Hoja dos", 1]);
  });

  it("fecha vaciada: \"\" y sigue en v1; una que no es ISO se muestra aparte y no se pierde", () => {
    const t = armar();
    expect([t.editar("fecha", ""), t.doc.meta.fecha, t.version()]).toEqual(["aplicado", "", 1]);
    const r = armar(crearDocumento({ titulo: "", autor: "", fecha: "12/11/2026" }));
    expect([r.mostrar("fecha"), fechaRara(r.doc.meta)]).toEqual(["", "12/11/2026"]);
    expect([r.editar("fecha"), r.editar("fecha", undefined, "enter"), r.doc.meta.fecha, r.pasos()]).toEqual(["sinCambios", "sinCambios", "12/11/2026", 0]);
    // A medias (el componente anota "?"): tampoco.
    expect([r.editar("fecha", "?", "enter"), r.editar("fecha", "?"), r.doc.meta.fecha]).toEqual(["error", "revertido", "12/11/2026"]);
    expect([r.editar("fecha", "2026-11-12"), r.doc.meta.fecha, fechaRara(r.doc.meta)]).toEqual(["aplicado", "2026-11-12", null]);
  });
});

describe("el título (aj. 2)", () => {
  it("cambiar, deshacer y rehacer actualizan el de la ventana y el nombre sugerido", () => {
    const t = armar();
    const sugeridos: string[] = [];
    const anotar = () => sugeridos.push(nombreArchivo(t.doc.meta.titulo));
    t.editar("titulo", "Bomba 2");
    anotar();
    t.da.deshacer();
    anotar();
    t.da.rehacer();
    anotar();
    expect(t.titulos).toEqual(["• Bomba 2.brn — Bornera", "Marcha.brn — Bornera", "• Bomba 2.brn — Bornera"]);
    expect(sugeridos).toEqual(["Bomba 2.brn", "Marcha.brn", "Bomba 2.brn"]);
    expect(nombreDocumento(null, t.doc.meta.titulo)).toBe("Bomba 2.brn");
  });
});
