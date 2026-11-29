// S7 y S8 de «Probar la fase 6b» (T47; docs/plan-T47.md §1): solo el motor,
// sin dibujo (como S2 y S3), sobre la escena de potencia 2000 de S6
// (`bancoPotencia`), cada una en su propia `Simulacion`. No toca la hoja.
//
// - S7: con los S1 de las 95 inversiones apretados (los 95 M girando), cada
//   vuelta abre el Q de la 1.ª (su M se para) y lo cierra (vuelve a girar).
// - S8: la misma escena con un puente entre los bornes 2 y 4 de ese Q (L1–L2
//   después de él): entra disparado (T45); cada vuelta lo rearma y el corto
//   lo vuelve a disparar. Es el peor caso de T45: las 95 barras L1–L3 son una
//   red, así que el grupo en corto tiene todas las protecciones que cortan
//   como candidatas (191). Se informan con `diagnosticoDisparo`.

import { generarId, PREFIJO_CABLE } from "../core/model/documento";
import { diagnosticoDisparo, entrarSimulacion, pulsar, soltar, tocar, type Simulacion } from "../core/sim/motor";
import { bancoPotencia, type BancoPotencia } from "../editor/bancoPotencia";
import { VUELTAS_FASE6B, type EscenaFase6b, type MuestrasFase6b } from "./fase6b";

const respirar = () => new Promise((r) => setTimeout(r, 0));
const CLIC = { disparo: false, polo: 0 } as const;

/** La escena de S8: la de S6 con un cable entre los bornes 2 y 4 del Q de la 1.ª inversión. */
export function bancoPuente(): BancoPotencia {
  const banco = bancoPotencia();
  const q = banco.inversiones[0]!.q1;
  banco.doc.hojas[0]!.cables.push({
    id: generarId(banco.doc, PREFIJO_CABLE),
    desde: { tipo: "borne", comp: q, borne: "2" },
    hasta: { tipo: "borne", comp: q, borne: "4" },
    codos: [],
  });
  return banco;
}

/** Entra a Simular y aprieta y suelta los S1 de las 95 inversiones. */
export function conMotores(banco: BancoPotencia): Simulacion {
  const e = entrarSimulacion(banco.doc.hojas[0]!);
  if (!e.ok) throw new Error(`La escena de potencia no entra a Simular: ${e.errores.map((a) => a.regla).join(", ")}.`);
  const s1 = banco.inversiones.map((x) => x.s1);
  return soltar(pulsar(e.sim, ...s1), ...s1);
}

/** El giro del M de la inversión `i`. */
export function giroDe(sim: Simulacion, banco: BancoPotencia, i: number): number {
  const k = sim.netlist.motores.findIndex((m) => m.comp === banco.inversiones[i]!.m1);
  return sim.giros[k] ?? 0;
}

/** Disparó por corto en el último paso. */
export const disparoCorto = (sim: Simulacion, q: string) => sim.protecciones.get(q) === "disparada" && sim.nuevos.some((a) => a.tipo === "disparo_corto" && a.comp === q);

/** S7: abrir y cerrar el Q de la 1.ª con los 95 M girando. */
export async function medirS7(vueltas: number = VUELTAS_FASE6B.S7): Promise<{ s7: number[]; banco: BancoPotencia }> {
  const banco = bancoPotencia();
  const q = banco.inversiones[0]!.q1;
  let sim = conMotores(banco);
  const girando = banco.inversiones.filter((_, i) => giroDe(sim, banco, i) !== 0).length;
  if (girando !== banco.inversiones.length) throw new Error(`S7: giran ${girando} de ${banco.inversiones.length} M.`);
  const s7: number[] = [];
  for (let i = 0; i <= vueltas; i++) {
    await respirar();
    const t0 = performance.now();
    const abierta = tocar(sim, q, CLIC);
    sim = tocar(abierta, q, CLIC);
    const t1 = performance.now();
    if (abierta.protecciones.get(q) !== "abierta" || giroDe(abierta, banco, 0) !== 0) throw new Error("S7: abrir el Q no paró M1.");
    if (sim.protecciones.has(q) || giroDe(sim, banco, 0) === 0) throw new Error("S7: cerrar el Q no volvió a hacer girar M1.");
    if (i > 0) s7.push(t1 - t0);
  }
  return { s7, banco };
}

/** S8: rearmar el Q de la 1.ª sobre el puente hasta que vuelve a disparar. */
export async function medirS8(vueltas: number = VUELTAS_FASE6B.S8): Promise<{ s8: number[]; candidatas: number; recalculos: number; banco: BancoPotencia }> {
  const banco = bancoPuente();
  const q = banco.inversiones[0]!.q1;
  let sim = conMotores(banco);
  if (sim.protecciones.get(q) !== "disparada" || sim.detenida) throw new Error("S8: el Q del puente no entró disparado.");
  const s8: number[] = [];
  let candidatas = -1;
  let recalculos = -1;
  for (let i = 0; i <= vueltas; i++) {
    await respirar();
    const c0 = diagnosticoDisparo.candidatas;
    const r0 = diagnosticoDisparo.recalculos;
    const t0 = performance.now();
    sim = tocar(sim, q, CLIC);
    const t1 = performance.now();
    if (!disparoCorto(sim, q) || sim.detenida) throw new Error("S8: rearmar el Q no lo volvió a disparar.");
    const c = diagnosticoDisparo.candidatas - c0;
    const r = diagnosticoDisparo.recalculos - r0;
    if (candidatas >= 0 && (c !== candidatas || r !== recalculos)) throw new Error(`S8: el disparo cambió de una vuelta a otra (${c} candidatas contra ${candidatas}).`);
    candidatas = c;
    recalculos = r;
    if (i > 0) s8.push(t1 - t0);
  }
  return { s8, candidatas, recalculos, banco };
}

/** S7 y S8, con la escena para las notas. */
export async function medirFase6b(progreso: (paso: string) => void = () => {}): Promise<{ muestras: MuestrasFase6b; escena: EscenaFase6b }> {
  progreso("S8: rearmar un Q sobre un puente entre fases");
  await respirar();
  const r8 = await medirS8();
  progreso("S7: abrir y cerrar un Q con los M girando");
  await respirar();
  const r7 = await medirS7();
  const hoja = r8.banco.doc.hojas[0]!;
  const q = hoja.componentes.find((c) => c.id === r8.banco.inversiones[0]!.q1)!;
  return {
    muestras: { s7: r7.s7, s8: r8.s8, candidatas: r8.candidatas, recalculos: r8.recalculos },
    escena: { componentes: hoja.componentes.length, cables: hoja.cables.length, motores: r8.banco.inversiones.length, q: q.etiqueta },
  };
}
