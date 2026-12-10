// Final de carrera conmutado en el lienzo y en el panel (T53): accionado se
// dibuja con `primitivasAccionado`, como los otros finales, y el panel muestra
// sus dos polos (11-12 cerrado en reposo; 11-14 cerrado accionado).
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Hoja } from "../core/model/documento";
import { entrarSimulacion, pulsar, soltar, type Simulacion } from "../core/sim/motor";
import { dibujoDe } from "./dibujoSimulacion";
import { estadoDe, indiceEstado } from "./estadoComponente";

function hoja(): Hoja {
  const comps: [string, string, string][] = [
    ["l", "fuente.fase", "L"],
    ["n", "fuente.neutro", "N"],
    ["s", "mando.final_conmutado", "S1"],
    ["h", "senalizacion.lampara", "H1"],
    ["k", "contactor.bobina", "K1"],
  ];
  const componentes: Componente[] = comps.map(([id, tipo, etiqueta]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} }));
  const nodos = [["l:L", "s:11"], ["s:12", "h:X1"], ["s:14", "k:A1"], ["h:X2", "n:N", "k:A2"]];
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

function entrar(): Simulacion {
  const e = entrarSimulacion(hoja());
  if (!e.ok) throw new Error("No entra");
  return e.sim;
}

const accionado = (sim: Simulacion) => dibujoDe(sim).componentes.get("s")?.accionado === true;

describe("final de carrera conmutado en el lienzo y el panel (T53)", () => {
  it("en reposo no se dibuja accionado; pulsado sí; soltado vuelve", () => {
    let sim = entrar();
    expect(accionado(sim)).toBe(false);
    sim = pulsar(sim, "s");
    expect(accionado(sim)).toBe(true);
    sim = soltar(sim, "s");
    expect(accionado(sim)).toBe(false);
  });

  it("el panel: los dos polos, 11-12 cerrado en reposo y 11-14 cerrado accionado", () => {
    let sim = entrar();
    const indice = indiceEstado(sim.netlist);
    expect(estadoDe(sim, indice, "s").contacto).toEqual({
      accionado: false,
      polos: [
        { bornes: ["11", "12"], cerrado: true },
        { bornes: ["11", "14"], cerrado: false },
      ],
    });
    sim = pulsar(sim, "s");
    expect(estadoDe(sim, indice, "s").contacto).toEqual({
      accionado: true,
      polos: [
        { bornes: ["11", "12"], cerrado: false },
        { bornes: ["11", "14"], cerrado: true },
      ],
    });
  });
});
