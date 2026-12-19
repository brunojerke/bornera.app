// Herramientas Línea y Rectángulo (T65, docs/plan-T65.md), con un Editor de
// verdad y sin DOM: trazar en los cuatro sentidos, lo que no se crea, los
// cortes y lo que hacen las teclas en el medio.

import { beforeEach, describe, expect, it } from "vitest";
import { marchaParada } from "../../core/circuitos/marchaParada";
import { deserializar, serializar } from "../../core/io";
import { MENSAJE_DIBUJO_FUERA, type Dibujo } from "../../core/model/dibujos";
import { hojasUnidas, type Documento } from "../../core/model/documento";
import { armarNetlist } from "../../core/sim/netlist";
import { buscarSimbolo } from "../../core/symbols";
import type { Caja } from "../../render/camara";
import type { InfoDinamico } from "../../render/capas";
import type { Renderer } from "../../render/renderer";
import type { Accion } from "../atajos";
import { AVISO_ESC_CABLE, documentoNuevo, Editor, type DestinoVista } from "../editor";
import { guardarRecorte, recorteGuardado, vaciarPortapapeles } from "../portapapeles";
import type { FiguraTrazo } from "./dibujo";
import type { EventoHerramienta } from "./tipos";

class VistaFalsa implements DestinoVista {
  cuadros = 0;
  invalidarRegion(): void {}
  invalidar(): void {
    this.cuadros++;
  }
}

type Punto = [number, number];
const ev = ([x, y]: Punto, mas: Partial<EventoHerramienta> = {}): EventoHerramienta => ({ x, y, boton: 0, botones: 1, mayus: false, ctrl: false, escala: 20, ...mas });

function armar(figura: FiguraTrazo | null, doc: Documento = documentoNuevo()) {
  const editor = new Editor(doc);
  const vista = new VistaFalsa();
  editor.vista = vista;
  const avisos: string[] = [];
  editor.alAvisar = (t) => avisos.push(t);
  if (figura) expect(editor.accion(figura)).toBe(true);
  const presionar = (p: Punto, mas = {}) => editor.aplicar(editor.activa.presionar(ev(p, mas)));
  const mover = (p: Punto, mas = {}) => editor.aplicar(editor.activa.mover(ev(p, mas)));
  const soltar = (p: Punto | null, mas = {}) => editor.aplicar(editor.activa.soltar(p && ev(p, { botones: 0, ...mas })));
  const trazar = (a: Punto, b: Punto, mas = {}) => {
    presionar(a, mas);
    mover(b, mas);
    soltar(b, mas);
  };
  const dibujos = (): Dibujo[] => doc.hojas[0]!.dibujos ?? [];
  return { doc, editor, vista, avisos, presionar, mover, soltar, trazar, dibujos, pasos: () => editor.cambios };
}

beforeEach(vaciarPortapapeles);

describe("trazar", () => {
  const sentidos: [string, Punto, Punto][] = [
    ["→ ↓", [3, 4], [13, 10]],
    ["← ↓", [13, 4], [3, 10]],
    ["→ ↑", [3, 10], [13, 4]],
    ["← ↑", [13, 10], [3, 4]],
  ];
  it.each(sentidos)("línea %s: de punta a punta, continua", (_, a, b) => {
    const { trazar, dibujos } = armar("linea");
    trazar(a, b);
    expect(dibujos()).toEqual([{ id: "d1", tipo: "linea", x1: a[0], y1: a[1], x2: b[0], y2: b[1], trazo: "continuo" }]);
  });

  it.each(sentidos)("rectángulo %s: queda normalizado", (_, a, b) => {
    const { trazar, dibujos } = armar("rectangulo");
    trazar(a, b);
    expect(dibujos()).toEqual([{ id: "d1", tipo: "rectangulo", x: 3, y: 4, ancho: 10, alto: 6, trazo: "continuo" }]);
  });

  it("puntos enteros, en el paso de la cuadrícula", () => {
    const a = armar("linea");
    a.trazar([0.4, 0.6], [7.3, 2.6]);
    a.trazar([0.9, 0.9], [7.1, 2.9], { ajuste: 4 });
    expect(a.dibujos()).toMatchObject([{ x1: 0, y1: 1, x2: 7, y2: 3 }, { x1: 0, y1: 0, x2: 8, y2: 4 }]);
  });

  it("cada figura, un paso; la herramienta sigue activa y no queda nada elegido", () => {
    const { editor, trazar, doc, dibujos } = armar("rectangulo");
    const antes = serializar(doc);
    trazar([0, 0], [4, 4]);
    trazar([10, 0], [14, 4]);
    const con = serializar(doc);
    expect([dibujos().map((d) => d.id), editor.dibujando?.figura, editor.seleccion.size]).toEqual([["d1", "d2"], "rectangulo", 0]);
    expect(deserializar(con).ok).toBe(true);
    editor.accion("deshacer");
    expect(dibujos()).toHaveLength(1);
    editor.accion("deshacer");
    expect([dibujos(), editor.puedeDeshacer]).toEqual([[], false]);
    expect(JSON.parse(serializar(doc)).hojas).toEqual(JSON.parse(antes).hojas);
    editor.accion("rehacer");
    editor.accion("rehacer");
    expect(serializar(doc)).toBe(con);
  });

  it("Mayús en la línea: horizontal, vertical o 45°, en la grilla; en el rectángulo, nada (aj. 2)", () => {
    const a = armar("linea");
    const puntos: [Punto, Punto][] = [[[20, 3], [20, 0]], [[-20, -8], [-20, 0]], [[3, -20], [0, -20]], [[20, 17], [19, 19]], [[-9, 12], [-11, 11]], [[10, -5], [8, -8]]];
    for (const [hasta, queda] of puntos) {
      a.trazar([0, 0], hasta, { mayus: true });
      const d = a.dibujos().at(-1)!;
      expect(d.tipo === "linea" && [d.x2, d.y2], String(hasta)).toEqual(queda);
    }
    const r = armar("rectangulo");
    r.trazar([0, 0], [20, 3], { mayus: true });
    expect(r.dibujos()).toMatchObject([{ ancho: 20, alto: 3 }]);
  });
});

