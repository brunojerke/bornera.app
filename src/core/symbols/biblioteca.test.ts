// Test de bornes de cada símbolo de la biblioteca.
import { describe, expect, it } from "vitest";
import {
  BOBINA_CONTACTOR,
  buscarSimbolo,
  CONTACTO_AUXILIAR_NA,
  CONTACTO_AUXILIAR_NC,
  CONTACTOR_PRINCIPAL,
  DIFERENCIAL_BIPOLAR,
  DIFERENCIAL_TETRAPOLAR,
  DIFERENCIAL_TRIPOLAR,
  discontinua,
  ELECTROVALVULA_BIESTABLE,
  ELECTROVALVULA_MONOESTABLE,
  FASE,
  FINAL_NA,
  FINAL_NC,
  FUENTE_CONMUTADA,
  FUENTE_CONTINUA,
  FUENTE_TRIFASICA,
  FUENTE_TRIFASICA_N,
  FUENTE_VARIABLE,
  BOCINA,
  FUSIBLE,
  FUSIBLE_TRIPOLAR,
  GUARDAMOTOR,
  LAMPARA,
  MOTOR_CONTINUA,
  RELE_NA,
  RELE_NC,
  FINAL_CONMUTADO,
  CONTACTO_KT_CONEXION,
  CONTACTO_KT_DESCONEXION,
  MOTOR_ESTRELLA_TRIANGULO,
  MOTOR_TRIFASICO,
  NEUTRO,
  PRESOSTATO_NA,
  PRESOSTATO_NC,
  PULSADOR_NA,
  PULSADOR_NC,
  SECCIONADOR,
  SENSOR_CAPACITIVO,
  SENSOR_FOTOELECTRICO,
  SENSOR_INDUCTIVO,
  SELECTOR,
  SETA,
  SIMBOLOS,
  TERMICO,
  TERMICO_NA,
  TERMICO_NC,
  TERMOSTATO_NA,
  TERMOSTATO_NC,
  TERMOMAGNETICA_BIPOLAR,
  TERMOMAGNETICA_TETRAPOLAR,
  TERMOMAGNETICA_TRIPOLAR,
  TERMOMAGNETICA_UNIPOLAR,
  TIERRA,
  TRAFO_MONOFASICO,
  TRAFO_TRIFASICO,
  VARIAC,
} from "./biblioteca";
import { cargasDe, esFuente, esSeguidor, nombraRed, polosDe, type DefinicionSimbolo, type Primitiva, type Rotacion } from "./tipos";
import { transformarBornes } from "./transformar";
import { validarDefinicion } from "./validar";

const ROTACIONES: Rotacion[] = [0, 90, 180, 270];

/** Bornes esperados de los símbolos de dos bornes: [arriba, abajo], siempre en (0, −2) y (0, 2). */
const ESPERADOS: [DefinicionSimbolo, string, string][] = [
  [PULSADOR_NA, "13", "14"],
  [PULSADOR_NC, "11", "12"],
  [BOBINA_CONTACTOR, "A1", "A2"],
  [CONTACTO_AUXILIAR_NA, "13", "14"],
  [CONTACTO_AUXILIAR_NC, "21", "22"],
  [LAMPARA, "X1", "X2"],
  // Mando (T36).
  [SELECTOR, "13", "14"],
  [SETA, "11", "12"],
  [FINAL_NA, "13", "14"],
  [FINAL_NC, "11", "12"],
  [TERMICO_NC, "95", "96"],
  [TERMICO_NA, "97", "98"],
  [FUSIBLE, "1", "2"],
  [BOCINA, "X1", "X2"],
];

/** Extremos de una primitiva, para ver si cae dentro de la caja. */
function extremos(p: Primitiva): [number, number][] {
  switch (p.forma) {
    case "linea":
      return [
        [p.x1, p.y1],
        [p.x2, p.y2],
      ];
    case "arco":
    case "circulo":
      return [
        [p.cx - p.r, p.cy - p.r],
        [p.cx + p.r, p.cy + p.r],
      ];
    case "rectangulo":
      return [
        [p.x, p.y],
        [p.x + p.ancho, p.y + p.alto],
      ];
    case "texto":
      return [[p.x, p.y]];
  }
}

describe("biblioteca de símbolos", () => {
  it("tiene los 58 símbolos (T55), con tipos únicos", () => {
    expect(SIMBOLOS).toHaveLength(58);
    expect(new Set(SIMBOLOS.map((s) => s.tipo)).size).toBe(SIMBOLOS.length);
  });

  it("los tipos no llevan ñ, tildes ni mayúsculas", () => {
    for (const s of SIMBOLOS) expect(s.tipo).toMatch(/^[a-z_]+\.[a-z_]+$/);
  });

  it("busca por tipo", () => {
    expect(buscarSimbolo("contactor.bobina")).toBe(BOBINA_CONTACTOR);
    expect(buscarSimbolo("no.existe")).toBeUndefined();
  });

  it.each(SIMBOLOS.map((s) => [s.tipo, s] as const))("%s es una definición válida", (_, s) => {
    expect(validarDefinicion(s)).toEqual([]);
  });

  it.each(ESPERADOS.map(([s, a, b]) => [s.tipo, s, a, b] as const))(
    "%s tiene los bornes %s (arriba) y %s (abajo)",
    (_, s, arriba, abajo) => {
      expect(s.bornes).toEqual([
        { nombre: arriba, x: 0, y: -2, direccion: "arriba" },
        { nombre: abajo, x: 0, y: 2, direccion: "abajo" },
      ]);
    },
  );

  it.each(SIMBOLOS.map((s) => [s.tipo, s] as const))("%s se dibuja dentro de su caja", (_, s) => {
    const { ancho, alto } = s.tamano;
    for (const p of s.primitivas) {
      for (const [x, y] of extremos(p)) {
        expect(Math.abs(x)).toBeLessThanOrEqual(ancho / 2 + 1e-9);
        expect(Math.abs(y)).toBeLessThanOrEqual(alto / 2 + 1e-9);
      }
    }
  });

  it.each(SIMBOLOS.map((s) => [s.tipo, s] as const))(
    "%s llega con una línea hasta cada borne",
    (_, s) => {
      for (const b of s.bornes) {
        const toca = s.primitivas.some(
          (p) => p.forma === "linea" && ((p.x1 === b.x && p.y1 === b.y) || (p.x2 === b.x && p.y2 === b.y)),
        );
        expect(toca, `borne ${b.nombre}`).toBe(true);
      }
    },
  );

  it.each(SIMBOLOS.map((s) => [s.tipo, s] as const))(
    "%s queda en la grilla en las 4 rotaciones, espejado o no",
    (_, s) => {
      for (const rotacion of ROTACIONES) {
        for (const espejado of [false, true]) {
          for (const b of transformarBornes(s.bornes, { rotacion, espejado })) {
            expect(Number.isInteger(b.x) && Number.isInteger(b.y)).toBe(true);
          }
        }
      }
    },
  );

  it("pulsadores accionados a mano; los auxiliares, por la bobina", () => {
    expect(PULSADOR_NA).toMatchObject({ elemento: "contacto_na", accionamiento: "manual_momentaneo" });
    expect(PULSADOR_NC).toMatchObject({ elemento: "contacto_nc", accionamiento: "manual_momentaneo" });
    expect(CONTACTO_AUXILIAR_NA).toMatchObject({ elemento: "contacto_na", accionamiento: "bobina" });
    expect(CONTACTO_AUXILIAR_NC).toMatchObject({ elemento: "contacto_nc", accionamiento: "bobina" });
    expect(BOBINA_CONTACTOR.elemento).toBe("bobina");
    expect(LAMPARA).toMatchObject({ elemento: "carga", subgrupo: "senalizacion" });
  });
});

