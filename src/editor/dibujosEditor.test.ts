// Dibujos en el editor (T64, docs/plan-T64.md): clic, recuadro, Ctrl+A,
// arrastrar, copiar, pegar y borrar, solos y mezclados con símbolos y cables,
// cada uno en un paso de deshacer; y nada en Simular.

import { beforeEach, describe, expect, it } from "vitest";
import { marchaParada } from "../core/circuitos/marchaParada";
import { serializar } from "../core/io";
import { colocarDibujo, type DatosDibujo } from "../core/model/comandosDibujo";
import type { Dibujo } from "../core/model/dibujos";
import type { Caja } from "../render/camara";
import type { InfoDinamico } from "../render/capas";
import { DETALLE_COMPLETO } from "../render/detalle";
import type { Renderer } from "../render/renderer";
import { documentoNuevo, Editor, SIN_SELECCION, type DestinoVista } from "./editor";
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

const ev = (x: number, y: number, mas: Partial<EventoHerramienta> = {}): EventoHerramienta => ({ x, y, boton: 0, botones: 1, mayus: false, ctrl: false, escala: 20, ...mas });

/** Lejos del circuito: una línea, un rectángulo y un texto. */
const LINEA = { tipo: "linea", x1: 200, y1: 0, x2: 210, y2: 0, trazo: "continuo" } as const;
const RECT = { tipo: "rectangulo", x: 200, y: 10, ancho: 30, alto: 20, trazo: "rayas" } as const;
const TEXTO = { tipo: "texto", x: 202, y: 40, texto: "Tablero\nMando", tamano: "chico" } as const;

function armar(circuito = false, datos: readonly DatosDibujo[] = [LINEA, RECT, TEXTO]) {
  const doc = circuito ? marchaParada().doc : documentoNuevo();
  const ids = datos.map((d) => {
    const c = colocarDibujo(doc, d);
    c.aplicar(doc);
    return c.id;
  });
  const editor = new Editor(doc);
  const vista = new VistaFalsa();
  editor.vista = vista;
  const avisos: string[] = [];
  editor.alAvisar = (t) => avisos.push(t);
  const hoja = doc.hojas[0]!;
  const gesto = (desde: [number, number], hasta: [number, number], mas: Partial<EventoHerramienta> = {}) => {
    editor.aplicar(editor.activa.presionar(ev(...desde, mas)));
    if (desde[0] !== hasta[0] || desde[1] !== hasta[1]) editor.aplicar(editor.activa.mover(ev(...hasta, mas)));
    editor.aplicar(editor.activa.soltar(ev(...hasta, { ...mas, botones: 0 })));
  };
  const clic = (x: number, y: number, mas: Partial<EventoHerramienta> = {}) => gesto([x, y], [x, y], mas);
  const dibujo = (id: string) => hoja.dibujos?.find((d) => d.id === id);
  return { doc, hoja, editor, vista, avisos, gesto, clic, dibujo, ids: ids as [string, string, string], elegidos: () => [...editor.seleccion] };
}

/** Los pasos de deshacer que hay; los deshace todos. */
function deshacerTodo(e: Editor): number {
  let n = 0;
  while (e.puedeDeshacer) {
    e.deshacer();
    n++;
  }
  return n;
}

beforeEach(vaciarPortapapeles);

