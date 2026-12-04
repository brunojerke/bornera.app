// El documento abierto (I4a): un historial para todas las hojas, un Editor
// por hoja visitada (D13 A), deshacer y rehacer que cambian a la hoja del
// paso (D14 A, ajuste 1), los comandos de hoja y la numeración por documento.
// Al final, comandos al azar en 3 hojas con deshacer y rehacer: el documento
// pasa por los mismos estados que un modelo de pila, y cada Editor dice lo
// mismo que uno nuevo de su hoja.

import { beforeEach, describe, expect, it } from "vitest";
import { marchaParada } from "../core/circuitos/marchaParada";
import { Borrar, colocar } from "../core/model/comandos";
import type { Documento, Hoja } from "../core/model/documento";
import { esTitular } from "../core/model/etiquetado";
import { normalizarEtiqueta } from "../core/model/etiquetas";
import { Historial } from "../core/model/historial";
import { recortar } from "../core/model/portapapeles";
import { buscarSimbolo, esFuente } from "../core/symbols";
import { DocumentoAbierto } from "./documentoAbierto";
import { documentoNuevo, Editor } from "./editor";
import { vaciarPortapapeles } from "./portapapeles";
import { textoSimulandoSolo } from "./simulacion";

const BOBINA = "contactor.bobina";
const AUXILIAR = "contactor.auxiliar_na";
const PULSADOR_NA = "pulsador.na";
const LAMPARA = "senalizacion.lampara";

const def = (tipo: string) => buscarSimbolo(tipo)!;

beforeEach(() => vaciarPortapapeles());

/** Un documento abierto con `n` hojas vacías («Hoja 1» a «Hoja n»), en la primera. */
function abierto(n = 3, doc: Documento = documentoNuevo()): DocumentoAbierto {
  for (let i = doc.hojas.length; i < n; i++) doc.hojas.push({ nombre: `Hoja ${i + 1}`, componentes: [], cables: [] });
  return new DocumentoAbierto(doc);
}

/** Coloca en la hoja a la vista, con la etiqueta que da el editor (como Colocar). */
function poner(da: DocumentoAbierto, tipo: string, x = 0, y = 0): string {
  const ed = da.editor;
  const cmd = colocar(da.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta: ed.etiquetas.alColocar(def(tipo)), params: {} }, da.indiceActiva);
  ed.ejecutar(cmd);
  return cmd.id;
}

const etiquetasDe = (h: Hoja) => h.componentes.map((c) => c.etiqueta);
const nombres = (da: DocumentoAbierto) => da.documento.hojas.map((h) => h.nombre);

describe("DocumentoAbierto: un editor por hoja visitada (D13 A)", () => {
  it("arranca en la primera hoja; el editor de una hoja se arma al verla y volver no lo rearma", () => {
    const da = abierto(3);
    expect(da.indiceActiva).toBe(0);
    expect(da.armados).toBe(0);
    const e0 = da.editor;
    expect(e0.hojaEditada).toBe(da.documento.hojas[0]);
    expect(e0.historial).toBe(da.historial);
    expect(da.elegir(2)).toBe(true);
    const e2 = da.editor;
    expect(e2.hojaEditada).toBe(da.documento.hojas[2]);
    expect(da.armados).toBe(2);
    expect(da.elegir(0)).toBe(true);
    expect(da.editor).toBe(e0);
    expect(da.elegir(0)).toBe(false);
    expect(da.elegir(7)).toBe(false);
    expect(da.armados).toBe(2);
  });

  it("avisa el cambio de hoja con el editor nuevo, y cancela la herramienta del anterior", () => {
    const da = abierto(2);
    const vistos: Editor[] = [];
    da.alCambiarActiva = (ed) => vistos.push(ed);
    const e0 = da.editor;
    // La herramienta cable (W): queda activa hasta que se cancele (necesita una vista).
    e0.vista = { invalidar() {}, invalidarRegion() {} };
    expect(e0.accion("cable")).toBe(true);
    expect(e0.cable).not.toBeNull();
    da.elegir(1);
    expect(e0.cable).toBeNull();
    expect(vistos).toEqual([da.editor]);
  });

  it("un Editor con el historial de otro documento no se arma", () => {
    const otro = new Historial(documentoNuevo());
    expect(() => new Editor(documentoNuevo(), 0, { historial: otro })).toThrow();
  });
});

