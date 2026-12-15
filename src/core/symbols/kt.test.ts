// Relés temporizadores (T55, docs/plan-T55.md; D-T55-1 A, D-T55-2 A): test
// de bornes y de `validarDefinicion`. Cuatro símbolos, como el contactor: la
// bobina KT (A1-A2) de cada tipo y su contacto conmutado 15-16-18, común 15
// arriba, 16 (NC) y 18 (NA) abajo. El 15 está en los dos polos, como el 11
// del final conmutado de T53, que sigue validando igual (ajuste 4).
import { describe, expect, it } from "vitest";
import {
  BOBINA_CONTACTOR,
  BOBINA_KT_CONEXION,
  BOBINA_KT_DESCONEXION,
  CONTACTO_AUXILIAR_NA,
  CONTACTO_KT_CONEXION,
  CONTACTO_KT_DESCONEXION,
  CONTACTOR_PRINCIPAL,
  FINAL_CONMUTADO,
  LAMPARA,
  PULSADOR_NA,
  SIMBOLOS,
} from "./biblioteca";
import { lugarEnPanel } from "./carpetas";
import { esBobina, esPoloNC, esSeguidor, paramsIniciales, polosDe, sigueABobina, TIEMPO_INICIAL, type DefinicionSimbolo } from "./tipos";
import { validarDefinicion } from "./validar";

const BOBINAS = [BOBINA_KT_CONEXION, BOBINA_KT_DESCONEXION];
const CONTACTOS = [CONTACTO_KT_CONEXION, CONTACTO_KT_DESCONEXION];

describe("KT: bobinas (T55)", () => {
  it.each(BOBINAS.map((d) => [d.tipo, d] as const))("%s: A1 arriba y A2 abajo, como la del contactor; prefijo KT; válida", (_, d) => {
    expect(d.bornes).toEqual(BOBINA_CONTACTOR.bornes);
    expect(d.bornes).not.toBe(BOBINA_CONTACTOR.bornes);
    expect(d).toMatchObject({ elemento: "bobina", prefijoEtiqueta: "KT", subgrupo: "bobinas", tamano: { ancho: 4, alto: 4 } });
    expect(esBobina(d)).toBe(true);
    expect(validarDefinicion(d)).toEqual([]);
  });

  it("cada una con su tipo; el recuadro: con cruz a la conexión (07-15-08), relleno a la desconexión (07-15-07)", () => {
    expect([BOBINA_KT_CONEXION.temporizador, BOBINA_KT_DESCONEXION.temporizador]).toEqual(["conexion", "desconexion"]);
    const recuadro = (d: DefinicionSimbolo) => d.primitivas.find((p) => p.forma === "rectangulo" && p.x === 1);
    expect(recuadro(BOBINA_KT_CONEXION)).toMatchObject({ relleno: false });
    expect(recuadro(BOBINA_KT_DESCONEXION)).toMatchObject({ relleno: true });
    const diagonales = (d: DefinicionSimbolo) => d.primitivas.filter((p) => p.forma === "linea" && p.x1 !== p.x2 && p.y1 !== p.y2).length;
    expect([diagonales(BOBINA_KT_CONEXION), diagonales(BOBINA_KT_DESCONEXION)]).toEqual([2, 0]);
    expect(BOBINA_CONTACTOR.temporizador).toBeUndefined();
  });

  it("tiempo al colocar (D-T55-4 A): la bobina KT lleva «5», como texto; el resto, nada; cada vez un objeto nuevo", () => {
    expect(TIEMPO_INICIAL).toBe("5");
    for (const d of BOBINAS) expect(paramsIniciales(d)).toEqual({ tiempo: "5" });
    expect(paramsIniciales(BOBINA_KT_CONEXION)).not.toBe(paramsIniciales(BOBINA_KT_CONEXION));
    for (const d of [...CONTACTOS, BOBINA_CONTACTOR, LAMPARA, PULSADOR_NA]) expect(paramsIniciales(d), d.tipo).toEqual({});
  });
});

describe("KT: contactos 15-16-18 (T55)", () => {
  it.each(CONTACTOS.map((d) => [d.tipo, d] as const))("%s: 15 arriba en (0, −2); 16 abajo en (1, 2) y 18 abajo en (−1, 2); 4×4; válido", (_, d) => {
    expect(d.bornes.map((b) => [b.nombre, b.x, b.y, b.direccion])).toEqual([
      ["15", 0, -2, "arriba"],
      ["16", 1, 2, "abajo"],
      ["18", -1, 2, "abajo"],
    ]);
    expect(d.tamano).toEqual({ ancho: 4, alto: 4 });
    expect(validarDefinicion(d)).toEqual([]);
  });

  it.each(CONTACTOS.map((d) => [d.tipo, d] as const))("%s: dos polos con el 15 en los dos, 15-16 (NC) y 15-18 (NA)", (_, d) => {
    expect(polosDe(d)).toEqual([
      ["15", "16"],
      ["15", "18"],
    ]);
    expect([esPoloNC(d, 0), esPoloNC(d, 1)]).toEqual([true, false]);
  });

  it("siguen a la bobina de su etiqueta (seguidores, sin prefijo), cada uno de su tipo; con dibujo accionado", () => {
    for (const d of CONTACTOS) {
      expect([d.accionamiento, sigueABobina(d), esSeguidor(d), d.prefijoEtiqueta], d.tipo).toEqual(["bobina", true, true, undefined]);
      expect(d.primitivasAccionado).toBeDefined();
    }
    expect(CONTACTOS.map((d) => d.temporizador)).toEqual(["conexion", "desconexion"]);
  });

  it("el arco de retardo: a la conexión abre hacia la izquierda; a la desconexión, hacia la derecha; igual en reposo y accionado", () => {
    const arco = (ps: DefinicionSimbolo["primitivas"]) => ps.find((p) => p.forma === "arco");
    expect(arco(CONTACTO_KT_CONEXION.primitivas)).toMatchObject({ desde: -90, hasta: 90 });
    expect(arco(CONTACTO_KT_DESCONEXION.primitivas)).toMatchObject({ desde: 90, hasta: 270 });
    for (const d of CONTACTOS) expect(arco(d.primitivasAccionado!)).toEqual(arco(d.primitivas));
  });

  it("los cuatro en la biblioteca y en Maniobra, después de los auxiliares del contactor", () => {
    const tipos = [...BOBINAS, ...CONTACTOS];
    for (const d of tipos) {
      expect(SIMBOLOS).toContain(d);
      expect(lugarEnPanel(d.tipo).carpeta, d.tipo).toBe("maniobra");
    }
    for (const d of CONTACTOS) expect(lugarEnPanel(d.tipo).etiqueta).toBe("KT");
  });
});

