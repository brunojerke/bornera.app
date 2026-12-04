// Simular con varias hojas en el editor (I4b, docs/plan-I4b.md §4): una
// sola sesión para el documento, que pasa al editor de la hoja que se ve. La
// hoja que no se ve no dibuja. Lo disparado en otra hoja no parpadea: al
// verla queda con el contorno fijo, y su pestaña con una marca hasta que se
// rearma o hasta Detener (D-I4b-5 A). Los avisos que miran todas las hojas se
// ponen al día al volver a una hoja, y enseguida con un comando de hoja.

import { describe, expect, it } from "vitest";
import { colocar } from "../core/model/comandos";
import { crearDocumento, type Cable, type Componente, type Documento } from "../core/model/documento";
import type { Caja } from "../render/camara";
import { DocumentoAbierto } from "./documentoAbierto";
import type { DestinoVista, Editor } from "./editor";
import type { RelojParpadeo } from "./parpadeo";
import { textoNoSimula } from "./simulacion";

const comp = (id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente => ({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });
const cable = (id: string, a: string, ba: string, b: string, bb: string): Cable => ({
  id,
  desde: { tipo: "borne", comp: a, borne: ba },
  hasta: { tipo: "borne", comp: b, borne: bb },
  codos: [],
});

function documento(...hojas: [Componente[], Cable[]][]): Documento {
  const doc = crearDocumento({ titulo: "Simular hojas", autor: "", fecha: "2026-12-04" });
  doc.hojas = hojas.map(([componentes, cables], i) => ({ nombre: `Hoja ${i + 1}`, componentes, cables }));
  return doc;
}

/**
 * Hoja 1, el mando: Fase L1 → 95-96 de F2 → S1 → bobina K1 → Neutro N.
 * Hoja 2: Fase L1 → NA de K1 → lámpara H1 → Neutro N, y el relé térmico F2.
 */
function mandoYTermico(): Documento {
  return documento(
    [
      [comp("m1", "fuente.fase", "L1", 0, 0), comp("m2", "termico.contacto_nc", "F2", 0, 6), comp("m3", "pulsador.na", "S1", 0, 12), comp("m4", "contactor.bobina", "K1", 0, 18), comp("m5", "fuente.neutro", "N", 0, 24)],
      [cable("v1", "m1", "L", "m2", "95"), cable("v2", "m2", "96", "m3", "13"), cable("v3", "m3", "14", "m4", "A1"), cable("v4", "m4", "A2", "m5", "N")],
    ],
    [
      [comp("p1", "fuente.fase", "L1", 0, 0), comp("p2", "contactor.auxiliar_na", "K1", 0, 6), comp("p3", "senalizacion.lampara", "H1", 0, 12), comp("p4", "fuente.neutro", "N", 0, 18), comp("p5", "proteccion.termico", "F2", 12, 6)],
      [cable("u1", "p1", "L", "p2", "13"), cable("u2", "p2", "14", "p3", "X1"), cable("u3", "p3", "X2", "p4", "N")],
    ],
  );
}

/** Una vista que cuenta los pedidos de dibujo. */
function contadora(): DestinoVista & { pedidos: number } {
  const v = {
    pedidos: 0,
    invalidar() {
      v.pedidos++;
    },
    invalidarRegion(_: Caja) {
      v.pedidos++;
    },
    invalidarEstado(_: readonly Caja[]) {
      v.pedidos++;
    },
  };
  return v;
}

/** Un reloj que no corre solo: el parpadeo empieza y queda programado. */
const reloj: RelojParpadeo = { ahora: () => 0, programar: () => 0, cancelar() {}, sinAnimaciones: () => false };

/** El editor a la vista, con vista y reloj (como lo conecta el Lienzo). */
function conectado(da: DocumentoAbierto): Editor & { vista: ReturnType<typeof contadora> } {
  const ed = da.editor;
  if (!ed.vista) ed.vista = contadora();
  ed.relojParpadeo = reloj;
  return ed as Editor & { vista: ReturnType<typeof contadora> };
}

const lampara = (da: DocumentoAbierto) => {
  const s = da.simulacion!.sim;
  return s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === "p3")];
};

