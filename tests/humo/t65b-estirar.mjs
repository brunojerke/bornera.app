// T65b: estirar una línea por la punta y un rectángulo por la esquina, en la
// app real a 1024×600 (docs/plan-T65b.md), sobre la marcha-parada dibujada.
//  1. Al 100 % y al 31 % (aj. 1): el tirador se ve, con los colores de los dos
//     temas, se agarra desde el borde de su zona y estira; un paso; lo
//     redibujado por partes = todo; deshacer vuelve la imagen del principio.
//  2. Ctrl+Z a medias cancela; otro, deshace el paso anterior (L1, aj. 3). Esc y
//     Mayús con el mouse quieto.
//  3. Un clic sin mover sobre el tirador elige el cable de abajo (D2 A, aj. 4).
//  4. Con dos elegidos, y en Simular, no hay tiradores.

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CTRL, esperar, MAYUS } from "./cdp.mjs";

export const nombre = "T65b: estirar líneas y rectángulos";

const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const [E, L, O, Y, Z] = ["e", "l", "o", "y", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const F5 = ["F5", "F5", 116];
/** Al lado del circuito, donde no hay nada. */
const RECT = { tipo: "rectangulo", x: 46, y: 4, ancho: 12, alto: 8, trazo: "continuo" };
const LINEA = { tipo: "linea", x1: 46, y1: 16, x2: 58, y2: 20, trazo: "continuo" };

export default async function (p, comprobar) {
  await p.interceptarSelector(true);
  try {
    await probar(p, comprobar);
  } finally {
    await p.tema("oscuro").catch(() => undefined);
    await p.interceptarSelector(false).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, w], mods = 0) => p.tecla(key, code, w, mods);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const elegidos = () => p.evaluar("[...bornera.activo().seleccion].sort()");
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const hoja = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().documento.hojas[0]))");
  const estirando = () => p.evaluar("bornera.activo().trazando");
  const cursor = () => p.evaluar(`document.querySelector("canvas[aria-label^=Lienzo]").parentElement.style.cursor`);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const imagen = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; return s; })()`);
  const entera = async () => {
    await p.evaluar("(() => { const v = bornera.activo().vista; v.capas.invalidarEstatica(); v.invalidar(); })()");
    await quieto();
    return imagen();
  };
  /** De los 10×10 px alrededor de (x, y): cuántos son del fondo del lienzo y cuántos tienen más de la mitad de acento (un borde entre dos píxeles sale suavizado). */
  const alrededor = ([x, y]) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), c = bornera.activo().vista.camara, k = c.escala * devicePixelRatio, e = getComputedStyle(document.documentElement);
      const d = cv.getContext("2d").getImageData(Math.round((${x} - c.x) * k) - 5, Math.round((${y} - c.y) * k) - 5, 10, 10).data;
      const [f, a] = ["--lienzo", "--acento"].map((t) => [1, 3, 5].map((i) => parseInt(e.getPropertyValue(t).trim().slice(i, i + 2), 16)));
      /** 0 en el color del lienzo, 1 en el de acento; NaN si no está entre los dos. */
      const mezcla = (i) => { const v = a.map((x, n) => x - f[n]), w = f.map((x, n) => d[i + n] - x), k = v.reduce((s, x, n) => s + x * w[n], 0) / v.reduce((s, x) => s + x * x, 0); return v.every((x, n) => Math.abs(x * k - w[n]) <= 12) ? k : NaN; };
      let acento = 0, lienzo = 0;
      for (let i = 0; i < d.length; i += 4) { const k = mezcla(i); if (k > 0.5) acento++; else if (Math.abs(k) < 0.1) lienzo++; }
      return { acento, lienzo, centro: Math.abs(mezcla((5 * 10 + 5) * 4)) < 0.1 }; })()`);
  /** Aprieta en `a` y va hasta `b`, sin soltar. Devuelve el punto de la página de `b`. */
  const empezar = async (a, b) => {
    const [i, f] = [await p.punto(...a), await p.punto(...b)];
    await p.mouse("mouseMoved", i.x, i.y);
    await p.mouse("mousePressed", i.x, i.y);
    for (let n = 1; n <= 4; n++) await p.mouse("mouseMoved", i.x + ((f.x - i.x) * n) / 4, i.y + ((f.y - i.y) * n) / 4, { botones: 1 });
    await quieto();
    return f;
  };
  const soltar = async (f) => {
    await p.mouse("mouseReleased", f.x, f.y);
    await quieto();
  };
  const encuadrar = async (zoom, x, y) => {
    await p.evaluar(`(() => { const v = bornera.activo().vista, r = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect(); v.camara.zoom = ${zoom}; v.camara.centrar(${x}, ${y}, r.width, r.height); v.invalidar(); })()`);
    await quieto();
  };

  await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
  const elegido = p.elegirArchivo(CORPUS);
  await tecla(O, CTRL);
  await elegido;
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void delete globalThis.editorAntes");
  const original = await hoja();
  comprobar("el corpus se abrió, a 1024×600", igual(original.dibujos, JSON.parse(readFileSync(CORPUS, "utf8")).hojas[0].dibujos) && igual(await p.evaluar("[innerWidth, innerHeight]"), [1024, 600]));

  await encuadrar(1, 52, 12);
  await tecla(E);
  await p.arrastrar(await p.punto(RECT.x, RECT.y), await p.punto(RECT.x + RECT.ancho, RECT.y + RECT.alto));
  await tecla(L);
  await p.arrastrar(await p.punto(LINEA.x1, LINEA.y1), await p.punto(LINEA.x2, LINEA.y2));
  await p.esc();
  const base = await hoja();
  const [r, l] = base.dibujos.slice(-2);
  const sinId = ({ id: _, ...d }) => d;
  comprobar("quedan dibujados un rectángulo y una línea", igual([sinId(r), sinId(l)], [RECT, LINEA]) && (await pasos()) === 2, JSON.stringify([r, l]));
  const dibujo = async (id) => (await hoja()).dibujos.find((d) => d.id === id);

  // ── 1. Al 100 % y al 31 % (aj. 1) ──
  for (const [que, zoom] of [["100 %", 1], ["31 %", 0.31]]) {
    await encuadrar(zoom, 52, 12);
    const casos = [
      { n: "rectángulo", d: r, lado: [52, 4], punta: [58, 12], hacia: [64, 18], flecha: "nwse-resize", queda: { ...r, ancho: 18, alto: 14 } },
      { n: "línea", d: l, lado: [52, 18], punta: [58, 20], hacia: [64, 14], flecha: "crosshair", queda: { ...l, x2: 64, y2: 14 } },
    ];
    for (const c of casos) {
      await p.esc();
      await p.clic(await p.punto(...c.lado));
      for (const tema of ["claro", "oscuro"]) {
        await p.tema(tema);
        await quieto();
        const t = await alrededor(c.punta);
        comprobar(`${que}, ${tema}: el tirador (${c.n}) se ve: borde de acento y fondo del lienzo`, igual(await elegidos(), [c.d.id]) && t.centro && t.acento >= 12 && t.lienzo >= 12, JSON.stringify(t));
        await p.captura(`t65b-${c.n === "línea" ? "linea" : "rectangulo"}-${zoom * 100}-${tema}`);
      }
      const antes = await imagen();
      // Desde casi el borde de la zona (0,75 unidades), del lado de afuera, donde no hay trazo.
      const toma = [c.punta[0] + 0.65, c.punta[1] + 0.65];
      const i = await p.punto(...toma);
      await p.mouse("mouseMoved", i.x, i.y);
      comprobar(`${que}: sobre el tirador, el cursor es ${c.flecha}`, (await cursor()) === c.flecha, await cursor());
      const f = await empezar(toma, [c.hacia[0] + 0.65, c.hacia[1] + 0.65]);
      comprobar(`${que}: a medias se ve la previa y la hoja sigue igual`, (await estirando()) && igual(await hoja(), base) && (await imagen()) !== antes);
      await p.captura(`t65b-previa-${c.n === "línea" ? "linea" : "rectangulo"}-${zoom * 100}`);
      await soltar(f);
      const queda = await imagen();
      comprobar(`${que}: se agarra y estira, un paso, con su id y su trazo, y sigue elegido`, igual(await dibujo(c.d.id), c.queda) && (await pasos()) === 3 && igual(await elegidos(), [c.d.id]), JSON.stringify(await dibujo(c.d.id)));
      comprobar(`${que}: lo redibujado por partes = todo`, (await entera()) === queda);
      await tecla(Z, CTRL);
      await quieto();
      comprobar(`${que}: deshacer lo deja como estaba, también la imagen`, igual(await hoja(), base) && (await imagen()) === antes);
      await tecla(Y, CTRL);
      await quieto();
      comprobar(`${que}: rehacer, idéntico`, igual(await dibujo(c.d.id), c.queda) && (await imagen()) === queda);
      await tecla(Z, CTRL);
      await quieto();
    }
  }

  // ── 2. A medias (L1, aj. 3) ──
  await encuadrar(1, 52, 12);
  await p.esc();
  await p.clic(await p.punto(52, 4));
  await soltar(await empezar([58, 12], [60, 14]));
  const uno = await hoja();
  const f = await empezar([60, 14], [64, 18]);
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z a medias: cancela el estirón y no deshace el anterior", !(await estirando()) && igual(await hoja(), uno) && (await pasos()) === 3);
  await soltar(f);
  comprobar("soltar después no hace nada", igual(await hoja(), uno) && igual(await elegidos(), [r.id]));
  await tecla(Z, CTRL);
  comprobar("el segundo Ctrl+Z deshace el paso anterior", igual(await hoja(), base) && (await pasos()) === 2);
  const g = await empezar([58, 12], [64, 18]);
  await p.esc();
  await soltar(g);
  comprobar("Esc a medias: vuelve, sin paso, y sigue elegido", igual(await hoja(), base) && (await pasos()) === 2 && igual(await elegidos(), [r.id]));
  await p.esc();
  await p.clic(await p.punto(52, 18));
  const h = await empezar([58, 20], [64, 17]);
  await p.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Shift", code: "ShiftLeft", windowsVirtualKeyCode: 16, modifiers: MAYUS });
  const derecha = await p.evaluar("bornera.activo().seleccionar.estirando.dibujo");
  await p.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Shift", code: "ShiftLeft", windowsVirtualKeyCode: 16 });
  const libre = await p.evaluar("bornera.activo().seleccionar.estirando.dibujo");
  comprobar("Mayús con el mouse quieto la endereza, y al soltarla vuelve", derecha.y2 === 16 && libre.y2 === 17, JSON.stringify([derecha, libre]));
  await p.esc();
  await soltar(h);

  // ── 3. Qué elige un clic (D2 A, aj. 4) ──
  const cable = await p.evaluar(`(() => { const e = bornera.activo(); for (let x = -10; x < 40; x++) for (let y = -10; y < 34; y++) { const id = e.escena.idEnPunto(x, y, 0.1); if (id && e.escena.obtenerCable(id)) return { x, y, id }; } return null; })()`);
  await encuadrar(1, cable.x + 6, cable.y - 4);
  await tecla(L);
  await p.arrastrar(await p.punto(cable.x + 12, cable.y - 9), await p.punto(cable.x, cable.y));
  await p.esc();
  const nueva = (await hoja()).dibujos.at(-1);
  await p.evaluar(`bornera.activo().seleccionarIds(["${nueva.id}"])`);
  await quieto();
  await p.clic(await p.punto(cable.x, cable.y));
  comprobar("un clic sin mover sobre el tirador elige el cable de abajo", igual(await elegidos(), [cable.id]) && (await pasos()) === 3, JSON.stringify(await elegidos()));
  await p.evaluar(`bornera.activo().seleccionarIds(["${nueva.id}"])`);
  await p.arrastrar(await p.punto(cable.x, cable.y), await p.punto(cable.x + 4, cable.y - 6));
  const t = await hoja();
  comprobar("arrastrar desde ahí estira la línea y no toca el circuito", igual([t.componentes, t.cables], [original.componentes, original.cables]) && t.dibujos.at(-1).x2 === cable.x + 4 && t.dibujos.at(-1).y2 === cable.y - 6, JSON.stringify(t.dibujos.at(-1)));
  await tecla(Z, CTRL);
  await tecla(Z, CTRL);

  // ── 4. Con varios y en Simular ──
  await encuadrar(1, 52, 12);
  await p.evaluar(`bornera.activo().seleccionarIds(["${r.id}", "${l.id}"])`);
  await quieto();
  comprobar("con dos elegidos no hay tiradores", !(await alrededor([58, 12])).centro);
  await p.evaluar(`bornera.activo().seleccionarIds(["${r.id}"])`);
  await tecla(F5);
  await quieto();
  const s = await alrededor([58, 12]);
  await p.arrastrar(await p.punto(58, 12), await p.punto(64, 18));
  comprobar("en Simular no hay tiradores ni se estira", s.acento === 0 && igual(await elegidos(), []) && igual(await hoja(), base), JSON.stringify(s));
  await tecla(F5);
  await quieto();
  await esperar(30);
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
