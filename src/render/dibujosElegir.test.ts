// Elegir dibujos y rehacer solo lo que cambia (T64, docs/plan-T64.md).
import { describe, expect, it } from "vitest";
import type { Dibujo } from "../core/model/dibujos";
import { buscarSimbolo } from "../core/symbols";
import { seTocan, type Caja } from "./camara";
import { DETALLE_COMPLETO } from "./detalle";
import { DibujosEscena, INTERLINEADO } from "./dibujos";
import { EscenaEditable, type ModoRectangulo } from "./escenaEditable";
import type { Renderer } from "./renderer";

type T = "continuo" | "rayas";
const linea = (id: string, x1: number, y1: number, x2: number, y2: number, trazo: T = "continuo"): Dibujo => ({ id, tipo: "linea", x1, y1, x2, y2, trazo });
const rect = (id: string, x: number, y: number, ancho: number, alto: number, trazo: T = "continuo"): Dibujo => ({ id, tipo: "rectangulo", x, y, ancho, alto, trazo });
const texto = (id: string, x: number, y: number, t: string, tamano: "chico" | "grande" = "chico"): Dibujo => ({ id, tipo: "texto", x, y, texto: t, tamano });
const escenaCon = (...lista: Dibujo[]) => {
  const e = new EscenaEditable();
  e.ponerDibujos(lista);
  return e;
};

describe("elegir dibujos", () => {
  const escena = () => escenaCon(rect("marco", 0, 0, 40, 20), linea("diagonal", 0, 30, 30, 60), texto("nota", 50, 0, "Tablero\nMando"));

  it("el rectángulo, por sus cuatro lados y no por adentro", () => {
    const e = escena();
    for (const [x, y] of [[20, 0], [40, 10], [20, 20], [0, 10], [0, 0], [40.1, 20.1]] as const) expect(e.idEnPunto(x, y, 0.15), `${x}, ${y}`).toBe("marco");
    for (const [x, y] of [[20, 10], [1, 1], [0.2, 10], [-0.2, 10], [41, 21]] as const) expect(e.idEnPunto(x, y, 0.15), `${x}, ${y}`).toBeNull();
  });

  it("la línea, por el trazo y no por su caja; el texto, por su caja con todos los renglones", () => {
    const e = escena();
    expect([[15, 45], [15.1, 45], [15.5, 45], [0, 60], [31, 61]].map(([x, y]) => e.idEnPunto(x!, y!, 0.15))).toEqual(["diagonal", "diagonal", null, null, null]);
    expect([[51, 0], [51, INTERLINEADO], [51, 2 * INTERLINEADO], [49, 0]].map(([x, y]) => e.idEnPunto(x!, y!, 0))).toEqual(["nota", "nota", null, null]);
  });

  it("gana el cable, después el símbolo y después el dibujo; entre dibujos, el de arriba", () => {
    const e = new EscenaEditable([["c1", { def: buscarSimbolo("pulsador.na")!, x: 0, y: 0, rotacion: 0, espejado: false, etiqueta: "" }]]);
    e.ponerDibujos([linea("d1", -10, 0, 10, 0), linea("d2", -10, 0, 10, 0, "rayas")]);
    expect([e.idEnPunto(0, 0, 0.15), e.idEnPunto(8, 0, 0.15)]).toEqual(["c1", "d2"]);
    e.ponerCable("w1", { puntos: [-20, 0, 20, 0], libres: [] });
    expect([e.idEnPunto(0, 0, 0.15), e.idEnPunto(8, 0, 0.15)]).toEqual(["w1", "w1"]);
    // Lo que usa el clic de Simular no los ve.
    expect(e.componenteEnPunto(8, 0, 0.15)).toBeNull();
  });

  it("recuadro: «contiene», enteros adentro; «toca», solo si toca el trazo", () => {
    const e = escena();
    const en = (x: number, y: number, ancho: number, alto: number, modo: ModoRectangulo) => e.idsEnCaja({ x, y, ancho, alto }, modo);
    expect(en(0, 0, 40, 20, "contiene")).toEqual(["marco"]);
    expect(en(0, 0, 39.9, 20, "contiene")).toEqual([]);
    expect(en(-5, -5, 100, 100, "contiene")).toEqual(["marco", "diagonal", "nota"]);
    expect(en(5, 5, 10, 10, "toca")).toEqual([]); // adentro del marco, sin tocar un lado
    expect(en(35, 5, 10, 10, "toca")).toEqual(["marco"]);
    expect(en(0, 50, 10, 10, "toca")).toEqual([]); // la caja de la diagonal sí, ella no
    expect(en(14, 44, 2, 2, "toca")).toEqual(["diagonal"]);
    expect(en(51, -3, 1, 3, "toca")).toEqual(["nota"]);
  });
});