describe("DocumentoAbierto: deshacer y rehacer cambian a la hoja del paso (ajuste 1)", () => {
  it("deshacer algo de otra hoja la pone a la vista y lo deshace ahí; rehacer igual", () => {
    const da = abierto(3);
    const [h0, , h2] = da.documento.hojas as [Hoja, Hoja, Hoja];
    const a = poner(da, LAMPARA);
    da.elegir(2);
    const b = poner(da, LAMPARA, 4, 0);
    da.elegir(1);
    const vistas: number[] = [];
    da.alCambiarActiva = () => vistas.push(da.indiceActiva);

    expect(da.deshacer()!.componentes).toEqual([b]);
    expect(da.activa).toBe(h2);
    expect(h2.componentes).toEqual([]);
    expect(da.deshacer()!.componentes).toEqual([a]);
    expect(da.activa).toBe(h0);
    expect(da.deshacer()).toBeNull();

    da.elegir(1);
    expect(da.rehacer()!.componentes).toEqual([a]);
    expect(da.activa).toBe(h0);
    expect(da.rehacer()!.componentes).toEqual([b]);
    expect(da.activa).toBe(h2);
    expect(vistas).toEqual([2, 0, 1, 0, 2]);
  });

  it("también desde el editor a la vista (Ctrl+Z y los botones van a él): le pasa el paso al documento", () => {
    const da = abierto(2);
    const a = poner(da, LAMPARA);
    da.elegir(1);
    const e1 = da.editor;
    expect(e1.accion("deshacer")).toBe(true);
    expect(da.indiceActiva).toBe(0);
    expect(da.documento.hojas[0]!.componentes.map((c) => c.id)).not.toContain(a);
    // Ahora el editor a la vista es el de la hoja 1: rehacer desde el de la hoja 2 también cambia.
    da.elegir(1);
    expect(e1.rehacer()!.componentes).toEqual([a]);
    expect(da.indiceActiva).toBe(0);
  });

  it("los pasos de la hoja a la vista no cambian de hoja", () => {
    const da = abierto(2);
    da.elegir(1);
    let cambios = 0;
    da.alCambiarActiva = () => cambios++;
    poner(da, LAMPARA);
    da.deshacer();
    da.rehacer();
    expect(cambios).toBe(0);
    expect(da.indiceActiva).toBe(1);
  });
});

