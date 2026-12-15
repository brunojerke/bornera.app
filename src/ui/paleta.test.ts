import { describe, expect, it } from "vitest";
import { CARPETAS, SIMBOLOS, SUBGRUPOS, type DefinicionSimbolo } from "../core/symbols";
import { CLAVE_CARPETAS, GRUPO_DE, NOMBRES_CARPETA, Plegado, agruparPorCarpeta, normalizar, type AlmacenCarpetas, type Filtro } from "./paleta";

/** Nombres por carpeta, como los muestra el panel. */
function carpetas(busqueda = "", filtro: Filtro = "todos"): Record<string, string[]> {
  const r: Record<string, string[]> = {};
  for (const c of agruparPorCarpeta(SIMBOLOS, busqueda, filtro)) r[c.nombre] = c.simbolos.map((x) => x.nombre);
  return r;
}

describe("agruparPorCarpeta (I5a)", () => {
  it("las tablas de la UI cubren cada subgrupo y cada carpeta del core", () => {
    expect(Object.keys(GRUPO_DE).sort()).toEqual([...SUBGRUPOS].sort());
    expect(Object.keys(NOMBRES_CARPETA)).toEqual([...CARPETAS]);
  });

  it("los 58 quedan cada uno en una carpeta, en el orden del plan", () => {
    expect(SIMBOLOS).toHaveLength(58);
    const tipos = agruparPorCarpeta(SIMBOLOS).flatMap((c) => c.simbolos.map((s) => s.tipo));
    expect(new Set(tipos).size).toBe(58);
    const todo = carpetas();
    expect(Object.keys(todo)).toEqual(["Fuentes", "Protección", "Maniobra", "Cargas", "Sensores", "Otros"]);
    expect(todo["Otros"]).toEqual(["Tierra (PE)"]);
    expect(todo["Maniobra"]).toEqual([
      "Pulsador NA",
      "Pulsador NC",
      "Selector NA",
      "Seta NC",
      "Bobina de contactor",
      "Contactos principales",
      "Contacto auxiliar NA",
      "Contacto auxiliar NC",
      "Bobina de temporizador a la conexión",
      "Bobina de temporizador a la desconexión",
      "Contacto de temporizador a la conexión",
      "Contacto de temporizador a la desconexión",
      "Seccionador",
    ]);
    expect(todo["Fuentes"]![0]).toBe("Fase (L)");
  });

  it("un tipo sin fila en la tabla cae en Otros, al final", () => {
    const nuevo = { ...SIMBOLOS[0]!, tipo: "nuevo.simbolo", nombre: "Nuevo" } as DefinicionSimbolo;
    const otros = agruparPorCarpeta([...SIMBOLOS, nuevo]).find((c) => c.id === "otros")!;
    expect(otros.simbolos.map((s) => s.nombre)).toEqual(["Tierra (PE)", "Nuevo"]);
  });

  it("busca por nombre sin tildes ni mayúsculas y omite carpetas vacías", () => {
    expect(carpetas("LAMPARA")).toEqual({ Cargas: ["Lámpara"] });
    expect(carpetas("motor")).toEqual({ Protección: ["Guardamotor"], Cargas: ["Motor trifásico", "Motor estrella-triángulo", "Motor de continua"] });
    expect(carpetas("termo")).toEqual({
      Protección: ["Termomagnética unipolar", "Termomagnética bipolar", "Termomagnética tripolar", "Termomagnética tetrapolar"],
      Sensores: ["Termostato NA", "Termostato NC"],
    });
  });

  it("busca por sinónimo", () => {
    expect(carpetas("disyuntor")["Protección"]).toEqual(
      expect.arrayContaining(["Diferencial bipolar", "Diferencial tripolar", "Diferencial tetrapolar", "Guardamotor"]),
    );
    expect(carpetas("piloto")).toEqual({ Cargas: ["Lámpara"] });
    expect(carpetas("sirena")).toEqual({ Cargas: ["Bocina"] });
    expect(carpetas("fin de carrera")).toEqual({ Sensores: ["Final de carrera NA", "Final de carrera NC", "Final de carrera conmutado"] });
    expect(carpetas("emergencia")).toEqual({ Maniobra: ["Seta NC"] });
    expect(carpetas("trafo")).toEqual({ Fuentes: ["Transformador monofásico", "Transformador trifásico", "Variac"] });
    expect(carpetas("contactor")["Maniobra"]).toEqual(["Bobina de contactor", "Contactos principales", "Contacto auxiliar NA", "Contacto auxiliar NC"]);
    expect(Object.keys(carpetas("rele"))).toEqual(["Protección", "Maniobra"]);
  });

  it("una etiqueta típica busca solo por etiqueta", () => {
    expect(carpetas("k")).toEqual({ Maniobra: ["Bobina de contactor", "Contactos principales", "Contacto auxiliar NA", "Contacto auxiliar NC"] });
    expect(carpetas("M")).toEqual({ Cargas: ["Motor trifásico", "Motor estrella-triángulo", "Motor de continua"] });
    expect(carpetas("pe")).toEqual({ Otros: ["Tierra (PE)"] });
    // «f»: los F, no todo lo que tenga una efe (Fase, Fuente…).
    const f = Object.values(carpetas("f")).flat();
    expect(f).toContain("Relé térmico");
    expect(f).toContain("Contacto del térmico NC");
    expect(f).not.toContain("Fase (L)");
    expect(carpetas("q")["Protección"]).toContain("Guardamotor");
    expect(carpetas("q")["Maniobra"]).toEqual(["Seccionador"]);
  });

  it("el filtro deja los de mando o los de potencia, y se combina con la búsqueda", () => {
    const mando = Object.values(carpetas("", "mando")).flat();
    const potencia = Object.values(carpetas("", "potencia")).flat();
    expect(mando.length + potencia.length).toBe(58);
    expect(mando).toContain("Pulsador NA");
    expect(mando).toContain("Fusible");
    expect(potencia).toContain("Guardamotor");
    expect(potencia).not.toContain("Lámpara");
    expect(carpetas("fusible", "mando")).toEqual({ Protección: ["Fusible"] });
    expect(carpetas("fusible", "potencia")).toEqual({ Protección: ["Fusible tripolar"] });
  });

  it("sin coincidencias, no hay carpetas", () => {
    expect(agruparPorCarpeta(SIMBOLOS, "osciloscopio")).toEqual([]);
  });
});

