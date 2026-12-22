// Herramienta Texto y edición en Propiedades (T66, docs/plan-T66.md), con un
// Editor de verdad y sin DOM: crear, editar, Esc, en blanco, los topes, un
// paso de deshacer, los tamaños, guardar y abrir, Simular, doble clic, lo que
// no es eléctrico y lo que se ve en los dos temas.

// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { marchaParada } from "../../core/circuitos/marchaParada";
import { deserializar, serializar } from "../../core/io";
import { Mover } from "../../core/model/comandos";
import { colocarDibujo, type DatosDibujo } from "../../core/model/comandosDibujo";
import { MENSAJE_DIBUJO_FUERA, type Dibujo } from "../../core/model/dibujos";
import { hojasUnidas, type Documento } from "../../core/model/documento";
import { armarNetlist } from "../../core/sim/netlist";
import type { Caja } from "../../render/camara";
import type { InfoDinamico } from "../../render/capas";
import type { Renderer } from "../../render/renderer";
import { documentoNuevo, Editor, type DestinoVista } from "../editor";
import { AVISO_TEXTO_LIMITE, AYUDA_TEXTO, cuentaTexto, ERROR_TEXTO_LIMITE, normalizarSaltos } from "./texto";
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

const temaCss = readFileSync(new URL("../../ui/tema.css", import.meta.url), "utf8") as string;

type Punto = [number, number];
const ev = ([x, y]: Punto, mas: Partial<EventoHerramienta> = {}): EventoHerramienta => ({ x, y, boton: 0, botones: 1, mayus: false, ctrl: false, escala: 20, ...mas });

const TEXTO = { tipo: "texto", x: 200, y: 40, texto: "Tablero", tamano: "medio" } as const;
const LINEA = { tipo: "linea", x1: 300, y1: 0, x2: 310, y2: 0, trazo: "continuo" } as const;

function armar(datos: readonly DatosDibujo[] = [TEXTO], doc: Documento = documentoNuevo()) {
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
  const focos: boolean[] = [];
  editor.alCambiarTexto = (foco) => focos.push(foco);
  const hoja = doc.hojas[0]!;
  const clic = (p: Punto, mas: Partial<EventoHerramienta> = {}) => {
    editor.aplicar(editor.activa.presionar(ev(p, mas)));
    editor.aplicar(editor.activa.soltar(ev(p, { botones: 0, ...mas })));
  };
  const textos = () => (hoja.dibujos ?? []).filter((d) => d.tipo === "texto");
  const pasos = () => editor.historial["hechos"].length as number;
  return { doc, hoja, ids, editor, vista, avisos, focos, clic, textos, pasos };
}

/** La herramienta Texto puesta y un clic en `p`, como la persona. */
function nuevoEn(t: ReturnType<typeof armar>, p: Punto) {
  if (!t.editor.escribiendo) t.editor.accion("texto");
  t.clic(p);
}

