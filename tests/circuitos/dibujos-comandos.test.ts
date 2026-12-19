// Operar dibujos no toca lo eléctrico (T63, docs/plan-T63.md): con cada archivo
// del repo, después de colocar, mover, girar, espejar, cambiar, pegar y borrar
// dibujos encima de los símbolos y los cables, la netlist, los avisos, las
// referencias y el etiquetado salen idénticos. Y al revés: etiquetar y
// «Renumerar todo» no tocan los dibujos, y un símbolo o un cable encima de uno
// no avisa. (Que ya estén puestos no cambia nada: dibujos-no-electricos.test.ts.)
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../../src/core/io";
import { aparentesHoja, avisosR11 } from "../../src/core/model/aparentes";
import { Borrar, CambiarEtiquetas, cablear, colocar, Espejar, Mover, RenumerarTodo, Rotar, type Comando } from "../../src/core/model/comandos";
import { CambiarDibujo, colocarDibujo } from "../../src/core/model/comandosDibujo";
import { hojasUnidas, type Documento, type Hoja } from "../../src/core/model/documento";
import { etiquetarVacios, renumerarTodo } from "../../src/core/model/etiquetado";
import { Historial } from "../../src/core/model/historial";
import { pegar, problemasPegado, recortar } from "../../src/core/model/portapapeles";
import { redes } from "../../src/core/model/redes";
import { referenciasCruzadas } from "../../src/core/model/referencias";
import { consultaHoja, geometriaComponente, problemasComponente, problemasTrazado } from "../../src/core/model/trazado";
import { validar } from "../../src/core/model/validaciones";
import { armarNetlist } from "../../src/core/sim/netlist";
import { DocumentoAbierto } from "../../src/editor/documentoAbierto";
import { desempaquetar } from "../../src/ui/brn";

const CARPETAS = [new URL("./", import.meta.url), new URL("./formato-v1/", import.meta.url)];
const ARCHIVOS: [nombre: string, url: URL][] = CARPETAS.flatMap((c) =>
  (readdirSync(c) as string[]).filter((f) => f.endsWith(".brn") || f.endsWith(".brn.json")).map((f): [string, URL] => [f, new URL(f, c)]),
);

async function abrir(url: URL): Promise<Documento> {
  const paquete = await desempaquetar(Uint8Array.from(readFileSync(url) as Uint8Array));
  if (!paquete.ok) throw new Error(`no se pudo leer: ${paquete.error}`);
  const r = deserializar(paquete.texto);
  if (!r.ok) throw new Error(`no abre: ${JSON.stringify(r.errores)}`);
  return r.documento;
}

const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const electrico = (h: Hoja) => ({ nombre: h.nombre, componentes: h.componentes, cables: h.cables });

/** Todo lo que sale de la parte eléctrica del documento. */
function resultados(doc: Documento) {
  return copia({
    electrico: doc.hojas.map(electrico),
    netlist: armarNetlist(hojasUnidas(doc)),
    renumerar: [...renumerarTodo(doc.hojas).cambios],
    hojas: doc.hojas.map((h, i) => [redes(h), validar(h), avisosR11(h), aparentesHoja(h), [...referenciasCruzadas(h, i)], etiquetarVacios(h)]),
  });
}

/** Los pasos sobre dibujos, uno por uno, encima de lo que haya en la hoja `n`. */
function* pasos(doc: Documento, n: number): Generator<Comando> {
  const h = doc.hojas[n]!;
  const c = h.componentes[0];
  const [x, y] = c ? [c.x, c.y] : [0, 0];
  const recuadro = colocarDibujo(doc, { tipo: "rectangulo", x: x - 20, y: y - 20, ancho: 60, alto: 61, trazo: "rayas" }, n);
  yield recuadro;
  const linea = colocarDibujo(doc, { tipo: "linea", x1: x - 5, y1: y, x2: x + 30, y2: y, trazo: "continuo" }, n);
  yield linea;
  const texto = colocarDibujo(doc, { tipo: "texto", x, y, texto: "K1\nL1", tamano: "grande" }, n);
  yield texto;
  const ids = [recuadro.id, linea.id, texto.id];
  yield new Mover(ids, 3, 2);
  yield new Rotar(ids, 90);
  yield new Espejar(ids);
  yield new CambiarDibujo(linea.id, { x1: x, y1: y, x2: x, y2: y + 25 });
  yield new CambiarDibujo(texto.id, { texto: "KM1" });
  const copiado = recortar(h, ids);
  // Pegar dibujos encima de lo que sea nunca da conflicto.
  expect(problemasPegado(copiado, 1, 1, consultaHoja(h), doc.contadores)).toEqual([]);
  yield pegar(doc, copiado, 1, 1, n);
  yield new Borrar([linea.id]);
}

