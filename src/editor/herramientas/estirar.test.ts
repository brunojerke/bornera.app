// Estirar un dibujo (T65b, docs/plan-T65b.md), con un Editor de verdad y sin
// DOM: cada punta y cada esquina, lo que no deja paso, los cortes, Ctrl+Z a
// medias, lo que gana en un clic, y la previa con sus colores en los dos temas.

// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { marchaParada } from "../../core/circuitos/marchaParada";
import { serializar } from "../../core/io";
import { colocarDibujo, type DatosDibujo } from "../../core/model/comandosDibujo";
import { Mover } from "../../core/model/comandos";
import { MENSAJE_DIBUJO_FUERA, type Dibujo } from "../../core/model/dibujos";
import { hojasUnidas, type Documento } from "../../core/model/documento";
import { armarNetlist } from "../../core/sim/netlist";
import type { Caja } from "../../render/camara";
import type { InfoDinamico } from "../../render/capas";
import type { Renderer } from "../../render/renderer";
import { LADO_TIRADOR_PX } from "../../render/resaltado";
import { AVISO_ARRASTRE_CANCELADO, documentoNuevo, Editor, type DestinoVista } from "../editor";
import { cursorTirador, estirar, radioTirador, tiradores, tiradorEn } from "./estirar";
import type { EventoHerramienta } from "./tipos";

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

// Vitest deja vacío un .css importado: se lee del disco.
const temaCss = readFileSync(new URL("../../ui/tema.css", import.meta.url), "utf8") as string;

type Punto = [number, number];
const ev = ([x, y]: Punto, mas: Partial<EventoHerramienta> = {}): EventoHerramienta => ({ x, y, boton: 0, botones: 1, mayus: false, ctrl: false, escala: 20, ...mas });

/** Lejos del circuito. */
const LINEA = { tipo: "linea", x1: 200, y1: 0, x2: 210, y2: 4, trazo: "rayas" } as const;
const RECT = { tipo: "rectangulo", x: 200, y: 10, ancho: 30, alto: 20, trazo: "rayas" } as const;
const TEXTO = { tipo: "texto", x: 202, y: 40, texto: "Tablero", tamano: "grande" } as const;

/** Un editor con `datos` dibujados; queda elegido el de lugar `elegido`. */
function armar(datos: readonly DatosDibujo[] = [LINEA, RECT, TEXTO], elegido = 0, doc: Documento = documentoNuevo()) {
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
  const presionar = (p: Punto, mas = {}) => editor.aplicar(editor.activa.presionar(ev(p, mas)));
  const mover = (p: Punto, mas = {}) => editor.aplicar(editor.activa.mover(ev(p, mas)));
  const soltar = (p: Punto | null, mas = {}) => editor.aplicar(editor.activa.soltar(p && ev(p, { botones: 0, ...mas })));
  const gesto = (a: Punto, b: Punto, mas = {}) => {
    presionar(a, mas);
    mover(b, mas);
    soltar(b, mas);
  };
  const clic = (p: Punto, mas = {}) => {
    presionar(p, mas);
    soltar(p, mas);
  };
  editor.seleccionarIds([ids[elegido]!]);
  vista.cuadros = 0;
  const dibujo = (n = elegido): Dibujo => hoja.dibujos![n]!;
  return { doc, hoja, ids, editor, vista, avisos, presionar, mover, soltar, gesto, clic, dibujo, elegidos: () => [...editor.seleccion], pasos: () => editor.historial["hechos"].length };
}

