// I4a: pestañas de hojas en la app real (docs/plan-I4a.md §2.8), a 1024×600
// y a 800 px, con 10 hojas.
//  1. La tira se ve siempre (con 1 hoja): «Hoja 1» y «+», sin ◀ ▶ ▾.
//  2. «+» hasta 10 hojas: la última a la vista y entera; a 1024 entran las
//     10 (sin ◀ ▶ ▾); el panel derecho no sale de la ventana.
//  3. Ctrl+AvPág y Ctrl+RePág, sin dar la vuelta.
//  4. Renombrar con doble clic: repetido (sin mirar mayúsculas) avisa y sigue
//     editando; Esc deja el nombre; Enter renombra; se deshace.
//  5. Reordenar arrastrando y con «Mover a la derecha»; se deshace.
//  6. Borrar: vacía sin preguntar; con componentes, el diálogo propio (foco en
//     Cancelar, Esc cancela); Ctrl+Z la trae con nombre, lugar y contenido.
//  7. Deshacer y rehacer cambian a la hoja del paso (ajuste 1).
//  8. Cada hoja con su vista (zoom y desplazamiento).
//  9. Simular (desde I4b, todas las hojas): sin «Simulando solo», las
//     pestañas andan y Ctrl+AvPág cambia de hoja con la misma sesión; «+» no.
// 10. A 800 px con 10 hojas: desborde con ◀ ▶ ▾, la activa entera, el panel
//     dentro de la ventana; ◀ corre la tira y la lista ▾ elige.
// 11. Cortar y recuperar con 3 hojas: el mismo documento, en la Hoja 1.

import { isDeepStrictEqual } from "node:util";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "I4a: pestañas de hojas";

const AV_PAG = ["PageDown", "PageDown", 34];
const RE_PAG = ["PageUp", "PageUp", 33];
const ENTER = ["Enter", "Enter", 13];
const Z = ["z", "KeyZ", 90];
const Y = ["y", "KeyY", 89];
const F5 = ["F5", "F5", 116];
const TIRA = '[role="tablist"][aria-label="Hojas"]';
const DIALOGO_BORRAR = '[role="dialog"][aria-labelledby="dialogo-borrar-hoja-titulo"]';
const DIALOGO_RECUPERAR = '[role="dialog"][aria-labelledby="dialogo-recuperar-titulo"]';

export default async function (p, comprobar, { url }) {
  try {
    await probar(p, comprobar, url);
  } finally {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
  }
}

