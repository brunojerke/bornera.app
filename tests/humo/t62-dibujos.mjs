// T62: los dibujos de la hoja se ven en la app real a 1024×600
// (docs/plan-T62.md). La marcha-parada dibujada del corpus (v2) con una línea
// continua que cruza un cable, una a rayas, dos rectángulos y textos de los
// tres tamaños.
//  1. Los tres tipos se ven, en el color --dibujo, en los dos temas.
//  2. Debajo de los cables: en el cruce se ve el cable.
//  3. Encuadrar (F) los incluye. Quieto, 0 cuadros.
//  4. Mover un componente y deshacer deja la misma imagen.
//  5. En Simular se ven igual, también con el circuito en marcha.
//  6. El color, a ΔE00 ≥ 30 del lienzo y ≥ 15 de los demás, en los dos temas.

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";
import { aRgb, deltaE00 } from "./color.mjs";

export const nombre = "T62: líneas, rectángulos y textos en el lienzo";

const O = ["o", "KeyO", 79];
const Z = ["z", "KeyZ", 90];
const F5 = ["F5", "F5", 116];
const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const info = (texto) => console.log(`  ·   ${texto}`);

export default async function (p, comprobar) {
  const carpeta = mkdtempSync(join(tmpdir(), "bornera-dibujos-"));
  await p.interceptarSelector(true);
  try {
    await probar(p, comprobar, carpeta);
  } finally {
    await p.tema("oscuro").catch(() => undefined);
    await p.interceptarSelector(false).catch(() => undefined);
    rmSync(carpeta, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

async function probar(p, comprobar, carpeta) {
  const tecla = ([key, code, w], mods = 0) => p.tecla(key, code, w, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const quieto = async () => {
    await p.evaluar("new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true))))");
    await esperar(400);
  };
  const token = (n) => p.evaluar(`getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(n)}).trim()`);
  /** El color de la pantalla en el píxel del punto (x, y) de la grilla. */
  const pixel = (x, y) =>
    p.evaluar(`(() => { const v = bornera.activo().vista, c = v.camara, cv = document.querySelector("canvas[aria-label^=Lienzo]"), k = c.escala * devicePixelRatio;
      const ox = Math.round(c.x * k), oy = Math.round(c.y * k); return [...cv.getContext("2d").getImageData(Math.round(${x} * k) - ox, Math.round(${y} * k) - oy, 1, 1).data].slice(0, 3); })()`);
  /** Cuántos píxeles de la pantalla tienen justo ese color, en la caja (unidades) o en todo el lienzo; y la suma de la imagen. */
  const contar = (color, caja = null) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), c = bornera.activo().vista.camara, k = c.escala * devicePixelRatio, q = ${JSON.stringify(caja)};
      const r = q ? [Math.round((q[0] - c.x) * k), Math.round((q[1] - c.y) * k), Math.round(q[2] * k), Math.round(q[3] * k)] : [0, 0, cv.width, cv.height];
      const d = cv.getContext("2d").getImageData(...r).data, [a, b, e] = ${JSON.stringify(aRgb(color))}; let n = 0, s = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] === a && d[i + 1] === b && d[i + 2] === e) n++; s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; }
      return { n, s }; })()`);
  const mismo = (a, color) => JSON.stringify(a) === JSON.stringify(aRgb(color));

  // ── El archivo ──
  const doc = JSON.parse(readFileSync(CORPUS, "utf8"));
  const hoja = doc.hojas[0];
  hoja.plano = null; // desde T68, F mostraría el marco entero, con los textos ocultos por el zoom
  hoja.dibujos.push(
    { id: "d3", tipo: "linea", x1: -5, y1: 18, x2: 9, y2: 18, trazo: "continuo" },
    { id: "d4", tipo: "linea", x1: 26, y1: -8, x2: 40, y2: 10, trazo: "rayas" },
    { id: "d5", tipo: "rectangulo", x: 27, y: 14, ancho: 14, alto: 9, trazo: "continuo" },
    { id: "d6", tipo: "texto", x: 28, y: 16, texto: "Tablero 1\nPlanta baja\nReserva", tamano: "chico" },
    { id: "d7", tipo: "texto", x: 27, y: 27, texto: "POTENCIA", tamano: "grande" },
  );
  doc.contadores.d = 8;
  const ruta = join(carpeta, "dibujos.brn.json");
  writeFileSync(ruta, JSON.stringify(doc));
  await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
  const elegido = p.elegirArchivo(ruta);
  await tecla(O, CTRL);
  await elegido;
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void delete globalThis.editorAntes");
  await tecla(["f", "KeyF", 70]);
  await quieto();

  // ── 1 y 2. Se ven, en los dos temas, debajo de los cables ──
  const vista = await p.evaluar(`(() => { const c = bornera.activo().vista.camara; return { zoom: c.zoom, escala: c.escala }; })()`);
  info(`zoom ${(vista.zoom * 100).toFixed(0)} % (${vista.escala.toFixed(1)} px por unidad)`);
  const fotos = {};
  for (const tema of ["oscuro", "claro"]) {
    await p.tema(tema);
    await quieto();
    const [dibujo, simbolo] = [await token("--dibujo"), await token("--simbolo")];
    comprobar(`${tema}: el color es ${tema === "oscuro" ? "#5fa8a0" : "#115e59"}`, dibujo === (tema === "oscuro" ? "#5fa8a0" : "#115e59"), dibujo);
    const partes = {
      "línea continua": [4, 17, 5, 2],
      "línea a rayas": [26, -8, 14, 18],
      "rectángulo a rayas": [-7, 0, 2, 12],
      "rectángulo continuo": [26, 14, 2, 9],
      "texto medio, dos líneas": [-5, -11.5, 26, 1.5],
      "texto medio, 2.ª línea": [-5, -9.2, 26, 1.1],
      "texto chico": [28, 15, 8, 4],
      "texto grande": [27, 25.5, 14, 3],
    };
    for (const [que, caja] of Object.entries(partes)) {
      const { n } = await contar(dibujo, caja);
      // La línea inclinada va suavizada: casi ningún píxel lleva el color justo.
      const suave = que === "línea a rayas";
      const hay = suave ? (await contar(await token("--lienzo"), caja)).n < (await contar(await token("--lienzo"), [42, -8, 14, 18])).n : n > 0;
      comprobar(`${tema}: se ve: ${que}`, hay, String(n));
    }
    const [cruce, alLado] = [await pixel(0, 18), await pixel(3, 18)];
    comprobar(`${tema}: en el cruce se ve el cable y al lado la línea`, mismo(cruce, simbolo) && mismo(alLado, dibujo), JSON.stringify({ cruce, alLado, simbolo, dibujo }));
    fotos[tema] = await contar(dibujo);
    await p.captura(`dibujos-${tema}`);

    // ── 6. El color ──
    const otros = ["--simbolo", "--borne", "--aviso", "--conflicto", "--sim-fase", "--sim-neutro", "--sim-encendida", "--sim-espera", "--sim-disparo", "--acento", "--grilla", "--grilla-mayor", "--grilla-origen"];
    const d = {};
    for (const o of otros) d[o] = Math.round(deltaE00(dibujo, await token(o)) * 10) / 10;
    const alLienzo = deltaE00(dibujo, await token("--lienzo"));
    comprobar(`${tema}: ΔE00 ≥ 30 del lienzo y ≥ 15 de los demás colores`, alLienzo >= 30 && Object.values(d).every((x) => x >= 15), JSON.stringify({ lienzo: alLienzo, ...d }));
  }

  // ── 3. Encuadrar los incluye; quieto, 0 cuadros ──
  await p.tema("oscuro");
  await quieto();
  const cabe = await p.evaluar(`(() => { const v = bornera.activo().vista, c = v.camara, cv = document.querySelector("canvas[aria-label^=Lienzo]");
    return [c.x, c.y, c.x + cv.clientWidth / c.escala, c.y + cv.clientHeight / c.escala]; })()`);
  comprobar("F: entran todos los dibujos en la vista", cabe[0] <= -6 && cabe[1] <= -11 && cabe[2] >= 41 && cabe[3] >= 33, JSON.stringify(cabe));
  const cuadros = await p.evaluar(`(async () => { const c = bornera.activo().vista.capas, antes = c.dibujar; let n = 0; c.dibujar = function (...a) { n++; return antes.apply(this, a); };
    await new Promise((r) => setTimeout(r, 1500)); delete c.dibujar; return n; })()`);
  comprobar("quieto 1,5 s: 0 cuadros", cuadros === 0, String(cuadros));

  // ── 4. Mover y deshacer ──
  const antes = await contar("#5fa8a0");
  await p.evaluar(`(async () => { const { Mover } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Mover(bornera.editor.documento.hojas[0].componentes.map((c) => c.id), 6, 0)); })()`);
  await quieto();
  const movido = await contar("#5fa8a0");
  await tecla(Z, CTRL);
  await quieto();
  const despues = await contar("#5fa8a0");
  comprobar("mover el circuito cambia la imagen, y deshacer la deja idéntica", movido.s !== antes.s && despues.s === antes.s && despues.n === antes.n, JSON.stringify({ antes, movido, despues }));

  // ── 5. En Simular ──
  await tecla(F5);
  await quieto();
  comprobar("F5: entra a Simular", (await modo()) === "simular");
  const sim = await contar("#5fa8a0");
  comprobar("en Simular los dibujos se ven igual", sim.n === antes.n, JSON.stringify({ editar: antes.n, simular: sim.n }));
  const s1 = hoja.componentes.find((c) => c.etiqueta === "S1").id;
  const enMarcha = await p.evaluar(`(() => { const e = bornera.editor; e.presionarPulsador(${JSON.stringify(s1)}); e.soltarSimulacion(); return e.escena.componentesEn({ x: -100, y: -100, ancho: 300, alto: 300 }).filter(([, c]) => c.encendido).length; })()`);
  await quieto();
  const marcha = await contar("#5fa8a0");
  comprobar("con el circuito en marcha, también", enMarcha > 0 && marcha.n === antes.n, JSON.stringify({ enMarcha, n: marcha.n }));
  await p.captura("dibujos-simular");
  await tecla(F5);
  await quieto();
  comprobar("F5: vuelve a Editar, con la misma imagen", (await modo()) === "editar" && (await contar("#5fa8a0")).s === antes.s);
}