describe("los tiradores", () => {
  const l: Dibujo = { id: "l", ...LINEA };
  const r: Dibujo = { id: "r", ...RECT };
  it("una línea, sus 2 puntas; un rectángulo, sus 4 esquinas y nada en el medio (D1 B); un texto, ninguno", () => {
    expect(tiradores(l)).toEqual([[200, 0], [210, 4]]);
    expect(tiradores(r)).toEqual([[200, 10], [230, 10], [230, 30], [200, 30]]);
    expect(tiradores({ id: "t", ...TEXTO })).toEqual([]);
    expect([tiradorEn(r, 215, 10), tiradorEn(r, 230, 20), tiradorEn({ id: "t", ...TEXTO }, 202, 40)]).toEqual([-1, -1, -1]);
  });

  it("se agarran a 0,75 unidades, la misma distancia con cualquier zoom", () => {
    expect([tiradorEn(r, 230.75, 9.25), tiradorEn(r, 230.76, 10), tiradorEn(r, 229.3, 30.7), tiradorEn(l, 210.7, 4)]).toEqual([1, -1, 2, 1]);
  });

  it("en uno chico, hasta un cuarto del lado: siempre queda borde para moverlo, y gana el más cercano", () => {
    const chico: Dibujo = { ...r, ancho: 1, alto: 20 } as Dibujo;
    expect([radioTirador(chico), radioTirador({ ...l, x2: 202, y2: 0 } as Dibujo), radioTirador(r)]).toEqual([0.25, 0.5, 0.75]);
    expect([tiradorEn(chico, 200.2, 10), tiradorEn(chico, 200.5, 10), tiradorEn(chico, 200.8, 10)]).toEqual([0, -1, 1]);
    const t = armar([{ ...RECT, ancho: 1, alto: 1 }]);
    t.gesto([200.5, 10], [205.5, 12]);
    expect(t.dibujo()).toMatchObject({ x: 205, y: 12, ancho: 1, alto: 1 });
  });

  it("el cursor: cruz en una punta, la flecha de la diagonal en una esquina, también al cruzar", () => {
    expect([0, 1].map((n) => cursorTirador(l, n))).toEqual(["crosshair", "crosshair"]);
    expect([0, 1, 2, 3].map((n) => cursorTirador(r, n))).toEqual(["nwse-resize", "nesw-resize", "nwse-resize", "nesw-resize"]);
    const { editor, presionar, mover, soltar } = armar(undefined, 1);
    mover([230, 30]);
    expect(editor.cursorTirador).toBe("nwse-resize");
    presionar([230, 30]);
    mover([190, 40]);
    expect(editor.cursorTirador).toBe("nesw-resize");
    soltar([190, 40]);
    mover([215, 20]);
    expect(editor.cursorTirador).toBe("");
    mover([200, 10]);
    editor.seleccionarIds([]);
    expect(editor.cursorTirador).toBe("");
  });
});

