// Escenas «sistemas», «trifásica» y «sensores» del banco de la fase 6c: Y, Z y
// W de `tests/bench/simular-node.mjs` y, desde C2 (docs/plan-C2-fase6c.md), de
// «Probar la fase Interfaz». La hoja se arma a mano, sin comandos ni trazado:
// solo las simula el motor, no se dibujan.
//
// Este archivo no importa nada al ejecutarse (solo tipos): `simular-node` lo
// carga siempre del árbol de A, para que A y B usen la misma escena.
// En la app va en un trozo aparte, que se baja al correr «Probar» (`import()`
// en probarInterfaz.ts): no está en el JS de arranque.

import type { Cable, Componente, Hoja } from "../core/model/documento";

/** Celdas de cada escena. */
export const CELDAS = 200;

/** Pone símbolos y los une por `comp:borne`. */
function armador() {
  const componentes: Componente[] = [];
  const cables: Cable[] = [];
  const poner = (id: string, tipo: string, x: number, y: number, etiqueta: string) => {
    componentes.push({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });
  };
  const extremo = (t: string) => {
    const [comp, borne] = t.split(":") as [string, string];
    return { tipo: "borne", comp, borne } as const;
  };
  const unir = (a: string, b: string) => {
    cables.push({ id: `w${cables.length + 1}`, desde: extremo(a), hasta: extremo(b), codos: [] });
  };
  return { hoja: { nombre: "Hoja 1", componentes, cables } as Hoja, poner, unir };
}

/**
 * Y, «sistemas» (T49): la hoja y los ids de sus S1. Celda: Fase «L1» y Neutro
 * «N» → primario de TA; su secundario → primario de TB; S1 (NA) y la
 * autorretención de K1 desde TB a la bobina K1; la G conmutada desde L1-N, con
 * su +V por un NA de K1 a la lámpara H1. Sin uniones entre sistemas: en
 * `213af9d` una unión es corto y la escena no haría lo mismo en A y en B.
 */
export function escenaSistemas(celdas: number = CELDAS): { hoja: Hoja; s1: string[] } {
  const { hoja, poner, unir } = armador();
  const s1: string[] = [];
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 80;
    const oy = Math.floor(k / 20) * 24;
    const id = (x: string) => `c${k + 1}${x}`;
    poner(id("f"), "fuente.fase", ox, oy, "L1");
    poner(id("n"), "fuente.neutro", ox + 6, oy, "N");
    poner(id("ta"), "transformador.monofasico", ox + 12, oy + 8, `T${2 * k + 1}`);
    poner(id("tb"), "transformador.monofasico", ox + 22, oy + 8, `T${2 * k + 2}`);
    poner(id("s"), "pulsador.na", ox + 32, oy + 8, `S${k + 1}`);
    poner(id("kh"), "contactor.auxiliar_na", ox + 36, oy + 8, `K${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 40, oy + 8, `K${k + 1}`);
    poner(id("g"), "fuente.conmutada", ox + 50, oy + 8, `G${k + 1}`);
    poner(id("kl"), "contactor.auxiliar_na", ox + 60, oy + 8, `K${k + 1}`);
    poner(id("h"), "senalizacion.lampara", ox + 66, oy + 8, `H${k + 1}`);
    unir(`${id("f")}:L`, `${id("ta")}:1U1`);
    unir(`${id("n")}:N`, `${id("ta")}:1U2`);
    unir(`${id("ta")}:2U1`, `${id("tb")}:1U1`);
    unir(`${id("ta")}:2U2`, `${id("tb")}:1U2`);
    unir(`${id("tb")}:2U1`, `${id("s")}:13`);
    unir(`${id("tb")}:2U1`, `${id("kh")}:13`);
    unir(`${id("s")}:14`, `${id("k")}:A1`);
    unir(`${id("kh")}:14`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("tb")}:2U2`);
    unir(`${id("f")}:L`, `${id("g")}:L`);
    unir(`${id("n")}:N`, `${id("g")}:N`);
    unir(`${id("g")}:+V`, `${id("kl")}:13`);
    unir(`${id("kl")}:14`, `${id("h")}:X1`);
    unir(`${id("h")}:X2`, `${id("g")}:-V`);
    s1.push(id("s"));
  }
  return { hoja, s1 };
}

