// El borrador del campo «Tiempo (s)» (T58, D-T58-2 A): `EdicionCampo` con
// `REGLAS_TIEMPO`. Lo que no vale no se aplica: Enter avisa y sigue, salir
// vuelve sin paso. Se guarda con punto en ms enteros.
import { describe, expect, it } from "vitest";
import { EdicionCampo, ERROR_TIEMPO, REGLAS_TIEMPO, type DestinoParametro } from "./edicionEtiqueta";
import { textoTiempoVisible } from "./propiedades";

function destino() {
  const llamadas: [string, string, string][] = [];
  const d: DestinoParametro = {
    cambiarParametro: (id, clave, valor) => {
      llamadas.push([id, clave, valor]);
      return true;
    },
  };
  return { d, llamadas };
}

function editar(base: string, texto: string, modo: "enter" | "salir") {
  const { d, llamadas } = destino();
  const e = new EdicionCampo(REGLAS_TIEMPO);
  e.empezar(d, "t", base);
  e.escribir(texto);
  const error = e.error;
  return { fin: e.confirmar(modo), error, llamadas, activa: e.activa };
}

describe("campo Tiempo (s) (T58)", () => {
  it("coma o punto: se aplica con punto", () => {
    expect(editar("5", "2,5", "enter").llamadas).toEqual([["t", "tiempo", "2.5"]]);
    expect(editar("5", "2.5", "salir").llamadas).toEqual([["t", "tiempo", "2.5"]]);
    expect(editar("5", "0,1", "enter").llamadas).toEqual([["t", "tiempo", "0.1"]]);
    expect(editar("5", "3600", "enter").llamadas).toEqual([["t", "tiempo", "3600"]]);
  });

  it("1,2345 (ajuste 1): guarda «1.235» y el campo muestra «1,235»", () => {
    expect(editar("5", "1,2345", "enter").llamadas).toEqual([["t", "tiempo", "1.235"]]);
    expect(textoTiempoVisible("1.235")).toBe("1,235");
  });

  it("lo que no vale, con Enter: avisa, no aplica y sigue editando", () => {
    for (const t of ["", "abc", "0", "-1", "3600,1"]) {
      const r = editar("5", t, "enter");
      expect([r.fin, r.error, r.llamadas.length, r.activa], t).toEqual(["error", ERROR_TIEMPO, 0, true]);
    }
  });

  it("lo que no vale, al salir: vuelve sin paso", () => {
    const r = editar("5", "abc", "salir");
    expect([r.fin, r.llamadas.length, r.activa]).toEqual(["revertido", 0, false]);
  });

  it("el mismo valor con la otra coma no llega como texto igual: lo decide el editor; igual a la base, sin paso", () => {
    expect(editar("2,5", "2,5", "enter").fin).toBe("sinCambios");
    expect(editar("5", "5,0", "enter").fin).toBe("sinCambios"); // «5» = base
  });

  it("cómo se ve: coma; sin una única bobina KT, «—»", () => {
    expect([textoTiempoVisible("2.5"), textoTiempoVisible("5"), textoTiempoVisible(null)]).toEqual(["2,5", "5", "—"]);
  });
});
