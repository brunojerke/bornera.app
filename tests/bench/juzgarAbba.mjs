// El juicio de un ABBA de «Probar la fase Interfaz» con las filas de D4 A de C1
// de la fase Dibujo y documentación, fijadas antes de medir
// (docs/plan-C1-dibujo.md §2). Sin Node: el comando es juzgar-abba.mjs.
//  - Contra B (A ≤ B + máx(1 ms, 10 %), lentos ±1): B1, B2 y B4 (1.º), B5, B7,
//    B10, B12, B13, B15 (frías), B16, S1 a S4 y S12 (mediana de 5, D1 A).
//  - Solo tope, en A: B3, B6, B8, B9, B11, B14, F1 a F3, P1, S1 a S14, S12 ≤
//    1,5 × S6 y, si está, la escena G. Un pico aislado («repetir») no pasa.
// Las líneas «No regresión S6…S11» de probar-webview2.mjs informan: decide esto.
// S1 y S4, que ahí informan, acá deciden.

import * as M from "./compararB.mjs";

const CONTRA_B = ["B1", "B2", "B4", "B5", "B7", "B10", "B12", "B13", "B16"];
/** De estas, el 2.º número informa. */
const SOLO_1 = ["B1", "B2", "B4"];
const TOPE_TEXTO = ["B3", "B6", "B8", "B9", "B11", "B14"];
/** B15 caliente sin G antes (docs/plan-banco.md, aj. 3): tope, ms. */
export const TOPE_B15_CALIENTE = 7.5;
/** Una apertura cuenta para B15 caliente si B1 1.º caliente es menor (ms), y hacen falta estas de A. */
export const B1_RAPIDA = 56;
export const APERTURAS_B15 = 4;

/** @typedef {{ exe: string, textos: string[], textosG?: string[] }} Apertura */
/** @typedef {{ id: string, que: string, pasa: boolean, detalle: string }} FilaAbba */

const n = (/** @type {unknown} */ x) => (typeof x === "number" ? x.toFixed(2).replace(".", ",") : String(x));

/** La celda «Resultado» de una fila del texto de «Copiar». */
const resultado = (/** @type {string} */ t, /** @type {string} */ id) =>
  t.split(/\r?\n/).find((l) => l.startsWith(`| ${id} |`))?.replace(/\\\|/g, "").split("|")[6]?.trim();

/**
 * @param {readonly Apertura[]} aperturas
 * @returns {{ contraB: FilaAbba[], tope: FilaAbba[], informan: string[], fallan: string[], pasa: boolean }}
 */
