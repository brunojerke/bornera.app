// T66: herramienta Texto y edición en Propiedades, en la app real a 1024×600
// (docs/plan-T66.md), sobre la marcha-parada dibujada del corpus.
//  1. El botón Texto se ve entero, con su letra, y la barra entra de 800 a 1160.
//  2. Al 100 % y al 31 %: con Propiedades plegado, un clic con la herramienta
//     lo abre; el campo, la cuenta y la ayuda se ven enteros sin desplazar el
//     panel (aj. 1, 2). Escribir con Enter, letras que no son atajos, Ctrl+Z
//     del campo sin tocar el historial (aj. 4), Ctrl+Enter: un paso.
//  3. Doble clic sobre el texto: lo edita con todo elegido; el tamaño no se
//     lleva el foco y va en el mismo paso (aj. 5); deshacer y rehacer.
//  4. Esc no deja nada (aj. 6); pasado del tope, Ctrl+Enter sigue y salir
//     revierte con el aviso de la barra (aj. 3).
//  5. En Simular no hay herramienta ni doble clic.

import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T66: herramienta Texto";

const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const [O, T, Y, Z] = ["o", "t", "y", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const F5 = ["F5", "F5", 116];
const ENTER = ["Enter", "Enter", 13];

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
  const tecla = ([key, code, w], mods = 0, texto) => p.tecla(key, code, w, mods, texto);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const hoja = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().documento.hojas[0]))");
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const enCampo = () => p.evaluar(`document.activeElement?.id === "prop-texto"`);
  const borrador = () => p.evaluar("bornera.activo().textoEnEdicion");
  const escribir = (texto) => p.cdp("Input.insertText", { text: texto });
  const imagen = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; return s; })()`);
  const encuadrar = async (zoom, x, y) => {
    await p.evaluar(`(() => { const v = bornera.activo().vista, r = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect(); v.camara.zoom = ${zoom}; v.camara.centrar(${x}, ${y}, r.width, r.height); v.invalidar(); })()`);
    await quieto();
  };
  const boton = async (n, selector = `button[aria-label="${n}"]`) => {
    const b = await p.caja(selector);
    await p.clic({ x: b.cx, y: b.cy });
    await quieto();
  };
  const dobleClic = async ([gx, gy]) => {
    const q = await p.punto(gx, gy);
    await p.mouse("mouseMoved", q.x, q.y);
    for (const clickCount of [1, 2]) {
      await p.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: q.x, y: q.y, button: "left", buttons: 1, clickCount, pointerType: "mouse" });
      await p.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: q.x, y: q.y, button: "left", buttons: 0, clickCount, pointerType: "mouse" });
    }
    await esperar(60);
    await quieto();
  };
  /** El campo, la cuenta, la ayuda y los tamaños, enteros dentro del panel, y el panel sin desplazar. */
  const panelEntero = () =>
    p.evaluar(`(() => { const a = document.querySelector('aside[aria-label="Propiedades"]'), m = a.getBoundingClientRect();
      const selectores = ["#prop-texto", "#prop-texto-nota .cuenta", "#prop-texto-nota .ayuda", '[aria-label="Tamaño"]'];
      const fuera = selectores.filter((s) => { const e = document.querySelector(s); if (!e) return true; const r = e.getBoundingClientRect(); return !(r.height > 0 && r.top >= m.top && r.bottom <= m.bottom && r.left >= m.left && r.right <= m.right); })
        .map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? s + " " + [r.left, r.top, r.right, r.bottom].map(Math.round) + " / " + [m.left, m.top, m.right, m.bottom].map(Math.round) : s; });
      return { dentro: fuera.length === 0, fuera, desplaza: a.scrollHeight > a.clientHeight, abierto: !a.classList.contains("plegado"), ayuda: document.querySelector("#prop-texto-nota .ayuda")?.textContent, cuenta: document.querySelector("#prop-texto-nota .cuenta")?.textContent }; })()`);

  await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
  const elegido = p.elegirArchivo(CORPUS);
  await tecla(O, CTRL);
  await elegido;
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void delete globalThis.editorAntes");
  const original = await hoja();

  // ── 1. El botón ──
  const b = await p.evaluar(`(() => { const x = document.querySelector('button[aria-label="Texto"]'), r = x.getBoundingClientRect(), m = document.querySelector("header.barra").getBoundingClientRect();
    return { titulo: x.title, adentro: r.left >= m.left && r.right <= m.right && r.width >= 20, arriba: x.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)), icono: !!x.querySelector("svg") }; })()`);
  comprobar("botón Texto: entero, con su ícono y el tooltip «Texto (T)»", b.titulo === "Texto (T)" && b.adentro && b.arriba && b.icono, JSON.stringify(b));
  const cortados = [];
  for (const width of [800, 899, 900, 959, 960, 1099, 1100, 1159, 1160, 1024]) {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height: 600, deviceScaleFactor: 1, mobile: false });
    await esperar(80);
    cortados.push(...(await p.evaluar(`(() => { const b = document.querySelector("header.barra"); const mal = [...b.querySelectorAll("button")].filter((x) => x.checkVisibility() && x.getBoundingClientRect().right > innerWidth).map((x) => x.getAttribute("aria-label")); return b.scrollWidth > innerWidth || mal.length ? [innerWidth + ": " + b.scrollWidth + " " + mal.join()] : []; })()`)));
  }
  comprobar("la barra entra entera de 800 a 1160 px, también a 1024", cortados.length === 0, cortados.join(" | "));
  await quieto();

  // ── 2. Escribir al 100 % y al 31 % ──
  const textos = [];
  for (const [que, zoom, ancla] of [["100 %", 1, [48, 6]], ["31 %", 0.31, [48, 26]]]) {
    await encuadrar(zoom, 52, 14);
    const plegar = await p.caja('button[aria-label="Plegar propiedades"]');
    if (plegar) await p.clic({ x: plegar.cx, y: plegar.cy });
    await boton("Texto");
    const marcado = await p.evaluar(`document.querySelector('button[aria-label="Texto"]').getAttribute("aria-pressed")`);
    const antesImg = await imagen();
    await p.clic(await p.punto(...ancla));
    await quieto();
    const pe = await panelEntero();
    comprobar(`${que}: el clic abre Propiedades plegado y el campo toma el foco (aj. 1)`, marcado === "true" && pe.abierto && (await enCampo()), JSON.stringify(pe));
    comprobar(`${que}: campo, cuenta, ayuda y tamaños enteros sin desplazar el panel (aj. 1, 2)`, pe.dentro && !pe.desplaza && pe.ayuda === "Enter: nueva línea · Ctrl+Enter: listo · Esc: cancelar", JSON.stringify(pe));
    const p0 = await pasos();
    // Letras de atajos como teclas de verdad: van al campo.
    for (const [k, code] of [["T", "KeyT"], ["r", "KeyR"], ["l", "KeyL"]]) await p.tecla(k, code, k.toUpperCase().charCodeAt(0), 0, k);
    await escribir("ablero");
    await tecla(ENTER, 0, "\r");
    await escribir("TS-1 x");
    const escrito = await borrador();
    await tecla(Z, CTRL); // el del campo: deshace lo escrito
    const tras = await borrador();
    comprobar(`${que}: las letras van al campo y Enter salta`, escrito?.texto === "Trlablero\nTS-1 x" && escrito.lineas === 2, JSON.stringify(escrito));
    comprobar(`${que}: Ctrl+Z es del campo y no toca el historial (aj. 4)`, tras !== null && tras.texto !== escrito?.texto && (await pasos()) === p0 && (await enCampo()), JSON.stringify(tras));
    await p.evaluar(`(() => { const a = document.querySelector("#prop-texto"); a.select(); })()`);
    await escribir("Tablero\nTS-1");
    await tecla(Y, CTRL);
    comprobar(`${que}: la cuenta dice caracteres y líneas`, (await panelEntero()).cuenta === "12/200 · 2/10 líneas" && (await pasos()) === p0);
    await quieto();
    const viendo = await imagen();
    await tecla(ENTER, CTRL);
    await quieto();
    const d = (await hoja()).dibujos.at(-1);
    textos.push(d);
    comprobar(`${que}: Ctrl+Enter deja el texto donde se hizo clic, en un paso; la herramienta sigue`, igual({ ...d, id: 0 }, { tipo: "texto", x: ancla[0], y: ancla[1], texto: "Tablero\nTS-1", tamano: "chico", id: 0 }) && (await pasos()) === p0 + 1 && !(await enCampo()) && (await p.evaluar("bornera.activo().escribiendo !== null")), JSON.stringify(d));
    comprobar(`${que}: se vio mientras se escribía y queda igual`, viendo !== antesImg && (await imagen()) !== antesImg);
    for (const tema of ["claro", "oscuro"]) {
      await p.tema(tema);
      await quieto();
      await p.captura(`t66-texto-${zoom * 100}-${tema}`);
    }
    await p.esc();
    comprobar(`${que}: Esc suelta la herramienta`, await p.evaluar("bornera.activo().herramienta === null"));
  }

  // ── 3. Doble clic, tamaño y deshacer ──
  await encuadrar(1, 52, 14);
  const [uno] = textos;
  const base = await hoja();
  const p1 = await pasos();
  await dobleClic([uno.x + 1, uno.y]);
  const sel = await p.evaluar(`(() => { const a = document.activeElement; return a?.id === "prop-texto" ? [a.selectionStart, a.selectionEnd, a.value.length] : null; })()`);
  comprobar("doble clic: lo elige y lo edita en el panel con todo elegido", igual(await p.evaluar("[...bornera.activo().seleccion]"), [uno.id]) && sel && sel[0] === 0 && sel[1] === sel[2], JSON.stringify(sel));
  await escribir("Nuevo");
  await boton("Grande", '[aria-label="Tamaño"] button:last-of-type');
  comprobar("el tamaño no se lleva el foco", (await enCampo()) && (await borrador())?.tamano === "grande");
  await tecla(ENTER, CTRL);
  await quieto();
  const editado = (await hoja()).dibujos.find((x) => x.id === uno.id);
  comprobar("texto y tamaño en un solo paso (aj. 5), con el mismo id y lugar", igual(editado, { ...uno, texto: "Nuevo", tamano: "grande" }) && (await pasos()) === p1 + 1, JSON.stringify(editado));
  const tras = await imagen();
  await p.captura("t66-editado");
  await p.evaluar("document.activeElement?.blur()");
  await tecla(Z, CTRL);
  await quieto();
  comprobar("Ctrl+Z en el lienzo lo deshace", igual(await hoja(), base) && (await pasos()) === p1);
  const antes = await imagen();
  await tecla(Y, CTRL);
  await quieto();
  comprobar("rehacer, idéntico (también la imagen)", igual((await hoja()).dibujos.find((x) => x.id === uno.id), editado) && (await imagen()) === tras);
  await tecla(Z, CTRL);
  await quieto();

  // ── 4. Esc y el tope ──
  await dobleClic([uno.x + 1, uno.y]);
  await escribir("Otra cosa");
  await tecla(["Escape", "Escape", 27]);
  await quieto();
  comprobar("Esc: nada cambia y el texto se ve como estaba (aj. 6)", igual(await hoja(), base) && (await pasos()) === p1 && (await imagen()) === antes && (await borrador()) === null);
  await dobleClic([uno.x + 1, uno.y]);
  await escribir("x".repeat(201));
  const error = await p.evaluar(`document.querySelector("#prop-texto-nota .error")?.textContent ?? ""`);
  await tecla(ENTER, CTRL);
  comprobar("pasado del tope: el error se ve y Ctrl+Enter sigue editando (D3 A)", error.startsWith("Pasa el límite") && (await enCampo()) && (await borrador())?.caracteres === 201, error);
  await p.clic(await p.punto(70, 30));
  await quieto();
  const aviso = await p.evaluar(`document.querySelector(".avisos")?.textContent ?? ""`);
  comprobar("salir pasado del tope revierte y la barra avisa (aj. 3)", igual(await hoja(), base) && (await pasos()) === p1 && aviso.includes("Texto no guardado: pasa el límite"), aviso);
  await p.esc();

  // ── 5. Simular ──
  await tecla(F5);
  await quieto();
  const gris = await p.evaluar(`document.querySelector('button[aria-label="Texto"]').disabled`);
  await tecla(T);
  await dobleClic([uno.x + 1, uno.y]);
  comprobar("en Simular: el botón gris, la T y el doble clic no hacen nada", gris && (await p.evaluar("bornera.activo().herramienta === null && bornera.activo().textoEnEdicion === null")) && !(await enCampo()));
  await tecla(F5);
  await quieto();
  const fin = await hoja();
  comprobar("el circuito no cambió", igual([fin.componentes, fin.cables], [original.componentes, original.cables]));
  await esperar(30);
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
