// Dibujo del estado de una simulación (T33; docs/plan-T33.md): de una
// `Simulacion` del motor a lo que dibuja la escena.
//
// - Cables por potencial (D9-B, C-A): la clase de cada red. Una red sin
//   potencial va con el color de Editar (ajuste 3); la red en corto de la
//   detención, en `--conflicto` (M-A).
// - Componentes: el contacto accionado (NA que conduce, NC que no), la
//   electroválvula en 14 (T40) con la válvula corrida y sin relleno, la carga
//   encendida (lámpara o bobina con tensión), el motor trifásico que gira
//   (T43, con su sentido) y, con la simulación detenida por oscilación, las
//   bobinas que oscilan (M-A).
// - La protección disparada o con un polo fundido (T44) no es estado de la
//   escena: desde I2 (D12 A) su contorno va en la capa dinámica (`disparados`,
//   `dibujarDisparos`) y parpadea al disparar (`parpadeo.ts`).
// - En Pausa (I1b, D-I1b-1 C): las bobinas, los relés de fases y los sensores
//   (T52) que esperan el Paso, con contorno a rayas en `--sim-espera`. Nunca
//   junto con lo que oscila: detenida, no espera ninguna.
// - El sensor accionado que no conduce (T52, D-T52-1 B: sin alimentación):
//   contacto abierto y el contorno de la detención (`marcado`, `--conflicto`),
//   salvo que espere el Paso (entonces, solo la espera). No choca con lo
//   disparado (I2): ese contorno y su parpadeo son de protecciones.
// - Cada cambio toca solo lo que cambió (D8-A): `aplicarDibujo` compara el
//   dibujo de antes con el nuevo y devuelve las cajas a rehacer.
//
// Sin DOM ni reloj: se prueba en Node.

import { sensores, temporizadores, type Simulacion } from "../core/sim/motor";
import type { Caja } from "../render/camara";
import { CLASE_CORTO, CLASE_EDITAR, CLASE_FASE, CLASE_NEUTRO, type ClaseCable, type EscenaEditable } from "../render/escenaEditable";

/** El estado de un componente para dibujarlo. */
export interface EstadoDibujo {
  accionado: boolean;
  encendido: boolean;
  marcado: boolean;
  /** Espera el Paso (I1b); si no, no está. */
  espera?: true;
  /** El motor trifásico gira (T43): 1 horario, −1 antihorario; quieto, no está. */
  giro?: 1 | -1;
  /** La bobina KT cuenta (T69): su tiempo no se dibuja, va la cuenta; si no, no está. */
  cuenta?: true;
}

const REPOSO: EstadoDibujo = { accionado: false, encendido: false, marcado: false };

/** Lo que dibuja la escena de una simulación. */
export interface DibujoSimulacion {
  /** Clase de cada red de la netlist (`netlist.redes`). */
  readonly clases: readonly ClaseCable[];
  /** Los componentes con algo que dibujar; los que no están, en reposo. */
  readonly componentes: ReadonlyMap<string, EstadoDibujo>;
  /** Cables de cada red (los de la netlist). */
  readonly cables: readonly (readonly string[])[];
  /** Las protecciones disparadas o con un polo fundido (I2). */
  readonly disparados: readonly string[];
}

