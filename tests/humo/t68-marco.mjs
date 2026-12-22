// T68: el marco con su rótulo, y el resaltado a rayas, en la app real a
// 1024×600 (docs/plan-T68.md).
//  1. La fila del marco: los 7 campos y ella se alcanzan sin cortes (aj. 1).
//  2. A4 y A3 en los dos temas: se ven el marco y el rótulo, al 31 y al 100 %.
//  3. «Hoja 2 de 3» pasa a «Hoja 2 de 2» al borrar una hoja, y vuelve.
//  4. Un dato rehace el rótulo y nada más; quieto, 0 cuadros y 0 turnos (R12).
//  5. El marco no se elige; «Centrar» sin cambio no da paso; quitarlo.
//  6. Lo que no entra avisa (D2).
//  7. Elegida se distingue de no elegida, a rayas y continua (aj. 7).
//  8. En Simular se ve y no se edita.

import { fileURLToPath } from "node:url";
import { esperar } from "./cdp.mjs";
import { aRgb } from "./color.mjs";

export const nombre = "T68: marco, rótulo y resaltado a rayas";

const CORPUS = fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url));
const O = ["o", "KeyO", 79];
const Z = ["z", "KeyZ", 90];
const F = ["f", "KeyF", 70];
const F5 = ["F5", "F5", 116];
const CTRL = 2;
const CAMPOS = ["dato-titulo", "dato-autor", "dato-fecha", "dato-cliente", "dato-numero", "dato-revision", "dato-hoja", "marco"];
const LIENZO = `document.querySelector("canvas[aria-label^=Lienzo]")`;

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
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const pasos = () => p.evaluar("bornera.editor.historial.hechos.length");
  const plano = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().escena.plano))");
  /** El rótulo tal como lo tiene la escena: los textos que dibuja. */
  const rotulo = () =>
    p.evaluar(`(async () => { const { DETALLE_COMPLETO: detalle } = await import("/src/render/detalle.ts"); const t = [], r = new Proxy({}, { get: (_, q) => (...a) => { if (q === "texto") t.push(a[2]); } });
      bornera.activo().escena.dibujar(r, { escala: 20, visible: { x: -1000, y: -1000, ancho: 2000, alto: 2000 }, colores: { simbolo: "#000", borne: "#000" }, detalle }); return t; })()`);
  const hojaN = async () => (await rotulo()).find((t) => /^Hoja \d+ de \d+$/.test(t)) ?? null;
  const elegirMarco = async (v) => {
    await p.evaluar(`(() => { const s = document.querySelector("#marco"); s.focus(); s.value = ${JSON.stringify(v)}; s.dispatchEvent(new Event("change", { bubbles: true })); })()`);
    await quieto();
  };
  const vista = async (zoom, x, y) => {
    await p.evaluar(`(() => { const v = bornera.activo().vista, r = ${LIENZO}.getBoundingClientRect(); v.camara.zoom = ${zoom}; v.camara.centrar(${x}, ${y}, r.width, r.height); v.invalidar(); })()`);
    await quieto();
  };
  const token = (n) => p.evaluar(`getComputedStyle(document.documentElement).getPropertyValue(${JSON.stringify(n)}).trim()`);
  /** Píxeles de ese color justo y suma de la imagen, en una caja (unidades). */
  const contar = (color, [x, y, w, h]) =>
    p.evaluar(`(() => { const c = bornera.activo().vista.camara, k = c.escala * devicePixelRatio;
      const d = ${LIENZO}.getContext("2d").getImageData(Math.round((${x} - c.x) * k), Math.round((${y} - c.y) * k), Math.round(${w} * k), Math.round(${h} * k)).data, [a, b, e] = ${JSON.stringify(aRgb(color))}; let n = 0, s = 0;
      for (let i = 0; i < d.length; i += 4) { if (d[i] === a && d[i + 1] === b && d[i + 2] === e) n++; s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; } return { n, s }; })()`);
  const elegirHoja = async (i) => {
    const b = await p.evaluar(`(() => { const t = document.querySelectorAll('[role="tab"]')[${i}]; t.scrollIntoView({ block: "nearest", inline: "nearest" }); const r = t.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await p.clic(b);
    await quieto();
  };

  // ── El archivo, con dos hojas más ──
  await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
  const elegido = p.elegirArchivo(CORPUS);
  await tecla(O, CTRL);
  await elegido;
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void delete globalThis.editorAntes");
  await quieto();
  if (!(await p.evaluar(`!!document.querySelector("[aria-label='Plegar propiedades']")`))) {
    const b = await p.caja('button[aria-label="Mostrar propiedades"]');
    await p.clic({ x: b.cx, y: b.cy });
  }

  comprobar("el marco que ya traía el archivo se ve y su nombre está en la lista", (await hojaN()) === "Hoja 1 de 1" && (await p.evaluar(`document.querySelector("#marco").value`)) === "a4 horizontal");

  // ── 1. La fila ──
  for (const [tema, letra] of [["claro", 1], ["oscuro", 1], ["oscuro", 1.25]]) {
    await p.tema(tema);
    await p.evaluar(`document.documentElement.style.setProperty("--letra", "${letra}")`);
    const mal = await p.evaluar(`(() => { const a = document.querySelector('aside[aria-label="Propiedades"]'), malos = [];
      for (const id of ${JSON.stringify(CAMPOS)}) { const e = document.getElementById(id); e.scrollIntoView({ block: "nearest" });
        const r = e.getBoundingClientRect(), m = a.getBoundingClientRect(); if (r.width < 60 || r.top < m.top || r.bottom > Math.min(m.bottom, innerHeight) || r.right > m.right) malos.push(id); }
      const [l, s, b] = [document.querySelector('label[for="marco"]'), document.querySelector("#marco"), document.querySelector(".marco button")].map((x) => x.getBoundingClientRect());
      if (b.right > a.getBoundingClientRect().right || Math.abs(b.top + b.height / 2 - s.top - s.height / 2) > 1 || Math.abs(l.top + l.height / 2 - s.top - s.height / 2) > 1.5) malos.push("fila");
      const c = document.querySelector(".marco button"); if (c.scrollWidth > c.clientWidth) malos.push("Centrar cortado");
      // El nombre más largo de la lista, con la flecha (16 px) y los rellenos.
      const g = document.createElement("canvas").getContext("2d"), sel = document.querySelector("#marco"), cs = getComputedStyle(sel); g.font = cs.font;
      const falta = Math.max(...[...sel.options].map((o) => g.measureText(o.text).width)) + 16 + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight) + 2 - sel.offsetWidth; if (falta > 0) malos.push("nombre cortado " + falta);
      const st = getComputedStyle(document.querySelector("#marco")); if (st.color === st.backgroundColor) malos.push("color");
      return { malos, desplaza: a.scrollHeight - a.clientHeight }; })()`);
    comprobar(`${tema}, letra ${letra * 100} %: los 7 campos y la fila del marco se alcanzan enteros (aj. 1)`, mal.malos.length === 0, JSON.stringify(mal));
    await p.captura(`t68-panel-${tema}-${letra * 100}`);
  }
  await p.evaluar(`document.documentElement.style.removeProperty("--letra")`);
  await elegirMarco("");
  comprobar("sin marco: «Sin marco» y «Centrar» deshabilitado", igual(await p.evaluar(`[document.querySelector("#marco").selectedOptions[0].textContent, document.querySelector(".marco button").disabled]`), ["Sin marco", true]));

  // ── 2. A4 y A3 ──
  const p0 = await pasos();
  const cajas = { a4: [106, 76], a3: [156, 110] };
  for (const [i, papel] of ["a4", "a3"].entries()) {
    await elegirMarco(`${papel} horizontal`);
    const pl = await plano();
    comprobar(`${papel}: queda puesto, en un paso, y la lista suelta el foco`, pl?.tamano === papel && (await pasos()) === p0 + i + 1 && (await p.evaluar("document.activeElement.id")) !== "marco", JSON.stringify(pl));
    const [x, y, w, h] = [pl.x + 8, pl.y + 4, ...cajas[papel]];
    const [rx, ry] = [x + w - 72, y + h - 16];
    for (const tema of ["claro", "oscuro"]) {
      await p.tema(tema);
      const color = await token("--dibujo");
      for (const zoom of [0.31, 1]) {
        await vista(zoom, rx + 36, ry + 8);
        // Al 100 % el rótulo (1440 px) no entra en la ventana: la mitad del medio.
        const caja = zoom === 1 ? [rx + 22, ry - 1, 28, 18] : [rx - 1, ry - 1, 74, 18];
        const { n } = await contar(color, caja);
        comprobar(`${papel}, ${tema}, ${zoom * 100} %: se ven el rótulo y sus letras`, n > (zoom === 1 ? 1500 : 500), String(n));
        await p.captura(`t68-${papel}-${tema}-${zoom * 100}`);
      }
      await tecla(F);
      await quieto();
      const cabe = await p.evaluar(`(() => { const c = bornera.activo().vista.camara, v = ${LIENZO}; return [c.x, c.y, c.x + v.clientWidth / c.escala, c.y + v.clientHeight / c.escala]; })()`);
      comprobar(`${papel}, ${tema}: encuadrar muestra el marco entero`, cabe[0] <= x && cabe[1] <= y && cabe[2] >= x + w && cabe[3] >= y + h, JSON.stringify(cabe));
      await p.captura(`t68-${papel}-${tema}-entero`);
    }
  }
  comprobar("A3: el circuito entra, sin aviso", !(await p.evaluar("bornera.activo().escena.noEntraEnMarco()")));

  // ── 4. Un dato rehace el rótulo; quieto, nada ──
  const regiones = await p.evaluar(`(async () => { const v = bornera.activo().vista, f = v.invalidarRegion, k = []; v.invalidarRegion = function (c) { k.push([c.x, c.y, c.ancho, c.alto]); return f.call(this, c); };
    const e = document.querySelector("#dato-cliente"); e.focus(); e.value = "Panadería"; e.dispatchEvent(new Event("input", { bubbles: true })); e.blur(); await new Promise((r) => setTimeout(r, 50)); delete v.invalidarRegion; return k; })()`);
  await quieto();
  const pa = await plano();
  comprobar("editar el cliente rehace solo la caja del rótulo", igual(regiones, [[pa.x + 92, pa.y + 98, 72, 16]]) && (await rotulo()).includes("Panadería"), JSON.stringify(regiones));
  const reposo = await p.evaluar(`(async () => { await new Promise((r) => setTimeout(r, 1500)); const n = { cuadros: 0, turnos: 0 }, raf = window.requestAnimationFrame, st = window.setTimeout, ri = window.requestIdleCallback;
    const fin = new Promise((r) => st(r, 3000)); const c = bornera.activo().vista.capas, d = c.dibujar;
    c.dibujar = function (...a) { n.cuadros++; return d.apply(this, a); }; window.requestAnimationFrame = (f) => { n.cuadros++; return raf(f); };
    window.setTimeout = (...a) => { n.turnos++; return st(...a); }; window.requestIdleCallback = (...a) => { n.turnos++; return ri.apply(window, a); };
    await fin; delete c.dibujar; window.requestAnimationFrame = raf; window.setTimeout = st; window.requestIdleCallback = ri; return n; })()`);
  comprobar("quieto 3 s con marco: 0 cuadros y 0 turnos (R12)", reposo.cuadros === 0 && reposo.turnos === 0, JSON.stringify(reposo));

  // ── 3. «Hoja 2 de 3» ──
  await p.evaluar(`(() => { const mas = document.querySelector('button[aria-label="Agregar una hoja"]'); mas.click(); })()`);
  await quieto();
  await elegirMarco("a4 vertical");
  await p.evaluar(`(() => { const mas = document.querySelector('button[aria-label="Agregar una hoja"]'); mas.click(); })()`);
  await quieto();
  await elegirHoja(1);
  comprobar("la 2.ª de tres dice «Hoja 2 de 3»", (await hojaN()) === "Hoja 2 de 3", String(await hojaN()));
  await tecla(F);
  await quieto();
  await p.captura("t68-a4-vertical-entero");
  const pv = await plano();
  const cajaN = [pv.x + 65, pv.y + 104, 14, 4];
  const verN = () => vista(0.31, pv.x + 44, pv.y + 106);
  await verN();
  const dibujo = await token("--dibujo");
  const tres = await contar(dibujo, cajaN);
  await p.captura("t68-hoja-2-de-3");
  await elegirHoja(2);
  // Borrar la 3.ª (vacía): sin pregunta, por el menú de su pestaña.
  {
    const t = await p.evaluar(`(() => { const r = document.querySelectorAll('[role="tab"]')[2].getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    for (const type of ["mousePressed", "mouseReleased"]) await p.cdp("Input.dispatchMouseEvent", { type, x: t.x, y: t.y, button: "right", buttons: type === "mousePressed" ? 2 : 0, clickCount: 1 });
    await esperar(150);
    await p.evaluar(`[...document.querySelectorAll('[role="menuitem"]')].find((b) => b.textContent.trim() === "Borrar").click()`);
  }
  await quieto();
  await elegirHoja(1);
  await verN();
  const dos = await contar(dibujo, cajaN);
  comprobar("al borrar la 3.ª pasa a «Hoja 2 de 2», y se ve en el lienzo", (await hojaN()) === "Hoja 2 de 2" && dos.s !== tres.s, `${await hojaN()} ${JSON.stringify([tres, dos])}`);
  await tecla(Z, CTRL);
  await quieto();
  await elegirHoja(1);
  await verN();
  comprobar("deshacer: otra vez «Hoja 2 de 3», y la misma imagen", (await hojaN()) === "Hoja 2 de 3" && (await contar(dibujo, cajaN)).s === tres.s, String(await hojaN()));
  await elegirHoja(0);
  comprobar("la 1.ª, ya visitada, dice «Hoja 1 de 3» (aj. 4)", (await hojaN()) === "Hoja 1 de 3", String(await hojaN()));

  // ── 5. No se elige; Centrar ──
  const p5 = await pasos();
  await vista(1, pa.x + 128, pa.y + 106);
  for (const [x, y] of [[pa.x + 130, pa.y + 114], [pa.x + 120, pa.y + 104]]) await p.clic(await p.punto(x, y));
  comprobar("un clic en el marco o en el rótulo no elige nada", (await p.evaluar("bornera.activo().seleccion.size")) === 0);
  const centrar = async () => {
    await p.evaluar(`document.querySelector(".marco button").click()`);
    await quieto();
  };
  await centrar();
  comprobar("«Centrar» ya centrado: sin paso (aj. 3)", (await pasos()) === p5);

  // ── 6. No entra (D2) ──
  await p.evaluar(`(async () => { const { colocarDibujo } = await import("/src/core/model/comandosDibujo.ts"); const e = bornera.activo(); e.ejecutar(colocarDibujo(e.documento, { tipo: "linea", x1: -100, y1: -20, x2: 120, y2: -20, trazo: "continuo" })); })()`);
  await centrar();
  const aviso = await p.evaluar(`document.body.innerText.includes("no entra")`);
  comprobar("lo que no entra se centra igual y avisa (D2)", aviso && (await p.evaluar("bornera.activo().escena.noEntraEnMarco()")));
  await p.captura("t68-no-entra");
  await tecla(Z, CTRL);
  await tecla(Z, CTRL);
  await quieto();

  // ── 7. El resaltado ──
  const ids = await p.evaluar(`(async () => { const { colocarDibujo } = await import("/src/core/model/comandosDibujo.ts"); const e = bornera.activo();
    return ["rayas", "continuo"].map((trazo, i) => { const c = colocarDibujo(e.documento, { tipo: "linea", x1: 60, y1: -30 + 6 * i, x2: 80, y2: -30 + 6 * i, trazo }); e.ejecutar(c); return c.id; }); })()`);
  for (const tema of ["claro", "oscuro"]) {
    await p.tema(tema);
    const acento = await token("--acento");
    for (const zoom of [0.31, 1]) {
      await vista(zoom, 70, -27);
      const caja = [59, -32, 22, 10];
      const ver = async (elegidos) => {
        await p.evaluar(`void bornera.activo().seleccionarIds(${JSON.stringify(elegidos)})`);
        await quieto();
        return contar(acento, caja);
      };
      const no = await ver([]);
      const [rayas, continua] = [await ver([ids[0]]), await ver([ids[1]])];
      comprobar(`${tema}, ${zoom * 100} %: elegida se distingue, y a rayas pinta menos que continua (aj. 7)`, no.n === 0 && rayas.n > 0 && rayas.s !== no.s && continua.n > rayas.n * 1.3, JSON.stringify({ no: no.n, rayas: rayas.n, continua: continua.n }));
      if (zoom === 1) {
        // El cambio de trazo, sin tocar el ratón y sin soltar la selección.
        await p.evaluar(`void bornera.activo().cambiarTrazo("rayas")`);
        await quieto();
        const cambiada = await contar(acento, caja);
        await tecla(Z, CTRL);
        await quieto();
        comprobar(`${tema}: pasarla a rayas elegida se ve al instante, y deshacer la repone`, cambiada.n < continua.n && (await contar(acento, caja)).s === continua.s, JSON.stringify([continua.n, cambiada.n]));
      }
      await p.evaluar(`void bornera.activo().seleccionarIds(${JSON.stringify(ids)})`);
      await quieto();
      await p.captura(`t68-resaltado-${tema}-${zoom * 100}`);
    }
  }
  await p.evaluar("void bornera.activo().seleccionarIds([])");

  // ── 8. Simular ──
  await tecla(F5);
  await quieto();
  const sim = await p.evaluar(`[document.querySelector(".estado .modo.simulando") !== null, document.querySelector("#marco").disabled, document.querySelector(".marco button").disabled, document.querySelector("#marco").value]`);
  comprobar("en Simular: la fila deshabilitada, y el rótulo se sigue viendo", igual(sim, [true, true, true, "a3 horizontal"]) && (await hojaN()) === "Hoja 1 de 3", JSON.stringify(sim));
  await tecla(F);
  await quieto();
  await p.captura("t68-simular");
  await tecla(F5);
  await quieto();

  await elegirMarco("");
  comprobar("quitarlo: sin marco ni rótulo", (await plano()) === null && (await hojaN()) === null);
}
