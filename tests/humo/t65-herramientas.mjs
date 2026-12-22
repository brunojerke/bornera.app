// T65: herramientas Línea y Rectángulo en la app real a 1024×600
// (docs/plan-T65.md), sobre la marcha-parada dibujada del corpus.
//  1. Los botones nuevos se ven enteros, dentro de la barra y sin tapar ni
//     quedar tapados por otro; el tooltip de cada uno muestra su letra (aj. 5). La barra entra desde 800.
//  2. L, E, los botones y el menú Insertar ponen y sacan la herramienta.
//  3. Trazar en los cuatro sentidos, con la previa en su color en los dos
//     temas; un paso cada una; lo redibujado por partes = todo.
//  4. Apretar sobre un símbolo o un cable traza: no elige ni arrastra (aj. 1).
//  5. Mayús: la línea derecha; el rectángulo, igual (aj. 2).
//  6. Esc, Ctrl+Z, Supr y Ctrl+C con el trazo a medias (aj. 3).
//  7. En un campo de texto y en Simular, L y E no hacen nada (aj. 4).

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T65: herramientas Línea y Rectángulo";

const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const [C, E, L, O, T, Y, Z] = ["c", "e", "l", "o", "t", "y", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const F5 = ["F5", "F5", 116];
const SUPR = ["Delete", "Delete", 46];
const MAYUS = 8;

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
  const figura = () => p.evaluar("bornera.activo().dibujando?.figura ?? null");
  const marcado = (n) => p.evaluar(`document.querySelector('header.barra button[aria-label="${n}"]').getAttribute("aria-pressed") === "true"`);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const imagen = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; return s; })()`);
  const entera = async () => {
    await p.evaluar("(() => { const v = bornera.activo().vista; v.capas.invalidarEstatica(); v.invalidar(); })()");
    await quieto();
    return imagen();
  };
  /** Píxeles del color de un token en una caja (unidades). */
  const pixeles = (token, [x, y, ancho, alto]) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), c = bornera.activo().vista.camara, k = c.escala * devicePixelRatio;
      const h = getComputedStyle(document.documentElement).getPropertyValue("${token}").trim().slice(1), [a, b, e] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      const d = cv.getContext("2d").getImageData(Math.round((${x} - c.x) * k), Math.round((${y} - c.y) * k), Math.round(${ancho} * k), Math.round(${alto} * k)).data; let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] === a && d[i + 1] === b && d[i + 2] === e) n++; return n; })()`);
  const trazar = async (a, b, mods = 0) => p.arrastrar(await p.punto(...a), await p.punto(...b), { mods });
  /** Aprieta en `a` y va hasta `b`, sin soltar. Devuelve el punto de la página de `b`. */
  const empezar = async (a, b) => {
    const [i, f] = [await p.punto(...a), await p.punto(...b)];
    await p.mouse("mouseMoved", i.x, i.y);
    await p.mouse("mousePressed", i.x, i.y);
    for (let n = 1; n <= 4; n++) await p.mouse("mouseMoved", i.x + ((f.x - i.x) * n) / 4, i.y + ((f.y - i.y) * n) / 4, { botones: 1 });
    await quieto();
    return f;
  };
  const boton = async (n) => {
    const c = await p.caja(`header.barra button[aria-label="${n}"]`);
    await p.clic({ x: c.cx, y: c.cy });
  };

  await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
  const elegido = p.elegirArchivo(CORPUS);
  await tecla(O, CTRL);
  await elegido;
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void delete globalThis.editorAntes");
  // Con lugar vacío alrededor del circuito.
  await p.evaluar(`(() => { const v = bornera.activo().vista; v.encuadrar({ x: -20, y: -16, ancho: 90, alto: 56 }); v.invalidar(); })()`);
  await quieto();
  const original = await hoja();
  comprobar("el corpus se abrió", igual(original.dibujos, JSON.parse(readFileSync(CORPUS, "utf8")).hojas[0].dibujos));

  // ── 1. Los botones (aj. 5) ──
  const barra = await p.evaluar(`(() => { const b = document.querySelector("header.barra"), m = b.getBoundingClientRect();
    const vis = [...b.querySelectorAll("button")].filter((x) => x.checkVisibility()).map((x) => ({ x, r: x.getBoundingClientRect() }));
    return { ventana: [innerWidth, innerHeight], sobra: b.scrollWidth - b.clientWidth, botones: ["Línea", "Rectángulo"].map((n) => { const yo = vis.find((v) => v.x.getAttribute("aria-label") === n); if (!yo) return { n, esta: false };
      const r = yo.r, s = yo.x.querySelector("svg").getBoundingClientRect();
      const arriba = [[r.left + 2, r.top + 2], [r.right - 2, r.top + 2], [r.left + 2, r.bottom - 2], [r.right - 2, r.bottom - 2], [r.left + r.width / 2, r.top + r.height / 2]].every(([x, y]) => yo.x.contains(document.elementFromPoint(x, y)));
      return { n, esta: true, titulo: yo.x.title, gris: yo.x.disabled, ancho: r.width, adentro: r.left >= m.left && r.right <= m.right && r.top >= m.top && r.bottom <= m.bottom && m.right <= innerWidth, arriba,
        icono: s.width === 20 && s.left >= r.left && s.right <= r.right && s.top >= r.top && s.bottom <= r.bottom,
        encima: vis.filter((v) => v !== yo && v.r.left < r.right - 0.5 && r.left < v.r.right - 0.5 && v.r.top < r.bottom - 0.5 && r.top < v.r.bottom - 0.5).map((v) => v.x.getAttribute("aria-label")) }; }) }; })()`);
  comprobar("la ventana es de 1024×600 y la barra no desborda", igual(barra.ventana, [1024, 600]) && barra.sobra <= 0, JSON.stringify(barra));
  for (const [b, titulo] of [[barra.botones[0], "Línea (L)"], [barra.botones[1], "Rectángulo (E)"]]) {
    comprobar(`botón ${b.n}: entero, con su ícono, sin tapar ni quedar tapado`, b.esta && b.adentro && b.arriba && b.icono && b.encima.length === 0 && b.ancho >= 20, JSON.stringify(b));
    comprobar(`botón ${b.n}: el tooltip es «${titulo}»`, b.titulo === titulo && !b.gris, JSON.stringify(b));
  }

  // En los anchos donde la barra cambia (la ventana llega a 800), nada se corta.
  const anchos = [800, 899, 900, 959, 960, 1099, 1100, 1159, 1160];
  const cortados = [];
  for (const width of [...anchos, 1024]) {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height: 600, deviceScaleFactor: 1, mobile: false });
    await esperar(80);
    cortados.push(...(await p.evaluar(`(() => { const b = document.querySelector("header.barra"); const mal = [...b.querySelectorAll("button")].filter((x) => x.checkVisibility() && x.getBoundingClientRect().right > innerWidth).map((x) => x.getAttribute("aria-label")); return b.scrollWidth > innerWidth || mal.length ? [innerWidth + ": " + b.scrollWidth + " " + mal.join()] : []; })()`)));
  }
  comprobar(`la barra entra entera a ${anchos.join(", ")} px`, cortados.length === 0, cortados.join(" | "));
  await quieto();

  // ── 2. Ponerla y sacarla ──
  await tecla(L);
  comprobar("L pone Línea y marca su botón", (await figura()) === "linea" && (await marcado("Línea")) && !(await marcado("Rectángulo")));
  comprobar("la barra de estado dice cómo se usa", (await p.evaluar(`document.querySelector(".pista-herramienta")?.textContent ?? ""`)).startsWith("Línea: arrastrá"));
  await tecla(E);
  comprobar("E pasa a Rectángulo", (await figura()) === "rectangulo" && (await marcado("Rectángulo")) && !(await marcado("Línea")));
  await p.captura("t65-barra");
  await tecla(E);
  comprobar("E otra vez la saca", (await figura()) === null && !(await marcado("Rectángulo")));
  await boton("Línea");
  const conBoton = await figura();
  await boton("Línea");
  comprobar("el botón la pone y la saca", conBoton === "linea" && (await figura()) === null);
  for (const [texto, atajo, f] of [["Línea", "L", "linea"], ["Rectángulo", "E", "rectangulo"]]) {
    const menu = await p.caja('nav.menu-principal [data-menu="3"]');
    await p.clic({ x: menu.cx, y: menu.cy });
    const o = await p.evaluar(`(() => { const b = [...document.querySelectorAll("nav.menu-principal .opcion")].find((x) => x.querySelector(".texto")?.textContent === "${texto}");
      if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, texto: b.textContent.replace(/\\s+/g, " ").trim() }; })()`);
    if (o) await p.clic(o);
    comprobar(`Insertar › ${texto}, con su letra`, (o?.texto.endsWith(atajo) ?? false) && (await figura()) === f, JSON.stringify(o));
  }
  await p.esc();
  const sinHerramienta = (await figura()) === null;
  await tecla(T);
  const conTexto = await p.evaluar("bornera.activo().escribiendo !== null");
  await p.esc();
  comprobar("Esc la saca, y la T pone Texto (T66)", sinHerramienta && conTexto && (await p.evaluar("bornera.activo().herramienta === null")));

  // ── 3. Trazar ──
  await quieto();
  const antes = await imagen();
  await tecla(E);
  const sentidos = [["→ ↓", [44, 0], [54, 6]], ["← ↓", [54, 0], [44, 6]], ["→ ↑", [44, 6], [54, 0]], ["← ↑", [54, 6], [44, 0]]];
  for (const [que, a, b] of sentidos) {
    await trazar(a, b);
    const h = await hoja();
    const { id: _, ...d } = h.dibujos.at(-1);
    comprobar(`rectángulo ${que}: un paso, normalizado y sin elegir`, (await pasos()) === 1 && h.dibujos.length === original.dibujos.length + 1 && igual(d, { tipo: "rectangulo", x: 44, y: 0, ancho: 10, alto: 6, trazo: "continuo" }) && (await elegidos()).length === 0, JSON.stringify(d));
    await tecla(Z, CTRL);
  }
  await tecla(L);
  for (const [que, a, b] of sentidos) {
    await trazar(a, b);
    const { id: _, ...d } = (await hoja()).dibujos.at(-1);
    comprobar(`línea ${que}: un paso`, (await pasos()) === 1 && igual(d, { tipo: "linea", x1: a[0], y1: a[1], x2: b[0], y2: b[1], trazo: "continuo" }), JSON.stringify(d));
    await tecla(Z, CTRL);
  }
  await quieto();
  comprobar("deshechas, la hoja y la imagen son las del principio", igual(await hoja(), original) && (await imagen()) === antes);
  for (const tema of ["oscuro", "claro"]) {
    await p.tema(tema);
    await quieto();
    await tecla(E);
    const fin = await empezar([44, 10], [60, 24]);
    const previa = await pixeles("--dibujo", [43, 9, 18, 16]);
    comprobar(`tema ${tema}: la previa, con el color de los dibujos`, previa > 100 && igual(await hoja(), original), String(previa));
    await p.captura(`t65-previa-${tema}`);
    await p.mouse("mouseReleased", fin.x, fin.y);
    await quieto();
    const queda = await imagen();
    comprobar(`tema ${tema}: al soltar queda donde estaba la previa, y por partes = todo`, (await pixeles("--dibujo", [43, 9, 18, 16])) === previa && (await entera()) === queda);
    await tecla(Z, CTRL);
    await tecla(L);
  }
  await p.tema("oscuro");
  await tecla(Y, CTRL);
  comprobar("Ctrl+Y la rehace con la herramienta puesta", (await hoja()).dibujos.length === original.dibujos.length + 1 && (await figura()) === "linea");
  await tecla(Z, CTRL);
  await p.clic(await p.punto(50, 15));
  await trazar([50, 15], [50.3, 15.2]);
  comprobar("un clic o un trazo sin largo no dejan nada", igual(await hoja(), original) && (await pasos()) === 0);

  // ── 4. Sobre un símbolo y un cable (aj. 1) ──
  const c3 = original.componentes.find((c) => c.id === "c3");
  const cable = await p.evaluar(`(() => { const e = bornera.activo(); for (let x = -10; x < 40; x++) for (let y = -10; y < 34; y++) { const id = e.escena.idEnPunto(x, y, 0.1); if (id && e.escena.obtenerCable(id)) return [x, y]; } return null; })()`);
  const sobre = [["un símbolo", [c3.x, c3.y]]];
  if (cable) sobre.push(["un cable", cable]);
  comprobar("hay un cable donde apretar", cable !== null);
  for (const [que, desde] of sobre) {
    await trazar(desde, [50, 20]);
    const h = await hoja();
    comprobar(`apretar sobre ${que} traza la línea desde ahí, sin elegirlo ni moverlo`, igual([h.componentes, h.cables], [original.componentes, original.cables]) && h.dibujos.length === original.dibujos.length + 1 && h.dibujos.at(-1).x1 === desde[0] && h.dibujos.at(-1).y1 === desde[1] && (await elegidos()).length === 0, JSON.stringify(h.dibujos.at(-1)));
    await tecla(Z, CTRL);
  }

  // ── 5. Mayús (aj. 2) ──
  await trazar([44, 10], [60, 12], MAYUS);
  const derecha = (await hoja()).dibujos.at(-1);
  comprobar("Mayús: la línea queda horizontal", derecha.x2 === 60 && derecha.y2 === 10, JSON.stringify(derecha));
  await tecla(Z, CTRL);
  await tecla(E);
  await trazar([44, 10], [60, 12], MAYUS);
  const libre = (await hoja()).dibujos.at(-1);
  comprobar("Mayús con el rectángulo: nada, 16 × 2", libre.ancho === 16 && libre.alto === 2, JSON.stringify(libre));

  // ── 6. Con el trazo a medias (aj. 3) ──
  const uno = await hoja();
  const fin = await empezar([44, 16], [56, 24]);
  for (const [que, t, mods] of [["Ctrl+Z", Z, CTRL], ["Supr", SUPR, 0], ["Ctrl+C", C, CTRL]]) {
    await tecla(t, mods);
    comprobar(`${que} a medias: la hoja y los pasos siguen igual`, igual(await hoja(), uno) && (await pasos()) === 1);
  }
  await p.esc();
  await p.mouse("mouseReleased", fin.x, fin.y);
  await esperar(30);
  comprobar("Esc cancela el trazo, soltar no deja nada y la herramienta sigue", igual(await hoja(), uno) && (await pasos()) === 1 && (await figura()) === "rectangulo");
  await p.esc();
  await tecla(Z, CTRL);
  await quieto();
  comprobar("Esc otra vez la saca, y al deshacer vuelve la imagen del principio", (await figura()) === null && igual(await hoja(), original) && (await imagen()) === antes);

  // ── 7. Campo de texto y Simular (aj. 4) ──
  await p.clic(await p.punto(c3.x, c3.y));
  await esperar(250); // el panel se abre
  await p.evaluar(`(() => { const i = document.querySelector('aside[aria-label="Propiedades"] input'); i.focus(); i.select(); })()`);
  await p.tecla(...L, 0, "l");
  await p.tecla(...E, 0, "e");
  const campo = await p.evaluar("document.activeElement.value");
  comprobar("en la etiqueta del panel, L y E se escriben y no ponen nada", campo === "le" && (await figura()) === null, JSON.stringify(campo));
  await p.esc();
  await p.evaluar("document.activeElement.blur()");
  await tecla(L);
  await tecla(F5);
  await quieto();
  const simula = await p.evaluar(`document.querySelector(".estado .modo.simulando") !== null`);
  comprobar("entrar a Simular la saca, y los dos botones quedan grises", simula && (await figura()) === null && (await p.evaluar(`["Línea", "Rectángulo"].every((n) => document.querySelector('header.barra button[aria-label="' + n + '"]').disabled)`)));
  await tecla(L);
  await tecla(E);
  await trazar([44, 10], [60, 24]);
  comprobar("en Simular L y E no hacen nada, ni se traza", (await figura()) === null && igual(await hoja(), original));
  await tecla(F5);
  await quieto();
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