/**
 * Z, «trifásica» (T50): la hoja y los ids de sus S1. Celda: trifásica → Q (TM
 * tripolar) → primario de TX; su secundario → primario de TY; de 2U, 2V y 2W
 * de TY, el KM (contactos principales) al motor M; S1 (NA) y la autorretención
 * del KM desde 2U de TY a la bobina, y A2 a 2N. Fases en orden: el motor gira
 * horario.
 */
export function escenaTrifasica(celdas: number = CELDAS): { hoja: Hoja; s1: string[] } {
  const { hoja, poner, unir } = armador();
  const s1: string[] = [];
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 80;
    const oy = Math.floor(k / 20) * 30;
    const id = (x: string) => `c${k + 1}${x}`;
    poner(id("r"), "fuente.trifasica", ox, oy, "");
    poner(id("q"), "proteccion.termomagnetica_tripolar", ox, oy + 6, `Q${k + 1}`);
    poner(id("tx"), "transformador.trifasico", ox, oy + 14, `T${2 * k + 1}`);
    poner(id("ty"), "transformador.trifasico", ox + 12, oy + 14, `T${2 * k + 2}`);
    poner(id("km"), "contactor.principal", ox + 24, oy + 14, `K${k + 1}`);
    poner(id("m"), "motor.trifasico", ox + 24, oy + 22, `M${k + 1}`);
    poner(id("s"), "pulsador.na", ox + 36, oy + 14, `S${k + 1}`);
    poner(id("kh"), "contactor.auxiliar_na", ox + 40, oy + 14, `K${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 44, oy + 14, `K${k + 1}`);
    for (let f = 0; f < 3; f++) {
      const uvw = "UVW"[f];
      unir(`${id("r")}:L${f + 1}`, `${id("q")}:${2 * f + 1}`);
      unir(`${id("q")}:${2 * f + 2}`, `${id("tx")}:1${uvw}`);
      unir(`${id("tx")}:2${uvw}`, `${id("ty")}:1${uvw}`);
      unir(`${id("ty")}:2${uvw}`, `${id("km")}:${2 * f + 1}`);
      unir(`${id("km")}:${2 * f + 2}`, `${id("m")}:${uvw}`);
    }
    unir(`${id("ty")}:2U`, `${id("s")}:13`);
    unir(`${id("ty")}:2U`, `${id("kh")}:13`);
    unir(`${id("s")}:14`, `${id("k")}:A1`);
    unir(`${id("kh")}:14`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("ty")}:2N`);
    s1.push(id("s"));
  }
  return { hoja, s1 };
}

/**
 * W, «sensores» (T52): la hoja y los ids de sus PNP. Celda: G continua; el PNP
 * B con BN a L+ y BU a M (alimentado); BK a la bobina K (A2 a M); un NA de K
 * lleva L+ a la lámpara H (a M). Al apretar los 200 B, 200 bobinas y 200
 * lámparas, una bobina por paso de la iteración.
 */
export function escenaSensores(celdas: number = CELDAS): { hoja: Hoja; b: string[] } {
  const { hoja, poner, unir } = armador();
  const b: string[] = [];
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 40;
    const oy = Math.floor(k / 20) * 20;
    const id = (x: string) => `c${k + 1}${x}`;
    poner(id("g"), "fuente.continua", ox, oy, `G${k + 1}`);
    poner(id("b"), "sensor.inductivo", ox + 8, oy + 8, `B${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 16, oy + 8, `K${k + 1}`);
    poner(id("ka"), "contactor.auxiliar_na", ox + 24, oy + 8, `K${k + 1}`);
    poner(id("h"), "senalizacion.lampara", ox + 30, oy + 8, `H${k + 1}`);
    unir(`${id("g")}:L+`, `${id("b")}:BN`);
    unir(`${id("b")}:BU`, `${id("g")}:M`);
    unir(`${id("b")}:BK`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("g")}:M`);
    unir(`${id("g")}:L+`, `${id("ka")}:13`);
    unir(`${id("ka")}:14`, `${id("h")}:X1`);
    unir(`${id("h")}:X2`, `${id("g")}:M`);
    b.push(id("b"));
  }
  return { hoja, b };
}
