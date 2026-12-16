// El reloj de Simular en la app (T57, docs/plan-T57.md), con reloj inyectado:
// nada de tiempo real. Un solo turno al próximo vencimiento, Pausa congela,
// Paso salta, salir reinicia, los atrasados vencen en orden (D-T57-1 A) con
// tope por turno (ajuste 1), el cambio de hoja (ajuste 2) y el clic del mismo
// ms que un vencimiento (ajuste 3).
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Documento, Hoja } from "../core/model/documento";
import { avanzar, entrarSimulacion, type Simulacion } from "../core/sim/motor";
import { DocumentoAbierto } from "./documentoAbierto";
import { Editor, documentoNuevo } from "./editor";
import { RelojSimulado } from "./parpadeo";
import { SesionSimulacion, type RelojSesion } from "./simulacion";

type Pieza = [id: string, tipo: string, etiqueta: string, tiempo?: string];

function armar(piezas: Pieza[], nodos: string[][]): Hoja {
  const componentes: Componente[] = piezas.map(([id, tipo, etiqueta, tiempo]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: (tiempo ? { tiempo } : {}) as Record<string, string> }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

const FUENTE: Pieza[] = [
  ["l", "fuente.fase", "L"],
  ["n", "fuente.neutro", "N"],
];

/** S1 → KT1 (5 s); el 15 a L, el 16 a H1 y el 18 a H2. */
function simple(tipo: "conexion" | "desconexion"): Hoja {
  return armar(
    [...FUENTE, ["s", "pulsador.na", "S1"], ["t", `kt.bobina_${tipo}`, "KT1"], ["c", `kt.conmutado_${tipo}`, "KT1"], ["h1", "senalizacion.lampara", "H1"], ["h2", "senalizacion.lampara", "H2"]],
    [["l:L", "s:13", "c:15"], ["s:14", "t:A1"], ["c:16", "h1:X1"], ["c:18", "h2:X1"], ["t:A2", "h1:X2", "h2:X2", "n:N"]],
  );
}

/** Cascada: S1 → KT1 (5 s); su 15-18 → KT2 (5 s); el 15-18 de KT2 → H2. */
function cascada(): Hoja {
  return armar(
    [...FUENTE, ["s", "pulsador.na", "S1"], ["t1", "kt.bobina_conexion", "KT1"], ["c1", "kt.conmutado_conexion", "KT1"], ["t2", "kt.bobina_conexion", "KT2"], ["c2", "kt.conmutado_conexion", "KT2"], ["h2", "senalizacion.lampara", "H2"]],
    [["l:L", "s:13", "c1:15", "c2:15"], ["s:14", "t1:A1"], ["c1:18", "t2:A1"], ["c2:18", "h2:X1"], ["t1:A2", "t2:A2", "h2:X2", "n:N"]],
  );
}

/** Intermitente de 2 KT a 0,1 s: KT1 por el 15-16 de KT2 y KT2 por el 15-18 de KT1 (periodo 0,2 s). */
function intermitente(tiempo = "0,1"): Hoja {
  return armar(
    [...FUENTE, ["t1", "kt.bobina_conexion", "KT1", tiempo], ["c1", "kt.conmutado_conexion", "KT1"], ["t2", "kt.bobina_conexion", "KT2", tiempo], ["c2", "kt.conmutado_conexion", "KT2"], ["h", "senalizacion.lampara", "H1"]],
    [["l:L", "c1:15", "c2:15"], ["c2:16", "t1:A1"], ["c1:18", "t2:A1", "h:X1"], ["t1:A2", "t2:A2", "h:X2", "n:N"]],
  );
}

/** S1 → KT1 (5 s); su 15-18 entra K1, que se retiene con su 13-14. */
function retencion(): Hoja {
  return armar(
    [...FUENTE, ["s", "pulsador.na", "S1"], ["t", "kt.bobina_conexion", "KT1"], ["c", "kt.conmutado_conexion", "KT1"], ["k", "contactor.bobina", "K1"], ["a", "contactor.auxiliar_na", "K1"]],
    [["l:L", "s:13", "c:15", "a:13"], ["s:14", "t:A1"], ["c:18", "a:14", "k:A1"], ["t:A2", "k:A2", "n:N"]],
  );
}

function entrar(h: Hoja, reloj: RelojSesion | null, pausada = false): SesionSimulacion {
  const r = SesionSimulacion.entrar(h, { pausada }, undefined, reloj);
  if (!r.ok) throw new Error(`No entra: ${JSON.stringify(r.errores)}`);
  return r.sesion;
}

function tension(s: Simulacion, etiqueta: string): boolean {
  const g = s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta);
  if (g < 0) throw new Error(`Sin bobina ${etiqueta}`);
  return s.tension[g]!;
}

const encendida = (s: Simulacion, comp: string) => s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === comp)]!;

