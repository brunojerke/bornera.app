// El marco en el editor y en el documento abierto (T68): poner, centrar y
// quitar, qué se rehace, el rótulo al día en todas las hojas y lo que lo ignora.
import { describe, expect, it } from "vitest";
import { marchaParada } from "../core/circuitos/marchaParada";
import { serializar } from "../core/io";
import { Mover } from "../core/model/comandos";
import type { Documento } from "../core/model/documento";
import { cajaMarco, cajaRotulo, planoCentrado } from "../core/model/plano";
import { hojasUnidas } from "../core/model/documento";
import { armarNetlist } from "../core/sim/netlist";
import type { Caja } from "../render/camara";
import { DETALLE_COMPLETO } from "../render/detalle";
import type { Renderer } from "../render/renderer";
import { DocumentoAbierto } from "./documentoAbierto";
import { documentoNuevo, Editor, type DestinoVista } from "./editor";

const A4 = { tamano: "a4", orientacion: "horizontal" } as const;
const A3 = { tamano: "a3", orientacion: "horizontal" } as const;

class Vista implements DestinoVista {
  regiones: Caja[] = [];
  cuadros = 0;
  invalidarRegion(k: Caja): void {
    this.regiones.push(k);
  }
  invalidar(): void {
    this.cuadros++;
  }
}

/** Los textos que se ven en la hoja: lo que dibuja la capa estática. */
function textos(ed: Editor): string[] {
  const salida: string[] = [];
  const r = new Proxy({} as Renderer, { get: (_, que) => (...a: unknown[]) => void (que === "texto" && salida.push(a[2] as string)) });
  ed.escena.dibujar(r, { escala: 20, visible: { x: -500, y: -500, ancho: 1000, alto: 1000 }, colores: { simbolo: "#s", borne: "#b" }, detalle: DETALLE_COMPLETO });
  return salida;
}
const hojaDe = (ed: Editor) => textos(ed).find((t) => /^Hoja \d+ de \d+$/.test(t));

function armar(doc: Documento = marchaParada().doc) {
  const editor = new Editor(doc);
  const vista = new Vista();
  editor.vista = vista;
  return { doc, editor, vista, pasos: () => editor.historial["hechos"].length as number };
}

describe("poner, cambiar, centrar y quitar", () => {
  it("un paso cada uno; igual, ninguno; deshacer y rehacer idénticos", () => {
    const { doc, editor, pasos } = armar();
    const estados = [serializar(doc)];
    for (const papel of [A4, A3, null]) {
      expect(editor.cambiarMarco(papel)).toBe(true);
      expect(editor.cambiarMarco(papel)).toBe(false);
      estados.push(serializar(doc));
      expect(pasos()).toBe(estados.length - 1);
    }
    expect(estados[3]).toBe(estados[0]);
    for (const i of [2, 1, 0]) {
      editor.deshacer();
      expect([serializar(doc), editor.escena.plano]).toEqual([estados[i], doc.hojas[0]!.plano ?? null]);
    }
    for (const i of [1, 2, 3]) {
      editor.rehacer();
      expect([serializar(doc), editor.escena.plano]).toEqual([estados[i], doc.hojas[0]!.plano ?? null]);
    }
  });

  it("queda centrado en lo dibujado y entra; el circuito se corre y «Centrar» lo sigue en un paso", () => {
    const { doc, editor, pasos } = armar();
    editor.cambiarMarco(A3);
    expect(editor.escena.noEntraEnMarco()).toBe(false);
    const antes = { ...doc.hojas[0]!.plano! };
    editor.ejecutar(new Mover(doc.hojas[0]!.componentes.map((c) => c.id), 200, 0));
    expect(doc.hojas[0]!.plano).toEqual(antes); // mover todo no lo mueve
    expect(editor.escena.noEntraEnMarco()).toBe(true);
    expect(editor.cambiarMarco(antes)).toBe(true);
    expect([pasos(), editor.escena.noEntraEnMarco(), doc.hojas[0]!.plano]).toEqual([3, false, { ...antes, x: antes.x + 200 }]);
    expect(editor.cambiarMarco(antes)).toBe(false);
  });

  it("en una hoja vacía, en el origen", () => {
    const { doc, editor } = armar(documentoNuevo());
    editor.cambiarMarco(A4);
    expect(doc.hojas[0]!.plano).toEqual(planoCentrado("a4", "horizontal", null));
    expect(editor.escena.noEntraEnMarco()).toBe(false);
  });

  it("en Simular no se cambia, y se sigue viendo", () => {
    const { editor, pasos } = armar();
    editor.cambiarMarco(A3);
    const antes = textos(editor).filter((t) => t === "Título" || t === "Hoja 1 de 1");
    expect(editor.entrarSimulacion()).toBeNull();
    expect([editor.cambiarMarco(A4), editor.cambiarMarco(null), pasos()]).toEqual([false, false, 1]);
    expect(textos(editor).filter((t) => t === "Título" || t === "Hoja 1 de 1")).toEqual(antes);
    editor.salirSimulacion();
  });
});