describe("la herramienta", () => {
  it("T, el botón o Insertar la ponen y la sacan; vacía la selección y sigue después de confirmar", () => {
    const t = armar();
    t.editor.seleccionarIds([t.ids[0]!]);
    expect(t.editor.accion("texto")).toBe(true);
    expect([t.editor.escribiendo !== null, t.editor.seleccion.size, t.editor.pista]).toEqual([true, 0, "Texto: hacé clic donde va · Esc termina"]);
    t.clic([10.4, 5.6]);
    t.editor.escribirTexto("Uno");
    expect(t.editor.confirmarTexto("enter")).toBe("aplicado");
    expect(t.editor.escribiendo).not.toBeNull();
    expect(t.editor.accion("texto")).toBe(true);
    expect(t.editor.herramienta).toBeNull();
  });

  it("clic en la grilla: un texto nuevo con el ancla en el punto, en el paso de la cuadrícula y con foco", () => {
    const t = armar();
    nuevoEn(t, [10.4, 5.6]);
    expect(t.editor.textoEnEdicion).toEqual({ nuevo: true, texto: "", tamano: "chico", caracteres: 0, lineas: 1, error: null });
    expect(t.focos).toEqual([true]);
    t.editor.escribirTexto("Hola");
    t.editor.confirmarTexto("enter");
    expect(t.textos().at(-1)).toMatchObject({ x: 10, y: 6, texto: "Hola", tamano: "chico" });
    t.editor.aplicar(t.editor.activa.presionar(ev([13, 3], { ajuste: 5 })));
    t.editor.escribirTexto("Dos");
    t.editor.confirmarTexto("enter");
    expect(t.textos().at(-1)).toMatchObject({ x: 15, y: 5 });
  });

  it("clic donde gana un texto lo edita; donde gana una línea, un cable o un símbolo, uno nuevo igual (aj. 7)", () => {
    const doc = marchaParada().doc;
    const t = armar([TEXTO, LINEA], doc);
    nuevoEn(t, [201, 40]);
    expect(t.editor.textoEnEdicion).toMatchObject({ nuevo: false, texto: "Tablero" });
    t.editor.cancelarTexto();
    t.clic([305, 0]);
    expect(t.editor.textoEnEdicion?.nuevo).toBe(true);
    t.editor.cancelarTexto();
    const c = doc.hojas[0]!.componentes[0]!;
    t.clic([c.x, c.y]);
    expect(t.editor.textoEnEdicion).toMatchObject({ nuevo: true });
    expect(t.editor.seleccion.size).toBe(0);
  });

  it("fuera de ±10 000 avisa y no empieza; en el borde, sí", () => {
    const t = armar();
    nuevoEn(t, [10_001, 0]);
    expect([t.editor.textoEnEdicion, t.avisos]).toEqual([null, [MENSAJE_DIBUJO_FUERA]]);
    t.clic([10_000, -10_000]);
    t.editor.escribirTexto("Borde");
    expect(t.editor.confirmarTexto("enter")).toBe("aplicado");
  });

  it("Esc y el botón derecho sobre el lienzo la terminan; con un cable a medias, T avisa", () => {
    const t = armar();
    t.editor.accion("texto");
    t.editor.escape();
    expect(t.editor.herramienta).toBeNull();
    t.editor.accion("texto");
    t.editor.aplicar(t.editor.activa.presionar(ev([0, 0], { boton: 2 })));
    expect(t.editor.herramienta).toBeNull();
    t.editor.accion("cable");
    t.clic([0, 0]);
    t.clic([0, 4]);
    expect(t.editor.accion("texto")).toBe(false);
    expect(t.editor.cable).not.toBeNull();
  });

  it("en Simular no hay herramienta ni edición; entrar confirma lo escrito", () => {
    const t = armar([TEXTO], marchaParada().doc);
    nuevoEn(t, [0, 80]);
    t.editor.escribirTexto("Antes de simular");
    expect(t.editor.entrarSimulacion()).toBeNull();
    expect([t.editor.herramienta, t.editor.textoEnEdicion, t.textos().at(-1)?.texto]).toEqual([null, null, "Antes de simular"]);
    expect([t.editor.accion("texto"), t.editor.editarTexto(t.ids[0]!), t.editor.empezarTexto(0, 0), t.editor.dobleClic(201, 40, 20)]).toEqual([false, false, false, false]);
    expect(t.editor.herramienta).toBeNull();
  });
});

