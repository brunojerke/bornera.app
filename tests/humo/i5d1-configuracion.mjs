// I5d1: configuración (docs/plan-I5d.md §2–§4, §9), en `npm run dev`.
//
// Comprueba:
//  1. Se abre con Ctrl+, y con Herramientas › Configuración…; Esc y «Cerrar»
//     la cierran. Arranca con los valores por defecto (lo de antes).
//  2. Cada opción cambia lo que tiene que cambiar, en vivo: tema, letra,
//     tamaño, cuadrícula, reglas, paso (puntos y barra de estado), ajuste,
//     parpadeo, copia de recuperación y modo liviano (pisa sin borrar: en
//     gris con «(modo liviano)» y vuelve al apagarlo).
//  3. Sobrevive a cerrar y abrir; un `bornera.config` roto da los valores por
//     defecto sin errores; «Restablecer» vuelve a ellos.
//  4. Ver › Reglas cambia la configuración y se recuerda.
//  5. Oscuro y claro, 1024×600 y 800×480, letra al 100 y al 125 %: nada
//     desbordado ni recortado (menú, barra, pestañas, Propiedades, estado y el
//     diálogo), ningún texto bajo 11 px. Capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "I5d1: configuración";

const info = (texto) => console.log(`  ·   ${texto}`);
const DIALOGO = '[role="dialog"][aria-labelledby="dialogo-config-titulo"]';
const CTRL = 2;

export default async function (p, comprobar, { cargar, url }) {
  try {
    await probar(p, comprobar, cargar, url);
  } finally {
    // Que los demás humos arranquen con la configuración por defecto.
    await p.evaluar(`localStorage.removeItem("bornera.config")`).catch(() => undefined);
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
    await p.abrir(url).catch(() => undefined);
  }
}