describe("qué se rehace", () => {
  it("poner: los lados del marco y el rótulo, no la hoja entera", () => {
    const { doc, editor, vista } = armar();
    editor.cambiarMarco(A3);
    const m = cajaMarco(doc.hojas[0]!.plano!);
    const medio = { x: m.x + m.ancho / 4, y: m.y + m.alto / 3 };
    expect(vista.regiones).toContainEqual(cajaRotulo(doc.hojas[0]!.plano!));
    expect(vista.regiones.length).toBe(5);
    expect(vista.regiones.some((k) => medio.x > k.x && medio.x < k.x + k.ancho && medio.y > k.y && medio.y < k.y + k.alto)).toBe(false);
  });

  it("un dato o el nombre: solo la caja del rótulo, también al deshacer; sin marco, nada", () => {
    const da = new DocumentoAbierto(marchaParada().doc);
    const vista = new Vista();
    da.editor.vista = vista;
    da.cambiarMeta("titulo", "Uno");
    da.renombrar(0, "Mando");
    da.deshacer();
    expect(vista.regiones).toEqual([]);
    da.editor.cambiarMarco(A3);
    const r = cajaRotulo(da.activa.plano!);
    for (const accion of [() => da.cambiarMeta("titulo", "Dos"), () => da.deshacer(), () => da.rehacer(), () => da.renombrar(0, "Potencia")]) {
      vista.regiones = [];
      vista.cuadros = 0;
      accion();
      expect([vista.regiones, vista.cuadros]).toEqual([[r], 0]);
    }
    expect(textos(da.editor)).toEqual(expect.arrayContaining(["Dos", "Potencia"]));
  });
});

