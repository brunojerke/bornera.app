// T67: datos del documento y de la hoja, fecha local y trazo a rayas, en la
// app real a 1024×600 (docs/plan-T67.md).
//  1. La fecha de un documento nuevo a las 21 h de Argentina.
//  2. Sin nada elegido, la ficha entera en el panel, en los dos temas.
//  3. Editar: un paso, Ctrl+Z del campo sin tocar el historial, el lienzo no
//     se redibuja, el título de la ventana sigue a deshacer y rehacer (aj. 2).
//  4. La hoja renombrada desde el panel se ve en su pestaña (aj. 6).
//  5. La fecha: vaciada, a medias y una que no es ISO (aj. 3).
//  6. Un archivo viejo con saltos se ve con espacios y no cambia (aj. 1).
//  7. Trazo: mezcla, un paso para todos, se ve distinto en los dos temas.
//  8. En Simular, todo deshabilitado (aj. 6).

import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T67: datos del documento y trazo";

const CORPUS = (n) => fileURLToPath(new URL(`../circuitos/${n}`, import.meta.url));
const [A, N, O, Y, Z] = ["a", "n", "o", "y", "z"].map((k) => [k, `Key${k.toUpperCase()}`, k.toUpperCase().charCodeAt(0)]);
const F5 = ["F5", "F5", 116];
const ENTER = ["Enter", "Enter", 13];
const ESC = ["Escape", "Escape", 27];
const SUPR = ["Delete", "Delete", 46];
const DATOS = ["titulo", "autor", "fecha", "cliente", "numero", "revision", "hoja"];
const PANEL = 'aside[aria-label="Propiedades"]';