describe("elegir", () => {
  it("clic en la línea, en un lado del rectángulo y en el texto; adentro del rectángulo, nada", () => {
    const { clic, elegidos, editor, ids: [l, r, t] } = armar();
    const casos: [number, number, string[]][] = [[205, 0, [l]], [215, 10, [r]], [215, 20, []], [203, 40, [t]], [203, 41.2, [t]], [300, 300, []]];
    for (const [x, y, espera] of casos) {
      clic(x, y);
      expect(elegidos(), `${x}, ${y}`).toEqual(espera);
    }
    clic(205, 0);
    clic(215, 10, { mayus: true });
    expect(elegidos()).toEqual([l, r]);
    expect(editor.resumenSeleccion()).toMatchObject({ cantidad: 2, componentes: 0, cables: 0, dibujos: 2, unico: null, cable: null });
    expect(editor.puedeDeshacer).toBe(false);
  });

  it("recuadro: a la derecha, enteros adentro; a la izquierda, lo que toca (D-T64-1 A)", () => {
    const { gesto, elegidos, ids: [l, r, t] } = armar();
    gesto([190, -5], [220, 60]);
    expect(elegidos()).toEqual([l, t]);
    gesto([220, 60], [190, -5]);
    expect(elegidos()).toEqual([l, r, t]);
    gesto([225, 25], [205, 15]); // adentro del rectángulo
    expect(elegidos()).toEqual([]);
  });

  it("Ctrl+A: toda la hoja activa, también lo lejano; con una herramienta o en medio de un gesto, nada (aj. 2)", () => {
    const { doc, hoja, editor, elegidos } = armar(true, [LINEA, RECT, { ...TEXTO, x: 9000, y: -9000 }]);
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [], dibujos: [{ id: "d99", tipo: "linea", x1: 0, y1: 0, x2: 1, y2: 0, trazo: "continuo" }] });
    expect(editor.accion("seleccionarTodo")).toBe(true);
    expect(elegidos().sort()).toEqual([...hoja.componentes, ...hoja.cables, ...hoja.dibujos!].map((x) => x.id).sort());
    editor.seleccionarIds([]);
    editor.aplicar(editor.activa.presionar(ev(300, 300)));
    expect(editor.accion("seleccionarTodo")).toBe(false);
    editor.aplicar(editor.activa.soltar(ev(300, 300)));
    editor.iniciarCable();
    expect(editor.accion("seleccionarTodo")).toBe(false);
    expect(elegidos()).toEqual([]);
    expect(armar(false, []).editor.accion("seleccionarTodo")).toBe(false);
  });
});

describe("arrastrar", () => {
  it("un dibujo solo: un paso, y rehace por lados (aj. 4: un cambio de solo dibujos se redibuja)", () => {
    const { editor, vista, gesto, dibujo, ids: [, r] } = armar();
    const antes = structuredClone(dibujo(r));
    gesto([215, 10], [220, 13]);
    expect(dibujo(r)).toEqual({ ...antes, x: 205, y: 13 });
    expect(editor.seleccion.has(r)).toBe(true);
    // Al ocultar, los cuatro lados de antes; al volver, los cuatro de ahora. Ninguna es la caja entera.
    expect(vista.regiones).toHaveLength(8);
    expect(vista.regiones.every((k) => k.ancho <= 2 || k.alto <= 2)).toBe(true);
    // Sin arrastre de por medio: deshacer solo cambia dibujos.
    vista.regiones = [];
    vista.cuadros = 0;
    expect(deshacerTodo(editor)).toBe(1);
    expect(vista.regiones).toHaveLength(8);
    expect(vista.cuadros).toBeGreaterThan(0);
    expect(dibujo(r)).toEqual(antes);
  });

  it("todo mezclado: un paso, y deshacer deja el documento igual", () => {
    const { doc, editor, gesto, dibujo, ids: [l, , t] } = armar(true);
    const antes = serializar(doc);
    const c0 = { ...doc.hojas[0]!.componentes[0]! };
    editor.accion("seleccionarTodo");
    gesto([205, 0], [212, -4]);
    expect(dibujo(l)).toMatchObject({ x1: 207, y1: -4, x2: 217, y2: -4 });
    expect(dibujo(t)).toMatchObject({ x: 209, y: 36 });
    expect(doc.hojas[0]!.componentes[0]).toMatchObject({ x: c0.x + 7, y: c0.y - 4 });
    const despues = serializar(doc);
    expect(deshacerTodo(editor)).toBe(1);
    expect(serializar(doc)).toBe(antes);
    editor.rehacer();
    expect(serializar(doc)).toBe(despues);
  });

  it("Esc y volver al mismo punto no dejan paso, y el dibujo se vuelve a ver", () => {
    const { editor, gesto, ids: [l] } = armar();
    gesto([205, 0], [205.4, 0]);
    editor.aplicar(editor.activa.presionar(ev(205, 0)));
    editor.aplicar(editor.activa.mover(ev(215, 5)));
    expect(editor.arrastrando).toBe(true);
    editor.aplicar(editor.seleccionar.cancelar());
    expect(editor.puedeDeshacer).toBe(false);
    expect(editor.escena.mostrarDibujo(l)).toEqual([]);
  });

  it("si un dibujo se saldría de la grilla, no se mueve nada y se avisa", () => {
    const { doc, editor, avisos, gesto } = armar(true, [{ ...LINEA, x1: 9990, x2: 9999 }]);
    const antes = serializar(doc);
    editor.accion("seleccionarTodo");
    gesto([9995, 0], [10_000, 0]);
    expect([serializar(doc), editor.puedeDeshacer]).toEqual([antes, false]);
    expect(avisos).toHaveLength(1);
  });

  it("R y M también andan, cada una en un paso", () => {
    const { editor, dibujo, clic, ids: [, r] } = armar();
    clic(215, 10);
    expect([editor.accion("rotar"), editor.accion("espejar")]).toEqual([true, true]);
    expect(dibujo(r)).toMatchObject({ ancho: 20, alto: 30 });
    expect(deshacerTodo(editor)).toBe(2);
  });
});

