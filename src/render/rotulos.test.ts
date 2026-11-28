// Nombres de bornes contra el dibujo (C1 de la biblioteca 2): en los 49 símbolos,
// en reposo y accionados, la caja aproximada del nombre de cada borne queda a
// 0,1 de grilla o más de toda primitiva que no sea su propia conexión.
//
// - La caja del nombre sale de `posicionNombreBorne`, con un ancho medio de letra
//   (no el máximo de `cajaDibujo`) y el alto de las mayúsculas: lo que se ve.
// - La conexión del borne (la línea que pasa por el borne o la vertical u
//   horizontal que pasa por el punto de anclaje del nombre) no cuenta: el nombre va
//   a su lado a propósito (`SEPARACION_NOMBRE_X`).
// - Círculos y arcos, como polígonos de 72 lados; los textos propios del símbolo,
//   como su caja.
// - T41: sin excepciones. Los 6 de la 0.1.6 (TM 1P–4P, guardamotor, M trifásico)
//   se miden además girados y reflejados, y su caja de dibujo y sus referencias
//   quedan como en `c516f44`.
import { describe, expect, it } from "vitest";
import { SIMBOLOS } from "../core/symbols";
import { transformarBornes, transformarDireccion, transformarPunto } from "../core/symbols/transformar";
import type { Borne, DefinicionSimbolo, Direccion, Primitiva, Rotacion, Transformacion } from "../core/symbols/tipos";
import { ALTO_BORNE, NOMBRE_ADENTRO, alinearTexto, cajaDibujo, cajaSimbolo, posicionEtiqueta, posicionNombreBorne, posicionReferencias } from "./simbolo";

/** Distancia mínima de un nombre de borne al dibujo, en unidades de grilla. */
const MINIMO = 0.1;
/** Ancho medio de una letra y alto de las mayúsculas, en altos de letra. */
const ANCHO_MEDIO = 0.62;
const ALTO_MAYUSCULA = 0.75;

type Segmento = [number, number, number, number];
interface Caja {
  x: number;
  y: number;
  w: number;
  h: number;
}

function cajaASegmentos({ x, y, w, h }: Caja): Segmento[] {
  return [
    [x, y, x + w, y],
    [x + w, y, x + w, y + h],
    [x + w, y + h, x, y + h],
    [x, y + h, x, y],
  ];
}

function segmentos(p: Primitiva): Segmento[] {
  switch (p.forma) {
    case "linea":
      return [[p.x1, p.y1, p.x2, p.y2]];
    case "rectangulo":
      return cajaASegmentos({ x: p.x, y: p.y, w: p.ancho, h: p.alto });
    case "circulo":
    case "arco": {
      const desde = p.forma === "arco" ? p.desde : 0;
      const barrido = p.forma === "arco" ? ((((p.hasta - p.desde) % 360) + 360) % 360 || 360) : 360;
      const n = 72;
      const punto = (i: number): [number, number] => {
        const a = ((desde + (barrido * i) / n) * Math.PI) / 180;
        return [p.cx + p.r * Math.cos(a), p.cy + p.r * Math.sin(a)];
      };
      return Array.from({ length: n }, (_, i) => [...punto(i), ...punto(i + 1)] as Segmento);
    }
    case "texto": {
      const w = p.texto.length * p.alto * ANCHO_MEDIO;
      const x = p.alineacion === "centro" ? p.x - w / 2 : p.alineacion === "derecha" ? p.x - w : p.x;
      return cajaASegmentos({ x, y: p.y - p.alto / 2, w, h: p.alto });
    }
  }
}

const distanciaPuntoSegmento = (px: number, py: number, [x1, y1, x2, y2]: Segmento): number => {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const l = dx * dx + dy * dy;
  const t = l === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / l));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
};

/** Distancia de una caja a un segmento (0 si se tocan), muestreando el segmento. */
function distanciaCajaSegmento(c: Caja, s: Segmento): number {
  let m = Infinity;
  for (let i = 0; i <= 200; i++) {
    const t = i / 200;
    const px = s[0] + t * (s[2] - s[0]);
    const py = s[1] + t * (s[3] - s[1]);
    const dx = Math.max(c.x - px, 0, px - (c.x + c.w));
    const dy = Math.max(c.y - py, 0, py - (c.y + c.h));
    m = Math.min(m, Math.hypot(dx, dy));
  }
  return m;
}

const DERECHO: Transformacion = { rotacion: 0, espejado: false };

/**
 * Las primitivas transformadas con `t`, como se ven: el espejado primero y la
 * rotación horaria después (`transformarPunto`); los textos, derechos y con su
 * alineación en pantalla (`alinearTexto`).
 */
