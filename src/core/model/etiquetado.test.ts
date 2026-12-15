// Etiquetado automático (T17): reglas del núcleo y `CambiarEtiquetas`.
// Casos de docs/archivo/plan-T17.md, sección 3. El test al azar se mudó a
// src/editor/armarEtiquetas.test.ts (etapa 2): pasa por el armado del editor.

import { describe, expect, it } from "vitest";
import { marchaParada } from "../circuitos/marchaParada";
import { buscarSimbolo, SIMBOLOS } from "../symbols";
import { validarHoja } from "./cables";
import { CambiarEtiquetas, colocar, Grupo, RenumerarTodo } from "./comandos";
import { crearDocumento, type Componente, type Documento, type Hoja } from "./documento";
import {
  conEtiquetas,
  esTitular,
  etiquetarLote,
  etiquetarVacios,
  etiquetasDeTitulares,
  menorLibre,
  planRenombrarBobina,
  prefijoDe,
  primerNumeroDe,
  renumerarTodo,
  vaciarLote,
} from "./etiquetado";
import { normalizarEtiqueta } from "./etiquetas";
import { Historial } from "./historial";
import { pegar, recortar } from "./portapapeles";

const BOBINA = "contactor.bobina";
const AUXILIAR = "contactor.auxiliar_na";
const AUXILIAR_NC = "contactor.auxiliar_nc";
const PULSADOR_NA = "pulsador.na";
const PULSADOR_NC = "pulsador.nc";
const LAMPARA = "senalizacion.lampara";
const FASE = "fuente.fase";
const NEUTRO = "fuente.neutro";
/** Un tipo que no está en la biblioteca, como el de un .brn de otra versión. */
const DESCONOCIDO = "inventado.motor";

const META = { titulo: "", autor: "", fecha: "2026-11-14" };

function comp(id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente {
  return { id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} };
}

function hoja(...componentes: Componente[]): Hoja {
  return { nombre: "Hoja 1", componentes, cables: [] };
}

/** Copia de las hojas, para comparar antes y después (los contadores solo suben y deshacer no los baja). */
function foto(doc: Documento): Hoja[] {
  return JSON.parse(JSON.stringify(doc.hojas)) as Hoja[];
}

function etiquetaDe(doc: Documento, id: string): string {
  return doc.hojas[0]!.componentes.find((c) => c.id === id)!.etiqueta;
}

// ── Clases ─────────────────────────────────────────────────────────────────

describe("titular y prefijo", () => {
  it("se numeran la bobina (K), los pulsadores (S), la lámpara (H) y los de potencia (Q, F, M; T35); las fuentes (también las trifásicas y la tierra) y los seguidores, no", () => {
    expect(SIMBOLOS.map((s) => [s.tipo, esTitular(s), prefijoDe(s)])).toEqual([
      [FASE, false, null],
      [NEUTRO, false, null],
      [PULSADOR_NA, true, "S"],
      [PULSADOR_NC, true, "S"],
      [BOBINA, true, "K"],
      [AUXILIAR, false, null],
      [AUXILIAR_NC, false, null],
      [LAMPARA, true, "H"],
      ["fuente.trifasica", false, null],
      ["contactor.principal", false, null],
      ["fuente.trifasica_n", false, null],
      ["fuente.tierra", false, null],
      ["proteccion.termomagnetica_unipolar", true, "Q"],
      ["proteccion.termomagnetica_bipolar", true, "Q"],
      ["proteccion.termomagnetica_tripolar", true, "Q"],
      ["proteccion.termomagnetica_tetrapolar", true, "Q"],
      ["proteccion.diferencial_bipolar", true, "Q"],
      ["proteccion.diferencial_tetrapolar", true, "Q"],
      ["proteccion.guardamotor", true, "Q"],
      ["maniobra.seccionador", true, "Q"],
      ["proteccion.fusible_tripolar", true, "F"],
      ["proteccion.termico", true, "F"],
      ["motor.trifasico", true, "M"],
      ["motor.estrella_triangulo", true, "M"],
      // Mando (T36): 95-96 y 97-98 siguen al térmico, no se numeran.
      ["mando.selector", true, "S"],
      ["mando.seta", true, "S"],
      ["mando.final_na", true, "S"],
      ["mando.final_nc", true, "S"],
      ["termico.contacto_nc", false, null],
      ["termico.contacto_na", false, null],
      ["proteccion.fusible", true, "F"],
      ["senalizacion.bocina", true, "H"],
      // Fuentes propias y trafos (T39): titulares con prefijo, no fuentes.
      ["fuente.continua", true, "G"],
      ["fuente.variable", true, "G"],
      ["fuente.conmutada", true, "G"],
      ["transformador.monofasico", true, "T"],
      ["transformador.trifasico", true, "T"],
      ["transformador.variac", true, "T"],
      ["proteccion.diferencial_tripolar", true, "Q"],
      ["sensor.inductivo", true, "B"],
      ["sensor.capacitivo", true, "B"],
      ["sensor.fotoelectrico", true, "B"],
      ["sensor.presostato_na", true, "B"],
      ["sensor.presostato_nc", true, "B"],
      ["sensor.termostato_na", true, "B"],
      ["sensor.termostato_nc", true, "B"],
      ["valvula.monoestable", true, "Y"],
      ["valvula.biestable", true, "Y"],
      ["motor.continua", true, "M"],
      ["rele.fases", true, "F"],
      ["proteccion.sobrecorriente", true, "F"],
      ["rele.contacto_na", false, null],
      ["rele.contacto_nc", false, null],
      ["mando.final_conmutado", true, "S"],
      ["kt.bobina_conexion", true, "KT"],
      ["kt.bobina_desconexion", true, "KT"],
      ["kt.conmutado_conexion", false, null],
      ["kt.conmutado_desconexion", false, null],
    ]);
  });

  it("primer número (T27): el pulsador NC desde 0; los demás, desde 1", () => {
    expect(SIMBOLOS.filter((s) => prefijoDe(s) !== null).map((s) => [s.tipo, primerNumeroDe(s)])).toEqual([
      [PULSADOR_NA, 1],
      [PULSADOR_NC, 0],
      [BOBINA, 1],
      [LAMPARA, 1],
      ["proteccion.termomagnetica_unipolar", 1],
      ["proteccion.termomagnetica_bipolar", 1],
      ["proteccion.termomagnetica_tripolar", 1],
      ["proteccion.termomagnetica_tetrapolar", 1],
      ["proteccion.diferencial_bipolar", 1],
      ["proteccion.diferencial_tetrapolar", 1],
      ["proteccion.guardamotor", 1],
      ["maniobra.seccionador", 1],
      ["proteccion.fusible_tripolar", 1],
      ["proteccion.termico", 1],
      ["motor.trifasico", 1],
      ["motor.estrella_triangulo", 1],
      ["mando.selector", 1],
      ["mando.seta", 1],
      ["mando.final_na", 1],
      ["mando.final_nc", 1],
      ["proteccion.fusible", 1],
      ["senalizacion.bocina", 1],
      ["fuente.continua", 1],
      ["fuente.variable", 1],
      ["fuente.conmutada", 1],
      ["transformador.monofasico", 1],
      ["transformador.trifasico", 1],
      ["transformador.variac", 1],
      ["proteccion.diferencial_tripolar", 1],
      ["sensor.inductivo", 1],
      ["sensor.capacitivo", 1],
      ["sensor.fotoelectrico", 1],
      ["sensor.presostato_na", 1],
      ["sensor.presostato_nc", 1],
      ["sensor.termostato_na", 1],
      ["sensor.termostato_nc", 1],
      ["valvula.monoestable", 1],
      ["valvula.biestable", 1],
      ["motor.continua", 1],
      ["rele.fases", 1],
      ["proteccion.sobrecorriente", 1],
      ["mando.final_conmutado", 1],
      ["kt.bobina_conexion", 1],
      ["kt.bobina_desconexion", 1],
    ]);
    expect(primerNumeroDe(buscarSimbolo(DESCONOCIDO))).toBe(1);
  });

  it("un símbolo desconocido es titular sin prefijo (D2)", () => {
    expect(esTitular(buscarSimbolo(DESCONOCIDO))).toBe(true);
    expect(prefijoDe(buscarSimbolo(DESCONOCIDO))).toBeNull();
  });

  it("etiquetasDeTitulares: normalizadas, sin las vacías, sin seguidores ni fuentes y con los desconocidos", () => {
    const h = hoja(
      comp("a", BOBINA, " k1 "),
      comp("b", AUXILIAR, "K7"),
      comp("c", FASE, "L"),
      comp("d", PULSADOR_NA, ""),
      comp("e", DESCONOCIDO, "m1"),
      comp("f", LAMPARA, "H1"),
    );
    expect([...etiquetasDeTitulares(h)].sort()).toEqual(["H1", "K1", "M1"]);
  });
});

