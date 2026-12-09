// Estado de un componente en Simular, para el panel de propiedades (I3,
// docs/plan-I3.md): de una `Simulacion` del motor a lo que el panel muestra
// de un solo componente, en solo lectura.
//
// - El índice (`indiceEstado`) dice, por id, dónde está cada componente en la
//   netlist: sus polos de contacto, sus cargas, su motor, su primario
//   trifásico (T50), su protección, su válvula y su relé de fases. La netlist no cambia en toda la sesión: se
//   arma una vez por entrada a Simular (O(n)) y después cada consulta mira
//   solo ese componente, sin recorrer la hoja.
// - Lo que se muestra es lo que dibuja la escena (`dibujoSimulacion.ts`): la
//   carga encendida, el contacto accionado (NA que conduce, NC que no), la
//   protección abierta o disparada y sus polos fundidos, el motor que gira.
// - Un componente sin estado propio (una fuente) no está en el índice. Uno sin
//   cables sí: cada borne suelto es una red propia (una lámpara suelta, apagada).
//
// Sin DOM ni reloj: se prueba en Node.

import type { Netlist } from "../core/sim/netlist";
import type { EstadoProteccion, Giro, Simulacion } from "../core/sim/motor";

/** Dónde está un componente en la netlist. −1: no tiene. */
interface Lugar {
  contactos: number[];
  cargas: number[];
  motor: number;
  /** Primario trifásico (T50): su índice en `netlist.primarios`. */
  primario: number;
  proteccion: number;
  valvula: number;
  rele: number;
}

/** Por id, dónde está cada componente en la netlist (I3). */
export interface IndiceEstado {
  readonly netlist: Netlist;
  readonly lugares: ReadonlyMap<string, Lugar>;
  /** Por carga de `netlist.cargas`: su índice en `netlist.bobinas`, o −1 (lámpara, bobina sin etiqueta). */
  readonly bobinaDeCarga: Int32Array;
}

/** Arma el índice de `n`: una pasada por cada lista de la netlist. */
export function indiceEstado(n: Netlist): IndiceEstado {
  const lugares = new Map<string, Lugar>();
  const lugar = (comp: string) => {
    let l = lugares.get(comp);
    if (!l) lugares.set(comp, (l = { contactos: [], cargas: [], motor: -1, primario: -1, proteccion: -1, valvula: -1, rele: -1 }));
    return l;
  };
  n.contactos.forEach((c, i) => lugar(c.comp).contactos.push(i));
  n.cargas.forEach((c, i) => lugar(c.comp).cargas.push(i));
  n.motores.forEach((m, i) => (lugar(m.comp).motor = i));
  n.primarios.forEach((p, i) => (lugar(p.comp).primario = i));
  n.protecciones.forEach((p, i) => (lugar(p.comp).proteccion = i));
  n.valvulas.forEach((v, i) => (lugar(v.comp).valvula = i));
  n.relesFases.forEach((r, i) => (lugar(r.comp).rele = i));
  const bobinaDeCarga = new Int32Array(n.cargas.length).fill(-1);
  n.bobinas.forEach((b, g) => {
    for (const k of b.cargas) bobinaDeCarga[k] = g;
  });
  return { netlist: n, lugares, bobinaDeCarga };
}

/** Un polo de contacto o de protección: sus bornes y si conduce. */
export interface PoloEstado {
  readonly bornes: readonly [string, string];
  readonly cerrado: boolean;
}

/** El estado de un componente en Simular (I3). Solo están las partes que tiene. */
export interface EstadoComponente {
  /** False: sin estado propio en la simulación (una fuente); lo demás no está. */
  readonly simulado: boolean;
  /** Bobina o lámpara: con tensión en sus bornes. En Pausa, la bobina que espera el Paso (`entra` o cae). */
  readonly carga?: { readonly bobina: boolean; readonly encendida: boolean; readonly espera: "entra" | "cae" | null };
  /** Contacto (no protección): accionado y cada polo. */
  readonly contacto?: { readonly accionado: boolean; readonly polos: readonly PoloEstado[] };
  /** Protección o seccionador: cerrada, abierta o disparada, y los polos fundidos (fusible). */
  readonly proteccion?: { readonly estado: "cerrada" | EstadoProteccion; readonly fundidos: readonly (readonly [string, string])[] };
  readonly motor?: { readonly giro: Giro };
  /** Electroválvula: accionada (en 14). */
  readonly valvula?: { readonly accionada: boolean };
  /** Relé de control de fases: accionado (fases bien). */
  readonly rele?: { readonly fases: boolean };
}

const NO_SIMULADO: EstadoComponente = Object.freeze({ simulado: false });

/** El estado de `comp` en `sim`, con el índice de su netlist. */
export function estadoDe(sim: Simulacion, indice: IndiceEstado, comp: string): EstadoComponente {
  const l = indice.lugares.get(comp);
  if (!l) return NO_SIMULADO;
  const n = sim.netlist;
  const e: {
    simulado: true;
    carga?: EstadoComponente["carga"];
    contacto?: EstadoComponente["contacto"];
    proteccion?: EstadoComponente["proteccion"];
    motor?: EstadoComponente["motor"];
    valvula?: EstadoComponente["valvula"];
    rele?: EstadoComponente["rele"];
  } = { simulado: true };
  if (l.proteccion >= 0) {
    const p = n.protecciones[l.proteccion]!;
    const fundidos = [...(sim.fundidos.get(comp) ?? [])].sort((a, b) => a - b).map((i) => p.bornes[i]!);
    e.proteccion = { estado: sim.protecciones.get(comp) ?? "cerrada", fundidos };
  } else if (l.contactos.length > 0) {
    const polos = l.contactos.map((i) => ({ bornes: n.contactos[i]!.bornes, cerrado: sim.conducen[i] === true }));
    const c = n.contactos[l.contactos[0]!]!;
    e.contacto = { accionado: sim.conducen[l.contactos[0]!] === c.na, polos };
  }
  if (l.valvula >= 0) {
    e.valvula = { accionada: sim.posiciones[l.valvula] === true };
  } else if (l.cargas.length > 0) {
    // Una bobina o lámpara tiene una carga; con varias, alcanza con una encendida.
    const encendida = l.cargas.some((k) => sim.encendidas[k] === true);
    const k = l.cargas[0]!;
    const bobina = n.cargas[k]!.tipo === "bobina";
    const g = indice.bobinaDeCarga[k]!;
    const espera = g >= 0 && sim.enCurso?.anteriores.includes(g) ? (sim.tension[g] ? "cae" : "entra") : null;
    e.carga = { bobina, encendida, espera };
  } else if (l.primario >= 0) {
    // El primario trifásico (T50) cuenta como una carga: encendido, alimentado con tres fases de un sistema.
    e.carga = { bobina: false, encendida: sim.alimentados[l.primario] === true, espera: null };
  }
  if (l.motor >= 0) e.motor = { giro: sim.giros[l.motor] ?? 0 };
  if (l.rele >= 0) e.rele = { fases: sim.fases[l.rele] === true };
  return e;
}
