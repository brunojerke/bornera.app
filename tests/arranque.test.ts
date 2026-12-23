// El JS estable (lo que baja al abrir la app) sobre el build de verdad
// (docs/plan-recorte-js.md): ni «Probar» ni el banco bajan con el arranque, y
// el arranque sigue en 10 archivos. Compila en una carpeta aparte
// (tests/bench/js-estable.mjs, que también da los tamaños).
import { beforeAll, describe, expect, it } from "vitest";
import { jsEstable } from "./bench/js-estable.mjs";

let archivos: Awaited<ReturnType<typeof jsEstable>> = [];

beforeAll(async () => {
  archivos = await jsEstable();
}, 120_000);

/** Lo que solo sirve para «Probar»: las pruebas, sus filas y mediciones, y el banco. */
const DE_PROBAR = [
  /^src\/ui\/probar\w*\.ts$/,
  /^tests\/bench\//,
  /^src\/ui\/fase(3b|4|5|6|6b|6c|Interfaz)\.ts$/,
  /^src\/ui\/(filasG|filasS13)\.ts$/,
  /^src\/ui\/medir(Archivo|Dibujos|Fase6b|Fase6c|Interfaz|Mando|Miniaturas|Potencia|Reposo)\.ts$/,
  /^src\/editor\/banco(Dibujos|Mando|Potencia|Sistemas|Temporizadores)\.ts$/,
  /^src\/core\/circuitos\//,
];
const esDeProbar = (m: string) => DE_PROBAR.some((r) => r.test(m));

describe("JS estable: lo que baja al abrir la app, sobre el build", () => {
  it("son 10 archivos, con la ventana y el núcleo", () => {
    const estables = archivos.filter((a) => a.estable);
    expect(estables.map((a) => a.archivo)).toHaveLength(10);
    const modulos = estables.flatMap((a) => a.modulos);
    for (const m of ["src/ui/Ventana.svelte", "src/editor/editor.ts", "src/core/sim/motor.ts"]) expect(modulos).toContain(m);
  });

  it("no traen ninguna prueba, medición de «Probar» ni el banco", () => {
    expect(archivos.filter((a) => a.estable).flatMap((a) => a.modulos.filter(esDeProbar))).toEqual([]);
  });

  it("«Probar» y el banco van en un solo trozo aparte, que no trae otro archivo que no esté ya", () => {
    const con = (m: string) => archivos.filter((a) => a.modulos.includes(m));
    const trozo = con("tests/bench/escenarios.ts");
    expect(trozo).toHaveLength(1);
    expect(trozo[0]!.estable).toBe(false);
    for (const n of ["Fase3b", "Fase4", "Fase5", "Fase6", "Fase6b", "Interfaz", "G"]) expect(con(`src/ui/probar${n}.ts`)).toEqual(trozo);
    const estables = archivos.filter((a) => a.estable).map((a) => a.archivo);
    for (const f of trozo[0]!.fijos) expect(estables).toContain(f);
  });
});