// ── menorLibre ─────────────────────────────────────────────────────────────

describe("menorLibre", () => {
  it("sin nada usado da 1", () => {
    expect(menorLibre([], "K")).toBe("K1");
  });

  it("rellena huecos: borro K2 y el próximo es K2", () => {
    expect(menorLibre(["K1", "K2", "K3"], "K")).toBe("K4");
    expect(menorLibre(["K1", "K3"], "K")).toBe("K2");
  });

  it('"K01" ocupa el 1: se comparan los números, no los textos', () => {
    expect(menorLibre(["K01", "K002"], "K")).toBe("K3");
  });

  it('"k1 " normalizada ocupa el 1', () => {
    expect(menorLibre(etiquetasDeTitulares(hoja(comp("a", BOBINA, "k1 "))), "K")).toBe("K2");
    expect(menorLibre(["k1 "], "K")).toBe("K2");
  });

  it("desde 1, S0 no cambia nada; desde 0 (el NC, T27), S0 ocupa el 0", () => {
    expect(menorLibre(["S0"], "S")).toBe("S1");
    expect(menorLibre(["S0", "S1"], "S")).toBe("S2");
    expect(menorLibre([], "S", 0)).toBe("S0");
    expect(menorLibre(["S1"], "S", 0)).toBe("S0");
    // Al pie de la letra (opción A): el menor libre desde 0, aunque sea el 1.
    expect(menorLibre(["S0"], "S", 0)).toBe("S1");
    expect(menorLibre(["S0", "S1"], "S", 0)).toBe("S2");
    expect(menorLibre(["S00", "S2"], "S", 0)).toBe("S1");
  });

  it("K y H siguen desde 1: un K0 o un H0 a mano no cambian nada", () => {
    expect(menorLibre(["K0"], "K")).toBe("K1");
    expect(menorLibre(["H0", "H1"], "H")).toBe("H2");
  });

  it("otra letra no cuenta", () => {
    expect(menorLibre(["KA1", "KM1", "H1", "1", "K", "K1A"], "K")).toBe("K1");
  });

  it('con contactos "K2" sin bobina y K1 ocupada, la próxima bobina colocada es K2', () => {
    const doc = crearDocumento(META);
    const historial = new Historial(doc);
    const proxima = () => menorLibre(etiquetasDeTitulares(doc.hojas[0]!), "K");
    const poner = (tipo: string, etiqueta: string, x: number): string => {
      const cmd = colocar(doc, { tipo, x, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
      historial.ejecutar(cmd);
      return cmd.id;
    };
    const k1 = poner(BOBINA, proxima(), 0);
    const contactos = [poner(AUXILIAR, "K2", 5), poner(AUXILIAR, "K2", 10)];
    expect(etiquetaDe(doc, k1)).toBe("K1");
    // Los contactos no cuentan como choque: K2 sigue libre para una bobina.
    expect(proxima()).toBe("K2");
    const k2 = poner(BOBINA, proxima(), 15);
    expect(etiquetaDe(doc, k2)).toBe("K2");
    // Los contactos quedan como estaban y ahora siguen a la bobina nueva.
    expect(contactos.map((id) => etiquetaDe(doc, id))).toEqual(["K2", "K2"]);
    expect(proxima()).toBe("K3");
  });
});

// ── Pegar y duplicar ───────────────────────────────────────────────────────

describe("etiquetarLote", () => {
  it("la rama de K1 duplicada da S2, K2 (auxiliar), K2 (bobina) y H2; otra vez, S3, K3, K3 y H3", () => {
    const { doc, comp: m } = marchaParada();
    const h = doc.hojas[0]!;
    const historial = new Historial(doc);
    const recorte = recortar(h, [m.s1, m.k1Auxiliar, m.k1Bobina, m.h1]);
    expect(recorte.componentes.map((c) => c.tipo)).toEqual([PULSADOR_NA, AUXILIAR, BOBINA, LAMPARA]);

    const duplicar = (dx: number): string[] => {
      const cambios = etiquetarLote(etiquetasDeTitulares(h), recorte.componentes);
      historial.ejecutar(pegar(doc, conEtiquetas(recorte, cambios), dx, 0));
      return h.componentes.slice(-4).map((c) => c.etiqueta);
    };
    expect(duplicar(30)).toEqual(["S2", "K2", "K2", "H2"]);
    expect(duplicar(60)).toEqual(["S3", "K3", "K3", "H3"]);
    // El recorte no cambia, y rehacer repite las mismas etiquetas.
    expect(recorte.componentes.map((c) => c.etiqueta)).toEqual(["S1", "K1", "K1", "H1"]);
    historial.deshacer();
    historial.rehacer();
    expect(h.componentes.slice(-4).map((c) => c.etiqueta)).toEqual(["S3", "K3", "K3", "H3"]);
    expect(validarHoja(h)).toEqual([]);
  });

  it("dos bobinas que chocan, K1 y K3, dan K2 y K4", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("b", BOBINA, "K3"));
    const lote = [comp("x", BOBINA, "K1", 0, 0), comp("y", BOBINA, "K3", 0, 10)];
    expect(Object.fromEntries(etiquetarLote(etiquetasDeTitulares(h), lote))).toEqual({ x: "K2", y: "K4" });
  });

  it("un contacto sin su bobina en el lote conserva: es otro contacto del mismo contactor", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("b", AUXILIAR, "K1"));
    expect(etiquetarLote(etiquetasDeTitulares(h), [comp("x", AUXILIAR, "K1")]).size).toBe(0);
  });

  it("un titular que no choca conserva y reserva su número", () => {
    const h = hoja(comp("a", PULSADOR_NA, "S1"), comp("b", PULSADOR_NC, "S2"));
    // S3 va después en (y, x), pero igual queda reservado antes de repartir.
    const lote = [comp("x", PULSADOR_NA, "S1", 0, 0), comp("y", PULSADOR_NC, "S3", 0, 10)];
    expect(Object.fromEntries(etiquetarLote(etiquetasDeTitulares(h), lote))).toEqual({ x: "S4" });
  });

  it("dos bobinas K1 con contactos K1, pegadas en una hoja con K1: ningún contacto pegado queda en K1 (D3)", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("b", AUXILIAR, "K1"));
    const lote = [
      comp("c1", AUXILIAR, "K1", 10, 0),
      comp("b2", BOBINA, "K1", 0, 20),
      comp("c2", AUXILIAR, "k1", 20, 0),
      // La primera en (y, x), aunque es la última del lote: encabeza el grupo.
      comp("b1", BOBINA, "K1", 0, 10),
    ];
    const cambios = etiquetarLote(etiquetasDeTitulares(h), lote);
    expect(Object.fromEntries(cambios)).toEqual({ b1: "K2", c1: "K2", c2: "K2", b2: "K3" });
    const pegadas = lote.map((c) => cambios.get(c.id) ?? c.etiqueta);
    expect(pegadas.filter((e) => normalizarEtiqueta(e) === "K1")).toEqual([]);

    // Sin K1 en la hoja, todo conserva.
    expect(etiquetarLote(etiquetasDeTitulares(hoja(comp("z", BOBINA, "K5"))), lote).size).toBe(0);
  });

  it("los vacíos quedan vacíos", () => {
    const h = hoja(comp("a", BOBINA, "K1"));
    const lote = [comp("x", BOBINA, ""), comp("y", PULSADOR_NA, "  "), comp("z", AUXILIAR, "")];
    expect(etiquetarLote(etiquetasDeTitulares(h), lote).size).toBe(0);
  });

  it("Fase y Neutro intactas", () => {
    const h = hoja(comp("a", FASE, "L"), comp("b", NEUTRO, "N"));
    const lote = [comp("x", FASE, "L"), comp("y", NEUTRO, "N"), comp("z", FASE, "L1")];
    expect(etiquetarLote(etiquetasDeTitulares(h), lote).size).toBe(0);
  });

  it("el orden (y, x) decide el reparto, no el orden del recorte; a igualdad, el del recorte", () => {
    const h = hoja(comp("a", PULSADOR_NA, "S1"), comp("b", PULSADOR_NA, "S2"));
    const lote = [
      comp("abajo", PULSADOR_NA, "S1", 0, 10),
      comp("derecha", PULSADOR_NA, "S2", 5, 0),
      comp("izquierda", PULSADOR_NA, "S1", 0, 0),
      comp("empate", PULSADOR_NC, "S2", 0, 0),
    ];
    // El NC ("empate") recibe el 0, libre (T27); los NA, desde el 1.
    expect([...etiquetarLote(etiquetasDeTitulares(h), lote)]).toEqual([
      ["izquierda", "S3"],
      ["empate", "S0"],
      ["derecha", "S4"],
      ["abajo", "S5"],
    ]);
  });

  it("T27: lote [NC, NC, NA] que choca, sin ninguna S usada, da S0, S1 y S2 (nunca dos iguales)", () => {
    // Chocan con "P", una etiqueta sin número de un desconocido: no ocupa ninguna S.
    const h = hoja(comp("m", DESCONOCIDO, "P"));
    const lote = [comp("nc1", PULSADOR_NC, "P", 0, 0), comp("nc2", PULSADOR_NC, "P", 0, 10), comp("na", PULSADOR_NA, "P", 0, 20)];
    expect([...etiquetarLote(etiquetasDeTitulares(h), lote)]).toEqual([
      ["nc1", "S0"],
      ["nc2", "S1"],
      ["na", "S2"],
    ]);
    // Al revés, [NA, NC, NC]: S1, S0 y S2.
    const alReves = [comp("na", PULSADOR_NA, "P", 0, 0), comp("nc1", PULSADOR_NC, "P", 0, 10), comp("nc2", PULSADOR_NC, "P", 0, 20)];
    expect([...etiquetarLote(etiquetasDeTitulares(h), alReves)]).toEqual([
      ["na", "S1"],
      ["nc1", "S0"],
      ["nc2", "S2"],
    ]);
  });

  it("T27: un NC que choca no toma un número que el lote reserva", () => {
    const h = hoja(comp("a", PULSADOR_NC, "S0"));
    // "S1" no choca (no está en la hoja) y queda reservado: el NC que choca recibe S2.
    const lote = [comp("nc", PULSADOR_NC, "S0", 0, 0), comp("na", PULSADOR_NA, "S1", 0, 10)];
    expect(Object.fromEntries(etiquetarLote(etiquetasDeTitulares(h), lote))).toEqual({ nc: "S2" });
  });

  it("un símbolo desconocido conserva y reserva su etiqueta (D2)", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("m", DESCONOCIDO, "K2"));
    // "y" choca pero no tiene prefijo: conserva. K2 sigue reservada: la bobina recibe K3.
    const lote = [comp("x", BOBINA, "K1"), comp("y", DESCONOCIDO, "K2", 0, 5), comp("z", DESCONOCIDO, "K9", 0, 6)];
    expect(Object.fromEntries(etiquetarLote(etiquetasDeTitulares(h), lote))).toEqual({ x: "K3" });
  });
});

