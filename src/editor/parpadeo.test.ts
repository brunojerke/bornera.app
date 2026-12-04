// Parpadeo de lo disparado (I2; docs/plan-I2.md §3, §4 y §8): con reloj
// simulado y una vista que cuenta los pedidos de redibujo. Sin tiempo real.
import { describe, expect, it } from "vitest";
import { inversionCorto, inversionPotencia } from "../core/circuitos/inversionPotencia";
import * as comandos from "../core/model/comandos";
import { crearDocumento } from "../core/model/documento";
import type { InfoDinamico } from "../render/capas";
import { dibujarDisparos } from "../render/resaltado";
import type { Renderer } from "../render/renderer";
import { Editor } from "./editor";
import { Parpadeo, RelojSimulado } from "./parpadeo";

/** Una vista falsa: cuenta los pedidos de redibujo y anota lo invalidado de la capa fija. */
function conVista(ed: Editor, reloj: RelojSimulado | null = new RelojSimulado()) {
  const v = { pedidos: 0, fijas: 0 };
  ed.vista = { invalidarRegion: () => void v.fijas++, invalidar: () => void v.pedidos++, invalidarEstado: (k) => void (v.fijas += k.length) };
  ed.relojParpadeo = reloj;
  return v;
}

function potencia(reloj: RelojSimulado | null = new RelojSimulado(), pausada = false) {
  const { doc, comp } = inversionPotencia();
  const ed = new Editor(doc);
  const v = conVista(ed, reloj);
  ed.entrarSimulacion(undefined, { pausada });
  return { ed, v, comp, reloj: reloj! };
}

/** Dispara `f`, pone las cuentas en 0 y devuelve lo que se ve del contorno cada 100 ms. */
function secuencia(ed: Editor, reloj: RelojSimulado, id: string, veces: number): boolean[] {
  return Array.from({ length: veces }, () => {
    reloj.avanzar(100);
    return ed.contornoDisparo(id);
  });
}

describe("Parpadeo: 6 redibujos en 0,6 s y después nada", () => {
  it("no, sí, no, sí, no, sí; a 1 s y a 10 s siguen siendo 6, sin relojes y sin tocar la capa fija", () => {
    const { ed, v, comp, reloj } = potencia();
    expect(ed.tocarProteccion(comp.f2)).toBe(true);
    expect([ed.contornoDisparo(comp.f2), ed.parpadeando, reloj.pendientes]).toEqual([true, true, 1]);
    v.pedidos = v.fijas = 0;
    reloj.avanzar(99);
    expect([v.pedidos, ed.contornoDisparo(comp.f2)]).toEqual([0, true]);
    reloj.avanzar(1);
    expect([v.pedidos, ed.contornoDisparo(comp.f2), reloj.pendientes]).toEqual([1, false, 1]);
    expect(secuencia(ed, reloj, comp.f2, 5)).toEqual([true, false, true, false, true]);
    expect([v.pedidos, v.fijas, ed.parpadeando, reloj.pendientes]).toEqual([6, 0, false, 0]);
    reloj.avanzar(400); // 1 s
    expect([v.pedidos, reloj.pendientes]).toEqual([6, 0]);
    reloj.avanzar(9000); // 10 s
    expect([v.pedidos, reloj.pendientes, ed.contornoDisparo(comp.f2)]).toEqual([6, 0, true]);
  });

  it("un aviso tarde saltea lo perdido: nunca más de 6 y termina con el contorno", () => {
    for (const traba of [130, 250, 350, 599, 600, 5000]) {
      const { ed, v, comp, reloj } = potencia();
      ed.tocarProteccion(comp.f2);
      v.pedidos = 0;
      reloj.trabar(traba);
      reloj.avanzar(1000);
      expect(v.pedidos, `${traba} ms`).toBeLessThanOrEqual(6);
      expect([ed.contornoDisparo(comp.f2), ed.parpadeando, reloj.pendientes], `${traba} ms`).toEqual([true, false, 0]);
    }
  });

  it("un aviso un poco antes de hora también avanza el paso", () => {
    const reloj = new RelojSimulado();
    let hora = 0;
    const p = new Parpadeo(() => cambios++);
    let cambios = 0;
    p.empezar(["a"], { ahora: () => hora, programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => false });
    hora = 99.6;
    reloj.avanzar(100);
    expect([cambios, p.oculta("a"), reloj.pendientes]).toEqual([1, true, 1]);
  });

  it("sin reloj (los bancos), el contorno queda fijo", () => {
    const { ed, comp } = potencia(null);
    ed.tocarProteccion(comp.f2);
    expect([ed.contornoDisparo(comp.f2), ed.parpadeando]).toEqual([true, false]);
  });

  it("animaciones apagadas (D-I2-5 A): 0 parpadeos, 0 relojes y el contorno fijo", () => {
    const reloj = new RelojSimulado(true);
    const { ed, v, comp } = potencia(reloj);
    ed.tocarProteccion(comp.f2);
    expect([ed.contornoDisparo(comp.f2), ed.parpadeando, reloj.pendientes]).toEqual([true, false, 0]);
    v.pedidos = 0;
    expect(secuencia(ed, reloj, comp.f2, 10)).toEqual(Array(10).fill(true));
    expect([v.pedidos, reloj.pendientes]).toEqual([0, 0]);
  });
});

