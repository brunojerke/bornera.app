import { describe, expect, it } from "vitest";
import { accionDeTecla, teclaDe } from "../editor/atajos";
import { atajoArchivo } from "./archivo";
import { atajoHoja } from "./hojas";
import { atajoSimulacion, esAtajoModo } from "./modo";
import { esAtajoConfiguracion } from "./configuracion";
import { abrir, AltSola, menuDeLetra, menus, RECIENTES_EN_MENU, teclaAbierto, type IdOpcion, type Menu, type Opcion } from "./menu";

const opciones = (m: Menu): Opcion[] => m.entradas.filter((e): e is Opcion => e !== "separador");
const todas = (l: Menu[]) => l.flatMap(opciones);

/** Arma la tecla de un atajo escrito («Ctrl+Mayús+S», «Supr», «Ctrl+AvPág», «F5»). */
function teclaDeAtajo(atajo: string) {
  const partes = atajo.split("+");
  const nombre = partes.pop()!;
  const mayus = partes.includes("Mayús");
  const especiales: Record<string, string> = { Supr: "Delete", RePág: "PageUp", AvPág: "PageDown" };
  let key = especiales[nombre] ?? nombre;
  let code = key;
  if (/^[A-Z]$/.test(nombre)) {
    code = `Key${nombre}`;
    key = mayus ? nombre : nombre.toLowerCase();
  }
  return { key, code, ctrlKey: partes.includes("Ctrl"), shiftKey: mayus, altKey: false, metaKey: false, repeat: false };
}

const tecla = (key: string, extra: Partial<KeyboardEvent> = {}) => ({
  key,
  code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  metaKey: false,
  ...extra,
});

