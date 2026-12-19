// Los dibujos en la capa estática (T62, docs/plan-T62.md): orden de pintado,
// recorte, rayas, textos de varias líneas y el caché de textos.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Dibujo } from "../core/model/dibujos";
import { buscarSimbolo } from "../core/symbols";
import { Camara, type Caja } from "./camara";
import { Capas } from "./capas";
import { DETALLE_COMPLETO } from "./detalle";
import { ALTO_TEXTO, DibujosEscena, INTERLINEADO, MARGEN_DIBUJO, RAYA_DIBUJO } from "./dibujos";
import { EscenaEditable } from "./escenaEditable";
import { contextoFalso, fabricaFalsa, llamadasA, Path2DFalso } from "./falsos";
import type { Renderer } from "./renderer";
import { LADO_PAGINA } from "./textos";

const COLORES = { simbolo: "#s", borne: "#b", dibujo: "#d" };
const linea = (x1: number, y1: number, x2: number, y2: number, trazo: "continuo" | "rayas" = "continuo"): Dibujo => ({ id: "l", tipo: "linea", x1, y1, x2, y2, trazo });
const rect = (x: number, y: number, ancho: number, alto: number, trazo: "continuo" | "rayas" = "continuo"): Dibujo => ({ id: "r", tipo: "rectangulo", x, y, ancho, alto, trazo });
const texto = (x: number, y: number, t: string, tamano: "chico" | "medio" | "grande" = "chico"): Dibujo => ({ id: "t", tipo: "texto", x, y, texto: t, tamano });

/** Un Renderer que anota lo que le piden. */
function anotador() {
  const pedidos: unknown[][] = [];
  const r = {
    estilo: (e: unknown) => pedidos.push(["estilo", e]),
    lineas: (s: ArrayLike<number>, n: number) => pedidos.push(["lineas", Array.from({ length: n * 4 }, (_, i) => s[i])]),
    texto: (...a: unknown[]) => pedidos.push(["texto", ...a]),
    volcarTextos: () => pedidos.push(["volcarTextos"]),
  } as unknown as Renderer;
  return { r, pedidos, de: (que: string) => pedidos.filter((p) => p[0] === que).map((p) => p.slice(1)) };
}
const pintar = (lista: Dibujo[], visible: Caja, textos = true) => {
  const a = anotador();
  const tocan = new DibujosEscena(lista).dibujar(a.r, { escala: 20, colores: COLORES, visible, detalle: { ...DETALLE_COMPLETO, textos } });
  return { ...a, tocan };
};
const VISTA: Caja = { x: 0, y: 0, ancho: 20, alto: 20 };
const tramosDe = (p: ReturnType<typeof pintar>) => (p.de("lineas")[0]?.[0] as number[] | undefined) ?? [];

