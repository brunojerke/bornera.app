// El límite de la grilla (docs/plan-limite-grilla.md) en la app real a
// 1024×600: contra ±10 000, la previa se ve en conflicto, la barra lo dice y al
// soltar o hacer clic no cambia nada.
//  1. Arrastrar una bobina hacia afuera, y hasta justo el límite.
//  2. Colocar desde la paleta y pegar.
//  3. Un archivo de antes, con dos bobinas en y = 10 000 unidas por A2 (en
//     10 002): abre; Supr y Cortar una avisan y no cambian ni la hoja ni el
//     portapapeles; juntas se mueven hacia adentro y después se borra una.

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CTRL } from "./cdp.mjs";

export const nombre = "Límite de la grilla: símbolos y cables";

const R = 10_000;
const [C, O, V, X, Z] = ["c", "o", "v", "x", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const SUPR = ["Delete", "Delete", 46];
const bobina = (id, x, y) => ({ id, tipo: "contactor.bobina", x, y, rot: 0, espejado: false, etiqueta: "", params: {} });
const archivo = (componentes, cables) => ({
  formato: "bornera",
  version: 1,
  meta: { titulo: "", autor: "", fecha: "2026-12-23" },
  contadores: { c: componentes.length + 1, ...(cables.length > 0 && { w: cables.length + 1 }) },
  hojas: [{ nombre: "Hoja 1", componentes, cables }],
});
const JUSTO = archivo([bobina("c1", 0, R - 12)], []);
const VIEJO = archivo([bobina("c1", 0, R), bobina("c2", 20, R)], [{ id: "w1", desde: { tipo: "borne", comp: "c1", borne: "A2" }, hasta: { tipo: "borne", comp: "c2", borne: "A2" }, codos: [] }]);
const SIMBOLO = "un símbolo quedaría fuera de la grilla.";
const BORRAR = "un cable quedaría fuera de la grilla. Borrá también el cable o mové el símbolo hacia adentro.";

export default async function (p, comprobar) {
  const carpeta = mkdtempSync(join(tmpdir(), "bornera-limite-"));
  await p.interceptarSelector(true);
  try {
    await probar(p, comprobar, carpeta);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
    rmSync(carpeta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

async function probar(p, comprobar, carpeta) {
  const tecla = ([key, code, w], mods = 0) => p.tecla(key, code, w, mods);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const doc = () => p.evaluar("JSON.stringify([bornera.activo().documento.hojas, bornera.activo().documento.contadores])");
  const hoja = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().documento.hojas[0]))");
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const barra = () => p.evaluar(`document.querySelector(".avisos").textContent.replace(/\\s+/g, " ").trim()`);
  const pista = () => p.evaluar(`document.querySelector(".pista-herramienta")?.textContent ?? ""`);
  const mover = async (x, y, botones = 0) => {
    const q = await p.punto(x, y);
    await p.mouse("mouseMoved", q.x, q.y, { botones });
    await quieto();
    return q;
  };
  /** Píxeles del color de conflicto en el lienzo. */
  const conflicto = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      const t = getComputedStyle(document.documentElement).getPropertyValue("--conflicto").trim(), c = [1, 3, 5].map((i) => parseInt(t.slice(i, i + 2), 16)); let n = 0;
      for (let i = 0; i < d.length; i += 4) if (c.every((v, k) => Math.abs(v - d[i + k]) <= 6)) n++; return n; })()`);
  const abrir = async (nombreArchivo, contenido) => {
    const ruta = join(carpeta, nombreArchivo);
    writeFileSync(ruta, JSON.stringify(contenido));
    await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
    const elegido = p.elegirArchivo(ruta);
    await tecla(O, CTRL);
    await elegido;
    await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
    await p.evaluar(`(() => { delete globalThis.editorAntes; const v = bornera.activo().vista, r = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect(); v.camara.zoom = 1; v.camara.centrar(8, ${R - 6}, r.width, r.height); v.invalidar(); })()`);
    await quieto();
  };

  // ── 1. Arrastrar ──
  await abrir("justo.brn", JUSTO);
  let antes = await doc();
  const toma = await p.punto(0, R - 12);
  await p.mouse("mousePressed", toma.x, toma.y);
  await mover(0, R - 6, 1);
  const limpio = await conflicto();
  const suelta = await mover(0, R - 1, 1);
  const aRayas = await conflicto();
  comprobar("arrastrar afuera: la previa se ve en conflicto y la barra lo dice", limpio === 0 && aRayas > 0 && (await pista()) === `No se puede mover acá: ${SIMBOLO}`, `${limpio} · ${aRayas} · ${await pista()}`);
  await p.captura("limite-arrastrar");
  await p.mouse("mouseReleased", suelta.x, suelta.y);
  await quieto();
  comprobar("al soltar afuera avisa y no cambia nada", (await doc()) === antes && (await pasos()) === 0 && (await barra()).includes(SIMBOLO), await barra());
  await p.arrastrar(await p.punto(0, R - 12), await p.punto(0, R - 2));
  await quieto();
  comprobar("con el borne justo en 10 000, se mueve", (await hoja()).componentes[0].y === R - 2 && (await pasos()) === 1, JSON.stringify((await hoja()).componentes));

  // ── 2. Colocar y pegar ──
  antes = await doc();
  const item = await p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === "Bobina de contactor");
    e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await p.clic(item);
  await mover(14, R - 1);
  comprobar("colocar afuera: previa en conflicto y pista", (await conflicto()) > 0 && (await pista()) === `No se puede colocar acá: ${SIMBOLO}`, await pista());
  await p.captura("limite-colocar");
  await p.clic(await p.punto(14, R - 1));
  await quieto();
  comprobar("el clic afuera no coloca", (await doc()) === antes && (await pasos()) === 1 && (await barra()).includes(SIMBOLO), await barra());
  await p.clic(await p.punto(14, R - 2));
  await p.esc();
  await quieto();
  comprobar("con el borne justo en 10 000, coloca", (await hoja()).componentes.length === 2 && (await hoja()).componentes[1].y === R - 2);

  await p.esc();
  await p.clic(await p.punto(0, R - 2));
  await tecla(C, CTRL);
  await tecla(V, CTRL);
  antes = await doc();
  await mover(7, R);
  comprobar("pegar afuera: previa en conflicto y pista", (await conflicto()) > 0 && (await pista()) === `No se puede pegar acá: ${SIMBOLO}`, await pista());
  await p.captura("limite-pegar");
  await p.clic(await p.punto(7, R));
  await quieto();
  comprobar("el clic afuera no pega", (await doc()) === antes && (await barra()).includes(SIMBOLO), await barra());
  await p.clic(await p.punto(7, R - 2));
  await quieto();
  comprobar("con el borne justo en 10 000, pega", (await hoja()).componentes.length === 3 && (await hoja()).componentes[2].y === R - 2, JSON.stringify([(await hoja()).componentes, await barra()]));
  await p.esc();
  while ((await pasos()) > 0) await tecla(Z, CTRL);
  comprobar("deshacer todo vuelve al archivo", JSON.stringify((await hoja()).componentes) === JSON.stringify(JUSTO.hojas[0].componentes));

  // ── 3. Un archivo de antes ──
  await tecla(C, CTRL); // sin nada elegido: el portapapeles queda con la bobina de recién
  const guardado = () => p.evaluar(`import("/src/editor/portapapeles.ts").then((m) => JSON.stringify(m.recorteGuardado()))`);
  const recorte = await guardado();
  await abrir("viejo.brn", VIEJO);
  antes = await doc();
  comprobar("un archivo de antes, con A2 en 10 002, abre igual", JSON.stringify((await hoja()).componentes) === JSON.stringify(VIEJO.hojas[0].componentes));
  await p.clic(await p.punto(0, R));
  const elegida = () => p.evaluar("[...bornera.activo().seleccion]");
  comprobar("queda elegida solo la bobina", JSON.stringify(await elegida()) === '["c1"]', JSON.stringify(await elegida()));
  for (const [que, t, mods] of [["borrar", SUPR, 0], ["cortar", X, CTRL]]) {
    await tecla(t, mods);
    await quieto();
    comprobar(`${que} la bobina vieja avisa y no cambia nada`, (await barra()).includes(`No se puede ${que}: ${BORRAR}`) && (await doc()) === antes && (await pasos()) === 0, await barra());
    comprobar(`${que}: el portapapeles queda igual y la bobina sigue elegida`, recorte !== "null" && (await guardado()) === recorte && JSON.stringify(await elegida()) === '["c1"]');
    // A 1024 px el aviso no entra entero (termina en «…»): se tiene que leer el motivo y el primer arreglo.
    const lee = await p.evaluar(`(() => { const a = document.querySelector(".avisos"), t = a.firstChild, hasta = "Borrá también el cable", r = document.createRange();
      r.setStart(t, 0); r.setEnd(t, t.data.indexOf(hasta) + hasta.length); return [r.getBoundingClientRect().width, a.clientWidth]; })()`);
    comprobar(`${que}: a 1024 px se lee hasta «Borrá también el cable»`, lee[0] > 0 && lee[0] + 15 <= lee[1], JSON.stringify(lee));
    await p.captura(`limite-${que}`);
  }
  await p.evaluar(`bornera.activo().seleccionarIds(["c1", "c2"])`);
  await p.arrastrar(await p.punto(0, R), await p.punto(0, R - 8));
  await quieto();
  comprobar("las dos juntas se mueven hacia adentro", JSON.stringify((await hoja()).componentes.map((c) => c.y)) === JSON.stringify([R - 8, R - 8]) && (await pasos()) === 1);
  await p.evaluar(`bornera.activo().seleccionarIds(["c1"])`);
  await tecla(SUPR);
  await quieto();
  const h = await hoja();
  comprobar("adentro, borrar una suelta el cable como siempre", h.componentes.length === 1 && h.cables[0]?.desde.tipo === "libre" && h.cables[0].desde.y === R - 6, JSON.stringify(h.cables));
}