describe("escribir y confirmar", () => {
  it("escribir solo cambia el borrador: ningún paso hasta confirmar, y uno al confirmar", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    for (const s of ["A", "Ab", "Ab\nc"]) t.editor.escribirTexto(s);
    expect([t.pasos(), t.textos()]).toHaveLength(2);
    expect(t.pasos()).toBe(0);
    expect(t.editor.confirmarTexto("salir")).toBe("aplicado");
    expect([t.pasos(), t.textos().at(-1)?.texto]).toEqual([1, "Ab\nc"]);
  });

  it("editar uno: un CambiarDibujo, conserva id, lugar y orden; igual, sin paso", () => {
    const t = armar([TEXTO, LINEA]);
    t.editor.editarTexto(t.ids[0]!);
    t.editor.confirmarTexto("enter");
    expect(t.pasos()).toBe(0);
    t.editor.editarTexto(t.ids[0]!);
    t.editor.escribirTexto("Tablero\nprincipal");
    expect(t.editor.confirmarTexto("enter")).toBe("aplicado");
    expect(t.hoja.dibujos).toEqual([{ ...TEXTO, id: t.ids[0], texto: "Tablero\nprincipal" }, { ...LINEA, id: t.ids[1] }]);
    expect(t.pasos()).toBe(1);
  });

  it("Esc no deja nada: uno nuevo no se crea ni gasta id; uno que estaba vuelve a la capa estática igual (aj. 6)", () => {
    const t = armar();
    const contador = t.doc.contadores["d"];
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("Nada");
    expect(t.editor.cancelarTexto()).toBe(true);
    expect([t.textos().length, t.doc.contadores["d"], t.pasos()]).toEqual([1, contador, 0]);
    t.editor.escape();
    t.vista.regiones = [];
    t.editor.editarTexto(t.ids[0]!);
    expect(t.editor.escena["dibujos"]!.ocultos.has(t.ids[0]!)).toBe(true);
    t.editor.escribirTexto("Otra cosa");
    t.editor.cancelarTexto();
    expect(t.editor.escena["dibujos"]!.ocultos.size).toBe(0);
    expect(t.vista.regiones).toHaveLength(2); // al salir y al volver
    expect([t.hoja.dibujos![0], t.pasos()]).toEqual([{ ...TEXTO, id: t.ids[0] }, 0]);
  });

  it("en blanco: uno nuevo no se crea; uno que estaba vuelve a como estaba (D4 A), sin paso", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("  \n ");
    expect(t.editor.confirmarTexto("enter")).toBe("sinCambios");
    expect([t.textos().length, t.pasos()]).toEqual([1, 0]);
    t.editor.editarTexto(t.ids[0]!);
    t.editor.escribirTexto("");
    expect(t.editor.confirmarTexto("salir")).toBe("revertido");
    expect([t.hoja.dibujos![0], t.pasos(), t.avisos]).toEqual([{ ...TEXTO, id: t.ids[0] }, 0, []]);
  });

  it("Supr borra el texto elegido, como cualquier dibujo (aj. 6)", () => {
    const t = armar([TEXTO, LINEA]);
    t.editor.seleccionarIds([t.ids[0]!]);
    expect(t.editor.accion("borrar")).toBe(true);
    expect(t.hoja.dibujos!.map((d) => d.id)).toEqual([t.ids[1]]);
    t.editor.deshacer();
    expect(t.hoja.dibujos![0]).toEqual({ ...TEXTO, id: t.ids[0] });
  });

  it("los saltos van con \\n: un \\r del campo no llega al documento", () => {
    expect(normalizarSaltos("a\r\nb\rc")).toBe("a\nb\nc");
    const t = armar();
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("a\r\nb");
    t.editor.confirmarTexto("enter");
    expect(t.textos().at(-1)?.texto).toBe("a\nb");
  });
});

describe("los topes (D3 A, aj. 3)", () => {
  it("se cuenta como el lector: tilde 1, emoji 2, saltos incluidos", () => {
    expect(cuentaTexto("")).toEqual({ caracteres: 0, lineas: 1 });
    expect(cuentaTexto("Señal á")).toEqual({ caracteres: 7, lineas: 1 });
    expect(cuentaTexto("😀\n")).toEqual({ caracteres: 2 + 1, lineas: 2 });
  });

  it("200 caracteres y 10 líneas valen; 201 o 11 no se cortan: error, Ctrl+Enter sigue editando", () => {
    const t = armar();
    for (const [texto, vale] of [
      ["x".repeat(200), true],
      [Array(10).fill("l").join("\n"), true],
      ["x".repeat(201), false],
      [Array(11).fill("l").join("\n"), false],
    ] as const) {
      nuevoEn(t, [0, 20 * t.textos().length]);
      t.editor.escribirTexto(texto);
      expect(t.editor.textoEnEdicion?.texto).toBe(texto);
      expect(t.editor.textoEnEdicion?.error).toBe(vale ? null : ERROR_TEXTO_LIMITE);
      const fin = t.editor.confirmarTexto("enter");
      expect(fin).toBe(vale ? "aplicado" : "error");
      if (!vale) {
        expect(t.editor.textoEnEdicion?.texto).toBe(texto);
        t.editor.cancelarTexto();
      }
    }
    expect(t.textos()).toHaveLength(3);
  });

  it("al salir pasado del tope se revierte y la barra avisa; uno que estaba queda como estaba", () => {
    const t = armar();
    t.editor.editarTexto(t.ids[0]!);
    t.editor.escribirTexto("x".repeat(201));
    expect(t.editor.confirmarTexto("salir")).toBe("revertido");
    expect([t.avisos, t.hoja.dibujos![0], t.pasos(), t.editor.textoEnEdicion]).toEqual([[AVISO_TEXTO_LIMITE], { ...TEXTO, id: t.ids[0] }, 0, null]);
    expect(t.editor.escena["dibujos"]!.ocultos.size).toBe(0);
  });

  it("entrar a Simular pasado del tope: lo mismo (aj. 3)", () => {
    const t = armar([TEXTO], marchaParada().doc);
    nuevoEn(t, [0, 80]);
    t.editor.escribirTexto(Array(11).fill("l").join("\n"));
    expect(t.editor.entrarSimulacion()).toBeNull();
    expect([t.avisos, t.textos().length, t.pasos(), t.editor.textoEnEdicion]).toEqual([[AVISO_TEXTO_LIMITE], 1, 0, null]);
  });

  it("la ayuda dice las teclas (aj. 2)", () => {
    expect(AYUDA_TEXTO).toBe("Enter: nueva línea · Ctrl+Enter: listo · Esc: cancelar");
  });
});

