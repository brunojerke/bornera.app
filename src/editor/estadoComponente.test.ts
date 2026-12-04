// Estado de un componente en Simular para el panel (I3, docs/plan-I3.md):
// bobina, contacto, protección, motor, lámpara, la bobina que espera en
// Pausa y lo que no entra en la simulación.
import { describe, expect, it } from "vitest";
import { inversionPotencia } from "../core/circuitos/inversionPotencia";
import { marchaParada } from "../core/circuitos/marchaParada";
import * as comandos from "../core/model/comandos";
import { Editor } from "./editor";
import { estadoDe, indiceEstado } from "./estadoComponente";

function estado(ed: Editor, id: string) {
  const sim = ed.simulacion!.sim;
  return estadoDe(sim, indiceEstado(sim.netlist), id);
}

describe("estadoDe (I3)", () => {
  it("marcha-parada en reposo y con S1 fijado: bobina, contactos y lámpara", () => {
    const { doc, comp } = marchaParada({ ramaNC: true });
    const ed = new Editor(doc);
    expect(ed.entrarSimulacion()).toBeNull();
    expect(estado(ed, comp.k1Bobina)).toEqual({ simulado: true, carga: { bobina: true, encendida: false, espera: null } });
    expect(estado(ed, comp.h1)).toEqual({ simulado: true, carga: { bobina: false, encendida: false, espera: null } });
    expect(estado(ed, comp.k1Auxiliar)).toEqual({ simulado: true, contacto: { accionado: false, polos: [{ bornes: ["13", "14"], cerrado: false }] } });
    expect(estado(ed, comp.k1AuxiliarNC!)).toEqual({ simulado: true, contacto: { accionado: false, polos: [{ bornes: ["21", "22"], cerrado: true }] } });
    // S0 es NC: en reposo conduce y no está accionado.
    expect(estado(ed, comp.s0).contacto).toEqual({ accionado: false, polos: [{ bornes: ["11", "12"], cerrado: true }] });

    expect(ed.presionarPulsador(comp.s1, true)).toBe(true);
    expect(estado(ed, comp.s1).contacto?.accionado).toBe(true);
    expect(estado(ed, comp.k1Bobina).carga).toEqual({ bobina: true, encendida: true, espera: null });
    expect(estado(ed, comp.k1Auxiliar).contacto).toEqual({ accionado: true, polos: [{ bornes: ["13", "14"], cerrado: true }] });
    expect(estado(ed, comp.k1AuxiliarNC!).contacto).toEqual({ accionado: true, polos: [{ bornes: ["21", "22"], cerrado: false }] });
  });

  it("en Pausa: la bobina que espera el Paso dice si entra o cae", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    expect(ed.entrarSimulacion(undefined, { pausada: true })).toBeNull();
    expect(ed.presionarPulsador(comp.s1, true)).toBe(true);
    expect(estado(ed, comp.k1Bobina).carga).toEqual({ bobina: true, encendida: true, espera: "entra" });
    expect(estado(ed, comp.k1Auxiliar).contacto?.accionado).toBe(false);
    expect(ed.pasoSimulacion()).toBe(true);
    expect(estado(ed, comp.k1Bobina).carga?.espera).toBeNull();
    expect(estado(ed, comp.k1Auxiliar).contacto?.accionado).toBe(true);
    // Se suelta S1 (retenido por 13-14) y se aprieta S0: K1 espera caer.
    ed.presionarPulsador(comp.s1, true);
    expect(ed.presionarPulsador(comp.s0, true)).toBe(true);
    expect(estado(ed, comp.k1Bobina).carga?.espera).toBe("cae");
  });

  it("inversión con potencia: protección cerrada, abierta, disparada y fundida; motor quieto y girando", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    expect(ed.entrarSimulacion()).toBeNull();
    expect(estado(ed, comp.q1).proteccion).toEqual({ estado: "cerrada", fundidos: [] });
    expect(estado(ed, comp.q1).contacto).toBeUndefined();
    expect(estado(ed, comp.m1)).toEqual({ simulado: true, motor: { giro: 0 } });
    expect(estado(ed, comp.k1Principal).contacto?.polos.map((p) => p.bornes)).toEqual([
      ["1", "2"],
      ["3", "4"],
      ["5", "6"],
    ]);

    ed.presionarPulsador(comp.s1, true);
    expect(estado(ed, comp.k1Principal).contacto?.polos.every((p) => p.cerrado)).toBe(true);
    const giro = estado(ed, comp.m1).motor!.giro;
    expect(giro === 1 || giro === -1).toBe(true);

    ed.tocarProteccion(comp.q1);
    expect(estado(ed, comp.q1).proteccion?.estado).toBe("abierta");
    expect(estado(ed, comp.m1).motor?.giro).toBe(0);
    ed.tocarProteccion(comp.f2);
    expect(estado(ed, comp.f2).proteccion?.estado).toBe("disparada");
    ed.tocarProteccion(comp.f1);
    const f1 = estado(ed, comp.f1).proteccion!;
    expect([f1.estado, f1.fundidos.length]).toEqual(["cerrada", 1]);
  });

  it("una lámpara suelta está apagada; una fuente no tiene estado propio", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    const k = comandos.colocar(ed.documento, { tipo: "senalizacion.lampara", x: 200, y: 200, rot: 0, espejado: false, etiqueta: "H9", params: {} });
    ed.ejecutar(k);
    expect(ed.entrarSimulacion()).toBeNull();
    expect(estado(ed, k.id)).toEqual({ simulado: true, carga: { bobina: false, encendida: false, espera: null } });
    expect(estado(ed, comp.fase)).toEqual({ simulado: false });
    expect(estado(ed, "no-existe")).toEqual({ simulado: false });
  });
});