describe("Parpadeo: se corta y no queda ningún reloj (§8, ajuste 2)", () => {
  const aMitad = () => {
    const t = potencia();
    t.ed.tocarProteccion(t.comp.f2);
    t.reloj.avanzar(300);
    expect([t.ed.contornoDisparo(t.comp.f2), t.reloj.pendientes]).toEqual([false, 1]);
    return t;
  };
  const quieto = ({ v, reloj, ed }: ReturnType<typeof aMitad>) => {
    expect([reloj.pendientes, ed.parpadeando, ed.disparados.length]).toEqual([0, false, 0]);
    v.pedidos = 0;
    reloj.avanzar(5000);
    expect([v.pedidos, reloj.pendientes]).toEqual([0, 0]);
  };

  it("Detener o volver a Editar", () => {
    const t = aMitad();
    t.ed.salirSimulacion();
    quieto(t);
  });

  it("Detener en Pausa", () => {
    const t = potencia(new RelojSimulado(), true);
    t.ed.tocarProteccion(t.comp.f2);
    t.reloj.avanzar(100);
    expect(t.reloj.pendientes).toBe(1);
    t.ed.salirSimulacion();
    quieto(t);
  });

  it("abrir otro archivo, Nuevo o cerrar el lienzo: el editor viejo se desconecta y el nuevo no hereda nada", () => {
    const t = aMitad();
    t.ed.desconectar();
    expect([t.ed.simulacion, t.ed.vista, t.ed.relojParpadeo, t.ed.alCambiarSimulacion]).toEqual([null, null, null, null]);
    quieto(t);
    const nuevo = new Editor(inversionPotencia().doc);
    conVista(nuevo, t.reloj);
    expect([nuevo.parpadeando, nuevo.disparados.length, t.reloj.pendientes]).toEqual([false, 0, 0]);
  });

  it("salir y volver a entrar: todo cerrado, sin parpadeo", () => {
    const t = aMitad();
    t.ed.salirSimulacion();
    t.ed.entrarSimulacion();
    quieto(t);
  });
});

