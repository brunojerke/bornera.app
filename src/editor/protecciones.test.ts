// Protecciones a mano en el editor (T44; docs/plan-T44.md): el clic en
// Simular reconoce la zona en coordenadas del símbolo (girado y espejado), los
// pulsadores siguen igual, en Editar el clic selecciona, el estado no va al
// `.brn` ni al historial, salir y volver a entrar deja todo cerrado, y
// rearmar o reponer pide borrar el aviso (ajuste 3).
import { describe, expect, it } from "vitest";
import { inversionCorto, inversionPotencia } from "../core/circuitos/inversionPotencia";
import { serializar } from "../core/io";
import * as comandos from "../core/model/comandos";
import { crearDocumento } from "../core/model/documento";
import { buscarSimbolo, transformarPunto, type Rotacion, type Transformacion } from "../core/symbols";
import { CLASE_CORTO, CLASE_FASE } from "../render/escenaEditable";
import type { EventoHerramienta } from "./herramientas/tipos";
import { Editor } from "./editor";

const ESCALA = 20;
const ev = (x: number, y: number): EventoHerramienta => ({ x, y, boton: 0, botones: 0, mayus: false, ctrl: false, escala: ESCALA });

const ORIENTACIONES: Transformacion[] = ([0, 90, 180, 270] as Rotacion[]).flatMap((rotacion) => [
  { rotacion, espejado: false },
  { rotacion, espejado: true },
]);

function puntoDe(ed: Editor, id: string): { x: number; y: number } {
  const c = ed.escena.obtener(id);
  if (!c) throw new Error(`Sin ${id} en la escena`);
  for (let dy = -4; dy <= 4; dy += 0.25)
    for (let dx = -4; dx <= 4; dx += 0.25) if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === id) return { x: c.x + dx, y: c.y + dy };
  throw new Error(`No hay un punto sobre ${id}`);
}

/** Un diferencial bipolar y un fusible tripolar sueltos, con la orientación `t`. */
function sueltos(t: Transformacion) {
  const ed = new Editor(crearDocumento({ titulo: "", autor: "", fecha: "2026-11-28" }));
  const poner = (tipo: string, x: number, etiqueta: string) => {
    const k = comandos.colocar(ed.documento, { tipo, x, y: 0, rot: t.rotacion, espejado: t.espejado, etiqueta, params: {} });
    ed.ejecutar(k);
    return k.id;
  };
  return { ed, dif: poner("proteccion.diferencial_bipolar", 0, "Q1"), fus: poner("proteccion.fusible_tripolar", 20, "F1") };
}

/** El punto local (lx, ly) del símbolo colocado en (cx, 0) con `t`, en la hoja. */
const enHoja = (lx: number, ly: number, cx: number, t: Transformacion) => {
  const p = transformarPunto(lx, ly, t);
  return { x: p.x + cx, y: p.y };
};

describe("Editor (T44): el clic en Simular reconoce la zona, girada y espejada", () => {
  it.each(ORIENTACIONES.map((t) => [`${t.rotacion}°${t.espejado ? " espejado" : ""}`, t] as const))("diferencial: el «T» dispara y la palanca rearma; fusible: cada polo, %s", (_, t) => {
    const { ed, dif, fus } = sueltos(t);
    expect(ed.entrarSimulacion()).toBeNull();
    const z = buscarSimbolo("proteccion.diferencial_bipolar")!.zonaDisparo!;
    const T = enHoja(z.x + z.ancho / 2, z.y + z.alto / 2, 0, t);
    expect(ed.sobrePulsador(T.x, T.y, ESCALA)).toBe(true);
    expect(ed.presionarSimulacion(T.x, T.y, ESCALA, false)).toBe(true);
    expect([ed.simulacion!.sim.protecciones.get(dif), ed.escena.obtener(dif)?.marcado, ed.simulacion!.textoNuevos()]).toEqual(["disparada", true, "Q1 disparó (prueba)"]);
    // Soltar el botón después de un clic en una protección no hace nada (no hay mantenido).
    expect(ed.soltarSimulacion()).toBe(false);
    // El «T» otra vez no hace nada; la palanca (la cuchilla del polo 3-4) rearma y cierra.
    expect(ed.presionarSimulacion(T.x, T.y, ESCALA, false)).toBe(false);
    const palanca = enHoja(1, -1, 0, t);
    expect(ed.presionarSimulacion(palanca.x, palanca.y, ESCALA, false)).toBe(true);
    expect([ed.simulacion!.sim.protecciones.size, ed.escena.obtener(dif)?.marcado, ed.simulacion!.borraAviso]).toEqual([0, undefined, true]);
    // Fusible: cada polo por su eje.
    for (const [i, lx] of [-2, 0, 2].entries()) {
      const p = enHoja(lx + 0.2, 0.6, 20, t);
      expect(ed.presionarSimulacion(p.x, p.y, ESCALA, false), `polo ${i}`).toBe(true);
      expect([...ed.simulacion!.sim.fundidos.get(fus)!].sort()).toEqual([0, 1, 2].slice(0, i + 1));
    }
    expect([ed.escena.obtener(fus)?.marcado, ed.simulacion!.textoNuevos()]).toEqual([true, "F1 fundido en 5-6"]);
  });
});

