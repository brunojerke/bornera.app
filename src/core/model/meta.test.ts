import { describe, expect, it } from "vitest";
import { crearDocumento, versionParaGuardar, type Documento } from "./documento";
import { Historial } from "./historial";
import { CambiarMeta, esFechaIso, motivoMeta, TOPES_META, unaLinea, type CampoMeta } from "./meta";

const nuevo = () => crearDocumento({ titulo: "Marcha", autor: "Bruno", fecha: "2026-12-22" });
const copia = (d: Documento) => JSON.parse(JSON.stringify(d)) as Documento;
const CAMPOS = Object.keys(TOPES_META) as CampoMeta[];
const valorDe = (campo: CampoMeta) => (campo === "fecha" ? "2020-02-29" : "Otro");

describe("CambiarMeta (T67)", () => {
  it.each(CAMPOS)("%s: cambia solo ese campo; deshacer y rehacer dan lo mismo, y no toca hojas", (campo) => {
    const doc = nuevo();
    const h = new Historial(doc);
    const antes = copia(doc);
    expect(h.ejecutar(new CambiarMeta(campo, valorDe(campo)))).toEqual({ componentes: [], cables: [] });
    const despues = copia(doc);
    expect(despues).toEqual({ ...antes, meta: { ...antes.meta, [campo]: valorDe(campo) } });
    expect(h.hojaSiguienteDeshacer).toBeUndefined();
    h.deshacer();
    expect(doc).toStrictEqual(antes);
    h.rehacer();
    expect(doc).toStrictEqual(despues);
  });

  it.each(["cliente", "numero", "revision"] as const)("%s vacío queda ausente; título, autor y fecha, en \"\"", (campo) => {
    const doc = nuevo();
    new CambiarMeta(campo, "X").aplicar(doc);
    expect(versionParaGuardar(doc)).toBe(2);
    new CambiarMeta(campo, " ").aplicar(doc);
    expect([Object.hasOwn(doc.meta, campo), versionParaGuardar(doc)]).toEqual([false, 1]);
    for (const c of ["titulo", "autor", "fecha"] as const) new CambiarMeta(c, "").aplicar(doc);
    expect([doc.meta, versionParaGuardar(doc)]).toStrictEqual([{ titulo: "", autor: "", fecha: "" }, 1]);
  });

  it("los saltos pasan a un espacio y se sacan los de los lados (L1)", () => {
    expect(unaLinea("a\r\nb\rc\nd")).toBe("a b c d");
    const doc = nuevo();
    new CambiarMeta("titulo", "\r\n Tablero\rTS-1\n").aplicar(doc);
    expect(doc.meta.titulo).toBe("Tablero TS-1");
  });

  it.each(CAMPOS.filter((c) => c !== "fecha"))("%s: entra el tope justo y uno más tira sin cambiar nada", (campo) => {
    const tope = TOPES_META[campo];
    expect(motivoMeta(campo, "a".repeat(tope))).toBeNull();
    expect(() => new CambiarMeta(campo, "a".repeat(tope + 1))).toThrow(`${tope} caracteres`);
  });

  it("fecha: AAAA-MM-DD que exista, desde 1900, o vacía", () => {
    for (const f of ["2026-12-22", "2024-02-29", "1900-01-01"]) expect([f, esFechaIso(f)]).toEqual([f, true]);
    for (const f of ["2026-02-29", "2026-13-01", "0002-12-22", "1899-12-31", "12/11/2026", "2026-1-2", "?", ""]) expect([f, esFechaIso(f)]).toEqual([f, false]);
    expect(motivoMeta("fecha", "")).toBeNull();
    expect(motivoMeta("fecha", "12/11/2026")).not.toBeNull();
  });
});
