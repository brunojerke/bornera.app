// I5d2 (docs/plan-I5d.md §5, §6 y §9): el etiquetado automático apagado
// (colocar, pegar y duplicar dejan vacíos titulares y contactos; las fuentes,
// con su etiqueta) y «Renumerar todo» por el camino de la app
// (`DocumentoAbierto`): un paso de todas las hojas, cada editor al día y
// deshacer exacto. Al final, documentos al azar de 3 hojas: los contactos
// siguen a su titular, deshacer deja el .brn igual byte a byte, renumerar dos
// veces da lo mismo que una, las fuentes quedan intactas y el .brn renumerado
// es el de antes con solo las etiquetas cambiadas.

import { beforeEach, describe, expect, it } from "vitest";
import { marchaParada } from "../core/circuitos/marchaParada";
import { serializar } from "../core/io/serializar";
import type { Componente, Documento } from "../core/model/documento";
import { esTitular, prefijoDe, primerNumeroDe } from "../core/model/etiquetado";
import { normalizarEtiqueta } from "../core/model/etiquetas";
import { recortar } from "../core/model/portapapeles";
import { textoAviso } from "../core/model/validaciones";
import { buscarSimbolo, esFuente, esSeguidor } from "../core/symbols";
import { AVISO_RENUMERAR_NADA, EtiquetasHoja, textoRenumerarRepetida } from "./armarEtiquetas";
import { DocumentoAbierto } from "./documentoAbierto";
import { documentoNuevo, Editor, type DestinoVista } from "./editor";
import type { EventoHerramienta } from "./herramientas/tipos";
import { vaciarPortapapeles } from "./portapapeles";

const BOBINA = "contactor.bobina";
const AUXILIAR = "contactor.auxiliar_na";
const AUXILIAR_NC = "contactor.auxiliar_nc";
const PRINCIPAL = "contactor.principal";
const PULSADOR_NA = "pulsador.na";
const PULSADOR_NC = "pulsador.nc";
const SETA = "mando.seta";
const LAMPARA = "senalizacion.lampara";
const TERMICO = "proteccion.termico";
const TERMICO_95 = "termico.contacto_nc";
const FASE = "fuente.fase";
const NEUTRO = "fuente.neutro";

const def = (tipo: string) => buscarSimbolo(tipo)!;

class VistaFalsa implements DestinoVista {
  invalidarRegion(): void {}
  invalidar(): void {}
}

const ev = (x: number, y: number): EventoHerramienta => ({ x, y, boton: 0, botones: 0, mayus: false, ctrl: false, escala: 20 });
const mover = (editor: Editor, x: number, y: number) => editor.aplicar(editor.activa.mover(ev(x, y)));
const clic = (editor: Editor, x: number, y: number) => {
  editor.aplicar(editor.activa.presionar(ev(x, y)));
  editor.aplicar(editor.activa.soltar(ev(x, y)));
};

function comp(id: string, tipo: string, etiqueta: string, x = 0, y = 0): Componente {
  return { id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} };
}

/** Un documento con estas hojas («Hoja 1»…). */
function documento(...hojas: Componente[][]): Documento {
  const doc = documentoNuevo();
  doc.hojas = hojas.map((componentes, i) => ({ nombre: `Hoja ${i + 1}`, componentes, cables: [] }));
  return doc;
}

/** Lo que dice un editor de su hoja: escena, avisos, referencias y la memoria de etiquetas (como en documentoAbierto.test.ts). */
function estadoEditor(ed: Editor): unknown {
  const h = ed.hojaEditada!;
  const e = ed.escena;
  return JSON.parse(
    JSON.stringify({
      componentes: h.componentes.map((c) => e.obtener(c.id)),
      cantidades: [e.cantidad, e.cantidadCables],
      avisos: ed.avisos.lista(),
      cuenta: ed.avisos.cuenta,
      referencias: [...ed.referencias.todas()].sort(([a], [b]) => a.localeCompare(b)),
      usadas: [...ed.etiquetas.usadas].sort(),
    }),
  );
}

/**
 * Visita cada hoja y compara su editor con el de un documento abierto nuevo
 * sobre una copia (un Editor suelto no ve las otras hojas: R2 y R4 son por
 * documento); vuelve a la que estaba.
 */
