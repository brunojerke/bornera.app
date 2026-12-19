// Los dibujos no son eléctricos (T61, docs/plan-T61.md): con cada archivo del
// repo (una hoja, y varias-hojas con tres), la misma escena con y sin dibujos
// encima de todo da la misma netlist, la misma simulación, los mismos avisos,
// el mismo ruteo y el mismo etiquetado. Y nada de eso toca los dibujos.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar, serializar } from "../../src/core/io";
import { taparConDibujos } from "../../src/core/io/prueba-dibujos";
import { aparentesHoja, avisosR11 } from "../../src/core/model/aparentes";
import { CambiarEtiquetas, Espejar, Mover, Rotar } from "../../src/core/model/comandos";
import { hojasUnidas, versionParaGuardar, type Documento, type Hoja } from "../../src/core/model/documento";
import { etiquetarVacios, renumerarTodo } from "../../src/core/model/etiquetado";
import { recortar } from "../../src/core/model/portapapeles";
import { redes } from "../../src/core/model/redes";
import { referenciasCruzadas } from "../../src/core/model/referencias";
import { entornoLineal, planearTransformacion } from "../../src/core/model/seguir";
import { consultaHoja, geometriaComponente, problemasComponente, salidasLibres } from "../../src/core/model/trazado";
import { validar } from "../../src/core/model/validaciones";
import { entrarSimulacion, pulsables, pulsar } from "../../src/core/sim/motor";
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

/** El mismo archivo dos veces: sin dibujos y tapado con dibujos, plano y rótulo, pasado por el .brn. */
async function par(url: URL): Promise<{ sin: Documento; con: Documento; cuantos: number }> {
  const sin = await abrir(url);
  const dibujado = await abrir(url);
  let cuantos = 0;
  for (const h of dibujado.hojas) cuantos += taparConDibujos(dibujado, h);
  dibujado.meta.revision = "A";
  const r = deserializar(serializar(dibujado));
  if (!r.ok) throw new Error(`con dibujos no abre: ${JSON.stringify(r.errores)}`);
  expect(r.documento).toEqual(dibujado);
  expect(versionParaGuardar(r.documento)).toBe(2);
  return { sin, con: r.documento, cuantos };
}

/** El motivo con que se rechaza un comando; null si se aplicó. */
function intentar(f: () => void): string | null {
  try {
    f();
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}

/** Componentes y cables de la hoja: lo eléctrico. */
const electrico = (h: Hoja) => ({ nombre: h.nombre, componentes: h.componentes, cables: h.cables });

describe("con dibujos encima de todo, lo eléctrico sale idéntico", () => {
  it("entran los .brn del repo y el corpus, con una y con tres hojas", () => {
    expect(ARCHIVOS.length).toBeGreaterThanOrEqual(24);
    expect(ARCHIVOS.map(([f]) => f)).toContain("varias-hojas.brn.json");
  });

  it.each(ARCHIVOS)("%s: netlist, simulación, redes, avisos, referencias y etiquetado", async (_, url) => {
    const { sin, con, cuantos } = await par(url);
    expect(cuantos).toBeGreaterThanOrEqual(con.hojas.length);
    expect(armarNetlist(hojasUnidas(con))).toEqual(armarNetlist(hojasUnidas(sin)));

    const [a, b] = [entrarSimulacion(hojasUnidas(sin)), entrarSimulacion(hojasUnidas(con))];
    expect(b).toEqual(a);
    if (a.ok && b.ok) {
      for (const id of pulsables(a.sim.netlist)) expect(pulsar(b.sim, id)).toEqual(pulsar(a.sim, id));
    }
    sin.hojas.forEach((h, i) => {
      const d = con.hojas[i]!;
      expect(redes(d)).toEqual(redes(h));
      expect(validar(d)).toEqual(validar(h));
      expect(avisosR11(d)).toEqual(avisosR11(h));
      expect(aparentesHoja(d)).toEqual(aparentesHoja(h));
      expect(referenciasCruzadas(d, i)).toEqual(referenciasCruzadas(h, i));
      expect(etiquetarVacios(d)).toEqual(etiquetarVacios(h));
      expect(recortar(d, d.componentes.map((c) => c.id))).toEqual(recortar(h, h.componentes.map((c) => c.id)));
    });
    expect(renumerarTodo(con.hojas)).toEqual(renumerarTodo(sin.hojas));
  });

  it.each(ARCHIVOS)("%s: ruteo al mover, girar y espejar, y lugar libre para cables y símbolos", async (_, url) => {
    const { sin, con } = await par(url);
    sin.hojas.forEach((h, i) => {
      const d = con.hojas[i]!;
      const [eh, ed] = [entornoLineal(h), entornoLineal(d)];
      const [qh, qd] = [consultaHoja(h), consultaHoja(d)];
      for (const c of h.componentes) {
        for (const op of [{ tipo: "mover", dx: 3, dy: -2 }, { tipo: "rotar", sentido: 90 }, { tipo: "espejar" }] as const) {
          expect(planearTransformacion(d, [c.id], op, ed)).toEqual(planearTransformacion(h, [c.id], op, eh));
        }
        const aqui = geometriaComponente(c);
        // Un símbolo nuevo corrido cinco unidades: cae sobre los dibujos.
        const nuevo = geometriaComponente({ ...c, id: "nuevo", x: c.x + 5, y: c.y + 5 });
        if (!aqui || !nuevo) continue;
        expect(problemasComponente(nuevo, qd)).toEqual(problemasComponente(nuevo, qh));
        for (const b of aqui.bornes) expect(salidasLibres(qd, b.x, b.y, b.direccion)).toEqual(salidasLibres(qh, b.x, b.y, b.direccion));
      }
    });
  });

  it.each(ARCHIVOS)("%s: los avisos en vivo del editor, y los comandos no tocan los dibujos", async (_, url) => {
    const { sin, con } = await par(url);
    const dibujos = JSON.stringify(con.hojas.map((h) => [h.plano, h.dibujos]));
    const contadorD = con.contadores["d"];
    const [a, b] = [new DocumentoAbierto(sin), new DocumentoAbierto(con)];
    sin.hojas.forEach((h, i) => {
      const [ea, eb] = [a.editorDe(h), b.editorDe(con.hojas[i]!)];
      expect(eb.avisos.lista()).toEqual(ea.avisos.lista());
      const ids = h.componentes.map((c) => c.id);
      if (ids.length === 0) return;
      for (const cmd of [() => new Mover(ids, 7, 3), () => new Rotar(ids, 90), () => new Espejar(ids)]) {
        // Si uno se rechaza (un cable se encimaría con otro), el otro también y por lo mismo.
        expect(intentar(() => eb.ejecutar(cmd()))).toBe(intentar(() => ea.ejecutar(cmd())));
        expect(electrico(con.hojas[i]!)).toEqual(electrico(h));
        expect(eb.avisos.lista()).toEqual(ea.avisos.lista());
      }
    });
    const plan = renumerarTodo(con.hojas).cambios;
    if (plan.size > 0) new CambiarEtiquetas(plan).aplicar(con);
    expect(JSON.stringify(con.hojas.map((h) => [h.plano, h.dibujos]))).toBe(dibujos);
    expect(con.contadores["d"]).toBe(contadorD);
  });
});
