// Nota (a) de 0.1.10 (T55, docs/plan-T55.md; plan de la fase §5): lo que
// 0.1.9 haría con un `.brn` que trae un KT. `io/` no cambió desde 0.1.9
// (`git diff a9bb05c -- src/core/io` vacío), así que se prueba este mismo
// código con una biblioteca sin los 4 tipos nuevos (la de 0.1.9 no los tiene):
// con cables en sus bornes no abre; sin cables, abre con aviso y se dibuja
// con «?». Con 0.1.9 real, en C1. Y con la biblioteca de hoy, abre sin avisos
// y se guarda igual: formato 1, `params.tiempo` como texto (D-T55-4 A).
import { describe, expect, it, vi } from "vitest";
import type { Documento } from "../model/documento";

const TIPOS_KT = new Set(["kt.bobina_conexion", "kt.bobina_desconexion", "kt.conmutado_conexion", "kt.conmutado_desconexion"]);

vi.mock("../symbols", async (original) => {
  const real = await original<typeof import("../symbols")>();
  return { ...real, buscarSimbolo: (tipo: string) => ((globalThis as { sin019?: boolean }).sin019 && TIPOS_KT.has(tipo) ? undefined : real.buscarSimbolo(tipo)) };
});

const { deserializar, serializar } = await import(".");

/** KT1 a la conexión (con su tiempo) y su 15-16-18, más una lámpara; con `cables`, el A1 y el 18 con un cable cada uno. */
function documento(cables: boolean): Documento {
  return {
    formato: "bornera",
    version: 1,
    meta: { titulo: "KT", autor: "", fecha: "2026-12-15" },
    contadores: { c: 4, w: 3 },
    hojas: [
      {
        nombre: "Hoja 1",
        componentes: [
          { id: "c1", tipo: "kt.bobina_conexion", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "KT1", params: { tiempo: "5" } },
          { id: "c2", tipo: "kt.conmutado_conexion", x: 10, y: 0, rot: 0, espejado: false, etiqueta: "KT1", params: {} },
          { id: "c3", tipo: "senalizacion.lampara", x: 20, y: 0, rot: 0, espejado: false, etiqueta: "H1", params: {} },
        ],
        cables: cables
          ? [
              { id: "w1", desde: { tipo: "borne", comp: "c1", borne: "A1" }, hasta: { tipo: "libre", x: 0, y: -6 }, codos: [] },
              { id: "w2", desde: { tipo: "borne", comp: "c2", borne: "18" }, hasta: { tipo: "libre", x: 9, y: 6 }, codos: [] },
            ]
          : [],
      },
    ],
  };
}

function abrir(cables: boolean, sin019: boolean) {
  (globalThis as { sin019?: boolean }).sin019 = sin019;
  try {
    return deserializar(serializar(documento(cables)));
  } finally {
    (globalThis as { sin019?: boolean }).sin019 = false;
  }
}

describe("nota (a) de 0.1.10: el KT en una biblioteca sin él (como 0.1.9)", () => {
  it("cableado: no abre («no está en la biblioteca y tiene cables en sus bornes»), por la bobina y por el contacto", () => {
    const r = abrir(true, true);
    expect(r.ok).toBe(false);
    if (!r.ok)
      expect(r.errores).toEqual([
        { donde: "hojas[0].componentes[0].tipo", mensaje: "el símbolo «kt.bobina_conexion» de «c1» no está en la biblioteca y tiene cables en sus bornes" },
        { donde: "hojas[0].componentes[1].tipo", mensaje: "el símbolo «kt.conmutado_conexion» de «c2» no está en la biblioteca y tiene cables en sus bornes" },
      ]);
  });

  it("sin cables: abre con aviso y «?» en los dos, conserva el tiempo y se guarda igual", () => {
    const r = abrir(false, true);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.avisos).toEqual([
        { donde: "hojas[0].componentes[0].tipo", mensaje: "El símbolo «kt.bobina_conexion» de «c1» no está en la biblioteca: se dibuja con «?»" },
        { donde: "hojas[0].componentes[1].tipo", mensaje: "El símbolo «kt.conmutado_conexion» de «c2» no está en la biblioteca: se dibuja con «?»" },
      ]);
      expect(r.documento.hojas[0]!.componentes[0]!.params).toEqual({ tiempo: "5" });
      expect(serializar(r.documento)).toBe(serializar(documento(false)));
    }
  });

  it("con la biblioteca de hoy, abre cableado y sin avisos, y se guarda igual: formato 1, el tiempo como texto", () => {
    const r = abrir(true, false);
    expect(r.ok ? [] : r.errores).toEqual([]);
    if (r.ok) {
      expect(r.avisos).toEqual([]);
      const texto = serializar(r.documento);
      expect(texto).toBe(serializar(documento(true)));
      expect(JSON.parse(texto)).toMatchObject({ version: 1 });
      expect(JSON.parse(texto).hojas[0].componentes[0].params).toEqual({ tiempo: "5" });
    }
  });
});