async function probar(p, comprobar, url) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const tamano = async (width, height) => {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await esperar(200);
    await reposo();
  };
  /** Las pestañas: nombre, si es la activa y si se ve entera dentro de la tira. */
  const pestanas = () =>
    p.evaluar(`(() => { const l = document.querySelector('${TIRA}'); const r = l.getBoundingClientRect();
      return [...l.querySelectorAll('[role="tab"]')].map((t) => { const k = t.getBoundingClientRect();
        return { nombre: t.textContent.trim(), activa: t.getAttribute("aria-selected") === "true", entera: k.left >= r.left - 1 && k.right <= r.right + 1, desactivada: t.disabled }; }); })()`);
  const nombres = async () => (await pestanas()).map((t) => t.nombre);
  const activa = async () => (await pestanas()).findIndex((t) => t.activa);
  const controles = () => p.evaluar(`[...document.querySelectorAll(".pestanas .control")].map((b) => b.getAttribute("aria-label"))`);
  const aviso = () => p.evaluar(`document.querySelector(".estado .avisos").textContent.trim()`);
  const pista = () => p.evaluar(`document.querySelector(".estado .pista-herramienta")?.textContent ?? ""`);
  const zoom = () => p.evaluar(`document.querySelector('[aria-label="Zoom actual"]').textContent.trim()`);
  /** El panel derecho y el «+» dentro de la ventana, y nada más ancho que ella. */
  const cabe = () =>
    p.evaluar(`(() => { const w = innerWidth; const centro = document.querySelector(".centro").getBoundingClientRect();
      const mas = document.querySelector('button[aria-label="Agregar una hoja"]').getBoundingClientRect();
      const panel = document.querySelector(".centro").lastElementChild.getBoundingClientRect();
      return centro.right <= w + 0.5 && panel.right <= w + 0.5 && mas.right <= w + 0.5 && mas.width > 0; })()`);
  const cajaPestana = async (i) => {
    const k = await p.evaluar(`(() => { const t = document.querySelectorAll('${TIRA} [role="tab"]')[${i}]; t.scrollIntoView({ inline: "nearest" });
      const r = t.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, ancho: r.width }; })()`);
    return k;
  };
  const clicPestana = async (i) => p.clic(await cajaPestana(i));
  const dobleClicPestana = async (i) => {
    const k = await cajaPestana(i);
    for (const clickCount of [1, 2]) {
      await p.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: k.x, y: k.y, button: "left", buttons: 1, clickCount });
      await p.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: k.x, y: k.y, button: "left", buttons: 0, clickCount });
    }
    await esperar(60);
  };
  const menuPestana = async (i) => {
    const k = await cajaPestana(i);
    await p.cdp("Input.dispatchMouseEvent", { type: "mousePressed", x: k.x, y: k.y, button: "right", buttons: 2, clickCount: 1 });
    await p.cdp("Input.dispatchMouseEvent", { type: "mouseReleased", x: k.x, y: k.y, button: "right", buttons: 0, clickCount: 1 });
    await esperar(60);
  };
  const clicMenu = async (texto) => {
    const k = await p.evaluar(`(() => { const b = [...document.querySelectorAll(".menu-hojas button")].find((x) => x.textContent.trim() === ${JSON.stringify(texto)});
      if (!b || b.disabled) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!k) throw new Error(`No está «${texto}» en el menú (o está desactivado)`);
    await p.clic(k);
  };
  const escribir = (texto) => p.cdp("Input.insertText", { text: texto });
  const campo = () => p.evaluar(`document.querySelector('input[aria-label="Nombre de la hoja"]')?.value ?? null`);
  /** Coloca una bobina en la hoja a la vista con un comando (un paso de deshacer), con la etiqueta que da el editor si no se dice otra. */
  const colocar = (x, etiqueta = null) =>
    p.evaluar(`(async () => { const { buscarSimbolo } = await import("/src/core/symbols/index.ts");
      const { documento: d, comandos: c } = bornera; const ed = d.editor; const def = buscarSimbolo("contactor.bobina");
      const k = c.colocar(d.documento, { tipo: def.tipo, x: ${x}, y: 0, rot: 0, espejado: false, etiqueta: ${JSON.stringify(etiqueta)} ?? ed.etiquetas.alColocar(def), params: {} }, d.indiceActiva);
      ed.ejecutar(k); return k.id; })()`);
  const componentesPorHoja = () => p.evaluar(`bornera.documento.documento.hojas.map((h) => h.componentes.length)`);

  // ── 1. La tira con 1 hoja ──
  await tamano(1024, 600);
  comprobar("la tira de pestañas se ve con 1 hoja: «Hoja 1», activa", isDeepStrictEqual(await nombres(), ["Hoja 1"]) && (await activa()) === 0);
  comprobar("con «+» y sin ◀ ▶ ▾", isDeepStrictEqual(await controles(), ["Agregar una hoja"]));
  comprobar("la tira está debajo del lienzo y mide 24 px", await p.evaluar(`(() => { const t = document.querySelector(".pestanas").getBoundingClientRect(); const l = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect();
    return Math.round(t.height) === 24 && Math.abs(t.top - l.bottom) <= 1; })()`));
  await p.captura("1-una-hoja");

  // ── 2. «+» hasta 10 hojas, a 1024×600 ──
  // «+» va detrás de la última pestaña hasta que no entran: se busca cada vez.
  for (let i = 0; i < 9; i++) {
    const mas = await p.caja('button[aria-label="Agregar una hoja"]');
    await p.clic({ x: mas.cx, y: mas.cy });
  }
  await reposo();
  let t = await pestanas();
  comprobar("10 hojas, «Hoja 1» a «Hoja 10»", isDeepStrictEqual(t.map((x) => x.nombre), Array.from({ length: 10 }, (_, i) => `Hoja ${i + 1}`)));
  comprobar("la última queda a la vista y entera", t[9].activa && t[9].entera);
  comprobar("a 1024 entran las 10 enteras, sin ◀ ▶ ▾", t.every((x) => x.entera) && isDeepStrictEqual(await controles(), ["Agregar una hoja"]));
  comprobar("el panel derecho y «+» quedan dentro de la ventana (1024)", await cabe());
  comprobar("cada pestaña entre 72 y 160 px", t.length === 10 && (await p.evaluar(`[...document.querySelectorAll('${TIRA} [role="tab"]')].every((x) => { const w = x.getBoundingClientRect().width; return w >= 71.5 && w <= 160.5; })`)));
  comprobar("agregar hojas se deshace (9 pasos)", await p.evaluar("bornera.documento.historial.puedeDeshacer"));
  await p.captura("2-diez-hojas-1024");
  await clicPestana(1);

  // ── 3. Ctrl+AvPág y Ctrl+RePág ──
  await tecla(AV_PAG, CTRL);
  await tecla(AV_PAG, CTRL);
  comprobar("Ctrl+AvPág dos veces: Hoja 4", (await activa()) === 3);
  await tecla(RE_PAG, CTRL);
  await tecla(RE_PAG, CTRL);
  await tecla(RE_PAG, CTRL);
  await tecla(RE_PAG, CTRL);
  comprobar("Ctrl+RePág no da la vuelta: se queda en la Hoja 1", (await activa()) === 0);
  await clicPestana(9);
  await tecla(AV_PAG, CTRL);
  comprobar("Ctrl+AvPág en la última no da la vuelta", (await activa()) === 9);

  // ── 4. Renombrar ──
  await clicPestana(2);
  await dobleClicPestana(2);
  comprobar("doble clic abre el campo con el nombre", (await campo()) === "Hoja 3");
  await p.evaluar(`document.querySelector('input[aria-label="Nombre de la hoja"]').select()`);
  await escribir("hoja 1");
  await tecla(ENTER);
  comprobar("un nombre repetido (sin mirar mayúsculas) avisa", (await aviso()) === "Ya hay una hoja «Hoja 1»", await aviso());
  comprobar("y el campo sigue abierto, con lo escrito", (await campo()) === "hoja 1");
  await p.esc();
  comprobar("Esc deja el nombre de antes", (await campo()) === null && (await nombres())[2] === "Hoja 3");
  await dobleClicPestana(2);
  await p.evaluar(`document.querySelector('input[aria-label="Nombre de la hoja"]').select()`);
  await escribir("  Potencia ");
  await tecla(ENTER);
  comprobar("Enter renombra, sin los espacios", (await campo()) === null && (await nombres())[2] === "Potencia");
  await p.captura("4-renombrada");
  await tecla(Z, CTRL);
  comprobar("renombrar se deshace", (await nombres())[2] === "Hoja 3");
  await tecla(Y, CTRL);
  comprobar("y se rehace", (await nombres())[2] === "Potencia");

  // ── 5. Reordenar ──
  await clicPestana(0);
  const a = await cajaPestana(0);
  const b = await cajaPestana(2);
  await p.arrastrar({ x: a.x, y: a.y }, { x: b.x + b.ancho / 2 - 4, y: b.y }, { pasos: 10 });
  comprobar("arrastrar la Hoja 1 detrás de Potencia", isDeepStrictEqual((await nombres()).slice(0, 4), ["Hoja 2", "Potencia", "Hoja 1", "Hoja 4"]), (await nombres()).join(", "));
  comprobar("la movida sigue a la vista", (await pestanas())[2].activa);
  await menuPestana(2);
  await clicMenu("Mover a la derecha");
  comprobar("«Mover a la derecha» en el menú", isDeepStrictEqual((await nombres()).slice(0, 4), ["Hoja 2", "Potencia", "Hoja 4", "Hoja 1"]));
  await tecla(Z, CTRL);
  await tecla(Z, CTRL);
  comprobar("mover se deshace (dos pasos)", isDeepStrictEqual((await nombres()).slice(0, 4), ["Hoja 1", "Hoja 2", "Potencia", "Hoja 4"]));

  // ── 6. Borrar ──
  await menuPestana(3);
  await clicMenu("Borrar");
  comprobar("una hoja vacía se borra sin preguntar", !(await p.evaluar(`!!document.querySelector('${DIALOGO_BORRAR}')`)) && !(await nombres()).includes("Hoja 4"));
  await tecla(Z, CTRL);
  comprobar("y se deshace", (await nombres())[3] === "Hoja 4");
  await clicPestana(2);
  await colocar(0);
  await colocar(10);
  await menuPestana(2);
  await clicMenu("Borrar");
  comprobar("con componentes, el diálogo propio", await p.evaluar(`!!document.querySelector('${DIALOGO_BORRAR}')`));
  const texto = await p.evaluar(`document.querySelector('${DIALOGO_BORRAR}').textContent.replace(/\\s+/g, " ")`);
  comprobar("dice el nombre y cuántos componentes", texto.includes("«Potencia» tiene 2 componentes"), texto);
  comprobar("el foco arranca en Cancelar", (await p.evaluar("document.activeElement?.textContent.trim()")) === "Cancelar");
  await p.captura("6-dialogo-borrar");
  await p.esc();
  comprobar("Esc cancela: la hoja sigue", !(await p.evaluar(`!!document.querySelector('${DIALOGO_BORRAR}')`)) && (await nombres())[2] === "Potencia");
  await menuPestana(2);
  await clicMenu("Borrar");
  await p.evaluar(`[...document.querySelectorAll('${DIALOGO_BORRAR} button')].find((x) => x.textContent.trim() === "Borrar").click()`);
  await esperar(60);
  comprobar("Borrar la saca; queda a la vista la vecina", !(await nombres()).includes("Potencia") && (await activa()) === 2);
  await clicPestana(6);
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z la trae con su nombre y su lugar, a la vista", (await nombres())[2] === "Potencia" && (await activa()) === 2);
  comprobar("y con su contenido", (await componentesPorHoja())[2] === 2);

  // ── 7. Deshacer y rehacer cambian a la hoja del paso ──
  await clicPestana(1);
  await colocar(0);
  await clicPestana(5);
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z en la Hoja 6 deshace en la Hoja 2 y la pone a la vista", (await activa()) === 1 && (await componentesPorHoja())[1] === 0);
  await clicPestana(7);
  await tecla(Y, CTRL);
  comprobar("Ctrl+Y en la Hoja 8 rehace en la Hoja 2 y la pone a la vista", (await activa()) === 1 && (await componentesPorHoja())[1] === 1);

  // ── 8. Vista por hoja ──
  await reposo();
  const acercar = await p.caja('button[aria-label="Acercar"]');
  await p.clic({ x: acercar.cx, y: acercar.cy });
  await p.clic({ x: acercar.cx, y: acercar.cy });
  await reposo();
  const vistaH2 = await p.evaluar(`(() => { const c = bornera.activo().vista.camara; return { x: c.x, y: c.y, zoom: c.zoom }; })()`);
  const zoomH2 = await zoom();
  await clicPestana(3);
  await reposo();
  comprobar("otra hoja con su propia vista", (await zoom()) !== zoomH2, `${zoomH2} y ${await zoom()}`);
  await clicPestana(1);
  await reposo();
  const vuelta = await p.evaluar(`(() => { const c = bornera.activo().vista.camara; return { x: c.x, y: c.y, zoom: c.zoom }; })()`);
  comprobar("al volver, la Hoja 2 tiene su zoom y su desplazamiento", isDeepStrictEqual(vuelta, vistaH2) && (await zoom()) === zoomH2, JSON.stringify(vuelta));
  comprobar("un editor por hoja visitada (D13)", (await p.evaluar("bornera.documento.armados")) <= 10);

  // ── 9. Simular todas las hojas (desde I4b) ──
  await clicPestana(0);
  await colocar(0);
  await clicPestana(1);
  await tecla(F5);
  await esperar(100);
  comprobar("en Simular la barra no dice «Simulando solo» (I4b)", !(await pista()).includes("Simulando solo"), await pista());
  t = await pestanas();
  comprobar("las pestañas andan en Simular (I4b)", !t.some((x) => x.desactivada));
  comprobar("«+» desactivado", await p.evaluar(`document.querySelector('button[aria-label="Agregar una hoja"]').disabled`));
  await p.evaluar("window.__sesionI4b = bornera.documento.simulacion, true");
  await tecla(AV_PAG, CTRL);
  await esperar(60);
  comprobar("Ctrl+AvPág cambia de hoja en Simular (I4b)", (await activa()) === 2);
  comprobar("la misma sesión sigue, en el editor de la hoja que se ve", await p.evaluar("window.__sesionI4b !== null && bornera.documento.simulacion === window.__sesionI4b && bornera.simulacion() === window.__sesionI4b"));
  await tecla(RE_PAG, CTRL);
  await esperar(60);
  comprobar("Ctrl+RePág vuelve a la Hoja 2, en Simular", (await activa()) === 1 && (await p.evaluar("bornera.simulacion() === window.__sesionI4b")));
  await p.captura("9-simular");
  await tecla(F5);
  await esperar(60);
  comprobar("de vuelta en Editar: sin sesión y las pestañas andan", (await p.evaluar("delete window.__sesionI4b, bornera.documento.simulacion === null")) && !(await pestanas()).some((x) => x.desactivada));

  // ── 10. A 800 px con 10 hojas ──
  await tamano(800, 600);
  await clicPestana(9);
  t = await pestanas();
  comprobar("a 800 px: 10 pestañas, la activa entera", t.length === 10 && t[9].activa && t[9].entera);
  comprobar("a 800 px: ◀ ▶ ▾ y «+»", isDeepStrictEqual(await controles(), ["Hojas anteriores", "Hojas siguientes", "Todas las hojas", "Agregar una hoja"]));
  comprobar("a 800 px: el panel derecho y «+» quedan dentro de la ventana", await cabe());
  const sig = await p.caja('button[aria-label="Hojas anteriores"]');
  await p.clic({ x: sig.cx, y: sig.cy });
  await esperar(100);
  comprobar("◀ corre la tira", await p.evaluar(`document.querySelector('${TIRA}').scrollLeft < document.querySelector('${TIRA}').scrollWidth - document.querySelector('${TIRA}').clientWidth - 1`));
  await p.captura("10-diez-hojas-800");
  // La lista ▾ elige la Hoja 2, que queda entera a la vista.
  const lista = await p.caja('button[aria-label="Todas las hojas"]');
  await p.clic({ x: lista.cx, y: lista.cy });
  comprobar("▾ lista las 10 hojas, la activa marcada, dentro de la ventana", await p.evaluar(`(() => { const b = [...document.querySelectorAll('.menu-hojas [role="menuitemradio"]')];
    return b.length === 10 && b[9].getAttribute("aria-checked") === "true" && b.every((x) => { const r = x.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 0.5; }); })()`));
  await p.captura("10-lista");
  await clicMenu("Hoja 2");
  t = await pestanas();
  comprobar("▾ elige la Hoja 2 y queda entera a la vista", t[1].activa && t[1].entera);
  await tamano(1024, 600);

  // ── 11. Cortar y recuperar con 3 hojas ──
  await p.abrir(url);
  await p.esperarA("bornera.recuperacionLista === true && !!bornera.autoguardado", 15000);
  await colocar(0, "K1");
  await p.evaluar("bornera.documento.agregar()");
  await p.evaluar("bornera.documento.renombrar(1, 'Potencia')");
  await colocar(0);
  await p.evaluar("bornera.documento.agregar()");
  await colocar(10);
  await p.evaluar("bornera.documento.elegir(1)");
  // Claves ordenadas: al deserializar, el id de cada componente va primero.
  const FOTO = "JSON.stringify(bornera.documento.documento, (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v)";
  const antes = await p.evaluar(FOTO);
  comprobar("3 hojas con contenido, «K2» y «K3» numeradas por documento", await p.evaluar(`bornera.documento.documento.hojas.flatMap((h) => h.componentes.map((c) => c.etiqueta)).join(",") === "K1,K2,K3"`));
  await p.evaluar("bornera.autoguardado.copiarYa()");
  await p.cortar();
  await p.abrir(url, 1024, 600, { conservarCopias: true });
  await p.esperarA("bornera.recuperacionLista === true && !!bornera.autoguardado", 15000);
  comprobar("al volver ofrece la copia", await p.evaluar(`!!document.querySelector('${DIALOGO_RECUPERAR}')`));
  await p.evaluar(`[...document.querySelectorAll('${DIALOGO_RECUPERAR} button')].find((x) => x.textContent.trim() === "Recuperar").click()`);
  await p.esperarA(`!document.querySelector('${DIALOGO_RECUPERAR}')`, 5000);
  await reposo();
  comprobar("lo recuperado es el mismo documento de 3 hojas", (await p.evaluar(FOTO)) === antes);
  comprobar("las pestañas muestran las 3, en la Hoja 1", isDeepStrictEqual(await nombres(), ["Hoja 1", "Potencia", "Hoja 2"]) && (await activa()) === 0);
  await p.captura("11-recuperado");
}
