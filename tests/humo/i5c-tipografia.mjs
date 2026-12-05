// I5c: tipografía IBM Plex Sans empaquetada (docs/plan-I5c.md), en `npm run dev`.
//
// Comprueba:
//  0. Cifras tabulares (regla fija del plan): con `tabular-nums`, «1111» y
//     «0000» miden igual en 400 y en 600. Si no, frenar (no se resuelve solo).
//  1. Primer cuadro: en la marca de P2 (`bornera:primer-cuadro-nitido`) Plex
//     400 y 600 ya estaban cargadas y no quedaba ninguna letra cargando; las
//     cajas de menú, barra, pestañas y estado no se mueven un segundo después.
//  2. Cobertura: `document.fonts.check` con ñ, tildes, °, µ, ±, ², ³ (Latin1)
//     y, después de `document.fonts.load`, con Ω y θ (Greek), en 400 y 600.
//     Captura de esos signos.
//  3. Letra real (CDP, `CSS.getPlatformFontsForNode`): IBM Plex Sans en menú,
//     barra, pestañas, paleta, Propiedades, estado y los signos de 2.
//  4. 0 pedidos fuera del origen; las letras salen de /fuentes/.
//  5. Tamaños: ningún texto visible de menos de 11 px (D-5; los paneles de
//     desarrollo no cuentan); reglas a 10 px.
//  6. Oscuro y claro, 1024×600 y 800×480: sin desbordes ni recortes en menú,
//     barra, buscador (placeholder entero, por CDP), pestañas, Propiedades y
//     estado. Capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "I5c: tipografía IBM Plex Sans";

const info = (texto) => console.log(`  ·   ${texto}`);
const PLEX = "IBM Plex Sans";
const LATIN = "ñÑáéíóúÁÉÍÓÚü°µ±²³";
const GRIEGO = "Ωθ";
const PANEL = "aside[aria-label=Propiedades]";

/**
 * El placeholder del buscador, «Buscar: nombre o K, Q…», ¿entra entero? Se
 * mide contra el área de texto real (sombra del navegador, por CDP): la × de
 * borrar de `type=search` le saca lugar aunque no se vea, así que además tiene
 * que estar sin caja mientras el campo está vacío. Devuelve "" si entra.
 */
async function buscadorRecortado(p) {
  const texto = await p.evaluar(`(() => { const i = document.querySelector('aside[aria-label="Paleta de componentes"] input[type=search]');
    if (!i?.checkVisibility() || i.value !== "") return -1; const cs = getComputedStyle(i), c = document.createElement("canvas").getContext("2d");
    c.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily; return c.measureText(i.placeholder).width; })()`);
  if (texto < 0) return "";
  const { root } = await p.cdp("DOM.getDocument", { depth: -1, pierce: true });
  const hallar = (n, pred) => { if (pred(n)) return n; for (const h of [...(n.children ?? []), ...(n.shadowRoots ?? [])]) { const r = hallar(h, pred); if (r) return r; } return null; };
  const campo = hallar(root, (n) => n.nodeName === "INPUT" && (n.attributes ?? []).includes("Buscar componente"));
  const conId = (id) => campo && hallar(campo, (n) => (n.attributes ?? []).join(" ").includes(`id ${id}`));
  const caja = (n) => (n ? p.cdp("DOM.getBoxModel", { nodeId: n.nodeId }).then((b) => b.model.width, () => null) : Promise.resolve(null));
  const util = await caja(conId("editing-view-port"));
  const equis = await caja(conId("search-clear"));
  if (util === null) return "buscador: sin área de texto";
  if (equis !== null) return `buscador: la × ocupa ${equis} px vacío`;
  return texto > util ? `buscador ${texto.toFixed(1)}/${util}` : "";
}

export default async function (p, comprobar, { cargar, url }) {
  try {
    await probar(p, comprobar, cargar, url);
  } finally {
    await p.evaluar(`document.getElementById("i5c-signos")?.remove()`).catch(() => undefined);
    await p.tema("oscuro").catch(() => undefined);
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
  }
}