describe("validar: el temporizador y los conmutados (T55)", () => {
  it("un conmutado sigue a bobina solo con temporizador; el temporizador, solo en una bobina o en un contacto que la sigue", () => {
    const sinTipo = { ...CONTACTO_KT_CONEXION, temporizador: undefined } as DefinicionSimbolo;
    expect(validarDefinicion(sinTipo).join(" ")).toContain("Solo un contacto a mano o de temporizador lleva conmutados.");
    expect(validarDefinicion({ ...LAMPARA, temporizador: "conexion" }).join(" ")).toContain("es de temporizador");
    expect(validarDefinicion({ ...FINAL_CONMUTADO, temporizador: "conexion" }).join(" ")).toContain("es de temporizador");
    // Un auxiliar de 2 bornes con temporizador vale (sigue a bobina); su R2 decide si es del tipo de la bobina.
    expect(validarDefinicion({ ...CONTACTO_AUXILIAR_NA, temporizador: "conexion" })).toEqual([]);
  });

  it("el KT: uno solo, 3 bornes distintos que existen, sin polos ni cargas", () => {
    const con = (cambios: Partial<DefinicionSimbolo>) => ({ ...CONTACTO_KT_CONEXION, ...cambios }) as DefinicionSimbolo;
    const uno = CONTACTO_KT_CONEXION.conmutados![0]!;
    expect(validarDefinicion(con({ conmutados: [uno, uno] })).join(" ")).toContain("un solo conmutado");
    expect(validarDefinicion(con({ conmutados: [{ comun: "15", nc: "15", na: "18" }] })).join(" ")).toContain("tres bornes distintos");
    expect(validarDefinicion(con({ conmutados: [{ comun: "15", nc: "16", na: "28" }] })).join(" ")).toContain('nombra un borne que no existe: "28"');
    expect(validarDefinicion(con({ polos: [["15", "16"]] })).join(" ")).toContain("no lleva polos");
    expect(validarDefinicion(con({ cargas: [["16", "18"]] })).join(" ")).toContain("no lleva cargas");
  });

  it("ajuste 4: el final conmutado de T53 (a mano) valida igual: válido, y los mismos rechazos", () => {
    expect(validarDefinicion(FINAL_CONMUTADO)).toEqual([]);
    expect(validarDefinicion({ ...FINAL_CONMUTADO, accionamiento: "bobina", prefijoEtiqueta: undefined } as DefinicionSimbolo).join(" ")).toContain("Solo un contacto a mano");
    expect(validarDefinicion({ ...FINAL_CONMUTADO, conmutados: [{ comun: "11", nc: "11", na: "14" }] }).join(" ")).toContain("tres bornes distintos");
    expect(polosDe(FINAL_CONMUTADO)).toEqual([
      ["11", "12"],
      ["11", "14"],
    ]);
  });

  it("sin `conmutados`, los demás siguen rechazando un borne repetido o en dos polos", () => {
    expect(validarDefinicion({ ...CONTACTOR_PRINCIPAL, polos: [["1", "2"], ["1", "4"], ["5", "6"]] })).toContain('Borne "1" en dos polos.');
    const repetido: DefinicionSimbolo = { ...PULSADOR_NA, bornes: [PULSADOR_NA.bornes[0]!, { ...PULSADOR_NA.bornes[1]!, nombre: PULSADOR_NA.bornes[0]!.nombre }] };
    expect(validarDefinicion(repetido).join(" ")).toContain("repetido");
    const kt: DefinicionSimbolo = { ...CONTACTO_KT_CONEXION, bornes: [CONTACTO_KT_CONEXION.bornes[0]!, CONTACTO_KT_CONEXION.bornes[1]!, { ...CONTACTO_KT_CONEXION.bornes[2]!, nombre: "16" }] };
    expect(validarDefinicion(kt).join(" ")).toContain("repetido");
    for (const s of SIMBOLOS) if (s.conmutados === undefined) expect(new Set(polosDe(s).flat()).size, s.tipo).toBe(polosDe(s).flat().length);
  });
});
