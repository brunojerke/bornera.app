// Relés temporizadores en las reglas y el etiquetado (T55, docs/plan-T55.md;
// ajustes 1 a 3 de Bruno). R2 es error (impide Simular) si un contacto no es
// del tipo de su bobina («sin temporizador» cuenta: un 13-14 o un 21-22 con
// un KT, un 15-16-18 con una K) o si dos 15-16-18 siguen a la misma etiqueta.
// K1 y KT1 juntos: el etiquetado, «Renumerar todo» y las referencias no los
// mezclan (KT1 no se lee como K + T1).
import { describe, expect, it } from "vitest";
import { RenumerarTodo } from "./comandos";
import { crearDocumento, hojasUnidas, type Cable, type Componente, type Hoja } from "./documento";
import { etiquetarLote, etiquetasDeTitulares, menorLibre, prefijoDe, renumerarTodo } from "./etiquetado";
import { EtiquetasDocumento } from "./etiquetasDocumento";
import { Historial } from "./historial";
import { referenciasCruzadas, textoFila } from "./referencias";
import { textoAviso, validar, type Aviso } from "./validaciones";
import { buscarSimbolo, leerTiempo, TIEMPO_INICIAL, TIEMPO_INICIAL_MS } from "../symbols";

const BOBINA_K = "contactor.bobina";
const AUX_NA = "contactor.auxiliar_na";
const AUX_NC = "contactor.auxiliar_nc";
const KT_CON = "kt.bobina_conexion";
const KT_DES = "kt.bobina_desconexion";
const C_CON = "kt.conmutado_conexion";
const C_DES = "kt.conmutado_desconexion";

function comp(id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente {
  return { id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} };
}

function hoja(...componentes: Componente[]): Hoja {
  return { nombre: "Hoja 1", componentes, cables: [] };
}

/** Los R2 de la hoja, por id: [severidad, texto]. */
function r2(h: Hoja, externas?: Parameters<typeof validar>[2]): Record<string, [string, string]> {
  const salida: Record<string, [string, string]> = {};
  for (const a of validar(h, ["R2"], externas)) salida[a.id] = [a.severidad, textoAviso(a)];
  return salida;
}

describe("R2 con temporizadores (T55, ajuste 2)", () => {
  it("cada contacto con la bobina de su tipo: nada", () => {
    expect(r2(hoja(comp("k", BOBINA_K, "K1"), comp("a", AUX_NA, "K1"), comp("b", AUX_NC, "K1")))).toEqual({});
    expect(r2(hoja(comp("t", KT_CON, "KT1"), comp("c", C_CON, "KT1")))).toEqual({});
    expect(r2(hoja(comp("t", KT_DES, "KT2"), comp("c", C_DES, "KT2")))).toEqual({});
  });

  it("un 13-14 o un 21-22 con una bobina KT: error («sin temporizador» contra un tipo)", () => {
    expect(r2(hoja(comp("t", KT_CON, "KT1"), comp("a", AUX_NA, "KT1"), comp("b", AUX_NC, "KT1")))).toEqual({
      a: ["error", "La bobina KT1 es de temporizador a la conexión y este contacto, de contactor."],
      b: ["error", "La bobina KT1 es de temporizador a la conexión y este contacto, de contactor."],
    });
    expect(r2(hoja(comp("t", KT_DES, "KT1"), comp("a", AUX_NA, "KT1")))).toEqual({
      a: ["error", "La bobina KT1 es de temporizador a la desconexión y este contacto, de contactor."],
    });
  });

  it("un 15-16-18 con una bobina de contactor, o con un KT del otro tipo: error", () => {
    expect(r2(hoja(comp("k", BOBINA_K, "K1"), comp("c", C_CON, "K1")))).toEqual({
      c: ["error", "La bobina K1 es de contactor y este contacto, de temporizador a la conexión."],
    });
    expect(r2(hoja(comp("t", KT_DES, "KT1"), comp("c", C_CON, "KT1")))).toEqual({
      c: ["error", "La bobina KT1 es de temporizador a la desconexión y este contacto, de temporizador a la conexión."],
    });
  });

  it("ajuste 3: dos 15-16-18 con la misma etiqueta KT, error en los dos (el KT tiene uno; 25-26-28 está afuera)", () => {
    const esperado = ["error", "Otro contacto 15-16-18 ya sigue a KT1: el temporizador tiene uno solo."];
    expect(r2(hoja(comp("t", KT_CON, "KT1"), comp("c1", C_CON, "KT1"), comp("c2", C_CON, "KT1")))).toEqual({ c1: esperado, c2: esperado });
    // Un 15-16-18 por KT: con dos KT, nada.
    expect(r2(hoja(comp("t1", KT_CON, "KT1"), comp("c1", C_CON, "KT1"), comp("t2", KT_CON, "KT2"), comp("c2", C_CON, "KT2")))).toEqual({});
  });

  it("sin bobina en el documento, el aviso de siempre (no error), también para el 15-16-18", () => {
    expect(r2(hoja(comp("c", C_CON, "KT1")))).toEqual({ c: ["aviso", "No hay ninguna bobina KT1 para este contacto."] });
    expect(r2(hoja(comp("c1", C_CON, "KT1"), comp("c2", C_CON, "KT1")))).toEqual({
      c1: ["aviso", "No hay ninguna bobina KT1 para este contacto."],
      c2: ["aviso", "No hay ninguna bobina KT1 para este contacto."],
    });
  });

  it("entre hojas (I4b): la bobina y el otro 15-16-18 se buscan en todo el documento, igual que en las hojas unidas", () => {
    const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-15" });
    doc.hojas = [
      hoja(comp("t1", KT_CON, "KT1"), comp("c1", C_CON, "KT1"), comp("k1", BOBINA_K, "K1")),
      { nombre: "Hoja 2", componentes: [comp("c2", C_CON, "KT1"), comp("c3", C_DES, "K1"), comp("a1", AUX_NA, "KT1")], cables: [] },
    ];
    const etiquetas = new EtiquetasDocumento(doc);
    const porHoja = { ...r2(doc.hojas[0]!, etiquetas.externas(doc.hojas[0]!)), ...r2(doc.hojas[1]!, etiquetas.externas(doc.hojas[1]!)) };
    expect(Object.fromEntries(Object.entries(porHoja).map(([id, [sev]]) => [id, sev]))).toEqual({ c1: "error", c2: "error", c3: "error", a1: "error" });
    expect(porHoja).toEqual(r2(hojasUnidas(doc)));
  });

  it("validar con R2 sola da lo mismo que filtrar el resultado completo", () => {
    const h = hoja(comp("t", KT_CON, "KT1"), comp("c1", C_CON, "KT1"), comp("c2", C_CON, "KT1"), comp("a", AUX_NA, "KT1"));
    expect(validar(h, ["R2"])).toEqual(validar(h).filter((a) => a.regla === "R2"));
  });
});