describe("copiar, pegar, duplicar y borrar", () => {
  const nuevos = (hoja: { dibujos?: Dibujo[] }, ids: readonly string[]) => (hoja.dibujos ?? []).filter((d) => !ids.includes(d.id));
  const izquierda = (d: DatosDibujo | Dibujo) => (d.tipo === "linea" ? d.x1 : d.x);

  it("Ctrl+D corre el ancho + 2: la línea 12, el rectángulo 32, el texto y la línea vertical 2", () => {
    for (const [d, dx] of [[LINEA, 12], [RECT, 32], [TEXTO, 2], [{ ...LINEA, x2: 200, y2: 9 }, 2]] as const) {
      const { hoja, editor, ids, elegidos } = armar(false, [d]);
      editor.accion("seleccionarTodo");
      expect(editor.accion("duplicar")).toBe(true);
      const [n] = nuevos(hoja, ids);
      expect(izquierda(n!) - izquierda(d)).toBe(dx);
      expect(elegidos()).toEqual([n!.id]);
      expect(deshacerTodo(editor)).toBe(1);
    }
  });

  it("mezclado, todo corre lo mismo: la caja de la selección entera + 2 (aj. 5)", () => {
    const { hoja, editor, ids } = armar(true);
    const comps = hoja.componentes.map((c) => ({ ...c }));
    editor.accion("seleccionarTodo");
    expect(editor.accion("duplicar")).toBe(true);
    const dx = izquierda(nuevos(hoja, ids).find((d) => d.tipo === "linea")!) - 200;
    expect(hoja.componentes).toHaveLength(2 * comps.length);
    expect(hoja.componentes.slice(comps.length).map((c, i) => c.x - comps[i]!.x)).toEqual(comps.map(() => dx));
    // El borde derecho es el del rectángulo (230): nada de la copia queda a la izquierda de 232.
    expect(Math.min(...hoja.componentes.slice(comps.length).map((c) => c.x))).toBeGreaterThanOrEqual(232);
    expect(deshacerTodo(editor)).toBe(1);
  });

  it("Ctrl+C, Ctrl+X y Ctrl+V: cortar y pegar, un paso cada uno", () => {
    const { doc, hoja, editor, ids } = armar();
    const antes = serializar(doc);
    editor.accion("seleccionarTodo");
    expect(editor.accion("copiar")).toBe(true);
    expect([recorteGuardado()!.dibujos!.length, serializar(doc) === antes]).toEqual([3, true]);
    expect(editor.accion("cortar")).toBe(true);
    expect([hoja.dibujos ?? [], editor.seleccion.size, editor.resumenSeleccion()]).toEqual([[], 0, SIN_SELECCION]);
    expect(editor.accion("pegar")).toBe(true);
    editor.aplicar(editor.activa.mover(ev(0, 0)));
    editor.aplicar(editor.activa.presionar(ev(0, 0)));
    editor.aplicar(editor.activa.soltar(ev(0, 0)));
    expect(nuevos(hoja, ids).map((d) => d.tipo)).toEqual(["linea", "rectangulo", "texto"]);
    expect(deshacerTodo(editor)).toBe(2);
    expect(hoja.dibujos!.map((d) => d.id)).toEqual(ids);
  });

  it("Supr mezclado: un paso, y no queda nada elegido; deshacer deja todo igual", () => {
    const { doc, hoja, editor, elegidos, ids } = armar(true);
    const antes = serializar(doc);
    editor.accion("seleccionarTodo");
    expect(editor.accion("borrar")).toBe(true);
    expect([hoja.componentes.length, hoja.cables.length, hoja.dibujos?.length ?? 0, elegidos()]).toEqual([0, 0, 0, []]);
    expect(deshacerTodo(editor)).toBe(1);
    expect(serializar(doc)).toBe(antes);
    expect(editor.escena.cantidadDibujos).toBe(3);
    editor.seleccionarIds(ids);
    expect(elegidos()).toEqual(ids);
  });
});

