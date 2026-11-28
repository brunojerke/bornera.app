import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BOBINA_CONTACTOR,
  cajaCuerpo,
  ELECTROVALVULA_BIESTABLE,
  SIMBOLOS,
  FASE,
  LAMPARA,
  NEUTRO,
  PULSADOR_NA,
  PULSADOR_NC,
  TERMOMAGNETICA_UNIPOLAR,
  transformarBornes,
  transformarPunto,
  type DefinicionSimbolo,
} from "../core/symbols";
import type { Caja } from "./camara";
import { formaComponente } from "./escenaEditable";
import { RendererCanvas, trazadoSimbolo } from "./canvas2d";
import type { Renderer } from "./renderer";
import {
  ALTO_BORNE,
  ALTO_ETIQUETA,
  ANCHO_LETRA_MAXIMO,
  anchoTexto,
  cajaDibujo,
  cajaEtiqueta,
  cajaReferencias,
  cajaSimbolo,
  dibujarSimbolo,
  PASO_REFERENCIAS,
  posicionEtiqueta,
  posicionNombreBorne,
} from "./simbolo";
import { transformarDireccion } from "../core/symbols";

/** Renderer falso que anota cada llamada. */
function grabador(): { r: Renderer; llamadas: unknown[][] } {
  const llamadas: unknown[][] = [];
  const r = new Proxy({} as Renderer, {
    get: (_, nombre) => (...args: unknown[]) => llamadas.push([nombre, ...args]),
  });
  return { r, llamadas };
}

/** Path2D falso (Node no lo tiene): anota las llamadas. */
class Path2DFalso {
  llamadas: unknown[][] = [];
  constructor() {
    return new Proxy(this, {
      get: (obj, nombre) =>
        nombre in obj ? obj[nombre as keyof this] : (...args: unknown[]) => obj.llamadas.push([nombre, ...args]),
    });
  }
}

