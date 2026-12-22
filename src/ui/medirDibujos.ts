// Escena G en la app (T62; docs/plan-T62.md §3): G1 a G4, con y sin dibujos,
// intercalados, G5 (T65), un cuadro con y sin la previa de un trazo, G6
// (T65b), lo mismo estirando, G7 (T66), un cuadro por tecla escribiendo un
// texto, G8 (T68), un cuadro con todos los dibujos elegidos, y G9 (T69), la
// escena X con y sin el tiempo de los KT. No toca la hoja.
//
// probarInterfaz.ts lo trae con `import()`: este archivo, la escena y las filas
// no están en el JS de arranque. Como medirFase6c.ts, recibe lo que ya está
// cargado (`PartesG`) en vez de importarlo.

import type { Dibujo } from "../core/model/dibujos";
import type { Documento, Hoja, hojasUnidas } from "../core/model/documento";
import type { entrarSimulacion } from "../core/sim/motor";
import type { armarNetlist } from "../core/sim/netlist";
import { escenaDibujos } from "../editor/bancoDibujos";
import { escenaX } from "../editor/bancoTemporizadores";
import type { Editor } from "../editor/editor";
import type { FilaEvaluada } from "./fase3b";
import { CLICS_G2, filasG, IDS_G, IDS_G2, IDS_G5, IDS_G6, IDS_G7, IDS_G8, IDS_G9, notasG, VUELTAS_G, type IdG, type MuestrasG, type ParG } from "./filasG";
import type { DiscoMedicion, medirArchivo } from "./medirArchivo";
import type { esperarR11, lienzoAl31 } from "./medirMando";

/** Lo que ya está cargado en la app y este trozo no puede importar. */
export interface PartesG {
  Editor: typeof Editor;
  lienzoAl31: typeof lienzoAl31;
  esperarR11: typeof esperarR11;
  medirArchivo: typeof medirArchivo;
  disco: DiscoMedicion;
  primerCuadro: (doc: Documento) => void;
  hojasUnidas: typeof hojasUnidas;
  armarNetlist: typeof armarNetlist;
  entrarSimulacion: typeof entrarSimulacion;
  mediana: (xs: readonly number[]) => number;
}

const respirar = () => new Promise((r) => setTimeout(r, 0));

type Lado = "con" | "sin";
/** Las dos, cambiando cuál va primero en cada vuelta. */
const orden = (i: number): Lado[] => (i % 2 === 0 ? ["sin", "con"] : ["con", "sin"]);
const par = (): ParG => ({ con: [], sin: [] });

/** La netlist como texto, con los Map y Set abiertos: dos iguales dan el mismo. */
export function textoNetlist(n: unknown): string {
  return JSON.stringify(n, (_, v: unknown) => (v instanceof Map ? { mapa: [...v] } : v instanceof Set ? { conjunto: [...v] } : ArrayBuffer.isView(v) ? Array.from(v as unknown as ArrayLike<number>) : v));
}

/** G4: netlist y entrar, sin DOM (lo corren también los tests). */
export async function medirG4(partes: Pick<PartesG, "hojasUnidas" | "armarNetlist" | "entrarSimulacion">, docs: Record<Lado, Documento>, vueltas: number = VUELTAS_G.G4): Promise<{ a: ParG; b: ParG; igual: boolean }> {
  const { hojasUnidas, armarNetlist, entrarSimulacion } = partes;
  const a = par();
  const b = par();
  for (let i = 0; i <= vueltas; i++) {
    for (const q of orden(i)) {
      await respirar();
      const t0 = performance.now();
      armarNetlist(hojasUnidas(docs[q]));
      const t1 = performance.now();
      const e = entrarSimulacion(hojasUnidas(docs[q]));
      const t2 = performance.now();
      if (!e.ok) throw new Error(`G4: la escena no entra a Simular (${e.errores.map((x) => x.regla).join(", ")}).`);
      if (i > 0) {
        a[q].push(t1 - t0);
        b[q].push(t2 - t1);
      }
    }
  }
  const misma = (hoja: (d: Documento) => Hoja) => textoNetlist(armarNetlist(hoja(docs.con))) === textoNetlist(armarNetlist(hoja(docs.sin)));
  return { a, b, igual: misma(hojasUnidas) && misma((d) => d.hojas[0]!) };
}