describe("DibujosEscena", () => {
  it("líneas y rectángulos, en un solo trazo con el color propio", () => {
    const p = pintar([linea(1, 1, 9, 4), rect(2, 2, 5, 3)], VISTA);
    expect(p.pedidos).toEqual([
      ["estilo", { trazo: "#d", relleno: "#d", grosor: 0.1 }],
      ["lineas", [1, 1, 9, 4, 2, 2, 7, 2, 7, 2, 7, 5, 2, 5, 7, 5, 2, 2, 2, 5]],
    ]);
    expect(p.tocan).toBe(2);
  });

  it("fuera de la vista no se pinta; en el borde, sí", () => {
    const m = MARGEN_DIBUJO;
    expect(pintar([linea(20 + m, 0, 20 + m, 5), rect(20, 20, 4, 4), texto(-3, 5, "abc")], VISTA).tocan).toBe(3);
    const afuera = [linea(20.1 + m, 0, 20.1 + m, 5), linea(0, -1.1 - m, 20, -1.1 - m), rect(30, 30, 4, 4), texto(40, 5, "abc"), texto(0, 40, "abc")];
    expect(pintar(afuera, VISTA)).toMatchObject({ tocan: 0, pedidos: [] });
  });

  it("una vista adentro de un rectángulo enorme no dibuja nada, y sobre un lado, solo ese", () => {
    expect(pintar([rect(-10_000, -10_000, 20_000, 20_000, "rayas")], VISTA).pedidos).toEqual([]);
    expect(tramosDe(pintar([rect(-10_000, 5, 20_000, 5_000)], VISTA))).toEqual([-10_000, 5, 10_000, 5]);
  });

  it("una línea inclinada cuya caja toca la vista y ella no, no se dibuja", () => {
    expect(pintar([linea(-100, 10, 10, 120)], VISTA).pedidos).toEqual([]);
  });

  it("rayas: solo las que tocan la vista, en el mismo lugar desde cualquier mosaico", () => {
    const l = linea(-10_000, 3, 10_000, 3, "rayas");
    const t = tramosDe(pintar([l], VISTA));
    expect(t.length / 4).toBeLessThanOrEqual(12);
    for (let i = 0; i < t.length; i += 4) {
      expect((t[i]! + 10_000) % (2 * RAYA_DIBUJO)).toBe(0);
      expect(t[i + 2]! - t[i]!).toBe(RAYA_DIBUJO);
    }
    // Dos vistas vecinas dibujan entre las dos lo mismo que una del doble.
    const rayas = (v: Caja) => {
      const q = tramosDe(pintar([l, linea(0, 0, 37, 19, "rayas")], v));
      return Array.from({ length: q.length / 4 }, (_, i) => q.slice(i * 4, i * 4 + 4).join());
    };
    const juntas = new Set([...rayas(VISTA), ...rayas({ ...VISTA, x: 20 })]);
    expect(juntas).toEqual(new Set(rayas({ ...VISTA, ancho: 40 })));
  });

  it("la última raya se corta en la punta", () => {
    expect(tramosDe(pintar([linea(0, 0, 4, 3, "rayas")], VISTA))).toEqual([0, 0, 0.8, 0.6, 1.6, 1.2, 2.4000000000000004, 1.7999999999999998, 3.2, 2.4, 4, 3]);
  });

  it("texto de varias líneas: un renglón debajo del otro, sin los vacíos, hasta 10", () => {
    const p = pintar([texto(2, 3, "uno\n\ntres", "medio")], VISTA);
    const alto = ALTO_TEXTO.medio;
    expect(p.de("texto")).toEqual([
      [2, 3, "uno", alto],
      [2, 3 + 2 * alto * INTERLINEADO, "tres", alto],
    ]);
    const diez = Array.from({ length: 10 }, (_, i) => `l${i}`).join("\n");
    expect(pintar([texto(0, 1, diez)], VISTA).de("texto")).toHaveLength(10);
    // Solo los renglones que tocan la vista.
    const bajos = pintar([texto(0, 15, diez)], VISTA).de("texto").map((t) => t[2]);
    expect(bajos).toEqual(["l0", "l1", "l2", "l3", "l4"]);
  });

  it("los textos se vuelcan ahí mismo; con el zoom lejano no se dibujan", () => {
    expect(pintar([texto(1, 1, "a"), linea(0, 0, 5, 0)], VISTA).pedidos.map((x) => x[0])).toEqual(["estilo", "lineas", "texto", "volcarTextos"]);
    expect(pintar([texto(1, 1, "a")], VISTA, false).pedidos).toEqual([]);
    expect(pintar([linea(0, 0, 5, 0)], VISTA).de("volcarTextos")).toEqual([]);
  });

  it("sin color de dibujo, el de los símbolos", () => {
    const a = anotador();
    new DibujosEscena([linea(0, 0, 1, 0)]).dibujar(a.r, { escala: 20, colores: { simbolo: "#s", borne: "#b" }, visible: VISTA, detalle: DETALLE_COMPLETO });
    expect(a.de("estilo")).toEqual([[{ trazo: "#s", relleno: "#s", grosor: 0.1 }]]);
  });
});

describe("EscenaEditable con dibujos", () => {
  const def = buscarSimbolo("pulsador.na")!;
  const k1 = { def, x: 0, y: 0, rotacion: 0, espejado: false, etiqueta: "S1" } as const;

  it("entran en la caja para encuadrar; no en las cuentas ni al elegir", () => {
    const e = new EscenaEditable([["c1", k1]]);
    const sin = e.caja!;
    e.ponerDibujos([rect(20, 0, 10, 8)]);
    expect(e.cantidadDibujos).toBe(1);
    expect(e.caja!.x + e.caja!.ancho).toBe(30);
    expect([e.cantidad, e.idEnPunto(20, 4, 1), e.idsEnCaja({ x: -50, y: -50, ancho: 200, alto: 200 }, "toca")]).toEqual([1, null, ["c1"]]);
    e.ponerDibujos([]);
    expect(e.caja).toEqual(sin);
    const solo = new EscenaEditable();
    solo.ponerDibujos([linea(1, 2, 5, 4)]);
    expect(solo.caja).toEqual({ x: 1, y: 2, ancho: 4, alto: 2 });
  });
});

