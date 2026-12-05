import { describe, expect, it } from "vitest";
import { ZOOM_MAX, ZOOM_MIN } from "../render/camara";
import { pxPorMm } from "./escala";
import {
  CLAVE_REGLAS,
  ESPACIO_MIN_MARCAS,
  ESPACIO_MIN_NUMEROS,
  guardarReglasVisibles,
  leerReglasVisibles,
  marcasRegla,
  pasosRegla,
  type AlmacenReglas,
} from "./reglas";

const ZOOMS = [ZOOM_MIN, 0.15, 0.25, 0.33, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, ZOOM_MAX];

describe("reglas: pasos según el zoom (ajuste 3)", () => {
  it("el espaciado mínimo entre marcas es fijo: 6 px; entre números, 48 px", () => {
    expect(ESPACIO_MIN_MARCAS).toBe(6);
    expect(ESPACIO_MIN_NUMEROS).toBe(48);
  });

  it.each(ZOOMS)("zoom %s: marcas a ≥ 6 px, números a ≥ 48 px, y cada número cae en una marca", (zoom) => {
    const { marca, media, numero } = pasosRegla(zoom);
    const ppm = pxPorMm(zoom);
    expect(marca * ppm).toBeGreaterThanOrEqual(ESPACIO_MIN_MARCAS);
    expect(numero * ppm).toBeGreaterThanOrEqual(ESPACIO_MIN_NUMEROS);
    expect(Number.isInteger(Math.round((numero / marca) * 1e9) / 1e9)).toBe(true);
    if (media !== null) expect(Number.isInteger(media / marca)).toBe(true);
    // Las marcas reales: ninguna más cerca que el mínimo.
    const ms = marcasRegla(-13.37, 1600, zoom);
    for (let i = 1; i < ms.length; i++) expect(ms[i]!.px - ms[i - 1]!.px).toBeGreaterThanOrEqual(ESPACIO_MIN_MARCAS - 1e-9);
    const ns = ms.filter((m) => m.tipo === "numero");
    for (let i = 1; i < ns.length; i++) expect(ns[i]!.px - ns[i - 1]!.px).toBeGreaterThanOrEqual(ESPACIO_MIN_NUMEROS - 1e-9);
  });

  it("al 100 %: marcas cada 2,5 mm (un punto de la grilla), media cada 5 y números cada 10", () => {
    expect(pasosRegla(1)).toEqual({ marca: 2.5, media: 5, numero: 10 });
  });

  it("los números van cada 10, 50 o 100 mm según el zoom (§5)", () => {
    expect(pasosRegla(ZOOM_MAX).numero).toBe(10);
    expect(pasosRegla(0.6).numero).toBe(10);
    expect(pasosRegla(0.5).numero).toBe(50);
    expect(pasosRegla(0.13).numero).toBe(50);
    expect(pasosRegla(ZOOM_MIN).numero).toBe(100);
  });

  it("el paso de las marcas crece al alejar: nunca más juntas que 6 px", () => {
    expect(pasosRegla(0.3).marca).toBe(2.5); // 2,4 px/mm × 2,5 = 6
    expect(pasosRegla(0.29).marca).toBe(5);
    expect(pasosRegla(ZOOM_MIN).marca).toBe(10); // 0,8 px/mm
  });
});

describe("reglas: posición de las marcas", () => {
  it("con la cámara en el origen, la marca 0 está en el borde y cada 10 mm hay un número", () => {
    const ms = marcasRegla(0, 200, 1);
    expect(ms[0]).toEqual({ px: 0, mm: 0, tipo: "numero" });
    expect(ms.filter((m) => m.tipo === "numero").map((m) => m.mm)).toEqual([0, 10, 20]);
    expect(ms.find((m) => m.mm === 5)?.tipo).toBe("media");
    expect(ms.find((m) => m.mm === 2.5)).toEqual({ px: 20, mm: 2.5, tipo: "chica" });
  });

  it("una unidad de grilla corrida: la marca de 0 mm cae 20 px a la derecha", () => {
    const ms = marcasRegla(-1, 100, 1);
    expect(ms.find((m) => m.mm === 0)?.px).toBe(20);
    expect(ms[0]!.mm).toBe(-2.5);
    expect(ms[0]!.px).toBe(0);
  });

  it("solo las que caen en el largo de la regla", () => {
    const ms = marcasRegla(3.3, 500, 1.7);
    for (const m of ms) {
      expect(m.px).toBeGreaterThanOrEqual(-1e-9);
      expect(m.px).toBeLessThanOrEqual(500 + 1e-9);
    }
  });
});

describe("Ver › Reglas se recuerda (D-4 A)", () => {
  const almacen = (): AlmacenReglas & { datos: Map<string, string> } => {
    const datos = new Map<string, string>();
    return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v) };
  };

  it("la primera vez, visibles; ocultas y vueltas a mostrar quedan guardadas", () => {
    const a = almacen();
    expect(leerReglasVisibles(a)).toBe(true);
    guardarReglasVisibles(a, false);
    expect(a.datos.get(CLAVE_REGLAS)).toBe("0");
    expect(leerReglasVisibles(a)).toBe(false);
    guardarReglasVisibles(a, true);
    expect(leerReglasVisibles(a)).toBe(true);
  });

  it("sin almacén o si falla, visibles y sin errores", () => {
    expect(leerReglasVisibles(null)).toBe(true);
    const roto: AlmacenReglas = {
      getItem: () => {
        throw new Error("no");
      },
      setItem: () => {
        throw new Error("no");
      },
    };
    expect(leerReglasVisibles(roto)).toBe(true);
    expect(() => guardarReglasVisibles(roto, false)).not.toThrow();
  });
});
