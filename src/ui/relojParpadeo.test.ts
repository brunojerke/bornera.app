// El reloj de verdad del parpadeo (I2): las animaciones apagadas de Windows
// llegan por `prefers-reduced-motion` (D-I2-5 A).
import { describe, expect, it } from "vitest";
import { inversionPotencia } from "../core/circuitos/inversionPotencia";
import { Editor } from "../editor/editor";
import { relojDeVentana, type VentanaReloj } from "./relojParpadeo";

function ventana(reducir: boolean) {
  const v = { reducir, consultas: [] as string[], programados: [] as number[], cancelados: [] as number[] };
  const w: VentanaReloj = {
    performance: { now: () => 1234 },
    setTimeout: (_, ms) => v.programados.push(ms),
    clearTimeout: (t) => void v.cancelados.push(t),
    matchMedia: (q) => (v.consultas.push(q), { matches: v.reducir }),
  };
  return { v, reloj: relojDeVentana(w) };
}

describe("relojDeVentana", () => {
  it("usa la hora y los avisos de la ventana", () => {
    const { v, reloj } = ventana(false);
    expect([reloj.ahora(), reloj.programar(() => {}, 100)]).toEqual([1234, 1]);
    reloj.cancelar(1);
    expect([v.programados, v.cancelados]).toEqual([[100], [1]]);
  });

  it("con «reduce», 0 parpadeos y el contorno fijo; se pregunta en cada disparo", () => {
    const { v, reloj } = ventana(true);
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    ed.relojParpadeo = reloj;
    ed.entrarSimulacion();
    ed.tocarProteccion(comp.f2);
    expect([v.consultas, v.programados, ed.parpadeando, ed.contornoDisparo(comp.f2)]).toEqual([["(prefers-reduced-motion: reduce)"], [], false, true]);
    // Se prenden con la app abierta: vale desde el disparo siguiente.
    v.reducir = false;
    ed.tocarProteccion(comp.f2);
    ed.tocarProteccion(comp.f2);
    expect([v.programados, ed.parpadeando]).toEqual([[100], true]);
    ed.salirSimulacion();
    expect(v.cancelados).toEqual([1]);
  });
});
