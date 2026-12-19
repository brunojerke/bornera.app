// I5b1: menú superior y barra de íconos (docs/plan-I5b.md §2, §3 y §11), en `npm run dev`.
//
// Comprueba:
//  1. Menú: Archivo, Editar, Ver, Insertar, Proyecto y Simulación, sin
//     Exportar PDF (tampoco en la barra, ajuste 2).
//  2. Teclado (ajuste 5): F10 y Alt sola abren Archivo con la primera opción;
//     Alt+letra abre ese menú; ← → ↑ ↓ recorren y saltean las grises; Esc
//     cierra, devuelve el foco y no deselecciona; Alt+F4 sigue de largo; F5
//     con el menú abierto lo cierra y entra a Simular.
//  3. Las opciones hacen lo mismo que su tecla o su botón: Girar, Espejar,
//     Deshacer, Rehacer, Copiar y Pegar, Borrar, Cable, Encuadrar (= F),
//     paneles, Hoja nueva, Hoja anterior, Play y Detener.
//  4. En Simular, Editar queda gris salvo nada; Guardar gris, Exportar no.
//  5. Mouse: clic abre, pasar a otro título lo cambia, clic afuera cierra.
//  6. Barra: grupos con separador, íconos de 20 px y trazo de 1,5 px, sin
//     cortes ni encimados a 1200, 1024×600 y 800×480; el grupo Edición solo
//     desde 900 px; el texto de Simular, desde 1100.
//  7. Alto del lienzo a 1024×600 (informa) y capturas en claro y oscuro.
//  8. Abrir y cerrar menús no toca el historial.

import { ALT, CTRL, esperar } from "./cdp.mjs";

export const nombre = "I5b1: menú superior y barra de íconos";

const info = (texto) => console.log(`  ·   ${texto}`);
// Herramientas desde I5d1 (Configuración…).
const MENUS = ["Archivo", "Editar", "Ver", "Insertar", "Proyecto", "Simulación", "Herramientas"];
const F = ["f", "KeyF", 70];