describe("dibujarSimbolo", () => {
  it("transforma en orden: trasladar, rotar, espejar; y deja todo como estaba", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, BOBINA_CONTACTOR, { x: 10, y: 5, rotacion: 90, espejado: true }, { nombresBornes: false });
    expect(llamadas).toEqual([
      ["guardar"],
      ["trasladar", 10, 5],
      ["rotar", 90],
      ["escalar", -1, 1],
      ["simbolo", BOBINA_CONTACTOR],
      ["restaurar"],
    ]);
  });

  it("la fase no escribe el nombre de su borne, solo la etiqueta", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, FASE, { x: 0, y: 0, rotacion: 0, espejado: false }, { etiqueta: "L1" });
    const textos = llamadas.filter((l) => l[0] === "texto").map((l) => l[3]);
    expect(textos).toEqual(["L1"]);
  });

  it("sin rotar ni espejar no agrega transformaciones de más", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, LAMPARA, { x: 0, y: 0, rotacion: 0, espejado: false }, { nombresBornes: false });
    expect(llamadas.map((l) => l[0])).toEqual(["guardar", "trasladar", "simbolo", "restaurar"]);
  });

  it("escribe los bornes derechos, junto a su posición transformada", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, BOBINA_CONTACTOR, { x: 10, y: 5, rotacion: 0, espejado: false });
    const textos = llamadas.filter((l) => l[0] === "texto");
    // A1 arriba (y = 5 − 2), A2 abajo (y = 5 + 2): medio paso adentro, a la izquierda.
    expect(textos).toEqual([
      ["texto", 9.75, 3.5, "A1", ALTO_BORNE, "derecha"],
      ["texto", 9.75, 6.5, "A2", ALTO_BORNE, "derecha"],
    ]);
    // Nunca se rota un texto: todos van después de restaurar.
    expect(llamadas.findIndex((l) => l[0] === "texto")).toBeGreaterThan(
      llamadas.findIndex((l) => l[0] === "restaurar"),
    );
  });

  it("con 90° los bornes quedan a los costados y sus nombres arriba de la conexión", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, BOBINA_CONTACTOR, { x: 0, y: 0, rotacion: 90, espejado: false });
    const textos = llamadas.filter((l) => l[0] === "texto");
    // 90° horario: A1 (0, −2) → (2, 0); A2 (0, 2) → (−2, 0).
    expect(textos).toEqual([
      ["texto", 1.5, -0.6, "A1", ALTO_BORNE, "centro"],
      ["texto", -1.5, -0.6, "A2", ALTO_BORNE, "centro"],
    ]);
  });

  it("el lado de los nombres gira con el símbolo: el NC a 270° los pone abajo, lejos del tope", () => {
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, PULSADOR_NC, { x: 0, y: 0, rotacion: 270, espejado: false });
    // 270°: 11 (0, −2) → (−2, 0); 12 (0, 2) → (2, 0). El tope queda arriba.
    expect(llamadas.filter((l) => l[0] === "texto")).toEqual([
      ["texto", -1.5, 0.6, "11", ALTO_BORNE, "centro"],
      ["texto", 1.5, 0.6, "12", ALTO_BORNE, "centro"],
    ]);
  });

  it("respeta ladoNombresBornes y el espejado lo invierte", () => {
    const aLaDerecha: DefinicionSimbolo = { ...BOBINA_CONTACTOR, ladoNombresBornes: "derecha" };
    const nombreA1 = (espejado: boolean) => {
      const { r, llamadas } = grabador();
      dibujarSimbolo(r, aLaDerecha, { x: 0, y: 0, rotacion: 0, espejado });
      return llamadas.find((l) => l[0] === "texto");
    };
    expect(nombreA1(false)).toEqual(["texto", 0.25, -1.5, "A1", ALTO_BORNE, "izquierda"]);
    expect(nombreA1(true)).toEqual(["texto", -0.25, -1.5, "A1", ALTO_BORNE, "derecha"]);
  });

  it("ladoNombre de un borne gana sobre el del símbolo y también gira (C1: B1 y B2 de la EV biestable)", () => {
    const nombres = (rotacion: 0 | 90, espejado: boolean) => {
      const { r, llamadas } = grabador();
      dibujarSimbolo(r, ELECTROVALVULA_BIESTABLE, { x: 0, y: 0, rotacion, espejado });
      return Object.fromEntries(llamadas.filter((l) => l[0] === "texto" && /^[AB][12]$/.test(String(l[3]))).map((l) => [l[3], l.slice(1, 3).concat(l[5])]));
    };
    // A1 en (−3, −2), a la izquierda (el símbolo); B1 en (1, −2), a la derecha (el borne).
    expect(nombres(0, false)).toMatchObject({ A1: [-3.25, -1.5, "derecha"], B1: [1.25, -1.5, "izquierda"] });
    expect(nombres(0, true)).toMatchObject({ A1: [3.25, -1.5, "izquierda"], B1: [-1.25, -1.5, "derecha"] });
    // 90° horario: B1 (1, −2) → (2, 1); «derecha» pasa a abajo.
    expect(nombres(90, false)).toMatchObject({ B1: [1.5, 1.6, "centro"] });
  });

  it("si el lado es paralelo a la conexión, usa izquierda o arriba", () => {
    expect(posicionNombreBorne(0, -2, "arriba", "abajo")).toEqual({ x: -0.25, y: -1.5, alineacion: "derecha" });
    expect(posicionNombreBorne(2, 0, "derecha", "izquierda")).toEqual({ x: 1.5, y: -0.6, alineacion: "centro" });
  });

  it("nombreAdentro corre el nombre sobre la conexión y gira con el borne (T41: 1-3-5-7 de las TM)", () => {
    expect(posicionNombreBorne(0, -2, "arriba", "derecha", 0.3)).toEqual({ x: 0.25, y: -2 + 0.3, alineacion: "izquierda" });
    expect(posicionNombreBorne(2, 0, "derecha", "abajo", 0.3)).toEqual({ x: 2 - 0.3, y: 0.6, alineacion: "centro" });
    const nombre1 = (rotacion: 0 | 90, espejado: boolean) => {
      const { r, llamadas } = grabador();
      dibujarSimbolo(r, TERMOMAGNETICA_UNIPOLAR, { x: 0, y: 0, rotacion, espejado });
      return llamadas.find((l) => l[0] === "texto" && l[3] === "1")!.slice(1, 3).concat(llamadas.find((l) => l[0] === "texto" && l[3] === "1")![5]);
    };
    expect(nombre1(0, false)).toEqual([0.25, -1.7, "izquierda"]);
    expect(nombre1(0, true)).toEqual([-0.25, -1.7, "derecha"]);
    // 90° horario: el borne 1 (0, −2) → (2, 0), sale a la derecha; el nombre entra 0,3 y va abajo.
    expect(nombre1(90, false)).toEqual([1.7, 0.6, "centro"]);
  });

  it("pone la etiqueta a la izquierda si está derecho y arriba si está acostado", () => {
    for (const rotacion of [0, 180] as const) {
      const { r, llamadas } = grabador();
      dibujarSimbolo(r, PULSADOR_NA, { x: 0, y: 0, rotacion, espejado: false }, { etiqueta: "S1", nombresBornes: false });
      expect(llamadas.at(-1)).toEqual(["texto", -2.5, 0, "S1", ALTO_ETIQUETA, "derecha"]);
    }
    for (const rotacion of [90, 270] as const) {
      const { r, llamadas } = grabador();
      dibujarSimbolo(r, PULSADOR_NA, { x: 0, y: 0, rotacion, espejado: false }, { etiqueta: "S1", nombresBornes: false });
      expect(llamadas.at(-1)).toEqual(["texto", 0, -3, "S1", ALTO_ETIQUETA, "centro"]);
    }
  });

  it("la etiqueta cae fuera de la caja del símbolo en cualquier rotación", () => {
    for (const rotacion of [0, 90, 180, 270] as const) {
      const c = { x: 0, y: 0, rotacion, espejado: false };
      const caja = cajaSimbolo(BOBINA_CONTACTOR, c);
      const e = posicionEtiqueta(BOBINA_CONTACTOR, c);
      const fuera = e.x < caja.x || e.y + ALTO_ETIQUETA / 2 <= caja.y;
      expect(fuera).toBe(true);
    }
  });

  it("los textos propios del símbolo se mueven pero no giran", () => {
    const conTexto: DefinicionSimbolo = {
      ...LAMPARA,
      primitivas: [{ forma: "texto", x: 1, y: 0, texto: "~", alto: 0.5, alineacion: "izquierda" }],
    };
    const { r, llamadas } = grabador();
    dibujarSimbolo(r, conTexto, { x: 0, y: 0, rotacion: 180, espejado: false }, { nombresBornes: false });
    expect(llamadas.at(-1)).toEqual(["texto", -1, 0, "~", 0.5, "derecha"]);
  });
});