describe("estirar", () => {
  it.each([[0, { x1: 195, y1: -3 }], [1, { x2: 205, y2: 1 }]] as const)("la punta %i de una línea: un paso; conserva id, trazo, orden y la otra punta", (n, campos) => {
    const t = armar();
    const antes = structuredClone(t.hoja.dibujos!);
    const p = tiradores(t.dibujo())[n]! as Punto;
    t.gesto([p[0] + 0.3, p[1] - 0.2], [p[0] - 4.7, p[1] - 3.2]);
    expect(t.hoja.dibujos).toEqual([{ ...antes[0], ...campos }, antes[1], antes[2]]);
    expect([t.pasos(), t.elegidos()]).toEqual([1, [t.ids[0]]]);
  });

  it.each([
    [0, { x: 202, y: 13, ancho: 28, alto: 17 }],
    [1, { x: 200, y: 13, ancho: 32, alto: 17 }],
    [2, { x: 200, y: 10, ancho: 32, alto: 23 }],
    [3, { x: 202, y: 10, ancho: 28, alto: 23 }],
  ])("la esquina %i de un rectángulo: queda quieta la de enfrente", (n, campos) => {
    const t = armar(undefined, 1);
    const p = tiradores(t.dibujo())[n]! as Punto;
    t.gesto(p, [p[0] + 2, p[1] + 3]);
    expect(t.dibujo()).toEqual({ id: t.ids[1], tipo: "rectangulo", trazo: "rayas", ...campos });
    expect([t.pasos(), t.hoja.dibujos!.map((d) => d.id)]).toEqual([1, t.ids]);
  });

  it("al cruzar la esquina de enfrente queda normalizado", () => {
    for (const [a, b, campos] of [
      [[230, 30], [190, 5], { x: 190, y: 5, ancho: 10, alto: 5 }],
      [[200, 10], [240, 20], { x: 230, y: 20, ancho: 10, alto: 10 }],
      [[230, 10], [195, 35], { x: 195, y: 30, ancho: 5, alto: 5 }],
    ] as [Punto, Punto, object][]) {
      const t = armar(undefined, 1);
      t.gesto(a, b);
      expect(t.dibujo()).toEqual({ id: t.ids[1], tipo: "rectangulo", trazo: "rayas", ...campos });
    }
  });

  it("en el paso de la cuadrícula; el lado que no se movió no cambia aunque no caiga en el paso", () => {
    const t = armar([{ ...RECT, x: 201, y: 11 }]);
    t.gesto([231, 31], [236.4, 31.2], { ajuste: 4 });
    expect(t.dibujo()).toMatchObject({ x: 201, y: 11, ancho: 35, alto: 20 }); // a 236, y 31 queda
    t.gesto([236, 31], [236, 35.2], { ajuste: 4 });
    expect(t.dibujo()).toMatchObject({ ancho: 35, alto: 25 });
  });

  it("Mayús endereza la línea desde la otra punta; con el rectángulo no hace nada", () => {
    for (const [b, x2, y2] of [[[220, 2], 220, 0], [[201, 12], 200, 12], [[212, 10], 211, 11]] as [Punto, number, number][]) {
      const t = armar();
      t.gesto([210, 4], b, { mayus: true });
      expect(t.dibujo()).toMatchObject({ x1: 200, y1: 0, x2, y2 });
    }
    const t = armar(undefined, 1);
    t.gesto([230, 30], [240, 31], { mayus: true });
    expect(t.dibujo()).toMatchObject({ ancho: 40, alto: 21 });
  });

  it("Mayús apretada o soltada con el mouse quieto cambia lo que se ve", () => {
    const { editor, presionar, mover } = armar();
    presionar([210, 4]);
    mover([220, 2]);
    expect(editor.seleccionar.estirando!.dibujo).toMatchObject({ x2: 220, y2: 2 });
    mover([220, 2], { mayus: true });
    expect(editor.seleccionar.estirando!.dibujo).toMatchObject({ x2: 220, y2: 0 });
    expect(editor.trazando).toBe(true);
  });

  it("no deja paso: volver al mismo punto, o quedar sin largo, ancho o alto", () => {
    for (const [n, a, b] of [[0, [210, 4], [210.4, 4.3]], [0, [210, 4], [200, 0]], [1, [230, 30], [200, 35]], [1, [230, 30], [240, 10]]] as [number, Punto, Punto][]) {
      const t = armar(undefined, n);
      const antes = serializar(t.doc);
      t.gesto(a, b);
      expect([serializar(t.doc), t.pasos(), t.avisos, t.elegidos()]).toEqual([antes, 0, [], [t.ids[n]]]);
    }
    expect(estirar({ id: "r", ...RECT }, 2, 200, 35)).toBeNull();
  });

  it("fuera de ±10 000: la previa lo dice, al soltar avisa y no deja paso; en el borde, vale", () => {
    for (const [n, d, a, b] of [
      [1, { ...LINEA, x1: 9980, x2: 9990 }, [9990, 4], [10_001, 4]],
      [2, { ...RECT, x: 9900, y: -50 }, [9930, -30], [10_001, -30]],
      [0, { ...RECT, x: -9990, y: -9990 }, [-9990, -9990], [-9990, -10_001]],
    ] as [number, DatosDibujo, Punto, Punto][]) {
      const t = armar([d]);
      expect(tiradorEn(t.dibujo(), ...a)).toBe(n);
      const antes = serializar(t.doc);
      t.presionar(a);
      t.mover(b);
      expect([t.editor.pista, t.avisos]).toEqual([MENSAJE_DIBUJO_FUERA, []]);
      t.soltar(b);
      expect([serializar(t.doc), t.pasos(), t.avisos, t.editor.pista]).toEqual([antes, 0, [MENSAJE_DIBUJO_FUERA], null]);
      t.gesto(a, [Math.max(-10_000, Math.min(10_000, b[0])), Math.max(-10_000, Math.min(10_000, b[1]))]);
      expect(t.pasos()).toBe(1);
    }
  });

  it("solo con un dibujo elegido y en Editar: con dos, con uno y un símbolo, con un texto o en Simular no hay tirador", () => {
    const t = armar(undefined, 0, marchaParada().doc);
    const comp = t.hoja.componentes[0]!.id;
    for (const ids of [[t.ids[0]!, t.ids[1]!], [t.ids[0]!, comp], [t.ids[2]!], []]) {
      t.editor.seleccionarIds(ids);
      t.mover([210, 4]);
      expect(t.editor.cursorTirador).toBe("");
    }
    t.editor.seleccionarIds([t.ids[0]!, t.ids[1]!]);
    t.gesto([210, 4], [215, 9]); // arrastra los dos
    expect([t.dibujo(0), t.dibujo(1)]).toMatchObject([{ x1: 205, y1: 5, x2: 215, y2: 9 }, { x: 205, y: 15, ancho: 30, alto: 20 }]);
    t.editor.deshacer();
    const antes = serializar(t.doc);
    expect(t.editor.entrarSimulacion()).toBeNull();
    t.editor.seleccionarIds([t.ids[0]!]);
    t.gesto([210, 4], [215, 9]);
    const a = anotador();
    t.editor.dibujarDinamico(a.r, info("oscuro"));
    expect([t.editor.cursorTirador, a.tiradores(), t.editor.trazando]).toEqual(["", [], false]);
    t.editor.salirSimulacion();
    if (t.editor.puedeDeshacer) t.editor.deshacer();
    expect(serializar(t.doc)).toBe(antes);
  });
});

