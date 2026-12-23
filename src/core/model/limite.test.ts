// El límite de la grilla para símbolos y cables (docs/plan-limite-grilla.md):
// cada comando en 10 000 (vale) y en 10 001 (no) por los cuatro lados, los
// recorridos contra el borde, los archivos de antes con un borne afuera, y que
// un rechazo no toque nada: ni las hojas, ni los contadores, ni el historial.

import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../io";
import { bornesColocados, buscarSimbolo, type Rotacion } from "../symbols";
import { Borrar, cablear, Cablear, CambiarExtremo, colocar, Colocar, Espejar, MENSAJE_BORRAR_FUERA, Mover, RechazoBorrar, Rotar, type Comando } from "./comandos";
import { colocarDibujo } from "./comandosDibujo";
import { crearDocumento, RANGO_GRILLA as R, type Cable, type Componente, type Documento, type Extremo, type Hoja } from "./documento";
import { Historial } from "./historial";
import { conflictoCable, conflictoComponente, LimiteGrupo, MENSAJE_CABLE_FUERA, MENSAJE_SIMBOLO_FUERA } from "./limite";
import { Pegar, pegar, problemasPegado, recortar } from "./portapapeles";
import { planearReconexion } from "./reconectar";
import { rutas } from "./ruteo";
import { entornoLineal, planearSinAtajoParaTests, planearTransformacion, transformacionGrupo } from "./seguir";
import { consultaHoja, prepararCable } from "./trazado";

const BOBINA = "contactor.bobina";
/** Los bornes de una bobina derecha están a 2 del centro, arriba (A1) y abajo (A2). */
const datos = (x: number, y: number, rot: Rotacion = 0, espejado = false, tipo = BOBINA): Omit<Componente, "id"> => ({ tipo, x, y, rot, espejado, etiqueta: "", params: {} });
const libre = (x: number, y: number): Extremo => ({ tipo: "libre", x, y });
const borne = (comp: string, b: string) => ({ tipo: "borne", comp, borne: b }) as const;
const h0 = (d: Documento): Hoja => d.hojas[0]!;
const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function abre(doc: Documento): void {
  const r = deserializar(serializar(doc));
  if (!r.ok) throw new Error(`el lector no lo abre: ${JSON.stringify(r.errores)}`);
}

/** Un documento con esos componentes (c1, c2…) y cables (w1, w2…), puestos a mano como los trae un archivo. */
function armar(comps: Omit<Componente, "id">[] = [], cables: Omit<Cable, "id">[] = []): Documento {
  const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-23" });
  h0(doc).componentes = comps.map((c, i) => ({ id: `c${i + 1}`, ...c }));
  h0(doc).cables = cables.map((w, i) => ({ id: `w${i + 1}`, ...w }));
  // El contador es el próximo id.
  doc.contadores = { c: comps.length + 1, w: cables.length + 1 };
  abre(doc);
  return doc;
}

/** Vale: el lector lo abre después de hacer y de rehacer, y deshacer vuelve a lo de antes. */
function vale(doc: Documento, hacer: () => Comando): void {
  const h = new Historial(doc);
  const antes = JSON.stringify(doc.hojas);
  h.ejecutar(hacer());
  const despues = JSON.stringify(doc.hojas);
  abre(doc);
  h.deshacer();
  expect(JSON.stringify(doc.hojas)).toBe(antes);
  h.rehacer();
  expect(JSON.stringify(doc.hojas)).toBe(despues);
  abre(doc);
}

/** Tira con ese texto y todo queda igual: hojas, contadores e historial. */
function rechaza(doc: Documento, hacer: () => Comando, motivo: string): void {
  const h = new Historial(doc);
  const antes = JSON.stringify(doc);
  expect(() => h.ejecutar(hacer())).toThrow(motivo);
  expect(JSON.stringify(doc)).toBe(antes);
  expect(h.puedeDeshacer).toBe(false);
}

/** Los cuatro lados: hacia dónde, y cuánto entra una bobina derecha (el centro, para que su punto más afuera quede en `v`). */
const LADOS = [
  { lado: "derecha", ux: 1, uy: 0, margen: 0 },
  { lado: "izquierda", ux: -1, uy: 0, margen: 0 },
  { lado: "abajo", ux: 0, uy: 1, margen: 2 },
  { lado: "arriba", ux: 0, uy: -1, margen: 2 },
] as const;

