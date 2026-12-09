// Sesión de Simular (T32, docs/plan-T32.md): pulsar y soltar (D5-B, M-A),
// detención (D3-A), textos de la barra (AV-A, ajuste 2) y, en el Editor,
// entrar y salir sin tocar el documento. Sin DOM (ajuste 4: un pulsador
// mantenido no es un gesto para F5).
import { describe, expect, it } from "vitest";
import { cadena, carrera, corto, oscilante } from "../core/circuitos/sim";
import { inversion } from "../core/circuitos/inversion";
import { marchaParada } from "../core/circuitos/marchaParada";
import { serializar } from "../core/io";
import * as comandos from "../core/model/comandos";
import type { Hoja } from "../core/model/documento";
import type { Simulacion } from "../core/sim/motor";
import { f5CambiaModo } from "../ui/modo";
import { Editor } from "./editor";
import { pendientesDe, SesionSimulacion, textoEsperan, textoNoSimula } from "./simulacion";

function sesion(h: Hoja, pausada = false): SesionSimulacion {
  const r = SesionSimulacion.entrar(h, { pausada });
  if (!r.ok) throw new Error(`No entra: ${JSON.stringify(r.errores)}`);
  return r.sesion;
}

function tension(s: Simulacion, etiqueta: string): boolean {
  const g = s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta);
  if (g < 0) throw new Error(`Sin bobina ${etiqueta}`);
  return s.tension[g]!;
}

function encendida(s: Simulacion, comp: string): boolean {
  const k = s.netlist.cargas.findIndex((c) => c.comp === comp);
  if (k < 0) throw new Error(`Sin carga ${comp}`);
  return s.encendidas[k]!;
}

/** Un punto de grilla sobre el cuerpo de `id` (el que elige el clic de Editar). */
function puntoDe(ed: Editor, id: string): { x: number; y: number } {
  const c = ed.escena.obtener(id);
  if (!c) throw new Error(`Sin ${id} en la escena`);
  for (let dy = -4; dy <= 4; dy += 0.25)
    for (let dx = -4; dx <= 4; dx += 0.25) if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === id) return { x: c.x + dx, y: c.y + dy };
  throw new Error(`No hay un punto sobre ${id}`);
}

const ESCALA = 20;