function editoresAlDia(da: DocumentoAbierto, donde: string): void {
  const vuelta = da.indiceActiva;
  const nuevo = new DocumentoAbierto(structuredClone(da.documento));
  da.documento.hojas.forEach((h, i) => {
    da.elegir(i);
    nuevo.elegir(i);
    const ed = da.editor;
    ed.etiquetas.invalidar();
    expect(estadoEditor(ed), `${donde}: editor de «${h.nombre}»`).toEqual(estadoEditor(nuevo.editor));
  });
  da.elegir(vuelta);
}

beforeEach(() => vaciarPortapapeles());

// ── Etiquetado apagado ─────────────────────────────────────────────────────

describe("etiquetado apagado (I5d2, §5)", () => {
  it("al colocar: titulares y contactos vacíos; Fase y Neutro con su etiqueta inicial", () => {
    const et = new EtiquetasHoja(documentoNuevo());
    et.automatico = () => false;
    expect([BOBINA, PULSADOR_NA, PULSADOR_NC, LAMPARA, TERMICO, AUXILIAR, TERMICO_95].map((t) => et.alColocar(def(t)))).toEqual(["", "", "", "", "", "", ""]);
    expect([et.alColocar(def(FASE)), et.alColocar(def(NEUTRO))]).toEqual(["L", "N"]);
  });

  it("Colocar en el editor: vacío en la previa y en el resultado, con R3 «…: escribila en Propiedades»; al encenderlo, vuelve a numerar", () => {
    const editor = new Editor(documentoNuevo());
    editor.vista = new VistaFalsa();
    let automatico = false;
    editor.etiquetas.automatico = () => automatico;
    editor.iniciarColocar(def(BOBINA), "clic");
    mover(editor, 0, 0);
    expect(editor.colocar!.previa!.etiqueta).toBe("");
    clic(editor, 0, 0);
    const [b] = editor.documento.hojas[0]!.componentes;
    expect(b!.etiqueta).toBe("");
    expect(editor.avisos.de(b!.id).filter((a) => a.regla === "R3").map(textoAviso)).toEqual(["Bobina de contactor sin etiqueta: escribila en Propiedades."]);
    automatico = true;
    mover(editor, 10, 0);
    clic(editor, 10, 0);
    expect(editor.documento.hojas[0]!.componentes.map((c) => c.etiqueta)).toEqual(["", "K1"]);
  });

  it("pegar y duplicar (D-6 A): todo vacío salvo Fase y Neutro; un paso; deshacer exacto", () => {
    const { doc } = marchaParada();
    const editor = new Editor(doc);
    editor.vista = new VistaFalsa();
    editor.etiquetas.automatico = () => false;
    const h = doc.hojas[0]!;
    const originales = h.componentes.length;
    // Los contadores solo suben (deshacer no los baja): se comparan las hojas.
    const antes = JSON.stringify(doc.hojas);
    const fuentes = new Set(h.componentes.filter((c) => esFuente(def(c.tipo))).map((c) => c.etiqueta));
    expect(fuentes.size).toBeGreaterThan(0);

    const { comando, cambios } = editor.etiquetas.pegado(recortar(h, h.componentes.map((c) => c.id)), 0, 40);
    expect(cambios.size).toBe(originales - h.componentes.filter((c) => esFuente(def(c.tipo))).length);
    editor.ejecutar(comando);
    const pegados = h.componentes.slice(originales);
    for (const c of pegados) {
      if (esFuente(def(c.tipo))) expect(fuentes.has(c.etiqueta), c.tipo).toBe(true);
      else expect(c.etiqueta, c.tipo).toBe("");
    }
    editor.deshacer();
    expect(JSON.stringify(doc.hojas)).toBe(antes);

    // Ctrl+D pasa por el mismo armado.
    editor.seleccionarIds(h.componentes.filter((c) => c.tipo === BOBINA).map((c) => c.id));
    expect(editor.accion("duplicar")).toBe(true);
    expect(h.componentes.slice(originales).map((c) => c.etiqueta)).toEqual([""]);
  });
});

// ── Renumerar todo por DocumentoAbierto ────────────────────────────────────