/** El dibujo de `sim`. */
export function dibujoDe(sim: Simulacion): DibujoSimulacion {
  const n = sim.netlist;
  const d = sim.detenida;
  const corto = new Set(d?.tipo === "corto" ? d.redes : []);
  const clases = n.redes.map((_, i): ClaseCable => {
    if (corto.has(i)) return CLASE_CORTO;
    const p = sim.potencialDeRed[i];
    if (p === null || p === undefined) return CLASE_EDITAR;
    return n.potenciales[p]!.papel === "fase" ? CLASE_FASE : CLASE_NEUTRO;
  });

  const componentes = new Map<string, EstadoDibujo>();
  const estado = (comp: string) => {
    let e = componentes.get(comp);
    if (!e) componentes.set(comp, (e = { ...REPOSO }));
    return e;
  };
  // NA accionado: conduce; NC accionado: no conduce.
  n.contactos.forEach((c, i) => {
    if (sim.conducen[i] === c.na) estado(c.comp).accionado = true;
  });
  // Electroválvulas (T40, D-T40-1 A): accionadas según su posición y sin relleno; la bobina con
  // tensión se ve en el color de sus cables.
  const deValvula = n.valvulas.length > 0 ? new Set(n.valvulas.flatMap((v) => [v.a, v.b])) : null;
  n.cargas.forEach((c, i) => {
    if (sim.encendidas[i] && !deValvula?.has(i)) estado(c.comp).encendido = true;
  });
  n.valvulas.forEach((v, i) => {
    if (sim.posiciones[i]) estado(v.comp).accionado = true;
  });
  // El primario trifásico alimentado (T50): relleno, como la entrada de un mono encendida.
  n.primarios.forEach((p, i) => {
    if (sim.alimentados[i]) estado(p.comp).encendido = true;
  });
  n.motores.forEach((m, i) => {
    const g = sim.giros[i];
    if (g === 1 || g === -1) estado(m.comp).giro = g;
  });
  // Protecciones (T44): la abierta ya se ve abierta (sus polos no conducen); la disparada y la de un polo
  // fundido llevan además su contorno (I2).
  const disparados: string[] = [];
  for (const [comp, e] of sim.protecciones) if (e === "disparada") disparados.push(comp);
  disparados.push(...sim.fundidos.keys());
  if (d?.tipo === "oscila") {
    const oscilan = new Set(d.etiquetas);
    for (const b of n.bobinas) if (oscilan.has(b.etiqueta)) for (const k of b.cargas) estado(n.cargas[k]!.comp).marcado = true;
  }
  // KT contando (T69), también en Pausa; detenida no hay cuentas (`SesionSimulacion.cuentas`).
  if (!d) sim.vencen.forEach((v, i) => {
    if (v >= 0) estado(temporizadores(n)[i]!.comp).cuenta = true;
  });
  const B = n.bobinas.length;
  const F = n.relesFases.length;
  const sens = sim.sensores.length > 0 ? sensores(n) : null;
  for (const g of sim.enCurso?.anteriores ?? []) {
    if (g >= B + F) estado(sens![g - B - F]!.comp).espera = true;
    else if (g >= B) estado(n.relesFases[g - B]!.comp).espera = true;
    else for (const k of n.bobinas[g]!.cargas) estado(n.cargas[k]!.comp).espera = true;
  }
  // Sensores (T52): accionado sin conducir, marcado (si no espera el Paso).
  sens?.forEach((x, s) => {
    if (!sim.pulsados.has(x.comp) || sim.sensores[s]) return;
    const e = estado(x.comp);
    if (e.espera !== true) e.marcado = true;
  });
  return { clases, componentes, cables: n.redes.map((r) => r.cables), disparados };
}

/**
 * Lleva la escena de `antes` (null: como en Editar) a `despues` y devuelve
 * las cajas que cambiaron (D8-A). Con `antes` null no junta cajas: quien
 * entra a Simular rehace la escena entera (I-A).
 */
export function aplicarDibujo(escena: EscenaEditable, antes: DibujoSimulacion | null, despues: DibujoSimulacion): Caja[] {
  const cajas: Caja[] = [];
  const juntar = antes !== null;
  despues.clases.forEach((clase, i) => {
    if (antes ? antes.clases[i] === clase : clase === CLASE_EDITAR) return;
    for (const id of despues.cables[i]!) {
      const k = escena.claseCable(id, clase);
      if (juntar) cajas.push(...k);
    }
  });
  const poner = (id: string, e: EstadoDibujo) => {
    const k = escena.estadoComponente(id, e);
    if (juntar) cajas.push(...k);
  };
  for (const [id, e] of despues.componentes) {
    const a = antes?.componentes.get(id) ?? REPOSO;
    if (a.accionado !== e.accionado || a.encendido !== e.encendido || a.marcado !== e.marcado || a.espera !== e.espera || a.giro !== e.giro || a.cuenta !== e.cuenta) poner(id, e);
  }
  if (antes) for (const id of antes.componentes.keys()) if (!despues.componentes.has(id)) poner(id, REPOSO);
  return cajas;
}