describe("DocumentoAbierto: comandos de hoja", () => {
  it("agregar pone la hoja nueva a la vista; deshacer la saca y vuelve a la de antes", () => {
    const da = abierto(2);
    let hojasAvisadas = 0;
    let historialAvisado = 0;
    da.alCambiarHojas = () => hojasAvisadas++;
    da.alCambiarHistorial = () => historialAvisado++;
    expect(da.agregar()).not.toBeNull();
    expect(nombres(da)).toEqual(["Hoja 1", "Hoja 2", "Hoja 3"]);
    expect(da.indiceActiva).toBe(2);
    expect(da.puedeDeshacer).toBe(true);
    da.deshacer();
    expect(nombres(da)).toEqual(["Hoja 1", "Hoja 2"]);
    expect(da.indiceActiva).toBe(1);
    expect(hojasAvisadas).toBe(2);
    expect(historialAvisado).toBe(2);
  });

  it("borrar la hoja a la vista pasa a la vecina y suelta su editor; deshacer la trae (el mismo objeto) con su contenido", () => {
    const da = abierto(3);
    da.elegir(1);
    const h1 = da.activa;
    poner(da, BOBINA);
    const e1 = da.editor;
    expect(da.borrar(1)).toBe(true);
    expect(da.armado(h1)).toBeUndefined();
    expect(da.indiceActiva).toBe(1);
    expect(nombres(da)).toEqual(["Hoja 1", "Hoja 3"]);
    da.deshacer();
    expect(da.documento.hojas[1]).toBe(h1);
    expect(da.activa).toBe(h1);
    expect(etiquetasDe(h1)).toEqual(["K1"]);
    // Un editor nuevo (el de antes se soltó).
    expect(da.editor).not.toBe(e1);
    // La última hoja, al borrarse, deja la anterior a la vista.
    da.elegir(2);
    da.borrar(2);
    expect(da.indiceActiva).toBe(1);
  });

  it("no borra la única hoja", () => {
    const da = abierto(1);
    expect(da.borrar(0)).toBe(false);
    expect(da.puedeDeshacer).toBe(false);
  });

  it("renombrar: el motivo si no entra (sin paso); el mismo nombre no deja paso; deshacer vuelve el de antes", () => {
    const da = abierto(2);
    expect(da.renombrar(0, "  ")).toBe("El nombre de la hoja no puede quedar vacío");
    expect(da.renombrar(0, "hoja 2")).toBe("Ya hay una hoja «Hoja 2»");
    expect(da.renombrar(0, " Hoja 1 ")).toBeNull();
    expect(da.puedeDeshacer).toBe(false);
    expect(da.renombrar(1, " Potencia ")).toBeNull();
    expect(nombres(da)).toEqual(["Hoja 1", "Potencia"]);
    expect(da.indiceActiva).toBe(1);
    da.deshacer();
    expect(nombres(da)).toEqual(["Hoja 1", "Hoja 2"]);
  });

  it("mover deja a la vista la hoja movida; su editor sigue siendo el mismo", () => {
    const da = abierto(3);
    const e0 = da.editor;
    const h0 = da.activa;
    expect(da.mover(0, 2)).toBe(true);
    expect(nombres(da)).toEqual(["Hoja 2", "Hoja 3", "Hoja 1"]);
    expect(da.activa).toBe(h0);
    expect(da.indiceActiva).toBe(2);
    expect(da.editor).toBe(e0);
    expect(da.mover(1, 1)).toBe(false);
    expect(da.mover(0, 3)).toBe(false);
    da.deshacer();
    expect(nombres(da)).toEqual(["Hoja 1", "Hoja 2", "Hoja 3"]);
  });

  it("los pasos de componentes siguen valiendo después de mover hojas (índices por orden inverso)", () => {
    const da = abierto(3);
    da.elegir(2);
    const a = poner(da, LAMPARA);
    const h2 = da.activa;
    da.mover(2, 0);
    da.elegir(1);
    // Deshacer el mover y luego el colocar: el colocar es de la hoja que volvió a su lugar.
    da.deshacer();
    da.deshacer();
    expect(h2.componentes).toEqual([]);
    expect(da.activa).toBe(h2);
    da.rehacer();
    expect(h2.componentes.map((c) => c.id)).toEqual([a]);
  });

  it("el documento queda modificado con un comando de hoja y `cambios` es del documento", () => {
    const da = abierto(1);
    expect(da.modificado).toBe(false);
    const antes = da.cambios;
    da.agregar();
    expect(da.modificado).toBe(true);
    expect(da.cambios).toBe(antes + 1);
    // Cambiar de hoja no cuenta.
    da.elegir(0);
    expect(da.cambios).toBe(antes + 1);
    expect(da.editor.cambios).toBe(da.cambios);
    da.marcarGuardado(da.tomarMarca());
    expect(da.modificado).toBe(false);
    da.deshacer();
    expect(da.modificado).toBe(true);
  });

  it("en Simular las hojas no cambian", () => {
    const { doc } = marchaParada();
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    const da = new DocumentoAbierto(doc);
    expect(da.editor.entrarSimulacion()).toBeNull();
    expect(da.bloqueado).toBe(true);
    expect(da.elegir(1)).toBe(false);
    expect(da.agregar()).toBeNull();
    expect(da.borrar(1)).toBe(false);
    expect(da.mover(0, 1)).toBe(false);
    expect(da.renombrar(1, "Otra")).toBe("En Simular no se cambian las hojas");
    da.editor.salirSimulacion();
    expect(da.elegir(1)).toBe(true);
  });
});