describe("lo que no se crea", () => {
  it.each<[string, FiguraTrazo, Punto, Punto]>([
    ["línea sin largo", "linea", [5, 5], [5, 5]],
    ["línea que vuelve al mismo punto", "linea", [5, 5], [5.3, 5.3]],
    ["rectángulo sin alto", "rectangulo", [5, 5], [15, 5]],
    ["rectángulo sin ancho", "rectangulo", [5, 5], [5, 15]],
    ["clic", "rectangulo", [5, 5], [5, 5]],
  ])("%s: ni paso, ni id, ni aviso, ni previa", (_, figura, a, b) => {
    const { editor, presionar, mover, soltar, dibujos, doc, avisos, pasos } = armar(figura);
    const antes = [serializar(doc), pasos()];
    presionar(a);
    mover(b);
    expect(editor.dibujando!.previa).toBeNull();
    soltar(b);
    expect([serializar(doc), pasos()]).toEqual(antes);
    expect([dibujos(), doc.contadores["d"], avisos, editor.puedeDeshacer]).toEqual([[], undefined, [], false]);
  });

  it("con el zoom alejado, un clic que tiembla menos de 4 px no deja una rayita", () => {
    const { trazar, dibujos } = armar("linea");
    trazar([0.4, 0], [0.9, 0], { escala: 6 }); // 3 px, y cambia de punto
    expect(dibujos()).toEqual([]);
    trazar([0, 0], [1, 0], { escala: 6 }); // 6 px
    expect(dibujos()).toHaveLength(1);
  });

  it.each<[FiguraTrazo, Punto, Punto]>([
    ["linea", [9990, 0], [10_001, 0]],
    ["rectangulo", [-9990, -9990], [-10_005, -9980]],
    ["rectangulo", [10_004, 0], [9990, 10]],
  ])("%s fuera de ±10 000: no se coloca, avisa y no gasta id", (figura, a, b) => {
    const { editor, presionar, mover, soltar, dibujos, doc, avisos } = armar(figura);
    presionar(a);
    mover(b);
    expect([editor.dibujando!.previa?.fuera, editor.pista]).toEqual([true, MENSAJE_DIBUJO_FUERA]);
    soltar(b);
    expect([dibujos(), doc.contadores["d"], avisos, editor.puedeDeshacer]).toEqual([[], undefined, [MENSAJE_DIBUJO_FUERA], false]);
  });

  it("justo en ±10 000, sí", () => {
    const { trazar, dibujos } = armar("rectangulo");
    trazar([-10_000, -10_000], [10_000, 10_000]);
    expect(dibujos()).toHaveLength(1);
  });
});