describe("Editor (T44): pulsadores, Editar, documento e historial", () => {
  it("el pulsador sigue igual; un clic en una protección suelta antes el mantenido", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    ed.entrarSimulacion();
    const s1 = puntoDe(ed, comp.s1);
    expect(ed.presionarSimulacion(s1.x, s1.y, ESCALA, false)).toBe(true);
    expect([ed.simulacion!.mantenido, ed.simulacion!.sim.giros]).toEqual([comp.s1, [1]]);
    const f2 = puntoDe(ed, comp.f2);
    expect(ed.presionarSimulacion(f2.x, f2.y, ESCALA, false)).toBe(true);
    expect([ed.simulacion!.mantenido, ed.simulacion!.sim.giros, ed.simulacion!.textoNuevos()]).toEqual([null, [0], "F2 disparó (sobrecarga)"]);
    // Térmico disparado: 95-96 se ve accionado (abierto) y F2 con contorno.
    expect([ed.escena.obtener(comp.f2Contacto)?.accionado, ed.escena.obtener(comp.f2)?.marcado]).toEqual([true, true]);
  });

  it("abierta: dibujo abierto, sin contorno ni aviso", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    ed.entrarSimulacion();
    expect(ed.escena.obtener(comp.q1)?.accionado).toBe(true);
    expect(ed.tocarProteccion(comp.q1)).toBe(true);
    expect([ed.escena.obtener(comp.q1)?.accionado, ed.escena.obtener(comp.q1)?.marcado, ed.simulacion!.textoNuevos(), ed.simulacion!.borraAviso]).toEqual([undefined, undefined, null, false]);
  });

  it("en Editar el clic en una protección la selecciona y no la toca", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    const p = puntoDe(ed, comp.q1);
    expect([ed.sobrePulsador(p.x, p.y, ESCALA), ed.presionarSimulacion(p.x, p.y, ESCALA, false), ed.tocarProteccion(comp.q1)]).toEqual([false, false, false]);
    ed.aplicar(ed.activa.presionar(ev(p.x, p.y)));
    ed.aplicar(ed.activa.soltar(ev(p.x, p.y)));
    expect([...ed.seleccion]).toEqual([comp.q1]);
  });

  it("el estado no va al .brn ni al historial; deshacer no lo toca; salir y entrar deja todo cerrado", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    ed.ejecutar(comandos.colocar(ed.documento, { tipo: "senalizacion.lampara", x: 200, y: 200, rot: 0, espejado: false, etiqueta: "H9", params: {} }));
    const antes = serializar(ed.documento);
    const historial = [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado];
    ed.entrarSimulacion();
    ed.tocarProteccion(comp.q1);
    ed.tocarProteccion(comp.f2);
    ed.tocarProteccion(comp.f1);
    expect([ed.simulacion!.sim.protecciones.size, ed.simulacion!.sim.fundidos.size]).toEqual([2, 1]);
    expect([serializar(ed.documento), [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado]]).toEqual([antes, historial]);
    ed.salirSimulacion();
    expect([ed.escena.obtener(comp.f2)?.marcado, ed.escena.obtener(comp.q1)?.accionado]).toEqual([undefined, undefined]);
    // Deshacer saca la lámpara: lo último del historial es la edición, no el estado.
    ed.deshacer();
    expect(ed.documento.hojas[0]!.componentes.some((c) => c.etiqueta === "H9")).toBe(false);
    ed.entrarSimulacion();
    expect([ed.simulacion!.sim.protecciones.size, ed.simulacion!.sim.fundidos.size, ed.escena.obtener(comp.f2)?.marcado, ed.escena.obtener(comp.q1)?.accionado]).toEqual([0, 0, undefined, true]);
  });
});

