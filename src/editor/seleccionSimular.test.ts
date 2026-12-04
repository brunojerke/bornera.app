// Selección en Simular y estado para el panel (I3, docs/plan-I3.md): D8 A
// (el clic acciona y además selecciona), D-I3-2 A (en vacío deselecciona),
// la selección se conserva al entrar (ajuste 2), un aviso por operación y no
// por iteración del motor (ajuste 1), y el estado no recorre la hoja.
import { afterEach, describe, expect, it, vi } from "vitest";
import { BOBINAS_CADENA, cadena } from "../core/circuitos/sim";
import { marchaParada } from "../core/circuitos/marchaParada";
import { serializar } from "../core/io";
import { Editor } from "./editor";

const ESCALA = 20;

function puntoDe(ed: Editor, id: string): { x: number; y: number } {
  const c = ed.escena.obtener(id);
  if (!c) throw new Error(`Sin ${id} en la escena`);
  for (let dy = -4; dy <= 4; dy += 0.25)
    for (let dx = -4; dx <= 4; dx += 0.25) if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === id) return { x: c.x + dx, y: c.y + dy };
  throw new Error(`No hay un punto sobre ${id}`);
}

/** Un punto sin nada cerca. */
function vacio(ed: Editor): { x: number; y: number } {
  const k = ed.escena.caja!;
  return { x: k.x + k.ancho + 50, y: k.y + k.alto + 50 };
}

afterEach(() => vi.restoreAllMocks());

describe("Selección en Simular (I3)", () => {
  it("entrar a Simular conserva la selección (ajuste 2)", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    ed.seleccionarIds([comp.k1Bobina]);
    expect(ed.entrarSimulacion()).toBeNull();
    expect([...ed.seleccion]).toEqual([comp.k1Bobina]);
    ed.salirSimulacion();
    expect([...ed.seleccion]).toEqual([comp.k1Bobina]);
  });

  it("clic en un pulsador: acciona y selecciona; en una bobina: solo selecciona; en vacío: deselecciona; sin historial", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    const antes = serializar(ed.documento);
    const historial = [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado];
    ed.entrarSimulacion();
    let avisos = 0;
    ed.alCambiarSeleccion = () => avisos++;

    const s1 = puntoDe(ed, comp.s1);
    expect(ed.presionarSimulacion(s1.x, s1.y, ESCALA, true)).toBe(true);
    expect([...ed.seleccion]).toEqual([comp.s1]);
    expect(ed.simulacion!.sim.pulsados.has(comp.s1)).toBe(true);

    const k1 = puntoDe(ed, comp.k1Bobina);
    expect(ed.presionarSimulacion(k1.x, k1.y, ESCALA, false)).toBe(false);
    expect([...ed.seleccion]).toEqual([comp.k1Bobina]);
    // Volver a tocar lo mismo no avisa otra vez.
    ed.presionarSimulacion(k1.x, k1.y, ESCALA, false);
    expect(avisos).toBe(2);

    const v = vacio(ed);
    expect(ed.presionarSimulacion(v.x, v.y, ESCALA, false)).toBe(false);
    expect([...ed.seleccion]).toEqual([]);
    expect(avisos).toBe(3);

    expect([serializar(ed.documento), [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado]]).toEqual([antes, historial]);
  });

  it("un Play que mueve toda la cadena avisa una sola vez (nunca por iteración del motor, ajuste 1)", () => {
    const { doc, comp } = cadena();
    const ed = new Editor(doc);
    ed.entrarSimulacion(undefined, { pausada: true });
    let avisos = 0;
    ed.alCambiarSimulacion = () => avisos++;
    expect(ed.presionarPulsador(comp["s1"]!, true)).toBe(true);
    expect(avisos).toBe(1);
    expect(ed.reanudarSimulacion()).toBe(true);
    expect(avisos).toBe(2);
    expect(ed.simulacion!.sim.tension.filter(Boolean)).toHaveLength(BOBINAS_CADENA);
  });

  it("estadoSeleccionado: null en Editar, con varios o con nada; no recorre la hoja; el índice, una vez por sesión", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    ed.seleccionarIds([comp.k1Bobina]);
    expect(ed.estadoSeleccionado()).toBeNull();
    ed.entrarSimulacion();
    const hoja = vi.spyOn(ed as unknown as { componentesHoja: () => unknown }, "componentesHoja");
    const resumen = vi.spyOn(ed, "resumenSeleccion");
    expect(ed.estadoSeleccionado()).toEqual({ simulado: true, carga: { bobina: true, encendida: false, espera: null } });
    const indice = (ed as unknown as { indiceSim: unknown }).indiceSim;
    ed.presionarPulsador(comp.s1, true);
    expect(ed.estadoSeleccionado()?.carga?.encendida).toBe(true);
    expect((ed as unknown as { indiceSim: unknown }).indiceSim).toBe(indice);
    expect([hoja.mock.calls.length, resumen.mock.calls.length]).toEqual([0, 0]);
    ed.seleccionarIds([comp.k1Bobina, comp.h1]);
    expect(ed.estadoSeleccionado()).toBeNull();
    ed.seleccionarIds([]);
    expect(ed.estadoSeleccionado()).toBeNull();
    ed.seleccionarIds([comp.h1]);
    ed.salirSimulacion();
    expect(ed.estadoSeleccionado()).toBeNull();
  });

  it("resumen: una bobina trae sus contactos (vacío si no tiene); lo demás, null", () => {
    const { doc, comp } = marchaParada();
    const ed = new Editor(doc);
    ed.seleccionarIds([comp.k1Bobina]);
    expect(ed.resumenSeleccion().unico!.contactos!.map((f) => f.contacto)).toEqual([comp.k1Auxiliar]);
    ed.seleccionarIds([comp.h1]);
    expect(ed.resumenSeleccion().unico!.contactos).toBeNull();
    const c5 = cadena();
    const ed5 = new Editor(c5.doc);
    ed5.seleccionarIds([c5.comp["k5"]!]);
    expect(ed5.resumenSeleccion().unico!.contactos).toEqual([]);
  });
});