/** Un clic del mouse en (x, y); devuelve lo que quedó elegido. */
function clic(ed: Editor, [x, y]: Punto, escala: number): ReadonlySet<string> {
  const ev = { x, y, boton: 0, mayus: false, ctrl: false, escala };
  ed.aplicar(ed.activa.presionar({ ...ev, botones: 1 }));
  ed.aplicar(ed.activa.soltar({ ...ev, botones: 0 }));
  return ed.seleccion;
}

type Punto = readonly [number, number];

/** Un punto del trazo, lejos de las esquinas, o del texto. */
const enElTrazo = (d: Dibujo): Punto => (d.tipo === "linea" ? [d.x1 + (d.x2 - d.x1) * 0.37, d.y1 + (d.y2 - d.y1) * 0.37] : d.tipo === "rectangulo" ? [d.x + d.ancho * 0.37, d.y] : [d.x + 0.5, d.y]);

/** Un punto de donde se estira (T65b): la segunda punta o la esquina de abajo a la derecha. */
const tirador = (d: Dibujo): Punto => (d.tipo === "linea" ? [d.x2, d.y2] : d.tipo === "rectangulo" ? [d.x + d.ancho, d.y + d.alto] : [NaN, NaN]);

/**
 * Los puntos de G2, los mismos para las dos escenas: donde se elige un símbolo
 * (igual en las dos), donde se elige un dibujo (en la otra, nada) y donde no
 * se elige nada en ninguna. Se buscan clicando, antes de medir.
 */
export function puntosG2(lados: Record<Lado, Editor>, docs: Record<Lado, Documento>, escala: number): Record<(typeof IDS_G2)[number], Punto[]> {
  const { componentes, dibujos = [] } = docs.con.hojas[0]!;
  const que = (q: Lado, p: Punto): string | null => [...clic(lados[q], p, escala)][0] ?? null;
  const tope = 5 * CLICS_G2;
  const dispersos = <T,>(xs: readonly T[]) => xs.map((_, i) => xs[(i * 97) % xs.length]!);
  const a = dispersos(componentes).map((c): Punto => [c.x, c.y]);
  const b = dispersos(dibujos).map(enElTrazo);
  const c = dispersos(componentes).map((k): Punto => [k.x + 4.5, k.y + 2.5]);
  const puntos = {
    G2a: a.filter((p) => { const id = que("con", p); return id !== null && lados.con.escena.obtener(id) !== undefined && que("sin", p) === id; }).slice(0, tope),
    G2b: b.filter((p) => lados.con.escena.esDibujo(que("con", p) ?? "") && que("sin", p) === null).slice(0, tope),
    G2c: c.filter((p) => que("con", p) === null && que("sin", p) === null).slice(0, tope),
  };
  for (const id of IDS_G2) if (puntos[id].length < CLICS_G2) throw new Error(`${id}: solo ${puntos[id].length} puntos donde clicar.`);
  return puntos;
}

/** Dos editores de `doc`, con el tiempo de los KT en la escena y sin él, con la misma vista al 31 %. */
async function parKT(partes: PartesG, doc: Documento, ancho: number, alto: number) {
  const lados = { con: new partes.Editor(doc), sin: new partes.Editor(doc) };
  for (const c of doc.hojas[0]!.componentes) {
    const e = lados.sin.escena.obtener(c.id)!;
    if (e.tiempo !== undefined) lados.sin.escena.actualizar(c.id, { ...e, tiempo: undefined });
  }
  await partes.esperarR11(lados.con);
  await partes.esperarR11(lados.sin);
  const centro = lados.con.escena.caja;
  return { lados, lienzos: { con: partes.lienzoAl31(lados.con, ancho, alto, centro), sin: partes.lienzoAl31(lados.sin, ancho, alto, centro) } };
}