describe("la regla", () => {
  it.each(LADOS)("$lado: vale con el punto más afuera en 10 000 y no en 10 001, derecha, girada y espejada", ({ ux, uy }) => {
    for (const tipo of [BOBINA, "fuente.trifasica_n", "pulsador.na"]) {
      const def = buscarSimbolo(tipo)!;
      for (const rot of [0, 90, 180, 270] as const)
        for (const espejado of [false, true]) {
          const puntos = [{ x: 0, y: 0 }, ...bornesColocados(def.bornes, 0, 0, { rotacion: rot, espejado })];
          const margen = Math.max(...puntos.map((p) => p.x * ux + p.y * uy));
          const en = (v: number) => conflictoComponente({ ...datos(ux * (v - margen), uy * (v - margen), rot, espejado, tipo), id: "c1" });
          expect(en(R)).toBeNull();
          expect(en(R + 1)).toMatchObject({ mensaje: MENSAJE_SIMBOLO_FUERA, clave: "fuera|simbolo:c1" });
        }
    }
  });

  it("de un cable cuenta lo que se guarda: libres, T y codos, no los bornes", () => {
    const w = (desde: Extremo, hasta: Extremo, codos: [number, number][] = []) => ({ desde, hasta, codos });
    const t = (x: number, y: number): Extremo => ({ tipo: "cable", cable: "w9", x, y });
    for (const { ux, uy } of LADOS) {
      const p = (v: number): [number, number] => [ux * v, uy * v];
      for (const [v, bien] of [[R, true], [R + 1, false]] as const) {
        for (const cable of [w(libre(...p(v)), libre(0, 0)), w(libre(0, 0), libre(...p(v))), w(t(...p(v)), libre(0, 0)), w(borne("c1", "A2"), borne("c2", "A2"), [p(v)])]) {
          expect(conflictoCable(cable) === null).toBe(bien);
        }
      }
      expect(conflictoCable(w(libre(0, 0), borne("c1", "A1")), ...p(R))).toBeNull();
      expect(conflictoCable(w(libre(0, 0), borne("c1", "A1")), ...p(R + 1))).toMatchObject({ mensaje: MENSAJE_CABLE_FUERA, clave: "fuera|cable:nuevo" });
    }
  });

  it("L2: un borne viejo afuera no puede quedar más afuera, borne por borne y lado por lado", () => {
    const v: Componente = { ...datos(0, R), id: "c1" }; // A2 en 10 002
    const en = (x: number, y: number, rot: Rotacion = 0) => conflictoComponente({ ...v, x, y, rot }, v);
    expect(conflictoComponente(v)).not.toBeNull();
    for (const [x, y] of [[0, R], [50, R], [-50, R], [0, R - 1], [0, R - 2], [0, 0]] as const) expect(en(x, y)).toBeNull();
    // La posición, siempre adentro.
    expect(en(0, R + 1)).toMatchObject({ x: 0, y: R + 1 });
    // Girada 180°, el que se sale es A1, que antes estaba adentro.
    expect(en(0, R, 180)).toMatchObject({ x: 0, y: R + 2 });
    // Girada 90° no se sale ninguno.
    expect(en(0, R, 90)).toBeNull();
    // Otro lado: abajo se salía 2; a la derecha, nada.
    expect(en(R, R, 90)).not.toBeNull();
  });

  it("la caja del grupo usa solo los puntos que limitan, no el cuerpo (aj. 2)", () => {
    const g = (c: Omit<Componente, "id">) => new LimiteGrupo([{ ...c, id: "c1" }], []);
    const mover = (dx: number, dy: number) => transformacionGrupo({ tipo: "mover", dx, dy }, null);
    // El cuerpo de la bobina sobresale a los costados de sus bornes; no cuenta.
    expect(buscarSimbolo(BOBINA)!.tamano.ancho).toBeGreaterThan(0);
    for (const { ux, uy, margen } of LADOS) {
      expect(g(datos(0, 0)).conflictos(mover(ux * (R - margen), uy * (R - margen)))).toEqual([]);
      expect(g(datos(0, 0)).conflictos(mover(ux * (R - margen + 1), uy * (R - margen + 1)))).toHaveLength(1);
    }
  });
});