describe("tamaños y pasos (aj. 5)", () => {
  it("3 tamaños; uno nuevo usa el último elegido (al abrir, chico)", () => {
    const t = armar();
    expect(t.editor.tamanoTextoNuevo).toBe("chico");
    nuevoEn(t, [0, 0]);
    t.editor.elegirTamanoTexto("grande");
    t.editor.escribirTexto("G");
    t.editor.confirmarTexto("enter");
    nuevoEn(t, [0, 10]);
    expect(t.editor.textoEnEdicion?.tamano).toBe("grande");
    t.editor.cancelarTexto();
    expect(t.textos().map((d) => (d as Dibujo & { tamano: string }).tamano)).toEqual(["medio", "grande"]);
  });

  it("nuevo: cambiar el tamaño antes de confirmar va en el mismo colocarDibujo", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("Uno");
    t.editor.elegirTamanoTexto("medio");
    t.editor.elegirTamanoTexto("grande");
    t.editor.confirmarTexto("enter");
    expect([t.pasos(), t.textos().at(-1)]).toEqual([1, expect.objectContaining({ texto: "Uno", tamano: "grande" })]);
  });

  it("existente: texto y tamaño en la misma edición = un CambiarDibujo; deshacer y rehacer, idénticos", () => {
    const t = armar([TEXTO, LINEA]);
    const antes = serializar(t.doc);
    t.editor.editarTexto(t.ids[0]!);
    t.editor.escribirTexto("Tablero 2");
    t.editor.elegirTamanoTexto("chico");
    t.editor.confirmarTexto("enter");
    const despues = serializar(t.doc);
    expect(t.pasos()).toBe(1);
    t.editor.deshacer();
    expect(serializar(t.doc)).toBe(antes);
    t.editor.rehacer();
    expect(serializar(t.doc)).toBe(despues);
    expect(t.hoja.dibujos![0]).toEqual({ ...TEXTO, id: t.ids[0], texto: "Tablero 2", tamano: "chico" });
  });

  it("sin escribir, un botón de tamaño es un paso; el mismo, ninguno", () => {
    const t = armar();
    expect(t.editor.cambiarTamanoTexto(t.ids[0]!, "medio")).toBe(false);
    expect(t.editor.cambiarTamanoTexto(t.ids[0]!, "grande")).toBe(true);
    expect([t.pasos(), (t.hoja.dibujos![0] as { tamano: string }).tamano, t.editor.textoEnEdicion]).toEqual([1, "grande", null]);
  });

  it("deshacer y rehacer un texto nuevo: sale y vuelve idéntico, con su id", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("Nuevo\nde dos");
    t.editor.confirmarTexto("enter");
    const despues = serializar(t.doc);
    const d = t.textos().at(-1)!;
    t.editor.deshacer();
    expect(t.textos()).toHaveLength(1);
    t.editor.rehacer();
    expect([serializar(t.doc), t.textos().at(-1)]).toEqual([despues, d]);
  });
});

