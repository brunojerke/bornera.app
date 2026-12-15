// Relés temporizadores en el editor (T55, docs/plan-T55.md): el 15-16-18 se
// dibuja como lo deja el reloj del motor (T56: a la conexión, recién al
// vencer; a la desconexión, hasta vencer después de soltar) y el panel muestra
// sus dos polos; la barra dice por qué no entra a Simular con un R2 de error;
// al colocar una bobina KT, su tiempo queda en `params` (D-T55-4 A). Desde
// T57, con el reloj de la app: el editor lo dibuja recién al vencer.
import { describe, expect, it } from "vitest";
import { crearDocumento, type Cable, type Componente, type Hoja } from "../core/model/documento";
import { Historial } from "../core/model/historial";
import { avanzar, entrarSimulacion, pulsar, soltar, type Simulacion } from "../core/sim/motor";
import { buscarSimbolo } from "../core/symbols";
import { dibujoDe } from "./dibujoSimulacion";
import { documentoNuevo, Editor } from "./editor";
import { estadoDe, indiceEstado } from "./estadoComponente";
import { HerramientaColocar } from "./herramientas/colocar";
import { RelojSimulado } from "./parpadeo";
import { textoNoSimula } from "./simulacion";

function hoja(bobina: string, contacto: string): Hoja {
  const comps: [string, string, string][] = [
    ["l", "fuente.fase", "L"],
    ["n", "fuente.neutro", "N"],
    ["s", "pulsador.na", "S1"],
    ["t", bobina, "KT1"],
    ["c", contacto, "KT1"],
    ["h", "senalizacion.lampara", "H1"],
  ];
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} }));
  const nodos = [["l:L", "s:13", "c:15"], ["s:14", "t:A1"], ["c:18", "h:X1"], ["t:A2", "h:X2", "n:N"]];
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

function entrar(h: Hoja): Simulacion {
  const e = entrarSimulacion(h);
  if (!e.ok) throw new Error("No entra");
  return e.sim;
}

describe("KT en el lienzo y el panel (T55; con reloj desde T56)", () => {
  it("a la conexión: en reposo y contando no se dibuja accionado; al vencer sí; soltar vuelve en el acto", () => {
    let sim = entrar(hoja("kt.bobina_conexion", "kt.conmutado_conexion"));
    const accionado = () => dibujoDe(sim).componentes.get("c")?.accionado === true;
    expect(accionado()).toBe(false);
    sim = pulsar(sim, "s");
    expect(accionado()).toBe(false);
    sim = avanzar(sim, 5000);
    expect(accionado()).toBe(true);
    sim = soltar(sim, "s");
    expect(accionado()).toBe(false);
  });

  it("a la desconexión: con tensión se dibuja accionado en el acto; al soltar sigue hasta vencer", () => {
    let sim = entrar(hoja("kt.bobina_desconexion", "kt.conmutado_desconexion"));
    const accionado = () => dibujoDe(sim).componentes.get("c")?.accionado === true;
    sim = pulsar(sim, "s");
    expect(accionado()).toBe(true);
    sim = soltar(sim, "s");
    expect(accionado()).toBe(true);
    sim = avanzar(sim, 5000);
    expect(accionado()).toBe(false);
  });

  it("con el reloj de la app (T57): el editor dibuja el 15-18 accionado recién a los 5 s, con un redibujo", () => {
    const doc = documentoNuevo();
    doc.hojas[0] = hoja("kt.bobina_conexion", "kt.conmutado_conexion");
    const ed = new Editor(doc);
    const reloj = new RelojSimulado(true);
    ed.relojParpadeo = reloj;
    let cuadros = 0;
    ed.vista = { invalidarRegion: () => cuadros++, invalidar: () => cuadros++ };
    expect(ed.entrarSimulacion()).toBeNull();
    const accionado = () => dibujoDe(ed.simulacion!.sim).componentes.get("c")?.accionado === true;
    ed.presionarPulsador("s", true);
    reloj.avanzar(4999);
    const antes = cuadros;
    expect(accionado()).toBe(false);
    reloj.avanzar(1);
    expect([accionado(), cuadros > antes, ed.simulacion!.sim.tiempo]).toEqual([true, true, 5000]);
    ed.salirSimulacion();
    expect(reloj.pendientes).toBe(0);
  });

  it("el panel: los dos polos, 15-16 cerrado en reposo y 15-18 cerrado con tensión", () => {
    let sim = entrar(hoja("kt.bobina_desconexion", "kt.conmutado_desconexion"));
    const indice = indiceEstado(sim.netlist);
    expect(estadoDe(sim, indice, "c").contacto?.polos).toEqual([
      { bornes: ["15", "16"], cerrado: true },
      { bornes: ["15", "18"], cerrado: false },
    ]);
    sim = pulsar(sim, "s");
    expect(estadoDe(sim, indice, "c").contacto?.polos).toEqual([
      { bornes: ["15", "16"], cerrado: false },
      { bornes: ["15", "18"], cerrado: true },
    ]);
  });
});

describe("la barra cuando no entra por R2 (T55)", () => {
  it("un contacto de otro tipo: el texto de su R2", () => {
    const e = entrarSimulacion(hoja("kt.bobina_desconexion", "kt.conmutado_conexion"));
    expect(e.ok).toBe(false);
    if (!e.ok) expect(textoNoSimula(e.errores)).toBe("No se puede simular: la bobina KT1 es de temporizador a la desconexión y este contacto, de temporizador a la conexión");
  });

  it("dos 15-16-18 con la misma etiqueta: el texto del primero", () => {
    const h = hoja("kt.bobina_conexion", "kt.conmutado_conexion");
    h.componentes.push({ ...h.componentes.find((c) => c.id === "c")!, id: "c2" });
    const e = entrarSimulacion(h);
    expect(e.ok).toBe(false);
    if (!e.ok) expect(textoNoSimula(e.errores)).toBe("No se puede simular: otro contacto 15-16-18 ya sigue a KT1: el temporizador tiene uno solo");
  });
});

describe("colocar una bobina KT (T55, D-T55-4 A)", () => {
  /** Evento de clic en (x, y). */
  const ev = (x: number, y: number) => ({ x, y, boton: 0, botones: 0, mayus: false, ctrl: false, escala: 20 });

  it("lleva tiempo «5» en params, como texto; la bobina de contactor y el 15-16-18, nada", () => {
    for (const [tipo, params] of [
      ["kt.bobina_conexion", { tiempo: "5" }],
      ["kt.bobina_desconexion", { tiempo: "5" }],
      ["kt.conmutado_conexion", {}],
      ["contactor.bobina", {}],
    ] as const) {
      const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-15" });
      const historial = new Historial(doc);
      const herramienta = new HerramientaColocar(buscarSimbolo(tipo)!, "clic", doc);
      herramienta.mover(ev(3, 4));
      historial.ejecutar(herramienta.presionar(ev(3, 4)).comando!);
      expect(doc.hojas[0]!.componentes.map((c) => c.params), tipo).toEqual([params]);
    }
  });
});