describe("cada comando por los cuatro lados: 10 000 vale y 10 001 no", () => {
  it.each(LADOS)("$lado: colocar", ({ ux, uy, margen }) => {
    const en = (v: number) => datos(ux * (v - margen), uy * (v - margen));
    const justo = armar();
    vale(justo, () => colocar(justo, en(R)));
    const doc = armar();
    rechaza(doc, () => colocar(doc, en(R + 1)), MENSAJE_SIMBOLO_FUERA);
    rechaza(doc, () => new Colocar({ ...en(R + 1), id: "c1" }), MENSAJE_SIMBOLO_FUERA);
  });

  it.each(LADOS)("$lado: mover un símbolo, un cable suelto y los dos con un dibujo", ({ ux, uy, margen }) => {
    const hacer = () => armar([datos(0, 0)], [{ desde: libre(-10 * uy, -10 * ux), hasta: libre(-10 * uy - 5 * uy, -10 * ux - 5 * ux), codos: [] }]);
    const mover = (ids: string[], v: number) => () => new Mover(ids, ux * v, uy * v);
    vale(hacer(), mover(["c1"], R - margen));
    rechaza(hacer(), mover(["c1"], R - margen + 1), `No se puede mover acá: un símbolo quedaría fuera de la grilla.`);
    vale(hacer(), mover(["w1"], R));
    rechaza(hacer(), mover(["w1"], R + 1), `No se puede mover acá: un cable quedaría fuera de la grilla.`);
    const conDibujo = () => {
      const doc = hacer();
      colocarDibujo(doc, { tipo: "linea", x1: 0, y1: 0, x2: 4, y2: 4, trazo: "continuo" }).aplicar(doc);
      return doc;
    };
    // Los tres a la vez; el dibujo llega a 4 hacia la derecha y hacia abajo.
    const tope = R - Math.max(margen, ux + uy > 0 ? 4 : 0);
    vale(conDibujo(), mover(["c1", "w1", "d1"], tope));
    rechaza(conDibujo(), mover(["c1", "w1", "d1"], tope + 1), "fuera de la grilla");
    rechaza(conDibujo(), mover(["c1", "w1", "d1"], R - margen + 1 + 4), "No se puede mover acá: un símbolo quedaría fuera de la grilla.");
  });

  it("girar y espejar un grupo contra el borde", () => {
    // Una fila ancha pegada abajo: al girar sobre el centro queda alta.
    const fila = (y: number) => armar([datos(0, y), datos(40, y)]);
    for (const s of [90, -90] as const) {
      vale(fila(R - 20), () => new Rotar(["c1", "c2"], s));
      rechaza(fila(R - 19), () => new Rotar(["c1", "c2"], s), "No se puede girar: un símbolo quedaría fuera de la grilla.");
    }
    // Una sola, en su lugar: girada, sus bornes van a los costados.
    vale(armar([datos(R - 2, 0)]), () => new Rotar(["c1"], 90));
    rechaza(armar([datos(R - 1, 0)]), () => new Rotar(["c1"], 90), "No se puede girar: un símbolo quedaría fuera de la grilla.");
    // Espejar deja los centros en la misma caja, y los bornes de un símbolo asimétrico cambian de lado.
    vale(armar([datos(R, 0), datos(R - 30, 30)]), () => new Espejar(["c1", "c2"]));
    const def = buscarSimbolo("fuente.trifasica_n")!;
    const xs = def.bornes.map((b) => b.x);
    const [min, max] = [Math.min(0, ...xs), Math.max(0, ...xs)];
    const y = 0;
    if (-min !== max) {
      const justo = armar([datos(R - max, y, 0, false, def.tipo)]);
      if (-min > max) rechaza(justo, () => new Espejar(["c1"]), "No se puede espejar: un símbolo quedaría fuera de la grilla.");
      else vale(justo, () => new Espejar(["c1"]));
    }
  });

  it.each(LADOS)("$lado: cablear, un extremo libre, un codo y una T", ({ ux, uy }) => {
    const p = (v: number, k = 0): [number, number] => [ux * v + k * uy, uy * v + k * ux];
    for (const v of [R, R + 1]) {
      const casos: Omit<Cable, "id">[] = [
        { desde: libre(...p(v)), hasta: libre(...p(v - 5)), codos: [] },
        { desde: libre(...p(v - 5)), hasta: libre(...p(v)), codos: [] },
        { desde: libre(...p(v - 5)), hasta: libre(...p(v - 5, 9)), codos: [p(v), p(v, 9)] },
      ];
      for (const w of casos) {
        const doc = armar();
        if (v === R) vale(doc, () => cablear(doc, w));
        else {
          rechaza(doc, () => cablear(doc, w), MENSAJE_CABLE_FUERA);
          rechaza(doc, () => new Cablear({ ...w, id: "w1" }), MENSAJE_CABLE_FUERA);
          // La previa de W dice lo mismo.
          expect(prepararCable({ componentes: new Map(), cables: new Map() }, consultaHoja(h0(doc)), w)).toMatchObject({ fuera: true, problemas: [{ mensaje: MENSAJE_CABLE_FUERA }] });
        }
      }
    }
    // Una T en el límite, sobre un cable que va por el borde.
    const doc = armar([], [{ desde: libre(...p(R, -20)), hasta: libre(...p(R, 20)), codos: [] }]);
    vale(doc, () => cablear(doc, { desde: { tipo: "cable", cable: "w1", x: p(R)[0], y: p(R)[1] }, hasta: libre(...p(R - 5)), codos: [] }));
  });

  it.each(LADOS)("$lado: pegar, con la previa que marca lo mismo", ({ ux, uy, margen }) => {
    const doc = armar([datos(0, 0), datos(40, 40)], [{ desde: borne("c1", "A1"), hasta: borne("c2", "A1"), codos: [[0, -6], [40, -6]] }]);
    const solo = recortar(h0(doc), ["c1"]);
    const d = (v: number) => [ux * v, uy * v] as const;
    const previa = (r: typeof solo, v: number) => problemasPegado(r, ...d(v), consultaHoja(h0(doc)), doc.contadores);
    expect(previa(solo, R - margen)).toEqual([]);
    const pegable = copia(doc);
    vale(pegable, () => pegar(pegable, solo, ...d(R - margen)));
    const otro = armar([datos(0, 0)]);
    expect(previa(solo, R - margen + 1)).toMatchObject([{ mensaje: MENSAJE_SIMBOLO_FUERA }]);
    rechaza(otro, () => pegar(otro, recortar(h0(otro), ["c1"]), ...d(R - margen + 1)), MENSAJE_SIMBOLO_FUERA);
    // Con el cable: arriba, el codo se sale antes que el símbolo.
    const todo = recortar(h0(doc), ["c1", "c2"]);
    expect(todo.cables).toHaveLength(1);
    if (uy === -1) {
      expect(previa(todo, R - 5)).toMatchObject([{ mensaje: MENSAJE_CABLE_FUERA }]);
      rechaza(doc, () => pegar(doc, todo, ...d(R - 5)), MENSAJE_CABLE_FUERA);
    }
    // Armado a mano, el comando también lo frena.
    expect(() => new Pegar({ componentes: [{ ...datos(...d(R - margen + 1)), id: "c9" }], cables: [] })).toThrow(MENSAJE_SIMBOLO_FUERA);
    expect(() => new Pegar({ componentes: [], cables: [{ id: "w9", desde: libre(0, 0), hasta: libre(...d(R + 1)), codos: [] }] })).toThrow(MENSAJE_CABLE_FUERA);
  });

  it("con el atajo de la hoja entera y sin él, el mismo rechazo y los mismos conflictos", () => {
    const doc = armar([datos(0, 0), datos(20, 0)], [{ desde: borne("c1", "A2"), hasta: borne("c2", "A2"), codos: [[0, 6], [20, 6]] }]);
    const ids = ["c1", "c2", "w1"];
    for (const [dx, dy] of [[0, R - 6], [0, R - 5], [0, R - 1], [R - 20, 0], [R - 19, 0], [-R, 0], [-R - 1, 0]] as const) {
      const op = { tipo: "mover", dx, dy } as const;
      const a = planearTransformacion(h0(doc), ids, op, entornoLineal(h0(doc)));
      expect(a.rechazo).toEqual(planearSinAtajoParaTests(h0(doc), ids, op, entornoLineal(h0(doc))).rechazo);
      expect(a.rechazo === null).toBe((dy === 0 || dy === R - 6) && dx !== R - 19 && dx !== -R - 1);
    }
  });
});

