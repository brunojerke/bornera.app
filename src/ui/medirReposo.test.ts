import { afterEach, describe, expect, it, vi } from "vitest";
import { contar, type VentanaContable } from "./contadoresReposo";
import contadores from "./contadoresReposo.ts?raw";
import { crearApiReposo, type ControlReposo, type EditorReposo } from "./medirReposo";
import medir from "./medirReposo.ts?raw";
import ventana from "./Ventana.svelte?raw";

/** Una ventana falsa: lo pedido queda en cola y corre con `correr()`. */
function ventanaFalsa() {
  const cola: (() => void)[] = [];
  const v: VentanaContable = {
    requestAnimationFrame: (cb: (t: number) => void) => cola.push(() => cb(0)),
    setTimeout: (f: TimerHandler) => cola.push(() => (typeof f === "function" ? f() : undefined)),
    setInterval: (f: TimerHandler) => cola.push(() => (typeof f === "function" ? f() : undefined)),
    requestIdleCallback: (cb: IdleRequestCallback) => cola.push(() => cb({ didTimeout: false, timeRemaining: () => 0 })),
  };
  const correr = () => {
    while (cola.length) cola.shift()!();
  };
  return { v, cola, correr };
}

describe("contadores de R12 (T54)", () => {
  it("cuentan lo que corre, por clase, y reponen las funciones", () => {
    const { v, correr } = ventanaFalsa();
    const originales = { ...v };
    const c = contar(v);
    v.requestAnimationFrame(() => {});
    v.setTimeout(() => {}, 10);
    v.setInterval(() => {}, 10);
    v.requestIdleCallback!(() => {});
    expect(c.leer()).toEqual({ raf: 0, timeout: 0, interval: 0, idle: 0 }); // pedido, todavía no corrió
    correr();
    expect(c.leer()).toEqual({ raf: 1, timeout: 1, interval: 1, idle: 1 });
    c.reponer();
    expect(v).toEqual(originales);
  });

  it("las esperas del medidor no cuentan", async () => {
    const { v, correr } = ventanaFalsa();
    const c = contar(v);
    const espera = c.esperar(1000);
    correr();
    await espera;
    expect(c.leer()).toEqual({ raf: 0, timeout: 0, interval: 0, idle: 0 });
  });
});