/** G9 (T69): X hasta nítido con y sin tiempo; lo mismo con los 200 KT a la vista; y el arranque de todas las cuentas. */
async function medirKT(partes: PartesG, ancho: number, alto: number): Promise<{ tiempos: Record<(typeof IDS_G9)[number], ParG>; kt: MuestrasG["kt"] }> {
  const x = escenaX();
  const medirPar = async (doc: Documento) => {
    const { lados, lienzos } = await parKT(partes, doc, ancho, alto);
    const r = { G9a: par(), G9b: par() };
    for (const id of IDS_G9) {
      for (let i = 0; i <= VUELTAS_G.G9; i++) {
        for (const q of orden(i)) {
          const { capas, hastaNitido } = lienzos[q];
          await respirar();
          if (id === "G9b") capas.liberarCache();
          else capas.invalidarEstatica();
          const t0 = performance.now();
          hastaNitido(id);
          if (i > 0) r[id][q].push(performance.now() - t0);
        }
      }
    }
    return { r, lados, lienzos };
  };

  const enX = await medirPar(x.doc);
  const { escala, x: vx, y: vy } = enX.lienzos.con.camara;
  const enVista = enX.lados.con.escena.componentesEn({ x: vx, y: vy, ancho: ancho / escala, alto: alto / escala }).filter(([, c]) => c.tiempo !== undefined).length;
  enX.lados.sin.vista = null;
  enX.lienzos.sin.soltar();
  const ed = enX.lados.con;
  const l = enX.lienzos.con;
  const arranque: MuestrasG["kt"]["arranque"] = [];
  l.capas.dinamico = ed.dibujarDinamico;
  for (let i = 0; i <= VUELTAS_G.arranque; i++) {
    await respirar();
    if (ed.entrarSimulacion()) throw new Error("G9: la escena X no entra a Simular.");
    l.hastaNitido("G9");
    for (const s of x.s1) if (!ed.presionarPulsador(s, true)) throw new Error("G9: S1 no hizo nada.");
    const m = l.hastaNitido("G9");
    if (ed.textosCuenta().length === 0) throw new Error("G9: ningún KT cuenta.");
    if (i > 0) arranque.push(m);
    ed.salirSimulacion();
    l.hastaNitido("G9");
  }
  ed.vista = null;
  l.soltar();

  // Los 200 en 20 × 10, sin cables: entran todos en la vista.
  const juntos: Documento = structuredClone(x.doc);
  const h = juntos.hojas[0]!;
  h.componentes = h.componentes.filter((c) => c.tipo.startsWith("kt.bobina")).map((c, i) => ({ ...c, x: (i % 20) * 10, y: Math.floor(i / 20) * 11 }));
  h.cables = [];
  const todos = await medirPar(juntos);
  for (const q of ["con", "sin"] as const) {
    todos.lados[q].vista = null;
    todos.lienzos[q].soltar();
  }
  return { tiempos: enX.r, kt: { todos: todos.r, enVista, arranque } };
}