describe("recorridos contra el borde (D2 B)", () => {
  /** Dos bobinas con el cable entre sus A2 a `y` del borne. */
  const par = (y: number) => armar([datos(0, y - 2), datos(20, y - 12), datos(60, y - 40)], [{ desde: borne("c1", "A2"), hasta: borne("c3", "A2"), codos: [[0, y - 20], [60, y - 20]] }]);

  it("el candidato que se sale se descarta y gana el que sigue en el orden de hoy", () => {
    const b = (x: number, y: number) => ({ x, y, preferidas: ["abajo"] as const, prohibidas: ["arriba"] as const });
    // Lo que da `rutas` no cambia: el primero pasa por 10 001.
    const lista = rutas(b(0, R), b(20, R - 10));
    expect(lista[0]!.codos).toEqual([[0, R + 1], [20, R + 1]]);
    const doc = armar([datos(0, R - 2), datos(20, R - 12)], [{ desde: borne("c1", "A2"), hasta: libre(8, R), codos: [] }]);
    const r = planearReconexion(entornoLineal(h0(doc)), "w1", "hasta", borne("c2", "A2"));
    expect(r.rechazo).toBeNull();
    expect(r.cable!.codos.every(([, y]) => y <= R)).toBe(true);
    vale(doc, () => new CambiarExtremo("w1", "hasta", borne("c2", "A2")));
  });

  it("si todos fallan por eso, el aviso es el del límite; si alguno falla por otra cosa, el de hoy (aj. 4)", () => {
    // Un archivo de antes: c2 tiene A2 en 10 002 y todo recorrido hasta ahí guarda un codo afuera.
    const viejo = armar([datos(0, R), datos(20, R)], [{ desde: borne("c1", "A2"), hasta: borne("c2", "A2"), codos: [] }]);
    rechaza(viejo, () => new Mover(["c1"], 0, -20), "No se puede mover acá: un cable quedaría fuera de la grilla.");
    // La recta pasa por el borne de otra bobina y la U se sale: manda el choque.
    const tres = armar([datos(0, R - 2), datos(20, R - 2), datos(10, R - 2)], [{ desde: borne("c1", "A2"), hasta: borne("c3", "A2"), codos: [] }]);
    const r = planearTransformacion(h0(tres), ["c3"], { tipo: "mover", dx: 30, dy: 0 }, entornoLineal(h0(tres)));
    expect(r.rechazo!.motivo).not.toContain("fuera de la grilla");
    expect(r.rechazo!.conflictos.length).toBeGreaterThan(0);
  });

  it("lejos del borde, los mismos recorridos que corridos al borde", () => {
    // La misma operación en el medio de la hoja y con todo a más de 1 del límite da lo mismo, trasladado.
    const plan = (y: number) => {
      const doc = par(y);
      return planearTransformacion(h0(doc), ["c3"], { tipo: "mover", dx: -40, dy: 5 }, entornoLineal(h0(doc))).plan.cables.map((c) => c.puntos.map((v, i) => (i % 2 === 1 ? v - y : v)));
    };
    expect(plan(R - 1)).toEqual(plan(0));
  });
});