function transformadas(primitivas: readonly Primitiva[], t: Transformacion): Primitiva[] {
  const P = (x: number, y: number) => transformarPunto(x, y, t);
  return primitivas.map((p): Primitiva => {
    switch (p.forma) {
      case "linea": {
        const a = P(p.x1, p.y1);
        const b = P(p.x2, p.y2);
        return { ...p, x1: a.x, y1: a.y, x2: b.x, y2: b.y };
      }
      case "rectangulo": {
        const a = P(p.x, p.y);
        const b = P(p.x + p.ancho, p.y + p.alto);
        return { ...p, x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), ancho: Math.abs(b.x - a.x), alto: Math.abs(b.y - a.y) };
      }
      case "circulo": {
        const c = P(p.cx, p.cy);
        return { ...p, cx: c.x, cy: c.y };
      }
      case "arco": {
        const c = P(p.cx, p.cy);
        const [desde, hasta] = t.espejado ? [180 - p.hasta, 180 - p.desde] : [p.desde, p.hasta];
        return { ...p, cx: c.x, cy: c.y, desde: desde + t.rotacion, hasta: hasta + t.rotacion };
      }
      case "texto": {
        const q = P(p.x, p.y);
        return { ...p, x: q.x, y: q.y, alineacion: alinearTexto(p, t) };
      }
    }
  });
}

const HACIA_AFUERA: Record<Direccion, readonly [number, number]> = { derecha: [1, 0], abajo: [0, 1], izquierda: [-1, 0], arriba: [0, -1] };

/** La caja visible del nombre de `b` (ya transformado, con su lado en pantalla) y el punto de anclaje sobre la conexión. */
function nombre(b: Borne, lado: Direccion): { caja: Caja; ancla: [number, number] } {
  const adentro = b.nombreAdentro ?? NOMBRE_ADENTRO;
  const n = posicionNombreBorne(b.x, b.y, b.direccion, lado, adentro);
  const w = b.nombre.length * ALTO_BORNE * ANCHO_MEDIO;
  const h = ALTO_BORNE * ALTO_MAYUSCULA;
  const x = n.alineacion === "izquierda" ? n.x : n.alineacion === "derecha" ? n.x - w : n.x - w / 2;
  const [vx, vy] = HACIA_AFUERA[b.direccion];
  return { caja: { x, y: n.y - h / 2, w, h }, ancla: [b.x - vx * adentro, b.y - vy * adentro] };
}

/** ¿Es la conexión del borne? Pasa por el borne, o es recta (vertical u horizontal) por el ancla. */
function esConexion(s: Segmento, b: Borne, ancla: [number, number]): boolean {
  if (distanciaPuntoSegmento(b.x, b.y, s) < 1e-6) return true;
  const recta = Math.abs(s[0] - s[2]) < 1e-6 || Math.abs(s[1] - s[3]) < 1e-6;
  return recta && distanciaPuntoSegmento(ancla[0], ancla[1], s) < 1e-6;
}

/** La menor distancia de cada nombre de borne al dibujo `primitivas`, con `def` colocado con `t`, como «tipo · borne · estado». */
function distancias(def: DefinicionSimbolo, primitivas: readonly Primitiva[], estado: string, t: Transformacion = DERECHO): [string, number][] {
  const dibujo = transformadas(primitivas, t);
  return transformarBornes(def.bornes, t).map((b) => {
    const { caja, ancla } = nombre(b, transformarDireccion(b.ladoNombre ?? def.ladoNombresBornes ?? "izquierda", t));
    let m = Infinity;
    for (const p of dibujo) for (const s of segmentos(p)) if (!esConexion(s, b, ancla)) m = Math.min(m, distanciaCajaSegmento(caja, s));
    return [`${def.tipo} · ${b.nombre} · ${estado}`, m];
  });
}

/** Distancias de `def` en reposo y accionado. */
function ambos(def: DefinicionSimbolo, t: Transformacion = DERECHO): [string, number][] {
  return [...distancias(def, def.primitivas, "reposo", t), ...(def.primitivasAccionado ? distancias(def, def.primitivasAccionado, "accionado", t) : [])];
}

/** Los 6 de la 0.1.6 que arregló T41. */
const SEIS = [
  "proteccion.termomagnetica_unipolar",
  "proteccion.termomagnetica_bipolar",
  "proteccion.termomagnetica_tripolar",
  "proteccion.termomagnetica_tetrapolar",
  "proteccion.guardamotor",
  "motor.trifasico",
] as const;

const ORIENTACIONES: Transformacion[] = ([0, 90, 180, 270] as Rotacion[]).flatMap((rotacion) => [
  { rotacion, espejado: false },
  { rotacion, espejado: true },
]);

