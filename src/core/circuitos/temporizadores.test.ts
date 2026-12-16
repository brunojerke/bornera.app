// El circuito de los temporizadores (§0 de docs/plan-fase-temporizadores.md;
// C1 de la fase, docs/plan-C1-temporizadores.md): se arma con W, abre sin
// avisos y simula como pide el §0, con los tiempos de la prueba a mano (b).
// La falta de fase (ajuste 5 de C1) va sobre una copia de la hoja sin el
// cable de L3: en estrella (KT1 de 20 s) y mientras KT1 pasa a triángulo.
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../io";
import { validarHoja } from "../model/cables";
import type { Hoja } from "../model/documento";
import { validar } from "../model/validaciones";
import { avanzar, entrarSimulacion, proximo, pulsar, soltar, textoAvisoSim, type Simulacion } from "../sim/motor";
import { compararRedes } from "./compararRedes";
import { temporizadores } from "./temporizadores";

const { comp } = temporizadores();

function entrar(hoja: Hoja = temporizadores().doc.hojas[0]!): Simulacion {
  const e = entrarSimulacion(hoja);
  if (!e.ok) throw new Error(`No entra: ${JSON.stringify(e.errores)}`);
  return e.sim;
}

/** Con tensión la bobina de etiqueta `etiqueta` (KM o KT). */
function bobina(s: Simulacion, etiqueta: string): boolean {
  const i = s.netlist.bobinas.findIndex((b) => b.etiqueta === etiqueta);
  if (i < 0) throw new Error(`Sin bobina ${etiqueta}`);
  return s.tension[i]!;
}

/** Encendida la lámpara H1. */
function h1(s: Simulacion): boolean {
  const k = s.netlist.cargas.findIndex((c) => c.comp === comp.h1);
  if (k < 0) throw new Error("Sin H1");
  return s.encendidas[k]!;
}

/** Las bobinas, H1 y el giro de M1. */
const foto = (s: Simulacion) => ({
  km1: bobina(s, "KM1"),
  km2: bobina(s, "KM2"),
  km3: bobina(s, "KM3"),
  kt1: bobina(s, "KT1"),
  kt2: bobina(s, "KT2"),
  h1: h1(s),
  m1: s.giros[0],
});
/** Los avisos de la última operación. */
const avisos = (s: Simulacion) => s.nuevos.map(textoAvisoSim);
/** El estado de una protección: "cerrada", "abierta" o "disparada". */
const estado = (s: Simulacion, id: string) => s.protecciones.get(id) ?? "cerrada";

const REPOSO = { km1: false, km2: false, km3: false, kt1: false, kt2: false, h1: false, m1: 0 };
const ESTRELLA = { km1: true, km2: false, km3: true, kt1: true, kt2: true, h1: true, m1: 1 };
const TRIANGULO = { ...ESTRELLA, km2: true, km3: false };

/** Apretar y soltar un pulsador en el mismo ms. */
const clic = (s: Simulacion, id: string) => soltar(pulsar(s, id), id);

/** Una copia de la hoja sin el cable de L3 de la trifásica a Q1 y, si se da, con otro tiempo en KT1 (s). */
function sinL3(tiempoKT1?: string): Hoja {
  const hoja: Hoja = JSON.parse(JSON.stringify(temporizadores().doc.hojas[0]!));
  const antes = hoja.cables.length;
  hoja.cables = hoja.cables.filter((w) => ![w.desde, w.hasta].some((e) => e.tipo === "borne" && e.comp === comp.trifasica && e.borne === "L3"));
  if (hoja.cables.length !== antes - 1) throw new Error("Se esperaba un cable en L3.");
  if (tiempoKT1 !== undefined) hoja.componentes.find((c) => c.id === comp.kt1Bobina)!.params.tiempo = tiempoKT1;
  return hoja;
}