describe("Editor (T45): corto con disparo en inversion-corto", () => {
  it("S1 y S2 fijados disparan Q1: la red no queda en --conflicto ni hay «Cortocircuito»; Q1 abierto con contorno y su aviso (ajuste 2)", () => {
    const { doc, comp } = inversionCorto();
    const ed = new Editor(doc);
    ed.entrarSimulacion();
    for (const id of [comp.s1, comp.s2]) {
      const p = puntoDe(ed, id);
      expect(ed.presionarSimulacion(p.x, p.y, ESCALA, true)).toBe(true);
    }
    const s = ed.simulacion!;
    expect([s.sim.protecciones.get(comp.q1), s.textoNuevos(), s.textoEstado(), s.borraAviso]).toEqual(["disparada", "Q1 disparó: cortocircuito entre L1 y L3", null, false]);
    expect([ed.escena.obtener(comp.q1)?.accionado, ed.escena.obtener(comp.q1)?.marcado, s.sim.giros]).toEqual([undefined, true, [0]]);
    const clases = ed.documento.hojas[0]!.cables.map((c) => ed.escena.claseDeCable(c.id));
    expect([clases.filter((k) => k === CLASE_CORTO).length, clases.filter((k) => k === CLASE_FASE).length > 0]).toEqual([0, true]);
    // Rearmar con los dos apretados: vuelve a disparar, con aviso nuevo (no pide borrarlo).
    expect(ed.tocarProteccion(comp.q1)).toBe(true);
    expect([s.sim.protecciones.get(comp.q1), s.textoNuevos(), s.borraAviso, ed.escena.obtener(comp.q1)?.marcado]).toEqual(["disparada", "Q1 disparó: cortocircuito entre L1 y L3", false, true]);
  });

  it("el disparo no va al .brn ni al historial; deshacer no lo toca; salir y entrar deja Q1 cerrado", () => {
    const { doc, comp } = inversionCorto();
    const ed = new Editor(doc);
    ed.ejecutar(comandos.colocar(ed.documento, { tipo: "senalizacion.lampara", x: 200, y: 200, rot: 0, espejado: false, etiqueta: "H9", params: {} }));
    const antes = serializar(ed.documento);
    const historial = [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado];
    ed.entrarSimulacion();
    for (const id of [comp.s1, comp.s2]) {
      const p = puntoDe(ed, id);
      ed.presionarSimulacion(p.x, p.y, ESCALA, true);
    }
    expect(ed.simulacion!.sim.protecciones.get(comp.q1)).toBe("disparada");
    expect([serializar(ed.documento), [ed.puedeDeshacer, ed.puedeRehacer, ed.modificado]]).toEqual([antes, historial]);
    ed.salirSimulacion();
    ed.deshacer();
    expect(ed.documento.hojas[0]!.componentes.some((c) => c.etiqueta === "H9")).toBe(false);
    ed.entrarSimulacion();
    expect([ed.simulacion!.sim.protecciones.size, ed.escena.obtener(comp.q1)?.marcado, ed.escena.obtener(comp.q1)?.accionado]).toEqual([0, undefined, true]);
  });
});

describe("SesionSimulacion (T44, ajuste 3): rearmar y reponer borran el aviso", () => {
  it("fundir y disparar avisan; reponer y rearmar piden borrarlo; abrir y cerrar no", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    ed.entrarSimulacion();
    const s = ed.simulacion!;
    const paso = (id: string) => {
      ed.tocarProteccion(id);
      return [s.textoNuevos(), s.borraAviso];
    };
    expect(paso(comp.f1)).toEqual(["F1 fundido en L1", false]);
    expect(paso(comp.f1)).toEqual([null, true]);
    expect(paso(comp.f2)).toEqual(["F2 disparó (sobrecarga)", false]);
    expect(paso(comp.f2Contacto)).toEqual([null, true]);
    expect(paso(comp.q1)).toEqual([null, false]);
    expect(paso(comp.q1)).toEqual([null, false]);
  });
});

describe("Editor (T46): el relé de sobrecorriente, como el térmico", () => {
  it.each(ORIENTACIONES.map((t) => [`${t.rotacion}°${t.espejado ? " espejado" : ""}`, t] as const))(
    "un clic en cualquier parte lo dispara (contorno y «F4 disparó (sobrecorriente)»), otro rearma y pide borrar el aviso; su 11-14 también, %s",
    (_, t) => {
      const ed = new Editor(crearDocumento({ titulo: "", autor: "", fecha: "2026-11-28" }));
      const poner = (tipo: string, x: number) => {
        const k = comandos.colocar(ed.documento, { tipo, x, y: 0, rot: t.rotacion, espejado: t.espejado, etiqueta: "F4", params: {} });
        ed.ejecutar(k);
        return k.id;
      };
      const f = poner("proteccion.sobrecorriente", 0);
      const na = poner("rele.contacto_na", 20);
      expect(ed.entrarSimulacion()).toBeNull();
      const s = ed.simulacion!;
      for (const [lx, ly] of [
        [-2, 0],
        [2, -1.5],
        [0.5, 1],
      ] as const) {
        const p = enHoja(lx, ly, 0, t);
        expect(ed.presionarSimulacion(p.x, p.y, ESCALA, false), `${lx},${ly}`).toBe(true);
        expect([s.sim.protecciones.get(f), ed.escena.obtener(f)?.marcado, s.textoNuevos()]).toEqual(["disparada", true, "F4 disparó (sobrecorriente)"]);
        // El 11-14 se ve accionado (cerrado) mientras está disparado.
        expect(ed.escena.obtener(na)?.accionado).toBe(true);
        expect(ed.presionarSimulacion(p.x, p.y, ESCALA, false)).toBe(true);
        expect([s.sim.protecciones.size, ed.escena.obtener(f)?.marcado, s.borraAviso]).toEqual([0, undefined, true]);
      }
      // Un clic en su 11-14 lo dispara y otro lo rearma.
      ed.tocarProteccion(na);
      expect(s.textoNuevos()).toBe("F4 disparó (sobrecorriente)");
      ed.tocarProteccion(na);
      expect([s.sim.protecciones.size, s.borraAviso]).toEqual([0, true]);
    },
  );
});