describe("cortar el trazo", () => {
  const aMedias = (figura: FiguraTrazo = "linea") => {
    const a = armar(figura);
    a.trazar([0, 0], [5, 5]);
    const antes = serializar(a.doc);
    a.presionar([10, 10]);
    a.mover([20, 15]);
    expect([a.editor.dibujando!.previa !== null, a.editor.enGesto]).toEqual([true, true]);
    return { ...a, antes };
  };

  it.each<[string, (a: ReturnType<typeof armar>) => void, string | null]>([
    ["Esc", (a) => a.editor.escape(), "linea"],
    ["el botón derecho", (a) => a.presionar([20, 15], { boton: 2, botones: 3 }), "linea"],
    ["perder el puntero o el foco", (a) => a.soltar(null), "linea"],
    ["soltar fuera del lienzo", (a) => a.soltar([40, 40], { fuera: true }), "linea"],
    ["E", (a) => a.editor.accion("rectangulo"), "rectangulo"],
    ["W", (a) => a.editor.accion("cable"), null],
    ["elegir un símbolo", (a) => a.editor.iniciarColocar(buscarSimbolo("pulsador.na")!, "clic"), null],
    ["Simular", (a) => void a.editor.entrarSimulacion(), null],
    ["cerrar el documento", (a) => a.editor.cancelarHerramienta(), null],
  ])("%s: no queda nada, se redibuja y soltar después no coloca", (_, cortar, sigue) => {
    const a = aMedias();
    const cuadros = a.vista.cuadros;
    cortar(a);
    expect([a.editor.dibujando?.figura ?? null, a.editor.dibujando?.previa ?? null, a.editor.enGesto]).toEqual([sigue, null, false]);
    expect(a.vista.cuadros).toBeGreaterThan(cuadros);
    if (!a.editor.simulacion) a.soltar([20, 15]);
    a.editor.salirSimulacion();
    expect(serializar(a.doc)).toBe(a.antes);
  });

  it("Esc sin trazo termina la herramienta, y la misma letra también", () => {
    const a = armar("linea");
    a.editor.escape();
    expect(a.editor.herramienta).toBeNull();
    a.editor.accion("rectangulo");
    a.editor.accion("rectangulo");
    expect(a.editor.herramienta).toBeNull();
  });

  it("ninguna tecla toca otra cosa con el trazo a medias, y el trazo termina bien (aj. 3)", () => {
    const a = aMedias("rectangulo");
    a.editor.accion("seleccionarTodo");
    guardarRecorte({ ...({ componentes: [], cables: [] } as unknown as NonNullable<ReturnType<typeof recorteGuardado>>) });
    const recorte = recorteGuardado();
    const teclas: Accion[] = ["deshacer", "rehacer", "borrar", "borrarAtras", "copiar", "cortar", "pegar", "duplicar", "seleccionarTodo", "rotar", "rotarAntihorario", "espejar", "rectangulo"];
    for (const t of teclas) {
      expect(a.editor.accion(t), t).toBe(false);
      expect([serializar(a.doc), a.editor.enGesto, a.editor.dibujando?.previa !== null, recorteGuardado() === recorte, a.editor.seleccion.size], t).toEqual([a.antes, true, true, true, 0]);
    }
    a.soltar([20, 15]);
    expect(a.dibujos()).toHaveLength(2);
    a.editor.accion("deshacer");
    expect(a.dibujos()).toHaveLength(1);
  });

  it("con la herramienta puesta y sin trazo, Supr, copiar y girar tampoco hacen nada", () => {
    const a = armar("linea");
    a.trazar([0, 0], [5, 5]);
    for (const t of ["borrar", "copiar", "pegar", "rotar", "seleccionarTodo"] as const) expect(a.editor.accion(t), t).toBe(false);
    expect(a.dibujos()).toHaveLength(1);
  });

  it("con un cable a medias, L avisa y no lo pierde", () => {
    const a = armar(null);
    a.editor.accion("cable");
    a.presionar([0, 0]);
    a.soltar([0, 0]);
    expect(a.editor.enTramo).toBe(true);
    expect(a.editor.accion("linea")).toBe(false);
    expect([a.editor.enTramo, a.avisos]).toEqual([true, [AVISO_ESC_CABLE]]);
  });
});