describe("texto de la Pausa (I1b)", () => {
  it("qué movió el último Paso y cuáles esperan; un clic empieza la cuenta de nuevo; en Play no hay texto", () => {
    const { doc, comp } = cadena();
    const s = sesion(doc.hojas[0]!);
    expect(s.textoEstado()).toBeNull();
    s.pausar();
    expect(s.textoEstado()).toBe("Pausa · Nada espera");
    s.presionar(comp["s1"]!, true);
    expect(s.textoEstado()).toBe("Pausa · Espera K1 (entra)");
    s.paso();
    expect(s.textoEstado()).toBe("Paso 1: entró K1 · Espera K2 (entra)");
    for (let i = 0; i < 4; i++) s.paso();
    expect(s.textoEstado()).toBe("Paso 5: entró K5 · Nada espera");
    // Un Paso que no mueve nada no cambia el texto.
    expect([s.paso(), s.textoEstado()]).toEqual([false, "Paso 5: entró K5 · Nada espera"]);
    s.presionar(comp["s1"]!, false);
    expect(s.textoEstado()).toBe("Pausa · Espera K1 (cae)");
    s.paso();
    expect(s.textoEstado()).toBe("Paso 1: cayó K1 · Espera K2 (cae)");
    s.reanudar();
    expect(s.textoEstado()).toBeNull();
  });

  it("varias a la vez: la primera es la que mueve el Paso; más de 3, las demás se cuentan", () => {
    const { doc, comp } = carrera();
    const s = sesion(doc.hojas[0]!, true);
    s.presionar(comp["s1"]!, true);
    expect(pendientesDe(s.sim)).toEqual([
      { etiqueta: "K1", entra: true },
      { etiqueta: "K2", entra: true },
    ]);
    expect(s.textoEstado()).toBe("Pausa · Esperan K1 (entra) y K2 (entra)");
    s.paso();
    expect(s.textoEstado()).toBe("Paso 1: entró K1 · Nada espera");
    const k = (n: number) => Array.from({ length: n }, (_, i) => ({ etiqueta: `K${i + 1}`, entra: i !== 1 }));
    expect(textoEsperan(k(3))).toBe("Esperan K1 (entra), K2 (cae) y K3 (entra)");
    expect(textoEsperan(k(4))).toBe("Esperan K1 (entra), K2 (cae), K3 (entra) y 1 más");
    expect(textoEsperan(k(7))).toBe("Esperan K1 (entra), K2 (cae), K3 (entra) y 4 más");
    expect(textoEsperan([{ etiqueta: "", entra: true }])).toBe("Espera sin etiqueta (entra)");
  });

  it("un sensor que espera el Paso (T52): cortada su alimentación con el clic puesto, «Espera B1 (cae)»", () => {
    const comps = [
      ["g", "fuente.continua", "G1"],
      ["b", "sensor.inductivo", "B1"],
      ["k", "contactor.bobina", "K1"],
      ["s", "pulsador.nc", "S2"],
    ];
    const nodos = [["g:L+", "b:BN"], ["b:BU", "s:11"], ["s:12", "g:M", "k:A2"], ["b:BK", "k:A1"]];
    const extremo = (x: string) => {
      const [comp, borne] = x.split(":") as [string, string];
      return { tipo: "borne" as const, comp, borne };
    };
    const h: Hoja = {
      nombre: "Hoja 1",
      componentes: comps.map(([id, tipo, etiqueta]) => ({ id: id!, tipo: tipo!, x: 0, y: 0, rot: 0 as const, espejado: false, etiqueta: etiqueta!, params: {} })),
      cables: nodos.flatMap((nodo, k) => nodo.slice(1).map((b, i) => ({ id: `w${k}_${i}`, desde: extremo(nodo[i]!), hasta: extremo(b), codos: [] }))),
    };
    const s = sesion(h, true);
    s.presionar("b", true);
    expect(s.textoEstado()).toBe("Pausa · Espera K1 (entra)");
    s.paso();
    s.presionar("s", true);
    expect(pendientesDe(s.sim)).toEqual([{ etiqueta: "B1", entra: false }]);
    expect(s.textoEstado()).toBe("Pausa · Espera B1 (cae)");
    s.paso();
    expect(s.textoEstado()).toBe("Paso 1: cayó B1 · Espera K1 (cae)");
  });
});

