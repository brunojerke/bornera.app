// Relés de T46 (D-6b-3, D-6b-14 A, ajuste 4; docs/plan-T46.md): relé de
// control de fases, relé de sobrecorriente y sus contactos NA 11-14 y NC
// 11-12, que siguen al relé de su etiqueta. La instantánea de los 49 símbolos
// de antes se tomó en `7d2e7bd`, antes de sumar los cuatro: ninguno cambia.

import { describe, expect, it } from "vitest";
import { SIMBOLOS, buscarSimbolo, cargasDe, esSeguidor, polosDe } from ".";
import { transformarBornes } from "./transformar";
import type { Rotacion } from "./tipos";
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

/** Los cuatro de T46. */
const NUEVOS = ["rele.fases", "rele.contacto_na", "rele.contacto_nc", "proteccion.sobrecorriente"];
/** El conmutado de T53 y los 4 del KT (T55): tampoco estaban en 7d2e7bd. */
const DE_T53 = ["mando.final_conmutado", "kt.bobina_conexion", "kt.bobina_desconexion", "kt.conmutado_conexion", "kt.conmutado_desconexion"];

describe("símbolos: relés (T46)", () => {
  it("los 49 de antes, enteros, iguales a los de 7d2e7bd", () => {
    const antes = SIMBOLOS.filter((d) => !NUEVOS.includes(d.tipo) && !DE_T53.includes(d.tipo));
    expect(antes).toHaveLength(49);
    // Sin la corriente de T51 (`corriente`, `corrienteSalida`): fuera de ella, ninguno cambia.
    const sinCorriente = ({ corriente: _c, corrienteSalida: _s, ...resto }: (typeof antes)[number]) => resto;
    expect(Object.fromEntries(antes.map((d) => [d.tipo, huella(JSON.stringify(sinCorriente(d)))]))).toMatchSnapshot();
  });

  it.each(NUEVOS)("%s: definición válida, al final de la biblioteca", (tipo) => {
    const d = buscarSimbolo(tipo)!;
    expect(validarDefinicion(d)).toEqual([]);
    // Antes del conmutado de T53 y de los 4 del KT (T55).
    expect(SIMBOLOS.slice(-9, -5).map((x) => x.tipo)).toContain(tipo);
  });

  it("relé de fases: L1 L2 L3 arriba, F, sin polos ni cargas (no conduce ni es carga, como el M trifásico)", () => {
    const d = buscarSimbolo("rele.fases")!;
    expect(d).toMatchObject({ elemento: "carga", subgrupo: "proteccion", prefijoEtiqueta: "F", tamano: { ancho: 6, alto: 4 } });
    expect(d.bornes.map((b) => [b.nombre, `${b.x},${b.y}`, b.direccion])).toEqual([
      ["L1", "-2,-2", "arriba"],
      ["L2", "0,-2", "arriba"],
      ["L3", "2,-2", "arriba"],
    ]);
    expect(polosDe(d)).toEqual([]);
    expect(cargasDe(d)).toEqual([]);
    expect(d.primitivasAccionado).toBeUndefined();
  });

  it("sobrecorriente: 1-2, 3-4, 5-6 como el térmico, F, no corta", () => {
    const d = buscarSimbolo("proteccion.sobrecorriente")!;
    const t = buscarSimbolo("proteccion.termico")!;
    expect(d).toMatchObject({ elemento: "proteccion", subgrupo: "proteccion", prefijoEtiqueta: "F", corta: false });
    expect(d.bornes).toEqual(t.bornes);
    expect(polosDe(d)).toEqual(polosDe(t));
    expect(d.zonaDisparo).toBeUndefined();
  });

  it("contactos: NA 11-14 y NC 11-12, `rele`, seguidores sin prefijo, en Mando › Contactos", () => {
    const na = buscarSimbolo("rele.contacto_na")!;
    const nc = buscarSimbolo("rele.contacto_nc")!;
    expect(na).toMatchObject({ elemento: "contacto_na", accionamiento: "rele", subgrupo: "contactos" });
    expect(nc).toMatchObject({ elemento: "contacto_nc", accionamiento: "rele", subgrupo: "contactos" });
    expect(polosDe(na)).toEqual([["11", "14"]]);
    expect(polosDe(nc)).toEqual([["11", "12"]]);
    for (const d of [na, nc]) {
      expect(esSeguidor(d)).toBe(true);
      expect(d.prefijoEtiqueta).toBeUndefined();
    }
  });

  it("bornes en enteros en las 4 rotaciones, espejados o no", () => {
    for (const tipo of NUEVOS) {
      const d = buscarSimbolo(tipo)!;
      for (const rotacion of [0, 90, 180, 270] as Rotacion[]) {
        for (const espejado of [false, true]) {
          for (const b of transformarBornes(d.bornes, { rotacion, espejado })) expect(Number.isInteger(b.x) && Number.isInteger(b.y), `${tipo} ${b.nombre}`).toBe(true);
        }
      }
    }
  });
});