describe("DocumentoAbierto: numeración por documento", () => {
  it("colocar en otra hoja sigue el número; pegar renumera lo que ya está en otra hoja", () => {
    const da = abierto(2);
    const k = poner(da, BOBINA);
    poner(da, PULSADOR_NA, 4, 0);
    da.elegir(1);
    poner(da, BOBINA);
    expect(etiquetasDe(da.activa)).toEqual(["K2"]);
    // Pegar la K1 de la hoja 1 en la hoja 2: entra como K3.
    const recorte = recortar(da.documento.hojas[0]!, [k]);
    da.editor.ejecutar(da.editor.etiquetas.pegado(recorte, 0, 6).comando);
    expect(etiquetasDe(da.activa)).toEqual(["K2", "K3"]);
    // Borrar la K1 de la hoja 1 (desde la hoja 1) libera el número para la hoja 2.
    da.elegir(0);
    da.editor.ejecutar(new Borrar([k]));
    da.elegir(1);
    poner(da, BOBINA, 8, 0);
    expect(etiquetasDe(da.activa)).toEqual(["K2", "K3", "K1"]);
  });

  it("Etiquetar los vacíos mira todas las hojas", () => {
    const da = abierto(2);
    poner(da, BOBINA);
    da.elegir(1);
    const ed = da.editor;
    ed.ejecutar(colocar(da.documento, { tipo: BOBINA, x: 0, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }, 1));
    expect(ed.etiquetarVacios()).toBe(true);
    expect(etiquetasDe(da.activa)).toEqual(["K2"]);
  });
});

describe("Simular solo la hoja activa (I4a, hasta I4b)", () => {
  it("«Simulando solo la hoja N» si otra hoja tiene componentes", () => {
    const doc = documentoNuevo();
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    expect(textoSimulandoSolo(doc, 0)).toBeNull();
    colocar(doc, { tipo: LAMPARA, x: 0, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }, 1).aplicar(doc);
    expect(textoSimulandoSolo(doc, 0)).toBe("Simulando solo la hoja 1");
    expect(textoSimulandoSolo(doc, 1)).toBeNull();
    colocar(doc, { tipo: LAMPARA, x: 4, y: 0, rot: 0, espejado: false, etiqueta: "", params: {} }, 0).aplicar(doc);
    expect(textoSimulandoSolo(doc, 1)).toBe("Simulando solo la hoja 2");
  });
});

// ── Al azar ────────────────────────────────────────────────────────────────

/** Generador de números con semilla (mulberry32), como en seguir.test.ts. */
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

const SEMILLA = 20261204;
const OPERACIONES = 400;

/** Las hojas como texto (nombres, orden y contenido): los contadores solo suben y deshacer no los baja. */
const foto = (doc: Documento) => JSON.stringify(doc.hojas);

/** Lo que dice un editor de su hoja: escena, avisos, referencias y la memoria de etiquetas. */
function estadoEditor(ed: Editor): unknown {
  const h = ed.hojaEditada!;
  const e = ed.escena;
  const caja = e.caja;
  return JSON.parse(
    JSON.stringify({
      componentes: h.componentes.map((c) => e.obtener(c.id)),
      cables: h.cables.map((w) => e.obtenerCable(w.id)),
      cantidades: [e.cantidad, e.cantidadCables, e.cantidadUniones],
      caja,
      uniones: caja ? e.unionesEn(caja).map((u) => JSON.stringify(u)).sort() : [],
      avisos: ed.avisos.lista(),
      cuenta: ed.avisos.cuenta,
      referencias: [...ed.referencias.todas()].sort(([a], [b]) => a.localeCompare(b)),
      usadas: [...ed.etiquetas.usadas].sort(),
    }),
  );
}

