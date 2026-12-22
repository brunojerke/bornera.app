// T64: los dibujos se eligen, se arrastran, se copian y se borran en la app
// real a 1024×600 (docs/plan-T64.md), sobre la marcha-parada dibujada del
// corpus (v2) más una línea y un rectángulo grande.
//  1. Clic en un lado del rectángulo, en la línea y en el texto; adentro, nada.
//     El panel los cuenta. Ganan el cable y el símbolo.
//  2. Arrastrar y deshacer: lo que se redibuja por partes queda idéntico, píxel
//     por píxel, a redibujar todo (ajuste 4).
//  3. Recuadro a la derecha y a la izquierda.
//  4. Ctrl+A y Editar › Seleccionar todo; en un campo de texto, lo del campo.
//  5. La previa de pegar muestra los dibujos (ajuste 3); Ctrl+C, Ctrl+V, Ctrl+D
//     y Supr, un paso de deshacer cada uno.
//  6. En Simular no se eligen ni se mueven.
//  7. Borrar una hoja con solo dibujos pregunta.
//  8. El aviso del formato 2 sale una vez, y el diálogo sin guardar lo dice.

import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T64: elegir, arrastrar, copiar y borrar dibujos";

const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const [A, C, D, N, O, S, V, Z] = ["a", "c", "d", "n", "o", "s", "v", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const F5 = ["F5", "F5", 116];
const SUPR = ["Delete", "Delete", 46];
const AVISO_V2 = "Este archivo ya no abre en Bornera 0.1.10 o anterior";

export default async function (p, comprobar) {
  const carpeta = mkdtempSync(join(tmpdir(), "bornera-t64-"));
  const descargas = mkdtempSync(join(tmpdir(), "bornera-t64-descargas-"));
  await p.interceptarSelector(true);
  await p.descargasEn(descargas);
  try {
    await probar(p, comprobar, carpeta, descargas);
  } finally {
    await p.descargasEn(null).catch(() => undefined);
    await p.interceptarSelector(false).catch(() => undefined);
    for (const c of [carpeta, descargas]) rmSync(c, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

async function probar(p, comprobar, carpeta, descargas) {
  const tecla = ([key, code, w], mods = 0) => p.tecla(key, code, w, mods);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const elegidos = () => p.evaluar("[...bornera.activo().seleccion].sort()");
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const hoja = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().documento.hojas[0]))");
  const panel = () => p.evaluar(`document.querySelector('aside[aria-label="Propiedades"]').textContent.replace(/\\s+/g, " ").trim()`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const clicEn = async (x, y, mods = 0) => p.clic(await p.punto(x, y), mods);
  const arrastrar = async (a, b) => p.arrastrar(await p.punto(...a), await p.punto(...b));
  const fuera = () => clicEn(33, 20);
  /** Suma de todos los píxeles del lienzo, en orden. */
  const imagen = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; return s; })()`);
  /** La imagen de ahora y la de redibujar todo: tienen que ser la misma. */
  const parcialYEntera = async () => {
    await quieto();
    const parcial = await imagen();
    await p.evaluar("(() => { const v = bornera.activo().vista; v.capas.invalidarEstatica(); v.invalidar(); })()");
    await quieto();
    return { parcial, entera: await imagen() };
  };
  /** Píxeles del color de un token en una caja (unidades). */
  const pixeles = (token, [x, y, ancho, alto]) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), c = bornera.activo().vista.camara, k = c.escala * devicePixelRatio;
      const h = getComputedStyle(document.documentElement).getPropertyValue("${token}").trim().slice(1), [a, b, e] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      const d = cv.getContext("2d").getImageData(Math.round((${x} - c.x) * k), Math.round((${y} - c.y) * k), Math.round(${ancho} * k), Math.round(${alto} * k)).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === a && d[i + 1] === b && d[i + 2] === e) n++; return n; })()`);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  // ── El archivo: d1 rectángulo a rayas, d2 texto, d3 línea y d4 rectángulo grande ──
  const doc = JSON.parse(readFileSync(CORPUS, "utf8"));
  doc.hojas[0].plano = null; // desde T68, F mostraría el marco entero, con los textos ocultos por el zoom
  doc.hojas[0].dibujos.push(
    { id: "d3", tipo: "linea", x1: 28, y1: 0, x2: 36, y2: 8, trazo: "continuo" },
    { id: "d4", tipo: "rectangulo", x: -10, y: -13, ancho: 49, alto: 49, trazo: "continuo" },
  );
  doc.contadores.d = 5;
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
  const original = await hoja();

  // ── 1. Elegir ──
  for (const [que, x, y, id] of [
    ["un lado del rectángulo", -6, 15, "d1"],
    ["el trazo de la línea inclinada", 32, 4, "d3"],
    ["el texto", -4, -10, "d2"],
    ["el 2.º renglón del texto", 2, -8.4, "d2"],
    ["el rectángulo grande", -10, 14, "d4"],
  ]) {
    await clicEn(x, y);
    comprobar(`clic en ${que}: lo elige`, igual(await elegidos(), [id]), JSON.stringify(await elegidos()));
  }
  comprobar("el panel dice «1 dibujo seleccionado»", (await panel()).includes("1 dibujo seleccionado"), await panel());
  await clicEn(33, 20);
  comprobar("clic adentro del rectángulo: nada", igual(await elegidos(), []) && (await panel()).includes("Nada seleccionado"), JSON.stringify(await elegidos()));
  await clicEn(0, 11);
  comprobar("clic en un símbolo: el símbolo", igual(await elegidos(), ["c3"]), JSON.stringify(await elegidos()));
  comprobar("elegir no deja pasos", (await pasos()) === 0);

  // ── 2. Arrastrar y deshacer: por partes = entero ──
  await fuera();
  await quieto();
  const antes = await imagen();
  for (const [que, desde, hasta] of [
    ["el rectángulo grande", [-10, 14], [-8, 15]],
    ["la línea inclinada", [32, 4], [35, 9]],
    ["el texto", [-4, -10], [10, -11]],
  ]) {
    await arrastrar(desde, hasta);
    comprobar(`arrastrar ${que}: un paso`, (await pasos()) === 1, String(await pasos()));
    await fuera();
    const movido = await parcialYEntera();
    comprobar(`${que} movido: redibujar por partes da la misma imagen que redibujar todo`, movido.parcial === movido.entera && movido.parcial !== antes, JSON.stringify({ antes, ...movido }));
    await tecla(Z, CTRL);
    const vuelto = await parcialYEntera();
    comprobar(`${que}, deshecho: idéntico al principio`, vuelto.parcial === antes && vuelto.entera === antes && igual(await hoja(), original), JSON.stringify({ antes, ...vuelto }));
  }

  // ── 3. Recuadro ──
  await arrastrar([26, -3], [38, 11]);
  comprobar("recuadro a la derecha: la línea, entera adentro", igual(await elegidos(), ["d3"]), JSON.stringify(await elegidos()));
  await arrastrar([-8, 20], [-12, 15]);
  comprobar("recuadro a la izquierda sobre un lado: el rectángulo", igual(await elegidos(), ["d4"]), JSON.stringify(await elegidos()));
  await arrastrar([36, 25], [30, 20]);
  comprobar("recuadro a la izquierda adentro del rectángulo: nada", igual(await elegidos(), []), JSON.stringify(await elegidos()));

  // ── 4. Ctrl+A ──
  const todos = [...original.componentes, ...original.cables, ...original.dibujos].map((x) => x.id).sort();
  await tecla(A, CTRL);
  comprobar("Ctrl+A: toda la hoja", igual(await elegidos(), todos), JSON.stringify(await elegidos()));
  comprobar("el panel cuenta los tres", (await panel()).includes("7 componentes, 8 cables y 4 dibujos seleccionados"), await panel());
  await p.captura("t64-todo-elegido");
  await fuera();
  const menuEditar = await p.caja('nav.menu-principal [data-menu="1"]');
  await p.clic({ x: menuEditar.cx, y: menuEditar.cy });
  const opcion = await p.evaluar(`(() => { const b = [...document.querySelectorAll("nav.menu-principal .opcion")].find((x) => x.querySelector(".texto")?.textContent === "Seleccionar todo");
    if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, texto: b.textContent.replace(/\\s+/g, " ").trim(), gris: b.disabled }; })()`);
  comprobar("Editar › Seleccionar todo, con su atajo", opcion !== null && !opcion.gris && opcion.texto.includes("Ctrl+A"), JSON.stringify(opcion));
  if (opcion) await p.clic(opcion);
  comprobar("y hace lo mismo", igual(await elegidos(), todos));
  // En la etiqueta del panel: se elige el texto del campo, no la hoja (aj. 1).
  await clicEn(0, 11);
  const campo = await p.evaluar(`(() => { const i = document.querySelector('aside[aria-label="Propiedades"] input'); i.focus(); i.setSelectionRange(0, 0); return i.value; })()`);
  await p.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: CTRL, commands: ["selectAll"] });
  await p.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "a", code: "KeyA", windowsVirtualKeyCode: 65, modifiers: CTRL });
  const marcado = await p.evaluar(`(() => { const i = document.activeElement; return i.value?.slice(i.selectionStart, i.selectionEnd) ?? null; })()`);
  comprobar("Ctrl+A en la etiqueta del panel: todo el texto del campo, y la hoja queda como estaba", campo === "S1" && marcado === campo && igual(await elegidos(), ["c3"]), JSON.stringify({ campo, marcado, elegidos: await elegidos() }));
  await p.evaluar("document.activeElement.blur()");

  // ── 5. Copiar, pegar, duplicar y borrar ──
  await clicEn(32, 4);
  await clicEn(-4, -10, 8);
  await tecla(C, CTRL);
  await fuera();
  await tecla(V, CTRL);
  const donde = await p.punto(30, 27);
  await p.mouse("mouseMoved", donde.x, donde.y);
  await esperar(60);
  await quieto();
  const previa = await p.evaluar(`(() => { const t = bornera.activo().pegando; return t && t.previa ? { dx: t.previa.dx, dy: t.previa.dy } : null; })()`);
  const enPrevia = previa ? { texto: await pixeles("--acento", [-5 + previa.dx, -11 + previa.dy, 14, 3]), linea: await imagen() } : null;
  comprobar("la previa de pegar muestra el texto", (enPrevia?.texto ?? 0) > 0, JSON.stringify({ previa, enPrevia }));
  await p.captura("t64-previa-pegar");
  await p.clic(donde);
  comprobar("Ctrl+V: un paso, con los dos dibujos y elegidos", (await pasos()) === 1 && (await hoja()).dibujos.length === 6 && (await elegidos()).length === 2, JSON.stringify({ pasos: await pasos(), elegidos: await elegidos() }));
  await p.esc();
  await tecla(Z, CTRL);
  comprobar("deshacer los saca", igual(await hoja(), original));
  await clicEn(32, 4);
  await tecla(D, CTRL);
  const copia = (await hoja()).dibujos.at(-1);
  comprobar("Ctrl+D: la copia de la línea, 10 a la derecha", (await pasos()) === 1 && copia.x1 === 38 && copia.y1 === 0, JSON.stringify(copia));
  await tecla(Z, CTRL);
  await tecla(A, CTRL);
  await tecla(SUPR);
  const vacia = await hoja();
  comprobar("Supr con todo elegido: un paso y la hoja vacía", (await pasos()) === 1 && vacia.componentes.length + vacia.cables.length + (vacia.dibujos?.length ?? 0) === 0);
  await tecla(Z, CTRL);
  const repuesta = await parcialYEntera();
  comprobar("deshacer trae todo, con la misma imagen", igual(await hoja(), original) && repuesta.parcial === antes && repuesta.entera === antes, JSON.stringify({ antes, ...repuesta }));

  // ── 6. Simular ──
  await clicEn(32, 4);
  await tecla(F5);
  await quieto();
  const simula = await p.evaluar(`document.querySelector(".estado .modo.simulando") !== null`);
  comprobar("F5 con un dibujo elegido: entra, y el dibujo sale de la selección", simula && igual(await elegidos(), []), JSON.stringify(await elegidos()));
  await clicEn(-10, 14);
  comprobar("en Simular el clic en un dibujo no lo elige", igual(await elegidos(), []));
  await arrastrar([32, 4], [36, 10]);
  await tecla(A, CTRL);
  await tecla(SUPR);
  comprobar("ni se arrastra ni se borra, ni anda Ctrl+A", igual(await hoja(), original) && igual(await elegidos(), []));
  await tecla(F5);
  await quieto();
  comprobar("al volver a Editar, la misma imagen", (await parcialYEntera()).parcial === antes);

  // ── 7 y 8. Documento nuevo: borrar la hoja y el aviso del formato 2 ──
  await tecla(N, CTRL);
  await p.esperarA("bornera.editor.documento.hojas[0].componentes.length === 0", 8000);
  const dibujar = (x, i = 0) =>
    p.evaluar(`(async () => { const { colocarDibujo } = await import("/src/core/model/comandosDibujo.ts"); const d = bornera.documento;
      d.editor.ejecutar(colocarDibujo(d.documento, { tipo: "linea", x1: ${x}, y1: 0, x2: ${x + 5}, y2: 0, trazo: "continuo" }, ${i})); })()`);
  /** Guarda (Ctrl+S, una descarga en el navegador) y devuelve el aviso de la barra. */
  const guardar = async () => {
    await tecla(S, CTRL);
    for (let i = 0; i < 80; i++) {
      const listos = readdirSync(descargas).filter((f) => !f.endsWith(".crdownload") && !f.endsWith(".tmp"));
      if (listos.length > 0 && (await aviso()).startsWith("Guardado")) break;
      await esperar(100);
    }
    const texto = await aviso();
    for (const f of readdirSync(descargas)) rmSync(join(descargas, f), { force: true });
    await esperar(100);
    return texto;
  };
  const primero = await guardar();
  comprobar("sin dibujos: guardar no avisa nada del formato", primero.startsWith("Guardado") && !primero.includes(AVISO_V2), primero);
  await dibujar(0);
  const SIN_GUARDAR = '[aria-labelledby="dialogo-sin-guardar-titulo"]';
  await tecla(N, CTRL);
  await esperar(100);
  const pregunta = await p.evaluar(`document.querySelector('${SIN_GUARDAR}')?.textContent.replace(/\\s+/g, " ") ?? null`);
  comprobar("Nuevo con un dibujo sin guardar: el diálogo dice que deja de abrir en la 0.1.10", pregunta?.includes("ya no abre en Bornera 0.1.10 o anterior") ?? false, String(pregunta));
  await p.captura("t64-sin-guardar");
  await p.esc();
  const segundo = await guardar();
  comprobar("la primera vez con dibujos: guarda y avisa", segundo.startsWith("Guardado") && segundo.includes(AVISO_V2), segundo);
  comprobar("sin diálogo: no frena nada", await p.evaluar(`document.querySelector('[aria-modal="true"]') === null`));
  const entra = await p.evaluar(`(() => { const a = document.querySelector(".avisos"); return a.scrollWidth <= a.clientWidth + 1; })()`);
  comprobar("el aviso entra en la barra a 1024 px", entra);
  await p.captura("t64-aviso-formato");
  await dibujar(10);
  const tercero = await guardar();
  comprobar("la segunda, ya no", tercero.startsWith("Guardado") && !tercero.includes(AVISO_V2), tercero);

  const mas = await p.caja('button[aria-label="Agregar una hoja"]');
  await p.clic({ x: mas.cx, y: mas.cy });
  await dibujar(0, 1);
  const pestana = await p.evaluar(`(() => { const r = document.querySelectorAll('[role="tablist"][aria-label="Hojas"] [role="tab"]')[1].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  const borrar = async () => {
    await p.cdp("Input.dispatchMouseEvent", { type: "mousePressed", ...pestana, button: "right", buttons: 2, clickCount: 1 });
    await p.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", ...pestana, button: "right", buttons: 0, clickCount: 1 });
    await esperar(60);
    const b = await p.evaluar(`(() => { const r = [...document.querySelectorAll(".menu-hojas button")].find((x) => x.textContent.trim() === "Borrar").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await p.clic(b);
    await esperar(60);
    return p.evaluar(`document.querySelector('[aria-labelledby="dialogo-borrar-hoja-titulo"]')?.textContent.replace(/\\s+/g, " ") ?? null`);
  };
  const dialogo = await borrar();
  comprobar("borrar una hoja con solo un dibujo: pregunta y lo nombra", dialogo?.includes("tiene 1 dibujo") ?? false, String(dialogo));
  await p.captura("t64-borrar-hoja");
  await p.esc();
  comprobar("Esc: la hoja sigue", (await p.evaluar("bornera.documento.documento.hojas.length")) === 2);
  await tecla(Z, CTRL);
  comprobar("vacía, se borra sin preguntar", (await borrar()) === null && (await p.evaluar("bornera.documento.documento.hojas.length")) === 1);
}
