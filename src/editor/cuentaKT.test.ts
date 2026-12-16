// Cuenta regresiva del KT (T59, docs/plan-T59.md), con reloj inyectado: el
// texto en segundos (D-T59-3 B) y su borde de 10 s (ajuste 4), un turno de refresco para todas, ≤ 10
// cuadros/s, Pausa congela, Paso salta, salir borra, oculta y otra hoja sin
// turnos (ajuste 1), cortar borra en el mismo turno y el motor da igual con y
// sin refresco (solo lee).
import { describe, expect, it } from "vitest";
import type { Cable, Componente, Documento, Hoja } from "../core/model/documento";
import { DocumentoAbierto } from "./documentoAbierto";
import { proximoCambio, RefrescoCuenta, textoCuenta } from "./cuentaKT";
import { Editor, documentoNuevo } from "./editor";
import { RelojSimulado } from "./parpadeo";

type Pieza = [id: string, tipo: string, etiqueta: string, tiempo?: string];

function armar(piezas: Pieza[], nodos: string[][]): Hoja {
  const componentes: Componente[] = piezas.map(([id, tipo, etiqueta, tiempo]) => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: (tiempo ? { tiempo } : {}) as Record<string, string> }));
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [comp, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

/** `n` celdas: Si → KTi (`tiempo` s) → su 15-18 → Hi. */
function celdas(tiempo: string, n = 1, tipo: "conexion" | "desconexion" = "conexion"): Hoja {
  const piezas: Pieza[] = [
    ["l", "fuente.fase", "L"],
    ["n", "fuente.neutro", "N"],
  ];
  const nodos: string[][] = [];
  const neutro = ["n:N"];
  for (let i = 1; i <= n; i++) {
    piezas.push([`s${i}`, "pulsador.na", `S${i}`], [`t${i}`, `kt.bobina_${tipo}`, `KT${i}`, tiempo], [`c${i}`, `kt.conmutado_${tipo}`, `KT${i}`], [`h${i}`, "senalizacion.lampara", `H${i}`]);
    nodos.push(["l:L", `s${i}:13`, `c${i}:15`], [`s${i}:14`, `t${i}:A1`], [`c${i}:18`, `h${i}:X1`]);
    neutro.push(`t${i}:A2`, `h${i}:X2`);
  }
  nodos.push(neutro);
  return armar(piezas, nodos);
}

/** Un editor con reloj simulado que cuenta los cuadros pedidos. */
function editor(h: Hoja | Documento) {
  const doc: Documento = "hojas" in h ? h : documentoNuevo();
  if (!("hojas" in h)) doc.hojas[0] = h;
  const ed = new Editor(doc);
  const reloj = new RelojSimulado();
  ed.relojParpadeo = { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
  const v = { cuadros: 0 };
  ed.vista = { invalidarRegion: () => v.cuadros++, invalidar: () => v.cuadros++ };
  expect(ed.entrarSimulacion()).toBeNull();
  const textos = () => ed.textosCuenta().map((c) => c.texto);
  return { ed, reloj, v, textos };
}

describe("texto de la cuenta (T59)", () => {
  it("segundos enteros hacia arriba hasta 59, minutos desde 60; nunca «0 s»", () => {
    expect([3_600_000, 65_000, 60_000, 59_001, 42_000, 10_001, 10_000, 9_999, 9_001, 9_000, 2_000, 1_001, 1_000, 1, 0, -5].map(textoCuenta)).toEqual([
      "60:00", "1:05", "1:00", "1:00", "42 s", "11 s", "10 s", "10 s", "10 s", "9 s", "2 s", "2 s", "1 s", "1 s", "1 s", "1 s",
    ]);
  });

  it("el borde de 10 s (ajuste 4): «10 s» → «9 s» sin cambio de ritmo (un cambio por segundo)", () => {
    expect([proximoCambio(12_000), proximoCambio(10_000), proximoCambio(9_999), proximoCambio(9_000), proximoCambio(8_500), proximoCambio(1_000), proximoCambio(100), proximoCambio(0)]).toEqual([1000, 1000, 999, 1000, 500, 0, 0, 0]);
    expect([textoCuenta(10_000), textoCuenta(9_000)]).toEqual(["10 s", "9 s"]);
  });
});

describe("refresco compartido (T59)", () => {
  it("muchas cuentas desfasadas: un turno y ≤ 10 cuadros por segundo", () => {
    const reloj = new RelojSimulado();
    let cuadros = 0;
    const r = new RefrescoCuenta(() => cuadros++);
    // Cada 10 ms cambia el texto de alguna: sin tope serían 100 cuadros/s.
    const vencen = Array.from({ length: 100 }, (_, i) => 20_000 + i * 10);
    r.conectar(reloj, { restantes: () => vencen.map((v) => v - reloj.ahora()).filter((x) => x > 0), tiempo: () => reloj.ahora() });
    expect(reloj.pendientes).toBe(1);
    // Uno por ranura de 100 ms como mucho: en 8 s, ≤ 80 (+1 por el borde de la primera).
    for (let s = 0; s < 8; s++) {
      reloj.avanzar(1000);
      expect(reloj.pendientes).toBe(1);
    }
    expect(cuadros).toBeGreaterThan(70);
    expect(cuadros).toBeLessThanOrEqual(81);
  });
});

describe("cuenta del KT en el editor (T59)", () => {
  it("KT de 2 s: «2 s» → «1 s» → nada al vencer, un cuadro por segundo", () => {
    const { ed, reloj, v, textos } = editor(celdas("2"));
    expect(textos()).toEqual([]);
    ed.presionarPulsador("s1", true);
    expect(textos()).toEqual(["2 s"]);
    v.cuadros = 0;
    reloj.avanzar(999);
    expect([textos(), v.cuadros]).toEqual([["2 s"], 0]);
    reloj.avanzar(1);
    expect([textos(), v.cuadros]).toEqual([["1 s"], 1]);
    reloj.avanzar(999);
    expect([textos(), v.cuadros]).toEqual([["1 s"], 1]);
    reloj.avanzar(1);
    expect([textos(), ed.refrescandoCuenta, reloj.pendientes]).toEqual([[], false, 0]);
  });

  it("el borde de 10 s en el editor (ajuste 4): «10 s» → «9 s», siempre 1 cuadro por segundo", () => {
    const { ed, reloj, v, textos } = editor(celdas("12"));
    ed.presionarPulsador("s1", true);
    expect(textos()).toEqual(["12 s"]);
    v.cuadros = 0;
    reloj.avanzar(2000);
    expect([textos(), v.cuadros]).toEqual([["10 s"], 2]);
    reloj.avanzar(1000);
    expect([textos(), v.cuadros]).toEqual([["9 s"], 3]);
    reloj.avanzar(5000);
    expect([textos(), v.cuadros]).toEqual([["4 s"], 8]);
  });

  it("Pausa congela la cuenta y no pide cuadros; Paso salta al vencimiento y la borra", () => {
    const { ed, reloj, v, textos } = editor(celdas("2"));
    ed.presionarPulsador("s1", true);
    reloj.avanzar(500);
    ed.pausarSimulacion();
    expect([textos(), ed.refrescandoCuenta, reloj.pendientes]).toEqual([["2 s"], false, 0]);
    v.cuadros = 0;
    reloj.avanzar(5000);
    expect([textos(), v.cuadros]).toEqual([["2 s"], 0]);
    ed.pasoSimulacion();
    expect([textos(), ed.simulacion!.sim.tiempo]).toEqual([[], 2000]);
  });

  it("salir de Simular borra la cuenta y su turno", () => {
    const { ed, reloj, textos } = editor(celdas("2"));
    ed.presionarPulsador("s1", true);
    reloj.avanzar(300);
    ed.salirSimulacion();
    expect([textos(), ed.refrescandoCuenta, reloj.pendientes]).toEqual([[], false, 0]);
  });

  it("tres KT: un solo turno de refresco (más el del vencimiento)", () => {
    const { ed, reloj, textos } = editor(celdas("3", 3));
    ed.presionarPulsador("s1", true);
    reloj.avanzar(30);
    ed.presionarPulsador("s2", true);
    reloj.avanzar(30);
    ed.presionarPulsador("s3", true);
    expect([textos(), reloj.pendientes]).toEqual([["3 s", "3 s", "3 s"], 2]);
    reloj.avanzar(1000);
    expect([textos(), reloj.pendientes]).toEqual([["2 s", "2 s", "2 s"], 2]);
  });

  it("cortar la cuenta (soltar S1) borra el texto y pide el cuadro en el mismo turno", () => {
    const { ed, reloj, v, textos } = editor(celdas("2"));
    ed.presionarPulsador("s1");
    reloj.avanzar(400);
    v.cuadros = 0;
    ed.soltarSimulacion();
    expect([textos(), v.cuadros > 0, ed.refrescandoCuenta, reloj.pendientes]).toEqual([[], true, false, 0]);
  });

  it("ventana oculta: sin turnos de refresco (solo el del vencimiento); al verse, uno", () => {
    const { ed, reloj, v, textos } = editor(celdas("3"));
    let oculta = true;
    ed.ventanaOculta = () => oculta;
    ed.presionarPulsador("s1", true);
    expect([ed.refrescandoCuenta, reloj.pendientes]).toEqual([false, 1]);
    v.cuadros = 0;
    reloj.avanzar(1000);
    expect(v.cuadros).toBe(0);
    oculta = false;
    ed.despertarSimulacion();
    reloj.avanzar(0);
    expect([textos(), ed.refrescandoCuenta]).toEqual([["2 s"], true]);
  });

  it("el KT en otra hoja (ajuste 1): sin turnos de refresco ni texto, solo el del vencimiento", () => {
    const doc = documentoNuevo();
    doc.hojas[0] = armar([["l0", "fuente.fase", "L"], ["n0", "fuente.neutro", "N"], ["x", "senalizacion.lampara", "H9"]], [["l0:L", "x:X1"], ["x:X2", "n0:N"]]);
    doc.hojas.push({ ...celdas("3"), nombre: "Hoja 2" });
    const da = new DocumentoAbierto(doc);
    const reloj = new RelojSimulado();
    const ed = da.editor;
    ed.relojParpadeo = { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
    let cuadros = 0;
    ed.vista = { invalidarRegion: () => cuadros++, invalidar: () => cuadros++ };
    expect(ed.entrarSimulacion()).toBeNull();
    // El S1 está en la hoja 2: se aprieta por la sesión, que es de todo el documento.
    ed.simulacion!.presionar("s1", true);
    ed.despertarSimulacion();
    expect([ed.textosCuenta(), ed.refrescandoCuenta, reloj.pendientes]).toEqual([[], false, 1]);
    cuadros = 0;
    reloj.avanzar(1500);
    expect(cuadros).toBe(0);
    // En la hoja 2 sí: al llegar su reloj, la cuenta se refresca.
    expect(da.elegir(1)).toBe(true);
    const ed2 = da.editor;
    ed2.vista = { invalidarRegion: () => {}, invalidar: () => {} };
    ed2.relojParpadeo = ed.relojParpadeo ?? { ahora: () => reloj.ahora(), programar: (f, ms) => reloj.programar(f, ms), cancelar: (t) => reloj.cancelar(t), sinAnimaciones: () => true };
    expect([ed2.textosCuenta().map((c) => c.texto), ed2.refrescandoCuenta]).toEqual([["2 s"], true]);
  });

  it("el refresco solo lee: el motor da lo mismo visible que oculto", () => {
    const correr = (oculta: boolean) => {
      const { ed, reloj } = editor(celdas("0,5", 3, "desconexion"));
      ed.ventanaOculta = () => oculta;
      const fotos: unknown[] = [];
      ed.presionarPulsador("s1", true);
      reloj.avanzar(123);
      ed.presionarPulsador("s2");
      reloj.avanzar(77);
      ed.soltarSimulacion();
      ed.presionarPulsador("s1", true);
      for (let i = 0; i < 12; i++) {
        reloj.avanzar(97);
        const s = ed.simulacion!.sim;
        fotos.push([s.tiempo, [...s.salidas], [...s.vencen]]);
      }
      return fotos;
    };
    expect(correr(false)).toEqual(correr(true));
  });
});