describe("contactos accionados (T33, D9-B)", () => {
  const CONTACTOS = [
    PULSADOR_NA,
    PULSADOR_NC,
    CONTACTO_AUXILIAR_NA,
    CONTACTO_AUXILIAR_NC,
    CONTACTOR_PRINCIPAL,
    SELECTOR,
    SETA,
    FINAL_NA,
    FINAL_NC,
    TERMICO_NC,
    TERMICO_NA,
    RELE_NA,
    RELE_NC,
  ];
  /** Las protecciones de cuchilla, cerradas en Simular (T36, D20-B); el fusible y el térmico se ven igual. */
  const CERRADAS = [
    TERMOMAGNETICA_UNIPOLAR,
    TERMOMAGNETICA_BIPOLAR,
    TERMOMAGNETICA_TRIPOLAR,
    TERMOMAGNETICA_TETRAPOLAR,
    DIFERENCIAL_BIPOLAR,
    DIFERENCIAL_TETRAPOLAR,
    GUARDAMOTOR,
    SECCIONADOR,
    DIFERENCIAL_TRIPOLAR,
  ];
  /** T40: sensores, presostato y termostato (contactos) y las electroválvulas (la válvula corrida, D-B12 A). */
  const DE_T40 = [
    SENSOR_INDUCTIVO,
    SENSOR_CAPACITIVO,
    SENSOR_FOTOELECTRICO,
    PRESOSTATO_NA,
    PRESOSTATO_NC,
    TERMOSTATO_NA,
    TERMOSTATO_NC,
    ELECTROVALVULA_MONOESTABLE,
    ELECTROVALVULA_BIESTABLE,
  ];
  /** La cuchilla: la línea que sale de la bisagra (0, 1) hacia arriba. */
  const cuchilla = (ps: readonly Primitiva[]) => ps.find((p) => p.forma === "linea" && p.x1 === 0 && p.y1 === 1 && p.y2 < 1);

  it("los 13 contactos (T46: 11-14 y 11-12), las 9 protecciones de cuchilla (T36, D20-B; T40 el diferencial 3P) y los 9 de T40, el conmutado (T53) y los 15-16-18 del KT (T55) tienen dibujo accionado; los demás símbolos no", () => {
    const conmutados = [FINAL_CONMUTADO, CONTACTO_KT_CONEXION, CONTACTO_KT_DESCONEXION];
    for (const s of SIMBOLOS) expect(s.primitivasAccionado !== undefined, s.tipo).toBe(CONTACTOS.includes(s) || CERRADAS.includes(s) || DE_T40.includes(s) || conmutados.includes(s));
  });

  it.each(CONTACTOS.map((s) => [s.tipo, s] as const))("%s accionado: dentro de su caja, sin textos y con una línea hasta cada borne", (_, s) => {
    const a = s.primitivasAccionado!;
    const { ancho, alto } = s.tamano;
    for (const p of a) {
      expect(p.forma).not.toBe("texto");
      for (const [x, y] of extremos(p)) {
        expect(Math.abs(x)).toBeLessThanOrEqual(ancho / 2 + 1e-9);
        expect(Math.abs(y)).toBeLessThanOrEqual(alto / 2 + 1e-9);
      }
    }
    for (const b of s.bornes) {
      expect(a.some((p) => p.forma === "linea" && ((p.x1 === b.x && p.y1 === b.y) || (p.x2 === b.x && p.y2 === b.y))), b.nombre).toBe(true);
    }
  });

  it.each([PULSADOR_NA, CONTACTO_AUXILIAR_NA, CONTACTOR_PRINCIPAL, SELECTOR, FINAL_NA, TERMICO_NA, RELE_NA].map((s) => [s.tipo, s] as const))("%s accionado está cerrado: la cuchilla llega al contacto fijo de arriba", (_, s) => {
    expect(cuchilla(s.primitivasAccionado!)).toMatchObject({ x2: 0, y2: -1 });
    expect(cuchilla(s.primitivas)).not.toMatchObject({ x2: 0, y2: -1 });
  });

  it.each([PULSADOR_NC, CONTACTO_AUXILIAR_NC, SETA, FINAL_NC, TERMICO_NC, RELE_NC].map((s) => [s.tipo, s] as const))("%s accionado está abierto: la cuchilla se aparta del tope", (_, s) => {
    const reposo = cuchilla(s.primitivas) as Extract<Primitiva, { forma: "linea" }>;
    const accionada = cuchilla(s.primitivasAccionado!) as Extract<Primitiva, { forma: "linea" }>;
    // En reposo cruza el tope (x de 0 a 0,9 en y = −1); accionada queda a la izquierda.
    expect(reposo.x2).toBeGreaterThan(0);
    expect(accionada.x2).toBeLessThan(0);
    expect(s.primitivasAccionado).toContainEqual({ forma: "linea", x1: 0, y1: -1, x2: 0.9, y2: -1 });
  });

  it("el pulsador accionado deja el accionador donde está y los trazos llegan a la cuchilla", () => {
    for (const s of [PULSADOR_NA, PULSADOR_NC]) {
      const corchete = (ps: readonly Primitiva[]) => ps.filter((p) => p.forma === "linea" && p.x1 === -1.75);
      expect(corchete(s.primitivasAccionado!)).toEqual(corchete(s.primitivas));
      const c = cuchilla(s.primitivasAccionado!) as Extract<Primitiva, { forma: "linea" }>;
      const xEnCero = (c.x2 * 1) / (1 - c.y2);
      const trazos = s.primitivasAccionado!.filter((p) => p.forma === "linea" && p.y1 === 0 && p.y2 === 0);
      expect(Math.max(...trazos.map((p) => (p as Extract<Primitiva, { forma: "linea" }>).x1))).toBeCloseTo(xEnCero, 9);
    }
  });

  it("los de mando (T36) dejan su accionamiento donde está y los trazos llegan a la cuchilla", () => {
    for (const s of [SELECTOR, SETA, FINAL_NA, FINAL_NC, TERMICO_NC, TERMICO_NA]) {
      // El accionamiento: todo lo que no es línea, más las líneas a la izquierda de x = −1 fuera de y = 0.
      const cabeza = (ps: readonly Primitiva[]) =>
        ps.filter((p) => (p.forma === "linea" ? !(p.y1 === 0 && p.y2 === 0) && Math.max(p.x1, p.x2) < -1 : true));
      expect(cabeza(s.primitivasAccionado!), s.tipo).toEqual(cabeza(s.primitivas));
      expect(cabeza(s.primitivas).length, s.tipo).toBeGreaterThan(0);
      const c = cuchilla(s.primitivasAccionado!) as Extract<Primitiva, { forma: "linea" }>;
      const xEnCero = (c.x2 * 1) / (1 - c.y2);
      const trazos = s.primitivasAccionado!.filter((p) => p.forma === "linea" && p.y1 === 0 && p.y2 === 0);
      expect(Math.max(...trazos.map((p) => (p as Extract<Primitiva, { forma: "linea" }>).x1)), s.tipo).toBeCloseTo(xEnCero, 9);
    }
  });
});