describe("archivos de antes, con un borne afuera", () => {
  /** Dos bobinas en y = 10 000 unidas por A2, en 10 002: hoy abre. */
  const viejo = () => armar([datos(0, R), datos(20, R)], [{ desde: borne("c1", "A2"), hasta: borne("c2", "A2"), codos: [] }]);

  it("se mueven hacia adentro juntas, también de a poco y de costado; más afuera, no", () => {
    for (const [dx, dy] of [[0, -1], [0, -2], [0, -500], [300, 0], [300, -1]] as const) vale(viejo(), () => new Mover(["c1", "c2"], dx, dy));
    rechaza(viejo(), () => new Mover(["c1", "c2"], 0, 1), "No se puede mover acá: un símbolo quedaría fuera de la grilla.");
    vale(armar([datos(0, R)]), () => new Rotar(["c1"], 90));
    rechaza(armar([datos(0, R)]), () => new Rotar(["c1", "c1"], 90) && new Mover(["c1"], 0, 1), "un símbolo quedaría fuera de la grilla.");
  });

  it("borrar una dejaría un extremo en 10 002: se rechaza y dice dónde (D3 A)", () => {
    const doc = viejo();
    rechaza(doc, () => new Borrar(["c1"]), `No se puede borrar: ${MENSAJE_BORRAR_FUERA}`);
    try {
      new Borrar(["c1"]).aplicar(doc);
    } catch (e) {
      expect(e).toBeInstanceOf(RechazoBorrar);
      expect((e as RechazoBorrar).conflictos).toEqual([{ mensaje: MENSAJE_CABLE_FUERA, x: 0, y: R + 2, clave: "fuera|cable:w1" }]);
    }
    // Con el cable, o las dos, o solo el cable, sí.
    vale(viejo(), () => new Borrar(["c1", "w1"]));
    vale(viejo(), () => new Borrar(["w1"]));
    rechaza(viejo(), () => new Borrar(["c1", "c2"]), "No se puede borrar: ");
    vale(viejo(), () => new Borrar(["c1", "c2", "w1"]));
  });

  it("copiar una vieja se puede; pegarla con el borne afuera, no", () => {
    const doc = viejo();
    const r = recortar(h0(doc), ["c1"]);
    rechaza(doc, () => pegar(doc, r, 40, 0), MENSAJE_SIMBOLO_FUERA);
    vale(doc, () => pegar(doc, r, 40, -2));
  });

  it("deshacer vuelve al borne afuera sin quejarse", () => {
    const doc = viejo();
    const antes = JSON.stringify(doc.hojas);
    const h = new Historial(doc);
    h.ejecutar(new Mover(["c1", "c2"], 0, -50));
    h.ejecutar(new Borrar(["c1"]));
    h.deshacer();
    h.deshacer();
    expect(JSON.stringify(doc.hojas)).toBe(antes);
  });
});
