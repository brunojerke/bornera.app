import { describe, expect, it } from "vitest";
import { SIMBOLOS } from "./biblioteca";
import { CARPETAS, PANEL_COMPONENTES, etiquetaTipica, lugarEnPanel } from "./carpetas";

describe("carpetas del panel Componentes (I5a)", () => {
  it("cada símbolo de la biblioteca tiene su fila (si falta, cae en Otros sin querer)", () => {
    const sinFila = SIMBOLOS.filter((s) => !(s.tipo in PANEL_COMPONENTES)).map((s) => `${s.nombre} (${s.tipo})`);
    expect(sinFila, "símbolos sin carpeta en PANEL_COMPONENTES").toEqual([]);
  });

  it("no hay filas de tipos que no existen", () => {
    const tipos = new Set(SIMBOLOS.map((s) => s.tipo));
    expect(Object.keys(PANEL_COMPONENTES).filter((t) => !tipos.has(t))).toEqual([]);
  });

  it("cuántos van a cada carpeta (plan, punto 2 y ajuste 5)", () => {
    const cuenta = Object.fromEntries(CARPETAS.map((c) => [c, 0]));
    for (const s of SIMBOLOS) cuenta[lugarEnPanel(s.tipo).carpeta]!++;
    expect(cuenta).toEqual({ fuentes: 10, proteccion: 17, maniobra: 13, cargas: 7, sensores: 10, otros: 1 });
  });

  it("los dudosos van donde dice el plan", () => {
    const carpeta = (tipo: string) => lugarEnPanel(tipo).carpeta;
    expect(carpeta("transformador.variac")).toBe("fuentes");
    expect(carpeta("fuente.tierra")).toBe("otros");
    expect(carpeta("proteccion.termico")).toBe("proteccion");
    expect(carpeta("termico.contacto_nc")).toBe("proteccion");
    expect(carpeta("rele.contacto_na")).toBe("proteccion");
    expect(carpeta("contactor.auxiliar_na")).toBe("maniobra");
    expect(carpeta("mando.final_na")).toBe("sensores");
    expect(carpeta("senalizacion.lampara")).toBe("cargas");
    expect(carpeta("valvula.biestable")).toBe("cargas");
  });

  it("un tipo desconocido cae en Otros", () => {
    expect(lugarEnPanel("nuevo.simbolo")).toEqual({ carpeta: "otros" });
  });

  it("etiqueta típica: la de la tabla, el prefijo o la inicial", () => {
    const por = (tipo: string) => etiquetaTipica(SIMBOLOS.find((s) => s.tipo === tipo)!);
    expect(por("contactor.bobina")).toBe("K");
    expect(por("contactor.auxiliar_nc")).toBe("K");
    expect(por("termico.contacto_nc")).toBe("F");
    expect(por("proteccion.guardamotor")).toBe("Q");
    expect(por("motor.trifasico")).toBe("M");
    expect(por("fuente.neutro")).toBe("N");
    expect(por("fuente.tierra")).toBe("PE");
    expect(SIMBOLOS.filter((s) => etiquetaTipica(s) === "").map((s) => s.tipo)).toEqual([]);
  });
});
