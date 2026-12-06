// I5d2: etiquetado automático desactivable y «Renumerar todo»
// (docs/plan-I5d.md §5, §6 y §9), en `npm run dev`.
//
// Comprueba:
//  1. Configuración › Edición › «Etiquetado automático»: encendido por
//     defecto; apagarlo se guarda en `bornera.config`.
//  2. Apagado: colocar desde la paleta deja la bobina y el pulsador vacíos
//     (R3 dice «…: escribila en Propiedades», con el contorno de aviso) y la
//     Fase con «L»; Ctrl+D de una rama etiquetada la duplica vacía salvo la
//     Fase. Encendido de nuevo, vuelve a numerar.
//  3. Herramientas › Renumerar todo…: el diálogo dice cuántas cambian;
//     Cancelar (y Esc) no cambian nada; Renumerar es un paso, en las dos
//     hojas, y Ctrl+Z / Ctrl+Y lo deshacen y rehacen exactos. Otra vez:
//     «ya están numeradas». En Simular, gris. Con una bobina repetida, avisa
//     y no abre el diálogo.
//  4. Oscuro y claro, 1024×600 y 800×480: el diálogo entra, sin recortes.
//     Capturas.

import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "I5d2: etiquetado apagado y Renumerar todo";

const info = (texto) => console.log(`  ·   ${texto}`);
const CONFIG = '[role="dialog"][aria-labelledby="dialogo-config-titulo"]';
const RENUMERAR = '[role="dialog"][aria-labelledby="dialogo-renumerar-titulo"]';
const D = ["d", "KeyD", 68];
const Z = ["z", "KeyZ", 90];
const Y = ["y", "KeyY", 89];
const F5 = ["F5", "F5", 116];

export default async function (p, comprobar, { url }) {
  try {
    await probar(p, comprobar, url);
  } finally {
    // Que los demás humos arranquen con la configuración por defecto.
    await p.evaluar(`localStorage.removeItem("bornera.config")`).catch(() => undefined);
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
    await p.abrir(url).catch(() => undefined);
  }
}