describe("Parpadeo: casos (§4)", () => {
  /** `cuantos` fusibles unipolares sueltos, en Simular. */
  function fusibles(cuantos: number, tipo = "proteccion.fusible") {
    const ed = new Editor(crearDocumento({ titulo: "", autor: "", fecha: "2026-12-03" }));
    const ids = Array.from({ length: cuantos }, (_, i) => {
      const k = comandos.colocar(ed.documento, { tipo, x: i * 20, y: 0, rot: 0, espejado: false, etiqueta: `F${i + 1}`, params: {} });
      ed.ejecutar(k);
      return k.id;
    });
    const reloj = new RelojSimulado();
    const v = conVista(ed, reloj);
    ed.entrarSimulacion();
    return { ed, ids, reloj, v };
  }

  it("dos de una misma operación parpadean juntos: 6 pedidos, no 12", () => {
    const reloj = new RelojSimulado();
    let cambios = 0;
    const p = new Parpadeo(() => cambios++);
    p.empezar(["a", "b"], reloj);
    reloj.avanzar(100);
    expect([p.oculta("a"), p.oculta("b"), p.oculta("c"), reloj.pendientes]).toEqual([true, true, false, 1]);
    reloj.avanzar(5000);
    expect([cambios, reloj.pendientes]).toEqual([6, 0]);
  });

  it("D-I2-3 A: otro disparo a los 300 ms deja fijo el viejo y parpadea el nuevo, 6 desde él", () => {
    const { ed, ids, reloj, v } = fusibles(2);
    ed.tocarProteccion(ids[0]!);
    reloj.avanzar(300);
    expect(ed.contornoDisparo(ids[0]!)).toBe(false);
    ed.tocarProteccion(ids[1]!);
    expect([ed.contornoDisparo(ids[0]!), ed.contornoDisparo(ids[1]!), reloj.pendientes]).toEqual([true, true, 1]);
    v.pedidos = 0;
    reloj.avanzar(100);
    expect([ed.contornoDisparo(ids[0]!), ed.contornoDisparo(ids[1]!)]).toEqual([true, false]);
    reloj.avanzar(900);
    expect([v.pedidos, reloj.pendientes]).toEqual([6, 0]);
  });

  it("otro polo fundido del mismo fusible parpadea de nuevo", () => {
    const { ed, ids, reloj, v } = fusibles(1, "proteccion.fusible_tripolar");
    ed.tocarProteccion(ids[0]!, { disparo: false, polo: 0 });
    reloj.avanzar(1000);
    ed.tocarProteccion(ids[0]!, { disparo: false, polo: 1 });
    v.pedidos = 0;
    reloj.avanzar(1000);
    expect([v.pedidos, reloj.pendientes, ed.contornoDisparo(ids[0]!)]).toEqual([6, 0, true]);
  });

  it("rearmar a mitad: si era el único, se corta; si no, siguen los demás", () => {
    const uno = fusibles(1);
    uno.ed.tocarProteccion(uno.ids[0]!);
    uno.reloj.avanzar(200);
    uno.ed.tocarProteccion(uno.ids[0]!);
    expect([uno.ed.disparados.length, uno.ed.parpadeando, uno.reloj.pendientes]).toEqual([0, false, 0]);
    const reloj = new RelojSimulado();
    const p = new Parpadeo(() => {});
    p.empezar(["a", "b"], reloj);
    reloj.avanzar(100);
    p.conservar(["b", "c"]);
    expect([p.oculta("a"), p.oculta("b"), p.oculta("c"), reloj.pendientes]).toEqual([false, true, false, 1]);
    p.conservar(["c"]);
    expect([p.activo, reloj.pendientes]).toEqual([false, 0]);
  });

  it("una operación sin disparos no corta el parpadeo en curso", () => {
    const { ed, v, comp, reloj } = potencia();
    ed.tocarProteccion(comp.f2);
    reloj.avanzar(100);
    ed.pausarSimulacion();
    ed.presionarPulsador(comp.s2);
    ed.soltarSimulacion();
    ed.reanudarSimulacion();
    expect([ed.parpadeando, ed.contornoDisparo(comp.f2), reloj.pendientes]).toEqual([true, false, 1]);
    v.pedidos = 0;
    reloj.avanzar(1000);
    expect([v.pedidos, reloj.pendientes]).toEqual([5, 0]);
  });

  it("abrir una protección a mano no lleva contorno ni parpadea", () => {
    const { ed, comp, reloj } = potencia();
    ed.tocarProteccion(comp.q1);
    expect([ed.simulacion!.sim.protecciones.get(comp.q1), ed.contornoDisparo(comp.q1), reloj.pendientes]).toEqual(["abierta", false, 0]);
  });

  /** inversion-corto con S1 y S2 fijados en Pausa: el corto llega con los Pasos. */
  function corto(pausada: boolean) {
    const { doc, comp } = inversionCorto();
    const ed = new Editor(doc);
    const reloj = new RelojSimulado();
    const v = conVista(ed, reloj);
    ed.entrarSimulacion(undefined, { pausada });
    for (const id of [comp.s1, comp.s2]) ed.presionarPulsador(id, true);
    return { ed, reloj, v, comp };
  }

  it("por corto en Play parpadea; rearmarla sobre el corto la vuelve a disparar y parpadea de nuevo", () => {
    const { ed, reloj, v, comp } = corto(false);
    expect([ed.simulacion!.sim.protecciones.get(comp.q1), ed.parpadeando, reloj.pendientes]).toEqual(["disparada", true, 1]);
    reloj.avanzar(1000);
    ed.tocarProteccion(comp.q1);
    expect([ed.simulacion!.sim.protecciones.get(comp.q1), ed.parpadeando]).toEqual(["disparada", true]);
    v.pedidos = 0;
    reloj.avanzar(1000);
    expect([v.pedidos, reloj.pendientes]).toEqual([6, 0]);
  });

  it("en Pausa, parpadea con el Paso que produce el corto y no antes", () => {
    const { ed, reloj, v, comp } = corto(true);
    let pasos = 0;
    while (!ed.simulacion!.sim.protecciones.has(comp.q1)) {
      expect([ed.parpadeando, reloj.pendientes]).toEqual([false, 0]);
      expect(ed.pasoSimulacion()).toBe(true);
      if (++pasos > 10) throw new Error("El corto no llegó.");
    }
    expect([ed.simulacion!.pausada, ed.contornoDisparo(comp.q1), ed.parpadeando, reloj.pendientes]).toEqual([true, true, true, 1]);
    v.pedidos = 0;
    reloj.avanzar(1000);
    expect([v.pedidos, reloj.pendientes]).toEqual([6, 0]);
  });

  it("en Pausa, reanudar (Play) también parpadea lo que dispara", () => {
    const { ed, reloj, comp } = corto(true);
    if (!ed.simulacion!.sim.protecciones.has(comp.q1)) ed.reanudarSimulacion();
    expect([ed.simulacion!.sim.protecciones.get(comp.q1), ed.parpadeando, reloj.pendientes]).toEqual(["disparada", true, 1]);
  });

  it("en Pausa, el clic en una protección parpadea en el mismo clic (D6 A)", () => {
    const { ed, comp, reloj } = potencia(new RelojSimulado(), true);
    ed.tocarProteccion(comp.f2);
    expect([ed.simulacion!.pausada, ed.parpadeando, reloj.pendientes]).toEqual([true, true, 1]);
  });

  it("D-I2-4 A: lo que dispara al entrar a Simular también parpadea", () => {
    const { doc, comp } = inversionPotencia();
    const ed = new Editor(doc);
    // Un puente entre los bornes 2 y 4 de Q1: corto al entrar.
    ed.ejecutar(comandos.cablear(ed.documento, { desde: { tipo: "borne", comp: comp.q1, borne: "2" }, hasta: { tipo: "borne", comp: comp.q1, borne: "4" }, codos: [] }));
    const reloj = new RelojSimulado();
    const v = conVista(ed, reloj);
    expect(ed.entrarSimulacion()).toBeNull();
    expect([ed.simulacion!.sim.protecciones.get(comp.q1), ed.contornoDisparo(comp.q1), ed.parpadeando, reloj.pendientes]).toEqual(["disparada", true, true, 1]);
    v.pedidos = 0;
    reloj.avanzar(1000);
    expect([v.pedidos, reloj.pendientes]).toEqual([6, 0]);
  });
});