export default async function (p, comprobar) {
  try {
    await probar(p, comprobar);
  } finally {
    await p.tema("oscuro").catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = (key, code, vk, mods = 0) => p.tecla(key, code, vk, mods);
  /** Alt sola: bajar y subir, sin otra tecla en el medio. */
  const altSola = async () => {
    await p.cdp("Input.dispatchKeyEvent", { type: "keyDown", key: "Alt", code: "AltLeft", windowsVirtualKeyCode: 18, modifiers: ALT });
    await p.cdp("Input.dispatchKeyEvent", { type: "keyUp", key: "Alt", code: "AltLeft", windowsVirtualKeyCode: 18 });
    await esperar(50);
  };
  const flecha = (k) => tecla(k, k, { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39 }[k]);
  const enter = () => tecla("Enter", "Enter", 13);
  /** El menú abierto, la opción marcada y lo que tiene el foco. */
  const menu = () =>
    p.evaluar(`(() => { const d = document.querySelector("nav.menu-principal .desplegable");
      return { abierto: d?.getAttribute("aria-label") ?? null, foco: document.activeElement?.closest?.(".opcion")?.querySelector(".texto")?.textContent ?? null,
        grises: d ? [...d.querySelectorAll(".opcion:disabled .texto")].map((e) => e.textContent) : [],
        opciones: d ? [...d.querySelectorAll(".opcion .texto")].map((e) => e.textContent) : [] }; })()`);
  const titulo = (t) => p.caja(`nav.menu-principal [data-menu="${MENUS.indexOf(t)}"]`);
  /** Abre un menú con Alt+letra y hace la opción con ese texto (flechas y Enter, como una persona). */
  const elegir = async (nombreMenu, texto) => {
    const letra = nombreMenu[0].toLowerCase();
    await tecla(letra, `Key${letra.toUpperCase()}`, letra.toUpperCase().charCodeAt(0), ALT);
    for (let i = 0; i < 20; i++) {
      const m = await menu();
      if (m.foco === texto) {
        await enter();
        await esperar(60);
        return true;
      }
      await flecha("ArrowDown");
    }
    await p.esc();
    return false;
  };
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const comp = () => p.evaluar("JSON.stringify(bornera.activo().documento.hojas[bornera.hojas?.activa ?? 0]?.componentes.map(({ rot, espejado }) => ({ rot, espejado })) ?? [])");
  const cantidad = () => p.evaluar("bornera.activo().documento.hojas[0].componentes.length");
  const seleccion = () => p.evaluar("bornera.editor.seleccion.size");
  const clicBoton = async (nombre) => {
    const c = await p.caja(`header.barra button[aria-label="${nombre}"]`);
    if (!c) throw new Error(`No está el botón «${nombre}».`);
    await p.clic({ x: c.cx, y: c.cy });
    await esperar(60);
  };
  const tamano = async (width, height) => {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await esperar(200);
  };

  // ── 1. Los menús, sin PDF ──
  const titulos = await p.evaluar(`[...document.querySelectorAll('nav.menu-principal [role="menubar"] > .raiz > .titulo')].map((b) => b.textContent.trim())`);
  comprobar("menús: Archivo, Editar, Ver, Insertar, Proyecto, Simulación y Herramientas", JSON.stringify(titulos) === JSON.stringify(MENUS), JSON.stringify(titulos));
  const pdf = await p.evaluar(`[...document.querySelectorAll("header.barra button")].some((b) => /pdf/i.test(b.getAttribute("aria-label") + b.title))`);
  comprobar("la barra no tiene Exportar PDF (ajuste 2)", !pdf);
  const historial0 = await pasos();

  // ── 2. Teclado ──
  await tecla("F10", "F10", 121);
  let m = await menu();
  comprobar("F10 abre Archivo con el foco en Nuevo", m.abierto === "Archivo" && m.foco === "Nuevo", JSON.stringify(m));
  comprobar("Archivo no tiene Exportar PDF", !m.opciones.some((t) => /pdf/i.test(t)), JSON.stringify(m.opciones));
  await flecha("ArrowRight");
  m = await menu();
  comprobar("→ abre Editar; sin selección ni historial andan Pegar, con el foco, y Seleccionar todo (T64)", m.abierto === "Editar" && m.foco === "Pegar" && m.grises.length === 9, JSON.stringify(m));
  await flecha("ArrowDown");
  comprobar("↓ saltea las grises hasta la otra que anda", (await menu()).foco === "Seleccionar todo");
  await flecha("ArrowDown");
  comprobar("↓ en la última da la vuelta, salteando las grises", (await menu()).foco === "Pegar");
  await flecha("ArrowLeft");
  await flecha("ArrowLeft");
  comprobar(`← ← da la vuelta hasta el último (${MENUS.at(-1)})`, (await menu()).abierto === MENUS.at(-1));
  await p.esc();
  m = await menu();
  const focoTrasEsc = await p.evaluar(`document.activeElement === document.body`);
  comprobar("Esc cierra y el foco vuelve adonde estaba", m.abierto === null && focoTrasEsc);

  await altSola();
  m = await menu();
  comprobar("Alt sola abre Archivo con la primera opción", m.abierto === "Archivo" && m.foco === "Nuevo", JSON.stringify(m));
  comprobar("abierto con el teclado: las letras de Alt+letra subrayadas", (await p.evaluar(`document.querySelectorAll("nav.menu-principal .titulo u").length`)) === MENUS.length);
  await altSola();
  comprobar("Alt otra vez lo cierra", (await menu()).abierto === null);
  await tecla("v", "KeyV", 86, ALT);
  comprobar("Alt+V abre Ver", (await menu()).abierto === "Ver");
  await p.esc();

  // Alt+F4 no es del menú: sigue de largo sin preventDefault (en el escritorio cierra la ventana).
  await p.evaluar(`globalThis.__f4 = null; addEventListener("keydown", (e) => { if (e.key === "F4") globalThis.__f4 = e.defaultPrevented; }, { once: false })`);
  await tecla("F4", "F4", 115, ALT);
  comprobar("Alt+F4 llega sin anular (cierra la ventana en el escritorio)", (await p.evaluar("globalThis.__f4")) === false && (await menu()).abierto === null);
  await tecla("F10", "F10", 121);
  await tecla("F4", "F4", 115, ALT);
  comprobar("Alt+F4 con el menú abierto: lo cierra y sigue de largo", (await p.evaluar("globalThis.__f4")) === false && (await menu()).abierto === null);
  comprobar("abrir y cerrar menús no toca el historial", (await pasos()) === historial0);

  // ── 3. Las opciones hacen lo mismo que la tecla ──
  const id = await p.evaluar(`(() => { const { editor, comandos: c } = bornera;
    const cmd = c.colocar(editor.documento, { tipo: "pulsador.na", x: 10, y: 10, rot: 0, espejado: false, etiqueta: "S1", params: {} });
    editor.ejecutar(cmd); return cmd.id; })()`);
  await p.evaluar(`bornera.activo().seleccionarIds([${JSON.stringify(id)}])`);
  await esperar(250); // el panel Propiedades se abre: que el lienzo termine de cambiar de tamaño
  await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const v = bornera.activo().vista;
    v.camara.zoom = 1; v.camara.centrar(12, 12, cv.clientWidth, cv.clientHeight); v.invalidar(); })()`);
  const deshacerApi = () => p.evaluar(`bornera.activo().accion("deshacer")`);
  /** La opción (del menú o de la barra) deja la pieza igual que su tecla: se hace una, se deshace y se hace la otra. */
  const igualQueTecla = async (descripcion, hacerOpcion, [key, code, vk, mods = 0]) => {
    const antes = await comp();
    const hecha = await hacerOpcion();
    const conOpcion = await comp();
    await deshacerApi();
    const deshecha = await comp();
    await tecla(key, code, vk, mods);
    const conTecla = await comp();
    comprobar(`${descripcion}: igual que su tecla`, hecha !== false && conOpcion !== antes && deshecha === antes && conOpcion === conTecla, `${antes} → ${conOpcion} / ${conTecla}`);
  };
  const R = ["r", "KeyR", 82];
  const M = ["m", "KeyM", 77];
  await igualQueTecla("Editar › Girar a la derecha (R)", () => elegir("Editar", "Girar a la derecha"), R);
  await igualQueTecla("Editar › Girar a la izquierda (Mayús+R)", () => elegir("Editar", "Girar a la izquierda"), ["R", "KeyR", 82, 8]);
  await igualQueTecla("Editar › Espejar (M)", () => elegir("Editar", "Espejar"), M);
  await igualQueTecla("barra: Girar a la derecha (R)", () => clicBoton("Girar a la derecha"), R);
  await igualQueTecla("barra: Girar a la izquierda (Mayús+R)", () => clicBoton("Girar a la izquierda"), ["R", "KeyR", 82, 8]);
  await igualQueTecla("barra: Espejar (M)", () => clicBoton("Espejar"), M);
  const antesDeshacer = await comp();
  const n = await pasos();
  await elegir("Editar", "Deshacer");
  const deshecho = await comp();
  comprobar("Editar › Deshacer (Ctrl+Z) vuelve un paso", (await pasos()) === n - 1 && deshecho !== antesDeshacer);
  await elegir("Editar", "Rehacer");
  comprobar("Editar › Rehacer (Ctrl+Y) lo rehace", (await pasos()) === n && (await comp()) === antesDeshacer);
  await clicBoton("Deshacer");
  await clicBoton("Rehacer");
  comprobar("barra: Deshacer y Rehacer", (await pasos()) === n && (await comp()) === antesDeshacer);

  // Esc con el menú abierto no deselecciona (el lienzo no recibe la tecla).
  await tecla("e", "KeyE", 69, ALT);
  await p.esc();
  comprobar("Esc con el menú abierto no deselecciona", (await seleccion()) === 1);

  await elegir("Editar", "Copiar");
  comprobar("Editar › Pegar abre la previa (= Ctrl+V)", (await elegir("Editar", "Pegar")) && (await p.evaluar("!!bornera.editor.pegando")));
  await p.clic(await p.punto(16, 12));
  await esperar(100);
  comprobar("… y al hacer clic queda pegado: 2 componentes", (await cantidad()) === 2, String(await cantidad()));
  await p.esc();
  await p.evaluar(`bornera.activo().seleccionarIds([${JSON.stringify(id)}])`);
  await clicBoton("Borrar");
  comprobar("barra: Borrar (= Supr)", (await cantidad()) === 1 && (await seleccion()) === 0);

  await clicBoton("Cable");
  const cable = () => p.evaluar(`document.querySelector('header.barra button[aria-label="Cable"]').getAttribute("aria-pressed")`);
  comprobar("barra: Cable pone la herramienta (= W) y queda marcado", (await cable()) === "true");
  await elegir("Insertar", "Cable");
  comprobar("Insertar › Cable la saca", (await cable()) === "false");

  // Encuadrar: el menú deja la cámara igual que F.
  const camara = () => p.evaluar(`(() => { const c = bornera.activo().vista.camara; return [c.x, c.y, c.zoom].map((v) => v.toFixed(4)).join(" "); })()`);
  await p.evaluar(`(() => { const v = bornera.activo().vista; v.camara.x += 37; v.camara.zoom = 0.3; v.invalidar(); })()`);
  await tecla(...F);
  const conF = await camara();
  await p.evaluar(`(() => { const v = bornera.activo().vista; v.camara.x -= 50; v.camara.zoom = 2; v.invalidar(); })()`);
  await elegir("Ver", "Encuadrar todo");
  comprobar("Ver › Encuadrar todo = F", (await camara()) === conF, `${await camara()} / ${conF}`);

  const paleta = () => p.evaluar(`!!document.querySelector('aside[aria-label="Paleta de componentes"] input[aria-label="Buscar componente"]')`);
  await elegir("Ver", "Panel Componentes");
  const plegada = !(await paleta());
  await elegir("Ver", "Panel Componentes");
  comprobar("Ver › Panel Componentes la pliega y la vuelve a abrir", plegada && (await paleta()));

  const hojas = () => p.evaluar(`[...document.querySelectorAll('[role="tab"]')].map((t) => (t.getAttribute("aria-selected") === "true" ? "*" : "") + t.textContent.trim()).join(" ")`);
  await elegir("Proyecto", "Hoja nueva");
  comprobar("Proyecto › Hoja nueva", (await hojas()) === "Hoja 1 *Hoja 2", await hojas());
  await elegir("Proyecto", "Hoja anterior");
  comprobar("Proyecto › Hoja anterior (= Ctrl+RePág)", (await hojas()) === "*Hoja 1 Hoja 2", await hojas());
  await tecla("PageDown", "PageDown", 34, CTRL);
  comprobar("Ctrl+AvPág, la del atajo que muestra", (await hojas()) === "Hoja 1 *Hoja 2", await hojas());
  await elegir("Proyecto", "Hoja anterior");

  // ── 4. Simulación ──
  const modo = () => p.evaluar(`document.querySelector(".estado .modo")?.classList.contains("simulando") ? "simular" : "editar"`);
  comprobar("Simulación › Play entra a Simular", (await elegir("Simulación", "Play")) && (await modo()) === "simular");
  await tecla("e", "KeyE", 69, ALT);
  m = await menu();
  comprobar("en Simular, Editar entero gris", m.abierto === "Editar" && m.grises.length === m.opciones.length && m.foco === null, JSON.stringify(m));
  await flecha("ArrowLeft");
  m = await menu();
  comprobar("en Simular: Guardar gris, Exportar no", m.grises.includes("Guardar") && !m.grises.some((t) => t.startsWith("Exportar")), JSON.stringify(m.grises));
  await tecla("F5", "F5", 116);
  comprobar("F5 con el menú abierto: lo cierra y vuelve a Editar", (await menu()).abierto === null && (await modo()) === "editar");
  await tecla("F10", "F10", 121);
  await tecla("F5", "F5", 116);
  comprobar("F5 desde el menú abierto entra a Simular", (await modo()) === "simular");
  comprobar("Simulación › Detener vuelve a Editar", (await elegir("Simulación", "Detener")) && (await modo()) === "editar");

  // ── 5. Mouse ──
  const ed = await titulo("Editar");
  await p.clic({ x: ed.cx, y: ed.cy });
  m = await menu();
  comprobar("clic en Editar lo abre, sin opción marcada", m.abierto === "Editar" && m.foco === null, JSON.stringify(m));
  const ver = await titulo("Ver");
  await p.mouse("mouseMoved", ver.cx, ver.cy);
  await esperar(50);
  comprobar("pasar a Ver lo abre", (await menu()).abierto === "Ver");
  const lienzo = await p.caja("canvas[aria-label^=Lienzo]");
  await p.clic({ x: lienzo.x + lienzo.ancho - 40, y: lienzo.y + lienzo.alto - 40 });
  comprobar("clic afuera lo cierra", (await menu()).abierto === null);

  // ── 6. Barra ──
  const barra = () =>
    p.evaluar(`(() => { const b = document.querySelector("header.barra");
      const vis = [...b.querySelectorAll("button")].filter((x) => x.checkVisibility());
      const rs = vis.map((x) => { const r = x.getBoundingClientRect(); return { n: x.getAttribute("aria-label"), x: r.left, d: r.right, y: r.top, a: r.bottom, corte: x.scrollWidth > x.clientWidth + 1 }; });
      const mal = []; if (b.scrollWidth > innerWidth) mal.push("la barra mide " + b.scrollWidth);
      rs.forEach((r, i) => { if (r.x < 0 || r.d > innerWidth || r.y < b.getBoundingClientRect().top || r.a > b.getBoundingClientRect().bottom || r.corte) mal.push(r.n + " cortado");
        for (const o of rs.slice(i + 1)) if (r.x < o.d - 0.5 && o.x < r.d - 0.5) mal.push(r.n + " encima de " + o.n); });
      const grupos = [...b.querySelectorAll(".grupo")].filter((g) => g.checkVisibility());
      const separadores = grupos.filter((g) => parseFloat(getComputedStyle(g).borderLeftWidth) >= 1).length;
      const iconos = [...b.querySelectorAll(".grupo svg")].filter((s) => s.checkVisibility());
      // Lucide da el trazo en unidades de su caja de 24: con absoluteStrokeWidth, 1,8 × 20 / 24 = 1,5 px reales.
      const tam = [...new Set(iconos.map((s) => s.getAttribute("width") + "/" + Math.round((s.getAttribute("stroke-width") * s.getAttribute("width")) / 24 * 100) / 100))];
      const edicion = !!b.querySelector('[aria-label="Edición"]')?.checkVisibility();
      const texto = getComputedStyle(b.querySelector(".texto-boton")).display !== "none";
      return { mal, cuantos: rs.length, grupos: grupos.map((g) => g.getAttribute("aria-label")), separadores, tam, edicion, texto, alto: b.getBoundingClientRect().height }; })()`);
  for (const [ancho, alto] of [
    [1200, 700],
    [1024, 600],
    [800, 480],
  ]) {
    await tamano(ancho, alto);
    const b = await barra();
    const que = `${ancho}×${alto}`;
    comprobar(`${que}: ningún botón cortado ni encimado (${b.cuantos})`, b.mal.length === 0, JSON.stringify(b.mal));
    comprobar(`${que}: grupos separados por una línea (${b.grupos.join(", ")})`, b.separadores === b.grupos.length - 1 && b.grupos[0] === "Archivo", `${b.separadores} de ${b.grupos.length}`);
    comprobar(`${que}: íconos de 20 px con trazo de 1,5`, JSON.stringify(b.tam) === JSON.stringify(["20/1.5"]), JSON.stringify(b.tam));
    comprobar(`${que}: Edición ${ancho >= 900 ? "a la vista" : "oculta (queda en el menú)"}`, b.edicion === ancho >= 900);
    comprobar(`${que}: Simular ${ancho >= 1100 ? "con texto" : "solo con el ícono"}`, b.texto === ancho >= 1100);
    comprobar(`${que}: barra de 34 px`, b.alto === 34, String(b.alto));
    const lz = await p.caja("canvas[aria-label^=Lienzo]");
    info(`${que}: lienzo ${Math.round(lz.ancho)} × ${Math.round(lz.alto)}`);
    for (const tema of ["light", "dark"]) {
      await p.tema(tema === "light" ? "claro" : "oscuro"); // I5b2: el claro, por la opción interna
      await tecla("e", "KeyE", 69, ALT);
      await p.captura(`i5b1-${ancho}-${tema}`);
      await p.esc();
    }
  }
  await tamano(1024, 600);
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