describe("R5 y R6 con KT (T55)", () => {
  const r5 = (h: Hoja) => validar(h, ["R5"]).map(textoAviso);

  it("R5: una K con nombre KT, o un KT con nombre K, avisa; cada uno con el suyo, no", () => {
    expect(r5(hoja(comp("k", BOBINA_K, "KT1")))).toEqual(["KT1 es nombre de relé temporizador y esto es una bobina de contactor."]);
    expect(r5(hoja(comp("t", KT_CON, "K1")))).toEqual(["K1 es nombre de bobina y esto es una bobina de temporizador a la conexión."]);
    expect(r5(hoja(comp("k", BOBINA_K, "K1"), comp("t", KT_CON, "KT1")))).toEqual([]);
  });

  it("R6 no mira el 15-16-18: el común en la rama de su propia bobina no avisa", () => {
    const h: Hoja = hoja(comp("t", KT_CON, "KT1"), comp("c", C_CON, "KT1"), comp("s", "pulsador.na", "S1"));
    const cable = (id: string, a: [string, string], b: [string, string]): Cable => ({ id, desde: { tipo: "borne", comp: a[0], borne: a[1] }, hasta: { tipo: "borne", comp: b[0], borne: b[1] }, codos: [] });
    h.cables.push(cable("w1", ["s", "14"], ["c", "15"]), cable("w2", ["c", "16"], ["t", "A1"]));
    expect(validar(h, ["R6"])).toEqual([]);
  });
});