describe("dibujarDisparos", () => {
  /** Llamadas al dibujar la capa dinámica con `escala`, mirando todo. */
  const dibujar = (ed: Editor, escala: number, visible = { x: -500, y: -500, ancho: 1000, alto: 1000 }) => {
    const l: unknown[][] = [];
    const r = new Proxy({} as Renderer, { get: (_, n) => (...a: unknown[]) => void l.push([n, ...a.map((x) => (Array.isArray(x) ? [...x] : x))]) });
    ed.dibujarDinamico(r, { escala, visible, colores: { simbolo: "#000", borne: "#f00", disparo: "#62d", acento: "#06f" }, medir: () => 0 } as unknown as InfoDinamico);
    return l;
  };

  it("un rectángulo lleno en su color; apagado, en Editar, fuera de pantalla o muy alejado, nada", () => {
    const { ed, comp, reloj } = potencia();
    expect(dibujar(ed, 20)).toEqual([]);
    ed.tocarProteccion(comp.f2);
    const l = dibujar(ed, 20);
    expect(l.map((x) => x[0])).toEqual(["estilo", "rectangulos"]);
    expect((l[0]![1] as { trazo: string }).trazo).toBe("#62d");
    const c = ed.escena.obtener(comp.f2)!;
    const [x, y, ancho, alto] = l[1]![1] as number[];
    expect([x! + ancho! / 2, y! + alto! / 2, l[1]![2]]).toEqual([c.x, c.y, 1]);
    expect(dibujar(ed, 5)).toEqual([]);
    expect(dibujar(ed, 20, { x: 400, y: 400, ancho: 10, alto: 10 })).toEqual([]);
    reloj.avanzar(100);
    expect(dibujar(ed, 20)).toEqual([]);
    reloj.avanzar(100);
    expect(dibujar(ed, 20)).toHaveLength(2);
    ed.salirSimulacion();
    expect(dibujar(ed, 20)).toEqual([]);
  });

  it("sin color de disparo, el de los bornes; un id que no está se saltea", () => {
    const { ed, comp } = potencia();
    const l: unknown[][] = [];
    const r = new Proxy({} as Renderer, { get: (_, n) => (...a: unknown[]) => void l.push([n, ...a]) });
    const info = { escala: 20, visible: { x: -500, y: -500, ancho: 1000, alto: 1000 }, colores: { borne: "#f00" } } as unknown as InfoDinamico;
    expect(dibujarDisparos(r, info, ed.escena, ["no-está", comp.f2], () => false)).toBe(1);
    expect((l[0]![1] as { trazo: string }).trazo).toBe("#f00");
  });
});