describe("etiquetado: fuente, seguidor o prefijo (T17)", () => {
  it.each(SIMBOLOS.map((s) => [s.tipo, s] as const))("%s es fuente, seguidor o tiene prefijo, y no dos a la vez", (_, s) => {
    const clases = [esFuente(s), esSeguidor(s), s.prefijoEtiqueta !== undefined].filter(Boolean);
    expect(clases).toHaveLength(1);
  });

  it("K en la bobina, S en los dos pulsadores, H en la lámpara; Q, F y M en potencia (T35, D9-A); G y T (T39); B e Y (T40); F en los relés (T46)", () => {
    expect(SIMBOLOS.filter((s) => s.prefijoEtiqueta !== undefined).map((s) => [s.tipo, s.prefijoEtiqueta])).toEqual([
      ["pulsador.na", "S"],
      ["pulsador.nc", "S"],
      ["contactor.bobina", "K"],
      ["senalizacion.lampara", "H"],
      ["proteccion.termomagnetica_unipolar", "Q"],
      ["proteccion.termomagnetica_bipolar", "Q"],
      ["proteccion.termomagnetica_tripolar", "Q"],
      ["proteccion.termomagnetica_tetrapolar", "Q"],
      ["proteccion.diferencial_bipolar", "Q"],
      ["proteccion.diferencial_tetrapolar", "Q"],
      ["proteccion.guardamotor", "Q"],
      ["maniobra.seccionador", "Q"],
      ["proteccion.fusible_tripolar", "F"],
      ["proteccion.termico", "F"],
      ["motor.trifasico", "M"],
      ["motor.estrella_triangulo", "M"],
      ["mando.selector", "S"],
      ["mando.seta", "S"],
      ["mando.final_na", "S"],
      ["mando.final_nc", "S"],
      ["proteccion.fusible", "F"],
      ["senalizacion.bocina", "H"],
      ["fuente.continua", "G"],
      ["fuente.variable", "G"],
      ["fuente.conmutada", "G"],
      ["transformador.monofasico", "T"],
      ["transformador.trifasico", "T"],
      ["transformador.variac", "T"],
      ["proteccion.diferencial_tripolar", "Q"],
      ["sensor.inductivo", "B"],
      ["sensor.capacitivo", "B"],
      ["sensor.fotoelectrico", "B"],
      ["sensor.presostato_na", "B"],
      ["sensor.presostato_nc", "B"],
      ["sensor.termostato_na", "B"],
      ["sensor.termostato_nc", "B"],
      ["valvula.monoestable", "Y"],
      ["valvula.biestable", "Y"],
      ["motor.continua", "M"],
      ["rele.fases", "F"],
      ["proteccion.sobrecorriente", "F"],
      ["mando.final_conmutado", "S"],
      ["kt.bobina_conexion", "KT"],
      ["kt.bobina_desconexion", "KT"],
    ]);
  });

  it("solo el pulsador NC empieza en 0 (S0, la parada); los demás, en 1 (T27)", () => {
    expect(SIMBOLOS.filter((s) => s.primerNumero !== undefined).map((s) => [s.tipo, s.primerNumero])).toEqual([["pulsador.nc", 0]]);
  });

  it("fase, neutro, trifásicas y tierra son fuentes; los auxiliares y los principales, los seguidores (los pulsadores, a mano, se numeran)", () => {
    expect(SIMBOLOS.filter(esFuente)).toEqual([FASE, NEUTRO, FUENTE_TRIFASICA, FUENTE_TRIFASICA_N, TIERRA]);
    expect(SIMBOLOS.filter(esSeguidor)).toEqual([CONTACTO_AUXILIAR_NA, CONTACTO_AUXILIAR_NC, CONTACTOR_PRINCIPAL, TERMICO_NC, TERMICO_NA, RELE_NA, RELE_NC, CONTACTO_KT_CONEXION, CONTACTO_KT_DESCONEXION]);
  });

  it("solo fase, neutro y tierra nombran la red con su etiqueta (T34, D1-A; T35)", () => {
    expect(SIMBOLOS.filter((s) => nombraRed(s))).toEqual([FASE, NEUTRO, TIERRA]);
    expect(nombraRed(undefined)).toBe(false);
  });
});

describe("contacto auxiliar NC (T17b)", () => {
  it("es contactor.auxiliar_nc, va en Mando justo después del NA y entra sin prefijo", () => {
    expect(CONTACTO_AUXILIAR_NC).toMatchObject({ tipo: "contactor.auxiliar_nc", nombre: "Contacto auxiliar NC", subgrupo: "contactos" });
    expect(CONTACTO_AUXILIAR_NC.prefijoEtiqueta).toBeUndefined();
    expect(CONTACTO_AUXILIAR_NC.etiquetaInicial).toBeUndefined();
    expect(buscarSimbolo("contactor.auxiliar_nc")).toBe(CONTACTO_AUXILIAR_NC);
    const i = SIMBOLOS.indexOf(CONTACTO_AUXILIAR_NA);
    expect(SIMBOLOS[i + 1]).toBe(CONTACTO_AUXILIAR_NC);
  });

  it("la caja es la del NA (2×4) y los nombres van a la izquierda: el tope está a la derecha", () => {
    expect(CONTACTO_AUXILIAR_NC.tamano).toEqual(CONTACTO_AUXILIAR_NA.tamano);
    expect(CONTACTO_AUXILIAR_NC.ladoNombresBornes).toBe("izquierda");
    expect(CONTACTO_AUXILIAR_NC.primitivas.some((p) => p.forma === "linea" && p.y1 === -1 && p.y2 === -1 && p.x2 > 0)).toBe(true);
  });

  it("21 y 22 en (0, ∓2) quedan en enteros en las 4 rotaciones, espejado o no, y siempre a 4 de distancia", () => {
    for (const rotacion of ROTACIONES) {
      for (const espejado of [false, true]) {
        const [a, b] = transformarBornes(CONTACTO_AUXILIAR_NC.bornes, { rotacion, espejado });
        expect([a!.nombre, b!.nombre]).toEqual(["21", "22"]);
        for (const p of [a!, b!]) expect(Number.isInteger(p.x) && Number.isInteger(p.y)).toBe(true);
        expect(Math.abs(a!.x - b!.x) + Math.abs(a!.y - b!.y)).toBe(4);
      }
    }
  });
});

