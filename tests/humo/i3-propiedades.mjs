// I3: Propiedades en la app real (docs/plan-I3.md §4), a 1024×600.
//  1. Editar: K1 lista sus contactos (las filas de sus referencias); una
//     bobina sin contactos dice «Sin contactos asociados» (ajuste 3).
//  2. Simular: el clic acciona y selecciona (D8 A). Estado de K1, su
//     contacto, el motor y una protección disparada, en solo lectura.
//  3. En Simular no se edita: campo, giro, espejar, R, M y «Etiquetar los
//     vacíos». Clic en vacío deselecciona (D-I3-2 A).
//  4. Plegado, el clic en Simular no abre el panel (ajuste 2 de la fase) y no
//     se calcula el estado (ajuste 1).
//  5. Una bobina con 8 contactos (ajuste 2): a 1024×600 se ven las 8 líneas,
//     con scroll del panel si hace falta, y el lienzo no cambia de tamaño; a
//     800×480 hace falta el scroll y llega a la última.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "I3: Propiedades (contactos, estado en Simular)";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const R = ["r", "KeyR", 82];
const M = ["m", "KeyM", 77];
const Z = ["z", "KeyZ", 90];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");
const PANEL = "aside[aria-label=Propiedades]";

export default async function (p, comprobar) {
  await p.interceptarSelector();
  try {
    await probar(p, comprobar);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const tamano = async (width, height) => {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await esperar(150);
    await reposo();
  };
  const abrir = async (archivo) => {
    await p.evaluar("bornera.editor.__anterior = true");
    p.elegirArchivo(resolve(CIRCUITOS, archivo));
    await tecla(O, CTRL);
    await p.esperarA("bornera.editor.__anterior !== true", 5000);
    await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
    await reposo();
  };
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  const centrar = async (id, zoom = 1.5) => {
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]"); const c = ed.escena.obtener("${id}");
      ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(c.x, c.y, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
    await reposo();
  };
  /** Clic de verdad sobre el componente `id` (lo centra antes). */
  const clic = async (id) => {
    await centrar(id);
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.escena.obtener("${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === "${id}") return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    await p.clic(await p.punto(g.x, g.y));
    await esperar(60); // el estado se calcula en el cuadro siguiente
  };
  /** Clic de verdad en un lugar vacío del lienzo. */
  const clicVacio = async () => {
    const g = await p.evaluar(`(() => { const k = bornera.activo().escena.caja; return { x: k.x + k.ancho + 20, y: k.y + k.alto + 20 }; })()`);
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
      ed.vista.camara.centrar(${g.x}, ${g.y}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
    await reposo();
    await p.clic(await p.punto(g.x, g.y));
    await esperar(60);
  };
  const seleccion = () => p.evaluar("[...bornera.activo().seleccion].join(',')");
  const abierto = () => p.evaluar(`!document.querySelector("${PANEL}").classList.contains("plegado")`);
  const contactos = () => p.evaluar(`[...document.querySelectorAll("${PANEL} section[aria-label=Contactos] li")].map((e) => e.textContent.trim())`);
  const textoSeccion = (s) => p.evaluar(`document.querySelector("${PANEL} section[aria-label=${s}]")?.textContent.replace(/\\s+/g, " ").trim() ?? null`);
  const estado = () => p.evaluar(`[...document.querySelectorAll("${PANEL} section[aria-label=Estado] .fila")].map((f) => [...f.children].map((c) => c.textContent.trim()).join(": "))`);
  const poner = (tipo, x, y, etiqueta) =>
    p.evaluar(`(() => { const ed = bornera.editor; const k = bornera.comandos.colocar(ed.documento, { tipo: "${tipo}", x: ${x}, y: ${y}, rot: 0, espejado: false, etiqueta: "${etiqueta}", params: {} }); ed.ejecutar(k); return k.id; })()`);

  // ── 1. Editar: contactos de la bobina ──
  await abrir("inversion-potencia.brn");
  const k1 = await idDe("K1", "contactor.bobina");
  const k1na = await p.evaluar(
    `bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === "K1" && x.tipo === "contactor.auxiliar_na")?.id ?? null`,
  );
  const s1 = await idDe("S1", "pulsador.na");
  const m1 = await p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === "M1")?.id ?? null`);
  const f2 = await idDe("F2", "proteccion.termico");
  comprobar("inversion-potencia: K1, su NA, S1, M1 y F2", [k1, k1na, s1, m1, f2].every(Boolean), JSON.stringify([k1, k1na, s1, m1, f2]));
  await clic(k1);
  const esperadas = await p.evaluar(`bornera.editor.referencias.lineas("${k1}").map((l) => l.replace(/ \\(/, " · ("))`);
  const vistas = await contactos();
  comprobar(
    "Editar, K1: el panel se abre y lista sus contactos como las líneas bajo la bobina",
    (await abierto()) && vistas.length > 0 && JSON.stringify(vistas) === JSON.stringify(esperadas),
    JSON.stringify({ vistas, esperadas }),
  );
  comprobar("Editar: sin sección Estado", (await textoSeccion("Estado")) === null);
  const suelta = await poner("contactor.bobina", 300, 300, "K77");
  await p.evaluar(`bornera.editor.seleccionarIds(["${suelta}"])`);
  await esperar(60);
  comprobar("bobina sin contactos: «Sin contactos asociados»", (await textoSeccion("Contactos")) === "Contactos Sin contactos asociados", await textoSeccion("Contactos"));
  await tecla(Z, CTRL);
  await reposo();

  // ── 2. Simular: el clic acciona y selecciona; estado ──
  await p.evaluar(`bornera.editor.seleccionarIds(["${k1}"])`);
  await tecla(F5);
  await esperar(80);
  comprobar("F5: Simular", (await modo()) === "simular");
  comprobar("entrar a Simular conserva la selección (K1) y el panel ya muestra su estado", (await seleccion()) === k1 && JSON.stringify(await estado()) === JSON.stringify(["Bobina: Sin tensión"]), JSON.stringify([await seleccion(), await estado()]));
  await clic(k1);
  comprobar("Simular, clic en K1: queda seleccionada y el panel muestra su estado", (await seleccion()) === k1 && JSON.stringify(await estado()) === JSON.stringify(["Bobina: Sin tensión"]), JSON.stringify([await seleccion(), await estado()]));
  await p.evaluar(`bornera.editor.presionarPulsador("${s1}", true)`); // S1 fijado: K1 entra y M1 gira
  await esperar(60);
  comprobar("S1 fijado: K1 «Con tensión», con el panel abierto (se recalcula en el cuadro)", JSON.stringify(await estado()) === JSON.stringify(["Bobina: Con tensión"]), JSON.stringify(await estado()));
  await clic(k1na);
  comprobar("clic en el NA de K1: accionado y 13-14 cerrado", JSON.stringify(await estado()) === JSON.stringify(["Contacto: Accionado", "13-14: Cerrado"]), JSON.stringify(await estado()));
  await clic(m1);
  const motor = await estado();
  comprobar("clic en M1: gira", motor.length === 1 && /^Motor: Gira \((horario|antihorario)\)$/.test(motor[0]), JSON.stringify(motor));
  await clic(f2);
  comprobar(
    "clic en F2: dispara (acciona) y queda seleccionado; el panel dice «Disparada»",
    (await seleccion()) === f2 && JSON.stringify(await estado()) === JSON.stringify(["Protección: Disparada"]),
    JSON.stringify([await seleccion(), await estado()]),
  );

  // ── 3. En Simular no se edita ──
  await clic(k1);
  const deshabilitados = await p.evaluar(`(() => { const a = document.querySelector("${PANEL}");
    return [a.querySelector("#prop-etiqueta").disabled, ...[...a.querySelectorAll("button[aria-label^=Girar], button[aria-label=Espejar]")].map((b) => b.disabled)]; })()`);
  comprobar("campo, girar y espejar deshabilitados", deshabilitados.length === 4 && deshabilitados.every(Boolean), JSON.stringify(deshabilitados));
  const antes = await p.evaluar(`JSON.stringify(bornera.editor.documento.hojas[0].componentes.find((x) => x.id === "${k1}"))`);
  await tecla(R);
  await tecla(M);
  const despues = await p.evaluar(`JSON.stringify(bornera.editor.documento.hojas[0].componentes.find((x) => x.id === "${k1}"))`);
  comprobar("R y M no cambian K1; sin «modificado»", antes === despues && !(await p.evaluar("bornera.editor.modificado")));
  await clicVacio();
  const vacio = await p.evaluar(`(() => { const a = document.querySelector("${PANEL}"); const b = [...a.querySelectorAll("button")].find((x) => x.textContent.includes("Etiquetar")); return [a.textContent.includes("Nada seleccionado"), b?.disabled ?? null]; })()`);
  comprobar("clic en vacío deselecciona; «Etiquetar los vacíos» deshabilitado", (await seleccion()) === "" && JSON.stringify(vacio) === "[true,true]", JSON.stringify([await seleccion(), vacio]));

  // ── 4. Plegado: no se abre ni se calcula ──
  await p.clic(await p.caja(`${PANEL} button[aria-label="Plegar propiedades"]`).then((k) => ({ x: k.cx, y: k.cy })));
  await esperar(60);
  await p.evaluar(`(() => { const ed = bornera.activo(); globalThis.__estados = 0; const f = ed.estadoSeleccionado.bind(ed); ed.estadoSeleccionado = () => { globalThis.__estados++; return f(); }; })()`);
  await clic(k1);
  await clic(s1);
  comprobar("plegado: el clic selecciona pero no abre el panel (ajuste 2)", !(await abierto()) && (await seleccion()) === s1, JSON.stringify([await abierto(), await seleccion()]));
  comprobar("plegado: el estado no se calcula (ajuste 1)", (await p.evaluar("__estados")) === 0, String(await p.evaluar("__estados")));
  await p.clic(await p.caja(`${PANEL} button[aria-label="Mostrar propiedades"]`).then((k) => ({ x: k.cx, y: k.cy })));
  await esperar(60);
  comprobar("al desplegar se calcula una vez y se ve el estado de S1", (await p.evaluar("__estados")) === 1 && (await estado())[0]?.startsWith("Contacto:"), JSON.stringify([await p.evaluar("__estados"), await estado()]));
  await p.evaluar("delete bornera.activo().estadoSeleccionado");
  await tecla(F5);
  await esperar(80);
  comprobar("F5: Editar", (await modo()) === "editar");

  // ── 5. Una bobina con 8 contactos ──
  const k9 = await poner("contactor.bobina", 400, 400, "K9");
  for (let i = 0; i < 8; i++) await poner(i % 2 === 0 ? "contactor.auxiliar_na" : "contactor.auxiliar_nc", 404 + 4 * i, 400, "K9");
  const lienzo = () => p.evaluar(`(() => { const c = document.querySelector("canvas[aria-label^=Lienzo]"); return [c.clientWidth, c.clientHeight]; })()`);
  const tamLienzo = await lienzo();
  await p.evaluar(`bornera.editor.seleccionarIds(["${k9}"])`);
  await esperar(60);
  const medir = () =>
    p.evaluar(`(() => { const a = document.querySelector("${PANEL}"); const li = [...a.querySelectorAll("section[aria-label=Contactos] li")];
      const antes = { alto: a.clientHeight, total: a.scrollHeight };
      a.scrollTop = a.scrollHeight; const r = a.getBoundingClientRect(); const u = li[li.length - 1]?.getBoundingClientRect();
      const visible = !!u && u.top >= r.top - 0.5 && u.bottom <= r.bottom + 0.5; const s = a.scrollTop; a.scrollTop = 0;
      return { lineas: li.length, ...antes, scroll: s, visible, desborde: getComputedStyle(a).overflowY }; })()`);
  const a1024 = await medir();
  console.log(`  (1024×600: alto del panel ${a1024.alto}, contenido ${a1024.total}, scroll ${a1024.scroll})`);
  comprobar(
    "1024×600, K9 con 8 contactos: 8 líneas, la última a la vista (con scroll si hace falta), panel con overflow auto",
    a1024.lineas === 8 && a1024.visible && a1024.desborde === "auto",
    JSON.stringify(a1024),
  );
  comprobar("1024×600: el lienzo no cambia de tamaño", JSON.stringify(await lienzo()) === JSON.stringify(tamLienzo), JSON.stringify([tamLienzo, await lienzo()]));
  await tamano(800, 480);
  const a800 = await medir();
  comprobar("800×480: el panel desborda, hace scroll y llega a la última línea", a800.total > a800.alto && a800.scroll > 0 && a800.visible, JSON.stringify(a800));
  await tamano(1024, 600);
  await p.captura("i3-ocho-contactos");
}