/** El estado sin lo de la última operación. */
const estado = ({ nuevos: _n, vencidos: _v, ...resto }: Simulacion) => resto;

/** Un reloj que cuenta los turnos que pide y no los corre solo: la hora se pone a mano. */
class RelojAMano implements RelojSesion {
  hora = 0;
  pedidos = 0;
  readonly turnos = new Map<number, { cuando: number; f: () => void }>();
  private id = 1;
  ahora() {
    return this.hora;
  }
  programar(f: () => void, ms: number) {
    this.pedidos++;
    this.turnos.set(this.id, { cuando: this.hora + ms, f });
    return this.id++;
  }
  cancelar(t: unknown) {
    this.turnos.delete(t as number);
  }
  /** Corre el turno pendiente (uno solo). */
  correr() {
    expect(this.turnos.size).toBe(1);
    const [[id, t]] = [...this.turnos];
    this.turnos.delete(id!);
    t!.f();
  }
}

describe("reloj de Simular en la app (T57)", () => {
  it("a la conexión vence a los 5 s: un turno, no antes, y un aviso al editor", () => {
    const reloj = new RelojSimulado();
    const s = entrar(simple("conexion"), reloj);
    let avisos = 0;
    s.alVencer = () => avisos++;
    expect(reloj.pendientes).toBe(0);
    s.presionar("s", true);
    expect(reloj.pendientes).toBe(1);
    reloj.avanzar(4999);
    expect([encendida(s.sim, "h1"), encendida(s.sim, "h2"), avisos]).toEqual([true, false, 0]);
    reloj.avanzar(1);
    expect([encendida(s.sim, "h1"), encendida(s.sim, "h2"), avisos, reloj.pendientes, s.sim.tiempo]).toEqual([false, true, 1, 0, 5000]);
  });

  it("a la desconexión: al soltar sigue en 15-18 y a los 5 s vuelve a 15-16", () => {
    const reloj = new RelojSimulado();
    const s = entrar(simple("desconexion"), reloj);
    s.presionar("s", false);
    reloj.avanzar(1000);
    s.soltarBoton();
    expect([encendida(s.sim, "h2"), reloj.pendientes]).toEqual([true, 1]);
    reloj.avanzar(4999);
    expect(encendida(s.sim, "h2")).toBe(true);
    reloj.avanzar(1);
    expect([encendida(s.sim, "h1"), encendida(s.sim, "h2"), s.sim.tiempo]).toEqual([true, false, 6000]);
  });

  it("cortar la bobina cancela: sin turno y nada vence", () => {
    const reloj = new RelojSimulado();
    const s = entrar(simple("conexion"), reloj);
    let avisos = 0;
    s.alVencer = () => avisos++;
    s.presionar("s", false);
    reloj.avanzar(2000);
    s.soltarBoton();
    expect(reloj.pendientes).toBe(0);
    reloj.avanzar(60_000);
    expect([encendida(s.sim, "h2"), avisos]).toEqual([false, 0]);
  });

  it("Pausa congela el reloj y la cuenta; Reanudar sigue desde donde quedó", () => {
    const reloj = new RelojSimulado();
    const s = entrar(simple("conexion"), reloj);
    s.presionar("s", true);
    reloj.avanzar(2000);
    s.pausar();
    expect([reloj.pendientes, s.sim.tiempo]).toEqual([0, 2000]);
    reloj.avanzar(60_000);
    expect([encendida(s.sim, "h2"), s.sim.tiempo]).toEqual([false, 2000]);
    s.reanudar();
    reloj.avanzar(2999);
    expect(encendida(s.sim, "h2")).toBe(false);
    reloj.avanzar(1);
    expect([encendida(s.sim, "h2"), s.sim.tiempo]).toEqual([true, 5000]);
  });

  it("Paso en Pausa salta al vencimiento y lo dice; después sigue desde ahí", () => {
    const reloj = new RelojSimulado();
    const s = entrar(simple("conexion"), reloj);
    s.presionar("s", true);
    reloj.avanzar(1000);
    s.pausar();
    expect([s.pendiente, s.textoEstado()]).toEqual([true, "Pausa · Nada espera"]);
    expect(s.paso()).toBe(true);
    expect([s.sim.tiempo, encendida(s.sim, "h2"), s.pendiente, s.textoEstado()]).toEqual([5000, true, false, "Paso 1: venció KT1 · Nada espera"]);
    expect(s.paso()).toBe(false);
    s.reanudar();
    reloj.avanzar(10_000);
    expect([s.sim.tiempo, reloj.pendientes]).toEqual([5000, 0]);
  });

  it("Paso en una cascada: primero vence KT1, KT2 cuenta desde ahí y el siguiente Paso lo vence", () => {
    const s = entrar(cascada(), new RelojSimulado(), true);
    s.presionar("s", true);
    s.paso();
    expect(s.textoEstado()).toBe("Paso 1: entró KT1 · Nada espera");
    s.paso();
    expect([s.sim.tiempo, s.textoEstado()]).toEqual([5000, "Paso 2: venció KT1 · Espera KT2 (entra)"]);
    while (s.sim.enCurso) s.paso();
    s.paso();
    expect([s.sim.tiempo, encendida(s.sim, "h2")]).toEqual([10_000, true]);
  });

  it("los atrasados (ventana oculta, D-T57-1 A) vencen en orden: tiempo simulado = real, un aviso", () => {
    const reloj = new RelojSimulado();
    const s = entrar(cascada(), reloj);
    let avisos = 0;
    s.alVencer = () => avisos++;
    s.presionar("s", true);
    reloj.trabar(12_000);
    expect([tension(s.sim, "KT2"), encendida(s.sim, "h2"), s.sim.tiempo, avisos, reloj.pendientes]).toEqual([true, true, 12_000, 1, 0]);
  });

  it("con tope por turno (ajuste 1), el mismo estado que vencer todo junto y un solo aviso al final", () => {
    const motor = entrarSimulacion(intermitente());
    if (!motor.ok) throw new Error("No entra");
    const junto = avanzar(motor.sim, 10_000);
    for (const tope of [0, 50]) {
      const reloj = new RelojSimulado();
      const s = entrar(intermitente(), reloj);
      s.topeTurno = tope;
      let avisos = 0;
      s.alVencer = () => avisos++;
      reloj.trabar(10_000);
      expect(estado(s.sim), `tope ${tope}`).toEqual(estado(junto));
      expect([avisos, reloj.pendientes, s.nuevos.length]).toEqual([1, 1, 0]);
    }
  });

  it("un clic en el mismo ms que un vencimiento: primero vence y después el clic (ajuste 3)", () => {
    const reloj = new RelojAMano();
    const s = entrar(retencion(), reloj);
    s.presionar("s", true);
    reloj.hora = 5000;
    // El turno todavía no corrió: el clic suelta S1 en el ms 5000.
    expect(s.presionar("s", false)).toBe(true);
    expect([s.sim.tiempo, tension(s.sim, "KT1"), tension(s.sim, "K1")]).toEqual([5000, false, true]);
    expect(reloj.turnos.size).toBe(0);
  });

  it("un turno temprano no vence: reprograma lo que falta", () => {
    const reloj = new RelojAMano();
    const s = entrar(simple("conexion"), reloj);
    s.presionar("s", true);
    reloj.hora = 4999.5;
    reloj.correr();
    expect([encendida(s.sim, "h2"), reloj.turnos.size, [...reloj.turnos.values()][0]!.cuando]).toEqual([false, 1, 5000.5]);
    reloj.hora = 5000.5;
    reloj.correr();
    expect([encendida(s.sim, "h2"), s.sim.tiempo]).toEqual([true, 5000]);
  });

  it("sin cuenta, ningún turno; con una, un turno y un aviso", () => {
    const reloj = new RelojAMano();
    const s = entrar(simple("desconexion"), reloj);
    let avisos = 0;
    s.alVencer = () => avisos++;
    s.presionar("s", false);
    s.soltarBoton();
    s.presionar("s", false);
    expect([reloj.pedidos, reloj.turnos.size]).toEqual([1, 0]);
    s.soltarBoton();
    expect([reloj.pedidos, reloj.turnos.size]).toEqual([2, 1]);
    reloj.hora = 5000;
    reloj.correr();
    expect([reloj.pedidos, reloj.turnos.size, avisos]).toEqual([2, 0, 1]);
    // Clics sin cuenta: sin turnos.
    s.presionar("x", false);
    s.soltarBoton();
    expect(reloj.pedidos).toBe(2);
  });

  it("salir de Simular reinicia: sin turno, y al volver el tiempo arranca en 0", () => {
    const doc: Documento = documentoNuevo();
    doc.hojas[0] = simple("conexion");
    const ed = new Editor(doc);
    const reloj = new RelojSimulado();
    ed.relojParpadeo = { ...reloj, ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
    expect(ed.entrarSimulacion()).toBeNull();
    ed.presionarPulsador("s", true);
    reloj.avanzar(3000);
    ed.salirSimulacion();
    expect(reloj.pendientes).toBe(0);
    reloj.avanzar(10_000);
    expect(ed.entrarSimulacion()).toBeNull();
    expect([ed.simulacion!.sim.tiempo, [...ed.simulacion!.sim.vencen], encendida(ed.simulacion!.sim, "h2")]).toEqual([0, [-1], false]);
    ed.desconectar();
    expect(reloj.pendientes).toBe(0);
  });

  it("cambiar de hoja con un KT contando: vence igual y avisa al editor nuevo, que redibuja (ajuste 2)", () => {
    // Hoja 1: el KT y K1 en su 15-18; hoja 2: un 13-14 de K1 que prende H3.
    const doc: Documento = documentoNuevo();
    const h1 = simple("conexion");
    h1.componentes.push({ id: "k", tipo: "contactor.bobina", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "K1", params: {} });
    h1.cables.push({ id: "wk1", desde: { tipo: "borne", comp: "c", borne: "18" }, hasta: { tipo: "borne", comp: "k", borne: "A1" }, codos: [] });
    h1.cables.push({ id: "wk2", desde: { tipo: "borne", comp: "k", borne: "A2" }, hasta: { tipo: "borne", comp: "n", borne: "N" }, codos: [] });
    doc.hojas[0] = h1;
    doc.hojas.push({
      ...armar([["l2", "fuente.fase", "L"], ["n2", "fuente.neutro", "N"], ["a", "contactor.auxiliar_na", "K1"], ["h3", "senalizacion.lampara", "H3"]], [["l2:L", "a:13"], ["a:14", "h3:X1"], ["h3:X2", "n2:N"]]),
      nombre: "Hoja 2",
    });
    const da = new DocumentoAbierto(doc);
    const reloj = new RelojSimulado();
    const primero = da.editor;
    primero.relojParpadeo = { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
    expect(primero.entrarSimulacion()).toBeNull();
    primero.presionarPulsador("s", true);
    let viejo = 0;
    primero.alCambiarSimulacion = () => viejo++;
    reloj.avanzar(2000);
    expect(da.elegir(1)).toBe(true);
    viejo = 0;
    const segundo = da.editor;
    let nuevo = 0;
    let cuadros = 0;
    segundo.alCambiarSimulacion = () => nuevo++;
    segundo.vista = { invalidarRegion: () => cuadros++, invalidar: () => cuadros++ };
    reloj.avanzar(3000);
    expect([encendida(da.simulacion!.sim, "h2"), encendida(da.simulacion!.sim, "h3"), viejo, nuevo, cuadros > 0, reloj.pendientes]).toEqual([true, true, 0, 1, true, 0]);
    // Volver a la hoja 1: dibuja el estado vencido.
    expect(da.elegir(0)).toBe(true);
    expect(da.editor.simulacion!.sim.tiempo).toBe(5000);
  });
});

/** T60: trifásica sin L3 → Q1 (guardamotor) → M1; sin mando: en falta desde que entra. */
function enFalta(): Hoja {
  return armar(
    [["t", "fuente.trifasica", ""], ["q", "proteccion.guardamotor", "Q1"], ["m", "motor.trifasico", "M1"]],
    [["t:L1", "q:1"], ["t:L2", "q:3"], ["q:2", "m:U"], ["q:4", "m:V"], ["q:6", "m:W"]],
  );
}

describe("falta de fase en la app (T60)", () => {
  it("un turno a los 10 s: dispara Q1, avisa una vez y no pide otro", () => {
    const reloj = new RelojAMano();
    const s = entrar(enFalta(), reloj);
    let avisos = 0;
    s.alVencer = () => avisos++;
    expect([s.textoNuevos(), reloj.pedidos, [...reloj.turnos.values()].map((t) => t.cuando)]).toEqual(["Falta de fase en M1: dispara en 10 s", 1, [10_000]]);
    reloj.hora = 10_000;
    reloj.correr();
    expect([s.sim.protecciones.get("q"), avisos, s.textoNuevos(), reloj.pedidos, reloj.turnos.size]).toEqual(["disparada", 1, "Q1 disparó: falta de fase en M1", 1, 0]);
  });

  it("9 999 ms no; 10 000 sí, con el reloj de la ventana", () => {
    const reloj = new RelojSimulado();
    const s = entrar(enFalta(), reloj);
    reloj.avanzar(9999);
    expect([s.sim.protecciones.get("q"), reloj.pendientes]).toEqual([undefined, 1]);
    reloj.avanzar(1);
    expect([s.sim.protecciones.get("q"), s.sim.tiempo, reloj.pendientes]).toEqual(["disparada", 10_000, 0]);
  });

  it("Pausa congela la cuenta; Paso salta y dice qué disparó; rearmar vuelve a contar desde ahí", () => {
    const reloj = new RelojSimulado();
    const s = entrar(enFalta(), reloj);
    reloj.avanzar(4000);
    s.pausar();
    reloj.avanzar(60_000);
    expect([s.sim.tiempo, s.sim.protecciones.get("q"), reloj.pendientes]).toEqual([4000, undefined, 0]);
    expect(s.paso()).toBe(true);
    expect([s.sim.tiempo, s.sim.protecciones.get("q"), s.textoEstado()]).toEqual([10_000, "disparada", "Paso 1: disparó Q1 · Nada espera"]);
    s.reanudar();
    reloj.avanzar(2000);
    expect(s.tocar("q", { disparo: false, polo: 0 })).toBe(true);
    expect([s.sim.tiempo, [...s.sim.vencenFalta], s.textoNuevos(), reloj.pendientes]).toEqual([12_000, [22_000], "Falta de fase en M1: dispara en 10 s", 1]);
  });

  it("al vencer, el contorno de Q1 parpadea en el editor", () => {
    const doc: Documento = documentoNuevo();
    doc.hojas[0] = enFalta();
    const ed = new Editor(doc);
    const reloj = new RelojSimulado();
    ed.relojParpadeo = { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => false };
    ed.vista = { invalidarRegion: () => {}, invalidar: () => {} };
    let cambios = 0;
    ed.alCambiarSimulacion = () => cambios++;
    expect(ed.entrarSimulacion()).toBeNull();
    cambios = 0;
    reloj.avanzar(10_000);
    expect([ed.disparados, ed.parpadeando, cambios]).toEqual([["q"], true, 1]);
    ed.desconectar();
  });
});