async function probar(p, comprobar, cargar, url) {
  const reglas = await cargar("/src/ui/reglas.ts");
  const cuadros = (n = 2) => p.evaluar(`new Promise((r) => { let k = ${n}; const f = () => (--k <= 0 ? r(true) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);

  // ── 0. Cifras tabulares ──
  const anchos = await p.evaluar(`(async () => {
    await Promise.all([document.fonts.load("13px '${PLEX}'", "0123456789"), document.fonts.load("600 13px '${PLEX}'", "0123456789")]);
    const medir = (peso, tab, t) => { const s = document.createElement("span"); s.textContent = t;
      s.style.cssText = "position:absolute;left:-9999px;white-space:pre;font:" + peso + " 40px '${PLEX}', monospace;font-variant-numeric:" + (tab ? "tabular-nums" : "normal");
      document.body.append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; };
    const r = {}; for (const peso of [400, 600]) r[peso] = { tab: [medir(peso, true, "1111"), medir(peso, true, "0000")], prop: [medir(peso, false, "1111"), medir(peso, false, "0000")] };
    return r; })()`);
  info(`a 40 px: ${JSON.stringify(anchos)}`);
  comprobar(
    "0. cifras tabulares: «1111» y «0000» miden igual con tabular-nums, en 400 y 600",
    [400, 600].every((k) => Math.abs(anchos[k].tab[0] - anchos[k].tab[1]) < 0.01),
    JSON.stringify(anchos),
  );

  // ── 1. Primer cuadro ──
  const marca = await p.evaluar(`(() => { const m = performance.getEntriesByName("bornera:primer-cuadro-nitido", "mark")[0]; return m ? { t: m.startTime, detalle: m.detail } : null; })()`);
  info(`marca de P2: ${JSON.stringify(marca)}`);
  // `document.fonts.status` pasa a «loaded» en una tarea posterior: puede decir
  // «loading» sin ninguna cara cargando. Se juzga por las caras (informa el estado).
  comprobar("1. en la marca de P2 Plex 400 y 600 ya estaban cargadas y ninguna cara cargando", marca?.detalle?.normal === true && marca.detalle.negrita === true && marca.detalle.cargando?.length === 0, JSON.stringify(marca));
  const cajas = () =>
    p.evaluar(`JSON.stringify(["nav.menu-principal", "header.barra", ".pestanas", "footer.estado", "${PANEL}"].map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? [s, r.left, r.top, r.width, r.height] : [s, null]; }))`);
  const cajas0 = await cajas();
  await esperar(1000);
  comprobar("1. menú, barra, pestañas, estado y Propiedades no se mueven 1 s después", (await cajas()) === cajas0, cajas0);

  // ── 2. Cobertura ──
  const check = (texto) => p.evaluar(`[document.fonts.check("13px '${PLEX}'", ${JSON.stringify(texto)}), document.fonts.check("600 13px '${PLEX}'", ${JSON.stringify(texto)})]`);
  comprobar(`2. Latin1 cargado: ${LATIN} en 400 y 600`, (await check(LATIN)).every(Boolean), JSON.stringify(await check(LATIN)));
  await p.evaluar(`Promise.all([document.fonts.load("13px '${PLEX}'", "${GRIEGO}"), document.fonts.load("600 13px '${PLEX}'", "${GRIEGO}")]).then(() => true)`);
  comprobar(`2. Greek cargado tras document.fonts.load: ${GRIEGO} en 400 y 600`, (await check(GRIEGO)).every(Boolean), JSON.stringify(await check(GRIEGO)));
  await p.evaluar(`(() => { const d = document.createElement("div"); d.id = "i5c-signos";
    d.style.cssText = "position:fixed;left:240px;top:140px;z-index:99;padding:8px 12px;background:var(--superficie);border:1px solid var(--borde);font-size:20px;line-height:1.4";
    d.innerHTML = '<div class="n">${LATIN} ${GRIEGO} 12,5 Ω · 0,25 µF</div><div class="b" style="font-weight:600">${LATIN} ${GRIEGO} 230 V ± 10 %</div>';
    document.body.append(d); return true; })()`);
  await cuadros();
  await p.captura("i5c-signos");

  // ── 3. Letra real ──
  await p.cdp("DOM.enable");
  await p.cdp("CSS.enable");
  const raiz = (await p.cdp("DOM.getDocument", { depth: 0 })).root.nodeId;
  const fuentesDe = async (selector) => {
    const { nodeId } = await p.cdp("DOM.querySelector", { nodeId: raiz, selector });
    if (!nodeId) return null;
    const { fonts } = await p.cdp("CSS.getPlatformFontsForNode", { nodeId });
    return fonts.map((f) => `${f.familyName}${f.isCustomFont ? "*" : ""}:${f.glyphCount}`);
  };
  // Algo seleccionado para que Propiedades muestre valores.
  await p.evaluar(`(() => { const ed = bornera.editor; const k = bornera.comandos.colocar(ed.documento, { tipo: "contactor.bobina", x: 10, y: 10, rot: 0, espejado: false, etiqueta: "K1", params: {} }); ed.ejecutar(k); return k.id; })()`);
  await cuadros();
  await p.clic(await p.punto(10, 10));
  await cuadros();
  const lugares = {
    menú: 'nav.menu-principal [role="menubar"] .titulo',
    "barra (zoom)": "header.barra .zoom",
    pestaña: '[role="tablist"][aria-label="Hojas"] [role="tab"]',
    paleta: 'aside[aria-label="Paleta de componentes"] summary',
    "Propiedades (título)": `${PANEL} .nombre`,
    "Propiedades (campo)": `${PANEL} input`,
    "estado (modo)": "footer.estado .modo",
    "estado (zoom)": "footer.estado .dato",
    "signos 400": "#i5c-signos .n",
    "signos 600": "#i5c-signos .b",
  };
  const reales = {};
  for (const [n, s] of Object.entries(lugares)) reales[n] = await fuentesDe(s);
  info(`letra real: ${JSON.stringify(reales)}`);
  const sinPlex = Object.entries(reales).filter(([, f]) => !f || f.length === 0 || !f.every((x) => x.startsWith(PLEX))).map(([n, f]) => `${n}=${JSON.stringify(f)}`);
  comprobar("3. todo con IBM Plex Sans, sin glifos de respaldo (también Ω y θ)", sinPlex.length === 0, sinPlex.join(" | "));
  await p.evaluar(`document.getElementById("i5c-signos").remove()`);

  // ── 4. Red ──
  const red = await p.evaluar(`(() => { const r = performance.getEntriesByType("resource"); return { fuera: r.filter((e) => new URL(e.name).origin !== location.origin).map((e) => e.name),
    letras: r.filter((e) => /\\.woff2(\\?|$)/.test(e.name)).map((e) => new URL(e.name).pathname) }; })()`);
  info(`letras pedidas: ${red.letras.join(", ")}`);
  comprobar("4. 0 pedidos fuera del origen", red.fuera.length === 0, red.fuera.join(", "));
  comprobar("4. las letras salen de /fuentes/ (Latin1 400 y 600, y Greek al pedirlo)", red.letras.length >= 2 && red.letras.every((u) => u.startsWith("/fuentes/IBMPlexSans-")), JSON.stringify(red.letras));

  // ── 5. Tamaños ──
  const chicos = await p.evaluar(`(() => { const dev = '.rendimiento, [role="menu"][aria-label="Desarrollo"], [role="dialog"]'; const r = [];
    for (const e of document.querySelectorAll("body *")) {
      if (e.closest(dev) || !e.checkVisibility?.()) continue;
      if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const t = parseFloat(getComputedStyle(e).fontSize); if (t < 11) r.push(e.tagName + "." + e.className + "=" + t + " «" + e.textContent.trim().slice(0, 20) + "»"); }
    return r; })()`);
  comprobar("5. ningún texto visible de menos de 11 px", chicos.length === 0, chicos.join(" | "));
  comprobar("5. reglas a 10 px con Plex", reglas.FUENTE_REGLAS.startsWith("10px") && reglas.FUENTE_REGLAS.includes(PLEX), reglas.FUENTE_REGLAS);

  // ── 6. Desbordes ──
  for (const tema of ["oscuro", "claro"]) {
    await p.tema(tema);
    for (const [ancho, alto] of [
      [1024, 600],
      [800, 480],
    ]) {
      await p.cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
      await esperar(150);
      await p.mouse("mouseMoved", Math.round(ancho / 2), Math.round(alto / 2));
      await cuadros();
      const mal = await p.evaluar(`(() => { const mal = []; const W = innerWidth;
        const corta = (e) => e.scrollWidth > e.clientWidth + 1;
        const fuera = (e) => e.getBoundingClientRect().right > W + 0.5;
        const nav = document.querySelector("nav.menu-principal");
        for (const t of nav.querySelectorAll('[role="menubar"] .titulo')) if (corta(t) || fuera(t)) mal.push("menú " + t.textContent.trim());
        const barra = document.querySelector("header.barra"); if (barra.scrollWidth > W) mal.push("barra " + barra.scrollWidth);
        for (const b of barra.querySelectorAll("button")) if (b.checkVisibility() && (corta(b) || fuera(b))) mal.push("botón " + (b.getAttribute("aria-label") ?? b.textContent.trim()));
        const tira = document.querySelector(".pestanas"); if (fuera(tira)) mal.push("pestañas");
        for (const t of tira.querySelectorAll('[role="tab"]')) { const n = t.querySelector(".nombre") ?? t; if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).textOverflow !== "ellipsis") mal.push("pestaña " + t.textContent.trim()); }
        const panel = document.querySelector("${PANEL}"); if (panel.checkVisibility() && (panel.scrollWidth > panel.clientWidth + 1 || fuera(panel))) mal.push("Propiedades " + panel.scrollWidth + "/" + panel.clientWidth);
        if (panel.checkVisibility()) for (const e of panel.querySelectorAll("label, .nombre, .titulo, button")) if (e.checkVisibility() && corta(e) && getComputedStyle(e).textOverflow !== "ellipsis") mal.push("Propiedades «" + e.textContent.trim().slice(0, 20) + "»");
        const f = document.querySelector("footer.estado"), r = f.getBoundingClientRect();
        for (const e of f.querySelectorAll(".modo, .dato, .avisos")) { const q = e.getBoundingClientRect(); if (q.right > r.right + 0.5 || corta(e)) mal.push("estado " + e.className); }
        return mal; })()`);
      const busca = await buscadorRecortado(p);
      if (busca) mal.push(busca);
      comprobar(`6. ${tema} ${ancho}×${alto}: nada desbordado ni recortado (menú, barra, buscador, pestañas, Propiedades, estado)`, mal.length === 0, mal.join(" | "));
      await p.captura(`i5c-${tema}-${ancho}`);
    }
  }
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
  void url;
}