describe("encima de un circuito", () => {
  it("apretar sobre un símbolo o un cable traza: no elige ni arrastra (aj. 1)", () => {
    const { doc } = marchaParada();
    const hoja = doc.hojas[0]!;
    const a = armar(null, doc);
    const c = hoja.componentes[0]!;
    const sobreCable = (() => {
      for (let x = -60; x <= 60; x++) for (let y = -60; y <= 60; y++) {
        a.presionar([x, y]);
        a.soltar([x, y]);
        const id = [...a.editor.seleccion][0];
        if (id && hoja.cables.some((w) => w.id === id)) return [x, y] as Punto;
      }
      throw new Error("No hay un cable donde clicar.");
    })();
    a.presionar([c.x, c.y]);
    a.soltar([c.x, c.y]);
    expect([...a.editor.seleccion]).toEqual([c.id]);
    const antes = JSON.stringify([hoja.componentes, hoja.cables]);
    for (const figura of ["linea", "rectangulo"] as const) {
      a.editor.accion(figura);
      expect(a.editor.seleccion.size).toBe(0);
      for (const desde of [[c.x, c.y] as Punto, sobreCable]) {
        const n = a.dibujos().length;
        a.trazar(desde, [desde[0] + 7, desde[1] + 5]);
        expect([a.dibujos().length, a.editor.seleccion.size, a.editor.arrastrando]).toEqual([n + 1, 0, false]);
      }
    }
    expect(JSON.stringify([hoja.componentes, hoja.cables])).toBe(antes);
  });

  it("netlist, avisos y etiquetas, iguales con y sin la figura", () => {
    const lectura = (a: ReturnType<typeof armar>) => [JSON.stringify(armarNetlist(hojasUnidas(a.doc)), (_, v: unknown) => (v instanceof Map || v instanceof Set ? [...v] : v)), a.editor.avisos.lista(), a.doc.hojas[0]!.componentes.map((c) => c.etiqueta)];
    const [con, sin] = [armar("rectangulo", marchaParada().doc), armar(null, marchaParada().doc)];
    con.trazar([-30, -30], [40, 40]);
    con.editor.accion("linea");
    con.trazar([-20, 10], [40, 10]);
    expect(con.dibujos()).toHaveLength(2);
    expect(lectura(con)).toEqual(lectura(sin));
  });

  it("un cable nuevo sigue el mismo camino con y sin las figuras", () => {
    const camino = (figuras: boolean) => {
      const a = armar(figuras ? "rectangulo" : null);
      if (figuras) {
        a.trazar([5, -5], [15, 20]);
        a.editor.accion("linea");
        a.trazar([10, -10], [10, 30]);
      }
      a.editor.accion("cable");
      for (const p of [[0, 0], [20, 12], [20, 12]] as Punto[]) {
        a.mover(p);
        a.presionar(p);
        a.soltar(p);
      }
      const w = a.doc.hojas[0]!.cables;
      expect(w).toHaveLength(1);
      return w;
    };
    expect(camino(true)).toEqual(camino(false));
  });
});

describe("la previa", () => {
  const info = { escala: 20, dpr: 1, visible: { x: -20, y: -20, ancho: 80, alto: 80 } as Caja, colores: { simbolo: "#s", borne: "#b", dibujo: "#d", acento: "#a", conflicto: "#c" } } as unknown as InfoDinamico;
  const pintado = (editor: Editor, visible = info.visible) => {
    const lineas: { color: string; n: number }[] = [];
    let color = "";
    const r = new Proxy({} as Renderer, {
      get: (_, que: string) => (...args: unknown[]) => {
        if (que === "estilo") color = (args[0] as { trazo: string }).trazo;
        else if (que === "lineas") lineas.push({ color, n: args[1] as number });
      },
    });
    editor.dibujarDinamico(r, { ...info, visible });
    return lineas;
  };

  it("pide cuadro solo si cambia el punto de grilla", () => {
    const { vista, presionar, mover } = armar("linea");
    mover([3, 3]);
    presionar([0, 0]);
    const antes = vista.cuadros;
    mover([5, 5]);
    expect(vista.cuadros).toBe(antes + 1);
    for (const p of [[5.1, 5], [5.4, 4.8], [4.6, 5.2]] as Punto[]) mover(p);
    expect(vista.cuadros).toBe(antes + 1);
    mover([5.6, 5]);
    expect(vista.cuadros).toBe(antes + 2);
  });

  it("con el color de los dibujos; fuera de la grilla, en conflicto; sin trazo, nada", () => {
    const l = armar("linea");
    expect(pintado(l.editor)).toEqual([]);
    l.presionar([0, 0]);
    l.mover([9, 4]);
    expect(pintado(l.editor)).toEqual([{ color: "#d", n: 1 }]);
    l.soltar([9, 4]);
    expect(pintado(l.editor)).toEqual([]);
    const r = armar("rectangulo");
    r.presionar([9990, 0]);
    r.mover([10_005, 10]);
    expect(pintado(r.editor, { x: 9980, y: -10, ancho: 60, alto: 60 })).toEqual([{ color: "#c", n: 4 }]);
  });

  it("no toca el documento hasta soltar", () => {
    const { doc, presionar, mover } = armar("rectangulo");
    const antes = serializar(doc);
    presionar([0, 0]);
    for (let i = 1; i < 30; i++) mover([i, i]);
    expect(serializar(doc)).toBe(antes);
  });
});
