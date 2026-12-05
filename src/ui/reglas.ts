// Reglas en milímetros (I5b2, docs/plan-I5b.md §5 y §16): arriba y a la
// izquierda del lienzo, en canvas propios (no tocan `render/`). Acá están las
// cuentas puras (qué marcas van y dónde) y el dibujo de una regla; el
// componente `Reglas.svelte` las pone en pantalla una vez por cuadro.
import { aMm, pxPorMm, textoNumeroRegla } from "./escala";

/** Ancho de cada regla (px CSS): la de arriba tiene ese alto; la de la izquierda, ese ancho. */
export const ANCHO_REGLA = 16;

/**
 * Espaciado mínimo entre dos marcas (px CSS), fijo (ajuste 3): si las de
 * 2,5 mm quedan más juntas, se pasa a 5, 10, 25… mm.
 */
export const ESPACIO_MIN_MARCAS = 6;

/**
 * Letra de los números (I5c, D-5: 10 px; antes 9 px de sistema). La misma
 * familia que la interfaz (`--fuente` de tema.css), con el respaldo del
 * sistema. I5d la cambia acá.
 */
export const FUENTE_REGLAS = "10px 'IBM Plex Sans', system-ui, 'Segoe UI', sans-serif";

/** Espaciado mínimo entre dos números (px CSS): «−1500» entra holgado, y al zoom mínimo van cada 100 mm. */
export const ESPACIO_MIN_NUMEROS = 48;

/** Pasos posibles de las marcas, en mm (2,5 mm = un punto de la grilla). */
export const PASOS_MARCA_MM: readonly number[] = [2.5, 5, 10, 25, 50, 100, 250, 500];

/** Pasos posibles de los números, en mm (§5: cada 10, 50 o 100 según el zoom). */
export const PASOS_NUMERO_MM: readonly number[] = [10, 50, 100, 500, 1000];

/** Si `a` es múltiplo entero de `b` (con decimales como 2,5). */
function esMultiplo(a: number, b: number): boolean {
  const q = a / b;
  return Math.abs(q - Math.round(q)) < 1e-9;
}

/** Los pasos de una regla con un zoom: marca chica, media (o null) y número, en mm. */
export interface PasosRegla {
  marca: number;
  media: number | null;
  numero: number;
}

export function pasosRegla(zoom: number): PasosRegla {
  const ppm = pxPorMm(zoom);
  const numero = PASOS_NUMERO_MM.find((p) => p * ppm >= ESPACIO_MIN_NUMEROS) ?? PASOS_NUMERO_MM[PASOS_NUMERO_MM.length - 1]!;
  const marca = PASOS_MARCA_MM.find((p) => p * ppm >= ESPACIO_MIN_MARCAS && esMultiplo(numero, p)) ?? numero;
  const mitad = numero / 2;
  const media = mitad > marca && esMultiplo(mitad, marca) ? mitad : null;
  return { marca, media, numero };
}

export type TipoMarca = "chica" | "media" | "numero";

export interface Marca {
  /** Posición en px CSS desde el borde del lienzo (izquierdo o de arriba). */
  px: number;
  mm: number;
  tipo: TipoMarca;
}

/**
 * Las marcas que caen en una regla de `largo` px, con el borde del lienzo en
 * `inicio` (unidades de grilla: `camara.x` o `camara.y`) y ese zoom.
 */
export function marcasRegla(inicio: number, largo: number, zoom: number): Marca[] {
  const { marca, media, numero } = pasosRegla(zoom);
  const ppm = pxPorMm(zoom);
  const inicioMm = aMm(inicio);
  // `+ 0` evita el −0 de `Math.ceil(−0,…)`.
  const desde = Math.ceil(inicioMm / marca - 1e-9) + 0;
  const hasta = Math.floor((inicioMm + largo / ppm) / marca + 1e-9);
  const cadaNumero = Math.round(numero / marca);
  const cadaMedia = media === null ? 0 : Math.round(media / marca);
  const r: Marca[] = [];
  for (let k = desde; k <= hasta; k++) {
    const mm = k * marca + 0;
    const tipo: TipoMarca = k % cadaNumero === 0 ? "numero" : cadaMedia > 0 && k % cadaMedia === 0 ? "media" : "chica";
    r.push({ px: (mm - inicioMm) * ppm, mm, tipo });
  }
  return r;
}