describe("cajaSimbolo", () => {
  it("traspone el tamaño al girar 90°", () => {
    expect(cajaSimbolo(BOBINA_CONTACTOR, { x: 10, y: 10, rotacion: 0, espejado: false })).toEqual({
      x: 9,
      y: 8,
      ancho: 2,
      alto: 4,
    });
    expect(cajaSimbolo(BOBINA_CONTACTOR, { x: 10, y: 10, rotacion: 270, espejado: true })).toEqual({
      x: 8,
      y: 9,
      ancho: 4,
      alto: 2,
    });
  });
});

describe("caché de Path2D", () => {
  beforeEach(() => vi.stubGlobal("Path2D", Path2DFalso));
  afterEach(() => vi.unstubAllGlobals());

  it("arma el trazado una sola vez por definición", () => {
    const def = { ...LAMPARA }; // copia: no la tocó ningún otro test
    const a = trazadoSimbolo(def);
    const b = trazadoSimbolo(def);
    expect(b).toBe(a);
  });

  it("une líneas y círculos en un solo trazado, cada uno con su moveTo", () => {
    const def = { ...LAMPARA };
    const { trazo, relleno } = trazadoSimbolo(def);
    const llamadas = (trazo as unknown as Path2DFalso).llamadas;
    expect(relleno).toBeNull();
    expect(llamadas.filter((l) => l[0] === "lineTo")).toHaveLength(4);
    expect(llamadas.filter((l) => l[0] === "moveTo")).toHaveLength(5);
    // El círculo empieza en su punto de 0° para no unirse con la línea anterior.
    const iArc = llamadas.findIndex((l) => l[0] === "arc");
    expect(llamadas[iArc - 1]).toEqual(["moveTo", 0.75, 0]);
  });

  it("separa lo relleno de lo contorneado", () => {
    const def: DefinicionSimbolo = {
      ...LAMPARA,
      primitivas: [
        { forma: "circulo", cx: 0, cy: 0, r: 1, relleno: true },
        { forma: "linea", x1: 0, y1: 0, x2: 1, y2: 0 },
      ],
    };
    const { trazo, relleno } = trazadoSimbolo(def);
    expect((relleno as unknown as Path2DFalso).llamadas.map((l) => l[0])).toEqual(["moveTo", "arc"]);
    expect((trazo as unknown as Path2DFalso).llamadas.map((l) => l[0])).toEqual(["moveTo", "lineTo"]);
  });

  it("RendererCanvas contornea el trazado cacheado sin rearmarlo", () => {
    const llamadas: unknown[][] = [];
    const ctx = new Proxy({} as Record<string | symbol, unknown>, {
      get: (_, nombre) => (...args: unknown[]) => llamadas.push([nombre, ...args]),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D;
    const def = { ...BOBINA_CONTACTOR };
    const r = new RendererCanvas(ctx);
    r.simbolo(def);
    r.simbolo(def);
    const trazos = llamadas.filter((l) => l[0] === "stroke");
    expect(trazos).toHaveLength(2);
    expect(trazos[0]![1]).toBe(trazos[1]![1]);
    expect(trazos[0]![1]).toBe(trazadoSimbolo(def).trazo);
    expect(llamadas.some((l) => l[0] === "fill")).toBe(false);
  });
});

describe("fase y neutro: la caja de dibujo cubre la etiqueta", () => {
  // El índice espacial y la invalidación de mosaicos usan cajaDibujo: si la
  // etiqueta (a la izquierda del círculo) quedara afuera, al mover quedarían restos.
  const dentro = (a: { x: number; y: number; ancho: number; alto: number }, b: typeof a) =>
    a.x >= b.x && a.y >= b.y && a.x + a.ancho <= b.x + b.ancho && a.y + a.alto <= b.y + b.alto;

  it.each([
    [FASE, "L"],
    [FASE, "L1"],
    [FASE, "L123"],
    [NEUTRO, "N"],
  ] as const)("%# con la etiqueta %s", (def, etiqueta) => {
    for (const rotacion of [0, 90, 180, 270] as const) {
      const c = { x: 7, y: -3, rotacion, espejado: false };
      const e = cajaEtiqueta(def, c, etiqueta)!;
      const d = cajaDibujo(def, c, etiqueta);
      expect(e.ancho).toBeCloseTo(anchoTexto(etiqueta, ALTO_ETIQUETA));
      expect(dentro(e, d)).toBe(true);
      expect(dentro(cajaSimbolo(def, c), d)).toBe(true);
    }
  });
});

// ── Una sola transformación para dibujo, bornes y textos (T10) ─────────────

/** Matriz afín [a, b, c, d, e, f] como la de canvas: x' = a·x + c·y + e, y' = b·x + d·y + f. */
type Matriz = [number, number, number, number, number, number];

const IDENTIDAD: Matriz = [1, 0, 0, 1, 0, 0];

function por(m: Matriz, n: Matriz): Matriz {
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

const aplicarM = (m: Matriz, x: number, y: number) => ({ x: m[0] * x + m[2] * y + m[4] + 0, y: m[1] * x + m[3] * y + m[5] + 0 });

/**
 * Renderer falso que lleva la matriz actual como un canvas (cada operación
 * se compone a la derecha). Anota la matriz con la que se pide cada
 * `simbolo` y cada `texto`.
 */
function grabadorConMatriz() {
  let m: Matriz = IDENTIDAD;
  const pila: Matriz[] = [];
  const simbolos: Matriz[] = [];
  const textos: { m: Matriz; x: number; y: number; texto: string; alto: number; alineacion: string }[] = [];
  const r = new Proxy({} as Renderer, {
    get: (_, nombre) => (...a: never[]) => {
      const n = a as unknown as number[];
      if (nombre === "guardar") pila.push(m);
      else if (nombre === "restaurar") m = pila.pop()!;
      else if (nombre === "trasladar") m = por(m, [1, 0, 0, 1, n[0]!, n[1]!]);
      else if (nombre === "escalar") m = por(m, [n[0]!, 0, 0, n[1] ?? n[0]!, 0, 0]);
      else if (nombre === "rotar") {
        const g = (n[0]! * Math.PI) / 180;
        const [cos, sen] = [Math.round(Math.cos(g)), Math.round(Math.sin(g))];
        m = por(m, [cos, sen, -sen, cos, 0, 0]);
      } else if (nombre === "simbolo") simbolos.push(m);
      else if (nombre === "texto") {
        const [x, y, texto, alto, alineacion] = a as unknown as [number, number, string, number, string];
        textos.push({ m, x, y, texto, alto, alineacion: alineacion ?? "izquierda" });
      }
    },
  });
  return { r, simbolos, textos, pila: () => pila.length };
}

const ORIENTACIONES = ([0, 90, 180, 270] as const).flatMap((rotacion) => [
  { rotacion, espejado: false },
  { rotacion, espejado: true },
]);

const TODOS_LOS_SIMBOLOS = [FASE, NEUTRO, PULSADOR_NA, PULSADOR_NC, BOBINA_CONTACTOR, LAMPARA];

describe("la geometría dibujada coincide con transformarPunto y los bornes", () => {
  it.each(ORIENTACIONES)("con %o, en todos los símbolos", (t) => {
    for (const def of TODOS_LOS_SIMBOLOS) {
      const c = { x: 7, y: -3, ...t };
      const g = grabadorConMatriz();
      dibujarSimbolo(g.r, def, c, { etiqueta: "K1" });
      expect(g.simbolos).toHaveLength(1);
      const m = g.simbolos[0]!;
      // Cada borne (posición y extremo de su marca de salida) cae donde dice transformarBornes.
      transformarBornes(def.bornes, c).forEach((b, i) => {
        const local = def.bornes[i]!;
        expect(aplicarM(m, local.x, local.y)).toEqual({ x: c.x + b.x, y: c.y + b.y });
        const [vx, vy] = { derecha: [1, 0], izquierda: [-1, 0], abajo: [0, 1], arriba: [0, -1] }[local.direccion];
        const [wx, wy] = { derecha: [1, 0], izquierda: [-1, 0], abajo: [0, 1], arriba: [0, -1] }[b.direccion];
        expect(aplicarM(m, local.x + vx!, local.y + vy!)).toEqual({ x: c.x + b.x + wx!, y: c.y + b.y + wy! });
      });
      // Cualquier punto de la geometría también (línea, arco, círculo, todo pasa por la misma matriz).
      for (const [px, py] of [[1, 0], [0, 1], [0.5, -1.5]] as const) {
        const q = transformarPunto(px, py, c);
        const p = aplicarM(m, px, py);
        expect(p.x).toBeCloseTo(c.x + q.x, 12);
        expect(p.y).toBeCloseTo(c.y + q.y, 12);
      }
      expect(g.pila()).toBe(0);
    }
  });
});

describe("los textos quedan siempre derechos y legibles", () => {
  it.each(ORIENTACIONES)("con %o: ningún texto se dibuja girado ni espejado", (t) => {
    const conTexto: DefinicionSimbolo = {
      ...BOBINA_CONTACTOR,
      primitivas: [...BOBINA_CONTACTOR.primitivas, { forma: "texto", x: 0.5, y: 0, texto: "~", alto: 0.5, alineacion: "izquierda" }],
    };
    for (const def of [...TODOS_LOS_SIMBOLOS, conTexto]) {
      const g = grabadorConMatriz();
      dibujarSimbolo(g.r, def, { x: 3, y: 4, ...t }, { etiqueta: "K1" });
      expect(g.textos.length).toBeGreaterThan(0);
      for (const tx of g.textos) expect(tx.m).toEqual(IDENTIDAD);
    }
  });
});

describe("cajaDibujo cubre todo lo que se dibuja (sin restos al transformar o borrar)", () => {
  const ETIQUETAS = ["L", "K1", "KM12-3", "WWWWWWWW", "Ñandú 1"];
  const dentro = (k: Caja, x0: number, y0: number, x1: number, y1: number) =>
    x0 >= k.x - 1e-9 && y0 >= k.y - 1e-9 && x1 <= k.x + k.ancho + 1e-9 && y1 <= k.y + k.alto + 1e-9;

  it.each(ORIENTACIONES)("con %o, todos los símbolos y etiquetas cortas y largas", (t) => {
    for (const def of TODOS_LOS_SIMBOLOS) {
      for (const etiqueta of ETIQUETAS) {
        const c = { x: -5, y: 2, ...t };
        const k = cajaDibujo(def, c, etiqueta);
        const g = grabadorConMatriz();
        dibujarSimbolo(g.r, def, c, { etiqueta });
        // Textos con la letra más ancha posible.
        for (const tx of g.textos) {
          const w = tx.texto.length * tx.alto * ANCHO_LETRA_MAXIMO;
          const x0 = tx.alineacion === "derecha" ? tx.x - w : tx.alineacion === "centro" ? tx.x - w / 2 : tx.x;
          expect(dentro(k, x0, tx.y - tx.alto / 2, x0 + w, tx.y + tx.alto / 2), `${def.tipo} "${tx.texto}"`).toBe(true);
        }
        // Geometría y marcas de bornes (punto y trazo de salida).
        const s = cajaSimbolo(def, c);
        expect(dentro(k, s.x, s.y, s.x + s.ancho, s.y + s.alto)).toBe(true);
        for (const b of transformarBornes(def.bornes, c)) {
          const [vx, vy] = { derecha: [1, 0], izquierda: [-1, 0], abajo: [0, 1], arriba: [0, -1] }[b.direccion];
          const ex = c.x + b.x + vx! * 0.8;
          const ey = c.y + b.y + vy! * 0.8;
          expect(dentro(k, Math.min(ex, c.x + b.x) - 0.2, Math.min(ey, c.y + b.y) - 0.2, Math.max(ex, c.x + b.x) + 0.2, Math.max(ey, c.y + b.y) + 0.2)).toBe(true);
        }
      }
    }
  });

  it("la caja para elegir y resaltar no se agranda con la cota (sigue con el ancho promedio)", () => {
    const c = { x: 0, y: 0, rotacion: 90 as const, espejado: false };
    const e = cajaEtiqueta(FASE, c, "WWWWWWWW")!;
    expect(e.ancho).toBeCloseTo(anchoTexto("WWWWWWWW", ALTO_ETIQUETA));
    expect(cajaDibujo(FASE, c, "WWWWWWWW").ancho).toBeGreaterThan(e.ancho);
  });
});

describe("fase y neutro girados 180°", () => {
  it.each([
    [FASE, "L"],
    [NEUTRO, "N"],
  ] as const)("%#: el borne pasa arriba y la etiqueta %s queda derecha a la izquierda", (def, etiqueta) => {
    const c = { x: 4, y: 6, rotacion: 180 as const, espejado: false };
    expect(transformarBornes(def.bornes, c)).toEqual([{ nombre: etiqueta, x: 0, y: -1, direccion: "arriba" }]);
    const g = grabadorConMatriz();
    dibujarSimbolo(g.r, def, c, { etiqueta });
    // Solo la etiqueta (sin nombre de borne), sin girar, a la izquierda del símbolo.
    expect(g.textos).toEqual([{ m: IDENTIDAD, x: 4 - 1 - 0.5, y: 6, texto: etiqueta, alto: ALTO_ETIQUETA, alineacion: "derecha" }]);
    // La geometría sí gira: el borne local (0, 1) cae arriba del centro.
    expect(aplicarM(g.simbolos[0]!, 0, 1)).toEqual({ x: 4, y: 5 });
  });
});

// T13: la caja del cuerpo pasó a `core` (cajaCuerpo), para que los cables
// puedan comprobar que un tramo no la atraviesa. Lo que se ve y se elige no
// cambia: la caja del símbolo, la de dibujo y la forma de selección son las
// de antes en las 8 orientaciones.
describe("cajaCuerpo (core) = la cuenta anterior de render", () => {
  /** La cuenta que tenía `cajaSimbolo` antes de T13. */
  function cajaAnterior(def: DefinicionSimbolo, x: number, y: number, rotacion: number): Caja {
    const girado = rotacion === 90 || rotacion === 270;
    const ancho = girado ? def.tamano.alto : def.tamano.ancho;
    const alto = girado ? def.tamano.ancho : def.tamano.alto;
    return { x: x - ancho / 2, y: y - alto / 2, ancho, alto };
  }

  it("da lo mismo para todos los símbolos en las 8 orientaciones", () => {
    for (const def of SIMBOLOS) {
      for (const rotacion of [0, 90, 180, 270] as const) {
        for (const espejado of [false, true]) {
          const c = { x: 3, y: -5, rotacion, espejado };
          expect(cajaCuerpo(def.tamano, 3, -5, rotacion)).toEqual(cajaAnterior(def, 3, -5, rotacion));
          expect(cajaSimbolo(def, c)).toEqual(cajaAnterior(def, 3, -5, rotacion));
        }
      }
    }
  });

  // Valores tomados antes del cambio: [tipo, rotación, espejado, símbolo, dibujo, zonas de selección].
  const ANTES: [string, number, boolean, number[], number[], number[][]][] = [
    ["pulsador.na", 0, false, [1, -7, 4, 4], [-3.15, -8.5, 9.65, 7], [[1, -7, 4, 4], [-1.6, -5.5, 2.1, 1]]],
    ["pulsador.na", 0, true, [1, -7, 4, 4], [-3.15, -8.5, 9.65, 7], [[1, -7, 4, 4], [-1.6, -5.5, 2.1, 1]]],
    ["pulsador.na", 90, false, [1, -7, 4, 4], [-0.5, -9, 7, 7.5], [[1, -7, 4, 4], [1.95, -8.5, 2.1, 1]]],
    ["pulsador.na", 90, true, [1, -7, 4, 4], [-0.5, -9, 7, 7.5], [[1, -7, 4, 4], [1.95, -8.5, 2.1, 1]]],
    ["pulsador.na", 180, false, [1, -7, 4, 4], [-3.15, -8.5, 9.65, 7], [[1, -7, 4, 4], [-1.6, -5.5, 2.1, 1]]],
    ["pulsador.na", 180, true, [1, -7, 4, 4], [-3.15, -8.5, 9.65, 7], [[1, -7, 4, 4], [-1.6, -5.5, 2.1, 1]]],
    ["pulsador.na", 270, false, [1, -7, 4, 4], [-0.5, -9, 7, 7.5], [[1, -7, 4, 4], [1.95, -8.5, 2.1, 1]]],
    ["pulsador.na", 270, true, [1, -7, 4, 4], [-0.5, -9, 7, 7.5], [[1, -7, 4, 4], [1.95, -8.5, 2.1, 1]]],
    ["contactor.bobina", 0, false, [2, -7, 2, 4], [-2.15, -8.5, 7.65, 7], [[2, -7, 2, 4], [-0.6, -5.5, 2.1, 1]]],
    ["contactor.bobina", 0, true, [2, -7, 2, 4], [-2.15, -8.5, 7.65, 7], [[2, -7, 2, 4], [-0.6, -5.5, 2.1, 1]]],
    ["contactor.bobina", 90, false, [1, -6, 4, 2], [-0.5, -8, 7, 5.5], [[1, -6, 4, 2], [1.95, -7.5, 2.1, 1]]],
    ["contactor.bobina", 90, true, [1, -6, 4, 2], [-0.5, -8, 7, 5.5], [[1, -6, 4, 2], [1.95, -7.5, 2.1, 1]]],
    ["contactor.bobina", 180, false, [2, -7, 2, 4], [-2.15, -8.5, 7.65, 7], [[2, -7, 2, 4], [-0.6, -5.5, 2.1, 1]]],
    ["contactor.bobina", 180, true, [2, -7, 2, 4], [-2.15, -8.5, 7.65, 7], [[2, -7, 2, 4], [-0.6, -5.5, 2.1, 1]]],
    ["contactor.bobina", 270, false, [1, -6, 4, 2], [-0.5, -8, 7, 5.5], [[1, -6, 4, 2], [1.95, -7.5, 2.1, 1]]],
    ["contactor.bobina", 270, true, [1, -6, 4, 2], [-0.5, -8, 7, 5.5], [[1, -6, 4, 2], [1.95, -7.5, 2.1, 1]]],
  ];
  const lista = (k: Caja) => [k.x, k.y, k.ancho, k.alto].map((v) => Number(v.toFixed(6)));

  it.each(ANTES)("%s a %i° (espejado %s): caja del símbolo, de dibujo y de selección sin cambios", (tipo, rot, espejado, simbolo, dibujo, zonas) => {
    const def = SIMBOLOS.find((s) => s.tipo === tipo)!;
    const c = { def, x: 3, y: -5, rotacion: rot as 0 | 90 | 180 | 270, espejado, etiqueta: "K12" };
    expect(lista(cajaSimbolo(def, c))).toEqual(simbolo);
    expect(lista(cajaDibujo(def, c, "K12"))).toEqual(dibujo);
    expect(formaComponente(c).zonas.map(lista)).toEqual(zonas);
  });
});

// ── Lista de referencias cruzadas (T18) ───────────────────────────────────

describe("lista de referencias de la bobina (T18)", () => {
  const FILAS = {
    1: ["NA 13-14 (10, 11)"],
    2: ["NA 13-14 (10, 11)", "NC 21-22 (-120, -345)"],
    5: ["NA 13-14 (10, 11)", "NC 21-22 (24, 11)", "NA 13-14 (-3, 7)", "NA 13-14 (100, 200)", "NC 21-22 (5, 5)"],
  } as const;
  const dentro = (k: Caja, x0: number, y0: number, x1: number, y1: number) =>
    x0 >= k.x - 1e-9 && y0 >= k.y - 1e-9 && x1 <= k.x + k.ancho + 1e-9 && y1 <= k.y + k.alto + 1e-9;
  /** True si dos cajas se tocan (comparten algo más que un borde de ancho cero). */
  const tocan = (a: Caja, b: Caja) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;
  /** Caja de un texto anotado, con `anchoLetra` por letra. */
  const cajaTexto = (tx: { x: number; y: number; texto: string; alto: number; alineacion: string }, anchoLetra: number): Caja => {
    const w = tx.texto.length * tx.alto * anchoLetra;
    const x = tx.alineacion === "derecha" ? tx.x - w : tx.alineacion === "centro" ? tx.x - w / 2 : tx.x;
    return { x, y: tx.y - tx.alto / 2, ancho: w, alto: tx.alto };
  };

  it.each(ORIENTACIONES)("con %o: cada línea se dibuja derecha, con la letra de los bornes y en orden hacia abajo", (t) => {
    const c = { x: 4, y: -6, ...t };
    const g = grabadorConMatriz();
    dibujarSimbolo(g.r, BOBINA_CONTACTOR, c, { etiqueta: "K1", referencias: FILAS[2] });
    const lineas = g.textos.filter((tx) => (FILAS[2] as readonly string[]).includes(tx.texto));
    expect(lineas.map((tx) => tx.texto)).toEqual(FILAS[2]);
    for (const tx of lineas) {
      expect(tx.m).toEqual(IDENTIDAD);
      expect(tx.alto).toBe(ALTO_BORNE);
    }
    expect(lineas[1]!.y - lineas[0]!.y).toBeCloseTo(PASO_REFERENCIAS, 12);
    expect(lineas[1]!.x).toBe(lineas[0]!.x);
  });

  it.each(ORIENTACIONES)("con %o: cajaDibujo cubre la lista entera, también con «WWWW» (1, 2 y 5 filas)", (t) => {
    for (const filas of [FILAS[1], FILAS[2], FILAS[5], ["WWWWWWWWWWWWWWWWWW", "W"]]) {
      const c = { x: -5, y: 2, ...t };
      const k = cajaDibujo(BOBINA_CONTACTOR, c, "K1", filas);
      const g = grabadorConMatriz();
      dibujarSimbolo(g.r, BOBINA_CONTACTOR, c, { etiqueta: "K1", referencias: filas });
      for (const tx of g.textos) {
        const b = cajaTexto(tx, ANCHO_LETRA_MAXIMO);
        expect(dentro(k, b.x, b.y, b.x + b.ancho, b.y + b.alto), `"${tx.texto}"`).toBe(true);
      }
      // La lista agranda la caja; sin lista, la de siempre.
      expect(cajaDibujo(BOBINA_CONTACTOR, c, "K1", [])).toEqual(cajaDibujo(BOBINA_CONTACTOR, c, "K1"));
    }
  });

  it.each(ORIENTACIONES)("con %o: la lista no toca el cuerpo, la etiqueta ni los nombres y marcas de los bornes (S4)", (t) => {
    for (const filas of [FILAS[1], FILAS[2], FILAS[5]]) {
      for (const etiqueta of ["K1", "K12", "WWWWWWWW"]) {
        const c = { x: 3, y: 9, ...t };
        const lista = cajaReferencias(BOBINA_CONTACTOR, c, filas)!;
        const que = `${filas.length} filas, "${etiqueta}"`;
        expect(tocan(lista, cajaSimbolo(BOBINA_CONTACTOR, c)), `cuerpo, ${que}`).toBe(false);
        // La etiqueta, con el ancho promedio y con la letra más ancha.
        const e = cajaEtiqueta(BOBINA_CONTACTOR, c, etiqueta)!;
        const pe = posicionEtiqueta(BOBINA_CONTACTOR, c);
        const eMax = cajaTexto({ x: c.x + pe.x, y: c.y + pe.y, texto: etiqueta, alto: ALTO_ETIQUETA, alineacion: pe.alineacion }, ANCHO_LETRA_MAXIMO);
        expect(tocan(lista, e), `etiqueta, ${que}`).toBe(false);
        expect(tocan(lista, eMax), `etiqueta por exceso, ${que}`).toBe(false);
        // Nombres de bornes, con la letra más ancha, y marcas (punto y trazo de salida, ± grosor).
        const lado = transformarDireccion(BOBINA_CONTACTOR.ladoNombresBornes ?? "izquierda", c);
        for (const b of transformarBornes(BOBINA_CONTACTOR.bornes, c)) {
          const n = posicionNombreBorne(b.x, b.y, b.direccion, lado);
          const nombre = cajaTexto({ x: c.x + n.x, y: c.y + n.y, texto: b.nombre, alto: ALTO_BORNE, alineacion: n.alineacion }, ANCHO_LETRA_MAXIMO);
          expect(tocan(lista, nombre), `borne ${b.nombre}, ${que}`).toBe(false);
          const [vx, vy] = { derecha: [1, 0], izquierda: [-1, 0], abajo: [0, 1], arriba: [0, -1] }[b.direccion];
          const bx = c.x + b.x;
          const by = c.y + b.y;
          const ex = bx + vx! * 0.8;
          const ey = by + vy! * 0.8;
          const marca = { x: Math.min(bx, ex) - 0.2, y: Math.min(by, ey) - 0.2, ancho: Math.abs(ex - bx) + 0.4, alto: Math.abs(ey - by) + 0.4 };
          expect(tocan(lista, marca), `marca ${b.nombre}, ${que}`).toBe(false);
        }
      }
    }
  });

  it("con los nombres A1 y A2 del lado de la lista (180°, o 0° espejado), la lista empieza después de ellos", () => {
    const derecha = cajaReferencias(BOBINA_CONTACTOR, { x: 0, y: 0, rotacion: 0, espejado: false }, FILAS[1])!;
    const a180 = cajaReferencias(BOBINA_CONTACTOR, { x: 0, y: 0, rotacion: 180, espejado: false }, FILAS[1])!;
    const espejada = cajaReferencias(BOBINA_CONTACTOR, { x: 0, y: 0, rotacion: 0, espejado: true }, FILAS[1])!;
    expect(derecha.x).toBeCloseTo(1.5, 12); // cuerpo (1) + 0,5
    expect(a180.x).toBeCloseTo(0.25 + 2 * ALTO_BORNE * ANCHO_LETRA_MAXIMO + 0.25, 12);
    expect(espejada.x).toBeCloseTo(a180.x, 12);
  });

  it("acostada (90° o 270°): debajo del cuerpo, centrada en x", () => {
    for (const rotacion of [90, 270] as const) {
      const c = { x: 10, y: 20, rotacion, espejado: false };
      const k = cajaReferencias(BOBINA_CONTACTOR, c, FILAS[2])!;
      const s = cajaSimbolo(BOBINA_CONTACTOR, c);
      expect(k.y).toBeGreaterThanOrEqual(s.y + s.alto + 0.5 - 1e-9);
      expect(k.x + k.ancho / 2).toBeCloseTo(c.x, 12);
    }
  });

  it("sin lista (o vacía) hace las mismas llamadas al Renderer que antes de T18", () => {
    for (const def of TODOS_LOS_SIMBOLOS) {
      for (const t of ORIENTACIONES) {
        const c = { x: 1, y: 2, ...t };
        const sin = grabador();
        const vacia = grabador();
        dibujarSimbolo(sin.r, def, c, { etiqueta: "K1" });
        dibujarSimbolo(vacia.r, def, c, { etiqueta: "K1", referencias: [] });
        expect(vacia.llamadas).toEqual(sin.llamadas);
        expect(cajaReferencias(def, c, [])).toBeNull();
      }
    }
  });

  it("con los textos apagados (zoom alejado), la lista no se dibuja", () => {
    const g = grabador();
    dibujarSimbolo(g.r, BOBINA_CONTACTOR, { x: 0, y: 0, rotacion: 0, espejado: false }, { etiqueta: "K1", referencias: FILAS[2], textos: false });
    expect(g.llamadas.filter((l) => l[0] === "texto")).toEqual([]);
  });

  it("la lista no es zona para elegir con el mouse", () => {
    const c = { def: BOBINA_CONTACTOR, x: 0, y: 0, rotacion: 0 as const, espejado: false, etiqueta: "K1" };
    expect(formaComponente({ ...c, referencias: FILAS[5] })).toEqual(formaComponente(c));
  });
});
