// `corta` (T45, D-6b-7 A; ajuste 4 de Bruno): qué protecciones cortan un
// corto en Simular. Va en la definición del símbolo, no en el `.brn` ni en la
// netlist. La instantánea de las 49 definiciones sin `corta` se tomó en
// `eb46c21`, antes de sumar el campo: fuera de él, ninguna cambia.

import { describe, expect, it } from "vitest";
import { SIMBOLOS } from ".";
import type { DefinicionSimbolo } from "./tipos";
import { validarDefinicion } from "./validar";

/** FNV-1a de 32 bits, en hexadecimal: corto y estable, sin dependencias. */
function huella(texto: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, "0");
}

/** La definición sin `corta` ni la corriente de T51, como texto (las claves en el orden en que se escriben). */
function sinCorta(d: DefinicionSimbolo): string {
  const { corta: _corta, corriente: _c, corrienteSalida: _s, ...resto } = d as DefinicionSimbolo & { corta?: boolean };
  return JSON.stringify(resto);
}

/** Los 4 de T46 (relés), el conmutado de T53 y los 4 del KT (T55): no estaban en eb46c21. */
const DE_T46 = [
  "rele.fases",
  "rele.contacto_na",
  "rele.contacto_nc",
  "proteccion.sobrecorriente",
  "mando.final_conmutado",
  "kt.bobina_conexion",
  "kt.bobina_desconexion",
  "kt.conmutado_conexion",
  "kt.conmutado_desconexion",
];

describe("símbolos: `corta` (T45)", () => {
  it("los 49 símbolos, sin `corta`, iguales a los de eb46c21", () => {
    const antes = SIMBOLOS.filter((d) => !DE_T46.includes(d.tipo));
    expect(antes).toHaveLength(49);
    expect(Object.fromEntries(antes.map((d) => [d.tipo, huella(sinCorta(d))]))).toMatchSnapshot();
  });

  it("cada protección lo dice: cortan la termomagnética 1P–4P, el guardamotor y los fusibles; el seccionador, los diferenciales, el térmico y el de sobrecorriente (T46) no", () => {
    const protecciones = SIMBOLOS.filter((d) => d.elemento === "proteccion");
    expect(protecciones.filter((d) => typeof d.corta !== "boolean").map((d) => d.tipo)).toEqual([]);
    expect(protecciones.filter((d) => d.corta).map((d) => d.tipo).sort()).toEqual([
      "proteccion.fusible",
      "proteccion.fusible_tripolar",
      "proteccion.guardamotor",
      "proteccion.termomagnetica_bipolar",
      "proteccion.termomagnetica_tetrapolar",
      "proteccion.termomagnetica_tripolar",
      "proteccion.termomagnetica_unipolar",
    ]);
    expect(protecciones.filter((d) => d.corta === false).map((d) => d.tipo).sort()).toEqual([
      "maniobra.seccionador",
      "proteccion.diferencial_bipolar",
      "proteccion.diferencial_tetrapolar",
      "proteccion.diferencial_tripolar",
      "proteccion.sobrecorriente",
      "proteccion.termico",
    ]);
    // Fuera de las protecciones, nadie lo lleva.
    expect(SIMBOLOS.filter((d) => d.elemento !== "proteccion" && d.corta !== undefined)).toEqual([]);
  });

  it("validarDefinicion: `corta` solo en una protección", () => {
    const lampara = SIMBOLOS.find((d) => d.tipo === "senalizacion.lampara")!;
    expect(validarDefinicion({ ...lampara, corta: true })).toContain("Solo una protección dice si corta un corto.");
    expect(validarDefinicion(SIMBOLOS.find((d) => d.tipo === "proteccion.fusible")!)).toEqual([]);
  });
});