describe("conEtiquetas", () => {
  it("cambia solo las etiquetas pedidas y no toca el recorte original", () => {
    const { doc, comp: m } = marchaParada();
    const recorte = recortar(doc.hojas[0]!, [m.s1, m.h1]);
    const antes = JSON.stringify(recorte);
    const otro = conEtiquetas(recorte, new Map([[m.h1, "H7"]]));
    expect(otro.componentes.map((c) => c.etiqueta)).toEqual(["S1", "H7"]);
    expect(otro.cables).toBe(recorte.cables);
    expect(otro.caja).toEqual(recorte.caja);
    expect(JSON.stringify(recorte)).toBe(antes);
    expect(conEtiquetas(recorte, new Map())).toBe(recorte);
  });
});

// ── Etiquetar los vacíos ───────────────────────────────────────────────────

describe("etiquetarVacios", () => {
  it("solo los titulares vacíos, en orden (y, x); ni seguidores, ni fuentes, ni desconocidos", () => {
    const h = hoja(
      comp("k1", BOBINA, "K1", 0, 0),
      comp("bobina", BOBINA, "", 0, 10),
      comp("p2", PULSADOR_NC, " ", 5, 0),
      comp("p1", PULSADOR_NA, "", 0, 0),
      comp("auxiliar", AUXILIAR, "", 0, 20),
      comp("fase", FASE, "", 0, 30),
      comp("lampara", LAMPARA, "", 0, 40),
      comp("motor", DESCONOCIDO, "", 0, 50),
      comp("s2", PULSADOR_NA, "S2", 9, 9),
    );
    // El NC (p2) recibe S0 (T27); el NA (p1), S1.
    expect([...etiquetarVacios(h)]).toEqual([
      ["p1", "S1"],
      ["p2", "S0"],
      ["bobina", "K2"],
      ["lampara", "H1"],
    ]);
  });

  it("T27: [NC, NC, NA] vacíos, sin nada usado, dan S0, S1 y S2", () => {
    const h = hoja(comp("nc1", PULSADOR_NC, "", 0, 0), comp("nc2", PULSADOR_NC, "", 0, 10), comp("na", PULSADOR_NA, "", 0, 20));
    expect([...etiquetarVacios(h)]).toEqual([
      ["nc1", "S0"],
      ["nc2", "S1"],
      ["na", "S2"],
    ]);
  });

  it("sin vacíos, nada", () => {
    expect(etiquetarVacios(marchaParada().doc.hojas[0]!).size).toBe(0);
  });

  it("T35: los de potencia se numeran con Q, F y M (D9-A), cada prefijo por su lado; los principales, la trifásica y la tierra no", () => {
    const h = hoja(
      comp("q1", "proteccion.termomagnetica_tripolar", "", 0, 0),
      comp("g", "proteccion.guardamotor", "", 0, 10),
      comp("sec", "maniobra.seccionador", "Q2", 0, 20),
      comp("dif", "proteccion.diferencial_tetrapolar", "", 0, 30),
      comp("fus", "proteccion.fusible_tripolar", "", 20, 0),
      comp("ter", "proteccion.termico", "", 20, 10),
      comp("m", "motor.trifasico", "", 20, 20),
      comp("me", "motor.estrella_triangulo", "", 20, 30),
      comp("k", "contactor.principal", "", 40, 0),
      comp("t", "fuente.trifasica_n", "", 40, 10),
      comp("pe", "fuente.tierra", "", 40, 20),
    );
    // En el orden de la hoja por (y, x): fila por fila.
    expect([...etiquetarVacios(h)]).toEqual([
      ["q1", "Q1"],
      ["fus", "F1"],
      ["g", "Q3"],
      ["ter", "F2"],
      ["m", "M1"],
      ["dif", "Q4"],
      ["me", "M2"],
    ]);
  });
});