/** Lo que pintan los dibujos de la escena en `visible`, como texto. */
function pintado(e: EscenaEditable, visible: Caja): string {
  const pedidos: unknown[] = [];
  const r = {
    estilo: () => undefined,
    lineas: (s: ArrayLike<number>, n: number) => pedidos.push(Array.from({ length: n * 4 }, (_, i) => s[i])),
    texto: (...a: unknown[]) => pedidos.push(a),
  } as unknown as Renderer;
  (e as unknown as { dibujos: DibujosEscena | null }).dibujos?.dibujar(r, { escala: 20, colores: { simbolo: "#s", borne: "#b" }, visible, detalle: DETALLE_COMPLETO });
  return JSON.stringify(pedidos);
}

// Ajuste 4: lo que se rehace alcanza. Todo mosaico donde se pinta algo distinto
// toca alguna de las cajas a rehacer. La imagen, píxel por píxel, en el humo.
describe("rehacer por lados", () => {
  const mosaicos = (lado: number): Caja[] => Array.from({ length: 400 }, (_, i) => ({ x: ((i % 20) - 10) * lado, y: (Math.floor(i / 20) - 10) * lado, ancho: lado, alto: lado }));

  it.each<[string, Dibujo, Dibujo | null]>([
    ["un rectángulo grande que se mueve", rect("d", -120, -100, 240, 200), rect("d", -117, -98, 240, 200)],
    ["a rayas", rect("d", -120, -100, 240, 200, "rayas"), rect("d", -113, -100, 240, 200, "rayas")],
    ["una línea inclinada larga", linea("d", -120, -100, 120, 90, "rayas"), linea("d", -110, -110, 125, 80, "rayas")],
    ["un texto", texto("d", -40, 3, "Tablero principal\nMando", "grande"), texto("d", 60, 8, "Tablero principal\nMando", "grande")],
    ["uno que se borra", rect("d", -120, -100, 240, 200), null],
  ])("%s, y al deshacer", (_, uno, otro) => {
    for (const [antes, despues] of [[uno, otro], [otro, uno]] as const) {
      const listas = [antes, despues].map((d) => (d ? [d] : []));
      const [a, b] = listas.map((l) => escenaCon(...l));
      const rehacer = escenaCon(...listas[0]!).cambiarDibujos(listas[1]!, ["d"]);
      for (const lado of [12.8, 41.3]) {
        let cambian = 0;
        let rehechos = 0;
        for (const v of mosaicos(lado)) {
          const pisa = rehacer.some((k) => seTocan(k, v));
          if (pisa) rehechos++;
          if (pintado(a!, v) === pintado(b!, v)) continue;
          cambian++;
          expect(pisa, JSON.stringify(v)).toBe(true);
        }
        expect(cambian).toBeGreaterThan(0);
        // Y no se rehace la caja entera (casi los 400).
        if (lado === 12.8) expect(rehechos).toBeLessThan(200);
      }
    }
  });

  it("oculto no lo pinta la capa estática; si cambia así, no hay nada que rehacer hasta mostrarlo", () => {
    const v: Caja = { x: -5, y: -5, ancho: 30, alto: 30 };
    const e = escenaCon(rect("d", 0, 0, 8, 8));
    const antes = pintado(e, v);
    expect(e.ocultarDibujo("d")).toHaveLength(4);
    expect([pintado(e, v), e.ocultarDibujo("d")]).toEqual(["[]", []]);
    expect(e.cambiarDibujos([rect("d", 2, 0, 8, 8)], ["d"])).toEqual([]);
    expect(e.mostrarDibujo("d")).toHaveLength(4);
    expect(pintado(e, v)).not.toBe(antes);
    expect(e.mostrarDibujo("d")).toEqual([]);
  });
});
