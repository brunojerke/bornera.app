// Paso de la cuadrícula (I5d1, plan-I5d §4, ajuste 3): con 5 o 10 mm,
// colocar, pegar y arrastrar van de a un paso; el cable y reconectar siguen
// ajustando a la unidad, así un borne en una unidad impar recibe cables. Las
// coordenadas del .brn siguen en unidades de 2,5 mm.

import { describe, expect, it } from "vitest";
import { colocar } from "../../core/model/comandos";
import type { Componente } from "../../core/model/documento";
import type { Caja } from "../../render/camara";
import { BOBINA_CONTACTOR } from "../../core/symbols";
import { documentoNuevo, Editor, type DestinoVista } from "../editor";
import { ajustarAGrilla } from "./colocar";
import type { EventoHerramienta } from "./tipos";

class VistaFalsa implements DestinoVista {
  invalidarRegion(_caja: Caja): void {}
  invalidar(): void {}
}

const ev = (x: number, y: number, ajuste: number, botones = 1): EventoHerramienta => ({ x, y, boton: 0, botones, mayus: false, ctrl: false, escala: 20, ajuste });

const bobina = (x: number, y: number, etiqueta: string): Omit<Componente, "id"> => ({
  tipo: "contactor.bobina",
  x,
  y,
  rot: 0,
  espejado: false,
  etiqueta,
  params: {},
});

function armar() {
  const editor = new Editor(documentoNuevo());
  editor.vista = new VistaFalsa();
  const doc = editor.documento;
  // K1 en una unidad impar (x = 1); K2 en (10, 0). A1 está en (x, −2), A2 en (x, 2).
  editor.ejecutar(colocar(doc, bobina(1, 0, "K1")));
  editor.ejecutar(colocar(doc, bobina(10, 0, "K2")));
  return { editor, doc, hoja: doc.hojas[0]! };
}

describe("ajustarAGrilla con paso", () => {
  it("redondea al múltiplo del paso, sin −0", () => {
    expect(ajustarAGrilla(2.9)).toBe(3);
    expect(ajustarAGrilla(2.9, 2)).toBe(2);
    expect(ajustarAGrilla(3.1, 2)).toBe(4);
    expect(ajustarAGrilla(5.9, 4)).toBe(4);
    expect(ajustarAGrilla(6.1, 4)).toBe(8);
    expect(Object.is(ajustarAGrilla(-0.4, 2), 0)).toBe(true);
  });
});

describe("paso 5 mm: arrastrar y cablear", () => {
  it("un componente movido con paso 5 mm se corre de a 2 unidades y conserva su unidad impar", () => {
    const { editor, hoja } = armar();
    const k1 = hoja.componentes[0]!;
    const s = editor.seleccionar;
    editor.aplicar(s.presionar(ev(1.2, 0.3, 2)));
    for (const [x, y] of [
      [2, 1],
      [3.4, 2.2],
      [5.3, 3.1],
    ]) editor.aplicar(s.mover(ev(x!, y!, 2)));
    editor.aplicar(s.soltar(ev(5.3, 3.1, 2)));
    // dx = 4,1 → 4; dy = 2,8 → 2 (de a 2 unidades): de (1, 0) a (5, 2).
    expect([k1.x, k1.y]).toEqual([5, 2]);
    expect(k1.x % 2).toBe(1);
  });

  it("su borne en unidad impar recibe un cable aunque el paso sea 5 o 10 mm (el borne manda)", () => {
    for (const paso of [2, 4]) {
      const { editor, hoja } = armar();
      const k1 = hoja.componentes[0]!;
      // Lo movemos con paso: queda en x impar.
      const s = editor.seleccionar;
      editor.aplicar(s.presionar(ev(1, 0, paso)));
      editor.aplicar(s.mover(ev(1 + paso, 0, paso)));
      editor.aplicar(s.soltar(ev(1 + paso, 0, paso)));
      expect(k1.x).toBe(1 + paso);
      expect(k1.x % 2).toBe(1);
      // Cable de K1.A2 (impar, 2) a K2.A2 (10, 2), con el ajuste del paso en los eventos.
      editor.accion("cable");
      const h = editor.activa;
      for (const [x, y] of [
        [k1.x + 0.2, 2.1],
        [10.1, 1.9],
      ]) {
        editor.aplicar(h.presionar(ev(x!, y!, paso, 0)));
        editor.aplicar(h.soltar(ev(x!, y!, paso, 0)));
      }
      expect(hoja.cables.length).toBe(1);
      const w = hoja.cables[0]!;
      expect(w.desde).toEqual({ tipo: "borne", comp: k1.id, borne: "A2" });
      expect(w.hasta).toEqual({ tipo: "borne", comp: hoja.componentes[1]!.id, borne: "A2" });
    }
  });
});

describe("paso 10 mm: colocar", () => {
  it("el símbolo nuevo cae en un múltiplo de 4 unidades", () => {
    const { editor, hoja } = armar();
    const h = editor.iniciarColocar(BOBINA_CONTACTOR, "clic");
    expect(h).not.toBeNull();
    editor.aplicar(h!.mover(ev(17.3, 9.2, 4, 0)));
    editor.aplicar(h!.presionar(ev(17.3, 9.2, 4, 0)));
    editor.aplicar(h!.soltar(ev(17.3, 9.2, 4, 0)));
    const nuevo = hoja.componentes.at(-1)!;
    expect([nuevo.x, nuevo.y]).toEqual([16, 8]);
  });
});