export function juzgarAbba(aperturas) {
  const de = (/** @type {string} */ exe, /** @type {boolean} */ frias) => aperturas.filter((a) => a.exe === exe).flatMap((a) => (frias ? a.textos.slice(0, 1) : a.textos.slice(1)));
  const [A, B, frA, frB] = [de("A", false), de("B", false), de("A", true), de("B", true)];
  /** @type {FilaAbba[]} */
  const contraB = [];
  /** @type {FilaAbba[]} */
  const tope = [];
  const compara = (/** @type {string} */ id, /** @type {string} */ que, /** @type {boolean} */ pasa, /** @type {unknown} */ b, /** @type {unknown} */ a) =>
    contraB.push({ id, que, pasa, detalle: `B ${n(b)} · A ${n(a)}` + (typeof b === "number" && que !== "lentos" ? ` · límite ${n(M.conMargen(b))}` : "") });
  for (const f of M.compararB(B, A, ["B15"]).filas) {
    if (CONTRA_B.includes(f.id) && f.juicio !== null && !(SOLO_1.includes(f.id) && f.nombre === "2.º")) compara(f.id, f.nombre, f.juicio !== "sube" && f.juicio !== "distinto", f.base, f.head);
  }
  for (const f of M.juzgarB15(frB, frA).filas) if (f.juicio !== null) compara("B15", f.nombre, f.juicio !== "sube", f.base, f.head);
  // Sin «solo tope»: S1 y S4 también deciden.
  for (const f of M.noRegresionS(B, A, []).filas) if (/^S[1-4]$/.test(f.id)) compara(f.id, f.nombre, f.pasa, f.base, f.head);
  for (const f of M.noRegresionS12(B, A).filas) compara(f.id, f.nombre, f.pasa, f.base, f.head);

  const fila = (/** @type {string} */ id, /** @type {string} */ que, /** @type {boolean} */ pasa, /** @type {string} */ detalle) => tope.push({ id, que, pasa, detalle });
  for (const id of TOPE_TEXTO) {
    const mal = A.filter((t) => resultado(t, id) === "no pasa").length;
    fila(id, "el tope de su fila", mal * 2 <= A.length, `${mal} de ${A.length} no pasan`);
  }
  for (const f of M.juzgarF(frA, A).filas) fila(f.id, "máx.", f.pasa, `${n(Math.max(...f.deciden))} ≤ ${f.tope}`);
  for (const f of [...M.juzgarS([], A).filas, ...M.juzgarS11b([], A).filas]) fila(f.id, f.nombre, f.pasa, `${n(f.mediana)} (máx. ${n(f.maximo)}) ≤ ${n(f.tope)}`);
  for (const g of [M.juzgarS6([], A), M.juzgarP1([], A), M.juzgarS7S8([], A), M.juzgarS9([], A), M.juzgarS10([], A), M.juzgarS11a([], A), M.juzgarS12([], A)]) {
    for (const f of g.filas) fila(f.id, f.nombre, f.estado === "pasa", `${n(f.mediana)} (máx. ${n(f.maximo)}) ≤ ${n(f.tope)}${f.estado === "repetir" ? " · pico aislado" : ""}`);
  }
  const s = M.s12ContraS6(A);
  fila("S12", "≤ 1,5 × S6", s.pasa, `${n(s.s12)} ≤ ${n(s.limite)}`);
  const r = M.juzgarS13([], A);
  fila("S13", "mediana", r.reglas.pasa, `${n(r.reglas.mediana)} ≤ ${r.reglas.tope}`);
  fila("S14", "máx.", r.estado.pasa, `${r.estado.maximo} ≤ ${r.estado.tope}`);
  const G = aperturas.filter((a) => a.exe === "A").flatMap((a) => (a.textosG ?? []).slice(-1));
  if (G.length > 0) for (const f of M.juzgarG(G).filas) fila(f.id, "con − sin", f.pasa, `con ${n(f.con)} · sin ${n(f.sin)} · diferencia ${n(f.diferencia)} ≤ ${n(f.limite)}${f.tope === null ? "" : ` · tope ${n(f.tope)}`}`);

  const informan = [];
  const s3 = contraB.find((f) => f.id === "S3");
  informan.push(`S3, siempre (ajuste 2): ${s3?.detalle ?? "sin dato"}`);
  const celda = (/** @type {string | undefined} */ t, /** @type {string} */ id, /** @type {string} */ nombre) => {
    const v = t === undefined ? undefined : M.metricas(M.filasB(t).get(id) ?? "").find((x) => x.nombre === nombre)?.valor;
    if (typeof v !== "number") throw new Error(`Falta ${id} ${nombre} en una caliente.`);
    return v;
  };
  // Solo las aperturas de A (ajuste 5): 3 bloques son 6.
  const abiertas = aperturas.filter((a) => a.exe === "A").map((a) => ({ b1: celda(a.textos[1], "B1", "1.º"), b15: celda(a.textos[1], "B15", "máx.") }));
  const rapidas = abiertas.filter((x) => x.b1 < B1_RAPIDA);
  const med = M.mediana(rapidas.map((x) => x.b15));
  const cuenta = `cuentan ${rapidas.length} de ${abiertas.length} aperturas de A (${abiertas.map((x) => `B1 ${n(x.b1)} → ${n(x.b15)}`).join(" · ")})`;
  if (rapidas.length >= APERTURAS_B15) fila("B15", "caliente, sin G antes", med <= TOPE_B15_CALIENTE, `${n(med)} ≤ ${n(TOPE_B15_CALIENTE)}; ${cuenta}`);
  else informan.push(`B15 caliente: sin dato, informa ${rapidas.length ? n(med) : "—"}; ${cuenta}`);

  const fallan = [...new Set([...contraB, ...tope].filter((f) => !f.pasa).map((f) => `${f.id} ${f.que}`))];
  return { contraB, tope, informan, fallan, pasa: fallan.length === 0 };
}