// ── Renombrar una bobina ───────────────────────────────────────────────────

describe("planRenombrarBobina", () => {
  it("arrastra a los contactos cuando se cumplen las cuatro condiciones", () => {
    const { doc, comp: m } = marchaParada();
    expect(planRenombrarBobina(doc.hojas[0]!, m.k1Bobina, "k5 ")).toEqual({
      cambios: new Map([
        [m.k1Bobina, "K5"],
        [m.k1Auxiliar, "K5"],
      ]),
      arrastre: true,
      motivo: null,
    });
  });

  it("renombrar una bobina vacía no arrastra a los contactos vacíos", () => {
    const h = hoja(comp("b", BOBINA, ""), comp("c", AUXILIAR, ""));
    expect(planRenombrarBobina(h, "b", "K1")).toEqual({ cambios: new Map([["b", "K1"]]), arrastre: false, motivo: null });
  });

  it("renombrar a una etiqueta que ya tiene otra bobina no arrastra", () => {
    const h = hoja(comp("b1", BOBINA, "K1"), comp("b2", BOBINA, "K2"), comp("c", AUXILIAR, "K1"));
    expect(planRenombrarBobina(h, "b1", "K2")).toEqual({
      cambios: new Map([["b1", "K2"]]),
      arrastre: false,
      motivo: "otra_bobina_nueva",
    });
  });

  it("renombrar una bobina a vacío no arrastra: los contactos conservan su etiqueta", () => {
    const { doc, comp: m } = marchaParada();
    expect(planRenombrarBobina(doc.hojas[0]!, m.k1Bobina, "  ")).toEqual({
      cambios: new Map([[m.k1Bobina, ""]]),
      arrastre: false,
      motivo: "nueva_vacia",
    });
    // Sin contactos con la etiqueta vieja no hay motivo.
    const h = hoja(comp("b", BOBINA, "K1"), comp("c", AUXILIAR, "K2"));
    expect(planRenombrarBobina(h, "b", "")).toEqual({ cambios: new Map([["b", ""]]), arrastre: false, motivo: null });
  });

  it("con dos bobinas de la etiqueta vieja no arrastra", () => {
    const h = hoja(comp("b1", BOBINA, "K1"), comp("b2", BOBINA, "k1"), comp("c", AUXILIAR, "K1"));
    expect(planRenombrarBobina(h, "b1", "K3")).toEqual({
      cambios: new Map([["b1", "K3"]]),
      arrastre: false,
      motivo: "otra_bobina_vieja",
    });
  });

  it("sin contactos, o si no es una bobina, cambia solo el componente y no hay motivo", () => {
    const h = hoja(comp("b", BOBINA, "K1"), comp("p", PULSADOR_NA, "S1"), comp("c", AUXILIAR, "S1"));
    expect(planRenombrarBobina(h, "b", "K2")).toEqual({ cambios: new Map([["b", "K2"]]), arrastre: false, motivo: null });
    expect(planRenombrarBobina(h, "p", "S9")).toEqual({ cambios: new Map([["p", "S9"]]), arrastre: false, motivo: null });
  });

  it("lo que no cambia no entra al mapa", () => {
    const { doc, comp: m } = marchaParada();
    expect(planRenombrarBobina(doc.hojas[0]!, m.k1Bobina, "K1").cambios.size).toBe(0);
    // La bobina "k1" pasa a "K1": el contacto que ya dice "K1" no entra, el que dice "k1" sí.
    const h = hoja(comp("b", BOBINA, "k1"), comp("c1", AUXILIAR, "K1"), comp("c2", AUXILIAR, "k1"));
    expect(planRenombrarBobina(h, "b", "K1")).toEqual({
      cambios: new Map([
        ["b", "K1"],
        ["c2", "K1"],
      ]),
      arrastre: true,
      motivo: null,
    });
  });

  it("tira si el componente no está en la hoja", () => {
    expect(() => planRenombrarBobina(hoja(), "x", "K1")).toThrow('No existe el componente "x".');
  });
});

