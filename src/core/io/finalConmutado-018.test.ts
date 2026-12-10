// Nota (a) de 0.1.9 (T53, docs/plan-T53.md §4): lo que 0.1.8 haría con un
// `.brn` que trae el final conmutado. `io/` no cambió desde 0.1.8 (`7656c80`),
// así que se prueba este mismo código con una biblioteca sin el tipo nuevo
// (la de 0.1.8 no lo tiene): con cables en sus bornes no abre; sin cables,
// abre con aviso y se dibuja con «?». Con 0.1.8 real, en C1. Y con la
// biblioteca de hoy, abre sin avisos y se guarda igual (sin cambio de formato).
import { describe, expect, it, vi } from "vitest";
import type { Documento } from "../model/documento";

const TIPO = "mando.final_conmutado";

vi.mock("../symbols", async (original) => {
  const real = await original<typeof import("../symbols")>();
  return { ...real, buscarSimbolo: (tipo: string) => (globalThis as { sin018?: boolean }).sin018 && tipo === TIPO ? undefined : real.buscarSimbolo(tipo) };
});

const { deserializar, serializar } = await import(".");

/** Un documento con el final conmutado S1; con `cables`, su 11 y su 14 con un cable cada uno. */
function documento(cables: boolean): Documento {
  return {
    formato: "bornera",
    version: 1,
    meta: { titulo: "Conmutado", autor: "", fecha: "2026-12-10" },
    contadores: { c: 3, w: 3 },
    hojas: [
      {
        nombre: "Hoja 1",
        componentes: [
          { id: "c1", tipo: TIPO, x: 0, y: 0, rot: 0, espejado: false, etiqueta: "S1", params: {} },
          { id: "c2", tipo: "senalizacion.lampara", x: 10, y: 0, rot: 0, espejado: false, etiqueta: "H1", params: {} },
        ],
        cables: cables
          ? [
              { id: "w1", desde: { tipo: "borne", comp: "c1", borne: "11" }, hasta: { tipo: "libre", x: 0, y: -6 }, codos: [] },
              { id: "w2", desde: { tipo: "borne", comp: "c1", borne: "14" }, hasta: { tipo: "libre", x: -1, y: 6 }, codos: [] },
            ]
          : [],
      },
    ],
  };
}

function abrir(cables: boolean, sin018: boolean) {
  (globalThis as { sin018?: boolean }).sin018 = sin018;
  try {
    return deserializar(serializar(documento(cables)));
  } finally {
    (globalThis as { sin018?: boolean }).sin018 = false;
  }
}

describe("nota (a) de 0.1.9: el final conmutado en una biblioteca sin él (como 0.1.8)", () => {
  it("cableado: no abre («no está en la biblioteca y tiene cables en sus bornes»)", () => {
    const r = abrir(true, true);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errores).toEqual([{ donde: "hojas[0].componentes[0].tipo", mensaje: `el símbolo «${TIPO}» de «c1» no está en la biblioteca y tiene cables en sus bornes` }]);
  });

  it("sin cables: abre con aviso y «?», y se guarda igual", () => {
    const r = abrir(false, true);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.avisos).toEqual([{ donde: "hojas[0].componentes[0].tipo", mensaje: `El símbolo «${TIPO}» de «c1» no está en la biblioteca: se dibuja con «?»` }]);
      expect(serializar(r.documento)).toBe(serializar(documento(false)));
    }
  });

  it("con la biblioteca de hoy, abre cableado y sin avisos, y se guarda igual (solo suma el tipo)", () => {
    const r = abrir(true, false);
    expect(r.ok ? [] : r.errores).toEqual([]);
    if (r.ok) {
      expect(r.avisos).toEqual([]);
      expect(serializar(r.documento)).toBe(serializar(documento(true)));
    }
  });
});