describe("Renumerar todo en el documento abierto (I5d2, §6)", () => {
  /** Hoja 1: bobinas K2 y K1 (intercambio), un NC S5; hoja 2: sus contactos y una Fase; hoja 3: la lámpara H7. */
  function tresHojas() {
    const doc = documento(
      [comp("b2", BOBINA, "K2", 0, 0), comp("b1", BOBINA, "K1", 10, 0), comp("p", PULSADOR_NC, "S5", 20, 0)],
      [comp("c1", AUXILIAR, "K1", 0, 0), comp("c2", AUXILIAR_NC, "K2", 5, 0), comp("f", FASE, "L1", 0, 9)],
      [comp("l", LAMPARA, "H7", 0, 0)],
    );
    const da = new DocumentoAbierto(doc);
    // Las tres hojas con editor armado, y a la vista la segunda.
    da.elegir(2);
    da.elegir(1);
    return { doc, da };
  }

  it("un paso de todas las hojas; cada editor al día; deshacer y rehacer exactos sin cambiar de hoja", () => {
    const { doc, da } = tresHojas();
    const antes = serializar(doc);
    const r = da.planRenumerar();
    expect(r.plan).toMatchObject({ titulares: 4, contactos: 2, repetida: null });
    const pasos = () => (da.historial as unknown as { hechos: unknown[] }).hechos.length;
    expect(da.renumerar(r.comando!)).toBe(true);
    expect(pasos()).toBe(1);
    const despues = serializar(doc);
    expect(doc.hojas.map((h) => h.componentes.map((c) => c.etiqueta))).toEqual([["K1", "K2", "S0"], ["K2", "K1", "L1"], ["H1"]]);
    expect(da.indiceActiva).toBe(1);
    editoresAlDia(da, "tras renumerar");

    // Ctrl+Z desde la hoja 3: el paso es de todo el documento, no cambia de hoja.
    da.elegir(2);
    expect(da.editor.accion("deshacer")).toBe(true);
    expect(serializar(doc)).toBe(antes);
    expect(da.indiceActiva).toBe(2);
    editoresAlDia(da, "tras deshacer");
    expect(da.editor.accion("rehacer")).toBe(true);
    expect(serializar(doc)).toBe(despues);
    editoresAlDia(da, "tras rehacer");
    // Dos veces da lo mismo que una.
    expect(da.planRenumerar().comando).toBeNull();
  });

  it("con una bobina repetida entre hojas: no hay comando y dice cuál; los textos de los avisos", () => {
    const da = new DocumentoAbierto(documento([comp("a", BOBINA, "K3", 0, 0)], [comp("b", BOBINA, "K3", 0, 0)]));
    const r = da.planRenumerar();
    expect(r.comando).toBeNull();
    expect(r.plan.repetida).toBe("K3");
    expect(textoRenumerarRepetida("K3")).toBe("No se renumera: K3 está repetida. Corregila antes.");
    expect(AVISO_RENUMERAR_NADA).toBe("Las etiquetas ya están numeradas: no cambia ninguna.");
  });
});

// ── Al azar, 3 hojas ───────────────────────────────────────────────────────

