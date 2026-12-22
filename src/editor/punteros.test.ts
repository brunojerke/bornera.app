// El despachador de teclado (punteros.ts) con los atajos del portapapeles
// (T16, E4-A): sin DOM de verdad. Vitest corre en node, así que `window`,
// `document` y `HTMLElement` son falsos y la tecla se le pasa directo al
// listener `keydown` que registra `conectarHerramientas`.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { colocar } from "../core/model/comandos";
import { colocarDibujo } from "../core/model/comandosDibujo";
import type { Camara } from "../render/camara";
import { documentoNuevo, Editor } from "./editor";
import { conectarHerramientas } from "./punteros";
import { guardarRecorte, recorteGuardado, vaciarPortapapeles } from "./portapapeles";

/** Lo mínimo de un elemento para `esCampoEditable` y `soltarFocoDeCampo`. */
class ElementoFalso {
  isContentEditable = false;
  constructor(
    readonly tagName: string,
    readonly type = "",
  ) {}
  blur(): void {}
}

type Manejador = (e: unknown) => void;

/** Un objeto que guarda sus listeners por tipo de evento. */
function conListeners<T extends object>(base: T) {
  const manejadores = new Map<string, Manejador>();
  const obj = Object.assign(base, {
    addEventListener: (tipo: string, f: Manejador) => manejadores.set(tipo, f),
    removeEventListener: (tipo: string) => manejadores.delete(tipo),
  });
  return { obj, disparar: (tipo: string, e: unknown) => manejadores.get(tipo)!(e) };
}

/** Una tecla con Ctrl, dirigida a `target`. */
function tecla(key: string, target: unknown, mods: { ctrl?: boolean; mayus?: boolean } = { ctrl: true }) {
  return {
    key,
    code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key,
    ctrlKey: mods.ctrl ?? false,
    shiftKey: mods.mayus ?? false,
    altKey: false,
    metaKey: false,
    repeat: false,
    target,
    preventDefault: vi.fn(),
  };
}

const ESCALA = 20;
const camara = { escala: ESCALA, aGrilla: (px: number, py: number) => ({ x: px / ESCALA, y: py / ESCALA }) } as unknown as Camara;

let modal = false;

function armar(atajosActivos = () => true) {
  const ventana = conListeners({});
  vi.stubGlobal("window", ventana.obj);
  const canvas = conListeners({
    parentElement: null,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 2000, bottom: 2000 }),
    setPointerCapture: () => {},
  });
  const editor = new Editor(documentoNuevo());
  editor.vista = { invalidar: () => {}, invalidarRegion: () => {} };
  const cmd = colocar(editor.documento, { tipo: "contactor.bobina", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "K1", params: {} });
  editor.ejecutar(cmd);
  editor.seleccionarIds([cmd.id]);
  const conexion = conectarHerramientas(canvas.obj as unknown as HTMLCanvasElement, { camara, editor, atajosActivos });
  const accion = vi.spyOn(editor, "accion");
  return { editor, accion, conexion, teclado: (e: unknown) => ventana.disparar("keydown", e), alSoltarTecla: (e: unknown) => ventana.disparar("keyup", e), puntero: canvas.disparar };
}