describe("SesionSimulacion: Pausa y Paso (I1a)", () => {
  it("Mayús+clic deja apretado el pulsador (D5 B): un Paso con él apretado, y otro clic lo suelta", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!);
    expect([s.pausada, s.pendiente, s.paso(), s.pausar(), s.pausar()]).toEqual([false, false, false, true, false]);
    expect(s.presionar(comp.s1, true)).toBe(true);
    s.soltarBoton();
    expect([s.fijados, s.pendiente, tension(s.sim, "K1")]).toEqual([[comp.s1], true, false]);
    expect(s.paso()).toBe(true);
    expect([s.fijados, s.pendiente, tension(s.sim, "K1"), encendida(s.sim, comp.h1)]).toEqual([[comp.s1], false, true, true]);
    expect([s.paso(), s.nuevos]).toEqual([false, []]);
    s.presionar(comp.s1, false);
    expect([s.fijados, s.sim.pulsados.size, tension(s.sim, "K1")]).toEqual([[], 0, true]);
    expect([s.reanudar(), s.pausada, s.reanudar()]).toEqual([true, false, false]);
  });

  it("con el botón mantenido, un Paso lo toma; soltar antes del Paso lo pierde (D5 B)", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!, true);
    s.presionar(comp.s1, false);
    expect([s.mantenido, s.pendiente]).toEqual([comp.s1, true]);
    s.soltarBoton();
    expect([s.mantenido, s.pendiente, tension(s.sim, "K1")]).toEqual([null, false, false]);
    s.presionar(comp.s1, false);
    s.paso();
    expect([s.mantenido, tension(s.sim, "K1")]).toEqual([comp.s1, true]);
    s.perderVentana();
    expect([s.mantenido, s.sim.pulsados.size, s.pendiente, tension(s.sim, "K1")]).toEqual([null, 0, false, true]);
  });

  it("entra en Pausa (D9 A); por pasos, la oscilación se detiene y lo avisa; Pausa y Play ya no responden", () => {
    const s = sesion(oscilante().doc.hojas[0]!, true);
    expect([s.pausada, s.pendiente, s.detenida, s.textoNuevos(), s.textoEstado()]).toEqual([true, true, false, null, "Pausa · Espera K1 (entra)"]);
    expect([s.paso(), s.textoNuevos(), s.textoEstado()]).toEqual([true, null, "Paso 1: entró K1 · Espera K1 (cae)"]);
    expect([s.paso(), s.textoNuevos(), s.detenida, s.pendiente]).toEqual([true, "Oscila: K1", true, false]);
    expect([s.paso(), s.pausar(), s.reanudar(), s.nuevos]).toEqual([false, false, false, []]);
    expect(s.textoEstado()).toBe("Simulación detenida: Oscila: K1 · F5 vuelve a Editar");
  });

  it("volver a Play mueve las que faltan, con sus avisos; el documento no cambia", () => {
    const { doc, comp } = cadena();
    const antes = serializar(doc);
    const s = sesion(doc.hojas[0]!, true);
    s.presionar(comp["s1"]!, true);
    s.paso();
    expect([tension(s.sim, "K1"), tension(s.sim, "K2"), s.pendiente]).toEqual([true, false, true]);
    expect([s.reanudar(), s.pendiente, tension(s.sim, "K5")]).toEqual([true, false, true]);
    expect(serializar(doc)).toBe(antes);
  });

  it("corto en Pausa (D6 A): se detiene en el mismo clic", () => {
    const { doc, comp } = corto();
    const s = sesion(doc.hojas[0]!, true);
    s.presionar(comp["s1"]!, false);
    expect([s.detenida, s.textoNuevos(), s.paso()]).toEqual([true, "Cortocircuito entre L y N", false]);
  });
});