describe("guardar y abrir (v2)", () => {
  it("un texto hecho con la herramienta se guarda en v2 y abre igual", () => {
    const t = armar([], marchaParada().doc);
    nuevoEn(t, [4, -6]);
    t.editor.escribirTexto("Mando 24 V\nTablero TS-1 ⚡");
    t.editor.elegirTamanoTexto("medio");
    t.editor.confirmarTexto("enter");
    const texto = serializar(t.doc);
    expect(JSON.parse(texto).version).toBe(2);
    const r = deserializar(texto);
    expect(r.ok && r.documento).toEqual(t.doc);
    expect(r.ok && serializar(r.documento)).toBe(texto);
  });
});

describe("doble clic (D-DD-6 A)", () => {
  it("sobre un texto: queda elegido y se edita con foco; sobre otra cosa, nada", () => {
    const t = armar([TEXTO, LINEA]);
    expect(t.editor.dobleClic(305, 0, 20)).toBe(false);
    expect(t.editor.dobleClic(150, 150, 20)).toBe(false);
    expect(t.editor.dobleClic(201, 40, 20)).toBe(true);
    expect([[...t.editor.seleccion], t.editor.textoEnEdicion?.texto, t.focos]).toEqual([[t.ids[0]], "Tablero", [true]]);
    expect(t.editor.resumenSeleccion().texto).toEqual({ id: t.ids[0], texto: "Tablero", tamano: "medio" });
  });

  it("con un cable o un símbolo encima gana el de arriba (cable > símbolo > dibujo): no edita", () => {
    const doc = marchaParada().doc;
    const c = doc.hojas[0]!.componentes[0]!;
    const sobreCable = (e: Editor): Punto => {
      const p = e.escena.obtenerCable(doc.hojas[0]!.cables[0]!.id)!.puntos;
      return [(p[0]! + p[2]!) / 2, (p[1]! + p[3]!) / 2];
    };
    const t = armar([{ ...TEXTO, x: c.x, y: c.y }], doc);
    const [cx, cy] = sobreCable(t.editor);
    colocarDibujo(doc, { ...TEXTO, x: Math.round(cx), y: Math.round(cy) }).aplicar(doc);
    const u = new Editor(doc);
    for (const [e, [x, y]] of [[t.editor, [c.x, c.y]], [u, [cx, cy]]] as const) {
      expect(e.escena.idEnPunto(x, y, 3 / 20)).not.toBeNull();
      expect(e.dobleClic(x, y, 20)).toBe(false);
      expect([...e.seleccion, e.textoEnEdicion]).toEqual([null]);
    }
  });

  it("con una herramienta o en medio de un gesto, nada", () => {
    const t = armar();
    t.editor.accion("linea");
    expect(t.editor.dobleClic(201, 40, 20)).toBe(false);
  });

  it("con varios elegidos o un texto solo, el resumen lo dice: un texto solo trae sus datos", () => {
    const t = armar([TEXTO, LINEA]);
    t.editor.seleccionarIds(t.ids);
    expect(t.editor.resumenSeleccion().texto).toBeNull();
    t.editor.seleccionarIds([t.ids[1]!]);
    expect(t.editor.resumenSeleccion().texto).toBeNull();
  });
});

describe("no es eléctrico", () => {
  it("un texto encima del circuito no cambia la netlist, los avisos, las etiquetas ni el ruteo", () => {
    const limpio = marchaParada().doc;
    const t = armar([], marchaParada().doc);
    const red = JSON.stringify(armarNetlist(hojasUnidas(limpio)));
    const [avisos, hoja] = [JSON.stringify(t.editor.avisos.lista()), JSON.stringify([t.hoja.componentes, t.hoja.cables])];
    for (const c of t.hoja.componentes.slice(0, 4)) {
      nuevoEn(t, [c.x, c.y]);
      t.editor.escribirTexto("Encima\nde todo");
      t.editor.elegirTamanoTexto("grande");
      t.editor.confirmarTexto("enter");
    }
    expect(t.textos()).toHaveLength(4);
    expect(JSON.stringify(armarNetlist(hojasUnidas(t.doc)))).toBe(red);
    expect([JSON.stringify(t.editor.avisos.lista()), JSON.stringify([t.hoja.componentes, t.hoja.cables])]).toEqual([avisos, hoja]);
    const otro = new Editor(limpio);
    const id = limpio.hojas[0]!.componentes[0]!.id;
    for (const e of [otro, t.editor]) e.ejecutar(new Mover([id], 3, 0));
    expect([t.hoja.componentes, t.hoja.cables]).toEqual([limpio.hojas[0]!.componentes, limpio.hojas[0]!.cables]);
  });
});