/** Mulberry32, como en documentoAbierto.test.ts. */
function generador(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SEMILLA = 20261205;
const DOCUMENTOS = 80;

/** El documento al azar y si tiene etiquetas que reservan (texto libre, R5 o contactos huérfanos). */
interface Azaroso {
  doc: Documento;
  reserva: boolean;
  repetida: boolean;
}

function documentoAlAzar(azar: () => number, n: number): Azaroso {
  const entero = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
  const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)]!;
  const hojas: Componente[][] = [[], [], []];
  let id = 0;
  const poner = (tipo: string, etiqueta: string) => {
    const c = comp(`d${n}c${id++}`, tipo, etiqueta, entero(-30, 30), entero(-30, 30));
    elegir(hojas).push(c);
    return c;
  };
  /** Números usados por prefijo: cada titular nuevo, uno libre al azar (con huecos). */
  const usados = new Map<string, Set<number>>();
  const libre = (prefijo: string) => {
    let s = usados.get(prefijo);
    if (!s) usados.set(prefijo, (s = new Set()));
    let k: number;
    do k = entero(0, 40);
    while (s.has(k));
    s.add(k);
    return `${prefijo}${k}`;
  };
  let reserva = false;
  const bobinas: string[] = [];
  const termicos: string[] = [];
  const titulares = entero(0, 14);
  for (let i = 0; i < titulares; i++) {
    const r = azar();
    if (r < 0.3) bobinas.push(poner(BOBINA, libre("K")).etiqueta);
    else if (r < 0.45) poner(PULSADOR_NA, libre("S"));
    else if (r < 0.58) poner(PULSADOR_NC, libre("S"));
    else if (r < 0.63) poner(SETA, libre("S"));
    else if (r < 0.72) poner(LAMPARA, libre("H"));
    else if (r < 0.8) termicos.push(poner(TERMICO, libre("F")).etiqueta);
    else if (r < 0.86) {
      // Pulsador de doble contacto: NA y NC con la misma etiqueta.
      const e = libre("S");
      poner(PULSADOR_NA, e);
      poner(PULSADOR_NC, e);
    } else if (r < 0.92) poner(elegir([BOBINA, LAMPARA, PULSADOR_NA]), "");
    else if (r < 0.96) {
      // Texto libre o letras de otro prefijo (R5): reservan.
      poner(PULSADOR_NA, elegir(["MARCHA", "PARADA", "PB"]) + i);
      reserva = true;
    } else {
      poner(PULSADOR_NA, libre("K"));
      reserva = true;
    }
  }
  const contactos = entero(0, 10);
  for (let i = 0; i < contactos; i++) {
    const r = azar();
    if (r < 0.6 && bobinas.length > 0) poner(elegir([AUXILIAR, AUXILIAR, AUXILIAR_NC, PRINCIPAL]), elegir(bobinas));
    else if (r < 0.75 && termicos.length > 0) poner(TERMICO_95, elegir(termicos));
    else if (r < 0.85) poner(AUXILIAR, "");
    else if (r < 0.92) {
      // Huérfano (R2): un K que no tiene ninguna bobina.
      poner(AUXILIAR, libre("K"));
      reserva = true;
    }
  }
  for (let i = entero(0, 3); i > 0; i--) poner(elegir([FASE, NEUTRO]), elegir(["L1", "L2", "N", "L"]));
  // A veces, R4 en error: dos bobinas con la misma etiqueta.
  const repetida = bobinas.length > 0 && azar() < 0.08;
  if (repetida) poner(BOBINA, bobinas[0]!);
  return { doc: documento(...hojas), reserva, repetida };
}

/** Los grupos de titulares por etiqueta normalizada (para saber a quién sigue cada contacto). */
function titularesPorEtiqueta(doc: Documento): Map<string, Componente[]> {
  const m = new Map<string, Componente[]>();
  for (const h of doc.hojas) {
    for (const c of h.componentes) {
      const d = buscarSimbolo(c.tipo);
      const e = normalizarEtiqueta(c.etiqueta);
      if (e === "" || (d && (esFuente(d) || !esTitular(d)))) continue;
      let g = m.get(e);
      if (!g) m.set(e, (g = []));
      g.push(c);
    }
  }
  return m;
}

