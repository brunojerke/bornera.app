// «Probar la fase Interfaz» del menú de desarrollo (I1b; docs/plan-I1b.md §4):
// lo de «Probar la fase 6b» (B1–B16, F1–F3, S1–S8, P1 y P2, con el mismo texto
// y en el mismo orden) y después S9 (un Paso con dibujo), S10 (I2: el
// parpadeo de un disparo), S11a y S11b (I4a: cambiar de hoja) y S12 (I4b:
// entrar a Simular con 4 hojas). Desde I5b2, al final S13 y S14 (reglas y
// barra de estado) en la ventana real, con la función que pasa Ventana (los
// cuadros y los punteros se los da esta prueba). Desde C2
// de la fase 6c, después van Y1, Y2, Z1, Z2, W1 y W2 (medirFase6c.ts, que se
// baja con `import()` al correr la prueba: no está en el JS de arranque) y, desde
// T62, G1 a G4 (medirDibujos.ts, igual: la escena con dibujos, al final). No
// toca la hoja ni su copia de recuperación, los recientes, el título ni
// «modificado».
//
// El juicio de la PC lo hace `tests/bench/probar-webview2.mjs --interfaz`.

import { textoFase4 } from "./fase4";
import { filasS, notasS } from "./fase5";
import { SIMBOLOS } from "../core/symbols";
import { hojasUnidas } from "../core/model/documento";
import { entrarSimulacion, pulsar } from "../core/sim/motor";
import { armarNetlist } from "../core/sim/netlist";
import { Editor } from "../editor/editor";
import { mediana } from "./diagnostico";
import { filasFase6, notasFase6, type MuestrasFase6 } from "./fase6";
import { filasFase6b, notasFase6b } from "./fase6b";
import { CUADROS_S13, filasInterfaz, filasS10, filasS11, filasS12, notasInterfaz, notasS10, notasS11, notasS12, PUNTEROS_S14, type MuestrasS13 } from "./faseInterfaz";
import { medirFase6b } from "./medirFase6b";
import { medirS10, medirS11, medirS12, medirS9 } from "./medirInterfaz";
import { medirMiniaturas } from "./medirMiniaturas";
import { medirArchivo } from "./medirArchivo";
import { esperarR11, lienzoAl31, medirMando } from "./medirMando";
import { medirPotencia } from "./medirPotencia";
import { dibujarAbierto, discoMedicion, medirFase4 } from "./probarFase4";

/**
 * Corre B1–B16, F1–F3, S1–S6, P1, P2, S7, S8, S9, S10, S11a, S11b, S12 y, con
 * `medirS13` (la ventana real), S13 y S14; al final, Y, Z y W, y G. Devuelve la tabla para copiar.
 */
export async function probarInterfaz(progreso: (paso: string) => void = () => {}, medirS13: ((cuadros: number, punteros: number) => Promise<MuestrasS13>) | null = null): Promise<string> {
  const inicio = performance.now();
  const f4 = await medirFase4(progreso);
  const mando = await medirMando(f4.doc, f4.ancho, f4.alto, progreso);
  const potencia = await medirPotencia(f4.ancho, f4.alto, progreso);
  const p1 = await medirMiniaturas(progreso);
  const muestras: MuestrasFase6 = { ...potencia.muestras, p1 };
  const b6 = await medirFase6b(progreso);
  progreso("S9: un Paso con dibujo");
  const { s9, escena } = await medirS9(f4.ancho, f4.alto);
  progreso("S10: el parpadeo de un disparo");
  const s10 = await medirS10(f4.ancho, f4.alto);
  progreso("S11: cambiar de hoja");
  const s11 = await medirS11(f4.ancho, f4.alto);
  progreso("S12: entrar a Simular con 4 hojas");
  const s12 = await medirS12(f4.ancho, f4.alto);
  let s13: MuestrasS13 | null = null;
  if (medirS13) {
    progreso("S13 y S14: reglas y barra de estado en el lienzo real");
    s13 = await medirS13(CUADROS_S13, PUNTEROS_S14);
  }
  progreso("Y, Z y W: sistemas, trifásica y sensores");
  const f6c = await (await import("./medirFase6c")).correrFase6c({ entrarSimulacion, pulsar, mediana }, s13);
  const g = await (await import("./medirDibujos")).correrDibujos(
    { Editor, lienzoAl31, esperarR11, medirArchivo, disco: await discoMedicion(), primerCuadro: dibujarAbierto(f4.ancho, f4.alto), hojasUnidas, armarNetlist, entrarSimulacion, mediana },
    f4.doc,
    f4.ancho,
    f4.alto,
    progreso,
  );
  const segundos = Math.round((performance.now() - inicio) / 1000);
  return textoFase4(
    [...f4.filas, ...filasS(mando.muestras), ...filasFase6(muestras, SIMBOLOS.length), ...filasFase6b(b6.muestras, b6.escena), ...filasInterfaz(s9, escena), ...filasS10(s10), ...filasS11(s11), ...filasS12(s12), ...f6c.filas, ...g.filas],
    `Probar la fase Interfaz · ${f4.condiciones} · ${segundos} s`,
    [...f4.notas, ...notasS(mando.muestras, mando.escena), ...notasFase6(muestras, potencia.escena), ...notasFase6b(b6.muestras, b6.escena), ...notasInterfaz(s9, escena), ...notasS10(s10), ...notasS11(s11), ...notasS12(s12), ...f6c.notas, ...g.notas, ""],
  );
}