describe("alimentaciones: fase y neutro", () => {
  it("la fase tiene un solo borne L, que sale hacia abajo", () => {
    expect(FASE.bornes).toEqual([{ nombre: "L", x: 0, y: 1, direccion: "abajo" }]);
  });

  it("el neutro tiene un solo borne N, que sale hacia abajo, como la fase", () => {
    expect(NEUTRO.bornes).toEqual([{ nombre: "N", x: 0, y: 1, direccion: "abajo" }]);
  });

  it.each([FASE, NEUTRO])("%# se dibuja como un círculo con una senoide y un tramo hasta el borne", (s) => {
    const circulos = s.primitivas.filter((p) => p.forma === "circulo");
    expect(circulos).toHaveLength(1);
    const c = circulos[0]!;
    // Pegado al borde de arriba de la caja.
    expect(c.cy - c.r).toBeCloseTo(-1);
    const lineas = s.primitivas.filter((p) => p.forma === "linea");
    // Tramo vertical del fondo del círculo al borne (0, 1).
    expect(lineas).toContainEqual({ forma: "linea", x1: 0, y1: c.cy + c.r, x2: 0, y2: 1 });
    // La senoide: el resto de las líneas, encadenadas y adentro del círculo.
    const seno = lineas.filter((l) => !(l.x1 === 0 && l.x2 === 0));
    expect(seno.length).toBeGreaterThanOrEqual(8);
    for (let i = 1; i < seno.length; i++) {
      expect(seno[i]!.x1).toBeCloseTo(seno[i - 1]!.x2);
      expect(seno[i]!.y1).toBeCloseTo(seno[i - 1]!.y2);
    }
    for (const l of seno) {
      for (const [x, y] of [[l.x1, l.y1], [l.x2, l.y2]] as const) {
        expect(Math.hypot(x - c.cx, y - c.cy)).toBeLessThan(c.r);
      }
    }
    // Un período completo: empieza y termina a la altura del centro, y sube primero.
    expect(seno[0]!.y1).toBeCloseTo(c.cy);
    expect(seno.at(-1)!.y2).toBeCloseTo(c.cy);
    expect(Math.min(...seno.map((l) => l.y2))).toBeLessThan(c.cy);
  });

  it.each([
    [FASE, "L"],
    [NEUTRO, "N"],
  ] as const)("%# es una fuente, va en Fuentes y se coloca con la etiqueta %s", (s, etiqueta) => {
    expect(s).toMatchObject({ elemento: "fuente", subgrupo: "alimentacion", etiquetaInicial: etiqueta });
    // Su nombre visible es la etiqueta: el del borne no se dibuja.
    expect(s.mostrarNombresBornes).toBe(false);
  });

  it("son los primeros de la biblioteca", () => {
    expect(SIMBOLOS.slice(0, 2)).toEqual([FASE, NEUTRO]);
  });

  it("los demás símbolos, salvo la tierra (T35), dibujan los nombres de sus bornes", () => {
    for (const s of SIMBOLOS.slice(2)) if (s !== TIERRA) expect(s.mostrarNombresBornes, s.tipo).toBeUndefined();
    expect(TIERRA.mostrarNombresBornes).toBe(false);
  });
});

describe("fuente trifásica (T34)", () => {
  it("L1, L2 y L3 abajo (y = 2), en x −2, 0 y 2, en Fuentes, sin etiqueta inicial ni prefijo", () => {
    expect(FUENTE_TRIFASICA.bornes).toEqual([
      { nombre: "L1", x: -2, y: 2, direccion: "abajo" },
      { nombre: "L2", x: 0, y: 2, direccion: "abajo" },
      { nombre: "L3", x: 2, y: 2, direccion: "abajo" },
    ]);
    expect(FUENTE_TRIFASICA).toMatchObject({ tipo: "fuente.trifasica", elemento: "fuente", subgrupo: "fuentes", tamano: { ancho: 6, alto: 4 } });
    expect(FUENTE_TRIFASICA.etiquetaInicial).toBeUndefined();
    expect(FUENTE_TRIFASICA.prefijoEtiqueta).toBeUndefined();
    expect(buscarSimbolo("fuente.trifasica")).toBe(FUENTE_TRIFASICA);
  });

  it("dibuja los nombres de sus bornes y no tiene polos", () => {
    expect(FUENTE_TRIFASICA.mostrarNombresBornes).toBeUndefined();
    expect(polosDe(FUENTE_TRIFASICA)).toEqual([]);
  });
});

describe("contactos principales (T34)", () => {
  it("1, 3, 5 arriba y 2, 4, 6 abajo, un polo cada 2 unidades", () => {
    expect(CONTACTOR_PRINCIPAL.bornes).toEqual([
      { nombre: "1", x: -2, y: -2, direccion: "arriba" },
      { nombre: "2", x: -2, y: 2, direccion: "abajo" },
      { nombre: "3", x: 0, y: -2, direccion: "arriba" },
      { nombre: "4", x: 0, y: 2, direccion: "abajo" },
      { nombre: "5", x: 2, y: -2, direccion: "arriba" },
      { nombre: "6", x: 2, y: 2, direccion: "abajo" },
    ]);
  });

  it("tres polos NA que siguen a la bobina, en Potencia, sin prefijo", () => {
    expect(CONTACTOR_PRINCIPAL).toMatchObject({ tipo: "contactor.principal", elemento: "contacto_na", accionamiento: "bobina", subgrupo: "maniobra" });
    expect(polosDe(CONTACTOR_PRINCIPAL)).toEqual([
      ["1", "2"],
      ["3", "4"],
      ["5", "6"],
    ]);
    expect(CONTACTOR_PRINCIPAL.prefijoEtiqueta).toBeUndefined();
  });

  it("cada polo queda vertical y a 4 de distancia en las 4 rotaciones, espejado o no", () => {
    for (const rotacion of ROTACIONES) {
      for (const espejado of [false, true]) {
        const t = new Map(transformarBornes(CONTACTOR_PRINCIPAL.bornes, { rotacion, espejado }).map((b) => [b.nombre, b]));
        for (const [a, b] of polosDe(CONTACTOR_PRINCIPAL)) {
          const pa = t.get(a)!;
          const pb = t.get(b)!;
          expect(Math.abs(pa.x - pb.x) + Math.abs(pa.y - pb.y)).toBe(4);
        }
      }
    }
  });

  it("los contactos de 2 bornes son un polo: sus dos bornes", () => {
    expect(polosDe(CONTACTO_AUXILIAR_NA)).toEqual([["13", "14"]]);
    expect(polosDe(PULSADOR_NC)).toEqual([["11", "12"]]);
    expect(polosDe(BOBINA_CONTACTOR)).toEqual([]);
    expect(polosDe(LAMPARA)).toEqual([]);
  });
});

describe("discontinua", () => {
  it("arma trazos que empiezan y terminan en los extremos", () => {
    const trazos = discontinua(0, 0, -1.3, 0);
    expect(trazos[0]).toMatchObject({ x1: 0, y1: 0 });
    expect(trazos.at(-1)).toMatchObject({ x2: -1.3, y2: 0 });
    for (const t of trazos) expect(Math.abs(t.x2 - t.x1)).toBeLessThanOrEqual(0.25 + 1e-9);
  });

  it("no devuelve nada para un largo cero", () => {
    expect(discontinua(1, 1, 1, 1)).toEqual([]);
  });
});

describe("nombres de borne de las fuentes de varios bornes (T34)", () => {
  it("ya están normalizados: la netlist y redes() los usan tal cual como nombre de red", () => {
    for (const s of SIMBOLOS.filter((d) => d.elemento === "fuente" && d.bornes.length > 1)) {
      for (const b of s.bornes) expect(b.nombre, `${s.tipo} ${b.nombre}`).toBe(b.nombre.trim().toUpperCase());
    }
  });

  it("polosDe no arma arreglos nuevos en cada llamada", () => {
    expect(polosDe(CONTACTO_AUXILIAR_NA)).toBe(polosDe(CONTACTO_AUXILIAR_NA));
    expect(polosDe(LAMPARA)).toBe(polosDe(BOBINA_CONTACTOR));
    expect(polosDe(CONTACTOR_PRINCIPAL)).toBe(CONTACTOR_PRINCIPAL.polos);
  });
});

// ── Potencia (T35) ─────────────────────────────────────────────────────────

/** Bornes 1, 3, 5… arriba (y = −alto/2) y 2, 4, 6… abajo (y = alto/2), uno por polo en `xs`. */
const numerados = (xs: number[], alto: number) =>
  xs.flatMap((x, i) => [
    { nombre: `${2 * i + 1}`, x, y: -alto / 2, direccion: "arriba" },
    { nombre: `${2 * i + 2}`, x, y: alto / 2, direccion: "abajo" },
  ]);
