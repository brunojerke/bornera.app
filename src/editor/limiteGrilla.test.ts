// El límite de la grilla en el editor (docs/plan-limite-grilla.md): la previa se
// ve en conflicto, el clic o el soltar avisan y no cambian nada, y ningún camino
// deja una excepción sin atrapar. Con un Editor de verdad y sin DOM.

import { beforeEach, describe, expect, it } from "vitest";
import { deserializar, serializar } from "../core/io";
import { MENSAJE_BORRAR_FUERA } from "../core/model/comandos";
import { crearDocumento, RANGO_GRILLA as R, type Cable, type Componente, type Documento, type Extremo } from "../core/model/documento";
import { MENSAJE_CABLE_FUERA } from "../core/model/limite";
import { buscarSimbolo } from "../core/symbols";
import type { Caja } from "../render/camara";
import { AVISO_DUPLICAR_SIN_LUGAR, Editor, type DestinoVista } from "./editor";
import type { EventoHerramienta } from "./herramientas/tipos";
import { recorteGuardado, vaciarPortapapeles } from "./portapapeles";

class VistaFalsa implements DestinoVista {
  regiones: Caja[] = [];
  cuadros = 0;
  invalidarRegion(caja: Caja): void {
    this.regiones.push(caja);
  }
  invalidar(): void {
    this.cuadros++;
  }
}

type Punto = [number, number];
const ev = ([x, y]: Punto, mas: Partial<EventoHerramienta> = {}): EventoHerramienta => ({ x, y, boton: 0, botones: 1, mayus: false, ctrl: false, escala: 20, ...mas });
const bobina = (id: string, x: number, y: number): Componente => ({ id, tipo: "contactor.bobina", x, y, rot: 0, espejado: false, etiqueta: "", params: {} });
const libre = (x: number, y: number): Extremo => ({ tipo: "libre", x, y });
const borne = (comp: string, b: string): Extremo => ({ tipo: "borne", comp, borne: b });

const SIMBOLO = "un símbolo quedaría fuera de la grilla.";

function armar(componentes: Componente[] = [], cables: Cable[] = []) {
  const doc: Documento = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-23" });
  doc.hojas[0]!.componentes = componentes;
  doc.hojas[0]!.cables = cables;
  doc.contadores = { c: componentes.length + 1, w: cables.length + 1 };
  const abre = () => expect(deserializar(serializar(doc)).ok).toBe(true);
  abre();
  const editor = new Editor(doc);
  const vista = new VistaFalsa();
  editor.vista = vista;
  const avisos: string[] = [];
  editor.alAvisar = (t) => avisos.push(t);
  const presionar = (p: Punto, mas = {}) => editor.aplicar(editor.activa.presionar(ev(p, mas)));
  const mover = (p: Punto, mas = {}) => editor.aplicar(editor.activa.mover(ev(p, mas)));
  const soltar = (p: Punto, mas = {}) => editor.aplicar(editor.activa.soltar(ev(p, { botones: 0, ...mas })));
  const clic = (p: Punto) => {
    mover(p, { botones: 0 });
    presionar(p);
    soltar(p);
  };
  const foto = JSON.stringify(doc);
  /** Nada cambió: ni las hojas, ni los contadores, ni el historial. */
  const igual = () => {
    expect(JSON.stringify(doc)).toBe(foto);
    expect(editor.historial["hechos"]).toHaveLength(0);
  };
  return { doc, editor, vista, avisos, presionar, mover, soltar, clic, igual, abre, hoja: doc.hojas[0]! };
}

/** Dos bobinas de un archivo de antes, en y = 10 000 y unidas por A2 (en 10 002). */
const viejas = () => armar([bobina("c1", 0, R), bobina("c2", 20, R)], [{ id: "w1", desde: borne("c1", "A2"), hasta: borne("c2", "A2"), codos: [] }]);

beforeEach(() => vaciarPortapapeles());