describe("en la capa dinámica", () => {
  const info = (visible: Caja): InfoDinamico =>
    ({ escala: 20, dpr: 1, visible, colores: { simbolo: "#s", borne: "#b", dibujo: "#d", acento: "#a", conflicto: "#c" }, detalle: DETALLE_COMPLETO }) as unknown as InfoDinamico;
  function anotador() {
    const pedidos: { que: string; color: string; args: unknown[]; dx: number }[] = [];
    let color = "";
    let dx = 0;
    const pila: number[] = [];
    const r = new Proxy({} as Renderer, {
      get: (_, que: string) => (...args: unknown[]) => {
        if (que === "guardar") pila.push(dx);
        else if (que === "restaurar") dx = pila.pop()!;
        else if (que === "trasladar") dx += args[0] as number;
        else if (que === "estilo") color = (args[0] as { trazo: string }).trazo;
        else pedidos.push({ que, color, dx, args: que === "lineas" ? [Array.from({ length: (args[1] as number) * 4 }, (_x, i) => (args[0] as number[])[i])] : args });
      },
    });
    return { r, pedidos };
  }
  const vista: Caja = { x: 190, y: -10, ancho: 80, alto: 80 };

  it("arrastrando se ven corridos, con su color, y el resaltado los sigue", () => {
    const { editor, ids: [l] } = armar();
    editor.aplicar(editor.activa.presionar(ev(205, 0)));
    editor.aplicar(editor.activa.mover(ev(208, 0)));
    const a = anotador();
    editor.dibujarDinamico(a.r, info(vista));
    expect(editor.seleccion.has(l)).toBe(true);
    expect(a.pedidos.filter((p) => p.que === "lineas").map((p) => [p.color, p.dx, p.args[0]])).toEqual([["#d", 3, [200, 0, 210, 0]], ["#a", 0, [203, 0, 213, 0]]]);
  });

  it("elegidos: el trazo de la línea, las rayas de los cuatro lados (T68) y la caja del texto", () => {
    const { editor } = armar();
    editor.accion("seleccionarTodo");
    const a = anotador();
    editor.dibujarDinamico(a.r, info(vista));
    expect(a.pedidos.map((p) => p.que).sort()).toEqual(["lineas", "rectangulos"]);
    // El rectángulo va a rayas: una de cada 2 unidades, en 30 + 20 + 30 + 20.
    const tramos = a.pedidos.find((p) => p.que === "lineas")!.args[0] as number[];
    expect(tramos.slice(0, 4)).toEqual([200, 0, 210, 0]);
    expect(tramos.length).toBe(4 * (1 + 15 + 10 + 15 + 10));
  });

  it("la previa de pegar dibuja los dibujos, con el color de la previa (aj. 3)", () => {
    const { editor } = armar();
    editor.accion("seleccionarTodo");
    editor.accion("copiar");
    editor.accion("pegar");
    editor.aplicar(editor.activa.mover(ev(240, 30)));
    const a = anotador();
    const { dx, dy } = editor.pegando!.previa!;
    editor.dibujarDinamico(a.r, info({ x: 190 + dx, y: -10 + dy, ancho: 80, alto: 80 }));
    const previa = a.pedidos.filter((p) => p.color === "#a" && p.dx === dx);
    const lineas = previa.find((p) => p.que === "lineas")!.args[0] as number[];
    expect(lineas.slice(0, 4)).toEqual([200, 0, 210, 0]);
    expect(lineas.length).toBeGreaterThan(8);
    expect(previa.filter((p) => p.que === "texto").map((p) => p.args[2])).toEqual(["Tablero", "Mando"]);
  });
});