describe("K1 y KT1 juntos (T55, ajuste 1)", () => {
  it("el prefijo es KT entero; el menor libre de KT junto a K1 es KT1, y el de K junto a KT1 es K1; los dos tipos comparten KT", () => {
    expect([prefijoDe(buscarSimbolo(KT_CON)), prefijoDe(buscarSimbolo(KT_DES)), prefijoDe(buscarSimbolo(BOBINA_K))]).toEqual(["KT", "KT", "K"]);
    expect(menorLibre(etiquetasDeTitulares(hoja(comp("k", BOBINA_K, "K1"))), "KT")).toBe("KT1");
    expect(menorLibre(etiquetasDeTitulares(hoja(comp("t", KT_CON, "KT1"))), "K")).toBe("K1");
    expect(menorLibre(etiquetasDeTitulares(hoja(comp("t", KT_CON, "KT1"), comp("k", BOBINA_K, "K2"))), "KT")).toBe("KT2");
  });

  it("pegar un KT1 con su 15-16-18 donde ya hay K1 y KT1: el KT pasa a KT2 y su contacto lo sigue; la K1 no choca", () => {
    const usadas = etiquetasDeTitulares(hoja(comp("k", BOBINA_K, "K1"), comp("t", KT_DES, "KT1")));
    expect(Object.fromEntries(etiquetarLote(usadas, [comp("t2", KT_CON, "KT1"), comp("c2", C_CON, "KT1"), comp("k2", BOBINA_K, "K5")]))).toEqual({ t2: "KT2", c2: "KT2" });
  });

  it("«Renumerar todo»: las K y los KT por separado, cada contacto con su bobina; deshacer exacto", () => {
    const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-15" });
    doc.hojas = [
      hoja(
        comp("t5", KT_CON, "KT5", 0, 0),
        comp("k3", BOBINA_K, "K3", 10, 0),
        comp("t2", KT_DES, "KT2", 20, 0),
        comp("k7", BOBINA_K, "K7", 30, 0),
        comp("c5", C_CON, "KT5", 0, 10),
        comp("c2", C_DES, "KT2", 20, 10),
        comp("a3", AUX_NA, "K3", 10, 10),
        comp("a7", AUX_NC, "K7", 30, 10),
      ),
    ];
    const antes = JSON.stringify(doc.hojas);
    const plan = renumerarTodo(doc.hojas);
    expect(plan.repetida).toBeNull();
    const historial = new Historial(doc);
    historial.ejecutar(new RenumerarTodo(plan.cambios));
    expect(Object.fromEntries(doc.hojas[0]!.componentes.map((c) => [c.id, c.etiqueta]))).toEqual({
      t5: "KT1",
      k3: "K1",
      t2: "KT2",
      k7: "K2",
      c5: "KT1",
      c2: "KT2",
      a3: "K1",
      a7: "K2",
    });
    expect(validar(doc.hojas[0]!, ["R2", "R4"])).toEqual([]);
    historial.deshacer();
    expect(JSON.stringify(doc.hojas)).toBe(antes);
  });

  it("referencias: K1 lista su 13-14 y KT1 su 15-16-18 («NC/NA 15-16-18»), sin mezclarse", () => {
    const h = hoja(comp("k", BOBINA_K, "K1"), comp("t", KT_CON, "KT1"), comp("a", AUX_NA, "K1", 4, 6), comp("c", C_CON, "KT1", 8, 6));
    const refs = referenciasCruzadas(h);
    expect(refs.get("k")!.map(textoFila)).toEqual(["NA 13-14 (4, 6)"]);
    expect(refs.get("t")!.map(textoFila)).toEqual(["NC/NA 15-16-18 (8, 6)"]);
  });
});

/** Para que el tipo `Aviso` con R2 de error siga compilando en los tests (T55). */
export const R2_ERROR: Aviso = { regla: "R2", severidad: "error", id: "c", etiqueta: "KT1", repetido: true };

describe("el tiempo del KT (T56, D-T56-1 A)", () => {
  it("leerTiempo: segundos con coma o punto, a ms enteros", () => {
    const casos: [string, number | null][] = [
      ["5", 5000],
      ["0,5", 500],
      ["0.5", 500],
      [" 2,5 ", 2500],
      ["0.1", 100],
      ["3600", 3_600_000],
      ["1,234", 1234],
      ["0,0004", null],
      ["0,05", null],
      ["0", null],
      ["3600,5", null],
      ["", null],
      ["abc", null],
      ["1e3", null],
      ["-1", null],
      ["5 s", null],
      [",5", null],
      ["2,", null],
      ["1.000,5", null],
    ];
    expect(casos.map(([t]) => [t, leerTiempo(t)])).toEqual(casos);
    expect(leerTiempo(TIEMPO_INICIAL)).toBe(TIEMPO_INICIAL_MS);
  });

  it("R2 avisa (no es error) un tiempo que no vale; sin tiempo o con uno bueno, nada", () => {
    const con = (id: string, tipo: string, etiqueta: string, tiempo?: string): Componente => ({ ...comp(id, tipo, etiqueta), params: tiempo === undefined ? {} : { tiempo } });
    expect(r2(hoja(con("t", KT_CON, "KT1", "0,5"), con("u", KT_DES, "KT2", "3600"), con("v", KT_CON, "KT3")))).toEqual({});
    expect(r2(hoja(con("t", KT_CON, "KT1", "abc"), con("u", KT_DES, "KT2", "0,05"), con("w", KT_CON, "", "x")))).toEqual({
      t: ["aviso", "El tiempo de KT1 («abc») no vale: va de 0,1 a 3600 s. Simula con 5 s."],
      u: ["aviso", "El tiempo de KT2 («0,05») no vale: va de 0,1 a 3600 s. Simula con 5 s."],
    });
    // La bobina de contactor no tiene tiempo: aunque traiga uno, nada.
    expect(r2(hoja(con("k", BOBINA_K, "K1", "abc")))).toEqual({});
  });
});