/** Mide G1 a G9 sobre `base` (2000 + cables), que no cambia. */
export async function medirDibujos(partes: PartesG, base: Documento, ancho: number, alto: number, progreso: (paso: string) => void = () => {}): Promise<MuestrasG> {
  const docs = escenaDibujos(base);
  const tiempos = Object.fromEntries(IDS_G.map((id) => [id, par()])) as Record<IdG, ParG>;
  const frio = par();
  const marco = par();
  const lados = { con: new partes.Editor(docs.con), sin: new partes.Editor(docs.sin) };
  await partes.esperarR11(lados.con);
  await partes.esperarR11(lados.sin);
  const lienzos = { con: partes.lienzoAl31(lados.con, ancho, alto), sin: partes.lienzoAl31(lados.sin, ancho, alto) };
  const camaras = [lienzos.con.camara, lienzos.sin.camara];
  if (camaras[0]!.x !== camaras[1]!.x || camaras[0]!.y !== camaras[1]!.y) throw new Error("G: las dos escenas no tienen la misma vista.");
  let enVista = 0;
  const maximos = Object.fromEntries([...IDS_G2, ...IDS_G5, ...IDS_G6, ...IDS_G7, ...IDS_G8].map((id) => [id, { con: 0, sin: 0 }])) as MuestrasG["maximos"];
  try {
    progreso("G1: la escena con dibujos, hasta nítido");
    const { escala, x, y } = lienzos.con.camara;
    enVista = lados.con.escena.contarDibujos({ x, y, ancho: ancho / escala, alto: alto / escala });
    const cuadro = async (q: Lado, antes: () => void): Promise<number> => {
      await respirar();
      antes();
      const t0 = performance.now();
      lienzos[q].hastaNitido("G1");
      return performance.now() - t0;
    };
    for (let i = 0; i <= VUELTAS_G.frio; i++) {
      for (const q of orden(i)) {
        const ms = await cuadro(q, () => lienzos[q].capas.liberarCache());
        if (i > 0) frio[q].push(ms);
      }
    }
    for (let i = 0; i <= VUELTAS_G.G1; i++) {
      for (const q of orden(i)) {
        const ms = await cuadro(q, () => lienzos[q].capas.invalidarEstatica());
        if (i > 0) tiempos.G1[q].push(ms);
      }
    }

    // El marco solo (informa): la escena sin dibujos, con el de la otra y sin él.
    const solo = lados.sin.escena;
    const datos = Array.from({ length: 8 }, (_, i) => `Tablero principal ${i}`);
    for (let i = 0; i <= VUELTAS_G.G1; i++) {
      for (const q of orden(i)) {
        solo.ponerPlano(q === "con" ? lados.con.escena.plano : null, () => datos);
        const ms = await cuadro("sin", () => lienzos.sin.capas.invalidarEstatica());
        if (i > 0) marco[q].push(ms);
      }
    }
    solo.ponerPlano(null, () => datos);

    progreso("G2: elegir por clic");
    const puntos = puntosG2(lados, docs, escala);
    for (const id of IDS_G2) {
      const lista = puntos[id];
      for (let i = 0; i <= VUELTAS_G.G2; i++) {
        for (const q of orden(i)) {
          await respirar();
          const ed = lados[q];
          const t0 = performance.now();
          let antes = t0;
          let mayor = 0;
          for (let n = 0; n < CLICS_G2; n++) {
            clic(ed, lista[(i * CLICS_G2 + n) % lista.length]!, escala);
            const ahora = performance.now();
            mayor = Math.max(mayor, ahora - antes);
            antes = ahora;
          }
          if (i === 0) continue;
          tiempos[id][q].push((antes - t0) / CLICS_G2);
          maximos[id][q] = Math.max(maximos[id][q], mayor);
        }
      }
    }

    progreso("G5: la previa de Línea y Rectángulo");
    // El mismo lienzo y la estática hecha: con el trazo en curso y, en la otra
    // vuelta, con la herramienta puesta y sin trazo. La cámara no se mueve.
    const ed = lados.con;
    const l = lienzos.con;
    l.capas.dinamico = ed.dibujarDinamico;
    l.hastaNitido("G5");
    const en = (px: number, py: number) => ({ x: x + px / escala, y: y + py / escala, boton: 0, botones: 1, mayus: false, ctrl: false, escala });
    for (const [n, figura] of (["linea", "rectangulo"] as const).entries()) {
      const id = IDS_G5[n]!;
      ed.accion(figura);
      for (let i = 0; i <= VUELTAS_G.G5; i++) {
        for (const q of orden(i)) {
          await respirar();
          if (q === "con") ed.aplicar(ed.activa.presionar(en(ancho * 0.1, alto * 0.1)));
          const t0 = performance.now();
          // Un movimiento del mouse que cambia de punto, y su cuadro.
          ed.aplicar(ed.activa.mover(en(ancho * 0.8 - i * 2 * escala, alto * 0.9 - i * escala)));
          l.hastaNitido("G5");
          const ms = performance.now() - t0;
          if (q === "con") {
            if (!ed.dibujando?.previa) throw new Error("G5: no hay previa que dibujar.");
            ed.escape(); // cancela el trazo: la hoja no cambia
          }
          if (i === 0) continue;
          tiempos[id][q].push(ms);
          maximos[id][q] = Math.max(maximos[id][q], ms);
        }
      }
      ed.cancelarHerramienta();
    }

    progreso("G6: la previa al estirar");
    // Una línea y un rectángulo de la vista: estirándolo y, en la otra vuelta,
    // elegido y quieto. Empezar y cancelar, que rehacen mosaicos, no se miden.
    for (const [n, tipo] of (["linea", "rectangulo"] as const).entries()) {
      const id = IDS_G6[n]!;
      const d = docs.con.hojas[0]!.dibujos!.find((k) => {
        const [px, py] = tirador(k);
        return k.tipo === tipo && px > x && py > y && px < x + ancho / escala && py < y + alto / escala;
      });
      if (!d) throw new Error(`${id}: no hay qué estirar en la vista.`);
      const [tx, ty] = tirador(d);
      const toma = { ...en(0, 0), x: tx, y: ty };
      ed.seleccionarIds([d.id]);
      for (let i = 0; i <= VUELTAS_G.G6; i++) {
        for (const q of orden(i)) {
          await respirar();
          if (q === "con") {
            ed.aplicar(ed.activa.presionar(toma));
            ed.aplicar(ed.activa.mover(en(ancho * 0.5, alto * 0.5)));
          }
          l.hastaNitido("G6");
          const t0 = performance.now();
          ed.aplicar(ed.activa.mover(en(ancho * 0.8 - i * 2 * escala, alto * 0.9 - i * escala)));
          l.hastaNitido("G6");
          const ms = performance.now() - t0;
          if (ed.trazando !== (q === "con")) throw new Error("G6: no se estaba estirando lo que se pidió.");
          if (q === "con") ed.aplicar(ed.seleccionar.cancelar()); // la hoja no cambia
          if (i === 0) continue;
          tiempos[id][q].push(ms);
          maximos[id][q] = Math.max(maximos[id][q], ms);
        }
      }
    }
    ed.seleccionarIds([]);

    progreso("G7: escribir un texto");
    // Un texto de 200 caracteres y 10 líneas en la vista, con la herramienta
    // Texto: un cuadro después de una tecla (con) contra un cuadro sin texto en
    // edición (sin). Empezar y cancelar no se miden; la hoja no cambia.
    const id7 = IDS_G7[0];
    const texto = Array.from({ length: 10 }, () => "Tablero TS-1 línea ").join("\n"); // 199
    const [ax, ay] = [Math.round(x + ancho / escala / 3), Math.round(y + alto / escala / 3)];
    ed.accion("texto");
    for (let i = 0; i <= VUELTAS_G.G7; i++) {
      for (const q of orden(i)) {
        await respirar();
        if (q === "con") {
          ed.empezarTexto(ax, ay);
          ed.escribirTexto(texto);
        }
        l.hastaNitido("G7");
        const t0 = performance.now();
        if (q === "con") ed.escribirTexto(texto + String(i % 10)); // la tecla 200
        l.hastaNitido("G7");
        const ms = performance.now() - t0;
        if (ed.enEdicionTexto !== (q === "con")) throw new Error("G7: no se estaba escribiendo lo que se pidió.");
        if (q === "con") ed.cancelarTexto();
        if (i === 0) continue;
        tiempos[id7][q].push(ms);
        maximos[id7][q] = Math.max(maximos[id7][q], ms);
      }
    }
    ed.cancelarHerramienta();

    progreso("G8: el resaltado a rayas");
    // Todos los dibujos elegidos: como están (un tercio a rayas) y todos
    // continuos. Cambiar el trazo, deshacerlo y rehacer la estática no se miden.
    const id8 = IDS_G8[0];
    ed.seleccionarIds(docs.con.hojas[0]!.dibujos!.map((d) => d.id));
    for (let i = 0; i <= VUELTAS_G.G8; i++) {
      for (const q of orden(i)) {
        await respirar();
        if (q === "sin") ed.cambiarTrazo("continuo");
        l.hastaNitido("G8");
        const t0 = performance.now();
        l.hastaNitido("G8");
        const ms = performance.now() - t0;
        if (q === "sin") ed.deshacer();
        if (i === 0) continue;
        tiempos[id8][q].push(ms);
        maximos[id8][q] = Math.max(maximos[id8][q], ms);
      }
    }
    ed.seleccionarIds([]);
  } finally {
    for (const q of ["con", "sin"] as const) {
      lados[q].vista = null;
      lienzos[q].soltar();
    }
  }

  progreso("G3: guardar y abrir");
  for (let i = 0; i <= VUELTAS_G.G3; i++) {
    for (const q of orden(i)) {
      const { muestras, igual } = await partes.medirArchivo(docs[q], partes.disco, { vueltas: 1, primerCuadro: partes.primerCuadro });
      if (!igual) throw new Error("G3: lo abierto no es igual al documento.");
      if (i === 0) continue;
      tiempos.G3a[q].push(muestras[0]!.guardar);
      tiempos.G3b[q].push(muestras[0]!.hastaCuadro);
    }
  }

  progreso("G4: netlist y entrar a Simular");
  const g4 = await medirG4(partes, docs);
  tiempos.G4a = g4.a;
  tiempos.G4b = g4.b;
  progreso("G9: el tiempo de los KT");
  const g9 = await medirKT(partes, ancho, alto);
  Object.assign(tiempos, g9.tiempos);
  const h = docs.con.hojas[0]!;
  return { tiempos, frio, marco, kt: g9.kt, netlistIgual: g4.igual, componentes: h.componentes.length, cables: h.cables.length, dibujos: h.dibujos!.length, enVista, maximos };
}

/** Lo que va al final de «Probar la fase Interfaz»: las filas G y sus notas. */
export async function correrDibujos(partes: PartesG, base: Documento, ancho: number, alto: number, progreso?: (paso: string) => void): Promise<{ filas: FilaEvaluada[]; notas: string[] }> {
  const m = await medirDibujos(partes, base, ancho, alto, progreso);
  return { filas: filasG(m, partes.mediana), notas: notasG(m, partes.mediana) };
}
