// El rótulo (T68): qué dice cada celda, el recorte y su dibujo en la escena.
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Plano } from "../core/model/dibujos";
import { crearDocumento, type Documento } from "../core/model/documento";
import { cajaMarco, cajaRotulo } from "../core/model/plano";
import { buscarSimbolo } from "../core/symbols";
import { DETALLE_COMPLETO, nivelDetalle } from "./detalle";
import { EscenaEditable } from "./escenaEditable";
import type { Renderer } from "./renderer";
import { datosRotulo, dibujosRotulo, recortarTexto } from "./rotulo";
import { medirTexto } from "./textos";

const A4: Plano = { tamano: "a4", orientacion: "horizontal", x: 0, y: 0 };
const documento = (meta: Partial<Documento["meta"]> = {}, hojas = 1): Documento => {
  const doc = crearDocumento({ titulo: "Bomba", autor: "Bruno", fecha: "2026-12-22", cliente: "Escuela", numero: "EL-01", revision: "B", ...meta });
  for (let i = 2; i <= hojas; i++) doc.hojas.push({ nombre: `Hoja ${i}`, componentes: [], cables: [] });
  return doc;
};
const textos = (doc: Documento, i = 0) => dibujosRotulo(A4, datosRotulo(doc, doc.hojas[i]!)).flatMap((d) => (d.tipo === "texto" ? [d] : []));

afterEach(() => vi.unstubAllGlobals());

describe("datos del rótulo", () => {
  it("cada dato con su nombre, la fecha dd/mm/aaaa y «Hoja N de M»", () => {
    expect(textos(documento({}, 3), 1).map((d) => d.texto)).toEqual(["Título", "Bomba", "Cliente", "Escuela", "Fecha", "22/12/2026", "Hoja 2 de 3", "Autor", "Bruno", "Plano n.º", "EL-01", "Nombre de la hoja", "Hoja 2", "Revisión", "B"]);
  });

  it("vacío: solo su nombre; una fecha que no es ISO, tal cual y con recorte (aj. 6)", () => {
    const vacio = textos(documento({ titulo: "", autor: " ", fecha: "", cliente: undefined, numero: undefined, revision: undefined })).map((d) => d.texto);
    expect(vacio).toEqual(["Título", "Cliente", "Fecha", "Hoja 1 de 1", "Autor", "Plano n.º", "Nombre de la hoja", "Hoja 1", "Revisión"]);
    expect(textos(documento({ fecha: "12/11/2026" })).map((d) => d.texto)).toContain("12/11/2026");
    expect(textos(documento({ fecha: "2026-02-31" })).map((d) => d.texto)).toContain("2026-02-31");
    const larga = textos(documento({ fecha: "noviembre de 2026" })).map((d) => d.texto).find((t) => t.startsWith("nov"))!;
    expect(larga).toMatch(/^noviembre.*…$/);
  });

  it("lo que se puede escribir hoy (los topes de T67) entra sin recorte", () => {
    const n = "n";
    const doc = documento({ titulo: n.repeat(60), autor: n.repeat(40), cliente: n.repeat(40), numero: n.repeat(20), revision: n.repeat(10) }, 120);
    doc.hojas[119]!.nombre = n.repeat(60);
    expect(textos(doc, 119).filter((d) => d.texto.includes("…"))).toEqual([]);
    expect(textos(doc, 119).map((d) => d.texto)).toContain("Hoja 120 de 120");
  });

  it("todo cae adentro de la caja del rótulo, y las rayas en coordenadas enteras", () => {
    const doc = documento({ titulo: "W".repeat(400), autor: "W".repeat(90), cliente: "W".repeat(90), numero: "W".repeat(90), revision: "W".repeat(90), fecha: "W".repeat(90) });
    doc.hojas[0]!.nombre = "W".repeat(90);
    const r = cajaRotulo(A4);
    for (const d of dibujosRotulo(A4, datosRotulo(doc, doc.hojas[0]!)).slice(1)) {
      if (d.tipo === "linea") for (const n of [d.x1, d.y1, d.x2, d.y2]) expect(Number.isInteger(n)).toBe(true);
      else if (d.tipo === "texto") {
        const alto = d.tamano === "chico" ? 1 : 1.4;
        expect(d.x > r.x && d.x + medirTexto(d.texto) * alto < r.x + r.ancho && d.y - alto / 2 > r.y && d.y + alto / 2 < r.y + r.alto).toBe(true);
      }
    }
  });
});