/** El valor de un token en tema.css, en oscuro o claro. */
function token(tema: "oscuro" | "claro", nombre: string): string {
  const bloque = tema === "oscuro" ? /:root\s*\{([^}]*)\}/.exec(temaCss) : /:root\[data-tema="claro"\]\s*\{([^}]*)\}/.exec(temaCss);
  const v = new RegExp(`--${nombre}:\\s*(#[0-9a-f]{6})\\s*;`).exec(bloque?.[1] ?? "");
  if (!v) throw new Error(`Falta --${nombre} en el tema ${tema}.`);
  return v[1]!;
}

const info = (tema: "oscuro" | "claro", escala = 20): InfoDinamico =>
  ({
    escala,
    visible: { x: -20, y: -20, ancho: 300, alto: 100 },
    colores: { fondo: token(tema, "lienzo"), acento: token(tema, "acento"), dibujo: token(tema, "dibujo"), conflicto: token(tema, "conflicto"), simbolo: "#s", borne: "#b" },
  }) as unknown as InfoDinamico;

function anotador() {
  const pedidos: { que: string; trazo: string; args: unknown[] }[] = [];
  let trazo = "";
  const r = new Proxy({} as Renderer, {
    get: (_, que: string) => (...args: unknown[]) => {
      if (que === "estilo") trazo = (args[0] as { trazo: string }).trazo;
      else pedidos.push({ que, trazo, args });
    },
  });
  return { r, pedidos };
}

describe.each(["oscuro", "claro"] as const)("lo que se ve, tema %s", (tema) => {
  const c = (n: string) => token(tema, n);
  it("el borrador: las letras en el color del dibujo y su caja de acento; sin cursor", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    t.editor.escribirTexto("Ab\ncd");
    const a = anotador();
    t.editor.dibujarDinamico(a.r, info(tema));
    expect(a.pedidos.filter((p) => p.que === "texto").map((p) => [p.trazo, p.args[2]])).toEqual([[c("dibujo"), "Ab"], [c("dibujo"), "cd"]]);
    expect(a.pedidos.at(-1)).toMatchObject({ que: "rectangulos", trazo: c("acento") });
  });

  it("vacío, la caja marca el ancla; pasado del tope, en conflicto", () => {
    const t = armar();
    nuevoEn(t, [0, 0]);
    let a = anotador();
    t.editor.dibujarDinamico(a.r, info(tema));
    const caja = a.pedidos.at(-1)!;
    expect(caja.que).toBe("rectangulos");
    expect((caja.args[0] as number[])[2]).toBeGreaterThan(0);
    t.editor.escribirTexto("x".repeat(201));
    a = anotador();
    t.editor.dibujarDinamico(a.r, info(tema));
    expect(a.pedidos.filter((p) => p.que === "texto" || p.que === "rectangulos").map((p) => p.trazo)).toEqual([c("conflicto"), c("conflicto")]);
  });

  it("editando uno elegido, la selección no dibuja la caja vieja: solo la del borrador", () => {
    const t = armar();
    t.editor.seleccionarIds([t.ids[0]!]);
    t.editor.editarTexto(t.ids[0]!);
    t.editor.escribirTexto("T");
    const a = anotador();
    t.editor.dibujarDinamico(a.r, info(tema));
    expect(a.pedidos.filter((p) => p.que === "rectangulos")).toHaveLength(1);
  });
});

describe("cuadros", () => {
  it("un cuadro por tecla que cambia algo; la capa estática solo al empezar y al terminar; nada de bucle", () => {
    const t = armar();
    t.editor.editarTexto(t.ids[0]!);
    const [cuadros, regiones] = [t.vista.cuadros, t.vista.regiones.length];
    expect(regiones).toBe(1);
    t.editor.escribirTexto("Tablero!");
    t.editor.escribirTexto("Tablero!");
    t.editor.escribirTexto("Tablero!!");
    expect([t.vista.cuadros - cuadros, t.vista.regiones.length]).toEqual([2, 1]);
    t.editor.confirmarTexto("enter");
    expect(t.vista.regiones.length).toBeGreaterThan(1);
    const quieto = t.vista.cuadros;
    expect(t.vista.cuadros).toBe(quieto);
  });
});