describe("la previa, el clic y el soltar contra el borde", () => {
  it("Colocar: en 9998 vale; en 9999 la previa queda en conflicto y el clic avisa", () => {
    const t = armar();
    t.editor.iniciarColocar(buscarSimbolo("contactor.bobina")!, "clic");
    t.mover([0, R - 1], { botones: 0 });
    expect(t.editor.colocar!.previa!.conflictos).toMatchObject([{ x: 0, y: R + 1 }]);
    expect(t.editor.pista).toBe(`No se puede colocar acá: ${SIMBOLO}`);
    t.presionar([0, R - 1]);
    expect(t.avisos).toEqual([`No se puede colocar acá: ${SIMBOLO}`]);
    t.igual();
    t.mover([0, R - 2], { botones: 0 });
    expect(t.editor.colocar!.previa!.conflictos).toEqual([]);
    t.presionar([0, R - 2]);
    expect(t.hoja.componentes).toHaveLength(1);
    t.abre();
  });

  it("arrastrar: la pista lo dice, al soltar avisa y todo vuelve", () => {
    const t = armar([bobina("c1", 0, R - 20)]);
    t.editor.seleccionarIds(["c1"]);
    t.presionar([0, R - 20]);
    t.mover([0, R - 10]);
    expect(t.editor.pista).toBeNull();
    t.mover([0, R + 5]);
    expect(t.editor.pista).toBe(`No se puede mover acá: ${SIMBOLO}`);
    t.soltar([0, R + 5]);
    expect(t.avisos).toEqual([`No se puede mover acá: ${SIMBOLO}`]);
    t.igual();
  });

  it("girar y espejar avisan y no tiran", () => {
    const t = armar([bobina("c1", R - 1, 0)]);
    t.editor.seleccionarIds(["c1"]);
    expect(t.editor.accion("rotar")).toBe(false);
    expect(t.avisos).toEqual([`No se puede girar: ${SIMBOLO}`]);
    t.igual();
    expect(t.editor.accion("espejar")).toBe(true);
    t.abre();
  });

  it("pegar: la previa en conflicto y el clic avisa; adentro, pega", () => {
    const t = armar([bobina("c1", 0, 0)]);
    t.editor.seleccionarIds(["c1"]);
    t.editor.accion("copiar");
    t.editor.accion("pegar");
    t.mover([50, R], { botones: 0 });
    expect(t.editor.pegando!.previa!.conflictos.length).toBeGreaterThan(0);
    expect(t.editor.pista).toBe(`No se puede pegar acá: ${SIMBOLO}`);
    t.presionar([50, R]);
    expect(t.avisos).toEqual([`No se puede pegar acá: ${SIMBOLO}`]);
    t.igual();
    t.mover([50, R - 2], { botones: 0 });
    t.presionar([50, R - 2]);
    expect(t.hoja.componentes).toHaveLength(2);
    t.abre();
  });

  it("duplicar contra el borde derecho: su aviso de siempre y la previa con ✕", () => {
    const t = armar([bobina("c1", R, 0)]);
    t.editor.seleccionarIds(["c1"]);
    t.editor.accion("duplicar");
    expect(t.avisos).toEqual([AVISO_DUPLICAR_SIN_LUGAR]);
    expect(t.editor.pegando!.previa!.conflictos.length).toBeGreaterThan(0);
    t.igual();
  });

  it("W: ni empezar, ni fijar un codo, ni terminar afuera; en 10 000, sí", () => {
    const t = armar();
    t.editor.accion("cable");
    t.clic([R + 1, 0]);
    expect(t.avisos).toEqual([MENSAJE_CABLE_FUERA]);
    expect(t.editor.cable!.enTramo).toBe(false);
    t.clic([R - 10, 0]);
    expect(t.editor.cable!.enTramo).toBe(true);
    t.mover([R + 1, 8], { botones: 0 });
    expect(t.editor.cable!.dibujo).toMatchObject({ valido: false, conflictos: [{ mensaje: MENSAJE_CABLE_FUERA }] });
    expect(t.editor.pista).toBe(MENSAJE_CABLE_FUERA);
    t.clic([R + 1, 8]);
    expect(t.avisos).toEqual([MENSAJE_CABLE_FUERA, MENSAJE_CABLE_FUERA]);
    expect(t.editor.cable!.fijados).toEqual([]);
    t.igual();
    t.clic([R, 8]);
    t.clic([R, 8]);
    expect(t.hoja.cables).toHaveLength(1);
    t.abre();
  });

  it("W entre dos bornes en 10 000: descarta la U por 10 001 y usa la recta", () => {
    const t = armar([bobina("c1", 0, R - 2), bobina("c2", 20, R - 2)]);
    t.editor.accion("cable");
    t.clic([0, R]);
    t.clic([20, R]);
    expect(t.hoja.cables).toMatchObject([{ desde: borne("c1", "A2"), hasta: borne("c2", "A2"), codos: [] }]);
    expect(t.avisos).toEqual([]);
    t.abre();
  });

  it("reconectar contra el borde no deja nada afuera", () => {
    const t = armar([bobina("c1", 0, R - 2), bobina("c2", 20, R - 12)], [{ id: "w1", desde: borne("c1", "A2"), hasta: libre(8, R), codos: [] }]);
    t.presionar([8, R]);
    t.mover([20, R - 10]);
    t.soltar([20, R - 10]);
    expect(t.hoja.cables[0]!.hasta).toEqual(borne("c2", "A2"));
    t.abre();
  });
});