const polos = (n: number) => Array.from({ length: n }, (_, i) => [`${2 * i + 1}`, `${2 * i + 2}`]);
/** Lo eléctrico de los bornes (nombre, posición y salida), sin lo que es solo dibujo (`ladoNombre`, `nombreAdentro`). */
const electricos = (s: DefinicionSimbolo) => s.bornes.map(({ nombre, x, y, direccion }) => ({ nombre, x, y, direccion }));
/** Los que llevan la cruz de automático: los nombres de arriba entran 0,3 (T41). */
const CON_CRUZ: readonly DefinicionSimbolo[] = [TERMOMAGNETICA_UNIPOLAR, TERMOMAGNETICA_BIPOLAR, TERMOMAGNETICA_TRIPOLAR, TERMOMAGNETICA_TETRAPOLAR, GUARDAMOTOR];

/** Los de polos numerados: definición, x de sus polos, caja (ancho, alto) y prefijo. Los diferenciales miden 6 de alto: el toroide va abajo. */
const NUMERADOS: [DefinicionSimbolo, number[], number, number, string][] = [
  [TERMOMAGNETICA_UNIPOLAR, [0], 2, 4, "Q"],
  [TERMOMAGNETICA_BIPOLAR, [-1, 1], 4, 4, "Q"],
  [TERMOMAGNETICA_TRIPOLAR, [-2, 0, 2], 6, 4, "Q"],
  [TERMOMAGNETICA_TETRAPOLAR, [-3, -1, 1, 3], 8, 4, "Q"],
  [DIFERENCIAL_BIPOLAR, [-1, 1], 6, 6, "Q"],
  [DIFERENCIAL_TETRAPOLAR, [-3, -1, 1, 3], 10, 6, "Q"],
  [GUARDAMOTOR, [-2, 0, 2], 8, 4, "Q"],
  [SECCIONADOR, [-2, 0, 2], 6, 4, "Q"],
  [FUSIBLE_TRIPOLAR, [-2, 0, 2], 6, 4, "F"],
  [TERMICO, [-2, 0, 2], 6, 4, "F"],
];

/** Los que llevan la «N» del polo de neutro (D8-A), con la x de ese polo. */
const CON_NEUTRO: [DefinicionSimbolo, number][] = [
  [TERMOMAGNETICA_TETRAPOLAR, 3],
  [DIFERENCIAL_TETRAPOLAR, 3],
  [DIFERENCIAL_BIPOLAR, 1],
];

describe("protecciones y seccionador (T35, D13-A)", () => {
  it.each(NUMERADOS.map(([s, xs, ancho, alto, prefijo]) => [s.tipo, s, xs, ancho, alto, prefijo] as const))(
    "%s: bornes 1-2, 3-4… en sus polos, protección en Potencia con prefijo",
    (_, s, xs, ancho, alto, prefijo) => {
      expect(electricos(s)).toEqual(numerados(xs, alto));
      // Solo dibujo (T41): con la cruz, los nombres de arriba entran 0,3; ningún otro campo.
      const conCruz = CON_CRUZ.includes(s);
      expect(s.bornes.map((b) => b.nombreAdentro)).toEqual(s.bornes.map((b) => (conCruz && b.direccion === "arriba" ? 0.3 : undefined)));
      expect(s.bornes.every((b) => b.ladoNombre === undefined)).toBe(true);
      expect(polosDe(s)).toEqual(polos(xs.length));
      expect(s).toMatchObject({ elemento: "proteccion", subgrupo: s === SECCIONADOR ? "maniobra" : "proteccion", prefijoEtiqueta: prefijo, tamano: { ancho, alto } });
      expect(s.accionamiento).toBeUndefined();
    },
  );

  it.each(NUMERADOS.map(([s, xs]) => [s.tipo, s, xs] as const))(
    "%s accionado (T36, D20-B): cada cuchilla cerrada y los mismos textos; el fusible y el térmico no tienen",
    (_, s, xs) => {
      if (s === FUSIBLE_TRIPOLAR || s === TERMICO) return expect(s.primitivasAccionado).toBeUndefined();
      const a = s.primitivasAccionado!;
      const textos = (ps: readonly Primitiva[]) => ps.filter((p) => p.forma === "texto");
      expect(textos(a)).toEqual(textos(s.primitivas));
      // Cada polo, la cuchilla vertical hasta su contacto fijo de arriba (corrida 1 hacia arriba en el diferencial).
      const dy = s === DIFERENCIAL_BIPOLAR || s === DIFERENCIAL_TETRAPOLAR ? -1 : 0;
      for (const x of xs) {
        const cerrada = { forma: "linea", x1: x, y1: 1 + dy, x2: x, y2: -1 + dy };
        expect(a, `${s.tipo} ${x}`).toContainEqual(cerrada);
        expect(s.primitivas, `${s.tipo} ${x}`).not.toContainEqual(cerrada);
      }
    },
  );

  it("la unipolar no necesita `polos`: sus dos bornes son el polo", () => {
    expect(TERMOMAGNETICA_UNIPOLAR.polos).toBeUndefined();
    expect(polosDe(TERMOMAGNETICA_UNIPOLAR)).toBe(polosDe(TERMOMAGNETICA_UNIPOLAR));
  });

  it("el polo N lleva su «N» dibujada (D8-A): 7-8 en las tetrapolares, 3-4 en el diferencial bipolar; las demás no", () => {
    const n = (s: DefinicionSimbolo) => s.primitivas.filter((p): p is Extract<Primitiva, { forma: "texto" }> => p.forma === "texto" && p.texto === "N");
    for (const [s, x] of CON_NEUTRO) {
      expect(n(s), s.tipo).toHaveLength(1);
      // A la derecha del conductor del último polo, entre sus dos bornes.
      expect(n(s)[0]!.x, s.tipo).toBeGreaterThan(x);
      expect(Math.abs(n(s)[0]!.y), s.tipo).toBeLessThan(s.tamano.alto / 2);
    }
    const conN = new Set(CON_NEUTRO.map(([s]) => s));
    for (const [s] of NUMERADOS) if (!conN.has(s)) expect(n(s), s.tipo).toEqual([]);
  });

  it("cada polo queda vertical y a su alto de distancia en las 4 rotaciones, espejado o no", () => {
    for (const [s, , , alto] of NUMERADOS) {
      for (const rotacion of ROTACIONES) {
        for (const espejado of [false, true]) {
          const t = new Map(transformarBornes(s.bornes, { rotacion, espejado }).map((b) => [b.nombre, b]));
          for (const [a, b] of polosDe(s)) expect(Math.abs(t.get(a)!.x - t.get(b)!.x) + Math.abs(t.get(a)!.y - t.get(b)!.y), s.tipo).toBe(alto);
        }
      }
    }
  });
});