/** Colores de una regla (salen de tema.css). */
export interface ColoresRegla {
  fondo: string;
  marca: string;
  texto: string;
}

/** Largo de cada marca, en px CSS desde el borde que da al lienzo. */
const LARGO_MARCA: Record<TipoMarca, number> = { chica: 3, media: 6, numero: ANCHO_REGLA - 2 };

/**
 * Dibuja una regla entera. `ctx` ya tiene el dpr aplicado (px CSS). La de
 * arriba (`horizontal`) mide `largo` × ANCHO_REGLA; la de la izquierda,
 * ANCHO_REGLA × `largo`, con los números girados como en la maqueta.
 */
export function dibujarRegla(
  ctx: CanvasRenderingContext2D,
  horizontal: boolean,
  inicio: number,
  largo: number,
  zoom: number,
  colores: ColoresRegla,
): void {
  const a = ANCHO_REGLA;
  ctx.fillStyle = colores.fondo;
  if (horizontal) ctx.fillRect(0, 0, largo, a);
  else ctx.fillRect(0, 0, a, largo);
  const marcas = marcasRegla(inicio, largo, zoom);
  // Marcas: un solo trazo, con medio píxel para que la línea de 1 px quede nítida.
  ctx.beginPath();
  for (const m of marcas) {
    const p = Math.round(m.px) + 0.5;
    const l = LARGO_MARCA[m.tipo];
    if (horizontal) {
      ctx.moveTo(p, a);
      ctx.lineTo(p, a - l);
    } else {
      ctx.moveTo(a, p);
      ctx.lineTo(a - l, p);
    }
  }
  ctx.strokeStyle = colores.marca;
  ctx.lineWidth = 1;
  ctx.stroke();
  // Borde que da al lienzo.
  ctx.fillStyle = colores.marca;
  if (horizontal) ctx.fillRect(0, a - 1, largo, 1);
  else ctx.fillRect(a - 1, 0, 1, largo);
  // Números, a la derecha de su marca (abajo, en la de la izquierda).
  ctx.fillStyle = colores.texto;
  ctx.font = FUENTE_REGLAS;
  ctx.textBaseline = "top";
  for (const m of marcas) {
    if (m.tipo !== "numero") continue;
    const t = textoNumeroRegla(m.mm);
    const p = Math.round(m.px);
    if (horizontal) ctx.fillText(t, p + 3, 1);
    else {
      // Girado: se lee de abajo hacia arriba, debajo de su marca.
      ctx.save();
      ctx.translate(1, p + 3 + ctx.measureText(t).width);
      ctx.rotate(-Math.PI / 2);
      ctx.fillText(t, 0, 0);
      ctx.restore();
    }
  }
}

// ── Ver › Reglas (D-4 A): se recuerda como el plegado de las carpetas ──────

/** Clave en `localStorage`: "0" ocultas; cualquier otra cosa (o nada), visibles. */
export const CLAVE_REGLAS = "bornera.reglas";

/** Lo que se usa de `localStorage` (inyectable, para probarlo). */
export interface AlmacenReglas {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

/** `localStorage`, o null si el navegador no deja usarlo. */
export function almacenLocal(): AlmacenReglas | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

export function leerReglasVisibles(almacen: AlmacenReglas | null): boolean {
  try {
    return almacen?.getItem(CLAVE_REGLAS) !== "0";
  } catch {
    return true;
  }
}

export function guardarReglasVisibles(almacen: AlmacenReglas | null, visibles: boolean): void {
  try {
    almacen?.setItem(CLAVE_REGLAS, visibles ? "1" : "0");
  } catch {
    // Sin almacenamiento: vale para esta sesión.
  }
}
