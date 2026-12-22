import { afterEach, describe, expect, it, vi } from "vitest";
import { documentoNuevo } from "./editor";
import { fechaHoraLocal, fechaLocal } from "./fecha";

const ARGENTINA = "America/Argentina/Buenos_Aires";
/** 22/12/2026 a las 21:00 en Argentina: en UTC ya es el 23. */
const A_LAS_21 = new Date("2026-12-23T00:00:00Z");

afterEach(() => vi.useRealTimers());

describe("fecha local (T67)", () => {
  it("a las 21 h de Argentina sigue siendo el mismo día", () => {
    expect(A_LAS_21.toISOString().slice(0, 10)).toBe("2026-12-23");
    expect(fechaLocal(A_LAS_21, ARGENTINA)).toBe("2026-12-22");
    expect(fechaHoraLocal(A_LAS_21, ARGENTINA)).toBe("2026-12-22 21:00");
    expect(fechaHoraLocal(new Date("2026-12-23T02:59:00Z"), ARGENTINA)).toBe("2026-12-22 23:59");
    expect(fechaHoraLocal(new Date("2026-12-23T03:05:00Z"), ARGENTINA)).toBe("2026-12-23 00:05");
    expect(fechaLocal(A_LAS_21, "Asia/Tokyo")).toBe("2026-12-23");
  });

  it("un documento nuevo lleva la del reloj de la PC, a cualquier hora", () => {
    vi.useFakeTimers();
    for (let h = 0; h < 24; h++) {
      vi.setSystemTime(new Date(2026, 0, 5, h, 30));
      expect([h, documentoNuevo().meta.fecha]).toEqual([h, "2026-01-05"]);
    }
  });
});