describe("cortes y deshacer", () => {
  const cortes: [string, (t: ReturnType<typeof armar>) => void][] = [
    ["Esc", (t) => t.editor.aplicar(t.editor.seleccionar.cancelar())],
    ["el botón derecho", (t) => t.presionar([220, 20], { boton: 2, botones: 3 })],
    ["perder el foco o la captura", (t) => t.soltar(null)],
    ["Ctrl+Z", (t) => expect(t.editor.accion("deshacer")).toBe(true)],
    ["otra escena o modo", (t) => t.editor.cancelarHerramienta()],
  ];
  it.each(cortes)("%s a medias: vuelve como estaba, sin paso, y sigue elegido; soltar después no hace nada", (_, cortar) => {
    const t = armar(undefined, 1);
    const antes = serializar(t.doc);
    t.presionar([230, 30]);
    t.mover([240, 35]);
    expect([t.editor.trazando, t.editor.enGesto]).toEqual([true, true]);
    cortar(t);
    expect([t.editor.trazando, t.editor.enGesto, t.editor.seleccionar.estirando]).toEqual([false, false, null]);
    t.mover([245, 38]);
    t.soltar([245, 38]);
    expect([serializar(t.doc), t.pasos(), t.elegidos(), t.avisos]).toEqual([antes, 0, [t.ids[1]], []]);
    expect(t.editor.escena.mostrarDibujo(t.ids[1]!)).toEqual([]); // ya está en la capa estática
  });

  it("L1: Ctrl+Z a medias solo cancela; un segundo Ctrl+Z deshace el paso anterior (aj. 3)", () => {
    const t = armar(undefined, 1);
    const original = serializar(t.doc);
    t.gesto([230, 30], [235, 33]);
    const uno = serializar(t.doc);
    t.presionar([235, 33]);
    t.mover([250, 50]);
    expect(t.editor.accion("deshacer")).toBe(true);
    expect([serializar(t.doc), t.pasos(), t.editor.puedeRehacer]).toEqual([uno, 1, false]);
    expect(t.editor.accion("deshacer")).toBe(true);
    expect([serializar(t.doc), t.pasos()]).toEqual([original, 0]);
    t.soltar([250, 50]);
    expect([serializar(t.doc), t.elegidos()]).toEqual([original, [t.ids[1]]]);
  });

  it("rehacer un estirón deja la figura idéntica: id, trazo, orden y todo el .brn (aj. 3)", () => {
    for (const [n, a, b] of [[0, [200, 0], [190, 7]], [1, [230, 30], [190, 5]]] as [number, Punto, Punto][]) {
      const t = armar(undefined, n);
      const original = serializar(t.doc);
      t.gesto(a, b);
      const estirada = [structuredClone(t.hoja.dibujos), serializar(t.doc)];
      t.editor.accion("deshacer");
      expect(serializar(t.doc)).toBe(original);
      t.editor.accion("rehacer");
      expect([t.hoja.dibujos, serializar(t.doc)]).toEqual(estirada);
      expect([t.dibujo().id, (t.dibujo() as { trazo: string }).trazo, t.hoja.dibujos!.map((d) => d.id)]).toEqual([t.ids[n], "rayas", t.ids]);
      expect(t.elegidos()).toEqual([t.ids[n]]);
    }
  });

  it("a medias, las demás acciones no hacen nada; sin pasar el umbral, Ctrl+Z tampoco", () => {
    const t = armar(undefined, 1);
    t.gesto([230, 30], [235, 33]);
    const uno = serializar(t.doc);
    t.presionar([235, 33]);
    expect(t.editor.accion("deshacer")).toBe(false);
    t.mover([250, 50]);
    for (const a of ["rehacer", "borrar", "copiar", "cortar", "duplicar", "rotar", "espejar", "linea", "cable", "seleccionarTodo"] as const) expect(t.editor.accion(a), a).toBe(false);
    expect([serializar(t.doc), t.editor.trazando]).toEqual([uno, true]);
  });

  it("si el documento cambia por otra vía, se cancela y se avisa", () => {
    const t = armar(undefined, 1);
    t.presionar([230, 30]);
    t.mover([240, 35]);
    t.editor.ejecutar(new Mover([t.ids[1]!], 1, 1));
    expect([t.avisos, t.editor.trazando]).toEqual([[AVISO_ARRASTRE_CANCELADO], false]);
    t.soltar([240, 35]);
    expect(t.dibujo()).toMatchObject({ x: 201, y: 11, ancho: 30, alto: 20 });
  });
});