describe("motores (T35, D14-A)", () => {
  it("trifásico: U, V y W arriba en x −2, 0 y 2; carga con prefijo M", () => {
    expect(MOTOR_TRIFASICO.bornes).toEqual([
      { nombre: "U", x: -2, y: -2, direccion: "arriba" },
      { nombre: "V", x: 0, y: -2, direccion: "arriba" },
      // El nombre de la W, a la derecha (T41): a la izquierda tocaba la diagonal. Solo dibujo.
      { nombre: "W", x: 2, y: -2, direccion: "arriba", ladoNombre: "derecha" },
    ]);
    expect(MOTOR_TRIFASICO).toMatchObject({ tipo: "motor.trifasico", elemento: "carga", subgrupo: "cargas", prefijoEtiqueta: "M", tamano: { ancho: 6, alto: 4 } });
  });

  it("estrella-triángulo: U1, V1, W1 arriba y U2, V2, W2 abajo; carga con prefijo M", () => {
    expect(MOTOR_ESTRELLA_TRIANGULO.bornes).toEqual([
      { nombre: "U1", x: -2, y: -3, direccion: "arriba" },
      { nombre: "V1", x: 0, y: -3, direccion: "arriba" },
      { nombre: "W1", x: 2, y: -3, direccion: "arriba" },
      { nombre: "U2", x: -2, y: 3, direccion: "abajo" },
      { nombre: "V2", x: 0, y: 3, direccion: "abajo" },
      { nombre: "W2", x: 2, y: 3, direccion: "abajo" },
    ]);
    expect(MOTOR_ESTRELLA_TRIANGULO).toMatchObject({ elemento: "carga", subgrupo: "cargas", prefijoEtiqueta: "M", tamano: { ancho: 6, alto: 6 } });
  });

  it("no tienen polos y dibujan «M» y «3~» en un círculo", () => {
    for (const s of [MOTOR_TRIFASICO, MOTOR_ESTRELLA_TRIANGULO]) {
      expect(polosDe(s)).toEqual([]);
      expect(s.primitivas.filter((p) => p.forma === "circulo")).toHaveLength(1);
      expect(s.primitivas.filter((p): p is Extract<Primitiva, { forma: "texto" }> => p.forma === "texto").map((p) => p.texto)).toEqual(["M", "3~"]);
    }
  });
});

describe("fuente trifásica con neutro y tierra (T35)", () => {
  it("trifásica con neutro: L1, L2, L3 y N abajo, en x −3, −1, 1 y 3, en Fuentes, sin etiqueta inicial ni prefijo", () => {
    expect(FUENTE_TRIFASICA_N.bornes).toEqual([
      { nombre: "L1", x: -3, y: 2, direccion: "abajo" },
      { nombre: "L2", x: -1, y: 2, direccion: "abajo" },
      { nombre: "L3", x: 1, y: 2, direccion: "abajo" },
      { nombre: "N", x: 3, y: 2, direccion: "abajo" },
    ]);
    expect(FUENTE_TRIFASICA_N).toMatchObject({ tipo: "fuente.trifasica_n", elemento: "fuente", subgrupo: "fuentes", tamano: { ancho: 8, alto: 4 } });
    expect(FUENTE_TRIFASICA_N.etiquetaInicial).toBeUndefined();
    expect(FUENTE_TRIFASICA_N.prefijoEtiqueta).toBeUndefined();
    expect(nombraRed(FUENTE_TRIFASICA_N)).toBe(false);
  });

  it("cada borne de la trifásica con neutro baja por su propia vertical", () => {
    const lineas = FUENTE_TRIFASICA_N.primitivas.filter((p): p is Extract<Primitiva, { forma: "linea" }> => p.forma === "linea");
    const verticales = lineas.filter((l) => l.x1 === l.x2 && l.y2 === 2);
    expect(verticales.map((l) => l.x1).sort((a, b) => a - b)).toEqual([-3, -1, 1, 3]);
  });

  it("tierra: un borne PE arriba, en Fuentes, entra «PE» y no da prefijo", () => {
    expect(TIERRA.bornes).toEqual([{ nombre: "PE", x: 0, y: -1, direccion: "arriba" }]);
    expect(TIERRA).toMatchObject({ tipo: "fuente.tierra", elemento: "fuente", subgrupo: "fuentes", etiquetaInicial: "PE", tamano: { ancho: 2, alto: 2 } });
    expect(TIERRA.prefijoEtiqueta).toBeUndefined();
  });
});

describe("mando (T36)", () => {
  it("selector y seta enclavados; finales como el pulsador; 95-96 y 97-98 siguen al térmico", () => {
    expect(SELECTOR).toMatchObject({ elemento: "contacto_na", accionamiento: "manual_enclavado", subgrupo: "entradas" });
    expect(SETA).toMatchObject({ elemento: "contacto_nc", accionamiento: "manual_enclavado", subgrupo: "entradas" });
    expect(FINAL_NA).toMatchObject({ elemento: "contacto_na", accionamiento: "manual_momentaneo", subgrupo: "entradas" });
    expect(FINAL_NC).toMatchObject({ elemento: "contacto_nc", accionamiento: "manual_momentaneo", subgrupo: "entradas" });
    expect(TERMICO_NC).toMatchObject({ elemento: "contacto_nc", accionamiento: "termico", subgrupo: "contactos" });
    expect(TERMICO_NA).toMatchObject({ elemento: "contacto_na", accionamiento: "termico", subgrupo: "contactos" });
    expect(TERMICO_NC.prefijoEtiqueta).toBeUndefined();
    expect(TERMICO_NA.prefijoEtiqueta).toBeUndefined();
  });

  it("el fusible de mando es una protección de un polo (1-2); la bocina, una carga en Señalización", () => {
    expect(FUSIBLE).toMatchObject({ elemento: "proteccion", subgrupo: "alimentacion", prefijoEtiqueta: "F", tamano: { ancho: 2, alto: 4 } });
    expect(FUSIBLE.polos).toBeUndefined();
    expect(polosDe(FUSIBLE)).toEqual([["1", "2"]]);
    expect(BOCINA).toMatchObject({ elemento: "carga", subgrupo: "senalizacion", prefijoEtiqueta: "H", tamano: { ancho: 2, alto: 4 } });
    // Encendida se rellena como la lámpara: tiene un cuerpo (rectángulo).
    expect(BOCINA.primitivas.some((p) => p.forma === "rectangulo")).toBe(true);
  });

  it("los NC llevan los nombres a la izquierda (el tope a la derecha); los NA, a la derecha", () => {
    for (const s of [SETA, FINAL_NC, TERMICO_NC]) expect(s.ladoNombresBornes, s.tipo).toBe("izquierda");
    for (const s of [SELECTOR, FINAL_NA, TERMICO_NA]) expect(s.ladoNombresBornes, s.tipo).toBe("derecha");
  });
});