describe("SesionSimulacion: pulsar y soltar (D5-B)", () => {
  it("mantener S1 arranca K1 y H1; al soltar el botón retiene; S0 para", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!);
    expect(s.presionar(comp.s1, false)).toBe(true);
    expect([s.mantenido, tension(s.sim, "K1"), encendida(s.sim, comp.h1)]).toEqual([comp.s1, true, true]);
    expect(s.soltarBoton()).toBe(true);
    expect([s.mantenido, tension(s.sim, "K1"), s.sim.pulsados.size]).toEqual([null, true, 0]);
    s.presionar(comp.s0, false);
    expect(tension(s.sim, "K1")).toBe(false);
    s.soltarBoton();
    expect([tension(s.sim, "K1"), encendida(s.sim, comp.h1), s.textoEstado()]).toEqual([false, false, null]);
  });

  it("soltar sin nada mantenido no hace nada; lo que no es pulsador no se aprieta", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!);
    expect(s.soltarBoton()).toBe(false);
    expect(s.presionar(comp.k1Bobina, false)).toBe(false);
    expect(s.presionar(comp.h1, true)).toBe(false);
    expect([s.mantenido, s.fijados, s.sim.pulsados.size]).toEqual([null, [], 0]);
  });

  it("Mayús+clic fija hasta otro clic, con Mayús o sin ella; la barra ya no dice «Fijados» (T33, F-A)", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!);
    s.presionar(comp.s0, true);
    expect([s.fijados, s.mantenido, s.textoEstado()]).toEqual([[comp.s0], null, null]);
    expect(s.soltarBoton()).toBe(false);
    s.presionar(comp.s1, false);
    expect(tension(s.sim, "K1")).toBe(false); // S0 fijado corta la marcha
    s.soltarBoton();
    s.presionar(comp.s1, true);
    expect([s.fijados, s.textoEstado()]).toEqual([[comp.s0, comp.s1], null]);
    s.presionar(comp.s0, false); // otro clic sobre el fijado lo suelta
    expect([s.fijados, s.mantenido, tension(s.sim, "K1")]).toEqual([[comp.s1], null, true]);
    s.presionar(comp.s1, true);
    expect([s.fijados, s.sim.pulsados.size, s.textoEstado()]).toEqual([[], 0, null]);
  });

  it("al perder la ventana (M-A) se suelta el mantenido y los fijados siguen", () => {
    const { doc, comp } = marchaParada();
    const s = sesion(doc.hojas[0]!);
    s.presionar(comp.s1, true);
    expect(tension(s.sim, "K1")).toBe(true);
    s.presionar(comp.s0, false);
    expect(tension(s.sim, "K1")).toBe(false);
    expect(s.perderVentana()).toBe(true);
    expect([s.mantenido, s.fijados, tension(s.sim, "K1")]).toEqual([null, [comp.s1], true]);
    expect(s.perderVentana()).toBe(false);
  });

  it("un apretar con otro mantenido (el soltar se perdió) suelta primero aquel", () => {
    const { doc, comp } = inversion();
    const s = sesion(doc.hojas[0]!);
    s.presionar(comp.s1, false);
    s.presionar(comp.s2, false);
    expect([s.mantenido, [...s.sim.pulsados], tension(s.sim, "K1"), tension(s.sim, "K2")]).toEqual([comp.s2, [comp.s2], true, false]);
  });

  it("inversión: con K1, K2 no entra; S0 apaga; con S2 entra K2 y K1 no", () => {
    const { doc, comp } = inversion();
    const s = sesion(doc.hojas[0]!);
    const pulsarYSoltar = (id: string) => {
      s.presionar(id, false);
      s.soltarBoton();
    };
    pulsarYSoltar(comp.s1);
    pulsarYSoltar(comp.s2);
    expect([tension(s.sim, "K1"), tension(s.sim, "K2")]).toEqual([true, false]);
    pulsarYSoltar(comp.s0);
    pulsarYSoltar(comp.s2);
    expect([tension(s.sim, "K1"), tension(s.sim, "K2"), s.textoNuevos()]).toEqual([false, true, null]);
  });
});

describe("SesionSimulacion: detención (D3-A) y avisos (AV-A)", () => {
  it("corto: al pulsar S1 avisa, se detiene y los pulsadores no responden", () => {
    const { doc, comp } = corto();
    const s = sesion(doc.hojas[0]!);
    expect(s.presionar(comp.s1, false)).toBe(true);
    expect(s.textoNuevos()).toBe("Cortocircuito entre L y N");
    expect(s.detenida).toBe(true);
    expect(s.textoEstado()).toBe("Simulación detenida: Cortocircuito entre L y N · F5 vuelve a Editar");
    const antes = s.sim;
    expect(s.soltarBoton()).toBe(true); // el botón se suelta, pero el estado queda
    expect(s.sim.pulsados).toEqual(antes.pulsados);
    expect(s.presionar(comp.s1, true)).toBe(false);
    expect([s.fijados, s.nuevos]).toEqual([[], []]);
  });

  it("oscilante: se detiene al entrar y lo avisa en los avisos de la entrada", () => {
    const { doc } = oscilante();
    const s = sesion(doc.hojas[0]!);
    expect([s.detenida, s.textoNuevos()]).toEqual([true, "Oscila: K1"]);
    expect(s.textoEstado()).toBe("Simulación detenida: Oscila: K1 · F5 vuelve a Editar");
  });

  it("textoNoSimula: las etiquetas repetidas, sin repetir", () => {
    const r4 = (id: string, etiqueta: string) => ({ regla: "R4", severidad: "error", id, etiqueta, otro: "contactor" }) as const;
    expect(textoNoSimula([r4("c1", "K1"), r4("c2", "K1")])).toBe("No se puede simular: K1 está repetida");
    expect(textoNoSimula([r4("c1", "K1"), r4("c2", "K1"), r4("c3", "H2")])).toBe("No se puede simular: K1 y H2 están repetidas");
  });
});