/** Los bornes como en `c516f44`: sin `nombreAdentro` y sin el `ladoNombre` de la W (la caja y las referencias no miran la cruz). */
function comoAntes(def: DefinicionSimbolo): DefinicionSimbolo {
  return { ...def, bornes: def.bornes.map((b) => ({ nombre: b.nombre, x: b.x, y: b.y, direccion: b.direccion })) };
}

const buscar = (tipo: string) => SIMBOLOS.find((d) => d.tipo === tipo)!;

describe("nombres de bornes contra el dibujo (C1, sin excepciones desde T41)", () => {
  const todos = SIMBOLOS.filter((d) => d.mostrarNombresBornes !== false).flatMap((d) => ambos(d));
  const cerca = todos.filter(([, m]) => m < MINIMO);

  it(`ningún nombre queda a menos de ${MINIMO} de grilla de una primitiva, en reposo ni accionado`, () => {
    expect(cerca.map(([q, m]) => `${q}: ${m.toFixed(2)}`)).toEqual([]);
  });

  it("mide los 49 símbolos con nombres visibles", () => {
    expect(SIMBOLOS).toHaveLength(49);
    expect(todos.length).toBeGreaterThan(100);
  });

  it("nombreAdentro solo en las TM y el guardamotor; ladoNombre solo en la EV biestable (C1) y el motor trifásico", () => {
    expect(SIMBOLOS.filter((d) => d.bornes.some((b) => b.nombreAdentro !== undefined)).map((d) => d.tipo)).toEqual(SEIS.slice(0, 5));
    expect(SIMBOLOS.filter((d) => d.bornes.some((b) => b.ladoNombre !== undefined)).map((d) => d.tipo).sort()).toEqual(
      ["motor.trifasico", "valvula.biestable"].sort(),
    );
  });

  it.each(SEIS)("%s: a 0,2 de grilla o más en las 8 orientaciones, en reposo y accionado", (tipo) => {
    const def = buscar(tipo);
    const minimo = Math.min(...ORIENTACIONES.flatMap((t) => ambos(def, t).map(([, m]) => m)));
    expect(minimo).toBeGreaterThanOrEqual(0.2);
  });

  it.each(SEIS)("%s: la caja de dibujo y las referencias, como en c516f44, en las 8 orientaciones", (tipo) => {
    const def = buscar(tipo);
    const antes = comoAntes(def);
    for (const t of ORIENTACIONES) {
      const c = { x: 7, y: 11, ...t };
      expect(cajaDibujo(def, c, "Q12", ["/3.4", "/5.6"])).toEqual(cajaDibujo(antes, c, "Q12", ["/3.4", "/5.6"]));
      for (const n of [1, 3]) expect(posicionReferencias(def, t, n)).toEqual(posicionReferencias(antes, t, n));
    }
  });

  it("motor trifásico: la W queda dentro de la caja del símbolo (no invade un vecino a 1 de grilla), lejos de la etiqueta y sin PE", () => {
    const def = buscar("motor.trifasico");
    expect(def.bornes.map((b) => b.nombre)).toEqual(["U", "V", "W"]);
    for (const t of ORIENTACIONES) {
      const que = `${t.rotacion}° ${t.espejado ? "espejado" : "derecho"}`;
      const s = cajaSimbolo(def, { x: 0, y: 0, ...t });
      const w = transformarBornes(def.bornes, t).find((b) => b.nombre === "W")!;
      const { caja } = nombre(w, transformarDireccion(w.ladoNombre!, t));
      expect(caja.x, que).toBeGreaterThanOrEqual(s.x);
      expect(caja.x + caja.w, que).toBeLessThanOrEqual(s.x + s.ancho);
      expect(caja.y, que).toBeGreaterThanOrEqual(s.y);
      expect(caja.y + caja.h, que).toBeLessThanOrEqual(s.y + s.alto);
      // La etiqueta va afuera de la caja del símbolo (a la izquierda o arriba).
      const e = posicionEtiqueta(def, t);
      expect(e.x <= s.x || e.y <= s.y, que).toBe(true);
    }
  });

  it("informa la distancia final de los 6 (derechos y en las 8 orientaciones)", () => {
    const filas = SEIS.map((tipo) => {
      const def = buscar(tipo);
      const derecho = Math.min(...ambos(def).map(([, m]) => m));
      const peor = Math.min(...ORIENTACIONES.flatMap((t) => ambos(def, t).map(([, m]) => m)));
      return `${tipo}: ${derecho.toFixed(3)} derecho, ${peor.toFixed(3)} en la peor orientación`;
    });
    console.log(filas.join("\n"));
    expect(filas).toHaveLength(6);
  });
});