describe("Supr y Cortar una bobina vieja con el borne afuera (D3 A, aj. 1)", () => {
  it.each([
    ["borrar", "No se puede borrar: "],
    ["cortar", "No se puede cortar: "],
  ] as const)("%s: avisa, marca el punto y no cambia nada", (accion, prefijo) => {
    const t = viejas();
    t.editor.seleccionarIds(["c1"]);
    const cuadros = t.vista.cuadros;
    expect(t.editor.accion(accion)).toBe(false);
    expect(t.avisos).toEqual([prefijo + MENSAJE_BORRAR_FUERA]);
    expect(t.editor["crucesRechazo"]).toMatchObject([{ x: 0, y: R + 2 }]);
    expect(t.vista.cuadros).toBeGreaterThan(cuadros);
    expect([...t.editor.seleccion]).toEqual(["c1"]);
    expect(recorteGuardado()).toBeNull();
    t.igual();
  });

  it("Cortar rechazado deja lo que ya estaba en el portapapeles", () => {
    const t = viejas();
    t.editor.seleccionarIds(["c2"]);
    t.editor.accion("copiar");
    const guardado = recorteGuardado();
    expect(guardado).not.toBeNull();
    t.editor.seleccionarIds(["c1"]);
    t.editor.accion("cortar");
    expect(recorteGuardado()).toBe(guardado);
    t.igual();
  });

  it("con el cable elegido, Cortar corta y guarda como siempre", () => {
    const t = viejas();
    t.editor.seleccionarIds(["c1", "c2", "w1"]);
    expect(t.editor.accion("cortar")).toBe(true);
    expect(t.avisos).toEqual([]);
    expect(recorteGuardado()!.componentes.map((c) => c.id)).toEqual(["c1", "c2"]);
    expect(t.hoja.componentes).toEqual([]);
    t.editor.accion("deshacer");
    expect(t.hoja.componentes).toHaveLength(2);
  });

  it("las dos juntas se arrastran hacia adentro, y después se puede borrar una", () => {
    const t = viejas();
    t.editor.seleccionarIds(["c1", "c2"]);
    t.presionar([0, R]);
    t.mover([0, R - 30]);
    t.soltar([0, R - 30]);
    expect(t.avisos).toEqual([]);
    t.editor.seleccionarIds(["c1"]);
    expect(t.editor.accion("borrar")).toBe(true);
    t.abre();
  });
});