export default async function (p, comprobar) {
  await p.interceptarSelector(true);
  try {
    await probar(p, comprobar);
  } finally {
    await p.cdp("Emulation.setTimezoneOverride", { timezoneId: "" }).catch(() => undefined);
    await p.tema("oscuro").catch(() => undefined);
    await p.interceptarSelector(false).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, w], mods = 0, texto) => p.tecla(key, code, w, mods, texto);
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const quieto = () =>
    p.evaluar(`new Promise((listo) => { let n = 0; const f = () => { n = bornera.activo().vista.enReposo ? n + 1 : 0; if (n >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const meta = () => p.evaluar("JSON.parse(JSON.stringify(bornera.activo().documento.meta))");
  const valor = (c) => p.evaluar(`document.querySelector("#dato-${c}")?.value ?? null`);
  const enfocado = () => p.evaluar("document.activeElement?.id ?? ''");
  const escribir = (text) => p.cdp("Input.insertText", { text });
  const pestana = () => p.evaluar(`document.querySelector('[role="tab"][aria-selected="true"]').textContent.trim()`);
  const entrar = async (c) => {
    const b = await p.caja(`#dato-${c}`);
    await p.clic({ x: b.x + 20, y: b.cy });
  };
  /** Reemplaza todo el campo por `texto`, sin confirmar. */
  const poner = async (c, texto) => {
    await entrar(c);
    await tecla(A, CTRL);
    await escribir(texto);
  };
  const abrir = async (ruta) => {
    await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
    const elegido = p.elegirArchivo(ruta);
    await tecla(O, CTRL);
    await elegido;
    await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
    await p.evaluar("void delete globalThis.editorAntes");
    await quieto();
  };
  const imagen = () =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; let s = 0;
      for (let i = 0; i < d.length; i += 4) s = (Math.imul(s, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; return s; })()`);

  // ── 1. La fecha a las 21 h de Argentina ──
  await p.cdp("Emulation.setTimezoneOverride", { timezoneId: "America/Argentina/Buenos_Aires" });
  await p.evaluar(`void (() => { const D = globalThis.DateReal = Date, t = D.parse("2026-12-23T00:00:00Z");
    globalThis.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(t); } }; globalThis.editorAntes = bornera.editor; })()`);
  await tecla(N, CTRL);
  await p.esperarA("bornera.editor !== globalThis.editorAntes", 8000);
  await p.evaluar("void (globalThis.Date = DateReal, delete globalThis.DateReal, delete globalThis.editorAntes)");
  await quieto();
  if (!(await p.evaluar(`!!document.querySelector("${PANEL.replaceAll('"', '\\"')} [aria-label='Plegar propiedades']")`))) {
    const b = await p.caja('button[aria-label="Mostrar propiedades"]');
    await p.clic({ x: b.cx, y: b.cy });
  }
  comprobar("un documento nuevo a las 21 h de Argentina lleva la fecha de ese día", (await meta()).fecha === "2026-12-22" && (await valor("fecha")) === "2026-12-22", JSON.stringify(await meta()));

  // ── 2. La ficha, entera ──
  const ficha = await p.evaluar(`(() => { const a = document.querySelector('${PANEL}'), m = a.getBoundingClientRect();
    const mal = ${JSON.stringify(DATOS)}.filter((c) => { const r = document.querySelector("#dato-" + c)?.getBoundingClientRect(); return !r || r.width < 90 || r.top < m.top || r.bottom > m.bottom || r.right > m.right; });
    return { mal, desplaza: a.scrollHeight > a.clientHeight, titulos: [...a.querySelectorAll("h3")].map((x) => x.textContent), texto: a.textContent.includes("Nada seleccionado"), vacios: [...a.querySelectorAll("button")].some((b) => b.textContent.includes("Etiquetar")) }; })()`);
  comprobar("sin nada elegido: dos secciones y los 7 campos enteros sin desplazar el panel (D1 A)", ficha.mal.length === 0 && !ficha.desplaza && igual(ficha.titulos, ["Documento", "Hoja"]) && ficha.texto && ficha.vacios, JSON.stringify(ficha));

  // ── 3. Editar ──
  await p.evaluar(`void (() => { const v = bornera.activo().vista; globalThis.__cuadros = 0; for (const k of ["invalidar", "invalidarRegion"]) { const f = v[k].bind(v); v[k] = (...a) => { globalThis.__cuadros++; return f(...a); }; } })()`);
  const ventana = () => p.evaluar("document.title");
  const t0 = await ventana();
  await poner("titulo", "Bomba");
  await escribir("\r\n2");
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z es del campo: no toca el historial y el foco sigue", (await pasos()) === 0 && (await enfocado()) === "dato-titulo" && (await valor("titulo")) !== "Bomba 2", String(await valor("titulo")));
  await tecla(A, CTRL);
  await escribir("Bomba\r\n2");
  await tecla(ENTER, 0, "\r");
  comprobar("Enter confirma en un paso y suelta el campo; un salto pegado es un espacio (L1)", (await meta()).titulo === "Bomba 2" && (await pasos()) === 1 && (await enfocado()) !== "dato-titulo", JSON.stringify(await meta()));
  const t1 = await ventana();
  await tecla(Z, CTRL);
  const [t2, v2] = [await ventana(), await valor("titulo")];
  await tecla(Y, CTRL);
  comprobar("la ventana sigue al título, también al deshacer y rehacer (aj. 2)", t1 === "• Bomba 2.brn — Bornera" && t2 === t0 && v2 === "Sin título" && (await ventana()) === t1 && (await valor("titulo")) === "Bomba 2", JSON.stringify([t0, t1, t2, v2]));
  await poner("autor", "Ana");
  await tecla(ESC);
  comprobar("Esc no deja nada", (await meta()).autor === "" && (await valor("autor")) === "" && (await pasos()) === 1);
  for (const [c, v] of [["autor", "Bruno"], ["cliente", "Escuela Técnica"], ["numero", "P-01"], ["revision", "A"]]) await poner(c, v); // cada uno se confirma al pasar al otro
  await p.evaluar("document.activeElement.blur()");
  const m = await meta();
  comprobar("pasar a otro campo confirma: un paso cada uno", igual([m.autor, m.cliente, m.numero, m.revision, await pasos()], ["Bruno", "Escuela Técnica", "P-01", "A", 5]), JSON.stringify(m));
  await poner("revision", "x".repeat(30));
  comprobar("el tope corta al escribir", (await valor("revision")).length === 10);
  await tecla(ESC);
  comprobar("editar datos no redibujó el lienzo", (await p.evaluar("__cuadros")) === 0, String(await p.evaluar("__cuadros")));
  for (const tema of ["claro", "oscuro"]) {
    await p.tema(tema);
    await quieto();
    const c = await p.evaluar(`(() => { const s = getComputedStyle(document.querySelector("#dato-titulo")); return [s.color, s.backgroundColor, s.colorScheme]; })()`);
    comprobar(`tema ${tema}: el campo con texto y fondo distintos`, c[0] !== c[1], c.join(" / "));
    await p.captura(`t67-ficha-${tema}`);
  }

  // ── 4. La hoja ──
  const p4 = await pasos();
  await poner("hoja", "Mando");
  await tecla(ENTER, 0, "\r");
  comprobar("renombrar la hoja desde Propiedades se ve en la pestaña, en un paso (aj. 6)", (await pestana()) === "Mando" && (await pasos()) === p4 + 1, await pestana());
  await poner("hoja", " ");
  await tecla(ENTER, 0, "\r");
  const error = await p.evaluar(`document.querySelector('${PANEL} .error')?.textContent ?? ""`);
  const invalidos = await p.evaluar(`[...document.querySelectorAll('${PANEL} input[aria-invalid="true"]')].map((x) => x.id).join()`);
  comprobar("vacía: el error se ve, solo en su campo, y sigue editando", error.includes("vacío") && invalidos === "dato-hoja" && (await enfocado()) === "dato-hoja", error);
  await tecla(ESC);
  await tecla(Z, CTRL);
  comprobar("deshacer: vuelve en la pestaña y en el campo", (await pestana()) === "Hoja 1" && (await valor("hoja")) === "Hoja 1");

  // ── 5. La fecha ──
  const p5 = await pasos();
  await entrar("fecha");
  await tecla(SUPR); // borra solo el día: queda a medias
  const medias = await p.evaluar(`document.querySelector("#dato-fecha").validity.badInput`);
  await p.evaluar("document.activeElement.blur()");
  comprobar("a medias y salir: vuelve la de antes, sin paso (aj. 3)", medias && (await meta()).fecha === "2026-12-22" && (await valor("fecha")) === "2026-12-22" && (await pasos()) === p5, JSON.stringify([medias, await meta()]));
  await p.evaluar(`(() => { const x = document.querySelector("#dato-fecha"); x.focus(); x.value = ""; x.dispatchEvent(new Event("input", { bubbles: true })); x.blur(); })()`);
  comprobar("vaciada: queda \"\" en un paso (aj. 3)", (await meta()).fecha === "" && (await pasos()) === p5 + 1);

  // ── 6. Un archivo viejo con saltos y una fecha que no es ISO ──
  while ((await pasos()) > 0) await tecla(Z, CTRL);
  await abrir(CORPUS("formato-v1/textos-raros.brn.json"));
  const viejo = await meta();
  const visto = await valor("titulo");
  for (const c of DATOS) await entrar(c);
  await tecla(ENTER, 0, "\r");
  comprobar("textos-raros: el título se ve con espacios, y recorrer los campos no cambia nada (aj. 1)", /[\r\n]/.test(viejo.titulo) && visto === viejo.titulo.replace(/\r\n?|\n/g, " ") && igual(await meta(), viejo) && (await pasos()) === 0 && !(await p.evaluar("bornera.activo().modificado")), JSON.stringify([viejo, visto]));
  const guardada = await p.evaluar(`document.querySelector('${PANEL}').textContent.includes("Guardada: «")`);
  comprobar("una fecha que no es AAAA-MM-DD se muestra aparte y se conserva (aj. 3)", /^\d{4}-\d\d-\d\d$|^$/.test(viejo.fecha) ? !guardada : guardada && (await valor("fecha")) === "", viejo.fecha);

  // ── 7. El trazo ──
  await abrir(CORPUS("formato-v2/marcha-parada-dibujada.brn.json"));
  const trazos = () => p.evaluar(`bornera.activo().documento.hojas[0].dibujos.filter((d) => d.tipo !== "texto").map((d) => d.trazo)`);
  const botones = () => p.evaluar(`[...document.querySelectorAll('[aria-label="Trazo"] button')].map((b) => b.textContent.trim() + ":" + b.getAttribute("aria-pressed"))`);
  const elegirTrazo = async (i) => {
    const b = await p.caja(`[aria-label="Trazo"] button:nth-of-type(${i})`);
    await p.clic({ x: b.cx, y: b.cy });
    await quieto();
  };
  // Elegir un símbolo con un dato a medio escribir: lo confirma aunque la ficha se vaya.
  await poner("autor", "Ana");
  const s1 = await p.evaluar("(() => { const c = bornera.activo().documento.hojas[0].componentes[0]; return [c.x, c.y, c.id]; })()");
  await p.clic(await p.punto(s1[0], s1[1]));
  await quieto();
  comprobar("clic en un símbolo confirma el dato que se escribía, en un paso", (await meta()).autor === "Ana" && (await pasos()) === 1 && igual(await p.evaluar("[...bornera.activo().seleccion]"), [s1[2]]), JSON.stringify([await meta(), await pasos()]));
  // El corpus trae un rectángulo a rayas; una línea continua, con la herramienta, da la mezcla.
  await p.evaluar(`(() => { const v = bornera.activo().vista, r = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect(); v.camara.zoom = 0.7; v.camara.centrar(30, 14, r.width, r.height); v.invalidar(); })()`);
  await quieto();
  await tecla(["l", "KeyL", 76]);
  await p.arrastrar(await p.punto(30, 8), await p.punto(44, 12));
  await p.esc();
  await quieto();
  const elegir = async (si) => {
    await p.evaluar(`(() => { const e = bornera.activo(); e.seleccionarIds(${si} ? e.documento.hojas[0].dibujos.map((d) => d.id) : []); })()`);
    await quieto();
  };
  await elegir(true);
  const antes = await trazos();
  const mezcla = await botones();
  const p7 = await pasos();
  await p.captura("t67-trazo-mezcla");
  await elegirTrazo(2);
  const rayas = await botones();
  comprobar("mezcla: ninguno marcado; Rayas cambia a todos en un paso (D3 A)", new Set(antes).size === 2 && igual(mezcla, ["Continuo:false", "Rayas:false"]) && igual(rayas, ["Continuo:false", "Rayas:true"]) && (await trazos()).every((t) => t === "rayas") && (await pasos()) === p7 + 1, JSON.stringify([antes, mezcla, rayas]));
  await elegirTrazo(2);
  comprobar("el mismo trazo otra vez: sin paso", (await pasos()) === p7 + 1);
  for (const tema of ["claro", "oscuro"]) {
    // Sin elegir: el resaltado de lo elegido es continuo y tapa el trazo (T64).
    await p.tema(tema);
    await elegir(false);
    const conRayas = await imagen();
    await elegir(true);
    await elegirTrazo(1);
    await elegir(false);
    const continuo = await imagen();
    await tecla(Z, CTRL);
    await quieto();
    comprobar(`tema ${tema}: a rayas y continuo se ven distinto, y deshacer lo deja igual`, conRayas !== continuo && (await imagen()) === conRayas);
    await p.captura(`t67-rayas-${tema}`);
  }
  await elegir(true);
  await tecla(Z, CTRL);
  await quieto();
  comprobar("deshacer vuelve a la mezcla", igual(await trazos(), antes) && igual(await botones(), mezcla));

  // ── 8. Simular ──
  await p.evaluar("bornera.activo().seleccionarIds([])");
  await tecla(F5);
  await quieto();
  const sim = await p.evaluar(`(() => { const a = document.querySelector('${PANEL}'); return [${JSON.stringify(DATOS)}.map((c) => document.querySelector("#dato-" + c)?.disabled), a.textContent.includes("Solo lectura en Simular"), document.querySelector("#dato-hoja").value]; })()`);
  comprobar("en Simular los 7 campos se ven deshabilitados, con «Solo lectura en Simular» (aj. 6)", sim[0].every((x) => x === true) && sim[1] && sim[2] !== "", JSON.stringify(sim));
  await p.captura("t67-simular");
  await tecla(F5);
  await quieto();
  await esperar(30);
}