// ── CambiarEtiquetas ───────────────────────────────────────────────────────

describe("CambiarEtiquetas", () => {
  it("aplicar, deshacer y rehacer exactos, en un solo paso", () => {
    const { doc, comp: m } = marchaParada();
    const historial = new Historial(doc);
    const antes = foto(doc);
    expect(historial.ejecutar(new CambiarEtiquetas([[m.s1, "S7"], [m.h1, "H9"]]))).toEqual({
      componentes: [m.s1, m.h1],
      cables: [],
    });
    expect([etiquetaDe(doc, m.s1), etiquetaDe(doc, m.h1)]).toEqual(["S7", "H9"]);
    const despues = foto(doc);
    historial.deshacer();
    expect(foto(doc)).toEqual(antes);
    expect(historial.puedeDeshacer).toBe(false);
    historial.rehacer();
    expect(foto(doc)).toEqual(despues);
  });

  it("valida y normaliza cada etiqueta con las reglas de etiquetas.ts", () => {
    const { doc, comp: m } = marchaParada();
    new CambiarEtiquetas([[m.s1, " s7 "]]).aplicar(doc);
    expect(etiquetaDe(doc, m.s1)).toBe("S7");
    expect(new CambiarEtiquetas(new Map([[m.s1, "k2"]])).cambios).toEqual(new Map([[m.s1, "K2"]]));
    expect(() => new CambiarEtiquetas([[m.s1, "S 7"]])).toThrow("Sin espacios");
    expect(() => new CambiarEtiquetas([[m.s1, "S#"]])).toThrow("Carácter no permitido");
    expect(() => new CambiarEtiquetas([[m.s1, "X".repeat(13)]])).toThrow("Máximo 12 caracteres");
  });

  it("una fuente no puede quedar sin nombre de red: tira al aplicar y no cambia nada", () => {
    const { doc, comp: m } = marchaParada();
    const antes = foto(doc);
    expect(() => new CambiarEtiquetas([[m.s1, "S7"], [m.fase, ""]]).aplicar(doc)).toThrow("necesita un nombre de red");
    expect(foto(doc)).toEqual(antes);
    new CambiarEtiquetas([[m.fase, "l1"]]).aplicar(doc);
    expect(etiquetaDe(doc, m.fase)).toBe("L1");
  });

  it("un id que no existe tira y no cambia nada", () => {
    const { doc, comp: m } = marchaParada();
    const antes = foto(doc);
    expect(() => new CambiarEtiquetas([[m.s1, "S7"], ["c999", "X1"]]).aplicar(doc)).toThrow('No existe el componente "c999".');
    expect(foto(doc)).toEqual(antes);
  });

  it("un id repetido o una lista vacía tiran al construir; deshacer sin aplicar tira", () => {
    expect(() => new CambiarEtiquetas([["c1", "K1"], ["c1", "K2"]])).toThrow("repetido");
    expect(() => new CambiarEtiquetas([])).toThrow("no hay etiquetas");
    expect(() => new CambiarEtiquetas([["c1", "K1"]]).deshacer(crearDocumento(META))).toThrow("no se aplicó");
  });

  it("2000 componentes en un solo paso, con deshacer y rehacer exactos, y no es un Grupo", () => {
    const doc = crearDocumento(META);
    const h = doc.hojas[0]!;
    for (let i = 0; i < 2000; i++) h.componentes.push(comp(`c${i + 1}`, BOBINA, "", (i % 50) * 4, Math.floor(i / 50) * 6));
    const historial = new Historial(doc);
    const antes = foto(doc);

    const cambios = etiquetarVacios(h);
    expect(cambios.size).toBe(2000);
    const cmd = new CambiarEtiquetas(cambios);
    expect(cmd).toBeInstanceOf(CambiarEtiquetas);
    expect(cmd).not.toBeInstanceOf(Grupo);

    expect(historial.ejecutar(cmd).componentes).toHaveLength(2000);
    expect(new Set(h.componentes.map((c) => c.etiqueta)).size).toBe(2000);
    expect([h.componentes[0]!.etiqueta, h.componentes[1999]!.etiqueta]).toEqual(["K1", "K2000"]);
    const despues = foto(doc);

    historial.deshacer();
    expect(foto(doc)).toEqual(antes);
    expect(historial.puedeDeshacer).toBe(false);
    historial.rehacer();
    expect(foto(doc)).toEqual(despues);
  });
});

