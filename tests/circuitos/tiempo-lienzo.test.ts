// El tiempo del KT en el lienzo no es del documento ni eléctrico (T69,
// docs/plan-T69.md, ajuste 4): con cada archivo del repo (los del corpus del
// formato 1 incluidos) y la escena X (200 KT), abrir, dibujar y elegir no
// cambian el `.brn` ni un byte (el 1 sigue 1), y con y sin «5 s» en la escena
// da igual la netlist, los avisos, los obstáculos del ruteo, Renumerar y lo
// que elige un clic.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar, serializar, serializarPorLineas } from "../../src/core/io";
import { hojasUnidas, type Documento } from "../../src/core/model/documento";
import { renumerarTodo } from "../../src/core/model/etiquetado";
import { armarNetlist } from "../../src/core/sim/netlist";
import { escenaX } from "../../src/editor/bancoTemporizadores";
import { ConsultaEscena } from "../../src/editor/consultaEscena";
import { Editor } from "../../src/editor/editor";
import type { InfoDibujo } from "../../src/render/escena";
import type { Renderer } from "../../src/render/renderer";
import { desempaquetar } from "../../src/ui/brn";
import { textoNetlist } from "../../src/ui/medirDibujos";

const CARPETAS = ["./", "./formato-v1/", "./formato-v2/"].map((c) => new URL(c, import.meta.url));
const ARCHIVOS: [nombre: string, url: URL][] = CARPETAS.flatMap((c) =>
  (readdirSync(c) as string[]).filter((f) => f.endsWith(".brn") || f.endsWith(".brn.json")).map((f): [string, URL] => [f, new URL(f, c)]),
);

/** El texto del archivo, sin la compresión. */
async function textoDe(url: URL): Promise<string> {
  const p = await desempaquetar(Uint8Array.from(readFileSync(url) as Uint8Array));
  if (!p.ok) throw new Error(`no se pudo leer: ${p.error}`);
  return p.texto;
}

/** Dibuja la hoja entera; devuelve los textos. */
function dibujar(ed: Editor): string[] {
  const textos: string[] = [];
  const r = new Proxy({} as Renderer, { get: (_, n) => (...a: unknown[]) => void (n === "texto" && textos.push(a[2] as string)) });
  const info = { escala: 20, dpr: 1, visible: { x: -1e6, y: -1e6, ancho: 2e6, alto: 2e6 }, colores: { simbolo: "#000", borne: "#f00", fondo: "#fff" }, detalle: { textos: true, bornes: true } };
  ed.escena.dibujar(r, info as unknown as InfoDibujo);
  return textos;
}

/** Saca el tiempo de la escena, como antes de T69. Devuelve cuántos sacó. */
function sinTiempo(ed: Editor): number {
  let n = 0;
  for (const c of ed.documento.hojas.flatMap((h) => h.componentes)) {
    const e = ed.escena.obtener(c.id);
    if (e?.tiempo === undefined) continue;
    ed.escena.actualizar(c.id, { ...e, tiempo: undefined });
    n++;
  }
  return n;
}

/** Con y sin el tiempo en la escena, todo lo demás da igual. */
function comparar(doc: Documento, minimo: number): number {
  const antes = serializar(doc);
  const netlist = textoNetlist(armarNetlist(hojasUnidas(doc)));
  const renumerar = textoNetlist(renumerarTodo(doc.hojas));
  let quitados = 0;
  for (let h = 0; h < doc.hojas.length; h++) {
    const con = new Editor(doc, h);
    const sin = new Editor(doc, h);
    const n = sinTiempo(sin);
    quitados += n;
    const [a, b] = [dibujar(con), dibujar(sin)];
    expect(a.length - b.length).toBe(n);
    expect(con.avisos.lista()).toEqual(sin.avisos.lista());
    const k = con.escena.caja;
    if (!k) continue;
    const [q, z] = [con, sin].map((e) => new ConsultaEscena(e.escena, () => new Map())) as [ConsultaEscena, ConsultaEscena];
    // Unos 100 × 100 puntos por hoja, como mucho.
    const paso = Math.max(minimo, Math.ceil(Math.max(k.ancho, k.alto) / 100));
    let distintos = 0;
    for (let x = Math.floor(k.x); x <= k.x + k.ancho; x += paso) {
      for (let y = Math.floor(k.y); y <= k.y + k.alto; y += paso) {
        const caja = { x, y, ancho: paso, alto: paso };
        const mira = (e: Editor, c: ConsultaEscena) =>
          [e.escena.idEnPunto(x, y, 0.3), e.escena.componenteEnPunto(x, y, 0.3), ...c.cuerposEn(caja).map((o) => o.comp), ...c.bornesEn(caja).map((o) => `${o.comp}:${o.borne}`)].join();
        if (mira(con, q) !== mira(sin, z)) distintos++;
      }
    }
    expect(distintos).toBe(0);
  }
  expect(textoNetlist(armarNetlist(hojasUnidas(doc)))).toBe(netlist);
  expect(textoNetlist(renumerarTodo(doc.hojas))).toBe(renumerar);
  expect(serializar(doc)).toBe(antes);
  return quitados;
}

describe("el tiempo en el lienzo no toca nada más (T69, ajuste 4)", () => {
  it.each(ARCHIVOS)("%s: se guarda byte a byte igual y da igual con y sin tiempo", async (nombre, url) => {
    const texto = await textoDe(url);
    const r = deserializar(texto);
    if (!r.ok) throw new Error(JSON.stringify(r.errores));
    const quitados = comparar(r.documento, 1);
    // `avisos-fase5.brn`, hecho a mano, termina con un salto de más.
    if (nombre.endsWith(".json")) expect(serializarPorLineas(r.documento)).toBe(texto);
    else expect(serializar(r.documento)).toBe(texto.trimEnd());
    if (url.href.includes("formato-v1")) expect(JSON.parse(serializar(r.documento)).version).toBe(1);
    if (nombre === "temporizadores.brn") expect(quitados).toBeGreaterThan(0);
  });

  it("la escena X: 200 KT", () => {
    expect(comparar(escenaX().doc, 3)).toBe(200);
  });
});
