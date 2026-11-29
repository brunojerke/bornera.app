// «Probar la fase 6b» del menú de desarrollo (T47; docs/plan-T47.md): lo de
// «Probar la fase 6» (B1–B16, F1–F3, S1–S6, P1 y P2, con el mismo texto y en
// el mismo orden) y después S7 y S8 (solo el motor, escena de potencia 2000).
// No toca la hoja ni su copia de recuperación, los recientes, el título ni
// «modificado».
//
// El juicio de la PC lo hace `tests/bench/probar-webview2.mjs --fase6b`.

import { textoFase4 } from "./fase4";
import { filasS, notasS } from "./fase5";
import { SIMBOLOS } from "../core/symbols";
import { filasFase6, notasFase6, type MuestrasFase6 } from "./fase6";
import { filasFase6b, notasFase6b } from "./fase6b";
import { medirFase6b } from "./medirFase6b";
import { medirMiniaturas } from "./medirMiniaturas";
import { medirMando } from "./medirMando";
import { medirPotencia } from "./medirPotencia";
import { medirFase4 } from "./probarFase4";

/** Corre B1–B16, F1–F3, S1–S6, P1, P2, S7 y S8, y devuelve la tabla para copiar. */
export async function probarFase6b(progreso: (paso: string) => void = () => {}): Promise<string> {
  const inicio = performance.now();
  const f4 = await medirFase4(progreso);
  const mando = await medirMando(f4.doc, f4.ancho, f4.alto, progreso);
  const potencia = await medirPotencia(f4.ancho, f4.alto, progreso);
  const p1 = await medirMiniaturas(progreso);
  const muestras: MuestrasFase6 = { ...potencia.muestras, p1 };
  const b6 = await medirFase6b(progreso);
  const segundos = Math.round((performance.now() - inicio) / 1000);
  return textoFase4(
    [...f4.filas, ...filasS(mando.muestras), ...filasFase6(muestras, SIMBOLOS.length), ...filasFase6b(b6.muestras, b6.escena)],
    `Probar la fase 6b · ${f4.condiciones} · ${segundos} s`,
    [...f4.notas, ...notasS(mando.muestras, mando.escena), ...notasFase6(muestras, potencia.escena), ...notasFase6b(b6.muestras, b6.escena), ""],
  );
}