// ── Contacto auxiliar NC (T17b) ─────────────────────────────────────────────

describe("contacto auxiliar NC (T17b): se etiqueta igual que el NA", () => {
  it("no es titular ni tiene prefijo, y no reserva su etiqueta", () => {
    const nc = buscarSimbolo(AUXILIAR_NC);
    expect(esTitular(nc)).toBe(false);
    expect(prefijoDe(nc)).toBeNull();
    expect(etiquetasDeTitulares(hoja(comp("b", BOBINA, "K1"), comp("c", AUXILIAR_NC, "K7")))).toEqual(new Set(["K1"]));
  });

  it("colocar un NC: entra vacío", () => {
    const doc = crearDocumento(META);
    colocar(doc, { tipo: AUXILIAR_NC, x: 0, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }).aplicar(doc);
    expect(doc.hojas[0]!.componentes[0]!.etiqueta).toBe("");
  });

  it("con su bobina en el lote, el NC la sigue, como el NA", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("b", AUXILIAR, "K1"), comp("c", AUXILIAR_NC, "K1"));
    const lote = [comp("x", BOBINA, "K1", 0, 0), comp("y", AUXILIAR, "K1", 0, 10), comp("z", AUXILIAR_NC, "k1", 5, 10)];
    expect(Object.fromEntries(etiquetarLote(etiquetasDeTitulares(h), lote))).toEqual({ x: "K2", y: "K2", z: "K2" });
  });

  it("sin su bobina en el lote, conserva: es otro contacto del mismo contactor", () => {
    const h = hoja(comp("a", BOBINA, "K1"), comp("c", AUXILIAR_NC, "K1"));
    expect(etiquetarLote(etiquetasDeTitulares(h), [comp("x", AUXILIAR_NC, "K1")]).size).toBe(0);
  });

  it("límite conocido (aviso en T19): la rama de K1 con su NC \"K2\" de enclavamiento, sin bobina K2, duplicada queda toda en K2", () => {
    const h = hoja(comp("a", BOBINA, "K1", 0, 0), comp("b", AUXILIAR, "K1", 0, 10), comp("c", AUXILIAR_NC, "K2", 0, 20));
    const lote = h.componentes.map((c) => ({ ...c, id: `${c.id}2` }));
    const cambios = etiquetarLote(etiquetasDeTitulares(h), lote);
    // La bobina y su NA pasan a K2; el NC conserva K2 porque su bobina (K2) no está en el lote.
    // Debería quedar en K1 (enclava contra la K1 original): lo avisa T19.
    expect(Object.fromEntries(cambios)).toEqual({ a2: "K2", b2: "K2" });
    expect(lote.map((c) => cambios.get(c.id) ?? c.etiqueta)).toEqual(["K2", "K2", "K2"]);
  });

  it("\"Etiquetar los vacíos\" no lo toca", () => {
    const h = hoja(comp("b", BOBINA, "", 0, 0), comp("na", AUXILIAR, "", 0, 10), comp("nc", AUXILIAR_NC, "", 0, 20));
    expect([...etiquetarVacios(h)]).toEqual([["b", "K1"]]);
  });

  it("renombrar K1 a K5 arrastra al NC y al NA", () => {
    const h = hoja(comp("b", BOBINA, "K1"), comp("na", AUXILIAR, "K1"), comp("nc", AUXILIAR_NC, "k1"));
    expect(planRenombrarBobina(h, "b", "K5")).toEqual({
      cambios: new Map([
        ["b", "K5"],
        ["na", "K5"],
        ["nc", "K5"],
      ]),
      arrastre: true,
      motivo: null,
    });
  });

  it("renombrar solo con un NC (sin NA) también lo arrastra", () => {
    const h = hoja(comp("b", BOBINA, "K1"), comp("nc", AUXILIAR_NC, "K1"));
    expect(planRenombrarBobina(h, "b", "K5").cambios).toEqual(new Map([["b", "K5"], ["nc", "K5"]]));
  });
});

// ── Etiquetado apagado (I5d2) ──────────────────────────────────────────────

describe("vaciarLote (I5d2, D-6 A)", () => {
  it("vacía titulares con prefijo y seguidores; Fase, Neutro, desconocidos y ya vacíos, no", () => {
    const lote = [
      comp("a", BOBINA, "K1"),
      comp("b", AUXILIAR, "K1"),
      comp("c", AUXILIAR_NC, "K1"),
      comp("d", PULSADOR_NC, "S0"),
      comp("e", LAMPARA, "H1"),
      comp("f", FASE, "L"),
      comp("g", NEUTRO, "N"),
      comp("h", DESCONOCIDO, "X1"),
      comp("i", PULSADOR_NA, ""),
      comp("j", "termico.contacto_nc", "F1"),
    ];
    expect([...vaciarLote(lote)]).toEqual([
      ["a", ""],
      ["b", ""],
      ["c", ""],
      ["d", ""],
      ["e", ""],
      ["j", ""],
    ]);
  });
});

// ── Renumerar todo (I5d2) ──────────────────────────────────────────────────

/** Las hojas con las etiquetas del plan aplicadas (copia: no toca las originales). */
function aplicado(hojas: readonly Hoja[], cambios: ReadonlyMap<string, string>): Hoja[] {
  return hojas.map((h) => ({ ...h, componentes: h.componentes.map((c) => (cambios.has(c.id) ? { ...c, etiqueta: cambios.get(c.id)! } : c)) }));
}

