// Escena G del banco (T62, docs/plan-T62.md; topes en docs/plan-fase-dibujo.md
// §4): el banco de 2000 + cables con 500 dibujos (250 líneas, 150 rectángulos y
// 100 textos), marco y rótulo, y 3 hojas más con marco y rótulo. Desde T68 se
// dibujan, con el rótulo en el medio de la vista de G1.
//
// Va en el trozo de medirDibujos.ts, fuera del JS de arranque: no importa nada
// al ejecutarse (lo explica medirFase6c.ts) y recibe el banco ya armado.

import type { Dibujo, Plano, TamanoTexto, Trazo } from "../core/model/dibujos";
import type { Documento } from "../core/model/documento";

/** Cuántos dibujos de cada tipo. */
export const DIBUJOS_G = { linea: 250, rectangulo: 150, texto: 100 } as const;
/** Hojas de más, vacías, con marco. */
export const HOJAS_G = 3;

const ALTOS: Record<TamanoTexto, number> = { chico: 1, medio: 1.4, grande: 2 };
const TAMANOS = Object.keys(ALTOS) as TamanoTexto[];
const PALABRAS = ["Tablero", "Mando", "Potencia", "Reserva", "Bomba 1", "Secadero", "Cinta", "Planta baja", "24 V", "Nivel", "Parada", "Ver hoja 2"];

/** mulberry32, el de `azar` (render/banco.ts). */
function azar(semilla: number): () => number {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Las hojas de más, también en la escena sin dibujos: así solo cambia lo que se mide. */
function conHojas(base: Documento): Documento {
  const doc = structuredClone(base);
  for (let i = 1; i <= HOJAS_G; i++) doc.hojas.push({ nombre: `Hoja G${i}`, componentes: [], cables: [] });
  return doc;
}

/**
 * La escena G sobre `base` (no lo cambia) y la misma sin dibujos, marco ni
 * rótulo. Los dibujos caen al azar, con semilla, dentro de los centros de los
 * símbolos: la caja de la escena, y con ella la vista, es la misma en las dos.
 */
export function escenaDibujos(base: Documento, semilla = 1): { con: Documento; sin: Documento } {
  const sin = conHojas(base);
  const con = conHojas(base);
  const r = azar(semilla);
  const entre = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const h = con.hojas[0]!;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const c of h.componentes) {
    x0 = Math.min(x0, c.x);
    y0 = Math.min(y0, c.y);
    x1 = Math.max(x1, c.x);
    y1 = Math.max(y1, c.y);
  }
  const trazo = (): Trazo => (r() < 1 / 3 ? "rayas" : "continuo");
  const dibujos: Dibujo[] = [];
  const id = () => `d${dibujos.length + 1}`;
  for (let i = 0; i < DIBUJOS_G.linea; i++) {
    // La mitad, derechas; las demás, inclinadas.
    const [dx, dy] = i % 4 === 0 ? [entre(4, 40), 0] : i % 4 === 1 ? [0, entre(4, 40)] : [entre(4, 40), entre(4, 40)];
    const x = entre(x0, x1 - dx);
    const y = entre(y0, y1 - dy);
    dibujos.push({ id: id(), tipo: "linea", x1: x, y1: y, x2: x + dx, y2: y + dy, trazo: trazo() });
  }
  for (let i = 0; i < DIBUJOS_G.rectangulo; i++) {
    const ancho = entre(6, 60);
    const alto = entre(6, 40);
    dibujos.push({ id: id(), tipo: "rectangulo", x: entre(x0, x1 - ancho), y: entre(y0, y1 - alto), ancho, alto, trazo: trazo() });
  }
  for (let i = 0; i < DIBUJOS_G.texto; i++) {
    // De cada 20: uno de una línea de 200 letras, dos de 10 líneas y los demás de 1 a 3.
    const tipo = i % 20;
    const tamano = TAMANOS[i % 3]!;
    const renglon = () => `${PALABRAS[entre(0, PALABRAS.length - 1)]!} ${entre(1, 999)}`;
    const texto = tipo === 0 ? "Nota larga ".repeat(19).slice(0, 200).padEnd(200, ".") : Array.from({ length: tipo < 3 ? 10 : entre(1, 3) }, renglon).join("\n");
    const lineas = texto.split("\n");
    // Con el ancho promedio por exceso, el de la caja para encuadrar.
    const ancho = Math.ceil(Math.max(...lineas.map((l) => l.length)) * ALTOS[tamano] * 0.7);
    const alto = Math.ceil(lineas.length * ALTOS[tamano] * 1.25);
    dibujos.push({ id: id(), tipo: "texto", x: entre(x0, x1 - ancho), y: entre(y0 + 1, y1 - alto), texto, tamano });
  }
  h.dibujos = dibujos;
  con.contadores.d = dibujos.length + 1;
  // El rótulo de un A3 horizontal va de (92, 98) a (164, 114): su centro, en el de la escena.
  const plano: Plano = { tamano: "a3", orientacion: "horizontal", x: Math.round((x0 + x1) / 2) - 128, y: Math.round((y0 + y1) / 2) - 106 };
  for (const hoja of con.hojas) hoja.plano = { ...plano };
  Object.assign(con.meta, { cliente: "Escuela Técnica", numero: "G-01", revision: "A" });
  return { con, sin };
}
