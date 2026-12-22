// Dónde va la cuenta del KT (T59, ajuste 3): no tapa la etiqueta, los nombres
// de los bornes, la lista de referencias ni el símbolo, en las 8 posiciones
// (4 giros, con y sin espejar), y mide lo que la etiqueta (escala con el zoom).
import { describe, expect, it } from "vitest";
import { BOBINA_KT_CONEXION, BOBINA_KT_DESCONEXION, type Rotacion } from "../core/symbols";
import type { Caja } from "./camara";
import type { InfoDinamico } from "./capas";
import { dibujarCuentas } from "./cuentas";
import type { EscenaEditable } from "./escenaEditable";
import type { Renderer } from "./renderer";
import { ALTO_ETIQUETA, ANCHO_LETRA_MAXIMO, cajaDibujo, cajaSimbolo, cajaTiempo, dibujarSimbolo, posicionCuenta } from "./simbolo";

function grabador(): { r: Renderer; llamadas: unknown[][] } {
  const llamadas: unknown[][] = [];
  const r = new Proxy({} as Renderer, { get: (_, nombre) => (...args: unknown[]) => llamadas.push([nombre, ...args]) });
  return { r, llamadas };
}

/** La caja de un texto, por exceso (la letra más ancha). */
function cajaTexto(x: number, y: number, texto: string, alto: number, alineacion = "izquierda"): Caja {
  const ancho = texto.length * alto * ANCHO_LETRA_MAXIMO;
  const x0 = alineacion === "derecha" ? x - ancho : alineacion === "centro" ? x - ancho / 2 : x;
  return { x: x0, y: y - alto / 2, ancho, alto };
}

const tocan = (a: Caja, b: Caja) => a.x < b.x + b.ancho && b.x < a.x + a.ancho && a.y < b.y + b.alto && b.y < a.y + a.alto;

describe("posición de la cuenta (T59, ajuste 3)", () => {
  for (const def of [BOBINA_KT_CONEXION, BOBINA_KT_DESCONEXION]) {
    for (const rotacion of [0, 90, 180, 270] as Rotacion[]) {
      for (const espejado of [false, true]) {
        it(`${def.tipo} a ${rotacion}°${espejado ? " espejado" : ""}: no tapa etiqueta, bornes, referencias ni símbolo`, () => {
          const c = { x: 0, y: 0, rotacion, espejado };
          const { r, llamadas } = grabador();
          dibujarSimbolo(r, def, c, { etiqueta: "KT10", referencias: ["NA 15-18 (12)", "NC 15-16 (13)"] });
          const ocupadas: Caja[] = [cajaSimbolo(def, c)];
          for (const l of llamadas) if (l[0] === "texto") ocupadas.push(cajaTexto(l[1] as number, l[2] as number, l[3] as string, l[4] as number, l[5] as string));
          expect(ocupadas.length).toBeGreaterThanOrEqual(5); // símbolo, A1, A2, etiqueta y referencias
          const p = posicionCuenta(def, c);
          // Y el tiempo (T69), del más corto al más largo.
          for (const texto of ["60:00", "9 s", "42 s", "0,1 s", "3600 s", "3599,999 s"]) {
            const k = cajaTexto(p.x, p.y, texto, ALTO_ETIQUETA, p.alineacion);
            for (const o of ocupadas) expect(tocan(k, o), `${texto} contra ${JSON.stringify(o)}`).toBe(false);
          }
          // El tiempo va en el mismo lugar y tamaño que la cuenta, y entra en la caja de dibujo (la que se invalida).
          const g = grabador();
          dibujarSimbolo(g.r, def, c, { tiempo: "3599,999 s" });
          expect(g.llamadas.filter((l) => l[0] === "texto" && l[3] === "3599,999 s")).toEqual([["texto", p.x, p.y, "3599,999 s", ALTO_ETIQUETA, p.alineacion]]);
          const t = cajaTiempo(def, c, "3599,999 s");
          expect(t).toEqual(cajaTexto(p.x, p.y, "3599,999 s", ALTO_ETIQUETA, p.alineacion));
          const d = cajaDibujo(def, c, "KT10", undefined, "3599,999 s");
          expect(d.x < t.x && d.y < t.y && d.x + d.ancho > t.x + t.ancho && d.y + d.alto > t.y + t.alto).toBe(true);
        });
      }
    }
  }

  it("mide lo que la etiqueta, del lado de ella: debajo derecha, arriba acostada", () => {
    expect(posicionCuenta(BOBINA_KT_CONEXION, { rotacion: 0, espejado: false })).toEqual({ x: -2.5, y: 1.25, alineacion: "derecha" });
    expect(posicionCuenta(BOBINA_KT_CONEXION, { rotacion: 90, espejado: false })).toEqual({ x: 0, y: -4.25, alineacion: "centro" });
    const { r, llamadas } = grabador();
    const kt = { def: BOBINA_KT_CONEXION, x: 10, y: 20, rotacion: 0, espejado: false, tiempo: "9 s" };
    const escena = { obtener: (id: string) => (id === "t" ? kt : undefined) } as unknown as EscenaEditable;
    const preguntas: unknown[][] = [];
    let alDia = true;
    const info = { escala: 20, colores: { simbolo: "#123" }, visible: { x: 0, y: 0, ancho: 100, alto: 100 }, cuadro: 7, alDia: (...a: unknown[]) => (preguntas.push(a), alDia) } as unknown as InfoDinamico;
    const vistas = dibujarCuentas(r, info, escena, [{ comp: "t", texto: "9 s" }, { comp: "otra", texto: "1 s" }], new Map());
    const dibujo = [["estilo", { relleno: "#123" }], ["texto", 7.5, 21.25, "9 s", ALTO_ETIQUETA, "derecha"]];
    expect(llamadas).toEqual(dibujo);
    // La pregunta es por la caja del tiempo y el cuadro en que apareció la cuenta, también en los siguientes (T69).
    expect([[...vistas], preguntas]).toEqual([[["t", 7]], [[cajaTiempo(kt.def, kt as never, "9 s"), 7]]]);
    alDia = false;
    const despues = dibujarCuentas(r, { ...info, cuadro: 8 }, escena, [{ comp: "t", texto: "9 s" }], vistas);
    expect([[...despues], preguntas.at(-1)![1], llamadas.length]).toEqual([[["t", 7]], 7, dibujo.length]);
    // Fuera de la pantalla no se dibuja ni se pregunta; sin la cuenta, se olvida.
    alDia = true;
    preguntas.length = 0;
    const lejos = { ...info, visible: { x: 500, y: 500, ancho: 10, alto: 10 } };
    dibujarCuentas(r, lejos, escena, [{ comp: "t", texto: "9 s" }], despues);
    expect([llamadas.length, preguntas.length]).toEqual([dibujo.length, 0]);
    expect(dibujarCuentas(r, info, escena, [], despues).size).toBe(0);
  });
});
