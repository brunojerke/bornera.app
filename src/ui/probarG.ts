// «Probar la escena G» del menú de desarrollo (tarea del banco;
// docs/plan-banco.md): G1 a G9 solas, sobre la escena de 2000 + cables armada
// aparte. Hasta la tarea del banco iban al final de «Probar la fase Interfaz»,
// y su carga caía en el B15 de la corrida siguiente. No toca la hoja.
//
// Se corre después de la última corrida de «Probar la fase Interfaz», dos
// veces: decide la 2.ª (la 1.ª calienta esta escena). El juicio de la PC lo
// hace `tests/bench/probar-webview2.mjs --interfaz`.

import { hojasUnidas } from "../core/model/documento";
import { entrarSimulacion } from "../core/sim/motor";
import { armarNetlist } from "../core/sim/netlist";
import { documentoBancoCables } from "../editor/banco";
import { Editor } from "../editor/editor";
import { mediana } from "./diagnostico";
import { SIMBOLOS_BANCO_CABLES } from "./escenas";
import { textoFase4 } from "./fase4";
import { medirArchivo } from "./medirArchivo";
import { esperarR11, lienzoAl31 } from "./medirMando";
import { ALTO, ANCHO } from "./probarFase3b";
import { condicionesDe, dibujarAbierto, discoMedicion } from "./probarFase4";

/** Corre G1 a G9 y devuelve la tabla para copiar. */
export async function probarG(progreso: (paso: string) => void = () => {}): Promise<string> {
  const inicio = performance.now();
  const disco = await discoMedicion();
  const g = await (await import("./medirDibujos")).correrDibujos(
    { Editor, lienzoAl31, esperarR11, medirArchivo, disco, primerCuadro: dibujarAbierto(ANCHO, ALTO), hojasUnidas, armarNetlist, entrarSimulacion, mediana },
    documentoBancoCables(SIMBOLOS_BANCO_CABLES),
    ANCHO,
    ALTO,
    progreso,
  );
  const segundos = Math.round((performance.now() - inicio) / 1000);
  return textoFase4(g.filas, `Probar la escena G · ${condicionesDe("", ANCHO, ALTO, disco.conDisco)} · ${segundos} s`, [...g.notas, ""]);
}
