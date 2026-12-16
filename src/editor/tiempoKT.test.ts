// Tiempo del KT en Propiedades, en el editor (T58, docs/plan-T58.md): un
// cambio es un paso (deshacer/rehacer, marca de sin guardar), no en Simular;
// el panel lo muestra en la bobina (editable) y en su 15-16-18 (el de la
// bobina, aunque esté en otra hoja, también tras deshacer y Renumerar); va al
// `.brn` como texto con punto; y el motor usa el tiempo nuevo.
import { describe, expect, it } from "vitest";
import { crearDocumento, type Cable, type Componente, type Documento, type Hoja } from "../core/model/documento";
import { deserializar } from "../core/io/deserializar";
import { serializar } from "../core/io/serializar";
import { dibujoDe } from "./dibujoSimulacion";
import { DocumentoAbierto } from "./documentoAbierto";
import { documentoNuevo, Editor } from "./editor";
import { RelojSimulado } from "./parpadeo";

const comp = (id: string, tipo: string, etiqueta: string, params: Record<string, string> = {}, x = 0): Componente => ({ id, tipo, x, y: 0, rot: 0, espejado: false, etiqueta, params });

/** S1 → KT1 (a la conexión, 5 s) → 15-18 → H1, como `editor/kt.test.ts`. */
function hoja(tiempo = "5"): Hoja {
  const componentes = [
    comp("l", "fuente.fase", "L"),
    comp("n", "fuente.neutro", "N"),
    comp("s", "pulsador.na", "S1"),
    comp("t", "kt.bobina_conexion", "KT1", { tiempo }),
    comp("c", "kt.conmutado_conexion", "KT1"),
    comp("h", "senalizacion.lampara", "H1"),
  ];
  const nodos = [["l:L", "s:13", "c:15"], ["s:14", "t:A1"], ["c:18", "h:X1"], ["t:A2", "h:X2", "n:N"]];
  const cables: Cable[] = [];
  const extremo = (s: string) => {
    const [c, borne] = s.split(":") as [string, string];
    return { tipo: "borne" as const, comp: c, borne };
  };
  for (const nodo of nodos) for (let i = 1; i < nodo.length; i++) cables.push({ id: `w${cables.length + 1}`, desde: extremo(nodo[i - 1]!), hasta: extremo(nodo[i]!), codos: [] });
  return { nombre: "Hoja 1", componentes, cables };
}

function editor(tiempo = "5"): Editor {
  const doc = documentoNuevo();
  doc.hojas[0] = hoja(tiempo);
  return new Editor(doc);
}

function tiempoDe(ed: Editor, id: string) {
  ed.seleccionarIds([id]);
  return ed.resumenSeleccion().unico!.tiempo;
}

const pasos = (ed: Editor) => (ed.historial as unknown as { hechos: unknown[] }).hechos.length;

describe("cambiar el tiempo en el editor (T58)", () => {
  it("un paso, marca de sin guardar, deshacer y rehacer", () => {
    const ed = editor();
    expect(ed.cambiarParametro("t", "tiempo", "2.5")).toBe(true);
    expect(pasos(ed)).toBe(1);
    expect(ed.modificado).toBe(true);
    expect(tiempoDe(ed, "t")).toEqual({ texto: "2.5", enBobina: true });
    expect(ed.accion("deshacer")).toBe(true);
    expect([tiempoDe(ed, "t")?.texto, ed.modificado]).toEqual(["5", false]);
    expect(ed.accion("rehacer")).toBe(true);
    expect(tiempoDe(ed, "t")?.texto).toBe("2.5");
  });

  it("el mismo valor, un id que no está o en Simular: no hace nada", () => {
    const ed = editor();
    expect(ed.cambiarParametro("t", "tiempo", "5")).toBe(false);
    expect(ed.cambiarParametro("x", "tiempo", "3")).toBe(false);
    expect(ed.entrarSimulacion()).toBeNull();
    expect(ed.cambiarParametro("t", "tiempo", "3")).toBe(false);
    ed.salirSimulacion();
    expect([pasos(ed), ed.modificado]).toEqual([0, false]);
  });

  it("el panel: en la bobina editable; en el 15-16-18, el de su bobina; en lo demás, nada", () => {
    const ed = editor();
    expect(tiempoDe(ed, "c")).toEqual({ texto: "5", enBobina: false });
    ed.cambiarParametro("t", "tiempo", "1.235");
    expect(tiempoDe(ed, "c")).toEqual({ texto: "1.235", enBobina: false });
    expect([tiempoDe(ed, "s"), tiempoDe(ed, "h")]).toEqual([null, null]);
  });

  /** Un editor sobre la hoja de siempre, retocada antes de abrirlo. */
  function editorCon(retocar: (h: Hoja) => void): Editor {
    const doc = documentoNuevo();
    doc.hojas[0] = hoja();
    retocar(doc.hojas[0]);
    return new Editor(doc);
  }

  it("el 15-16-18 sin bobina, con dos o con una de contactor: «—» (null)", () => {
    expect(tiempoDe(editorCon((h) => h.componentes.push(comp("c2", "kt.conmutado_conexion", "KT9"))), "c2")?.texto).toBeNull();
    expect(tiempoDe(editorCon((h) => h.componentes.push(comp("t2", "kt.bobina_conexion", "KT1", { tiempo: "3" }))), "c")?.texto).toBeNull();
    expect(tiempoDe(editorCon((h) => (h.componentes.find((k) => k.id === "t")!.tipo = "contactor.bobina")), "c")?.texto).toBeNull();
  });

  it("sin `tiempo` escrito (un .brn a mano): muestra 5, el de simular", () => {
    expect(tiempoDe(editorCon((h) => (h.componentes.find((k) => k.id === "t")!.params = {})), "t")?.texto).toBe("5");
  });

  it("un tiempo que no vale del .brn da R2; cambiarlo a uno que vale lo saca", () => {
    const ed = editor("abc");
    const r2 = () => ed.avisos.de("t").filter((a) => a.regla === "R2").length;
    expect(r2()).toBe(1);
    ed.cambiarParametro("t", "tiempo", "2");
    expect(r2()).toBe(0);
    ed.accion("deshacer");
    expect(r2()).toBe(1);
  });

  it("el motor usa el tiempo nuevo: KT de 2 s vence a los 2000 ms", () => {
    const ed = editor();
    ed.cambiarParametro("t", "tiempo", "2");
    const reloj = new RelojSimulado(true);
    ed.relojParpadeo = reloj;
    ed.vista = { invalidarRegion: () => {}, invalidar: () => {} };
    expect(ed.entrarSimulacion()).toBeNull();
    const accionado = () => dibujoDe(ed.simulacion!.sim).componentes.get("c")?.accionado === true;
    ed.presionarPulsador("s", true);
    reloj.avanzar(1999);
    expect(accionado()).toBe(false);
    reloj.avanzar(1);
    expect([accionado(), ed.simulacion!.sim.tiempo]).toEqual([true, 2000]);
    ed.salirSimulacion();
  });
});