beforeEach(() => {
  modal = false;
  vi.stubGlobal("HTMLElement", ElementoFalso);
  vi.stubGlobal("document", { activeElement: null, querySelector: () => (modal ? {} : null), addEventListener: () => {}, removeEventListener: () => {} });
  vaciarPortapapeles();
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("despachador: atajos del portapapeles (T16)", () => {
  const atajos = ["c", "x", "v", "d"];

  it("fuera de los campos, Ctrl+C, X, V y D llegan al editor y la tecla es nuestra", () => {
    const { accion, teclado } = armar();
    const cuerpo = new ElementoFalso("DIV");
    for (const k of atajos) {
      const e = tecla(k, cuerpo);
      teclado(e);
      expect(e.preventDefault).toHaveBeenCalled();
    }
    expect(accion.mock.calls.map((c) => c[0])).toEqual(["copiar", "cortar", "pegar", "duplicar"]);
  });

  it("Ctrl+A (T64): toda la hoja; en un campo de texto hace lo del campo, y en Simular nada", () => {
    const { editor, teclado } = armar();
    editor.ejecutar(colocar(editor.documento, { tipo: "contactor.bobina", x: 9000, y: 0, rot: 0, espejado: false, etiqueta: "K2", params: {} }));
    expect(editor.seleccion.size).toBe(1);
    for (const campo of [new ElementoFalso("INPUT", "text"), new ElementoFalso("INPUT", "search"), new ElementoFalso("TEXTAREA")]) {
      const e = tecla("a", campo);
      teclado(e);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
    expect(editor.seleccion.size).toBe(1);
    const e = tecla("a", new ElementoFalso("DIV"));
    teclado(e);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(editor.seleccion.size).toBe(2);

    const s = armar(() => false);
    s.editor.seleccionarIds([]);
    s.teclado(tecla("a", new ElementoFalso("DIV")));
    expect(s.accion).not.toHaveBeenCalled();
    expect(s.editor.seleccion.size).toBe(0);
  });

  it("Ctrl+Insert, Mayús+Insert y Mayús+Supr también", () => {
    const { accion, teclado } = armar();
    const cuerpo = new ElementoFalso("DIV");
    teclado(tecla("Insert", cuerpo));
    teclado(tecla("Insert", cuerpo, { mayus: true }));
    teclado(tecla("Delete", cuerpo, { mayus: true }));
    expect(accion.mock.calls.map((c) => c[0])).toEqual(["copiar", "pegar", "cortar"]);
  });

  it.each([
    ["la etiqueta del panel", new ElementoFalso("INPUT", "text")],
    ["el buscador de la paleta", new ElementoFalso("INPUT", "search")],
  ])("con el foco en %s no actúan: el campo hace lo suyo con el texto", (_, campo) => {
    const { editor, accion, teclado } = armar();
    for (const k of atajos) {
      const e = tecla(k, campo);
      teclado(e);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
    for (const [k, mods] of [
      ["Insert", { ctrl: true }],
      ["Insert", { mayus: true }],
      ["Delete", { mayus: true }],
    ] as const) {
      const e = tecla(k, campo, mods);
      teclado(e);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
    expect(accion).not.toHaveBeenCalled();
    expect(recorteGuardado()).toBeNull();
    expect(editor.herramienta).toBeNull();
    expect(editor.documento.hojas[0]!.componentes).toHaveLength(1);
  });

  it("en modo Simular no actúan", () => {
    const { editor, accion, teclado } = armar(() => false);
    const cuerpo = new ElementoFalso("DIV");
    for (const k of atajos) teclado(tecla(k, cuerpo));
    expect(accion).not.toHaveBeenCalled();
    expect(recorteGuardado()).toBeNull();
    expect(editor.herramienta).toBeNull();
    expect(editor.documento.hojas[0]!.componentes).toHaveLength(1);
  });

  it("con un diálogo abierto no actúan", () => {
    const { accion, teclado } = armar();
    modal = true;
    for (const k of atajos) teclado(tecla(k, new ElementoFalso("DIV")));
    expect(accion).not.toHaveBeenCalled();
  });

  it("Ctrl+V con el mouse sobre el lienzo: la previa aparece ahí sin esperar a que se mueva", () => {
    const { editor, teclado, puntero } = armar();
    const cuerpo = new ElementoFalso("DIV");
    teclado(tecla("c", cuerpo));
    expect(recorteGuardado()).not.toBeNull();
    puntero("pointermove", { clientX: 200, clientY: 100, buttons: 0, button: 0, shiftKey: false, ctrlKey: false });
    teclado(tecla("v", cuerpo));
    // (200, 100) px a escala 20 → (10, 5); el centro de la bobina es (0, 0).
    expect(editor.pegando!.previa).toMatchObject({ dx: 10, dy: 5 });
  });

  it("Ctrl+V con la previa ya abierta sigue en su punto", () => {
    const { editor, teclado, puntero } = armar();
    const cuerpo = new ElementoFalso("DIV");
    teclado(tecla("c", cuerpo));
    const r = recorteGuardado()!;
    puntero("pointermove", { clientX: 200, clientY: 100, buttons: 0, button: 0, shiftKey: false, ctrlKey: false });
    teclado(tecla("v", cuerpo));
    const h = editor.pegando;
    guardarRecorte({ ...r });
    teclado(tecla("v", cuerpo));
    expect(editor.pegando).toBe(h);
    expect(h!.previa).toMatchObject({ dx: 10, dy: 5 });
  });
});

describe("Línea y Rectángulo (T65)", () => {
  const cuerpo = () => new ElementoFalso("DIV");
  const raton = (x: number, y: number, mas = {}) => ({ clientX: x * ESCALA, clientY: y * ESCALA, button: 0, buttons: 1, shiftKey: false, ctrlKey: false, pointerId: 1, defaultPrevented: false, preventDefault: () => {}, ...mas });

  it("L y E ponen la herramienta; en un campo de texto y en Simular, nada (aj. 4)", () => {
    for (const [k, figura] of [["l", "linea"], ["e", "rectangulo"]] as const) {
      const a = armar();
      for (const campo of [new ElementoFalso("INPUT", "text"), new ElementoFalso("INPUT", "search"), new ElementoFalso("TEXTAREA")]) {
        const e = tecla(k, campo, {});
        a.teclado(e);
        expect(e.preventDefault).not.toHaveBeenCalled();
      }
      expect(a.editor.herramienta).toBeNull();
      a.teclado(tecla(k, cuerpo(), {}));
      expect(a.editor.dibujando?.figura).toBe(figura);

      const s = armar(() => false);
      s.teclado(tecla(k, cuerpo(), {}));
      expect([s.accion.mock.calls.length, s.editor.herramienta]).toEqual([0, null]);
    }
  });

  it("T66: escribiendo en el campo del texto, las letras, Supr y Ctrl+Z/Y son del campo: ni atajos ni historial (aj. 4)", () => {
    const { editor, accion, teclado } = armar();
    editor.accion("texto");
    accion.mockClear();
    const area = new ElementoFalso("TEXTAREA");
    const pasos = editor.historial["hechos"].length;
    for (const [k, mods] of [["t", {}], ["r", {}], ["w", {}], ["l", {}], ["Delete", {}], ["z", { ctrl: true }], ["y", { ctrl: true }], ["z", { ctrl: true, mayus: true }], ["Escape", {}]] as const) {
      const e = tecla(k, area, mods);
      teclado(e);
      expect(e.preventDefault, k).not.toHaveBeenCalled();
    }
    expect([accion.mock.calls.length, editor.escribiendo !== null, editor.historial["hechos"].length, editor.documento.hojas[0]!.componentes.length]).toEqual([0, true, pasos, 1]);
  });

  it("T66: doble clic sobre un texto lo edita; en Simular o con una herramienta, nada", () => {
    const a = armar();
    a.editor.ejecutar(colocarDibujo(a.editor.documento, { tipo: "texto", x: 20, y: 20, texto: "Hola", tamano: "chico" }));
    a.puntero("dblclick", raton(21, 20));
    expect(a.editor.textoEnEdicion?.texto).toBe("Hola");
    a.editor.cancelarTexto();
    a.editor.accion("texto");
    a.puntero("dblclick", raton(21, 20));
    expect(a.editor.textoEnEdicion).toBeNull();
    const s = armar(() => false);
    s.editor.ejecutar(colocarDibujo(s.editor.documento, { tipo: "texto", x: 20, y: 20, texto: "Hola", tamano: "chico" }));
    s.puntero("dblclick", raton(21, 20));
    expect(s.editor.textoEnEdicion).toBeNull();
  });

  it("T66: apretar en el lienzo confirma el texto que se escribía", () => {
    const { editor, puntero } = armar();
    editor.accion("texto");
    editor.empezarTexto(40, 40);
    editor.escribirTexto("Uno");
    puntero("pointerdown", raton(0, 60));
    expect(editor.documento.hojas[0]!.dibujos).toMatchObject([{ tipo: "texto", x: 40, y: 40, texto: "Uno" }]);
    expect(editor.textoEnEdicion).toMatchObject({ nuevo: true, texto: "" });
  });

  it("la T pone la herramienta Texto (T66)", () => {
    const { editor, accion, teclado } = armar();
    teclado(tecla("t", cuerpo(), {}));
    expect([accion.mock.calls.length, editor.escribiendo !== null]).toEqual([1, true]);
  });

  it("con el mouse: apretar, mover y soltar traza; Ctrl+Z en el medio no deshace nada", () => {
    const { editor, teclado, puntero } = armar();
    teclado(tecla("e", cuerpo(), {}));
    puntero("pointerdown", raton(5, 5));
    puntero("pointermove", raton(15, 12));
    teclado(tecla("z", cuerpo()));
    expect([editor.documento.hojas[0]!.componentes.length, editor.enGesto]).toEqual([1, true]);
    puntero("pointerup", raton(15, 12, { buttons: 0 }));
    puntero("lostpointercapture", {});
    expect(editor.documento.hojas[0]!.dibujos).toMatchObject([{ tipo: "rectangulo", x: 5, y: 5, ancho: 10, alto: 7 }]);
  });

  it("perder la captura o soltar fuera del lienzo no deja nada", () => {
    const { editor, teclado, puntero } = armar();
    teclado(tecla("l", cuerpo(), {}));
    puntero("pointerdown", raton(5, 5));
    puntero("pointermove", raton(15, 12));
    puntero("lostpointercapture", {});
    expect(editor.enGesto).toBe(false);
    puntero("pointerdown", raton(5, 5));
    puntero("pointermove", raton(150, 12));
    puntero("pointerup", raton(150, 12, { buttons: 0 }));
    expect([editor.documento.hojas[0]!.dibujos, editor.dibujando?.figura]).toEqual([undefined, "linea"]);
  });

  it("apretar o soltar Mayús con el mouse quieto endereza o suelta la línea ya", () => {
    const { editor, teclado, alSoltarTecla, puntero } = armar();
    teclado(tecla("l", cuerpo(), {}));
    puntero("pointerdown", raton(5, 5));
    puntero("pointermove", raton(25, 7));
    const punta = () => (editor.dibujando!.previa!.dibujo as { y2: number }).y2;
    expect(punta()).toBe(7);
    teclado(tecla("Shift", cuerpo(), { mayus: true }));
    expect(punta()).toBe(5);
    alSoltarTecla(tecla("Shift", cuerpo(), {}));
    expect(punta()).toBe(7);
  });
});