describe("Editor: entrar y salir de Simular (E-A)", () => {
  it("entra, pulsa por el punto y sale sin tocar el documento ni el historial", () => {
    const { doc, comp } = marchaParada();
    const antes = serializar(doc);
    const ed = new Editor(doc);
    let avisos = 0;
    ed.alCambiarSimulacion = () => avisos++;
    expect(ed.entrarSimulacion()).toBeNull();
    expect([ed.simulacion !== null, avisos]).toEqual([true, 1]);
    const p = puntoDe(ed, comp.s1);
    expect(ed.sobrePulsador(p.x, p.y, ESCALA)).toBe(true);
    expect(ed.presionarSimulacion(p.x, p.y, ESCALA, false)).toBe(true);
    expect(tension(ed.simulacion!.sim, "K1")).toBe(true);
    // Ajuste 4: con S1 mantenido no hay gesto, así que F5 sale.
    expect(ed.enGesto).toBe(false);
    expect(f5CambiaModo({ repetida: false, modal: false, gesto: ed.enGesto })).toBe(true);
    ed.salirSimulacion();
    expect([ed.simulacion, avisos]).toEqual([null, 3]);
    expect(ed.soltarSimulacion()).toBe(false); // el soltar que llega después no hace nada
    expect([serializar(ed.documento), ed.modificado, ed.puedeDeshacer]).toEqual([antes, false, false]);
  });

  it("el clic fuera de un pulsador no hace nada; la bobina no se pulsa", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    ed.entrarSimulacion();
    const b = puntoDe(ed, comp.k1Bobina);
    expect(ed.sobrePulsador(b.x, b.y, ESCALA)).toBe(false);
    expect(ed.presionarSimulacion(b.x, b.y, ESCALA, false)).toBe(false);
    expect(ed.presionarSimulacion(-100, -100, ESCALA, false)).toBe(false);
    expect(ed.simulacion!.sim.pulsados.size).toBe(0);
  });

  it("sin Simular, pulsar no hace nada", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    const p = puntoDe(ed, comp.s1);
    expect([ed.sobrePulsador(p.x, p.y, ESCALA), ed.presionarSimulacion(p.x, p.y, ESCALA, false), ed.soltarSimulacion()]).toEqual([false, false, false]);
  });

  it("con una bobina repetida (R4) no entra y devuelve los errores (D4-A)", () => {
    const { doc } = marchaParada();
    const ed = new Editor(doc);
    ed.ejecutar(comandos.colocar(ed.documento, { tipo: "contactor.bobina", x: 60, y: 60, rot: 0, espejado: false, etiqueta: "K1", params: {} }));
    const errores = ed.entrarSimulacion();
    expect(errores?.map((a) => a.regla)).toEqual(["R4", "R4"]);
    expect(textoNoSimula(errores!)).toBe("No se puede simular: K1 está repetida");
    expect(ed.simulacion).toBeNull();
  });
});

// ── Mando (T36) ────────────────────────────────────────────────────────────