describe("el contacto en otra hoja (T58, ajuste 2)", () => {
  function dosHojas(): Documento {
    const doc = crearDocumento({ titulo: "", autor: "", fecha: "2026-12-16" });
    doc.hojas = [
      { nombre: "Hoja 1", componentes: [comp("t", "kt.bobina_conexion", "KT7", { tiempo: "5" }), comp("k", "contactor.bobina", "K3", {}, 10)], cables: [] },
      { nombre: "Hoja 2", componentes: [comp("c", "kt.conmutado_conexion", "KT7")], cables: [] },
    ];
    return doc;
  }

  it("cambiar, deshacer desde la otra hoja y Renumerar: el contacto muestra el de su bobina", () => {
    const da = new DocumentoAbierto(dosHojas());
    expect(da.editor.cambiarParametro("t", "tiempo", "2.5")).toBe(true);
    da.elegir(1);
    expect(tiempoDe(da.editor, "c")).toEqual({ texto: "2.5", enBobina: false });
    // Deshacer desde la hoja 2 un paso de la hoja 1 la trae a la vista (I4a); el contacto se pone al día.
    expect(da.editor.accion("deshacer")).toBe(true);
    expect(da.indiceActiva).toBe(0);
    da.elegir(1);
    expect(tiempoDe(da.editor, "c")?.texto).toBe("5");
    expect(da.editor.accion("rehacer")).toBe(true);
    da.elegir(1);
    expect(tiempoDe(da.editor, "c")?.texto).toBe("2.5");
    const r = da.planRenumerar();
    expect(da.renumerar(r.comando!)).toBe(true);
    expect(da.documento.hojas.map((h) => h.componentes.map((k) => k.etiqueta))).toEqual([["KT1", "K1"], ["KT1"]]);
    da.elegir(1);
    expect(tiempoDe(da.editor, "c")?.texto).toBe("2.5");
  });
});

describe("guardar y abrir (T58)", () => {
  /** Bobina y 15-16-18 sueltos (la hoja de arriba tiene todo en 0, 0: sus cables no se guardan). */
  function sueltos(tiempo: string): Editor {
    const doc = documentoNuevo();
    doc.hojas[0]!.componentes.push(comp("t", "kt.bobina_conexion", "KT1", { tiempo }), comp("c", "kt.conmutado_conexion", "KT1", {}, 10));
    return new Editor(doc);
  }

  it("«2.5» va al .brn como texto y vuelve igual; un .brn con «5» (T55–T57) abre y se ve 5", () => {
    const ed = sueltos("5");
    ed.cambiarParametro("t", "tiempo", "2.5");
    const texto = serializar(ed.documento);
    expect(texto).toMatch(/"tiempo": ?"2\.5"/);
    const r = deserializar(texto);
    expect(r.ok ? [] : r.errores).toEqual([]);
    if (!r.ok) return;
    expect(tiempoDe(new Editor(r.documento), "t")?.texto).toBe("2.5");
    const viejo = deserializar(serializar(sueltos("5").documento));
    expect(viejo.ok).toBe(true);
    if (viejo.ok) expect([tiempoDe(new Editor(viejo.documento), "t")?.texto, tiempoDe(new Editor(viejo.documento), "c")?.texto]).toEqual(["5", "5"]);
  });
});