/** Un almacén en memoria. */
function almacen(inicial: Record<string, string> = {}): AlmacenCarpetas & { datos: Record<string, string> } {
  const datos = { ...inicial };
  return { datos, getItem: (c) => datos[c] ?? null, setItem: (c, v) => void (datos[c] = v) };
}

describe("Plegado (D-I5a-3 A)", () => {
  it("la primera vez todas cerradas; alterna y lo recuerda", () => {
    const a = almacen();
    const p = new Plegado(a);
    expect(CARPETAS.some((c) => p.abierto(c))).toBe(false);
    p.alternar("maniobra");
    expect(p.abierto("maniobra")).toBe(true);
    expect(JSON.parse(a.datos[CLAVE_CARPETAS]!)).toEqual(["maniobra"]);
    // Otra apertura de la app lee lo guardado.
    expect(new Plegado(a).abierto("maniobra")).toBe(true);
    p.alternar("maniobra");
    expect(new Plegado(a).abierto("maniobra")).toBe(false);
  });

  it("lo guardado ilegible, o un almacén que falla, deja todo cerrado y sigue en memoria", () => {
    expect(new Plegado(almacen({ [CLAVE_CARPETAS]: "{roto" })).abierto("fuentes")).toBe(false);
    expect(new Plegado(almacen({ [CLAVE_CARPETAS]: '{"a":1}' })).abierto("fuentes")).toBe(false);
    const falla: AlmacenCarpetas = {
      getItem: () => {
        throw new Error("bloqueado");
      },
      setItem: () => {
        throw new Error("lleno");
      },
    };
    const p = new Plegado(falla);
    p.alternar("cargas");
    expect(p.abierto("cargas")).toBe(true);
  });

  it("con búsqueda todo se ve abierto; lo plegado en ella se olvida; al borrarla vuelve lo de antes sin guardar", () => {
    const a = almacen();
    const p = new Plegado(a);
    p.alternar("cargas");
    p.filtrar("motor");
    expect(p.abierto("proteccion")).toBe(true);
    p.alternar("cargas");
    expect(p.abierto("cargas")).toBe(false);
    p.filtrar("motor t");
    expect(p.abierto("cargas")).toBe(true);
    p.filtrar("  ");
    expect(p.abierto("cargas")).toBe(true);
    expect(p.abierto("proteccion")).toBe(false);
    expect(JSON.parse(a.datos[CLAVE_CARPETAS]!)).toEqual(["cargas"]);
  });
});

describe("normalizar", () => {
  it("saca tildes y pasa a minúsculas", () => {
    expect(normalizar(" Señalización ")).toBe("senalizacion");
  });
});