describe("fuentes propias y trafos (T39, D-B7 A)", () => {
  type Caso = [DefinicionSimbolo, string, string, readonly (readonly [string, string, string])[], readonly (readonly [string, string])[], Record<string, string>];
  // [símbolo, subgrupo, prefijo, bornes (nombre, x,y, dirección), cargas, salida (borne → papel)]
  const CASOS: Caso[] = [
    [FUENTE_CONTINUA, "alimentacion", "G", [["L+", "-1,2", "abajo"], ["M", "1,2", "abajo"]], [], { "L+": "fase", M: "neutro" }],
    [FUENTE_VARIABLE, "alimentacion", "G", [["V+", "-1,2", "abajo"], ["V-", "1,2", "abajo"]], [], { "V+": "fase", "V-": "neutro" }],
    [
      FUENTE_CONMUTADA,
      "alimentacion",
      "G",
      [["L", "-2,-2", "arriba"], ["N", "0,-2", "arriba"], ["PE", "2,-2", "arriba"], ["+V", "-1,2", "abajo"], ["-V", "1,2", "abajo"]],
      [["L", "N"]],
      { "+V": "fase", "-V": "neutro" },
    ],
    [TRAFO_MONOFASICO, "transformacion", "T", [["1U1", "-1,-3", "arriba"], ["1U2", "1,-3", "arriba"], ["2U1", "-1,3", "abajo"], ["2U2", "1,3", "abajo"]], [["1U1", "1U2"]], { "2U1": "fase", "2U2": "neutro" }],
    [
      TRAFO_TRIFASICO,
      "transformacion",
      "T",
      [["1U", "-2,-3", "arriba"], ["1V", "0,-3", "arriba"], ["1W", "2,-3", "arriba"], ["2U", "-3,3", "abajo"], ["2V", "-1,3", "abajo"], ["2W", "1,3", "abajo"], ["2N", "3,3", "abajo"]],
      [],
      { "2U": "fase", "2V": "fase", "2W": "fase", "2N": "neutro" },
    ],
    [VARIAC, "transformacion", "T", [["1U1", "-1,-3", "arriba"], ["1U2", "1,-3", "arriba"], ["2U1", "-1,3", "abajo"], ["2U2", "1,3", "abajo"]], [["1U1", "1U2"]], { "2U1": "fase", "2U2": "neutro" }],
  ];

  it.each(CASOS.map((c) => [c[0].tipo, ...c] as const))("%s: bornes, cargas, salida y papel", (_, s, subgrupo, prefijo, bornes, cargas, salida) => {
    expect(validarDefinicion(s)).toEqual([]);
    expect(s.bornes.map((b) => [b.nombre, `${b.x},${b.y}`, b.direccion])).toEqual(bornes);
    expect(s).toMatchObject({ elemento: "carga", subgrupo, prefijoEtiqueta: prefijo });
    expect(cargasDe(s)).toEqual(cargas);
    expect(s.salida).toEqual(salida);
    // Titular, no fuente (D-B7 A): se numera y no nombra la red con la etiqueta.
    expect(esFuente(s)).toBe(false);
    expect(nombraRed(s)).toBe(false);
    // Bornes en ASCII (D-T39-1 A): se escriben en una etiqueta de red.
    for (const b of s.bornes) expect(b.nombre).toMatch(/^[A-Z0-9+-]+$/);
  });

  it("los 6 van después de los 32 de antes, en el orden del plan (T40 suma los suyos detrás)", () => {
    expect(SIMBOLOS.slice(32, 38)).toEqual([FUENTE_CONTINUA, FUENTE_VARIABLE, FUENTE_CONMUTADA, TRAFO_MONOFASICO, TRAFO_TRIFASICO, VARIAC]);
  });

  it("el variac es el trafo mono con la flecha: mismos bornes, cargas y salida, y más trazos", () => {
    expect(VARIAC.bornes).toEqual(TRAFO_MONOFASICO.bornes);
    expect(VARIAC.primitivas.length).toBeGreaterThan(TRAFO_MONOFASICO.primitivas.length);
  });

  it("cargasDe sin `cargas`: bobina y cargas de 2 bornes, sí; motores y contactos, no", () => {
    expect(cargasDe(LAMPARA)).toEqual([["X1", "X2"]]);
    expect(cargasDe(LAMPARA)).toBe(cargasDe(LAMPARA));
    expect(cargasDe(BOBINA_CONTACTOR)).toEqual([["A1", "A2"]]);
    expect(cargasDe(MOTOR_TRIFASICO)).toEqual([]);
    expect(cargasDe(PULSADOR_NA)).toEqual([]);
    expect(cargasDe(FASE)).toEqual([]);
  });
});