describe("menús (I5b1)", () => {
  const lista = menus(null);

  it("son Archivo, Editar, Ver, Insertar, Proyecto, Simulación y Herramientas (I5d1), sin menús vacíos", () => {
    expect(lista.map((m) => m.texto)).toEqual(["Archivo", "Editar", "Ver", "Insertar", "Proyecto", "Simulación", "Herramientas"]);
    for (const m of lista) expect(opciones(m).length, m.texto).toBeGreaterThan(0);
  });

  it("cada letra de Alt+letra es distinta y es la primera del nombre (la que se subraya)", () => {
    expect(new Set(lista.map((m) => m.letra)).size).toBe(lista.length);
    for (const m of lista) expect(m.texto[0]!.toLowerCase()).toBe(m.letra);
  });

  it("no hay Exportar PDF (ajuste 2) ni opciones repetidas", () => {
    const ids = todas(lista).map((o) => o.id);
    expect(ids.some((id) => /pdf/i.test(id))).toBe(false);
    expect(todas(lista).some((o) => /pdf/i.test(o.texto))).toBe(false);
    // Detener y Play comparten F5, pero son opciones distintas.
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("ningún menú empieza ni termina con un separador, ni tiene dos seguidos", () => {
    for (const m of menus(["C:/a.brn"])) {
      expect(m.entradas[0]).not.toBe("separador");
      expect(m.entradas[m.entradas.length - 1]).not.toBe("separador");
      m.entradas.forEach((e, i) => {
        if (e === "separador") expect(m.entradas[i + 1]).not.toBe("separador");
      });
    }
  });

  it("cada atajo visible es el que de verdad hace la acción", () => {
    const editor = new Set(["deshacer", "rehacer", "cortar", "copiar", "pegar", "duplicar", "borrar", "rotar", "rotarAntihorario", "espejar", "cable", "linea", "rectangulo", "texto", "seleccionarTodo"]);
    const archivo = new Set(["nuevo", "abrir", "guardar", "guardarComo"]);
    let revisados = 0;
    for (const o of todas(lista)) {
      if (!o.atajo) continue;
      const t = teclaDeAtajo(o.atajo);
      revisados++;
      if (editor.has(o.id)) expect(accionDeTecla(teclaDe(t)), o.id).toBe(o.id);
      else if (archivo.has(o.id)) expect(atajoArchivo(t), o.id).toBe(o.id);
      else if (o.id === "hojaAnterior") expect(atajoHoja(t)).toBe(-1);
      else if (o.id === "hojaSiguiente") expect(atajoHoja(t)).toBe(1);
      else if (o.id === "play" || o.id === "detener") expect(esAtajoModo(t), o.id).toBe(true);
      else if (o.id === "pausa" || o.id === "paso") expect(atajoSimulacion(t)).toBe(o.id);
      // F (navegacion.ts mira `code === "KeyF"` sin Mayús): lo prueba el humo.
      else if (o.id === "encuadrar") expect(t.code).toBe("KeyF");
      else if (o.id === "configuracion") expect(esAtajoConfiguracion({ ...t, key: ",", code: "Comma" })).toBe(true);
      else throw new Error(`atajo sin revisar: ${o.id} ${o.atajo}`);
    }
    expect(revisados).toBe(27); // +2: Línea y Rectángulo (T65); +1: Texto (T66)
  });

  it("Exportar sin comprimir, los de Ver › paneles y reglas y Renumerar todo no tienen atajo (no hay)", () => {
    const sin = todas(lista).filter((o) => !o.atajo).map((o) => o.id);
    expect(sin).toEqual(["exportar", "acercar", "alejar", "verComponentes", "verPropiedades", "verReglas", "hojaNueva", "renombrarHoja", "borrarHoja", "renumerar"]);
  });

  it("Abrir reciente: hasta 5 en Archivo, numeradas, con la ruta en el tooltip; en el navegador, ninguna", () => {
    const rutas = ["C:/x/uno.brn", "C:/x/dos.brn", "/home/b/tres.brn", "c4.brn", "c5.brn", "c6.brn"];
    const r = opciones(menus(rutas)[0]!).filter((o) => o.id.startsWith("reciente:"));
    expect(r.length).toBe(RECIENTES_EN_MENU);
    expect(r.map((o) => o.texto).slice(0, 3)).toEqual(["1 uno.brn", "2 dos.brn", "3 tres.brn"]);
    expect(r[0]!.id).toBe("reciente:C:/x/uno.brn");
    expect(r[0]!.detalle).toBe("C:/x/uno.brn");
    expect(opciones(menus(null)[0]!).some((o) => o.id.startsWith("reciente:"))).toBe(false);
    expect(menus([])[0]!.entradas.length).toBe(menus(null)[0]!.entradas.length);
  });
});

describe("teclado del menú (ajuste 5)", () => {
  const lista = menus(null);
  const todo = () => true;
  const editar = lista.findIndex((m) => m.id === "editar");
  /** Índice en `entradas` de una opción. */
  const pos = (m: number, id: IdOpcion) => lista[m]!.entradas.findIndex((e) => e !== "separador" && e.id === id);

  it("abrir marca la primera opción que anda; sin ninguna, ninguna", () => {
    expect(abrir(lista, 0, todo)).toEqual({ abierto: 0, opcion: 0 });
    expect(abrir(lista, editar, (id) => id !== "deshacer" && id !== "rehacer")).toEqual({ abierto: editar, opcion: pos(editar, "cortar") });
    expect(abrir(lista, 0, () => false)).toEqual({ abierto: 0, opcion: null });
    expect(abrir(lista, -1, todo).abierto).toBe(lista.length - 1);
  });

  it("↓ ↑ Inicio Fin recorren las opciones que andan, saltando separadores y grises, y dan la vuelta", () => {
    const sinPegar = (id: IdOpcion) => id !== "pegar";
    let e = abrir(lista, editar, sinPegar);
    const ir = (key: string) => {
      const r = teclaAbierto(lista, e, tecla(key), sinPegar);
      if (r?.tipo !== "estado") throw new Error(String(r?.tipo));
      e = r.estado;
      return lista[editar]!.entradas[e.opcion!] as Opcion;
    };
    expect(ir("ArrowDown").id).toBe("rehacer");
    expect(ir("ArrowDown").id).toBe("cortar");
    expect(ir("ArrowDown").id).toBe("copiar");
    expect(ir("ArrowDown").id).toBe("duplicar");
    expect(ir("End").id).toBe("espejar");
    expect(ir("ArrowDown").id).toBe("deshacer");
    expect(ir("ArrowUp").id).toBe("espejar");
    expect(ir("Home").id).toBe("deshacer");
  });

  it("← → abren el menú vecino (con la vuelta), con su primera opción", () => {
    const e = abrir(lista, 0, todo);
    expect(teclaAbierto(lista, e, tecla("ArrowRight"), todo)).toEqual({ tipo: "estado", estado: { abierto: 1, opcion: 0 } });
    expect(teclaAbierto(lista, e, tecla("ArrowLeft"), todo)).toEqual({ tipo: "estado", estado: { abierto: lista.length - 1, opcion: 0 } });
  });

  it("Enter y Espacio hacen la opción marcada; una gris o ninguna, nada", () => {
    const e = { abierto: editar, opcion: pos(editar, "copiar") };
    expect(teclaAbierto(lista, e, tecla("Enter"), todo)).toEqual({ tipo: "hacer", id: "copiar" });
    expect(teclaAbierto(lista, e, tecla(" "), todo)).toEqual({ tipo: "hacer", id: "copiar" });
    expect(teclaAbierto(lista, e, tecla("Enter"), (id) => id !== "copiar")).toEqual({ tipo: "estado", estado: e });
    const nada = { abierto: editar, opcion: null };
    expect(teclaAbierto(lista, nada, tecla("Enter"), todo)).toEqual({ tipo: "estado", estado: nada });
  });

  it("Esc, Tab, Alt y F10 cierran", () => {
    const e = abrir(lista, 2, todo);
    for (const k of ["Escape", "Tab", "Alt", "F10"]) expect(teclaAbierto(lista, e, tecla(k, { altKey: k === "Alt" }), todo), k).toEqual({ tipo: "cerrar" });
  });

  it("Alt+letra abre otro; las demás teclas no son del menú (lo cierran y siguen: F5, Ctrl+S, Alt+F4)", () => {
    const e = abrir(lista, 0, todo);
    expect(teclaAbierto(lista, e, tecla("s", { altKey: true }), todo)).toEqual({ tipo: "estado", estado: abrir(lista, 5, todo) });
    expect(teclaAbierto(lista, e, tecla("F5"), todo)).toBeNull();
    expect(teclaAbierto(lista, e, tecla("s", { ctrlKey: true }), todo)).toBeNull();
    expect(teclaAbierto(lista, e, tecla("F4", { altKey: true }), todo)).toBeNull();
    expect(teclaAbierto(lista, e, tecla("r"), todo)).toBeNull();
  });

  it("Alt+letra: A E V I P S, por la letra impresa o la posición física; Alt+F4 y Ctrl+Alt+letra, no", () => {
    expect(["a", "e", "v", "i", "p", "s"].map((l) => menuDeLetra(lista, tecla(l, { altKey: true })))).toEqual([0, 1, 2, 3, 4, 5]);
    expect(menuDeLetra(lista, { key: "ф", code: "KeyA", altKey: true, ctrlKey: false, shiftKey: false, metaKey: false })).toBe(0);
    expect(menuDeLetra(lista, tecla("F4", { altKey: true }))).toBeNull();
    expect(menuDeLetra(lista, tecla("a", { altKey: true, ctrlKey: true }))).toBeNull();
    expect(menuDeLetra(lista, tecla("a", { altKey: true, shiftKey: true }))).toBeNull();
    expect(menuDeLetra(lista, tecla("x", { altKey: true }))).toBeNull();
    expect(menuDeLetra(lista, tecla("a"))).toBeNull();
  });
});

describe("Alt sola", () => {
  const baja = (key: string, extra: Partial<KeyboardEvent> = {}) => ({ key, repeat: false, ctrlKey: false, shiftKey: false, metaKey: false, ...extra });

  it("abre al soltarla sin otra tecla en el medio", () => {
    const a = new AltSola();
    expect(a.bajar(baja("Alt"))).toBe(true);
    expect(a.bajar(baja("Alt", { repeat: true }))).toBe(true);
    expect(a.subir({ key: "Alt" })).toBe(true);
    expect(a.subir({ key: "Alt" })).toBe(false);
  });

  it("Alt+F4, Alt+Tab, Ctrl+Alt, un clic o perder el foco: no abre", () => {
    const a = new AltSola();
    a.bajar(baja("Alt"));
    a.bajar(baja("F4"));
    expect(a.subir({ key: "Alt" })).toBe(false);
    a.bajar(baja("Alt"));
    a.cancelar();
    expect(a.subir({ key: "Alt" })).toBe(false);
    expect(a.bajar(baja("Alt", { ctrlKey: true }))).toBe(false);
    expect(a.subir({ key: "Alt" })).toBe(false);
    a.bajar(baja("Alt"));
    expect(a.subir({ key: "Control" })).toBe(false);
    expect(a.subir({ key: "Alt" })).toBe(false);
  });
});