describe("API de «Medir reposo (R12)»", () => {
  afterEach(() => vi.unstubAllGlobals());

  function armar() {
    const f = ventanaFalsa();
    // Las esperas corren solas: la cola se vacía en cada microtarea.
    const setTimeoutReal = f.v.setTimeout;
    f.v.setTimeout = (h: TimerHandler, ms?: number) => {
      const n = setTimeoutReal(h, ms);
      queueMicrotask(f.correr);
      return n;
    };
    const hechos: string[] = [];
    let simulando = false;
    const ed: EditorReposo = {
      presionarPulsador: (id, mayus) => (hechos.push(`presionar ${id}${mayus ? " fijo" : ""}`), true),
      soltarSimulacion: () => (hechos.push("soltar"), true),
      tocarProteccion: (id, toque) => (hechos.push(`tocar ${id}${toque?.disparo ? " disparo" : ""}`), true),
      disparados: ["f"],
      get simulacion() {
        return simulando ? {} : null;
      },
      avisos: { enReposoR11: false },
    };
    // Los botones de la barra: Detener solo activo en Simular.
    const boton = (nombre: string) => ({
      get disabled() {
        return nombre === "Detener" && !simulando;
      },
      click: () => (hechos.push(nombre), (simulando = nombre === "Play")),
    });
    vi.stubGlobal("document", { visibilityState: "visible", hasFocus: () => true, querySelector: (q: string) => boton(/"(\w+)"/.exec(q)![1]!) });
    vi.stubGlobal("requestAnimationFrame", (cb: () => void) => queueMicrotask(cb));
    const tiempos: string[] = [];
    const control: ControlReposo = async (e, doc) => {
      hechos.push(doc ? `${e} ${doc.hojas[0]!.componentes.length}` : e);
      if (doc) tiempos.push(...new Set(doc.hojas[0]!.componentes.filter((k) => k.tipo.startsWith("kt.bobina")).map((k) => k.params.tiempo!)));
      return ed;
    };
    return { ...f, hechos, tiempos, api: crearApiReposo(control, f.v) };
  }

  it("tras un clic: X chica, Play, S1 y soltar; queda quieto", async () => {
    const { api, hechos } = armar();
    const r = JSON.parse(await api.preparar("clic"));
    expect(r).toMatchObject({ caso: "clic", componentes: 14, cables: 11, quieto: true });
    expect(hechos).toEqual(["documento", "reposo 14", "Play", "presionar c2", "soltar"]);
  });

  it("con una cuenta (T57; T59: 3600 s): X chica y S1 fijado; corriendo, no se espera quieto", async () => {
    const { api, hechos, tiempos } = armar();
    expect(JSON.parse(await api.preparar("cuenta"))).toMatchObject({ caso: "cuenta", componentes: 14, quieto: null, esperaS: 5 });
    expect(hechos).toEqual(["documento", "reposo 14", "Play", "presionar c2 fijo"]);
    expect(tiempos).toEqual(["3600"]);
  });

  it("cien (T59): X de 200 con KT de 3600 s y los 200 S1 fijados; abrir no toca nada", async () => {
    const { api, hechos, tiempos } = armar();
    expect(JSON.parse(await api.preparar("cien"))).toMatchObject({ caso: "cien", componentes: 2800, quieto: null });
    expect(hechos.filter((h) => h.startsWith("presionar")).length).toBe(200);
    expect(tiempos).toEqual(["3600"]);
    hechos.length = 0;
    api.abrir();
    api.cerrar();
    expect(hechos).toEqual([]);
  });

  it("falta (T60): FF de 1 celda; S1 fijado, cuenta, vence, rearma y dispara F1 a mano; los tres tramos y queda quieto", async () => {
    const { api, hechos } = armar();
    const r = JSON.parse(await api.preparar("falta"));
    expect(r).toMatchObject({ caso: "falta", componentes: 10, cables: 15, quieto: true });
    expect(Object.keys(r.falta)).toEqual(["cuenta", "vence", "mano"]);
    expect(r.falta.cuenta).toMatchObject({ cuadros: 0, turnos: 0 });
    // S1 es c8 y el térmico F1, c4.
    expect(hechos).toEqual(["documento", "reposo 10", "Play", "presionar c8 fijo", "tocar c4", "tocar c4 disparo"]);
  });

  it("la X grande tiene 200 celdas", async () => {
    const { api } = armar();
    expect(JSON.parse(await api.preparar("grande"))).toMatchObject({ componentes: 2800, cables: 2200 });
  });

  it("la ventana cuenta los cuadros y turnos que corren entre abrir y cerrar", async () => {
    const { api, v, correr } = armar();
    await api.preparar("chica");
    expect(JSON.parse(api.abrir())).toEqual({ visible: "visible", foco: true });
    v.requestAnimationFrame(() => {});
    correr();
    expect(JSON.parse(api.cerrar())).toMatchObject({ cuadros: 1, turnos: 0, visible: "visible", foco: true });
    api.abrir();
    expect(JSON.parse(api.cerrar())).toMatchObject({ cuadros: 0, turnos: 0 });
    await api.salir();
  });
});

describe("el trozo de R12 no está en el JS de arranque", () => {
  const importa = (texto: string) => [...texto.matchAll(/^\s*import (?!type\b)[^;]*? from "([^"]+)";/gm)].map((x) => x[1]!);

  it("solo importa lo suyo: un módulo compartido parte los trozos de arranque", () => {
    expect(importa(medir).sort()).toEqual(["../editor/bancoTemporizadores", "./contadoresReposo"]);
    expect(importa(contadores)).toEqual([]);
  });

  it("Ventana lo trae con import()", () => {
    expect(importa(ventana)).not.toContain("./medirReposo");
    expect(ventana).toContain('await import("./medirReposo")');
  });
});
