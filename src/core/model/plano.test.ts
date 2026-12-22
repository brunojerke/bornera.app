// El marco y su rótulo en el núcleo (T68): medidas, centrado y el comando.
import { describe, expect, it } from "vitest";
import { marchaParada } from "../circuitos/marchaParada";
import { deserializar, serializar } from "../io";
import { ORIENTACIONES, problemasPlano, TAMANOS_PLANO, type Plano } from "./dibujos";
import { crearDocumento, RANGO_GRILLA } from "./documento";
import { Historial } from "./historial";
import { cajaMarco, cajaRotulo, CambiarPlano, planoCentrado, type Rectangulo } from "./plano";

const PAPELES = TAMANOS_PLANO.flatMap((t) => ORIENTACIONES.map((o) => [t, o] as const));
const dentro = (z: Rectangulo, c: Rectangulo) => c.x >= z.x && c.y >= z.y && c.x + c.ancho <= z.x + z.ancho && c.y + c.alto <= z.y + z.alto;

describe("medidas", () => {
  it("el marco es entero y deja 8 unidades a la izquierda y entre 4 y 5 en los otros lados (L1)", () => {
    const caja = (t: Plano["tamano"], o: Plano["orientacion"]) => Object.values(cajaMarco({ tamano: t, orientacion: o, x: 0, y: 0 }));
    expect(PAPELES.map(([t, o]) => caja(t, o))).toEqual([[8, 4, 106, 76], [8, 4, 72, 110], [8, 4, 156, 110], [8, 4, 106, 160]]);
  });

  it("el rótulo de 72 × 16 va en la esquina de abajo a la derecha; en A4 vertical ocupa todo el ancho", () => {
    for (const [tamano, orientacion] of PAPELES) {
      const p: Plano = { tamano, orientacion, x: -7, y: 3 };
      const [m, r] = [cajaMarco(p), cajaRotulo(p)];
      expect([r.ancho, r.alto, r.x + r.ancho, r.y + r.alto]).toEqual([72, 16, m.x + m.ancho, m.y + m.alto]);
      if (tamano === "a4" && orientacion === "vertical") expect(r.x).toBe(m.x);
    }
  });
});

describe("centrar", () => {
  it.each(PAPELES)("%s %s: hoja vacía, la zona libre queda centrada en el origen, sin -0 (aj. 3)", (t, o) => {
    const p = planoCentrado(t, o, null);
    const m = cajaMarco(p);
    expect(Math.abs(m.x + m.ancho / 2)).toBeLessThanOrEqual(0.5);
    expect(Math.abs(m.y + (m.alto - 16) / 2)).toBeLessThanOrEqual(0.5);
    expect(problemasPlano(p)).toEqual([]);
    expect([Object.is(p.x, -0), Object.is(p.y, -0)]).toEqual([false, false]);
  });

  it("lo que entra arriba del rótulo queda adentro de esa zona, aunque entre justo", () => {
    for (const [t, o] of PAPELES) {
      const z = cajaMarco({ tamano: t, orientacion: o, x: 0, y: 0 });
      for (const c of [{ x: 3, y: -9, ancho: 20, alto: 10 }, { x: 100, y: 50, ancho: z.ancho, alto: z.alto - 16 }, { x: 0.3, y: 0.45, ancho: z.ancho - 1, alto: z.alto - 17 }]) {
        const p = planoCentrado(t, o, c);
        const m = cajaMarco(p);
        expect(dentro({ ...m, alto: m.alto - 16 }, c)).toBe(true);
      }
    }
  });

  it("más alto que esa zona: al costado del rótulo si entra; si no, en el marco entero", () => {
    const alta = { x: 0, y: 0, ancho: 30, alto: 74 };
    const p = planoCentrado("a4", "horizontal", alta);
    const [m, r] = [cajaMarco(p), cajaRotulo(p)];
    expect(dentro(m, alta)).toBe(true);
    expect(alta.x + alta.ancho).toBeLessThanOrEqual(r.x);
    const grande = { x: 0, y: 0, ancho: 90, alto: 74 };
    expect(dentro(cajaMarco(planoCentrado("a4", "horizontal", grande)), grande)).toBe(true);
  });

  it("en el borde de la grilla la esquina queda en ±10 000 y el archivo abre (aj. 3)", () => {
    for (const [x, y] of [[9990, 9990], [-10_000, -10_000], [10_049, -10_300]] as const) {
      const p = planoCentrado("a3", "vertical", { x, y, ancho: 5, alto: 5 });
      expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(RANGO_GRILLA);
      const doc = crearDocumento({ titulo: "", autor: "", fecha: "" });
      new CambiarPlano(p).aplicar(doc);
      const r = deserializar(serializar(doc));
      expect(r.ok && r.documento.hojas[0]!.plano).toEqual(p);
    }
  });
});

describe("CambiarPlano", () => {
  const A4: Plano = { tamano: "a4", orientacion: "horizontal", x: -5, y: -7 };
  const A3: Plano = { tamano: "a3", orientacion: "vertical", x: 1, y: 2 };

  it("poner, cambiar y quitar: un paso cada uno, y deshacer y rehacer iguales", () => {
    const { doc } = marchaParada();
    const h = new Historial(doc);
    const textos = [serializar(doc)];
    for (const p of [A4, A3, null]) {
      h.ejecutar(new CambiarPlano(p));
      textos.push(serializar(doc));
      expect(doc.hojas[0]!.plano ?? null).toEqual(p);
    }
    expect(textos[3]).toBe(textos[0]); // sin marco, otra vez el formato 1 byte a byte (aj. 8)
    expect(textos.map((t) => (JSON.parse(t) as { version: number }).version)).toEqual([1, 2, 2, 1]);
    for (const i of [2, 1, 0]) {
      h.deshacer();
      expect(serializar(doc)).toBe(textos[i]);
    }
    for (const i of [1, 2, 3]) {
      h.rehacer();
      expect(serializar(doc)).toBe(textos[i]);
    }
    expect(h.puedeRehacer).toBe(false);
  });

  it("guarda y abre igual, y deshacer devuelve también un null que ya estaba", () => {
    const { doc } = marchaParada();
    doc.hojas[0]!.plano = null;
    const c = new CambiarPlano(A3);
    c.aplicar(doc);
    const r = deserializar(serializar(doc));
    expect(r.ok && r.documento.hojas[0]!.plano).toEqual(A3);
    c.deshacer(doc);
    expect(doc.hojas[0]!.plano).toBeNull();
  });

  it("no comparte el objeto, y uno que no vale o una hoja que no existe no cambian nada", () => {
    const { doc } = marchaParada();
    const p = { ...A4 };
    new CambiarPlano(p).aplicar(doc);
    p.x = 99;
    expect(doc.hojas[0]!.plano).toEqual(A4);
    expect(() => new CambiarPlano({ ...A4, x: 0.5 })).toThrow("Marco inválido: x");
    expect(() => new CambiarPlano({ ...A4, y: 10_001 })).toThrow("Marco inválido: y");
    expect(() => new CambiarPlano(A4, 3).aplicar(doc)).toThrow("No existe la hoja 3");
  });
});
