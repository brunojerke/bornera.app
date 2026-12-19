import { describe, expect, it } from "vitest";
import { colocarDibujo } from "../core/model/comandosDibujo";
import { agregarHoja } from "../core/model/comandosHoja";
import { DocumentoAbierto } from "../editor/documentoAbierto";
import { atajoHoja, hojaVacia, hojaVecina, textoContenidoHoja } from "./hojas";
import ventana from "./Ventana.svelte?raw";

const tecla = (key: string, mods: Partial<Record<"ctrlKey" | "altKey" | "metaKey" | "shiftKey", boolean>> = {}) => ({
  key,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  ...mods,
});

describe("borrar una hoja (T64)", () => {
  it("con solo dibujos o solo cables también se pregunta; vacía, no", () => {
    const h = (componentes: number, cables: number, dibujos: number) => ({ componentes, cables, dibujos });
    expect([h(0, 0, 0), h(1, 0, 0), h(0, 1, 0), h(0, 0, 1)].map(hojaVacia)).toEqual([true, false, false, false]);
    expect([h(0, 0, 1), h(0, 2, 0), h(1, 2, 0), h(2, 1, 3)].map(textoContenidoHoja)).toEqual(["1 dibujo", "2 cables", "1 componente y 2 cables", "2 componentes, 1 cable y 3 dibujos"]);
  });

  it("el resumen del documento cuenta los dibujos, y la ventana pregunta con eso", () => {
    const da = new DocumentoAbierto();
    da.historial.ejecutar(agregarHoja(da.documento));
    expect(da.resumen().map(hojaVacia)).toEqual([true, true]);
    da.historial.ejecutar(colocarDibujo(da.documento, { tipo: "linea", x1: 0, y1: 0, x2: 5, y2: 0, trazo: "continuo" }, 1));
    expect(da.resumen().map(hojaVacia)).toEqual([true, false]);
    expect(ventana).toContain("if (hojaVacia(r)) lienzo.borrarHoja(i);");
  });
});

describe("atajos de las pestañas de hojas (I4a)", () => {
  it("Ctrl+AvPág es la siguiente y Ctrl+RePág la anterior", () => {
    expect(atajoHoja(tecla("PageDown", { ctrlKey: true }))).toBe(1);
    expect(atajoHoja(tecla("PageUp", { ctrlKey: true }))).toBe(-1);
  });

  it("sin Ctrl, o con otro modificador, no es atajo", () => {
    expect(atajoHoja(tecla("PageDown"))).toBeNull();
    expect(atajoHoja(tecla("PageUp", { ctrlKey: true, shiftKey: true }))).toBeNull();
    expect(atajoHoja(tecla("PageDown", { ctrlKey: true, altKey: true }))).toBeNull();
    expect(atajoHoja(tecla("PageDown", { ctrlKey: true, metaKey: true }))).toBeNull();
    expect(atajoHoja(tecla("Tab", { ctrlKey: true }))).toBeNull();
  });

  it("la vecina no da la vuelta", () => {
    const estado = { nombres: ["Hoja 1", "Hoja 2", "Hoja 3"], activa: 1 };
    expect(hojaVecina(estado, 1)).toBe(2);
    expect(hojaVecina(estado, -1)).toBe(0);
    expect(hojaVecina({ ...estado, activa: 2 }, 1)).toBeNull();
    expect(hojaVecina({ ...estado, activa: 0 }, -1)).toBeNull();
    expect(hojaVecina({ nombres: ["Hoja 1"], activa: 0 }, 1)).toBeNull();
    expect(hojaVecina(null, 1)).toBeNull();
  });
});