describe("temporizadores: armado", () => {
  it("se arma con W; solo avisa R7 (el 16 de KT2, sin usar) y la hoja es válida", () => {
    const hoja = temporizadores().doc.hojas[0]!;
    expect(validar(hoja)).toEqual([{ regla: "R7", severidad: "aviso", id: comp.kt2Contacto, borne: "16" }]);
    expect(validarHoja(hoja)).toEqual([]);
    expect(hoja.componentes).toHaveLength(28);
  });

  it("los dos KT llevan el tiempo de colocar, 5 s", () => {
    const hoja = temporizadores().doc.hojas[0]!;
    const tiempo = (id: string) => hoja.componentes.find((c) => c.id === id)!.params.tiempo;
    expect([tiempo(comp.kt1Bobina), tiempo(comp.kt2Bobina)]).toEqual(["5", "5"]);
  });

  it("guardar y abrir: el mismo documento, sin avisos; compararRedes contra sí misma, 0", () => {
    const { doc } = temporizadores();
    const r = deserializar(serializar(doc));
    if (!r.ok) throw new Error("No abre");
    expect(r.avisos).toEqual([]);
    expect(r.documento).toEqual(doc);
    expect(compararRedes(r.documento, temporizadores().doc)).toEqual([]);
  });
});

describe("temporizadores: Simular la base (pasos 2 y 3 de la prueba a mano)", () => {
  it("al entrar, todo quieto: sin avisos ni cuentas", () => {
    const s = entrar();
    expect([foto(s), avisos(s), s.detenida, proximo(s)]).toEqual([REPOSO, [], null, null]);
  });

  it("S1: arranca en estrella con H1; a los 5 s (no a los 4,999) KT1 pasa a triángulo", () => {
    let s = clic(entrar(), comp.s1);
    expect([foto(s), avisos(s), proximo(s)]).toEqual([ESTRELLA, [], 5000]);
    s = avanzar(s, 4999);
    expect(foto(s)).toEqual(ESTRELLA);
    s = avanzar(s, 5000);
    expect([foto(s), s.vencidos.length, avisos(s), proximo(s)]).toEqual([TRIANGULO, 1, [], null]);
  });

  it("S0: cae todo menos H1, que se apaga 5 s después (KT2 a la desconexión)", () => {
    let s = avanzar(clic(entrar(), comp.s1), 20_000);
    s = clic(s, comp.s0);
    expect([foto(s), proximo(s)]).toEqual([{ ...REPOSO, h1: true }, 25_000]);
    s = avanzar(s, 24_999);
    expect(h1(s)).toBe(true);
    s = avanzar(s, 25_000);
    expect([foto(s), proximo(s)]).toEqual([REPOSO, null]);
  });
});

describe("temporizadores: falta de fase con M1 de 6 bornes (paso 6; ajuste 5 de C1)", () => {
  it("en estrella (KT1 de 20 s): cuenta 10 s y dispara F1, no Q1; cae KM1 y KT1 no llega a vencer", () => {
    let s = pulsar(entrar(sinL3("20")), comp.s1);
    expect(avisos(s)).toEqual(["Falta de fase en M1: dispara en 10 s"]);
    s = soltar(s, comp.s1);
    expect([foto(s), avisos(s), s.vencenFalta, proximo(s)]).toEqual([{ ...ESTRELLA, m1: 0 }, [], [10_000], 10_000]);
    s = avanzar(s, 9999);
    expect([foto(s).km3, estado(s, comp.f1)]).toEqual([true, "cerrada"]);
    s = avanzar(s, 10_000);
    expect([estado(s, comp.f1), estado(s, comp.q1), s.vencidos, avisos(s)]).toEqual(["disparada", "cerrada", [], ["F1 disparó: falta de fase en M1"]]);
    // H1 cuelga del 95-96 de F1: se apaga en el acto, aunque KT2 siga contando sus 5 s.
    expect([foto(s), proximo(s)]).toEqual([REPOSO, 15_000]);
  });

  it("al pasar a triángulo la cuenta sigue (no arranca de cero): dispara F1 a los 10 s, en triángulo", () => {
    let s = clic(entrar(sinL3()), comp.s1);
    expect([s.vencenFalta, proximo(s)]).toEqual([[10_000], 5000]);
    s = avanzar(s, 5000);
    expect([foto(s), s.faltas, s.vencenFalta, avisos(s), proximo(s)]).toEqual([{ ...TRIANGULO, m1: 0 }, [true], [10_000], [], 10_000]);
    s = avanzar(s, 9999);
    expect([foto(s).km2, estado(s, comp.f1)]).toEqual([true, "cerrada"]);
    s = avanzar(s, 10_000);
    expect([estado(s, comp.f1), estado(s, comp.q1), avisos(s), foto(s)]).toEqual(["disparada", "cerrada", ["F1 disparó: falta de fase en M1"], REPOSO]);
  });
});
