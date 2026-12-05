// Escala en milímetros (I5b2, docs/plan-I5b.md §4 y §6): 1 unidad de grilla =
// 2,5 mm (`MM_POR_UNIDAD`), y 20 px por unidad con zoom 100 %. La usan las
// reglas y la barra de estado; las coordenadas siguen en unidades de grilla.
import { MM_POR_UNIDAD } from "../core/symbols";
import { PX_POR_UNIDAD } from "../render/camara";

/** Píxeles CSS por milímetro con ese zoom (8 px/mm al 100 %). */
export function pxPorMm(zoom: number): number {
  return (PX_POR_UNIDAD * zoom) / MM_POR_UNIDAD;
}

/** Unidades de grilla → milímetros. */
export function aMm(unidades: number): number {
  return unidades * MM_POR_UNIDAD;
}

const MENOS = "−";

/** «215,4 mm»: un decimal, coma decimal y signo menos tipográfico. */
export function textoMm(unidades: number): string {
  const mm = Math.round(aMm(unidades) * 10) / 10;
  const t = Math.abs(mm).toFixed(1).replace(".", ",");
  return `${mm < 0 ? MENOS : ""}${t} mm`;
}

/** El paso de la cuadrícula, en unidades (I5d1: 1, 2 o 4): «2,5 mm», «5 mm», «10 mm». */
export function textoCuadricula(paso = 1): string {
  return `${String(paso * MM_POR_UNIDAD).replace(".", ",")} mm`;
}

/** Un número entero de la regla: «150», «−50». */
export function textoNumeroRegla(mm: number): string {
  const n = Math.round(mm);
  return n < 0 ? `${MENOS}${-n}` : String(n);
}