describe("Renumerar todo al azar, con semilla fija (I5d2, §9)", () => {
  it(`${DOCUMENTOS} documentos de 3 hojas (semilla ${SEMILLA}): contactos con su titular, fuentes y vacías intactas, byte a byte, deshacer exacto, dos veces = una, sin huecos`, () => {
    const azar = generador(SEMILLA);
    const vistos = { renumerados: 0, repetidos: 0, sinCambios: 0, conContactos: 0, conReserva: 0, conS0: 0 };
    for (let n = 0; n < DOCUMENTOS; n++) {
      const { doc, reserva, repetida } = documentoAlAzar(azar, n);
      const da = new DocumentoAbierto(doc);
      da.elegir(1);
      da.elegir(2);
      da.elegir(Math.floor(azar() * 3));
      const donde = `documento ${n}`;
      const antes = serializar(doc);
      const viejos = new Map<string, Componente>();
      for (const h of doc.hojas) for (const c of h.componentes) viejos.set(c.id, structuredClone(c));
      const grupos = titularesPorEtiqueta(doc);

      const { comando, plan } = da.planRenumerar();
      if (repetida) {
        expect(plan.repetida, donde).not.toBeNull();
        expect(comando, donde).toBeNull();
        vistos.repetidos++;
        continue;
      }
      expect(plan.repetida, donde).toBeNull();
      if (!comando) {
        vistos.sinCambios++;
        continue;
      }

      // El .brn esperado: el de antes con solo las etiquetas del plan.
      const esperado = structuredClone(doc);
      for (const h of esperado.hojas) for (const c of h.componentes) if (plan.cambios.has(c.id)) c.etiqueta = plan.cambios.get(c.id)!;
      expect(da.renumerar(comando), donde).toBe(true);
      const despues = serializar(doc);
      expect(despues, `${donde}: igual byte a byte salvo etiquetas`).toBe(serializar(esperado));
      vistos.renumerados++;
      if (reserva) vistos.conReserva++;

      const nuevo = new Map<string, Componente>();
      for (const h of doc.hojas) for (const c of h.componentes) nuevo.set(c.id, c);
      /** Etiqueta nueva de cada grupo de titulares (vieja → nueva). */
      const nuevaDe = new Map<string, string>();
      for (const [e, g] of grupos) {
        const nuevas = new Set(g.map((c) => nuevo.get(c.id)!.etiqueta));
        expect(nuevas.size, `${donde}: el grupo ${e} queda junto`).toBe(1);
        nuevaDe.set(e, [...nuevas][0]!);
      }
      for (const [cid, v] of viejos) {
        const d = buscarSimbolo(v.tipo)!;
        const ahora = nuevo.get(cid)!.etiqueta;
        const e = normalizarEtiqueta(v.etiqueta);
        if (esFuente(d) || e === "") expect(ahora, `${donde}: ${cid} intacto`).toBe(v.etiqueta);
        else if (esSeguidor(d)) {
          // Sigue al titular que tenía su etiqueta; sin titular (huérfano), conserva.
          expect(ahora, `${donde}: contacto ${cid} (${v.etiqueta})`).toBe(nuevaDe.get(e) ?? v.etiqueta);
          if (nuevaDe.has(e) && ahora !== v.etiqueta) vistos.conContactos++;
        }
      }

      // Sin huecos: sin etiquetas que reserven, los números de cada prefijo son seguidos desde el primero.
      if (!reserva) {
        const porPrefijo = new Map<string, { numeros: Set<number>; desde: number }>();
        for (const [, g] of grupos) {
          const prefijo = prefijoDe(buscarSimbolo(g[0]!.tipo));
          if (prefijo === null) continue;
          const desde = Math.max(...g.map((c) => primerNumeroDe(buscarSimbolo(c.tipo))));
          let p = porPrefijo.get(prefijo);
          if (!p) porPrefijo.set(prefijo, (p = { numeros: new Set(), desde: 1 }));
          if (desde === 0) p.desde = 0;
          p.numeros.add(Number(nuevo.get(g[0]!.id)!.etiqueta.slice(prefijo.length)));
        }
        for (const [prefijo, { numeros, desde }] of porPrefijo) {
          const lista = [...numeros].sort((a, b) => a - b);
          expect(lista, `${donde}: ${prefijo} sin huecos`).toEqual(lista.map((_, i) => desde + i));
          if (prefijo === "S" && desde === 0) vistos.conS0++;
        }
      }

      editoresAlDia(da, `${donde}, renumerado`);
      expect(da.planRenumerar().comando, `${donde}: dos veces = una`).toBeNull();
      // Deshacer (por el editor, como Ctrl+Z) deja el .brn igual byte a byte; rehacer, el renumerado.
      expect(da.editor.accion("deshacer"), donde).toBe(true);
      expect(serializar(doc), `${donde}: deshacer exacto`).toBe(antes);
      editoresAlDia(da, `${donde}, deshecho`);
      expect(da.editor.accion("rehacer"), donde).toBe(true);
      expect(serializar(doc), `${donde}: rehacer exacto`).toBe(despues);
    }
    // Que el azar haya pasado por todos los casos.
    for (const [caso, n] of Object.entries(vistos)) expect(n, caso).toBeGreaterThan(0);
  });
});