/** Etiqueta de cada id después de renumerar. */
function trasRenumerar(...hojas: Hoja[]): Record<string, string> {
  const plan = renumerarTodo(hojas);
  expect(plan.repetida).toBeNull();
  const salida: Record<string, string> = {};
  for (const h of aplicado(hojas, plan.cambios)) for (const c of h.componentes) salida[c.id] = c.etiqueta;
  return salida;
}

describe("renumerarTodo (I5d2)", () => {
  it("cada prefijo desde su primer número y sin huecos, en orden (x, y); los contactos siguen a su bobina", () => {
    const h = hoja(
      comp("k7", BOBINA, "K7", 30, 0),
      comp("k3", BOBINA, "K3", 10, 5),
      comp("a7", AUXILIAR, "K7", 0, 0),
      comp("n3", AUXILIAR_NC, "K3", 0, 9),
      comp("p", PULSADOR_NA, "S5", 5, 0),
      comp("l", LAMPARA, "H4", 40, 0),
      comp("f", FASE, "L", 0, 0),
    );
    const plan = renumerarTodo([h]);
    expect(plan).toMatchObject({ titulares: 4, contactos: 2, repetida: null });
    expect(trasRenumerar(h)).toEqual({ k7: "K2", k3: "K1", a7: "K2", n3: "K1", p: "S1", l: "H1", f: "L" });
  });

  it("orden: hoja, después x, después y; a igualdad, el de la lista", () => {
    const h0 = hoja(comp("b", BOBINA, "K8", 10, 0), comp("a", BOBINA, "K9", 10, -5), comp("c", LAMPARA, "H5", 0, 0), comp("d", LAMPARA, "H6", 0, 0));
    const h1 = hoja(comp("e", BOBINA, "K1", -100, -100));
    expect(trasRenumerar(h0, h1)).toEqual({ a: "K1", b: "K2", c: "H1", d: "H2", e: "K3" });
  });

  it("intercambio: K2 pasa a K1 y K1 a K2, y cada contacto sigue a su bobina, no a la etiqueta", () => {
    const h = hoja(
      comp("b2", BOBINA, "K2", 10, 0),
      comp("b1", BOBINA, "K1", 20, 0),
      comp("c1", AUXILIAR, "K1", 0, 0),
      comp("c1nc", AUXILIAR_NC, "K1", 30, 0),
      comp("c2", AUXILIAR, "K2", 40, 0),
    );
    expect(trasRenumerar(h)).toEqual({ b2: "K1", b1: "K2", c1: "K2", c1nc: "K2", c2: "K1" });
  });

  it("cadena: K9 → K1, K1 → K2, K2 → K3; los contactos de K1 quedan en K2 (no siguen a K3)", () => {
    const h = hoja(
      comp("b9", BOBINA, "K9", 0, 0),
      comp("b1", BOBINA, "K1", 10, 0),
      comp("b2", BOBINA, "K2", 20, 0),
      comp("c9", AUXILIAR, "K9", 50, 0),
      comp("c1", AUXILIAR, "K1", 50, 5),
      comp("c2", AUXILIAR_NC, "K2", 50, 10),
    );
    expect(trasRenumerar(h)).toEqual({ b9: "K1", b1: "K2", b2: "K3", c9: "K1", c1: "K2", c2: "K3" });
  });

  it("ciclo K3 → K1 → K2 → K3, con los contactos en otra hoja", () => {
    const h0 = hoja(comp("b3", BOBINA, "K3", 0, 0), comp("b1", BOBINA, "K1", 10, 0), comp("b2", BOBINA, "K2", 20, 0));
    const h1 = hoja(comp("c3", AUXILIAR, "K3"), comp("c1", AUXILIAR, "K1"), comp("c2", AUXILIAR, "K2"));
    expect(trasRenumerar(h0, h1)).toEqual({ b3: "K1", b1: "K2", b2: "K3", c3: "K1", c1: "K2", c2: "K3" });
  });

  it("D-9 A: el pulsador NC desde S0; dos NC: el primero S0 y el otro el siguiente libre de S", () => {
    const h = hoja(comp("nc1", PULSADOR_NC, "S7", 0, 0), comp("na", PULSADOR_NA, "S3", 10, 0), comp("nc2", PULSADOR_NC, "S9", 20, 0), comp("na2", PULSADOR_NA, "S1", 30, 0));
    expect(trasRenumerar(h)).toEqual({ nc1: "S0", na: "S1", nc2: "S2", na2: "S3" });
    // Con el NA primero, igual sin huecos: S1, S0, S2.
    const h2 = hoja(comp("na", PULSADOR_NA, "S4", 0, 0), comp("nc1", PULSADOR_NC, "S5", 10, 0), comp("nc2", PULSADOR_NC, "S6", 20, 0));
    expect(trasRenumerar(h2)).toEqual({ na: "S1", nc1: "S0", nc2: "S2" });
    // Sin NC, las S desde 1.
    expect(trasRenumerar(hoja(comp("a", PULSADOR_NA, "S5", 0, 0), comp("b", "mando.seta", "S8", 10, 0)))).toEqual({ a: "S1", b: "S2" });
  });

  it("pulsador de doble contacto (NA y NC con la misma etiqueta): un solo número, desde S1; dos NC juntos, desde S0", () => {
    const h = hoja(
      comp("dna", PULSADOR_NA, "S5", 0, 0),
      comp("dnc", PULSADOR_NC, "S5", 5, 0),
      comp("x", PULSADOR_NA, "S2", 10, 0),
      comp("nn1", PULSADOR_NC, "S8", 20, 0),
      comp("nn2", PULSADOR_NC, "S8", 25, 0),
    );
    expect(trasRenumerar(h)).toEqual({ dna: "S1", dnc: "S1", x: "S2", nn1: "S0", nn2: "S0" });
  });

  it("R4 en error (dos bobinas K1, o una lámpara y un pulsador con la misma etiqueta): no cambia nada y dice cuál", () => {
    const dos = renumerarTodo([hoja(comp("a", BOBINA, "K5", 0, 0), comp("b", LAMPARA, "H9", 1, 0)), hoja(comp("c", BOBINA, "k5", 0, 0))]);
    expect(dos).toEqual({ cambios: new Map(), titulares: 0, contactos: 0, repetida: "K5" });
    expect(renumerarTodo([hoja(comp("b", BOBINA, "K2", 0, 0), comp("p", PULSADOR_NA, "X", 5, 0), comp("l", LAMPARA, "X", 6, 0), comp("k", BOBINA, "K2", 9, 0))]).repetida).toBe("K2");
    // Dos NA con la misma etiqueta es R4 aviso: se renumeran juntos.
    expect(trasRenumerar(hoja(comp("a", PULSADOR_NA, "S4", 0, 0), comp("b", PULSADOR_NA, "S4", 5, 0)))).toEqual({ a: "S1", b: "S1" });
  });

  it("D-10 A: el texto libre, las letras de otro prefijo (R5) y el desconocido conservan y reservan su número", () => {
    const h = hoja(
      comp("m", PULSADOR_NA, "MARCHA", 0, 0),
      comp("r5", PULSADOR_NA, "K1", 1, 0),
      comp("u", DESCONOCIDO, "K2", 2, 0),
      comp("k", BOBINA, "K7", 3, 0),
      comp("ka", BOBINA, "KA3", 4, 0),
      comp("s", PULSADOR_NA, "S4", 5, 0),
    );
    expect(trasRenumerar(h)).toEqual({ m: "MARCHA", r5: "K1", u: "K2", k: "K3", ka: "KA3", s: "S1" });
  });

  it("un contacto huérfano (R2) conserva y reserva su etiqueta: no pasa a seguir a otra bobina", () => {
    const h = hoja(comp("k1", BOBINA, "K1", 0, 0), comp("k5", BOBINA, "K5", 10, 0), comp("h", AUXILIAR, "K2", 20, 0), comp("c5", AUXILIAR, "K5", 30, 0));
    expect(trasRenumerar(h)).toEqual({ k1: "K1", k5: "K3", h: "K2", c5: "K3" });
  });

  it("contactos del térmico y del contactor principal siguen a su titular; Fase, Neutro y las vacías no se tocan", () => {
    const h = hoja(
      comp("t", "proteccion.termico", "F4", 0, 0),
      comp("fu", "proteccion.fusible", "F2", 10, 0),
      comp("t95", "termico.contacto_nc", "F4", 20, 0),
      comp("t97", "termico.contacto_na", "F4", 20, 5),
      comp("k", BOBINA, "K2", 30, 0),
      comp("kp", "contactor.principal", "K2", 40, 0),
      comp("v", LAMPARA, "", 0, 0),
      comp("vc", AUXILIAR, "", 0, 0),
      comp("l1", FASE, "L1", 0, 0),
      comp("n", NEUTRO, "N", 0, 0),
    );
    expect(trasRenumerar(h)).toEqual({ t: "F1", fu: "F2", t95: "F1", t97: "F1", k: "K1", kp: "K1", v: "", vc: "", l1: "L1", n: "N" });
  });

  it("dos veces da lo mismo que una: la segunda no cambia nada", () => {
    const h = hoja(
      comp("nc", PULSADOR_NC, "S4", 9, 0),
      comp("na", PULSADOR_NA, "S0", 0, 0),
      comp("b", BOBINA, "K3", 5, 5),
      comp("c", AUXILIAR, "K3", 1, 1),
      comp("r", PULSADOR_NA, "K1", 2, 2),
      comp("o", AUXILIAR, "K9", 3, 3),
    );
    const una = aplicado([h], renumerarTodo([h]).cambios);
    expect(renumerarTodo(una).cambios.size).toBe(0);
  });

  it("normaliza: «k1» de un archivo viejo cuenta como K1 y queda «K1»", () => {
    expect(trasRenumerar(hoja(comp("b", BOBINA, "k1", 0, 0), comp("c", AUXILIAR, "k1", 1, 0)))).toEqual({ b: "K1", c: "K1" });
  });

  it("RenumerarTodo: un paso, deshacer exacto en todas las hojas", () => {
    const doc = crearDocumento(META);
    doc.hojas = [hoja(comp("b2", BOBINA, "K2", 0, 0), comp("b1", BOBINA, "K1", 9, 0)), { nombre: "Hoja 2", componentes: [comp("c1", AUXILIAR, "K1"), comp("c2", AUXILIAR, "K2")], cables: [] }];
    const historial = new Historial(doc);
    const antes = foto(doc);
    historial.ejecutar(new RenumerarTodo(renumerarTodo(doc.hojas).cambios));
    expect(doc.hojas[1]!.componentes.map((c) => c.etiqueta)).toEqual(["K2", "K1"]);
    historial.deshacer();
    expect(foto(doc)).toEqual(antes);
    expect(historial.puedeDeshacer).toBe(false);
  });
});