describe("sensores, presostato, termostato, electroválvulas, motor de continua y diferencial 3P (T40)", () => {
  type Caso = [DefinicionSimbolo, string, string, string, readonly (readonly [string, string, string])[], readonly (readonly [string, string])[], readonly (readonly [string, string])[]];
  // [símbolo, elemento, subgrupo, prefijo, bornes (nombre, x,y, dirección), polos, cargas]
  const SENSOR = [["BN", "1,-2", "arriba"], ["BU", "-1,2", "abajo"], ["BK", "1,2", "abajo"]] as const;
  const NA = [["13", "0,-2", "arriba"], ["14", "0,2", "abajo"]] as const;
  const NC = [["11", "0,-2", "arriba"], ["12", "0,2", "abajo"]] as const;
  const CASOS: Caso[] = [
    [SENSOR_INDUCTIVO, "contacto_na", "sensores", "B", SENSOR, [["BN", "BK"]], [["BN", "BU"]]],
    [SENSOR_CAPACITIVO, "contacto_na", "sensores", "B", SENSOR, [["BN", "BK"]], [["BN", "BU"]]],
    [SENSOR_FOTOELECTRICO, "contacto_na", "sensores", "B", SENSOR, [["BN", "BK"]], [["BN", "BU"]]],
    [PRESOSTATO_NA, "contacto_na", "sensores", "B", NA, [["13", "14"]], []],
    [PRESOSTATO_NC, "contacto_nc", "sensores", "B", NC, [["11", "12"]], []],
    [TERMOSTATO_NA, "contacto_na", "sensores", "B", NA, [["13", "14"]], []],
    [TERMOSTATO_NC, "contacto_nc", "sensores", "B", NC, [["11", "12"]], []],
    [ELECTROVALVULA_MONOESTABLE, "carga", "actuadores", "Y", [["A1", "-3,-2", "arriba"], ["A2", "-3,2", "abajo"]], [], [["A1", "A2"]]],
    [
      ELECTROVALVULA_BIESTABLE,
      "carga",
      "actuadores",
      "Y",
      [["A1", "-3,-2", "arriba"], ["A2", "-3,2", "abajo"], ["B1", "1,-2", "arriba"], ["B2", "1,2", "abajo"]],
      [],
      [["A1", "A2"], ["B1", "B2"]],
    ],
    [MOTOR_CONTINUA, "carga", "cargas", "M", [["A1", "0,-2", "arriba"], ["A2", "0,2", "abajo"]], [], [["A1", "A2"]]],
    [
      DIFERENCIAL_TRIPOLAR,
      "proteccion",
      "proteccion",
      "Q",
      [["1", "-2,-3", "arriba"], ["2", "-2,3", "abajo"], ["3", "0,-3", "arriba"], ["4", "0,3", "abajo"], ["5", "2,-3", "arriba"], ["6", "2,3", "abajo"]],
      [["1", "2"], ["3", "4"], ["5", "6"]],
      [],
    ],
  ];

  it.each(CASOS.map((c) => [c[0].tipo, ...c] as const))("%s: bornes, polos, cargas, prefijo y subgrupo", (_, s, elemento, subgrupo, prefijo, bornes, polos, cargas) => {
    expect(validarDefinicion(s)).toEqual([]);
    expect(s.bornes.map((b) => [b.nombre, `${b.x},${b.y}`, b.direccion])).toEqual(bornes);
    expect(s).toMatchObject({ elemento, subgrupo, prefijoEtiqueta: prefijo });
    expect(polosDe(s)).toEqual(polos);
    expect(cargasDe(s)).toEqual(cargas);
    expect(s.salida).toBeUndefined();
    expect(esFuente(s)).toBe(false);
    expect(esSeguidor(s)).toBe(false);
  });

  it("los 11 van al final de SIMBOLOS (antes de los 4 de T46, el conmutado de T53 y los 4 de T55), en el orden del plan", () => {
    expect(SIMBOLOS.slice(-20, -9)).toEqual([
      DIFERENCIAL_TRIPOLAR,
      SENSOR_INDUCTIVO,
      SENSOR_CAPACITIVO,
      SENSOR_FOTOELECTRICO,
      PRESOSTATO_NA,
      PRESOSTATO_NC,
      TERMOSTATO_NA,
      TERMOSTATO_NC,
      ELECTROVALVULA_MONOESTABLE,
      ELECTROVALVULA_BIESTABLE,
      MOTOR_CONTINUA,
    ]);
  });

  it("los sensores se enclavan (un clic acciona y otro libera, D-B3 A); presostato y termostato son momentáneos, como el final (D-B4 A)", () => {
    for (const s of [SENSOR_INDUCTIVO, SENSOR_CAPACITIVO, SENSOR_FOTOELECTRICO]) expect(s.accionamiento, s.tipo).toBe("manual_enclavado");
    for (const s of [PRESOSTATO_NA, PRESOSTATO_NC, TERMOSTATO_NA, TERMOSTATO_NC]) expect(s.accionamiento, s.tipo).toBe(FINAL_NA.accionamiento);
  });

  it("presostato y termostato son el final de carrera con otra cabeza: mismo contacto, bornes y caja", () => {
    // El contacto: las líneas fuera de y = 0 (ahí van los trazos hasta la cabeza, que es otra) a la derecha de x = −1,1.
    const contacto = (ps: readonly Primitiva[]) => ps.filter((p) => p.forma === "linea" && !(p.y1 === 0 && p.y2 === 0) && Math.min(p.x1, p.x2) > -1.1);
    for (const [s, final] of [
      [PRESOSTATO_NA, FINAL_NA],
      [PRESOSTATO_NC, FINAL_NC],
      [TERMOSTATO_NA, FINAL_NA],
      [TERMOSTATO_NC, FINAL_NC],
    ] as const) {
      expect(s.bornes, s.tipo).toEqual(final.bornes);
      expect(s.tamano, s.tipo).toEqual(final.tamano);
      expect(s.ladoNombresBornes, s.tipo).toBe(final.ladoNombresBornes);
      expect(contacto(s.primitivas), s.tipo).toEqual(contacto(final.primitivas));
      expect(contacto(s.primitivasAccionado!), s.tipo).toEqual(contacto(final.primitivasAccionado!));
    }
    expect(PRESOSTATO_NA.primitivas).toContainEqual(expect.objectContaining({ forma: "texto", texto: "p" }));
    expect(TERMOSTATO_NA.primitivas).toContainEqual(expect.objectContaining({ forma: "texto", texto: "θ" }));
  });

  it("el sensor: el cuerpo es su primer rectángulo (se rellena con BN-BU encendida) y accionado el contacto queda cerrado", () => {
    for (const s of [SENSOR_INDUCTIVO, SENSOR_CAPACITIVO, SENSOR_FOTOELECTRICO]) {
      expect(s.primitivas.find((p) => p.forma === "rectangulo" || p.forma === "circulo"), s.tipo).toMatchObject({ forma: "rectangulo", x: -1.9 });
      const cuchilla1 = (ps: readonly Primitiva[]) => ps.find((p) => p.forma === "linea" && p.x1 === 1 && p.y1 === 1 && p.y2 < 1);
      expect(cuchilla1(s.primitivasAccionado!), s.tipo).toMatchObject({ x2: 1, y2: -1 });
      expect(cuchilla1(s.primitivas), s.tipo).not.toMatchObject({ x2: 1, y2: -1 });
    }
  });

  it("la electroválvula (D-B12 A, D-T40-5 A): accionada corre la válvula un cuadro a la derecha; las vías no se mueven", () => {
    for (const s of [ELECTROVALVULA_MONOESTABLE, ELECTROVALVULA_BIESTABLE]) {
      const cuadros = (ps: readonly Primitiva[]) => ps.filter((p) => p.forma === "rectangulo" && p.ancho === 1.5).map((p) => (p as Extract<Primitiva, { forma: "rectangulo" }>).x);
      expect(cuadros(s.primitivas), s.tipo).toEqual([-2.5, -1]);
      expect(cuadros(s.primitivasAccionado!), s.tipo).toEqual([-1, 0.5]);
      const largo = (p: Extract<Primitiva, { forma: "linea" }>) => [Math.abs(p.y1), Math.abs(p.y2)].sort().join();
      const vias = (ps: readonly Primitiva[]) => ps.filter((p) => p.forma === "linea" && p.x1 === p.x2 && largo(p) === "0.75,1.25");
      expect(vias(s.primitivas).length, s.tipo).toBe(5);
      expect(vias(s.primitivasAccionado!), s.tipo).toEqual(vias(s.primitivas));
      expect(s.primitivasAccionado!.some((p) => p.forma === "texto"), s.tipo).toBe(false);
    }
    expect(ELECTROVALVULA_MONOESTABLE.valvula).toBe("monoestable");
    expect(ELECTROVALVULA_BIESTABLE.valvula).toBe("biestable");
  });

  it("el diferencial 3P no lleva «N»; el 2P y el 4P, sí (el resto del dibujo, como el de ellos)", () => {
    const n = (s: DefinicionSimbolo) => s.primitivas.filter((p) => p.forma === "texto" && p.texto === "N").length;
    expect(n(DIFERENCIAL_TRIPOLAR)).toBe(0);
    expect(n(DIFERENCIAL_BIPOLAR)).toBe(1);
    expect(n(DIFERENCIAL_TETRAPOLAR)).toBe(1);
    expect(DIFERENCIAL_TRIPOLAR.primitivas).toContainEqual(expect.objectContaining({ forma: "texto", texto: "IΔ" }));
    expect(DIFERENCIAL_TRIPOLAR.tamano).toEqual({ ancho: 8, alto: 6 });
  });
});

describe("corriente (T51, D-6c-2 A)", () => {
  it("lo que da cada salida y lo que acepta cada carga; el resto, sin campo (las dos)", () => {
    const da = Object.fromEntries(SIMBOLOS.filter((s) => s.corrienteSalida !== undefined).map((s) => [s.tipo, s.corrienteSalida]));
    expect(da).toEqual({
      "fuente.continua": "continua",
      "fuente.variable": "continua",
      "fuente.conmutada": "continua",
      "transformador.monofasico": "alterna",
      "transformador.variac": "alterna",
      "transformador.trifasico": "alterna",
    });
    const acepta = Object.fromEntries(SIMBOLOS.filter((s) => s.corriente !== undefined).map((s) => [s.tipo, s.corriente]));
    expect(acepta).toEqual({
      "sensor.inductivo": "continua",
      "sensor.capacitivo": "continua",
      "sensor.fotoelectrico": "continua",
      "motor.continua": "continua",
      "transformador.monofasico": "alterna",
      "transformador.variac": "alterna",
      "transformador.trifasico": "alterna",
      "motor.trifasico": "alterna",
      "motor.estrella_triangulo": "alterna",
      "rele.fases": "alterna",
    });
    // Las dos: bobina, lámpara, bocina, electroválvulas y la entrada de la conmutada.
    for (const t of ["contactor.bobina", "senalizacion.lampara", "senalizacion.bocina", "valvula.monoestable", "valvula.biestable", "fuente.conmutada"]) expect(buscarSimbolo(t)!.corriente).toBeUndefined();
    // La red no lleva campo: es alterna (sistema 0).
    for (const s of SIMBOLOS) if (esFuente(s)) expect([s.corriente, s.corrienteSalida]).toEqual([undefined, undefined]);
  });
});
