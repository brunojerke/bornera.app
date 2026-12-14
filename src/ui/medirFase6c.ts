// Y, Z y W de la fase 6c en la app (C2; docs/plan-C2-fase6c.md §1): lo que
// mide `tests/bench/simular-node.mjs` en Node, con las mismas escenas, en el
// mismo orden y con las mismas vueltas, en el WebView. Solo el motor, sin
// dibujo. No toca la hoja.
//
// probarInterfaz.ts lo trae con `import()`: este archivo, las escenas y las
// filas no están en el JS de arranque. Por eso recibe el motor y la mediana
// (`Partes`) en vez de importarlos: con un módulo compartido, el empaquetador
// parte los trozos de arranque y los hace crecer.

import type { entrarSimulacion, pulsar, Simulacion } from "../core/sim/motor";
import type { Hoja } from "../core/model/documento";
import { CELDAS, escenaSensores, escenaSistemas, escenaTrifasica } from "../editor/bancoSistemas";
import type { FilaEvaluada } from "./fase3b";
import { filasFase6c, ITEMS_FASE6C, notasFase6c, VUELTAS_FASE6C, type EscenaFase6c, type ItemFase6c, type MuestrasFase6c } from "./fase6c";
import type { MuestrasS13 } from "./faseInterfaz";
import { filasS13, notasS13 } from "./filasS13";

/** Lo que ya está cargado en la app y este trozo no puede importar. */
export interface Partes {
  entrarSimulacion: typeof entrarSimulacion;
  pulsar: typeof pulsar;
  mediana: (xs: readonly number[]) => number;
}

const respirar = () => new Promise((r) => setTimeout(r, 0));

function entrarCon(partes: Partes, hoja: Hoja, nombre: string): Simulacion {
  const e = partes.entrarSimulacion(hoja);
  if (!e.ok) throw new Error(`${nombre}: no entra a Simular (${e.errores.map((a) => a.regla).join(", ")}).`);
  if (e.sim.detenida) throw new Error(`${nombre}: entra detenida (${e.sim.detenida.tipo}).`);
  return e.sim;
}

const encendidas = (s: Simulacion) => s.encendidas.filter(Boolean).length;
const girando = (s: Simulacion) => s.giros.filter((g) => g === 1).length;

/** La escena hace lo que espera `simular-node`: los conteos al entrar y con todo apretado. */
function comprobar(nombre: string, hoja: Hoja, contar: (s: Simulacion) => number, esperado: readonly [number, number], antes: Simulacion, despues: Simulacion): EscenaFase6c {
  const r = { componentes: hoja.componentes.length, cables: hoja.cables.length, antes: contar(antes), despues: contar(despues) };
  if (despues.detenida || r.antes !== esperado[0] || r.despues !== esperado[1]) {
    throw new Error(`${nombre}: la escena no hace lo esperado (${r.antes} → ${r.despues}, se esperaba ${esperado.join(" → ")}).`);
  }
  return r;
}

/** Mide las seis. `vueltas` y `calentamiento`, para los tests. */
export async function medirFase6c(partes: Partes, vueltas: number = VUELTAS_FASE6C.medidas, calentamiento: number = VUELTAS_FASE6C.calentamiento): Promise<MuestrasFase6c> {
  const { pulsar } = partes;
  const entrar = (hoja: Hoja, nombre: string) => entrarCon(partes, hoja, nombre);
  const y = escenaSistemas();
  const z = escenaTrifasica();
  const w = escenaSensores();
  const simY = entrar(y.hoja, "Y");
  const simZ = entrar(z.hoja, "Z");
  const simW = entrar(w.hoja, "W");
  const escenas = {
    y: comprobar("Y", y.hoja, encendidas, [3 * CELDAS, 5 * CELDAS], simY, pulsar(simY, ...y.s1)),
    z: comprobar("Z", z.hoja, girando, [0, CELDAS], simZ, pulsar(simZ, ...z.s1)),
    w: comprobar("W", w.hoja, encendidas, [CELDAS, 3 * CELDAS], simW, pulsar(simW, ...w.b)),
  };
  const pasos: Record<ItemFase6c, () => unknown> = {
    Y1: () => entrar(y.hoja, "Y1"),
    Y2: () => pulsar(simY, ...y.s1),
    Z1: () => entrar(z.hoja, "Z1"),
    Z2: () => pulsar(simZ, ...z.s1),
    W1: () => entrar(w.hoja, "W1"),
    W2: () => pulsar(simW, ...w.b),
  };
  const tiempos: Record<ItemFase6c, number[]> = { Y1: [], Y2: [], Z1: [], Z2: [], W1: [], W2: [] };
  for (let i = -calentamiento; i < vueltas; i++) {
    await respirar();
    for (const id of ITEMS_FASE6C) {
      const t0 = performance.now();
      pasos[id]();
      const ms = performance.now() - t0;
      if (i >= 0) tiempos[id].push(ms);
    }
  }
  return { tiempos, ...escenas };
}

/** Lo que va al final de «Probar la fase Interfaz»: S13 y S14, si se midieron, y las seis, con sus notas. */
export async function correrFase6c(partes: Partes, s13: MuestrasS13 | null): Promise<{ filas: FilaEvaluada[]; notas: string[] }> {
  const m = await medirFase6c(partes);
  return {
    filas: [...(s13 ? filasS13(s13, partes.mediana) : []), ...filasFase6c(m, partes.mediana)],
    notas: [...(s13 ? notasS13(s13) : []), ...notasFase6c(m)],
  };
}