async function probar(p, comprobar, cargar, url) {
  const cfg = await cargar("/src/ui/configuracion.ts");
  const cuadros = (n = 2) => p.evaluar(`new Promise((r) => { let k = ${n}; const f = () => (--k <= 0 ? r(true) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  const abierta = () => p.evaluar(`!!document.querySelector('${DIALOGO}')`);
  const ctrlComa = () => p.tecla(",", "Comma", 188, CTRL);
  const guardada = () => p.evaluar(`JSON.parse(localStorage.getItem("bornera.config") ?? "null")`);
  const estado = () => p.evaluar(`(() => { const v = bornera.activo().vista, g = v.capas.grillaMosaicos, r = document.documentElement, cs = getComputedStyle(document.body);
    const ed = bornera.activo(); return {
    tema: r.dataset.tema ?? "oscuro", liviano: r.dataset.liviano !== undefined, letra: cs.fontFamily, tam: parseFloat(cs.fontSize),
    grillaBase: g.base, grillaVisible: g.visible, reglas: !!document.querySelector(".regla.sup canvas"),
    cuadricula: document.querySelector("footer.estado .cuadricula")?.textContent.trim(), ajuste: document.querySelector("footer.estado .ajuste")?.textContent.trim(),
    sinAnimaciones: ed.relojParpadeo?.sinAnimaciones() ?? null,
    copia: bornera.autoguardado?.deps?.intervalos?.() ?? null }; })()`);
  /** Cambia un control del diálogo por su texto de fila (select o casilla). */
  const poner = (fila, valor) =>
    p.evaluar(`(() => { const l = [...document.querySelectorAll('${DIALOGO} label.fila')].find((x) => x.querySelector("span").textContent.trim().startsWith(${JSON.stringify(fila)}));
      if (!l) return "sin fila " + ${JSON.stringify(fila)}; const c = l.querySelector("select, input");
      if (c.disabled) return "deshabilitada";
      if (c.type === "checkbox") { if (c.checked !== ${JSON.stringify(valor)}) c.click(); } else { c.value = ${JSON.stringify(String(valor))}; c.dispatchEvent(new Event("change", { bubbles: true })); }
      return ""; })()`);
  const fila = (texto) =>
    p.evaluar(`(() => { const l = [...document.querySelectorAll('${DIALOGO} label.fila')].find((x) => x.querySelector("span").textContent.trim().startsWith(${JSON.stringify(texto)}));
      if (!l) return null; const c = l.querySelector("select, input"); return { texto: l.querySelector("span").textContent.trim(), deshabilitada: c.disabled, valor: c.type === "checkbox" ? c.checked : c.value }; })()`);

  await p.evaluar(`localStorage.removeItem("bornera.config")`);
  await p.abrir(url);

  // ── 1. Abrir y cerrar ──
  const inicial = await estado();
  info(`al arrancar: ${JSON.stringify(inicial)}`);
  comprobar(
    "1. arranca con los valores por defecto (oscuro, Plex 13 px, 2,5 mm, ajuste sí, reglas, cuadrícula, copia 10 s / 60 s)",
    inicial.tema === "oscuro" && !inicial.liviano && inicial.letra.startsWith('"IBM Plex Sans"') && inicial.tam === 13 && inicial.grillaBase === 1 && inicial.grillaVisible && inicial.reglas &&
      inicial.cuadricula === "Cuadrícula: 2,5 mm" && inicial.ajuste === "Ajuste: sí" && JSON.stringify(inicial.copia) === JSON.stringify({ sinCambios: 10000, maximo: 60000 }),
    JSON.stringify(inicial),
  );
  const marca = await p.evaluar(`performance.getEntriesByName("${cfg.MARCA_CONFIG}")[0]?.detail?.ms ?? null`);
  info(`leer y aplicar la configuración: ${marca} ms`);
  comprobar("1. la marca de la configuración está (y en el navegador tarda ≤ 1 ms)", marca !== null && marca <= 1, String(marca));
  comprobar("1. nada guardado hasta cambiar algo", (await guardada()) === null);

  await ctrlComa();
  comprobar("1. Ctrl+, la abre", await abierta());
  await p.esc();
  comprobar("1. Esc la cierra", !(await abierta()));
  const herr = await p.caja('nav.menu-principal [data-menu="6"]');
  await p.clic({ x: herr.cx, y: herr.cy });
  await esperar(60);
  const opConfig = await p.evaluar(`(() => { const o = [...document.querySelectorAll("nav.menu-principal .opcion")].find((e) => e.querySelector(".texto")?.textContent === "Configuración…"); if (!o) return null; const r = o.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, atajo: o.textContent.includes("Ctrl+,") }; })()`);
  comprobar("1. Herramientas › Configuración… está, con «Ctrl+,» al lado", opConfig?.atajo === true, JSON.stringify(opConfig));
  if (opConfig) await p.clic(opConfig);
  await esperar(50);
  comprobar("1. Herramientas › Configuración… la abre", await abierta());
  await p.evaluar(`[...document.querySelectorAll('${DIALOGO} button')].find((b) => b.textContent.trim() === "Cerrar").click()`);
  await esperar(30);
  comprobar("1. «Cerrar» la cierra", !(await abierta()));

  // ── 2. Cada opción ──
  await ctrlComa();
  const cambios = [
    ["Tema", "claro", (e) => e.tema === "claro"],
    ["Letra", "sistema", (e) => !e.letra.includes("Plex")],
    ["Tamaño de letra", 125, (e) => e.tam === 16.25],
    ["Cuadrícula visible", false, (e) => !e.grillaVisible],
    ["Reglas visibles", false, (e) => !e.reglas],
    ["Paso de la cuadrícula", 2, (e) => e.grillaBase === 2 && e.cuadricula === "Cuadrícula: 5 mm"],
    ["Ajustar a la cuadrícula", false, (e) => e.ajuste === "Ajuste: no"],
    ["Parpadeo", "no", (e) => e.sinAnimaciones === true],
    ["Copia de recuperación", "30-120", (e) => e.copia?.sinCambios === 30000 && e.copia?.maximo === 120000],
  ];
  for (const [f, v, ok] of cambios) {
    const err = await poner(f, v);
    await cuadros();
    const e = await estado();
    comprobar(`2. ${f} → ${v}: cambia en vivo`, err === "" && ok(e), err || JSON.stringify(e));
  }
  await p.captura("i5d1-dialogo-cambiado");
  // Lo de vuelta, para probar el liviano sobre lo visible.
  for (const [f, v] of [
    ["Cuadrícula visible", true],
    ["Reglas visibles", true],
    ["Parpadeo", "si"],
    ["Paso de la cuadrícula", 4],
  ])
    await poner(f, v);
  await cuadros();
  const antesLiviano = await estado();
  comprobar("2. paso 10 mm: grilla de 4 unidades y «Cuadrícula: 10 mm»", antesLiviano.grillaBase === 4 && antesLiviano.cuadricula === "Cuadrícula: 10 mm", JSON.stringify(antesLiviano));
  await poner("Modo liviano", true);
  await cuadros();
  const liv = await estado();
  const filasLiv = await Promise.all(["Cuadrícula visible", "Reglas visibles", "Parpadeo"].map(fila));
  info(`liviano: ${JSON.stringify(filasLiv)}`);
  comprobar("2. liviano: sin cuadrícula, reglas ni parpadeo, y data-liviano (sin transiciones)", liv.liviano && !liv.grillaVisible && !liv.reglas && liv.sinAnimaciones === true, JSON.stringify(liv));
  comprobar(
    "2. liviano: lo pisado se ve en gris con «(modo liviano)»",
    filasLiv.every((x) => x && x.deshabilitada && x.texto.endsWith("(modo liviano)")),
    JSON.stringify(filasLiv),
  );
  const transicion = await p.evaluar(`(() => { const e = document.querySelector('aside[aria-label="Paleta de componentes"] *'); const d = document.createElement("div"); d.style.transition = "opacity 1s"; document.body.append(d); const t = getComputedStyle(d).transitionDuration; d.remove(); return t; })()`);
  comprobar("2. liviano: las transiciones quedan en 0", transicion === "0s", transicion);
  const g = await guardada();
  comprobar("2. liviano no borra lo elegido (guardado: cuadrícula, reglas y parpadeo «sí»)", g?.liviano === true && g.cuadricula === true && g.reglas === true && g.parpadeo === "si", JSON.stringify(g));
  await p.captura("i5d1-liviano");
  await poner("Modo liviano", false);
  await cuadros();
  const sinLiv = await estado();
  comprobar("2. al apagar el liviano vuelve lo de antes", !sinLiv.liviano && sinLiv.grillaVisible && sinLiv.reglas && sinLiv.sinAnimaciones === false, JSON.stringify(sinLiv));
  await p.esc();

  // ── 3. Cerrar y abrir, roto y Restablecer ──
  const elegida = await guardada();
  await p.abrir(url);
  await cuadros();
  const vuelta = await estado();
  comprobar(
    "3. sobrevive a cerrar y abrir (claro, sistema, 125 %, 10 mm sin ajuste, copia 30 s / 2 min)",
    vuelta.tema === "claro" && !vuelta.letra.includes("Plex") && vuelta.tam === 16.25 && vuelta.grillaBase === 4 && vuelta.ajuste === "Ajuste: no" && vuelta.copia?.sinCambios === 30000,
    JSON.stringify(vuelta),
  );
  comprobar("3. lo guardado no cambió al abrir", JSON.stringify(await guardada()) === JSON.stringify(elegida));
  await p.captura("i5d1-claro-125");

  await p.evaluar(`localStorage.setItem("bornera.config", "{roto")`);
  await p.abrir(url);
  await cuadros();
  const rota = await estado();
  comprobar("3. bornera.config roto: valores por defecto y sin errores", rota.tema === "oscuro" && rota.tam === 13 && rota.grillaBase === 1 && rota.reglas && p.errores.length === 0, JSON.stringify(rota) + p.errores.join(" | "));
  await p.evaluar(`localStorage.setItem("bornera.config", JSON.stringify({ version: 7, tema: "claro", tamanoLetra: "enorme", pasoCuadricula: 3 }))`);
  await p.abrir(url);
  await cuadros();
  const campos = await estado();
  comprobar("3. campos inválidos: cada uno a su defecto, los buenos quedan", campos.tema === "claro" && campos.tam === 13 && campos.grillaBase === 1, JSON.stringify(campos));
  await ctrlComa();
  await p.evaluar(`[...document.querySelectorAll('${DIALOGO} button')].find((b) => b.textContent.trim() === "Restablecer").click()`);
  await cuadros();
  const rest = await estado();
  const restG = await guardada();
  comprobar("3. «Restablecer» vuelve a los valores por defecto (y los guarda)", rest.tema === "oscuro" && rest.tam === 13 && rest.grillaBase === 1 && restG?.tema === "oscuro" && restG?.tamanoLetra === 100, JSON.stringify(rest));
  await p.esc();

  // ── 4. Ver › Reglas ──
  const verReglas = async () => {
    const ver = await p.caja('nav.menu-principal [data-menu="2"]');
    await p.clic({ x: ver.cx, y: ver.cy });
    await esperar(60);
    const op = await p.evaluar(`(() => { const o = [...document.querySelectorAll("nav.menu-principal .opcion")].find((e) => e.querySelector(".texto")?.textContent === "Reglas"); if (!o) return null; const r = o.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!op) throw new Error("No está Ver › Reglas.");
    await p.clic(op);
    await cuadros();
  };
  await verReglas();
  comprobar("4. Ver › Reglas las oculta y lo guarda en la configuración", !(await estado()).reglas && (await guardada())?.reglas === false);
  await p.abrir(url);
  comprobar("4. … y se recuerda al abrir", !(await estado()).reglas);
  await verReglas();
  comprobar("4. Ver › Reglas las vuelve a mostrar", (await estado()).reglas && (await guardada())?.reglas === true);

  // ── 5. Desbordes, a 100 y 125 % ──
  for (const tam of [100, 125]) {
    for (const tema of ["oscuro", "claro"]) {
      await p.evaluar(`localStorage.setItem("bornera.config", JSON.stringify({ version: 1, tema: "${tema}", tamanoLetra: ${tam} }))`);
      for (const [ancho, alto] of [
        [1024, 600],
        [800, 480],
      ]) {
        await p.abrir(url, ancho, alto);
        // Un componente seleccionado, para ver Propiedades con su contenido.
        await p.evaluar(`(() => { const ed = bornera.editor; ed.ejecutar(bornera.comandos.colocar(ed.documento, { tipo: "contactor.bobina", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "K1", params: {} })); })()`).catch(() => undefined);
        await p.mouse("mouseMoved", Math.round(ancho / 2), Math.round(alto / 2));
        await cuadros();
        const mal = await desbordes(p);
        const busca = await buscadorRecortado(p);
        if (busca) mal.push(busca);
        const chicos = await p.evaluar(`(() => { const dev = '.rendimiento, [role="menu"][aria-label="Desarrollo"]'; const r = [];
          for (const e of document.querySelectorAll("body *")) { if (e.closest(dev) || !e.checkVisibility?.()) continue;
            if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
            const t = parseFloat(getComputedStyle(e).fontSize); if (t < 11) r.push(e.tagName + "=" + t); } return r; })()`);
        comprobar(`5. ${tam} % ${tema} ${ancho}×${alto}: nada desbordado ni recortado; nada bajo 11 px`, mal.length === 0 && chicos.length === 0, [...mal, ...chicos].join(" | "));
        await p.captura(`i5d1-${tam}-${tema}-${ancho}`);
        await ctrlComa();
        await cuadros();
        const dlg = await p.evaluar(`(() => { const d = document.querySelector('${DIALOGO}'); if (!d) return ["sin diálogo"]; const r = d.getBoundingClientRect(), mal = [];
          if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) mal.push("fuera " + JSON.stringify([r.left, r.top, r.right, r.bottom]));
          if (d.scrollWidth > d.clientWidth + 1) mal.push("ancho " + d.scrollWidth + "/" + d.clientWidth);
          for (const e of d.querySelectorAll("label.fila span, h2, h3, button, select, .nota")) if (e.scrollWidth > e.clientWidth + 1) mal.push("«" + e.textContent.trim().slice(0, 24) + "»");
          for (const e of d.querySelectorAll("button, select")) { const q = e.getBoundingClientRect(); if (q.right > r.right + 0.5) mal.push("sale " + e.textContent.trim().slice(0, 20)); }
          const cuerpo = d.querySelector(".cuerpo"); return { mal, desplaza: cuerpo.scrollHeight > cuerpo.clientHeight }; })()`);
        comprobar(`5. ${tam} % ${tema} ${ancho}×${alto}: el diálogo entra (desplaza: ${dlg.desplaza})`, Array.isArray(dlg) ? false : dlg.mal.length === 0, JSON.stringify(dlg));
        await p.captura(`i5d1-${tam}-${tema}-${ancho}-dialogo`);
        await p.esc();
      }
    }
  }
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}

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