/** L – selector S1 – H1 – N, L – seta S2 – H2 – N, L – final S3 – H3 – N, L – Q1 – F1 – 95-96 F2 – H4 – N, con F2. */
function mandoT36(): Hoja {
  const comps: [string, string, string][] = [
    ["f", "fuente.fase", "L"],
    ["n", "fuente.neutro", "N"],
    ["sel", "mando.selector", "S1"],
    ["seta", "mando.seta", "S2"],
    ["fin", "mando.final_na", "S3"],
    ["q", "proteccion.termomagnetica_unipolar", "Q1"],
    ["fu", "proteccion.fusible", "F1"],
    ["t", "proteccion.termico", "F2"],
    ["c95", "termico.contacto_nc", "F2"],
    ["h1", "senalizacion.lampara", "H1"],
    ["h2", "senalizacion.lampara", "H2"],
    ["h3", "senalizacion.bocina", "H3"],
    ["h4", "senalizacion.lampara", "H4"],
  ];
  const nodos = [
    ["f:L", "sel:13", "seta:11", "fin:13", "q:1"],
    ["sel:14", "h1:X1"],
    ["seta:12", "h2:X1"],
    ["fin:14", "h3:X1"],
    ["q:2", "fu:1"],
    ["fu:2", "c95:95"],
    ["c95:96", "h4:X1"],
    ["h1:X2", "h2:X2", "h3:X2", "h4:X2", "n:N"],
  ];
  const componentes = comps.map(([id, tipo, etiqueta]) => ({ id, tipo, x: 0, y: 0, rot: 0 as const, espejado: false, etiqueta, params: {} }));
  const extremo = (t: string) => {
    const [comp, borne] = t.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  const cables = nodos.flatMap((nodo, j) => nodo.slice(1).map((x, i) => ({ id: `w${j}_${i}`, desde: extremo(nodo[i]!), hasta: extremo(x), codos: [] })));
  return { nombre: "Hoja 1", componentes, cables };
}

describe("SesionSimulacion: mando (T36, D7-A)", () => {
  it("un clic sin Mayús acciona el selector y queda (sin mantener); otro clic lo libera", () => {
    const s = sesion(mandoT36());
    expect(encendida(s.sim, "h1")).toBe(false);
    expect(s.presionar("sel", false)).toBe(true);
    expect([s.mantenido, s.fijados, encendida(s.sim, "h1")]).toEqual([null, ["sel"], true]);
    expect(s.soltarBoton()).toBe(false);
    expect(encendida(s.sim, "h1")).toBe(true);
    s.presionar("sel", false);
    expect([s.fijados, encendida(s.sim, "h1")]).toEqual([[], false]);
  });

  it("la seta: un clic la acciona y abre su NC (H2 se apaga); otro clic la libera (ajuste 3); con Mayús, igual", () => {
    const s = sesion(mandoT36());
    expect(encendida(s.sim, "h2")).toBe(true);
    s.presionar("seta", false);
    s.soltarBoton();
    expect([s.fijados, encendida(s.sim, "h2")]).toEqual([["seta"], false]);
    s.presionar("seta", true);
    expect([s.fijados, encendida(s.sim, "h2")]).toEqual([[], true]);
  });

  it("el final de carrera, como el pulsador: se mantiene con el botón y, con Mayús, se fija", () => {
    const s = sesion(mandoT36());
    s.presionar("fin", false);
    expect([s.mantenido, encendida(s.sim, "h3")]).toEqual(["fin", true]);
    s.soltarBoton();
    expect(encendida(s.sim, "h3")).toBe(false);
    s.presionar("fin", true);
    s.soltarBoton();
    expect([s.fijados, encendida(s.sim, "h3")]).toEqual([["fin"], true]);
  });

  it("Q1, F1, F2 y su 95-96 no responden al clic; conducen y H4 queda encendida", () => {
    const s = sesion(mandoT36());
    for (const id of ["q", "fu", "t", "c95"]) {
      expect(s.esPulsable(id), id).toBe(false);
      expect(s.presionar(id, false), id).toBe(false);
      expect(s.presionar(id, true), id).toBe(false);
    }
    expect([s.mantenido, s.fijados, encendida(s.sim, "h4")]).toEqual([null, [], true]);
  });

  it("perder la ventana no libera los enclavados", () => {
    const s = sesion(mandoT36());
    s.presionar("sel", false);
    s.presionar("seta", false);
    expect(s.perderVentana()).toBe(false);
    expect(s.fijados).toEqual(["sel", "seta"]);
  });
});