describe("Simular con varias hojas (I4b)", () => {
  it("una sola sesión: el clic en la hoja 1 enciende la lámpara de la hoja 2, y la sesión pasa al cambiar de pestaña", () => {
    const da = new DocumentoAbierto(mandoYTermico());
    const ed1 = conectado(da);
    expect(ed1.entrarSimulacion()).toBeNull();
    const sesion = da.simulacion!;
    expect(ed1.presionarPulsador("m3", true)).toBe(true);
    expect(lampara(da)).toBe(true);
    expect(da.elegir(1)).toBe(true);
    const ed2 = conectado(da);
    expect(da.simulacion).toBe(sesion);
    expect(ed2.simulacion).toBe(sesion);
    expect(ed1.simulacion).toBeNull();
    expect(lampara(da)).toBe(true);
    // Volver a la hoja 1: la misma sesión, con S1 fijado.
    da.elegir(0);
    expect(ed1.simulacion).toBe(sesion);
    expect(sesion.sim.pulsados.has("m3")).toBe(true);
    expect(ed1.presionarPulsador("m3")).toBe(true);
    expect(lampara(da)).toBe(false);
  });

  it("la hoja que no se ve no dibuja: los clics en la otra no le piden nada", () => {
    const da = new DocumentoAbierto(mandoYTermico());
    const ed1 = conectado(da);
    ed1.entrarSimulacion();
    da.elegir(1);
    const ed2 = conectado(da);
    const antes = ed1.vista.pedidos;
    const antes2 = ed2.vista.pedidos;
    expect(ed2.tocarProteccion("p5", { disparo: true, polo: 0 })).toBe(true);
    expect(ed2.tocarProteccion("p5")).toBe(true);
    expect(ed1.vista.pedidos - antes).toBe(0);
    expect(ed2.vista.pedidos - antes2).toBeGreaterThan(0);
  });

  it("lo que dispara en la hoja que se ve parpadea, y su pestaña lleva la marca", () => {
    const da = new DocumentoAbierto(mandoYTermico());
    conectado(da).entrarSimulacion();
    da.elegir(1);
    const ed2 = conectado(da);
    expect(da.hojasConDisparo()).toEqual([]);
    ed2.tocarProteccion("p5", { disparo: true, polo: 0 });
    expect(ed2.parpadeando).toBe(true);
    expect(da.hojasConDisparo()).toEqual([1]);
  });

  it("el 95-96 de la hoja 1 dispara el térmico de la hoja 2: sin parpadeo; al verla, contorno fijo; la marca sale al rearmar y al Detener", () => {
    const da = new DocumentoAbierto(mandoYTermico());
    const ed1 = conectado(da);
    ed1.entrarSimulacion();
    ed1.presionarPulsador("m3", true);
    expect(lampara(da)).toBe(true);
    // Un clic en el 95-96 maneja su térmico (T44), que está en la otra hoja.
    expect(ed1.tocarProteccion("m2")).toBe(true);
    expect(da.simulacion!.sim.protecciones.get("p5")).toBe("disparada");
    expect(lampara(da)).toBe(false);
    expect(ed1.parpadeando).toBe(false);
    expect(da.hojasConDisparo()).toEqual([1]);

    da.elegir(1);
    const ed2 = conectado(da);
    expect(ed2.disparados).toEqual(["p5"]);
    expect(ed2.contornoDisparo("p5")).toBe(true);
    expect(ed2.parpadeando).toBe(false);

    // Rearmar: sin marca.
    expect(ed2.tocarProteccion("p5")).toBe(true);
    expect(da.hojasConDisparo()).toEqual([]);
    expect(ed2.contornoDisparo("p5")).toBe(false);

    // Otra vez disparado, y Detener: sin marca ni contorno.
    ed2.tocarProteccion("p5", { disparo: true, polo: 0 });
    expect(da.hojasConDisparo()).toEqual([1]);
    ed2.salirSimulacion();
    expect(da.simulacion).toBeNull();
    expect(da.hojasConDisparo()).toEqual([]);
    expect(ed2.disparados).toEqual([]);
  });

  it("dos bobinas K1 en hojas distintas no entran, y el texto dice en qué hojas", () => {
    const doc = documento([[comp("a", "contactor.bobina", "K1")], []], [[comp("b", "contactor.bobina", "K1")], []]);
    const da = new DocumentoAbierto(doc);
    const errores = da.editor.entrarSimulacion();
    expect(errores?.map((a) => a.id)).toEqual(["a", "b"]);
    expect(textoNoSimula(errores!, doc)).toBe("No se puede simular: K1 está repetida (hojas 1 y 2)");
    expect(textoNoSimula(errores!)).toBe("No se puede simular: K1 está repetida");
    expect(da.simulacion).toBeNull();
  });
});

describe("avisos que miran todas las hojas, en el editor (I4b)", () => {
  /** Hoja 1: un NA K1. Hoja 2: vacía o con la bobina K1. */
  const conContacto = (bobina: boolean) => documento([[comp("na", "contactor.auxiliar_na", "K1")], []], [bobina ? [comp("k", "contactor.bobina", "K1")] : [], []]);
  const r2 = (ed: Editor) => ed.avisos.de("na").filter((a) => a.regla === "R2").length;

  it("la bobina K1 colocada en la hoja 2 saca el R2 del contacto de la hoja 1 al volver a verla", () => {
    const doc = conContacto(false);
    const da = new DocumentoAbierto(doc);
    const ed1 = da.editor;
    expect(r2(ed1)).toBe(1);
    da.elegir(1);
    da.editor.ejecutar(colocar(doc, { tipo: "contactor.bobina", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "K1", params: {} }, 1));
    // La hoja que no se ve no recalcula en cada comando: al volver.
    da.elegir(0);
    expect(r2(ed1)).toBe(0);
    // Deshacer (salta a la hoja 2 y saca la bobina); al volver, el R2 vuelve.
    expect(da.deshacer()).not.toBeNull();
    expect(da.indiceActiva).toBe(1);
    da.elegir(0);
    expect(r2(ed1)).toBe(1);
  });

  it("borrar la hoja que tiene la bobina hace aparecer el R2 enseguida", () => {
    const da = new DocumentoAbierto(conContacto(true));
    const ed1 = da.editor;
    expect(r2(ed1)).toBe(0);
    let avisado = 0;
    ed1.alCambiarAvisos = () => avisado++;
    expect(da.borrar(1)).toBe(true);
    expect(da.editor).toBe(ed1);
    expect(r2(ed1)).toBe(1);
    expect(avisado).toBeGreaterThan(0);
    expect(ed1.avisos.cuenta.avisos).toBeGreaterThan(0);
  });
});