/** Lo desbordado o recortado de menú, barra, pestañas, Propiedades y estado (como el humo de I5c). */
function desbordes(p) {
  return p.evaluar(`(() => { const mal = []; const W = innerWidth;
    const corta = (e) => e.scrollWidth > e.clientWidth + 1;
    const fuera = (e) => e.getBoundingClientRect().right > W + 0.5;
    const nav = document.querySelector("nav.menu-principal");
    for (const t of nav.querySelectorAll('[role="menubar"] .titulo')) if (corta(t) || fuera(t)) mal.push("menú " + t.textContent.trim());
    const barra = document.querySelector("header.barra"); if (barra.scrollWidth > W) mal.push("barra " + barra.scrollWidth);
    for (const b of barra.querySelectorAll("button")) if (b.checkVisibility() && (corta(b) || fuera(b))) mal.push("botón " + (b.getAttribute("aria-label") ?? b.textContent.trim()));
    const tira = document.querySelector(".pestanas"); if (tira && fuera(tira)) mal.push("pestañas");
    if (tira) for (const t of tira.querySelectorAll('[role="tab"]')) { const n = t.querySelector(".nombre") ?? t; if (n.scrollWidth > n.clientWidth + 1 && getComputedStyle(n).textOverflow !== "ellipsis") mal.push("pestaña " + t.textContent.trim()); }
    const panel = document.querySelector("aside[aria-label=Propiedades]"); if (panel.checkVisibility() && (panel.scrollWidth > panel.clientWidth + 1 || fuera(panel))) mal.push("Propiedades " + panel.scrollWidth + "/" + panel.clientWidth);
    if (panel.checkVisibility()) for (const e of panel.querySelectorAll("label, .nombre, .titulo, button")) if (e.checkVisibility() && corta(e) && getComputedStyle(e).textOverflow !== "ellipsis") mal.push("Propiedades «" + e.textContent.trim().slice(0, 20) + "»");
    const pal = document.querySelector('aside[aria-label="Paleta de componentes"]'); if (pal?.checkVisibility() && pal.scrollWidth > pal.clientWidth + 1) mal.push("paleta " + pal.scrollWidth + "/" + pal.clientWidth);
    // Paleta: ningún texto cortado (tampoco con elipsis: el pie, los filtros, los títulos de carpeta).
    if (pal?.checkVisibility()) for (const e of pal.querySelectorAll(".pie, .pie span, button, summary, .titulo")) if (e.checkVisibility() && corta(e)) mal.push("paleta «" + e.textContent.trim().slice(0, 24) + "»");
    const f = document.querySelector("footer.estado"), r = f.getBoundingClientRect();
    for (const e of f.querySelectorAll(".modo, .dato, .avisos")) { const q = e.getBoundingClientRect(); if (q.right > r.right + 0.5 || corta(e)) mal.push("estado " + e.className); }
    return mal; })()`);
}