describe("«Hoja N de M» y los datos, al día en todas las hojas (aj. 4)", () => {
  /** Tres hojas con marco; la 1 y la 2, visitadas; a la vista, la 1. */
  function abierto() {
    const doc = documentoNuevo();
    for (const n of [2, 3]) doc.hojas.push({ nombre: `Hoja ${n}`, componentes: [], cables: [] });
    for (const h of doc.hojas) h.plano = planoCentrado("a4", "horizontal", null);
    const da = new DocumentoAbierto(doc);
    const [h1, h2, h3] = doc.hojas as [typeof doc.hojas[0], typeof doc.hojas[0], typeof doc.hojas[0]];
    const ver = (h: typeof h1) => {
      da.elegir(doc.hojas.indexOf(h));
      return hojaDe(da.editor);
    };
    expect([ver(h1), ver(h2), ver(h1)]).toEqual(["Hoja 1 de 3", "Hoja 2 de 3", "Hoja 1 de 3"]);
    return { da, doc, h1, h2, h3, ver };
  }

  it.each([
    ["agregar", (t: ReturnType<typeof abierto>) => t.da.agregar(), ["Hoja 1 de 4", "Hoja 2 de 4"]],
    ["mover", (t: ReturnType<typeof abierto>) => t.da.mover(2, 0), ["Hoja 2 de 3", "Hoja 3 de 3"]],
    ["borrar la 3", (t: ReturnType<typeof abierto>) => t.da.borrar(2), ["Hoja 1 de 2", "Hoja 2 de 2"]],
  ] as const)("%s, deshacer y rehacer: la 1 y la 2, al volver", (_n, hacer, espera) => {
    const t = abierto();
    const antes = serializar(t.doc);
    hacer(t);
    expect([t.ver(t.h1), t.ver(t.h2)]).toEqual(espera);
    t.da.deshacer();
    expect([t.ver(t.h1), t.ver(t.h2), t.ver(t.h3)]).toEqual(["Hoja 1 de 3", "Hoja 2 de 3", "Hoja 3 de 3"]);
    expect(serializar(t.doc)).toBe(antes);
    t.da.rehacer();
    expect([t.ver(t.h1), t.ver(t.h2)]).toEqual(espera);
  });

  it("borrar la 1: la 2 pasa a ser «Hoja 1 de 2» sin elegirla de nuevo", () => {
    const { da } = abierto();
    da.borrar(0);
    expect(hojaDe(da.editor)).toBe("Hoja 1 de 2");
    da.deshacer();
    expect(hojaDe(da.editor)).toBe("Hoja 1 de 3");
    da.rehacer();
    expect(hojaDe(da.editor)).toBe("Hoja 1 de 2");
  });

  it("borrar otra hoja rehace el rótulo de la que se ve", () => {
    const { da, h1 } = abierto();
    const vista = new Vista();
    da.editor.vista = vista;
    da.borrar(2);
    expect(vista.regiones).toContainEqual(cajaRotulo(h1!.plano!));
  });

  it("el título cambiado desde la 1 se ve en la 2, también al deshacer y rehacer", () => {
    const { da, h1, h2, ver } = abierto();
    ver(h1);
    da.cambiarMeta("titulo", "Secadero");
    const titulo = (h: typeof h1) => (ver(h), textos(da.editor)[1]);
    expect([titulo(h2), titulo(h1)]).toEqual(["Secadero", "Secadero"]);
    da.deshacer();
    expect([titulo(h2), titulo(h1)]).toEqual(["Sin título", "Sin título"]);
    da.rehacer();
    expect([titulo(h2), titulo(h1)]).toEqual(["Secadero", "Secadero"]);
  });

  it("deshacer el marco de otra hoja va a esa hoja", () => {
    const { da, h1, h2, ver } = abierto();
    ver(h2);
    da.editor.cambiarMarco(null);
    ver(h1);
    da.deshacer();
    expect(da.activa).toBe(h2);
    expect(hojaDe(da.editor)).toBe("Hoja 2 de 3");
  });
});

describe("no es eléctrico ni estorba", () => {
  it("los mismos avisos, netlist y renumerado con el marco encima del circuito", () => {
    const datos = (con: boolean) => {
      const { doc } = marchaParada();
      if (con) doc.hojas[0]!.plano = { ...A4, x: -40, y: -60 };
      const da = new DocumentoAbierto(doc);
      const ed = da.editor;
      const n = (v: unknown) => JSON.stringify(v, (_, x: unknown) => (x instanceof Map || x instanceof Set ? [...x] : x));
      const plan = da.planRenumerar();
      ed.ejecutar(new Mover([doc.hojas[0]!.componentes[0]!.id], 3, 2)); // el ruteo de sus cables
      return { avisos: n(ed.avisos.lista()), netlist: n(armarNetlist(hojasUnidas(doc))), plan: n(plan), cables: n(doc.hojas[0]!.cables) };
    };
    expect(datos(true)).toEqual(datos(false));
  });
});