describe("el resaltado respeta el trazo (T68, aj. 7)", () => {
  const vista: Caja = { x: 190, y: -10, ancho: 80, alto: 80 };
  /** Los tramos de acento del próximo cuadro, y su grosor. */
  function resaltado(editor: Editor, escala = 20) {
    let [color, grosor] = ["", 0];
    const tramos: number[][] = [];
    const r = new Proxy({} as Renderer, {
      get: (_, que: string) => (...a: unknown[]) => {
        if (que === "estilo") ({ trazo: color, grosor } = a[0] as { trazo: string; grosor: number });
        if (que === "lineas" && color === "#a") for (let i = 0; i < (a[1] as number); i++) tramos.push([0, 1, 2, 3].map((k) => (a[0] as number[])[4 * i + k]!));
      },
    });
    editor.dibujarDinamico(r, { escala, dpr: 1, visible: vista, colores: { simbolo: "#s", borne: "#b", dibujo: "#d", acento: "#a", conflicto: "#c", fondo: "#f" }, detalle: DETALLE_COMPLETO } as unknown as InfoDinamico);
    return { tramos, grosor };
  }
  /** Los tramos que pinta el dibujo en la capa estática. */
  function pintados(editor: Editor, escala = 20): number[][] {
    const tramos: number[][] = [];
    const r = new Proxy({} as Renderer, {
      get: (_, que: string) => (...a: unknown[]) => {
        if (que === "lineas") for (let i = 0; i < (a[1] as number); i++) tramos.push([0, 1, 2, 3].map((k) => (a[0] as number[])[4 * i + k]!));
      },
    });
    editor.escena.dibujar(r, { escala, visible: vista, colores: { simbolo: "#s", borne: "#b", dibujo: "#d" }, detalle: DETALLE_COMPLETO });
    return tramos;
  }

  it.each([["línea", LINEA], ["rectángulo", { ...RECT, trazo: "continuo" }]] as const)("%s elegida: a rayas y vuelta cambian el cuadro siguiente, sin mover el ratón", (_n, d) => {
    const { editor, vista: v, ids: [id] } = armar(false, [d]);
    editor.seleccionarIds([id]);
    const continuo = resaltado(editor).tramos;
    expect(continuo).toEqual(pintados(editor));
    for (const [trazo, hay] of [["rayas", false], ["continuo", true]] as const) {
      v.cuadros = 0;
      expect(editor.cambiarTrazo(trazo)).toBe(true);
      expect(v.cuadros).toBeGreaterThan(0);
      expect(JSON.stringify(resaltado(editor).tramos) === JSON.stringify(continuo)).toBe(hay);
    }
    editor.deshacer();
    expect(resaltado(editor).tramos.length).toBeGreaterThan(continuo.length);
  });

  it.each([3, 6.2, 20, 80])("a %f px por unidad: cada raya sobre la suya, más gruesa, y con el mismo hueco", (escala) => {
    const { editor, ids } = armar(false, [{ ...LINEA, trazo: "rayas" }, RECT, { tipo: "linea", x1: 200, y1: 45, x2: 217, y2: 58, trazo: "rayas" }]);
    editor.seleccionarIds(ids);
    const { tramos, grosor } = resaltado(editor, escala);
    const base = pintados(editor, escala);
    expect(tramos.length).toBe(base.length);
    const fino = Math.max(0.1, 1 / escala);
    expect(grosor).toBeCloseTo(3 * fino);
    tramos.forEach(([ax, ay, bx, by], i) => {
      const [cx, cy, dx, dy] = base[i]!;
      expect((ax! + bx!) / 2).toBeCloseTo((cx! + dx!) / 2);
      expect((ay! + by!) / 2).toBeCloseTo((cy! + dy!) / 2);
      const [largo, suyo] = [Math.hypot(bx! - ax!, by! - ay!), Math.hypot(dx! - cx!, dy! - cy!)];
      expect(largo).toBeGreaterThan(0);
      // Con el tope cuadrado de cada uno, ocupan lo mismo.
      if (suyo > 0.99) expect(largo + grosor).toBeCloseTo(suyo + fino);
    });
  });

  it("al arrastrar y al estirar también van a rayas", () => {
    const { editor } = armar(false, [{ ...LINEA, trazo: "rayas" }]);
    editor.aplicar(editor.activa.presionar(ev(204.5, 0)));
    editor.aplicar(editor.activa.mover(ev(207.5, 0)));
    expect(editor.enGesto).toBe(true);
    const corridos = resaltado(editor).tramos;
    expect(corridos.length).toBe(5);
    expect(corridos[0]).toEqual([203.1, 0, 203.9, 0].map((x) => expect.closeTo(x)));
    editor.aplicar(editor.activa.soltar(ev(207.5, 0, { botones: 0 })));
    editor.aplicar(editor.activa.presionar(ev(213, 0)));
    editor.aplicar(editor.activa.mover(ev(223, 0)));
    expect(editor.trazando).toBe(true);
    expect(resaltado(editor).tramos.length).toBe(10);
  });
});

describe("Simular no toca los dibujos", () => {
  it("al entrar salen de la selección; el clic no los elige ni los mueve", () => {
    const { doc, editor, elegidos, ids: [l], hoja } = armar(true);
    const antes = serializar(doc);
    const c = hoja.componentes[0]!.id;
    editor.seleccionarIds([c, l]);
    expect(editor.entrarSimulacion()).toBeNull();
    expect(elegidos()).toEqual([c]);
    editor.presionarSimulacion(205, 0, 20, false);
    editor.soltarSimulacion();
    expect([elegidos(), serializar(doc), editor.puedeDeshacer]).toEqual([[], antes, false]);
    editor.salirSimulacion();
  });
});