describe("recorte", () => {
  it("un título de 300 letras de un archivo viejo, con saltos, termina en «…» y entra justo", () => {
    const viejo = "Ampliación del tablero\r\nde la bomba ".repeat(9).slice(0, 300);
    const t = recortarTexto(viejo, 1.4, 71);
    expect(t).toMatch(/^Ampliación del tablero de la bomba Ampliación.*[^ ]…$/);
    expect(medirTexto(t) * 1.4).toBeLessThanOrEqual(71);
    expect(medirTexto(t + "xx") * 1.4).toBeGreaterThan(71);
  });

  it("mide la letra de verdad: con «W», más anchas, entran menos", () => {
    const ctx = { measureText: (s: string) => ({ width: [...s].reduce((n, l) => n + (l === "W" ? 94 : l === "i" ? 22 : 55), 0) }) };
    vi.stubGlobal("document", { createElement: () => ({ getContext: () => ctx }) });
    const largo = (l: string) => recortarTexto(l.repeat(400), 1.4, 71).length;
    expect([largo("W"), largo("a"), largo("i")]).toEqual([54, 92, 229]);
    expect(recortarTexto("i".repeat(200), 1.4, 71)).toBe("i".repeat(200));
  });

  it("no parte un emoji ni una letra con acento suelto; si no entra nada, queda «…»", () => {
    const familia = "👨‍👩‍👧";
    for (let ancho = 3; ancho < 30; ancho++) expect(recortarTexto(familia.repeat(20), 1, ancho).replaceAll(familia, "")).toBe("…");
    expect(recortarTexto("e\u0301".repeat(50), 1, 10)).toMatch(/^(e\u0301)*…$/);
    expect(recortarTexto("Tablero", 1, 0.1)).toBe("…");
  });
});

describe("en la escena", () => {
  /** Lo que pide dibujar una vista de 200 × 200 a `escala`. */
  function pedidos(e: EscenaEditable, escala = 20) {
    const p: { que: string; args: unknown[] }[] = [];
    const r = new Proxy({} as Renderer, { get: (_, que: string) => (...args: unknown[]) => void p.push({ que, args }) });
    e.dibujar(r, { escala, visible: { x: -20, y: -20, ancho: 200, alto: 200 }, colores: { simbolo: "#s", borne: "#b", dibujo: "#d" }, detalle: escala === 20 ? DETALLE_COMPLETO : nivelDetalle(escala) });
    return p;
  }
  const textosDe = (p: ReturnType<typeof pedidos>) => p.filter((x) => x.que === "texto").map((x) => x.args[2] as string);

  it("el texto recortado es el mismo al 31 %, 100 % y 400 % (aj. 5)", () => {
    const doc = documento({ titulo: "Ampliación del tablero ".repeat(20) });
    const e = new EscenaEditable();
    e.ponerPlano(A4, () => datosRotulo(doc, doc.hojas[0]!));
    const [a, b, c] = [6.2, 20, 80].map((k) => textosDe(pedidos(e, k)));
    expect(a!.find((t) => t.startsWith("Ampl"))).toMatch(/…$/);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(textosDe(pedidos(e, 5))).toEqual([]);
  });

  it("se pinta antes que los cables y los símbolos; sin marco, las órdenes son las de antes", () => {
    const armar = () => {
      const e = new EscenaEditable([["c1", { def: buscarSimbolo("pulsador.na")!, x: 60, y: 60, rotacion: 0, espejado: false, etiqueta: "S1" }]]);
      e.ponerCable("w1", { puntos: [20, 20, 100, 20], libres: [] });
      return e;
    };
    const e = armar();
    const sin = pedidos(e);
    e.ponerPlano(A4, () => Array(8).fill("x") as string[]);
    const con = pedidos(e);
    expect(con.length).toBeGreaterThan(sin.length);
    expect(con.slice(con.length - sin.length)).toEqual(sin);
    e.ponerPlano(null, () => []);
    expect(pedidos(e)).toEqual(sin);
    expect(e.caja).toEqual(armar().caja);
  });

  it("encuadrar incluye el marco, y nadie lo elige: ni el clic ni el recuadro", () => {
    const e = new EscenaEditable();
    e.ponerPlano(A4, () => Array(8).fill("x") as string[]);
    const m = cajaMarco(A4);
    expect(e.caja).toEqual(m);
    expect([e.cantidad, e.cantidadDibujos]).toEqual([0, 0]);
    expect(e.idEnPunto(m.x, m.y + 5, 0.5)).toBeNull();
    expect(e.idEnPunto(cajaRotulo(A4).x + 1, cajaRotulo(A4).y + 1, 0.5)).toBeNull();
    expect(e.idsEnCaja({ x: -50, y: -50, ancho: 300, alto: 300 }, "toca")).toEqual([]);
  });
});

