// El tiempo del KT en el lienzo (T69, docs/plan-T69.md): el texto, dónde se ve
// («5 s» en Editar y en reposo; contando, solo la cuenta), qué se rehace al
// cambiarlo y cuánto puede tardar la cuenta en verse (ajuste 1: un cuadro).
//
// La pantalla es la de verdad (`Capas`, con sus mosaicos y su presupuesto)
// sobre canvas falsos: lo que se ve en un cuadro es lo que tenía cada mosaico
// copiado más lo que dibujó la capa dinámica.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serializar } from "../core/io/serializar";
import type { Cable, Componente } from "../core/model/documento";
import { Camara, type Caja } from "../render/camara";
import { Capas, OPCIONES_OPTIMIZADAS } from "../render/capas";
import { contextoFalso, fabricaFalsa, Path2DFalso, type ContextoFalso } from "../render/falsos";
import { TAM_MOSAICO } from "../render/mosaicos";
import { cajaDibujo, cajaTiempo } from "../render/simbolo";
import { textoTiempoKT } from "./cuentaKT";
import { documentoNuevo, Editor } from "./editor";
import { RelojSimulado } from "./parpadeo";

const W = 1024;
const H = 600;
const T = TAM_MOSAICO;

type Tipo = "conexion" | "desconexion";

/** S1 (o S2, cerrado) → KT1 en (30, 20), abajo a la derecha de la pantalla; su 15-18 → H1; F1, la protección del corto. */
function documento(tiempo: string | undefined, tipo: Tipo = "conexion", rot: 0 | 90 | 180 | 270 = 0) {
  const c = (id: string, t: string, etiqueta: string, x: number, y: number, params: Record<string, string> = {}, giro: 0 | 90 | 180 | 270 = 0): Componente => ({ id, tipo: t, x, y, rot: giro, espejado: false, etiqueta, params });
  const componentes = [
    c("l", "fuente.fase", "L", 0, 0),
    c("n", "fuente.neutro", "N", 0, 26),
    c("s", "pulsador.na", "S1", 10, 6),
    c("t", `kt.bobina_${tipo}`, "KT1", 30, 20, tiempo === undefined ? {} : { tiempo }, rot),
    c("k", `kt.conmutado_${tipo}`, "KT1", 20, 6),
    c("h", "senalizacion.lampara", "H1", 20, 20),
    c("x", "pulsador.na", "S9", 4, 12),
  ];
  const nodos = [["l:L", "s:13", "k:15", "x:13"], ["s:14", "t:A1"], ["k:18", "h:X1"], ["t:A2", "h:X2", "n:N", "x:14"]];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  const cables: Cable[] = [];
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  const doc = documentoNuevo();
  doc.hojas[0] = { nombre: "Hoja 1", componentes, cables };
  return doc;
}