describe("qué gana (D2 A)", () => {
  /** El circuito con una línea cuya punta cae justo sobre `p`, elegida. */
  const sobre = (p: Punto) => armar([{ ...LINEA, x1: p[0] + 40, y1: p[1] + 40, x2: p[0], y2: p[1] }], 0, marchaParada().doc);
  const lugares = () => {
    const { doc } = marchaParada();
    const { escena } = new Editor(doc);
    const c = doc.hojas[0]!.componentes[0]!;
    let cable: Punto | null = null;
    for (let x = -60; x < 80 && !cable; x++) for (let y = -60; y < 80 && !cable; y++) if (escena.obtenerCable(escena.idEnPunto(x, y, 0.15) ?? "")) cable = [x, y];
    return { simbolo: [[c.x, c.y], escena.idEnPunto(c.x, c.y, 0.15)!] as [Punto, string], cable: [cable!, escena.idEnPunto(...cable!, 0.15)!] as [Punto, string] };
  };

  it.each(["cable", "simbolo"] as const)("un clic sin mover elige el %s de abajo, como hoy; arrastrar estira la línea (aj. 4)", (que) => {
    const [p, abajo] = lugares()[que];
    const t = sobre(p);
    expect([t.editor.escena.idEnPunto(...p, 0.15), tiradorEn(t.dibujo(), ...p)]).toEqual([abajo, 1]);
    t.clic(p);
    expect([t.elegidos(), t.pasos()]).toEqual([[abajo], 0]);
    // Tiembla menos que el umbral (4 px): sigue siendo un clic.
    t.editor.seleccionarIds([t.ids[0]!]);
    t.gesto(p, [p[0] + 0.15, p[1]]);
    expect([t.elegidos(), t.pasos()]).toEqual([[abajo], 0]);
    // Con Mayús lo suma, como hoy.
    t.editor.seleccionarIds([t.ids[0]!]);
    t.clic(p, { mayus: true });
    expect([t.elegidos().sort(), t.pasos()]).toEqual([[abajo, t.ids[0]!].sort(), 0]);
    // Arrastrando, estira, también apretado con Mayús (L2), y no toca lo eléctrico.
    const electrico = JSON.stringify([t.hoja.componentes, t.hoja.cables]);
    for (const mayus of [false, true]) {
      t.editor.seleccionarIds([t.ids[0]!]);
      t.gesto(p, [p[0] + 3, p[1] + 3], { mayus });
      expect(t.dibujo()).toMatchObject({ x2: p[0] + 3, y2: p[1] + 3 });
      expect([t.elegidos(), JSON.stringify([t.hoja.componentes, t.hoja.cables])]).toEqual([[t.ids[0]], electrico]);
      t.editor.deshacer();
    }
  });

  it("sin nada debajo: en la punta sigue elegida; con Mayús, se quita; lejos del trazo, se deselecciona", () => {
    const t = armar();
    t.clic([210, 4]);
    expect(t.elegidos()).toEqual([t.ids[0]]);
    t.clic([210, 4], { mayus: true });
    expect(t.elegidos()).toEqual([]);
    t.editor.seleccionarIds([t.ids[0]!]);
    t.clic([210.6, 4.6]);
    expect(t.elegidos()).toEqual([]);
  });
});

