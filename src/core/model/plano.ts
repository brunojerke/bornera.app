// El marco de una hoja con su rótulo (T68, docs/plan-T68.md): qué ocupa cada
// uno, dónde se centra y el comando que lo pone, cambia, centra o quita.
//
// Medidas supuestas de ISO 5457 y 7200, sin haber leído las normas: 20 mm de
// margen a la izquierda, 10 en los otros lados y un rótulo de 180 mm. Una
// unidad son 2,5 mm: 297 mm dan 118,8, así que en ese lado el margen es de
// 12 mm y el marco queda entero (L1).

import type { Cambio, Comando } from "./comandos";
import { problemasPlano, type Orientacion, type Plano, type TamanoPlano } from "./dibujos";
import { RANGO_GRILLA, type Documento } from "./documento";

/** Un rectángulo en unidades de grilla. */
export interface Rectangulo {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

export const ANCHO_ROTULO = 72;
export const ALTO_ROTULO = 16;

/** Lado corto y largo del papel, en unidades. */
const PAPEL: Readonly<Record<TamanoPlano, readonly [number, number]>> = { a4: [84, 118.8], a3: [118.8, 168] };
const MARGEN = 4;
const MARGEN_IZQUIERDO = 8;

/** El recuadro del marco: entero, dentro de los márgenes del papel. */
export function cajaMarco({ tamano, orientacion, x, y }: Plano): Rectangulo {
  const [corto, largo] = PAPEL[tamano];
  const [ancho, alto] = orientacion === "vertical" ? [corto, largo] : [largo, corto];
  return { x: x + MARGEN_IZQUIERDO, y: y + MARGEN, ancho: Math.floor(ancho - MARGEN) - MARGEN_IZQUIERDO, alto: Math.floor(alto - MARGEN) - MARGEN };
}

/** La caja del rótulo: abajo a la derecha del marco. */
export function cajaRotulo(p: Plano): Rectangulo {
  const m = cajaMarco(p);
  return { x: m.x + m.ancho - ANCHO_ROTULO, y: m.y + m.alto - ALTO_ROTULO, ancho: ANCHO_ROTULO, alto: ALTO_ROTULO };
}

/**
 * Dónde empieza el papel, en un eje, para centrar lo que va de `desde` a
 * `desde + largo` en una zona de `zona` que arranca `margen` adentro. Entero
 * (sin que el redondeo saque algo que entra) y dentro de la grilla.
 */
function esquina(desde: number, largo: number, margen: number, zona: number): number {
  let v = Math.round(desde + largo / 2 - margen - zona / 2);
  const [menor, mayor] = [Math.ceil(desde + largo - margen - zona), Math.floor(desde - margen)];
  if (menor <= mayor) v = Math.min(mayor, Math.max(menor, v));
  // El + 0 saca el -0 de redondear: el archivo lo leería como 0.
  return Math.min(RANGO_GRILLA, Math.max(-RANGO_GRILLA, v)) + 0;
}

/**
 * El marco con `caja` en el centro de su zona libre, la de arriba del rótulo
 * (L2). Más alta que esa zona: al costado del rótulo, si entra, o en el marco
 * entero. Sin caja (hoja vacía), el origen.
 */
export function planoCentrado(tamano: TamanoPlano, orientacion: Orientacion, caja: Rectangulo | null): Plano {
  const p: Plano = { tamano, orientacion, x: 0, y: 0 };
  const m = cajaMarco(p);
  const c = caja ?? { x: 0, y: 0, ancho: 0, alto: 0 };
  const arriba = c.alto <= m.alto - ALTO_ROTULO;
  const alCostado = !arriba && c.ancho <= m.ancho - ANCHO_ROTULO;
  p.x = esquina(c.x, c.ancho, m.x, alCostado ? m.ancho - ANCHO_ROTULO : m.ancho);
  p.y = esquina(c.y, c.alto, m.y, arriba ? m.alto - ALTO_ROTULO : m.alto);
  return p;
}

/**
 * Pone, cambia o quita (null) el marco de la hoja `hoja`. Pone siempre otro
 * objeto: quien lo dibuja nota el cambio por identidad. Que cambie algo lo
 * mira quien lo arma, como con `CambiarDibujo`. Tira si el marco no vale.
 */
export class CambiarPlano implements Comando {
  private readonly plano: Plano | null;
  private anterior: { plano?: Plano | null } | null = null;

  constructor(
    plano: Plano | null,
    private readonly hoja = 0,
  ) {
    const problema = plano && problemasPlano(plano)[0];
    if (problema) throw new Error(`Marco inválido: ${problema.campo} ${problema.mensaje}.`);
    this.plano = plano && { ...plano };
  }

  aplicar(doc: Documento): Cambio {
    const hoja = doc.hojas[this.hoja];
    if (!hoja) throw new Error(`No existe la hoja ${this.hoja}.`);
    this.anterior = "plano" in hoja ? { plano: hoja.plano } : {};
    if (this.plano) hoja.plano = { ...this.plano };
    else delete hoja.plano;
    return { componentes: [], cables: [] };
  }

  deshacer(doc: Documento): Cambio {
    if (!this.anterior) throw new Error("No se puede deshacer un comando que no se aplicó.");
    const hoja = doc.hojas[this.hoja]!;
    delete hoja.plano;
    Object.assign(hoja, this.anterior);
    return { componentes: [], cables: [] };
  }
}
