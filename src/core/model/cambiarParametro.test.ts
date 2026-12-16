// Tiempo del KT en Propiedades (T58, docs/plan-T58.md): `CambiarParametro` y
// la forma en que se guarda el tiempo (`textoTiempo` de lo que lee `leerTiempo`).
import { describe, expect, it } from "vitest";
import { leerTiempo, textoTiempo } from "../symbols";
import { CambiarParametro } from "./comandos";
import { crearDocumento, type Documento } from "./documento";
import { Historial } from "./historial";

function documento(params: Record<string, string>): Documento {
  const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-16" });
  doc.hojas[0]!.componentes.push({ id: "t", tipo: "kt.bobina_conexion", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "KT1", params });
  return doc;
}

const guardado = (texto: string) => {
  const ms = leerTiempo(texto);
  return ms === null ? null : textoTiempo(ms);
};

describe("CambiarParametro (T58)", () => {
  it("cambia la clave, deshacer devuelve el objeto anterior tal cual y rehacer vuelve a aplicar", () => {
    const doc = documento({ tiempo: "5", otra: "x" });
    const c = doc.hojas[0]!.componentes[0]!;
    const antes = c.params;
    const h = new Historial(doc);
    expect(h.ejecutar(new CambiarParametro("t", "tiempo", "2.5")).componentes).toEqual(["t"]);
    expect(c.params).toEqual({ tiempo: "2.5", otra: "x" });
    expect(antes).toEqual({ tiempo: "5", otra: "x" }); // no se tocó el objeto viejo
    expect(h.modificado).toBe(true);
    h.deshacer();
    expect(c.params).toBe(antes);
    expect(h.modificado).toBe(false);
    h.rehacer();
    expect(c.params).toEqual({ tiempo: "2.5", otra: "x" });
  });

  it("sin la clave antes: deshacer la deja ausente", () => {
    const doc = documento({});
    const h = new Historial(doc);
    h.ejecutar(new CambiarParametro("t", "tiempo", "3"));
    h.deshacer();
    expect(doc.hojas[0]!.componentes[0]!.params).toEqual({});
  });

  it("un id que no está tira y no cambia nada", () => {
    const doc = documento({ tiempo: "5" });
    expect(() => new Historial(doc).ejecutar(new CambiarParametro("x", "tiempo", "3"))).toThrow();
    expect(doc.hojas[0]!.componentes[0]!.params).toEqual({ tiempo: "5" });
  });
});

describe("el tiempo como se guarda (T58)", () => {
  it("coma o punto, con punto y sin ceros de más; los bordes 0,1 y 3600", () => {
    expect(["2,5", "2.5", "2,50", " 5 ", "0,1", "0.1", "3600", "3600,0"].map(guardado)).toEqual(["2.5", "2.5", "2.5", "5", "0.1", "0.1", "3600", "3600"]);
  });

  it("redondeo al ms (ajuste 1): 1,2345 s se guarda «1.235»", () => {
    expect(leerTiempo("1,2345")).toBe(1235);
    expect(guardado("1,2345")).toBe("1.235");
    expect(guardado("0,0999")).toBe("0.1"); // redondea a 100 ms: entra
  });

  it("los que no valen: vacío, letras, 0, negativo, 3600,1, exponente", () => {
    expect(["", "abc", "0", "-1", "3600,1", "0,09", "1e3", "2,5 s", "1,2,3"].map(guardado)).toEqual(Array(9).fill(null));
  });
});