/** La app sin DOM: el editor, las capas y una vista que pide cuadros como `Vista`. `costo`: ms por mosaico. */
function pantalla(tiempo: string | undefined, { tipo = "conexion", rot = 0, costo = 0 }: { tipo?: Tipo; rot?: 0 | 90 | 180 | 270; costo?: number } = {}) {
  const doc = documento(tiempo, tipo, rot);
  const ed = new Editor(doc);
  const reloj = new RelojSimulado();
  ed.relojParpadeo = { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
  let ms = 0;
  const principal = contextoFalso(W, H);
  const fabrica = fabricaFalsa();
  const capas = new Capas(principal.ctx, fabrica.crear, () => ms);
  // Sin caché de textos, cada texto es un fillText con su posición.
  capas.opciones = { ...OPCIONES_OPTIMIZADAS, cacheTextos: false };
  const dibujar = ed.escena.dibujar.bind(ed.escena);
  ed.escena.dibujar = (r, info) => ((ms += costo), dibujar(r, info));
  capas.contenido = ed.escena;
  capas.dinamico = ed.dibujarDinamico;
  const camara = new Camara();
  const v = { pedido: true, cuadros: 0, regiones: [] as Caja[] };
  const invalidarRegion = (k: Caja) => {
    v.regiones.push(k);
    if (capas.invalidarRegion(k)) v.pedido = true;
  };
  ed.vista = {
    invalidarRegion,
    invalidar: () => (v.pedido = true),
    invalidarEstado: (cajas) => {
      if (capas.descartarOtrosNiveles()) v.pedido = true;
      cajas.forEach(invalidarRegion);
    },
  };

  /** Los textos del KT que se ven: su tiempo y su cuenta (los que están en su renglón). */
  const visibles = (): string[] => {
    const k = camara.escala;
    const [ox, oy] = [Math.round(camara.x * k), Math.round(camara.y * k)];
    const kt = doc.hojas[0]!.componentes.find((c) => c.id === "t")!;
    const def = ed.escena.obtener("t")!.def;
    const renglon = cajaTiempo(def, { x: kt.x, y: kt.y, rotacion: kt.rot, espejado: kt.espejado }, "3599,999 s");
    const textos = (l: readonly unknown[][]) => {
      const s: { x: number; y: number; texto: string }[] = [];
      let p = [0, 0];
      for (const q of l) {
        if (q[0] === "translate") p = [q[1] as number, q[2] as number];
        else if (q[0] === "fillText") s.push({ x: p[0]!, y: p[1]!, texto: q[1] as string });
      }
      return s.filter((t) => / s$|^\d+:\d\d$/.test(t.texto) && Math.abs(t.y - (renglon.y + 0.5)) < 0.01);
    };
    const toca = (x0: number, y0: number, x1: number, y1: number, texto: string) => {
      const b = cajaTiempo(def, { x: kt.x, y: kt.y, rotacion: kt.rot, espejado: kt.espejado }, texto);
      return b.x < x1 && b.x + b.ancho > x0 && b.y < y1 && b.y + b.alto > y0;
    };
    const vistos = new Set<string>();
    for (const q of principal.llamadas) {
      if (q[0] !== "drawImage") continue;
      const m = fabrica.opacos.find((o: ContextoFalso) => o.ctx.canvas === q[1]);
      if (!m) continue;
      const [x0, y0] = [((q[2] as number) + ox) / k, ((q[3] as number) + oy) / k];
      // Lo que quedó en el mosaico: desde que se le pintó el fondo.
      const desde = m.llamadas.findLastIndex((z) => z[0] === "fillRect" && z[3] === T && z[4] === T);
      for (const t of textos(m.llamadas.slice(desde))) if (toca(x0, y0, x0 + T / k, y0 + T / k, t.texto)) vistos.add(t.texto);
    }
    for (const t of textos(principal.llamadas)) vistos.add(t.texto);
    return [...vistos];
  };
  /** Un cuadro, si hay uno pedido; devuelve lo que se ve del KT. */
  const cuadro = (): string[] => {
    if (v.pedido) {
      v.pedido = false;
      v.cuadros++;
      principal.llamadas.length = 0;
      ms += 16;
      v.pedido = capas.dibujar(camara, W, H, 1, ms).pendiente || v.pedido;
    }
    return visibles();
  };
  /** Cuadros hasta que no se pide ninguno más; ninguno muestra dos textos. */
  const quieto = (): string[] => {
    let s = cuadro();
    for (let n = 0; v.pedido; n++) {
      expect(s.length).toBeLessThanOrEqual(1);
      s = cuadro();
      if (n > 500) throw new Error("no queda quieto");
    }
    return s;
  };
  return { doc, ed, reloj, capas, camara, v, cuadro, quieto };
}

beforeEach(() => vi.stubGlobal("Path2D", Path2DFalso));
afterEach(() => vi.unstubAllGlobals());

describe("el texto (T69, D1 A)", () => {
  it("siempre en segundos y con coma, como Propiedades; el más largo, «3599,999 s»", () => {
    expect(["5", "2.5", "2,50", "0.1", "90", "3600", "3599.999", "1.235"].map(textoTiempoKT)).toEqual(["5 s", "2,5 s", "2,5 s", "0,1 s", "90 s", "3600 s", "3599,999 s", "1,235 s"]);
  });
  it("sin tiempo o con uno que no vale, el que simula: «5 s»", () => {
    expect([undefined, "", "abc", "0", "4000"].map(textoTiempoKT)).toEqual(Array(5).fill("5 s"));
  });
  it("solo la bobina del KT lo lleva", () => {
    const { ed } = pantalla("5");
    expect(["l", "n", "s", "t", "k", "h"].map((id) => ed.escena.obtener(id)!.tiempo)).toEqual([undefined, undefined, undefined, "5 s", undefined, undefined]);
  });
});

describe("dónde se ve (T69)", () => {
  for (const rot of [0, 90, 180, 270] as const) {
    it(`a la conexión, a ${rot}°: Editar, reposo, cuenta, Pausa, vence y salir`, () => {
      const { ed, reloj, quieto } = pantalla("2.5", { rot });
      expect(quieto()).toEqual(["2,5 s"]);
      expect(ed.entrarSimulacion()).toBeNull();
      expect(quieto()).toEqual(["2,5 s"]);
      ed.presionarPulsador("s", true);
      expect(quieto()).toEqual(["3 s"]);
      reloj.avanzar(600);
      expect(quieto()).toEqual(["2 s"]);
      ed.pausarSimulacion();
      expect(quieto()).toEqual(["2 s"]);
      ed.reanudarSimulacion();
      reloj.avanzar(2000);
      expect(quieto()).toEqual(["2,5 s"]);
      ed.salirSimulacion();
      expect(quieto()).toEqual(["2,5 s"]);
    });
  }

  it("a la desconexión: cuenta al soltar y vuelve al vencer", () => {
    const { ed, reloj, quieto } = pantalla("2.5", { tipo: "desconexion" });
    ed.entrarSimulacion();
    ed.presionarPulsador("s", true);
    expect(quieto()).toEqual(["2,5 s"]);
    ed.presionarPulsador("s", true);
    expect(quieto()).toEqual(["3 s"]);
    reloj.avanzar(2500);
    expect(quieto()).toEqual(["2,5 s"]);
  });

  it("vuelve al cortar la cuenta, al salir contando y al detenerse por un corto", () => {
    for (const cortar of [(e: Editor) => void e.presionarPulsador("s", true), (e: Editor) => e.salirSimulacion(), (e: Editor) => void e.presionarPulsador("x", true)]) {
      const { ed, quieto } = pantalla("2.5");
      ed.entrarSimulacion();
      ed.presionarPulsador("s", true);
      expect(quieto()).toEqual(["3 s"]);
      cortar(ed);
      expect(quieto()).toEqual(["2,5 s"]);
    }
  });

  it("al 31 % se ve; con el zoom más lejos se oculta, como todos los textos", () => {
    const { camara, quieto, v } = pantalla("2.5");
    camara.zoom = 0.31;
    expect(quieto()).toEqual(["2,5 s"]);
    const lejos = pantalla("2.5");
    lejos.camara.zoom = 0.25;
    expect(lejos.quieto()).toEqual([]);
    expect(v.pedido).toBe(false);
  });
});

describe("cuánto tarda en verse la cuenta (T69, ajuste 1)", () => {
  /** El KT, en la esquina de abajo a la derecha: su mosaico es de los últimos en rehacerse. */
  const enLaEsquina = (c: Camara) => {
    c.x = -18;
    c.y = -8;
  };
  /** Simulando y quieto, con todos los mosaicos por rehacer y uno solo por cuadro: el del KT, lejos del centro, iría de los últimos. */
  function atrasada() {
    const p = pantalla("2.5", { costo: 20 });
    enLaEsquina(p.camara);
    p.ed.entrarSimulacion();
    p.quieto();
    p.ed.presionarPulsador("s", true);
    p.capas.invalidarRegion({ x: -100, y: -100, ancho: 300, alto: 300 });
    return p;
  }

  it("como mucho un cuadro: en el 1.º todavía «2,5 s» solo; en el 2.º, la cuenta sola", () => {
    const p = atrasada();
    expect([p.cuadro(), p.v.pedido]).toEqual([["2,5 s"], true]);
    expect(p.cuadro()).toEqual(["3 s"]);
    // Los demás mosaicos siguen de a poco, y la cuenta no parpadea.
    let n = 0;
    for (; p.v.pedido; n++) expect(p.cuadro()).toEqual(["3 s"]);
    expect(n).toBeGreaterThan(5);
  });

  it("no suma cuadros: los mismos que rehacer esos mosaicos sin que nada cuente", () => {
    const con = atrasada();
    const antes = con.v.cuadros;
    con.quieto();
    const sin = pantalla("2.5", { costo: 20 });
    enLaEsquina(sin.camara);
    sin.ed.entrarSimulacion();
    sin.quieto();
    const base = sin.v.cuadros;
    sin.capas.invalidarRegion({ x: -100, y: -100, ancho: 300, alto: 300 });
    sin.v.pedido = true;
    sin.quieto();
    expect(con.v.cuadros - antes).toBeLessThanOrEqual(sin.v.cuadros - base);
  });

  it("sin atraso, en el mismo cuadro del clic", () => {
    const p = pantalla("2.5");
    p.ed.entrarSimulacion();
    p.quieto();
    p.ed.presionarPulsador("s", true);
    expect(p.cuadro()).toEqual(["3 s"]);
  });

  it("si otro cambio ensucia su mosaico mientras cuenta, la cuenta sigue a la vista", () => {
    const p = pantalla("2.5", { costo: 20 });
    p.ed.entrarSimulacion();
    p.ed.presionarPulsador("s", true);
    p.quieto();
    p.capas.invalidarRegion({ x: -100, y: -100, ancho: 300, alto: 300 });
    p.v.pedido = true;
    while (p.v.pedido) expect(p.cuadro()).toEqual(["3 s"]);
  });

  it("R12: quieto con KT en Editar, en reposo y en Pausa contando, 0 cuadros y 0 turnos", () => {
    const { ed, reloj, v, quieto } = pantalla("30");
    const nada = () => {
      quieto();
      const antes = v.cuadros;
      reloj.avanzar(60_000);
      quieto();
      return [v.cuadros - antes, reloj.pendientes];
    };
    expect(nada()).toEqual([0, 0]);
    ed.entrarSimulacion();
    expect(nada()).toEqual([0, 0]);
    ed.presionarPulsador("s", true);
    quieto();
    reloj.avanzar(1500);
    ed.pausarSimulacion();
    expect(quieto()).toEqual(["29 s"]);
    expect(nada()).toEqual([0, 0]);
  });
});

describe("cambiar el tiempo (T69)", () => {
  it("cambiar, deshacer y rehacer: un paso, el texto nuevo y solo se rehace la caja del KT", () => {
    const { ed, v, quieto } = pantalla("5");
    expect(quieto()).toEqual(["5 s"]);
    const kt = ed.escena.obtener("t")!;
    const zona = cajaDibujo(kt.def, kt, kt.etiqueta, kt.referencias, "3599,999 s");
    const tras = (f: () => unknown) => {
      v.regiones.length = 0;
      f();
      expect(v.regiones.length).toBeGreaterThan(0);
      for (const k of v.regiones) expect(k.x >= zona.x && k.y >= zona.y && k.x + k.ancho <= zona.x + zona.ancho && k.y + k.alto <= zona.y + zona.alto, JSON.stringify(k)).toBe(true);
      return quieto();
    };
    expect(tras(() => ed.cambiarParametro("t", "tiempo", "3599.999"))).toEqual(["3599,999 s"]);
    expect(tras(() => ed.accion("deshacer"))).toEqual(["5 s"]);
    expect(tras(() => ed.accion("rehacer"))).toEqual(["3599,999 s"]);
  });

  it("dibujarlo y simularlo no toca el documento ni el historial", () => {
    const { doc, ed, reloj, quieto } = pantalla("2.5");
    const antes = serializar(doc);
    quieto();
    ed.entrarSimulacion();
    ed.presionarPulsador("s", true);
    quieto();
    reloj.avanzar(5000);
    ed.salirSimulacion();
    quieto();
    expect([serializar(doc) === antes, ed.puedeDeshacer, ed.modificado]).toEqual([true, false, false]);
    expect(JSON.parse(antes).version).toBe(1);
  });
});
