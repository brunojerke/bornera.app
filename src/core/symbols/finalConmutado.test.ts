// Final de carrera conmutado (T53, docs/plan-T53.md; D-6c-8 A, D-T53-1 A):
// test de bornes y de `validarDefinicion`. Común 11 arriba (la entrada, como
// en los finales NA y NC), 12 (NC) y 14 (NA) abajo, hacia las cargas. El 11
// está en los dos polos: es el único símbolo con un borne en dos polos, y
// solo por `conmutados`; los demás siguen rechazándolo.
import { describe, expect, it } from "vitest";
import { CONTACTOR_PRINCIPAL, FINAL_CONMUTADO, FINAL_NA, FINAL_NC, PULSADOR_NA, SIMBOLOS, SENSOR_INDUCTIVO } from "./biblioteca";
import { lugarEnPanel } from "./carpetas";
import { esPoloNC, polosDe, type DefinicionSimbolo } from "./tipos";
import { validarDefinicion } from "./validar";

/** El conmutado con otros datos (para los rechazos). */
function con(cambios: Partial<DefinicionSimbolo>): DefinicionSimbolo {
  return { ...FINAL_CONMUTADO, ...cambios } as DefinicionSimbolo;
}

describe("final de carrera conmutado: bornes (T53)", () => {
  it("11 arriba en (0, −2); 12 abajo en (1, 2) y 14 abajo en (−1, 2); 4×4", () => {
    expect(FINAL_CONMUTADO.bornes.map((b) => [b.nombre, b.x, b.y, b.direccion])).toEqual([
      ["11", 0, -2, "arriba"],
      ["12", 1, 2, "abajo"],
      ["14", -1, 2, "abajo"],
    ]);
    expect(FINAL_CONMUTADO.tamano).toEqual({ ancho: 4, alto: 4 });
  });

  it("la entrada arriba, como en los finales NA (13) y NC (11)", () => {
    for (const s of [FINAL_NA, FINAL_NC]) expect(s.bornes[0], s.tipo).toMatchObject({ x: 0, y: -2, direccion: "arriba" });
    expect(FINAL_NA.bornes[0]!.nombre).toBe("13");
    expect(FINAL_NC.bornes[0]!.nombre).toBe("11");
  });

  it("dos polos con el 11 en los dos: 11-12 (NC) y 11-14 (NA)", () => {
    expect(polosDe(FINAL_CONMUTADO)).toEqual([
      ["11", "12"],
      ["11", "14"],
    ]);
    expect(polosDe(FINAL_CONMUTADO)).toBe(polosDe(FINAL_CONMUTADO));
    expect([esPoloNC(FINAL_CONMUTADO, 0), esPoloNC(FINAL_CONMUTADO, 1)]).toEqual([true, false]);
  });

  it("es válido, en la biblioteca y en la carpeta de los finales; se acciona y se dibuja como ellos", () => {
    expect(validarDefinicion(FINAL_CONMUTADO)).toEqual([]);
    expect(SIMBOLOS).toContain(FINAL_CONMUTADO);
    const final = lugarEnPanel("mando.final_na");
    expect(lugarEnPanel("mando.final_conmutado")).toEqual({ carpeta: "sensores", sinonimos: [...final.sinonimos!, "inversor"] });
    expect(final.carpeta).toBe("sensores");
    expect(FINAL_CONMUTADO).toMatchObject({ prefijoEtiqueta: "S", subgrupo: FINAL_NA.subgrupo, accionamiento: FINAL_NA.accionamiento });
    expect(FINAL_CONMUTADO.primitivasAccionado).toBeDefined();
    // El rodillo de los finales, igual en reposo y accionado.
    const circulos = (ps: readonly { forma: string }[]) => ps.filter((p) => p.forma === "circulo");
    expect(circulos(FINAL_CONMUTADO.primitivas)).toEqual(circulos(FINAL_NA.primitivas));
    expect(circulos(FINAL_CONMUTADO.primitivasAccionado!)).toEqual(circulos(FINAL_NA.primitivas));
  });

  it("la cuchilla: en reposo sale del 11 hacia el 12; accionada llega al contacto fijo del 14", () => {
    const cuchilla = (ps: DefinicionSimbolo["primitivas"]) => ps.find((p) => p.forma === "linea" && p.x1 === 0 && p.y1 === -1 && p.y2 > 0);
    expect(cuchilla(FINAL_CONMUTADO.primitivas)).toMatchObject({ x2: 0.9, y2: 1.25 });
    expect(cuchilla(FINAL_CONMUTADO.primitivasAccionado!)).toMatchObject({ x2: -1, y2: 1 });
  });
});

describe("final de carrera conmutado: validar (T53)", () => {
  it("rechaza común = NC, común = NA, NC = NA y un borne inexistente", () => {
    expect(validarDefinicion(con({ conmutados: [{ comun: "11", nc: "11", na: "14" }] })).join(" ")).toContain("tres bornes distintos");
    expect(validarDefinicion(con({ conmutados: [{ comun: "11", nc: "12", na: "11" }] })).join(" ")).toContain("tres bornes distintos");
    expect(validarDefinicion(con({ conmutados: [{ comun: "11", nc: "12", na: "12" }] })).join(" ")).toContain("tres bornes distintos");
    expect(validarDefinicion(con({ conmutados: [{ comun: "11", nc: "12", na: "24" }] })).join(" ")).toContain('nombra un borne que no existe: "24"');
  });

  it("en T53, uno solo, en un contacto a mano de 3 bornes, sin polos ni cargas", () => {
    const uno = FINAL_CONMUTADO.conmutados![0]!;
    expect(validarDefinicion(con({ conmutados: [uno, uno] })).join(" ")).toContain("un solo conmutado");
    expect(validarDefinicion(con({ conmutados: [] })).join(" ")).toContain("un solo conmutado");
    expect(validarDefinicion(con({ polos: [["11", "12"]] })).join(" ")).toContain("no lleva polos");
    expect(validarDefinicion(con({ cargas: [["12", "14"]] })).join(" ")).toContain("no lleva cargas");
    expect(validarDefinicion(con({ accionamiento: "bobina", prefijoEtiqueta: undefined })).join(" ")).toContain("Solo un contacto a mano");
    expect(validarDefinicion({ ...FINAL_NA, conmutados: [{ comun: "13", nc: "14", na: "13" }] }).join(" ")).toContain("3 bornes");
  });

  it("sin `conmutados`, las reglas no cambian: un borne en dos polos o repetido se rechaza", () => {
    const enDos: DefinicionSimbolo = { ...CONTACTOR_PRINCIPAL, polos: [["1", "2"], ["1", "4"], ["5", "6"]] };
    expect(validarDefinicion(enDos)).toContain('Borne "1" en dos polos.');
    const repetido: DefinicionSimbolo = { ...PULSADOR_NA, bornes: [PULSADOR_NA.bornes[0]!, { ...PULSADOR_NA.bornes[1]!, nombre: PULSADOR_NA.bornes[0]!.nombre }] };
    expect(validarDefinicion(repetido).join(" ")).toContain("repetido");
    // Un contacto de 3 bornes sin `conmutados` sigue necesitando polos.
    const tres: DefinicionSimbolo = { ...FINAL_CONMUTADO, conmutados: undefined };
    expect(validarDefinicion(tres)).toContain("Un contacto de 3 bornes necesita polos.");
    // El sensor (BN en el polo y en la carga) sigue válido.
    expect(validarDefinicion(SENSOR_INDUCTIVO)).toEqual([]);
  });
});