describe("no es eléctrico", () => {
  it("estirar encima del circuito no cambia la netlist, los avisos, las etiquetas ni el ruteo", () => {
    const limpio = marchaParada().doc;
    const t = armar([{ ...RECT, x: 60, y: 60 }], 0, marchaParada().doc);
    const red = JSON.stringify(armarNetlist(hojasUnidas(limpio)));
    const [avisos, hoja] = [JSON.stringify(t.editor.avisos.lista()), JSON.stringify([t.hoja.componentes, t.hoja.cables])];
    t.gesto([60, 60], [-40, -40]); // tapa todo
    expect(t.dibujo()).toMatchObject({ x: -40, y: -40 });
    expect(JSON.stringify(armarNetlist(hojasUnidas(t.doc)))).toBe(red);
    expect([JSON.stringify(t.editor.avisos.lista()), JSON.stringify([t.hoja.componentes, t.hoja.cables])]).toEqual([avisos, hoja]);
    // El mismo arrastre de un símbolo acomoda los cables igual con el dibujo encima.
    const otro = new Editor(limpio);
    const id = limpio.hojas[0]!.componentes[0]!.id;
    for (const e of [otro, t.editor]) e.ejecutar(new Mover([id], 3, 0));
    expect([t.hoja.componentes, t.hoja.cables]).toEqual([limpio.hojas[0]!.componentes, limpio.hojas[0]!.cables]);
  });
});

/** El valor de un token en tema.css: en oscuro (el `:root` del principio) o con `data-tema="claro"`. */
function token(tema: "oscuro" | "claro", nombre: string): string {
  const bloque = tema === "oscuro" ? /:root\s*\{([^}]*)\}/.exec(temaCss) : /:root\[data-tema="claro"\]\s*\{([^}]*)\}/.exec(temaCss);
  const v = new RegExp(`--${nombre}:\\s*(#[0-9a-f]{6})\\s*;`).exec(bloque?.[1] ?? "");
  if (!v) throw new Error(`Falta --${nombre} en el tema ${tema}.`);
  return v[1]!;
}

const VISIBLE: Caja = { x: 180, y: -20, ancho: 90, alto: 80 };
const info = (tema: "oscuro" | "claro", escala = 20, visible = VISIBLE): InfoDinamico =>
  ({
    escala,
    visible,
    colores: { fondo: token(tema, "lienzo"), acento: token(tema, "acento"), dibujo: token(tema, "dibujo"), conflicto: token(tema, "conflicto"), simbolo: "#s", borne: "#b" },
  }) as unknown as InfoDinamico;

/** Anota lo que se pide al Renderer, con los colores puestos. */
function anotador() {
  const pedidos: { que: string; trazo: string; relleno: string; n: number; args: unknown[] }[] = [];
  let estilo = { trazo: "", relleno: "" };
  const r = new Proxy({} as Renderer, {
    get: (_, que: string) => (...args: unknown[]) => {
      if (que === "estilo") estilo = args[0] as typeof estilo;
      else {
        const n = que === "lineas" || que === "rectangulos" ? (args[1] as number) : 0;
        pedidos.push({ que, trazo: estilo.trazo, relleno: estilo.relleno, n, args: n ? [(args[0] as number[]).slice(0, 4 * n)] : args });
      }
    },
  });
  return { r, pedidos, tiradores: () => pedidos.filter((p) => p.que === "rectangulo" && p.args[4] === true) };
}