describe("qué no entra (aj. 2)", () => {
  const linea = (x1: number, y1: number, x2: number, y2: number) => ({ id: "d1", tipo: "linea", x1, y1, x2, y2, trazo: "continuo" }) as const;
  const r = cajaRotulo(A4);
  const m = cajaMarco(A4);
  const noEntra = (poner: (e: EscenaEditable) => void) => {
    const e = new EscenaEditable();
    e.ponerPlano(A4, () => Array(8).fill("") as string[]);
    poner(e);
    return e.noEntraEnMarco();
  };
  const simbolo = (x: number, y: number) => (e: EscenaEditable) => void e.agregar("c1", { def: buscarSimbolo("pulsador.na")!, x, y, rotacion: 0, espejado: false, etiqueta: "S1" });

  it("afuera del marco, sí", () => {
    expect(noEntra((e) => e.ponerDibujos([linea(m.x - 1, 20, 40, 20)]))).toBe(true);
    expect(noEntra((e) => e.ponerCable("w1", { puntos: [20, 20, 200, 20], libres: [] }))).toBe(true);
    expect(noEntra(simbolo(m.x + m.ancho, 30))).toBe(true);
  });

  it("sobre el rótulo, sí", () => {
    expect(noEntra((e) => e.ponerDibujos([linea(r.x + 5, r.y - 5, r.x + 5, r.y + 3)]))).toBe(true);
    expect(noEntra(simbolo(r.x + 20, r.y + 8))).toBe(true);
    expect(noEntra((e) => e.ponerDibujos([{ id: "d1", tipo: "texto", x: r.x - 10, y: r.y + 5, texto: "Tablero principal", tamano: "grande" }]))).toBe(true);
  });

  it("al costado del rótulo, no; tampoco una L que lo rodea, tocar los bordes ni un rectángulo alrededor de todo", () => {
    expect(noEntra(simbolo(r.x - 12, r.y + 8))).toBe(false);
    expect(noEntra((e) => e.ponerCable("w1", { puntos: [m.x + 2, r.y + 10, m.x + 2, 20, r.x + 40, 20], libres: [] }))).toBe(false);
    expect(noEntra((e) => e.ponerDibujos([linea(m.x, m.y, m.x + m.ancho, m.y)]))).toBe(false);
    expect(noEntra((e) => e.ponerDibujos([{ id: "d1", tipo: "rectangulo", x: m.x, y: m.y, ancho: m.ancho, alto: m.alto, trazo: "continuo" }]))).toBe(false);
    expect(noEntra((e) => e.ponerDibujos([linea(r.x - 10, r.y + 2, r.x + 2, r.y - 10)]))).toBe(false);
    expect(noEntra(() => undefined)).toBe(false);
  });
});
