import { describe, expect, it } from "vitest";
import { atajoSimulacion, botonesSimulacion, esAtajoModo, f5CambiaModo, otroModo, type EstadoSesion } from "./modo";

const tecla = (key: string, mods: Partial<Record<"ctrlKey" | "shiftKey" | "altKey" | "metaKey", boolean>> = {}) => ({
  key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...mods,
});

describe("F5 alterna el modo", () => {
  it("solo F5 sin modificadores: Ctrl+F5 y Mayús+F5 quedan libres", () => {
    expect(esAtajoModo(tecla("F5"))).toBe(true);
    expect(esAtajoModo(tecla("F5", { ctrlKey: true }))).toBe(false);
    expect(esAtajoModo(tecla("F5", { shiftKey: true }))).toBe(false);
    expect(esAtajoModo(tecla("F5", { altKey: true }))).toBe(false);
    expect(esAtajoModo(tecla("F5", { metaKey: true }))).toBe(false);
    expect(esAtajoModo(tecla("r", { ctrlKey: true }))).toBe(false);
    expect(esAtajoModo(tecla("F4"))).toBe(false);
  });

  it("alterna entre Editar y Simular", () => {
    expect(otroModo("editar")).toBe("simular");
    expect(otroModo("simular")).toBe("editar");
  });

  it("no cambia repetida, con un diálogo modal ni durante un gesto", () => {
    expect(f5CambiaModo({ repetida: false, modal: false, gesto: false })).toBe(true);
    expect(f5CambiaModo({ repetida: true, modal: false, gesto: false })).toBe(false);
    expect(f5CambiaModo({ repetida: false, modal: true, gesto: false })).toBe(false);
    expect(f5CambiaModo({ repetida: false, modal: false, gesto: true })).toBe(false);
  });
});

describe("F6 y F8 (I1b, D11 A)", () => {
  it("F6 es Pausa y F8, Paso, sin modificadores", () => {
    expect([atajoSimulacion(tecla("F6")), atajoSimulacion(tecla("F8")), atajoSimulacion(tecla("F5")), atajoSimulacion(tecla("F7"))]).toEqual(["pausa", "paso", null, null]);
    for (const m of ["ctrlKey", "shiftKey", "altKey", "metaKey"] as const) expect([atajoSimulacion(tecla("F6", { [m]: true })), atajoSimulacion(tecla("F8", { [m]: true }))]).toEqual([null, null]);
  });
});

describe("los 4 botones (I1b, docs/plan-I1b.md §1)", () => {
  const ver = (b: ReturnType<typeof botonesSimulacion>) =>
    Object.entries(b)
      .map(([n, x]) => `${n}:${x.activo ? (x.marcado ? "marcado" : "sí") : "gris"}`)
      .join(" ");
  const sesion = (c: Partial<EstadoSesion> = {}): EstadoSesion => ({ pausada: false, detenida: false, pendiente: false, ...c });

  it("la tabla del plan", () => {
    expect(ver(botonesSimulacion("editar", null, true))).toBe("play:sí pausa:sí paso:gris detener:gris");
    expect(ver(botonesSimulacion("simular", sesion(), true))).toBe("play:marcado pausa:sí paso:gris detener:sí");
    expect(ver(botonesSimulacion("simular", sesion({ pausada: true }), true))).toBe("play:sí pausa:marcado paso:gris detener:sí");
    expect(ver(botonesSimulacion("simular", sesion({ pausada: true, pendiente: true }), true))).toBe("play:sí pausa:marcado paso:sí detener:sí");
    for (const pausada of [false, true]) expect(ver(botonesSimulacion("simular", sesion({ pausada, detenida: true }), true))).toBe("play:gris pausa:gris paso:gris detener:sí");
  });

  it("sin editor (escenas del banco) no hay Pausa ni Paso", () => {
    expect(ver(botonesSimulacion("editar", null, false))).toBe("play:sí pausa:gris paso:gris detener:gris");
    expect(ver(botonesSimulacion("simular", null, false))).toBe("play:marcado pausa:gris paso:gris detener:sí");
  });
});