// T53 (ajuste 2): el final conmutado es un titular S, como los finales NA y
// NC: comparte su numeración y «Renumerar todo» lo incluye.
describe("final de carrera conmutado (T53)", () => {
  const CONMUTADO = "mando.final_conmutado";
  const FINAL_NA = "mando.final_na";
  const FINAL_NC = "mando.final_nc";

  it("se etiqueta S, desde 1, y comparte la numeración con los finales NA y NC", () => {
    const def = buscarSimbolo(CONMUTADO);
    expect([esTitular(def), prefijoDe(def), primerNumeroDe(def)]).toEqual([true, "S", 1]);
    const h = hoja(comp("na", FINAL_NA, "S1"), comp("nc", FINAL_NC, "S2"));
    expect([...etiquetarLote(etiquetasDeTitulares(h), [comp("c", CONMUTADO, "S1")])]).toEqual([["c", "S3"]]);
    expect(etiquetasDeTitulares(hoja(comp("c", CONMUTADO, "S4")))).toEqual(new Set(["S4"]));
  });

  it("«Renumerar todo» lo numera con los finales NA y NC, en orden (x, y)", () => {
    const h = hoja(comp("nc", FINAL_NC, "S9", 20, 0), comp("c", CONMUTADO, "S7", 10, 0), comp("na", FINAL_NA, "S5", 30, 0));
    expect(renumerarTodo([h])).toMatchObject({ titulares: 3, repetida: null });
    expect(trasRenumerar(h)).toEqual({ c: "S1", nc: "S2", na: "S3" });
  });
});