describe("operar dibujos no toca lo eléctrico", () => {
  it.each(ARCHIVOS)("%s: netlist, avisos, referencias y etiquetado idénticos tras cada paso, y al deshacer", async (_, url) => {
    const doc = await abrir(url);
    const antes = resultados(doc);
    const original = JSON.stringify(doc.hojas);
    const h = new Historial(doc);
    let n = 0;
    doc.hojas.forEach((_, i) => {
      for (const cmd of pasos(doc, i)) {
        const cambio = h.ejecutar(cmd);
        expect([cambio.componentes, cambio.cables, cambio.dibujos!.length > 0]).toEqual([[], [], true]);
        n++;
      }
    });
    expect(n).toBe(10 * doc.hojas.length);
    expect(resultados(doc)).toEqual(antes);
    expect(deserializar(serializar(doc)).ok).toBe(true);
    while (h.puedeDeshacer) h.deshacer();
    expect(JSON.stringify(doc.hojas)).toBe(original);
  });

  it.each(ARCHIVOS)("%s: etiquetar y «Renumerar todo» no tocan los dibujos, y dan lo mismo que sin ellos", async (_, url) => {
    const [sin, con] = [await abrir(url), await abrir(url)];
    con.hojas.forEach((_, i) => {
      for (const cmd of pasos(con, i)) cmd.aplicar(con);
    });
    const dibujos = JSON.stringify(con.hojas.map((h) => h.dibujos));
    const contador = con.contadores["d"];
    for (const doc of [sin, con]) {
      for (const h of doc.hojas) {
        const vacios = etiquetarVacios(h);
        if (vacios.size > 0) new CambiarEtiquetas(vacios).aplicar(doc);
      }
      const { cambios } = renumerarTodo(doc.hojas);
      if (cambios.size > 0) new RenumerarTodo(cambios).aplicar(doc);
    }
    expect(con.hojas.map(electrico)).toEqual(sin.hojas.map(electrico));
    expect(JSON.stringify(con.hojas.map((h) => h.dibujos))).toBe(dibujos);
    expect(con.contadores["d"]).toBe(contador);
  });

  it.each(ARCHIVOS)("%s: en el editor, mover un símbolo con dibujos da los mismos avisos que moverlo solo", async (_, url) => {
    const [sin, con] = [await abrir(url), await abrir(url)];
    for (const cmd of pasos(con, 0)) cmd.aplicar(con);
    const [a, b] = [new DocumentoAbierto(sin).editorDe(sin.hojas[0]!), new DocumentoAbierto(con).editorDe(con.hojas[0]!)];
    const eleccion = sin.hojas[0]!.componentes.map((c) => c.id);
    const dibujos = con.hojas[0]!.dibujos!.map((d) => d.id);
    b.ejecutar(new Mover(dibujos, -2, 5));
    expect(b.avisos.lista()).toEqual(a.avisos.lista());
    if (eleccion.length === 0) return;
    const intentar = (f: () => void): string | null => {
      try {
        f();
        return null;
      } catch (e) {
        return (e as Error).message;
      }
    };
    expect(intentar(() => b.ejecutar(new Mover([...eleccion, ...dibujos], 4, 3)))).toBe(intentar(() => a.ejecutar(new Mover(eleccion, 4, 3))));
    expect(electrico(con.hojas[0]!)).toEqual(electrico(sin.hojas[0]!));
    expect(b.avisos.lista()).toEqual(a.avisos.lista());
  });
});

describe("un símbolo o un cable encima de un dibujo, y al revés, sin aviso", () => {
  it("colocar, cablear y pegar sobre una línea, un rectángulo y un texto", () => {
    const doc: Documento = { formato: "bornera", version: 2, meta: { titulo: "", autor: "", fecha: "2026-12-19" }, contadores: {}, hojas: [{ nombre: "Hoja 1", componentes: [], cables: [] }] };
    const h = doc.hojas[0]!;
    for (const cmd of [
      colocarDibujo(doc, { tipo: "linea", x1: 0, y1: -10, x2: 0, y2: 20, trazo: "continuo" }),
      colocarDibujo(doc, { tipo: "rectangulo", x: -2, y: -2, ancho: 4, alto: 4, trazo: "continuo" }),
      colocarDibujo(doc, { tipo: "texto", x: 0, y: 0, texto: "S1", tamano: "grande" }),
    ]) {
      cmd.aplicar(doc);
    }
    const s1 = { tipo: "pulsador.na", x: 0, y: 0, rot: 0 as const, espejado: false, etiqueta: "S1", params: {} };
    expect(problemasComponente(geometriaComponente({ ...s1, id: "nuevo" })!, consultaHoja(h))).toEqual([]);
    colocar(doc, s1).aplicar(doc);
    const desde = { tipo: "libre" as const, x: 6, y: -10 };
    const hasta = { tipo: "libre" as const, x: -6, y: -10 };
    expect(problemasTrazado({ desde, hasta, puntos: [6, -10, -6, -10] }, consultaHoja(h))).toEqual([]);
    cablear(doc, { desde, hasta, codos: [] }).aplicar(doc);
    const avisos = [validar(h), avisosR11(h)];
    // Al revés: los dibujos se corren, giran y se pegan sobre el símbolo y el cable.
    new Mover(["d1", "d2", "d3"], 0, -8).aplicar(doc);
    new Rotar(["d1", "d2"], 90).aplicar(doc);
    pegar(doc, recortar(h, ["d1", "d2", "d3"]), 0, 4).aplicar(doc);
    expect([validar(h), avisosR11(h)]).toEqual(avisos);
    expect(h.dibujos).toHaveLength(6);
  });
});
