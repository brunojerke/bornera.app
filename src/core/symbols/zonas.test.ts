// Zonas de clic (T44; docs/plan-T44.md §2): `aLocal` deshace `transformarPunto`
// y `zonaDeClic` reconoce el polo del fusible, el «T» del diferencial y el
// bloque del guardamotor en las 8 orientaciones. El «T» entra en la caja de
// hoy, a 0,1 o más del borde del cuerpo y del resto del dibujo (ajuste 6).
import { describe, expect, it } from "vitest";
import { buscarSimbolo, polosDe, SIMBOLOS, validarDefinicion, type DefinicionSimbolo, type Rotacion, type Transformacion } from ".";
import { aLocal, transformarPunto } from "./transformar";
import { zonaDeClic } from "./zonas";

const ORIENTACIONES: Transformacion[] = ([0, 90, 180, 270] as Rotacion[]).flatMap((rotacion) => [
  { rotacion, espejado: false },
  { rotacion, espejado: true },
]);
const nombre = (t: Transformacion) => `${t.rotacion}°${t.espejado ? " espejado" : ""}`;

function def(tipo: string): DefinicionSimbolo {
  const d = buscarSimbolo(tipo);
  if (!d) throw new Error(`Sin ${tipo}`);
  return d;
}

/** El punto local (lx, ly) del símbolo colocado en (cx, cy) con `t`, en la hoja. */
function enHoja(lx: number, ly: number, cx: number, cy: number, t: Transformacion) {
  const p = transformarPunto(lx, ly, t);
  return { x: p.x + cx, y: p.y + cy };
}

const DIFERENCIALES = ["proteccion.diferencial_bipolar", "proteccion.diferencial_tripolar", "proteccion.diferencial_tetrapolar"];

describe("aLocal (T44)", () => {
  it.each(ORIENTACIONES.map((t) => [nombre(t), t] as const))("deshace transformarPunto: %s", (_, t) => {
    for (const [x, y] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [-2.5, 0.35],
      [3, -1.75],
    ] as const) {
      const p = transformarPunto(x, y, t);
      expect(aLocal(p.x, p.y, t)).toEqual({ x: x + 0, y: y + 0 });
    }
  });
});

describe("zonaDeClic (T44): giradas y espejadas", () => {
  it.each(ORIENTACIONES.map((t) => [nombre(t), t] as const))("fusible tripolar: cada polo, %s", (_, t) => {
    const d = def("proteccion.fusible_tripolar");
    polosDe(d).forEach(([arriba], i) => {
      const b = d.bornes.find((k) => k.nombre === arriba)!;
      for (const ly of [-1.5, 0, 0.7]) {
        const p = enHoja(b.x + 0.3, ly, 10, -4, t);
        expect(zonaDeClic(d, 10, -4, t, p.x, p.y), `polo ${i}, y ${ly}`).toEqual({ disparo: false, polo: i });
      }
    });
  });

  it.each(ORIENTACIONES.flatMap((t) => DIFERENCIALES.map((tipo) => [tipo, nombre(t), t] as const)))("%s: el «T» dispara y el resto es la palanca, %s", (tipo, _, t) => {
    const d = def(tipo);
    const z = d.zonaDisparo!;
    const centro = enHoja(z.x + z.ancho / 2, z.y + z.alto / 2, 3, 7, t);
    expect(zonaDeClic(d, 3, 7, t, centro.x, centro.y).disparo).toBe(true);
    // Sobre el primer polo (la cuchilla) y sobre el bloque IΔ: palanca.
    const polo = d.bornes.find((k) => k.nombre === "1")!;
    for (const [lx, ly] of [
      [polo.x, -1],
      [z.x + z.ancho / 2, -1],
    ] as const) {
      const p = enHoja(lx, ly, 3, 7, t);
      expect(zonaDeClic(d, 3, 7, t, p.x, p.y).disparo, `(${lx}, ${ly})`).toBe(false);
    }
    // Con la tolerancia del clic, justo afuera del cuadro también dispara.
    const borde = enHoja(z.x - 0.1, z.y + z.alto / 2, 3, 7, t);
    expect([zonaDeClic(d, 3, 7, t, borde.x, borde.y).disparo, zonaDeClic(d, 3, 7, t, borde.x, borde.y, 0.15).disparo]).toEqual([false, true]);
  });

  it.each(ORIENTACIONES.map((t) => [nombre(t), t] as const))("guardamotor: el bloque dispara, los polos no, %s", (_, t) => {
    const d = def("proteccion.guardamotor");
    const z = d.zonaDisparo!;
    for (const ly of [-1, 0, 0.9]) {
      const p = enHoja(z.x + z.ancho / 2, ly, -5, 2, t);
      expect(zonaDeClic(d, -5, 2, t, p.x, p.y).disparo, `y ${ly}`).toBe(true);
    }
    for (const lx of [-2, 0, 2]) {
      const p = enHoja(lx, 0.5, -5, 2, t);
      expect(zonaDeClic(d, -5, 2, t, p.x, p.y)).toEqual({ disparo: false, polo: (lx + 2) / 2 });
    }
  });
});

describe("zona de disparo en la definición (T44)", () => {
  it("solo el diferencial (2P, 3P, 4P) y el guardamotor la llevan", () => {
    expect(SIMBOLOS.filter((d) => d.zonaDisparo !== undefined).map((d) => d.tipo).sort()).toEqual([...DIFERENCIALES, "proteccion.guardamotor"].sort());
  });

  it.each(DIFERENCIALES)("%s: el «T» entra en la caja de hoy, a 0,1 o más del borde del cuerpo, del bloque IΔ y del toroide (ajuste 6)", (tipo) => {
    const d = def(tipo);
    const z = d.zonaDisparo!;
    const { ancho, alto } = d.tamano;
    expect(z.x).toBeGreaterThanOrEqual(-ancho / 2 + 0.1);
    expect(z.y).toBeGreaterThanOrEqual(-alto / 2 + 0.1);
    expect(z.y + z.alto).toBeLessThanOrEqual(alto / 2 - 0.1);
    // Los otros rectángulos: el bloque IΔ (arriba) y la banda del toroide (abajo); el cuadro del «T» es uno de ellos.
    const otros = d.primitivas.filter((p) => p.forma === "rectangulo" && !(p.x === z.x && p.y === z.y && p.ancho === z.ancho && p.alto === z.alto));
    expect(otros).toHaveLength(2);
    for (const p of otros) {
      if (p.forma !== "rectangulo") continue;
      const separados = p.y + p.alto <= z.y - 0.1 || p.y >= z.y + z.alto + 0.1;
      expect(separados, `${JSON.stringify(p)}`).toBe(true);
    }
    // El texto «T», centrado en su cuadro, en los dos dibujos.
    for (const ps of [d.primitivas, d.primitivasAccionado!]) {
      const t = ps.find((p) => p.forma === "texto" && p.texto === "T");
      expect(t).toMatchObject({ x: z.x + z.ancho / 2, y: z.y + z.alto / 2, alto: 0.4 });
    }
  });

  it("validarDefinicion: fuera de la caja o en un símbolo que no es protección, error", () => {
    const d = def("proteccion.guardamotor");
    expect(validarDefinicion(d)).toEqual([]);
    expect(validarDefinicion({ ...d, zonaDisparo: { x: -4.5, y: 0, ancho: 1, alto: 1 } })).toContain("La zona de disparo sale de la caja del símbolo.");
    expect(validarDefinicion({ ...def("pulsador.na"), zonaDisparo: { x: 0, y: 0, ancho: 0.5, alto: 0.5 } })).toContain("Solo una protección lleva zona de disparo.");
  });
});
