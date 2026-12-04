import { describe, expect, it } from "vitest";
import { bancoMando } from "../editor/bancoMando";
import { Editor } from "../editor/editor";
import { celdaK, textoFase4 } from "./fase4";
import type { MuestraS4 } from "./fase5";
import { DISPAROS_S10, filasInterfaz, filasS10, notasInterfaz, notasS10, PASOS_S9, TOPES_INTERFAZ_NETBOOK } from "./faseInterfaz";

const escena = { componentes: 2000, cables: 2200, cadena: 100 };
const m = (cuadro: number, gesto: number): MuestraS4 => ({ cuadro, gesto, cuadros: 3 });

describe("filasInterfaz (S9)", () => {
  it("da el máximo de cuadro y de gesto con el tope de la netbook", () => {
    const [f] = filasInterfaz([m(2, 5), m(4.25, 9), m(3, 12.5)], escena);
    expect([f!.id, f!.medida, f!.tope, f!.valor, f!.resultado]).toEqual(["S9", "máx. de cuadro / por gesto de 3", "≤ 33 / 100 ms", "4,3 / 12,5 ms", "pasa"]);
  });

  it("no pasa si uno de los dos pasa el tope, ni sin muestras", () => {
    const [c, g] = TOPES_INTERFAZ_NETBOOK.S9;
    expect(filasInterfaz([m(c, g)], escena)[0]!.resultado).toBe("pasa");
    expect(filasInterfaz([m(c + 0.1, 1)], escena)[0]!.resultado).toBe("no pasa");
    expect(filasInterfaz([m(1, g + 0.1)], escena)[0]!.resultado).toBe("no pasa");
    expect(filasInterfaz([], escena)[0]!.resultado).toBe("no pasa");
  });

  it("40 Pasos; la fila entra en la tabla, sin K", () => {
    expect(PASOS_S9).toBe(40);
    const filas = filasInterfaz([m(2, 5)], escena);
    expect(celdaK("S9", filas[0]!.valor)).toBe("—");
    const t = textoFase4(filas, "Probar la fase Interfaz · x · 1 s", notasInterfaz([m(2, 5)], escena));
    expect(t.split("\n").find((l) => l.startsWith("| S9 |"))!.split("|").slice(1, -1)).toHaveLength(7);
  });
});

describe("filasS10", () => {
  const m10 = (...cuadros: number[]) => ({ cuadros, clics: [2, 3.5], componentes: 2000, cables: 3512 });

  it("da la mediana y el máximo de los cuadros con el tope de la netbook; entra en la tabla, sin K", () => {
    const [f] = filasS10(m10(1, 2, 4.25));
    expect([f!.id, f!.medida, f!.tope, f!.valor, f!.resultado]).toEqual(["S10", "mediana / máx. de 3 cuadros", "máx. ≤ 33 ms", "2,0 / 4,3 ms", "pasa"]);
    expect(celdaK("S10", f!.valor)).toBe("—");
    expect(notasS10(m10(1))[0]).toContain("2000 componentes + 3512 cables");
    expect(DISPAROS_S10).toBe(5);
  });

  it("no pasa sobre el tope ni sin muestras", () => {
    expect(filasS10(m10(TOPES_INTERFAZ_NETBOOK.S10))[0]!.resultado).toBe("pasa");
    expect(filasS10(m10(1, TOPES_INTERFAZ_NETBOOK.S10 + 0.1))[0]!.resultado).toBe("no pasa");
    expect(filasS10(m10())[0]!.resultado).toBe("no pasa");
  });
});

describe("la escena de S9", () => {
  it("en Pausa y con el pulsador apretado, cada Paso mueve un relé de la cadena, los 100", () => {
    const banco = bancoMando();
    const ed = new Editor(banco.doc);
    expect(ed.entrarSimulacion(undefined, { pausada: true })).toBeNull();
    ed.reanudarSimulacion();
    ed.pausarSimulacion();
    ed.presionarPulsador(banco.cadena.pulsador);
    const movidos: string[] = [];
    while (ed.simulacion!.pendiente) {
      expect(ed.pasoSimulacion()).toBe(true);
      movidos.push(/^Paso \d+: entró (\S+) /.exec(ed.simulacion!.textoEstado()!)![1]!);
    }
    expect(movidos).toEqual(banco.cadena.bobinas);
  });
});