/** Dos titulares del documento (en cualquier hoja) con la misma etiqueta no vacía; vacío si no hay. */
function repetidas(doc: Documento): string[] {
  const vistas = new Map<string, string>();
  const salida: string[] = [];
  for (const h of doc.hojas) {
    for (const c of h.componentes) {
      const d = buscarSimbolo(c.tipo)!;
      if (esFuente(d) || !esTitular(d)) continue;
      const e = normalizarEtiqueta(c.etiqueta);
      if (e === "") continue;
      const otro = vistas.get(e);
      if (otro) salida.push(`${otro} y ${c.id} dicen "${e}"`);
      vistas.set(e, c.id);
    }
  }
  return salida;
}

describe("DocumentoAbierto al azar, con semilla fija", () => {
  it(`${OPERACIONES} operaciones en 3 hojas (semilla ${SEMILLA}): los mismos estados que una pila, la hoja del paso a la vista, cada editor como uno nuevo y la numeración por documento`, () => {
    const azar = generador(SEMILLA);
    const entero = (min: number, max: number) => min + Math.floor(azar() * (max - min + 1));
    const elegir = <T>(lista: readonly T[]): T => lista[Math.floor(azar() * lista.length)]!;

    const { doc } = marchaParada();
    const da = abierto(3, doc);
    const hechos = () => (da.historial as unknown as { hechos: unknown[] }).hechos.length;

    // El modelo: los estados del documento en orden y en cuál está.
    const estados = [foto(doc)];
    /** La hoja de cada paso (la de los componentes); null en los de hoja. */
    const hojaDelPaso: (Hoja | null)[] = [null];
    let pos = 0;
    const hechas: Record<string, number> = {
      colocar: 0,
      borrar: 0,
      duplicar: 0,
      pegarDeOtra: 0,
      elegir: 0,
      agregar: 0,
      renombrar: 0,
      renombrarRechazado: 0,
      borrarHoja: 0,
      mover: 0,
      deshacer: 0,
      deshacerDesdeEditor: 0,
      rehacer: 0,
      deshacerOtraHoja: 0,
    };

    /** Después de algo que pudo apilar un paso: si apiló, es un estado nuevo; si no, nada cambió. */
    const registrar = (antes: number, hoja: Hoja | null) => {
      if (hechos() === antes + 1) {
        estados.length = pos + 1;
        hojaDelPaso.length = pos + 1;
        estados.push(foto(doc));
        hojaDelPaso.push(hoja);
        pos++;
        return true;
      }
      expect(hechos()).toBe(antes);
      expect(foto(doc)).toBe(estados[pos]);
      return false;
    };

    const algunos = (h: Hoja): string[] => {
      const ids = new Set<string>();
      const n = entero(1, Math.min(4, h.componentes.length));
      while (ids.size < n) ids.add(elegir(h.componentes).id);
      return [...ids];
    };

    for (let k = 0; k < OPERACIONES; k++) {
      const r = azar();
      const ed = da.editor;
      const h = da.activa;
      const antes = hechos();
      if (r < 0.22) {
        const tipo = elegir([BOBINA, BOBINA, PULSADOR_NA, LAMPARA, AUXILIAR]);
        const sinEtiqueta = azar() < 0.15;
        const etiqueta = sinEtiqueta ? "" : ed.etiquetas.alColocar(def(tipo));
        ed.ejecutar(colocar(doc, { tipo, x: entero(-40, 40), y: entero(-40, 40), rot: 0, espejado: false, etiqueta, params: {} }, da.indiceActiva));
        registrar(antes, h);
        hechas.colocar!++;
      } else if (r < 0.3) {
        if (h.componentes.length === 0) continue;
        ed.ejecutar(new Borrar(algunos(h)));
        registrar(antes, h);
        hechas.borrar!++;
      } else if (r < 0.37) {
        if (h.componentes.length === 0) continue;
        ed.ejecutar(ed.etiquetas.pegado(recortar(h, algunos(h)), 3, 3).comando);
        registrar(antes, h);
        hechas.duplicar!++;
      } else if (r < 0.44) {
        const otra = elegir(doc.hojas);
        if (otra === h || otra.componentes.length === 0) continue;
        ed.ejecutar(ed.etiquetas.pegado(recortar(otra, algunos(otra)), entero(-20, 20), entero(-20, 20)).comando);
        registrar(antes, h);
        hechas.pegarDeOtra!++;
      } else if (r < 0.54) {
        if (da.elegir(entero(0, doc.hojas.length - 1))) hechas.elegir!++;
        expect(hechos()).toBe(antes);
      } else if (r < 0.58) {
        if (doc.hojas.length >= 5) continue;
        da.agregar();
        expect(registrar(antes, null)).toBe(true);
        expect(da.activa).toBe(doc.hojas.at(-1));
        hechas.agregar!++;
      } else if (r < 0.62) {
        const i = entero(0, doc.hojas.length - 1);
        const motivo = da.renombrar(i, elegir(["Mando", "Potencia", "mando", "  ", "Hoja 2", " Señales "]));
        if (registrar(antes, null)) hechas.renombrar!++;
        else if (motivo) hechas.renombrarRechazado!++;
      } else if (r < 0.65) {
        if (doc.hojas.length <= 1) continue;
        const i = entero(0, doc.hojas.length - 1);
        const borrada = doc.hojas[i]!;
        expect(da.borrar(i)).toBe(true);
        registrar(antes, null);
        expect(da.armado(borrada)).toBeUndefined();
        hechas.borrarHoja!++;
      } else if (r < 0.69) {
        if (doc.hojas.length <= 1) continue;
        const d = entero(0, doc.hojas.length - 1);
        const a = entero(0, doc.hojas.length - 1);
        if (d === a) continue;
        const movida = doc.hojas[d]!;
        expect(da.mover(d, a)).toBe(true);
        registrar(antes, null);
        expect(da.activa).toBe(movida);
        hechas.mover!++;
      } else if (r < 0.86) {
        const desdeEditor = azar() < 0.5;
        const cambio = desdeEditor ? ed.deshacer() : da.deshacer();
        if (pos === 0) {
          expect(cambio).toBeNull();
          continue;
        }
        expect(cambio).not.toBeNull();
        const hoja = hojaDelPaso[pos];
        pos--;
        expect(foto(doc), `deshacer, operación ${k}`).toBe(estados[pos]);
        if (hoja) {
          expect(da.activa, `deshacer cambia a la hoja del paso, operación ${k}`).toBe(hoja);
          if (hoja !== h) hechas.deshacerOtraHoja!++;
        }
        hechas[desdeEditor ? "deshacerDesdeEditor" : "deshacer"]!++;
      } else {
        const cambio = azar() < 0.5 ? ed.rehacer() : da.rehacer();
        if (pos === estados.length - 1) {
          expect(cambio).toBeNull();
          continue;
        }
        expect(cambio).not.toBeNull();
        pos++;
        expect(foto(doc), `rehacer, operación ${k}`).toBe(estados[pos]);
        const hoja = hojaDelPaso[pos];
        if (hoja) expect(da.activa, `rehacer cambia a la hoja del paso, operación ${k}`).toBe(hoja);
        hechas.rehacer!++;
      }

      // Después de cada operación: la hoja a la vista está en el documento, solo hay
      // editores de hojas que están, cada uno dice lo mismo que uno nuevo, y no hay
      // dos titulares con la misma etiqueta en todo el documento.
      expect(doc.hojas).toContain(da.activa);
      expect(da.armados).toBeLessThanOrEqual(doc.hojas.length);
      for (const hoja of doc.hojas) {
        const armado = da.armado(hoja);
        if (!armado) continue;
        armado.etiquetas.invalidar();
        expect(estadoEditor(armado), `editor de «${hoja.nombre}», operación ${k}`).toEqual(estadoEditor(new Editor(doc, hoja)));
      }
      expect(repetidas(doc), `operación ${k}`).toEqual([]);
    }

    for (const [operacion, n] of Object.entries(hechas)) expect(n, operacion).toBeGreaterThan(0);

    // Deshacer todo vuelve al documento del principio; rehacer todo, al último.
    while (da.deshacer());
    expect(foto(doc)).toBe(estados[0]);
    while (da.rehacer());
    expect(foto(doc)).toBe(estados.at(-1));
  });
});