async function probar(p, comprobar, url) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const cuadros = (n = 2) => p.evaluar(`new Promise((r) => { let k = ${n}; const f = () => (--k <= 0 ? r(true) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  const guardada = () => p.evaluar(`JSON.parse(localStorage.getItem("bornera.config") ?? "null")`);
  const hojasJSON = () => p.evaluar(`JSON.stringify(bornera.editor.documento.hojas)`);
  const etiquetas = () => p.evaluar(`bornera.editor.documento.hojas.map((h) => h.componentes.map((c) => c.etiqueta))`);
  const pasos = () => p.evaluar(`bornera.editor.historial.hechos.length`);
  const avisoBarra = () => p.evaluar(`document.querySelector("footer.estado .avisos")?.textContent.trim() ?? ""`);
  const abierto = (sel) => p.evaluar(`!!document.querySelector('${sel}')`);
  const colocar = (tipo, x, y, etiqueta) =>
    p.evaluar(`(() => { const { editor, comandos: c } = bornera;
      const cmd = c.colocar(editor.documento, { tipo: "${tipo}", x: ${x}, y: ${y}, rot: 0, espejado: false, etiqueta: ${JSON.stringify(etiqueta)}, params: {} }, editor.documento.hojas.indexOf(editor.hojaEditada));
      editor.ejecutar(cmd); return cmd.id; })()`);
  const camara = async (zoom, gx, gy) => {
    await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const v = bornera.editor.vista;
      v.camara.zoom = ${zoom}; v.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); v.invalidarContenido(); })()`);
    await esperar(60);
  };
  const clicGrilla = async (gx, gy) => {
    const q = await p.punto(gx, gy);
    await p.mouse("mouseMoved", q.x, q.y);
    await esperar(30);
    await p.clic(q);
    await esperar(30);
  };
  /** Clic en un ítem de la paleta (herramienta en modo clic). */
  const elegir = async (texto) => {
    const item = await p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === ${JSON.stringify(texto)});
      if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!item) throw new Error(`No está «${texto}» en la paleta.`);
    await p.clic(item);
    await esperar(30);
  };
  /** Abre el menú `titulo` y devuelve la opción `texto` (centro y si está gris); null si no está. */
  const opcion = async (titulo, texto) => {
    const t = await p.evaluar(`(() => { const e = [...document.querySelectorAll('nav.menu-principal [role="menubar"] .titulo')].find((x) => x.textContent.trim() === ${JSON.stringify(titulo)});
      if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!t) throw new Error(`No está el menú «${titulo}».`);
    await p.clic(t);
    await esperar(60);
    return p.evaluar(`(() => { const o = [...document.querySelectorAll("nav.menu-principal .opcion")].find((e) => e.querySelector(".texto")?.textContent === ${JSON.stringify(texto)});
      if (!o) return null; const r = o.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, gris: o.disabled }; })()`);
  };
  const hacer = async (titulo, texto) => {
    const o = await opcion(titulo, texto);
    if (!o) throw new Error(`No está ${titulo} › ${texto}.`);
    if (o.gris) {
      await p.esc();
      return false;
    }
    await p.clic(o);
    await esperar(60);
    return true;
  };
  const botonDialogo = (sel, texto) => p.evaluar(`[...document.querySelectorAll('${sel} button')].find((b) => b.textContent.trim() === ${JSON.stringify(texto)})?.click() ?? "sin botón"`);
  const filaConfig = (texto) =>
    p.evaluar(`(() => { const l = [...document.querySelectorAll('${CONFIG} label.fila')].find((x) => x.querySelector("span").textContent.trim() === ${JSON.stringify(texto)});
      if (!l) return null; const c = l.querySelector("input"); return { valor: c.checked }; })()`);
  const alternarEtiquetado = async () => {
    await p.tecla(",", "Comma", 188, CTRL);
    await esperar(30);
    await p.evaluar(`[...document.querySelectorAll('${CONFIG} label.fila')].find((x) => x.querySelector("span").textContent.trim() === "Etiquetado automático").querySelector("input").click()`);
    await esperar(30);
    await p.esc();
    await esperar(30);
  };

  await p.evaluar(`localStorage.removeItem("bornera.config")`);
  await p.abrir(url);
  await camara(0.8, 6, 6);

  // ── 1. La opción ──
  await p.tecla(",", "Comma", 188, CTRL);
  await esperar(30);
  const fila = await filaConfig("Etiquetado automático");
  comprobar("1. Configuración › Edición tiene «Etiquetado automático», encendido por defecto", fila?.valor === true, JSON.stringify(fila));
  await p.captura("i5d2-configuracion");
  await p.esc();
  await alternarEtiquetado();
  comprobar("1. apagarlo se guarda en bornera.config", (await guardada())?.etiquetado === false, JSON.stringify(await guardada()));

  // ── 2. Apagado: colocar y duplicar ──
  await elegir("Bobina de contactor");
  await clicGrilla(0, 0);
  await elegir("Pulsador NA");
  await clicGrilla(6, 0);
  await elegir("Fase (L)");
  await clicGrilla(12, 0);
  await p.esc();
  await esperar(30);
  const tras = await p.evaluar(`bornera.editor.documento.hojas[0].componentes.map((c) => [c.tipo, c.etiqueta])`);
  comprobar(
    "2. apagado, colocar desde la paleta: bobina y pulsador vacíos, la Fase con «L»",
    JSON.stringify(tras) === JSON.stringify([["contactor.bobina", ""], ["pulsador.na", ""], ["fuente.fase", "L"]]),
    JSON.stringify(tras),
  );
  const r3 = await p.evaluar(`(() => { const ed = bornera.editor, b = ed.documento.hojas[0].componentes[0];
    return { reglas: ed.avisos.de(b.id).map((a) => a.regla), contorno: ed.escena.obtener(b.id)?.conAviso === true }; })()`);
  const bobinaId = await p.evaluar(`bornera.editor.documento.hojas[0].componentes[0].id`);
  await p.evaluar(`bornera.editor.seleccionarIds([${JSON.stringify(bobinaId)}])`);
  await esperar(150);
  const textoR3 = await p.evaluar(`document.querySelector('aside[aria-label=Propiedades]')?.textContent ?? ""`);
  comprobar(
    "2. la bobina vacía da R3 con contorno de aviso, y Propiedades dice «…: escribila en Propiedades»",
    r3.reglas.includes("R3") && r3.contorno && textoR3.includes("Bobina de contactor sin etiqueta: escribila en Propiedades."),
    JSON.stringify(r3),
  );
  await p.captura("i5d2-apagado-colocar");

  // Una rama etiquetada (S1, K1, su auxiliar, la Fase L), Ctrl+D con el etiquetado apagado.
  const rama = [await colocar("pulsador.na", 0, 12, "S1"), await colocar("contactor.auxiliar_na", 6, 12, "K1"), await colocar("contactor.bobina", 0, 22, "K1"), await colocar("fuente.fase", 12, 12, "L")];
  const antesD = await p.evaluar(`bornera.editor.documento.hojas[0].componentes.length`);
  await p.evaluar(`bornera.editor.seleccionarIds(${JSON.stringify(rama)})`);
  const pasosD = await pasos();
  await tecla(D, CTRL);
  await esperar(60);
  const duplicados = await p.evaluar(`bornera.editor.documento.hojas[0].componentes.slice(${antesD}).map((c) => [c.tipo, c.etiqueta])`);
  comprobar(
    "2. apagado, Ctrl+D de la rama: un paso, todo vacío salvo la Fase",
    (await pasos()) === pasosD + 1 && duplicados.length === 4 && duplicados.every(([t, e]) => (t === "fuente.fase" ? e === "L" : e === "")),
    JSON.stringify(duplicados),
  );
  await p.captura("i5d2-apagado-duplicar");

  await alternarEtiquetado();
  await elegir("Bobina de contactor");
  await clicGrilla(-10, 0);
  await p.esc();
  await esperar(30);
  const ultima = await p.evaluar(`(() => { const c = bornera.editor.documento.hojas[0].componentes.at(-1); return c.tipo + " " + c.etiqueta; })()`);
  comprobar("2. encendido de nuevo, la bobina colocada recibe K2 (el menor libre)", (await guardada())?.etiquetado === true && ultima === "contactor.bobina K2", ultima);

  // ── 3. Renumerar todo, en dos hojas ──
  await p.abrir(url);
  await camara(0.8, 10, 6);
  await colocar("contactor.bobina", 0, 0, "K2");
  await colocar("contactor.bobina", 10, 0, "K1");
  await colocar("pulsador.nc", 20, 0, "S5");
  await colocar("fuente.fase", 30, 0, "L1");
  await colocar("senalizacion.lampara", 40, 0, "");
  comprobar("3. Proyecto › Hoja nueva", await hacer("Proyecto", "Hoja nueva"));
  await esperar(100);
  await colocar("contactor.auxiliar_na", 0, 0, "K1");
  await colocar("contactor.auxiliar_nc", 6, 0, "K2");
  const antes = await hojasJSON();
  const pasosR = await pasos();

  comprobar("3. Herramientas › Renumerar todo… abre el diálogo", await hacer("Herramientas", "Renumerar todo…"));
  const texto = await p.evaluar(`document.querySelector('${RENUMERAR} p')?.textContent.trim() ?? null`);
  comprobar(
    "3. el diálogo dice cuántas cambian: 3 componentes y 2 contactos",
    texto === "Cambian 5 etiquetas: 3 componentes y 2 contactos que los siguen. Fase y Neutro no cambian. Se puede deshacer con Ctrl+Z.",
    String(texto),
  );
  const foco = await p.evaluar(`document.activeElement?.textContent.trim()`);
  comprobar("3. el foco arranca en Cancelar", foco === "Cancelar", String(foco));
  await p.captura("i5d2-renumerar-dialogo");
  await p.esc();
  await esperar(30);
  comprobar("3. Esc cierra sin cambiar nada", !(await abierto(RENUMERAR)) && (await hojasJSON()) === antes && (await pasos()) === pasosR);
  await hacer("Herramientas", "Renumerar todo…");
  await botonDialogo(RENUMERAR, "Cancelar");
  await esperar(30);
  comprobar("3. Cancelar no cambia nada", !(await abierto(RENUMERAR)) && (await hojasJSON()) === antes);

  await hacer("Herramientas", "Renumerar todo…");
  await botonDialogo(RENUMERAR, "Renumerar");
  await esperar(60);
  const despues = await hojasJSON();
  const et = await etiquetas();
  comprobar(
    "3. Renumerar: un paso; K2↔K1 con sus contactos en la otra hoja, el NC a S0, la Fase y la lámpara vacía intactas",
    (await pasos()) === pasosR + 1 && JSON.stringify(et) === JSON.stringify([["K1", "K2", "S0", "L1", ""], ["K2", "K1"]]),
    JSON.stringify(et),
  );
  await p.captura("i5d2-renumerado");
  await tecla(Z, CTRL);
  await esperar(60);
  comprobar("3. Ctrl+Z lo deshace exacto, sin cambiar de hoja", (await hojasJSON()) === antes && (await p.evaluar(`bornera.editor.documento.hojas.indexOf(bornera.editor.hojaEditada)`)) === 1);
  await tecla(Y, CTRL);
  await esperar(60);
  comprobar("3. Ctrl+Y lo rehace exacto", (await hojasJSON()) === despues);

  await hacer("Herramientas", "Renumerar todo…");
  comprobar("3. otra vez: no abre el diálogo y avisa que ya están numeradas", !(await abierto(RENUMERAR)) && (await avisoBarra()) === "Las etiquetas ya están numeradas: no cambia ninguna.", await avisoBarra());

  // En Simular, gris.
  await tecla(F5);
  await esperar(150);
  const enSimular = await opcion("Herramientas", "Renumerar todo…");
  await p.esc();
  comprobar("3. en Simular, Renumerar todo… está gris", enSimular?.gris === true, JSON.stringify(enSimular));
  await tecla(F5);
  await esperar(150);

  // Una bobina repetida: avisa y no abre el diálogo.
  await colocar("contactor.bobina", 20, 10, "K1");
  const conRepetida = await hojasJSON();
  await hacer("Herramientas", "Renumerar todo…");
  comprobar(
    "3. con una bobina repetida: avisa cuál y no cambia nada",
    !(await abierto(RENUMERAR)) && (await avisoBarra()) === "No se renumera: K1 está repetida. Corregila antes." && (await hojasJSON()) === conRepetida,
    await avisoBarra(),
  );

  // ── 4. El diálogo entra, en los dos temas y anchos ──
  for (const tema of ["oscuro", "claro"]) {
    await p.evaluar(`localStorage.setItem("bornera.config", JSON.stringify({ version: 1, tema: "${tema}" }))`);
    for (const [ancho, alto] of [
      [1024, 600],
      [800, 480],
    ]) {
      await p.abrir(url, ancho, alto);
      await colocar("contactor.bobina", 0, 0, "K7");
      await colocar("contactor.auxiliar_na", 6, 0, "K7");
      await cuadros();
      await hacer("Herramientas", "Renumerar todo…");
      await cuadros();
      const mal = await p.evaluar(`(() => { const d = document.querySelector('${RENUMERAR}'); if (!d) return ["sin diálogo"]; const r = d.getBoundingClientRect(), mal = [];
        if (r.left < 0 || r.top < 0 || r.right > innerWidth + 0.5 || r.bottom > innerHeight + 0.5) mal.push("fuera " + JSON.stringify([r.left, r.top, r.right, r.bottom]));
        if (d.scrollWidth > d.clientWidth + 1) mal.push("ancho " + d.scrollWidth + "/" + d.clientWidth);
        for (const e of d.querySelectorAll("h2, p, button")) if (e.scrollWidth > e.clientWidth + 1) mal.push("«" + e.textContent.trim().slice(0, 24) + "»");
        for (const e of d.querySelectorAll("button")) { const q = e.getBoundingClientRect(); if (q.right > r.right + 0.5 || q.bottom > r.bottom + 0.5) mal.push("sale " + e.textContent.trim()); }
        for (const e of d.querySelectorAll("h2, p, button")) if (parseFloat(getComputedStyle(e).fontSize) < 11) mal.push("chico " + e.tagName);
        return mal; })()`);
      comprobar(`4. ${tema} ${ancho}×${alto}: el diálogo entra, sin recortes ni texto bajo 11 px`, mal.length === 0, mal.join(" | "));
      await p.captura(`i5d2-dialogo-${tema}-${ancho}`);
      await p.esc();
      info(`${tema} ${ancho}×${alto}: listo`);
    }
  }
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