describe("dibujos en los mosaicos", () => {
  beforeEach(() => vi.stubGlobal("Path2D", Path2DFalso));
  afterEach(() => vi.unstubAllGlobals());

  /** Una escena con un cable, un símbolo y `lista`, dibujada hasta nítido al 100 %. */
  function armar(lista: Dibujo[]) {
    const e = new EscenaEditable([["c1", { def: buscarSimbolo("pulsador.na")!, x: 6, y: 6, rotacion: 0, espejado: false, etiqueta: "S1" }]]);
    e.ponerCable("w1", { puntos: [2, 2, 10, 2], libres: [] });
    e.ponerDibujos(lista);
    const f = fabricaFalsa();
    const principal = contextoFalso(800, 600);
    const capas = new Capas(principal.ctx, f.crear, () => 0);
    capas.colores = { ...capas.colores, simbolo: "#s", dibujo: "#d" };
    capas.contenido = e;
    const camara = new Camara();
    const cuadro = () => capas.dibujar(camara, 800, 600, 1, 0);
    while (cuadro().pendiente);
    // Las páginas del caché de textos (las otras transparentes son la grilla y la sonda).
    const paginas = new Set(f.transparentes.filter((t) => t.canvas.width === LADO_PAGINA).map((t) => t.canvas as unknown));
    return { f, cuadro, paginas, capas };
  }

  it("se pintan antes que los cables y los símbolos, también sus textos del caché", () => {
    const { f, paginas } = armar([linea(0, 0, 9, 0), texto(3, 2, "Mando")]);
    const mosaico = f.opacos.map((o) => o.llamadas).find((l) => l.some((x) => x[0] === "stroke" && x.length > 1) && l.some((x) => x[0] === "=strokeStyle" && x[1] === "#d"))!;
    const primera = (que: (l: unknown[]) => boolean) => mosaico.findIndex(que);
    const colorDibujo = primera((l) => l[0] === "=strokeStyle" && l[1] === "#d");
    const copiaTexto = primera((l) => l[0] === "drawImage" && paginas.has(l[1]));
    const colorCable = primera((l) => l[0] === "=strokeStyle" && l[1] === "#s");
    const trazoSimbolo = primera((l) => l[0] === "stroke" && l.length > 1);
    expect(colorDibujo).toBeGreaterThan(0);
    expect(copiaTexto).toBeGreaterThan(colorDibujo);
    expect(colorCable).toBeGreaterThan(copiaTexto);
    expect(trazoSimbolo).toBeGreaterThan(colorCable);
    // Y la etiqueta del símbolo se copia después, encima.
    expect(mosaico.filter((l) => l[0] === "drawImage" && paginas.has(l[1])).length).toBeGreaterThan(1);
    expect(mosaico.findLastIndex((l) => l[0] === "drawImage" && paginas.has(l[1]))).toBeGreaterThan(trazoSimbolo);
  });

  it("un texto de más de 512 px no vacía el caché en cada mosaico: las etiquetas siguen saliendo de él (ajuste 2)", () => {
    const largo = "x".repeat(200);
    const { f } = armar([texto(-5, 4, largo, "grande")]);
    const letras = f.opacos.flatMap((o) => llamadasA(o.llamadas, "fillText")).map((l) => l[0]);
    expect(new Set(letras)).toEqual(new Set([largo]));
    // Cada etiqueta se dibujó una sola vez en el caché, y nunca se vació después de usarlo.
    const pagina = f.transparentes.find((t) => llamadasA(t.llamadas, "fillText").some((l) => l[0] === "S1"))!.llamadas;
    expect(llamadasA(pagina, "fillText").filter((l) => l[0] === "S1")).toHaveLength(1);
    const primerTexto = pagina.findIndex((l) => l[0] === "fillText");
    expect(pagina.slice(primerTexto).filter((l) => l[0] === "clearRect")).toEqual([]);
  });

  it("quieto, no rehace ningún mosaico ni pide otro cuadro", () => {
    const { cuadro } = armar([linea(0, 0, 9, 5, "rayas"), texto(3, 2, "a\nb")]);
    expect(cuadro()).toMatchObject({ mosaicos: 0, pendiente: false, esperar: 0 });
  });
});
