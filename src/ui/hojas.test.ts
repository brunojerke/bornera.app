import { describe, expect, it } from "vitest";
import { atajoHoja, hojaVecina } from "./hojas";

const tecla = (key: string, mods: Partial<Record<"ctrlKey" | "altKey" | "metaKey" | "shiftKey", boolean>> = {}) => ({
  key,
  ctrlKey: false,
  altKey: false,
  metaKey: false,
  shiftKey: false,
  ...mods,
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