describe.each(["oscuro", "claro"] as const)("lo que se ve, tema %s (aj. 2)", (tema) => {
  const c = (n: string) => token(tema, n);
  const ver = (editor: Editor, escala = 20) => {
    const a = anotador();
    editor.dibujarDinamico(a.r, info(tema, escala));
    return a;
  };

  it("el tirador: fondo del lienzo y borde de acento, 8 px, y nunca más que la zona que se agarra", () => {
    for (const [n, escala, lado] of [[0, 20, 0.4], [1, 20, 0.4], [1, 6.2, 8 / 6.2], [1, 2, 1.5]] as const) {
      const { editor, dibujo } = armar(undefined, n);
      const a = ver(editor, escala);
      const puntos = tiradores(dibujo());
      expect(a.tiradores().map((p) => [p.relleno, p.args])).toEqual(puntos.map(([x, y]) => [c("lienzo"), [x - lado / 2, y - lado / 2, lado, lado, true]]));
      expect(a.pedidos.at(-1)).toMatchObject({ que: "rectangulos", trazo: c("acento"), n: puntos.length });
      expect(lado * escala).toBeLessThanOrEqual(LADO_TIRADOR_PX);
    }
    const varios = armar();
    varios.editor.accion("seleccionarTodo");
    expect(ver(varios.editor).tiradores()).toEqual([]);
  });

  it("la previa: el dibujo en su color, el resaltado de acento y los tiradores, donde va a quedar", () => {
    const { editor, presionar, mover } = armar([{ ...LINEA, trazo: "continuo" }]);
    presionar([210, 4]);
    mover([220, 9]);
    const a = ver(editor);
    expect(a.pedidos.filter((p) => p.que === "lineas").map((p) => [p.trazo, p.args[0]])).toEqual([[c("dibujo"), [200, 0, 220, 9]], [c("acento"), [200, 0, 220, 9]]]);
    expect(a.tiradores().map((p) => p.args.slice(0, 2))).toEqual([[199.8, -0.2], [219.8, 8.8]]);
  });

  it("fuera de la grilla, en conflicto y sin el resaltado; sin ancho, como estaba", () => {
    const t = armar([{ ...RECT, x: 9950, trazo: "continuo" }]);
    t.presionar([9980, 30]);
    t.mover([10_005, 30]);
    const a = anotador();
    t.editor.dibujarDinamico(a.r, info(tema, 20, { x: 9940, y: 0, ancho: 80, alto: 60 }));
    expect(a.pedidos.filter((p) => p.que === "lineas").map((p) => p.trazo)).toEqual([c("conflicto")]);
    const s = armar([{ ...RECT, trazo: "continuo" }]);
    s.presionar([230, 30]);
    s.mover([200, 40]);
    const b = ver(s.editor).pedidos.filter((p) => p.que === "lineas");
    expect(b.map((p) => [p.trazo, p.n])).toEqual([[c("dibujo"), 4], [c("acento"), 4]]);
    expect(b[0]!.args[0]).toContain(230);
  });
});

describe("cuadros", () => {
  it("uno por cambio de punto, y la capa estática solo al empezar y al terminar", () => {
    const t = armar(undefined, 1);
    t.presionar([230, 30]);
    t.mover([230.1, 30]);
    expect([t.vista.cuadros, t.vista.regiones.length]).toEqual([0, 0]);
    t.mover([232, 30]);
    expect([t.vista.cuadros, t.vista.regiones.length]).toEqual([1, 4]); // los cuatro lados de antes
    for (const x of [232.1, 232.3, 231.8]) t.mover([x, 30.2]);
    expect(t.vista.cuadros).toBe(1);
    for (const x of [233, 234, 235]) t.mover([x, 30]);
    expect([t.vista.cuadros, t.vista.regiones.length]).toEqual([4, 4]);
    t.soltar([235, 30]);
    expect(t.vista.regiones).toHaveLength(8); // y los cuatro de ahora
    expect(t.vista.regiones.every((k) => k.ancho <= 2 || k.alto <= 2)).toBe(true);
    expect(t.vista.regiones.slice(4).some((k) => k.x === 234)).toBe(true);
  });
});
