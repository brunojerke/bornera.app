// I4b: redes entre hojas en la app real (docs/plan-I4b.md §5 y §9), a 1024×600.
// Hoja 1, el mando: Fase L1 → 95-96 de F2 → S1 → bobina K1 → Neutro N.
// Hoja 2: Fase L1 → NA de K1 → lámpara H1 → Neutro N, y el relé térmico F2.
//  1. Referencias (D15 A): bajo K1, «NA 13-14 (2: 0, 8)», también en el
//     panel; el panel del NA muestra su bobina, «(1: 0, 24)» (D-I4b-3 A).
//  2. Mover el NA en la hoja 2 cambia la lista de la hoja 1; Ctrl+Z la
//     restaura; renombrar la hoja 2 no la cambia.
//  3. Renombrar K1 a K5 en el panel arrastra el NA de la hoja 2 en un paso;
//     la hoja 2 lo muestra al verla; Ctrl+Z vuelve los dos a K1.
//  4. Simular: Mayús+clic en S1 (hoja 1) enciende H1, que se ve encendida en
//     la hoja 2 con la misma sesión. Clic en F2 (hoja 2): se apaga y la
//     pestaña 2 lleva la marca, también vista desde la hoja 1; Detener la saca.
//  5. K1 doble: otra bobina K1 en la hoja 2 da R4 en las dos y no simula
//     («K1 está repetida (hojas 1 y 2)»).

import { CTRL, MAYUS, esperar } from "./cdp.mjs";

export const nombre = "I4b: redes entre hojas";

const AV_PAG = ["PageDown", "PageDown", 34];
const RE_PAG = ["PageUp", "PageUp", 33];
const ENTER = ["Enter", "Enter", 13];
const Z = ["z", "KeyZ", 90];
const F5 = ["F5", "F5", 116];
const TIRA = '[role="tablist"][aria-label="Hojas"]';
const CAMPO = "#prop-etiqueta";
const NOTAS = "#prop-etiqueta-nota";

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const activa = () => p.evaluar("bornera.documento.indiceActiva");
  const pasos = () => p.evaluar("bornera.documento.historial.hechos.length");
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const aviso = () => p.evaluar(`document.querySelector(".estado .avisos").textContent.trim()`);
  /** Las pestañas con la marca de lo disparado. */
  const marcadas = () =>
    p.evaluar(`[...document.querySelectorAll('${TIRA} [role="tab"]')].map((t, i) => t.classList.contains("disparada") ? i : -1).filter((i) => i >= 0)`);
  const hoja = async (i) => {
    for (let n = 0; n < 4 && (await activa()) !== i; n++) await tecla((await activa()) < i ? AV_PAG : RE_PAG, CTRL);
    await esperar(60);
    await reposo();
  };
  /** Coloca en la hoja a la vista, con su editor (un paso de deshacer). */
  const colocar = (tipo, x, y, etiqueta) =>
    p.evaluar(`(() => { const { documento: d, comandos: c } = bornera;
      const k = c.colocar(d.documento, { tipo: "${tipo}", x: ${x}, y: ${y}, rot: 0, espejado: false, etiqueta: ${JSON.stringify(etiqueta)}, params: {} }, d.indiceActiva);
      d.editor.ejecutar(k); return k.id; })()`);
  const cablear = (a, ba, b, bb) =>
    p.evaluar(`(() => { const { documento: d, comandos: c } = bornera;
      d.editor.ejecutar(c.cablear(d.documento, { desde: { tipo: "borne", comp: "${a}", borne: "${ba}" }, hasta: { tipo: "borne", comp: "${b}", borne: "${bb}" }, codos: [] }, d.indiceActiva)); })()`);
  const lineas = (id) => p.evaluar(`JSON.stringify([bornera.activo().referencias.lineas("${id}") ?? null, bornera.activo().escena.obtener("${id}")?.referencias ?? null])`);
  const etiquetaEscena = (id) => p.evaluar(`bornera.activo().escena.obtener("${id}")?.etiqueta ?? null`);
  const etiquetaDoc = (id) => p.evaluar(`bornera.documento.documento.hojas.flatMap((h) => h.componentes).find((c) => c.id === "${id}")?.etiqueta ?? null`);
  const seleccionar = async (id) => {
    await p.evaluar(`bornera.editor.seleccionarIds(["${id}"])`);
    await esperar(120);
  };
  /** Los textos de una sección del panel («Contactos» o «Bobina»): sus filas, o la nota. */
  const seccion = (titulo) =>
    p.evaluar(`(() => { const s = document.querySelector('section[aria-label="${titulo}"]'); if (!s) return null;
      return [...s.querySelectorAll("li, .nota")].map((e) => e.textContent.trim()); })()`);
  const escribirEtiqueta = async (id, texto) => {
    await seleccionar(id);
    await p.esperarA(`!!document.querySelector("${CAMPO}")`, 5000);
    const k = await p.caja(CAMPO);
    await p.clic({ x: k.cx, y: k.cy });
    await p.evaluar(`document.querySelector("${CAMPO}").select()`);
    await p.cdp("Input.insertText", { text: texto });
    await tecla(ENTER);
    await esperar(60);
  };
  const notas = () => p.evaluar(`[...document.querySelectorAll("${NOTAS} .nota")].map((e) => e.textContent.trim())`);
  /** La cámara en el componente `id` de la hoja a la vista. */
  const centrar = async (id, zoom = 1.5) => {
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]"); const c = ed.escena.obtener("${id}");
      ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(c.x, c.y, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
    await reposo();
  };
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.escena.obtener("${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === "${id}") return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return p.punto(g.x, g.y);
  };
  const clic = async (id, mods = 0) => {
    const q = await sobre(id);
    await p.mouse("mouseMoved", q.x, q.y, { mods });
    await p.mouse("mousePressed", q.x, q.y, { mods });
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y, { mods });
    await esperar(30);
  };
  const lampara = (id) =>
    p.evaluar(`(() => { const s = bornera.simulacion(); if (!s) return null; const i = s.sim.netlist.cargas.findIndex((c) => c.comp === "${id}"); return s.sim.encendidas[i]; })()`);
  const bobinaConTension = () =>
    p.evaluar(`(() => { const s = bornera.simulacion(); return s.sim.netlist.bobinas.filter((_, g) => s.sim.tension[g]).map((b) => b.etiqueta); })()`);
  /** Píxeles del color de lo encendido en la caja del componente `id`, en el lienzo. */
  const encendidos = async (id) => {
    const k = await p.evaluar(`(() => { const c = bornera.activo().escena.obtener("${id}"); const a = c.def.tamano.ancho / 2 + 0.5, b = c.def.tamano.alto / 2 + 0.5; return [c.x - a, c.y - b, c.x + a, c.y + b]; })()`);
    const a = await p.punto(k[0], k[1]);
    const b = await p.punto(k[2], k[3]);
    return p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const r = cv.getBoundingClientRect(); const e = cv.width / r.width;
      const x0 = Math.round((${a.x} - r.left) * e), y0 = Math.round((${a.y} - r.top) * e), x1 = Math.round((${b.x} - r.left) * e), y1 = Math.round((${b.y} - r.top) * e);
      const d = cv.getContext("2d").getImageData(x0, y0, x1 - x0, y1 - y0);
      const hex = (i) => "#" + [0, 1, 2].map((j) => d.data[i + j].toString(16).padStart(2, "0")).join("");
      const color = getComputedStyle(document.documentElement).getPropertyValue("--sim-encendida").trim().toLowerCase();
      let n = 0; for (let i = 0; i < d.data.length; i += 4) if (hex(i) === color) n++; return n; })()`);
  };

  // ── Armar las dos hojas ──
  const ids = {
    l1: await colocar("fuente.fase", 0, 0, "L1"),
    f2c: await colocar("termico.contacto_nc", 0, 8, "F2"),
    s1: await colocar("pulsador.na", 0, 16, "S1"),
    k1: await colocar("contactor.bobina", 0, 24, "K1"),
    n: await colocar("fuente.neutro", 0, 32, "N"),
  };
  await cablear(ids.l1, "L", ids.f2c, "95");
  await cablear(ids.f2c, "96", ids.s1, "13");
  await cablear(ids.s1, "14", ids.k1, "A1");
  await cablear(ids.k1, "A2", ids.n, "N");
  const mas = await p.caja('button[aria-label="Agregar una hoja"]');
  await p.clic({ x: mas.cx, y: mas.cy });
  await esperar(60);
  comprobar("«+» agrega la hoja 2 y la pone a la vista", (await activa()) === 1);
  const otros = {
    l1: await colocar("fuente.fase", 0, 0, "L1"),
    na: await colocar("contactor.auxiliar_na", 0, 8, "K1"),
    h1: await colocar("senalizacion.lampara", 0, 16, "H1"),
    n: await colocar("fuente.neutro", 0, 24, "N"),
    f2: await colocar("proteccion.termico", 14, 8, "F2"),
  };
  await cablear(otros.l1, "L", otros.na, "13");
  await cablear(otros.na, "14", otros.h1, "X1");
  await cablear(otros.h1, "X2", otros.n, "N");

  // ── 1. Referencias con la hoja ──
  await hoja(0);
  await centrar(ids.k1);
  const conDos = JSON.stringify([["NA 13-14 (2: 0, 8)"], ["NA 13-14 (2: 0, 8)"]]);
  comprobar("bajo K1 (hoja 1): «NA 13-14 (2: 0, 8)», también en la escena", (await lineas(ids.k1)) === conDos, await lineas(ids.k1));
  await seleccionar(ids.k1);
  comprobar("el panel de K1: Contactos «NA 13-14 · (2: 0, 8)»", JSON.stringify(await seccion("Contactos")) === JSON.stringify(["NA 13-14 · (2: 0, 8)"]), JSON.stringify(await seccion("Contactos")));
  await p.captura("1-referencia-hoja-2");
  await hoja(1);
  await seleccionar(otros.na);
  comprobar("el panel del NA (hoja 2): Bobina «(1: 0, 24)»", JSON.stringify(await seccion("Bobina")) === JSON.stringify(["(1: 0, 24)"]), JSON.stringify(await seccion("Bobina")));
  await seleccionar(otros.h1);
  comprobar("una lámpara no tiene sección Bobina", (await seccion("Bobina")) === null);
  await p.captura("1-panel-contacto");

  // ── 2. Mover, deshacer y renombrar la hoja ──
  await p.evaluar(`(() => { const { documento: d, comandos: c } = bornera; d.editor.ejecutar(new c.Mover(["${otros.na}"], 2, 0)); })()`);
  await hoja(0);
  comprobar("mover el NA en la hoja 2: la hoja 1 lo muestra en (2: 2, 8)", (await lineas(ids.k1)) === JSON.stringify([["NA 13-14 (2: 2, 8)"], ["NA 13-14 (2: 2, 8)"]]), await lineas(ids.k1));
  await tecla(Z, CTRL);
  await esperar(60);
  comprobar("Ctrl+Z salta a la hoja 2 y deshace el movimiento", (await activa()) === 1);
  await hoja(0);
  comprobar("al volver a la hoja 1, la lista de antes", (await lineas(ids.k1)) === conDos, await lineas(ids.k1));
  const r = await p.evaluar(`bornera.documento.renombrar(1, "Potencia")`);
  await esperar(60);
  // Renombrar pone a la vista la hoja renombrada (I4a).
  await hoja(0);
  comprobar("renombrar la hoja 2 a «Potencia» no cambia la referencia", r === null && (await lineas(ids.k1)) === conDos, await lineas(ids.k1));

  // ── 3. Renombrar la bobina con su contacto en otra hoja ──
  const n0 = await pasos();
  await escribirEtiqueta(ids.k1, "K5");
  const nota = await notas();
  comprobar(
    "renombrar K1 a K5 en el panel: el NA de la hoja 2 pasa a K5, en un paso, con «1 contacto pasó a K5.»",
    (await etiquetaDoc(otros.na)) === "K5" && (await pasos()) === n0 + 1 && nota.includes("1 contacto pasó a K5."),
    JSON.stringify({ na: await etiquetaDoc(otros.na), pasos: (await pasos()) - n0, nota }),
  );
  comprobar("la referencia sigue bajo K5", (await lineas(ids.k1)) === conDos, await lineas(ids.k1));
  await p.evaluar(`document.activeElement?.blur()`);
  await hoja(1);
  comprobar("la hoja 2 muestra el NA como K5 al verla", (await etiquetaEscena(otros.na)) === "K5", String(await etiquetaEscena(otros.na)));
  await tecla(Z, CTRL);
  await esperar(60);
  comprobar("Ctrl+Z (desde la hoja 2) salta a la 1 y vuelve los dos a K1", (await activa()) === 0 && (await etiquetaDoc(ids.k1)) === "K1" && (await etiquetaDoc(otros.na)) === "K1");
  await hoja(1);
  comprobar("y la hoja 2 lo muestra como K1", (await etiquetaEscena(otros.na)) === "K1", String(await etiquetaEscena(otros.na)));

  // ── 4. Simular: pulsar en la 1 y ver la 2 ──
  await hoja(0);
  await tecla(F5);
  await esperar(80);
  comprobar("F5 en la hoja 1 entra en Simular", (await modo()) === "simular");
  await centrar(ids.s1);
  await clic(ids.s1, MAYUS);
  await reposo();
  comprobar("Mayús+clic en S1: K1 con tensión y H1 (hoja 2) encendida", JSON.stringify(await bobinaConTension()) === '["K1"]' && (await lampara(otros.h1)) === true);
  await tecla(AV_PAG, CTRL);
  await esperar(60);
  await reposo();
  await centrar(otros.h1);
  comprobar("Ctrl+AvPág: la hoja 2, con la misma sesión", (await activa()) === 1 && (await modo()) === "simular" && (await lampara(otros.h1)) === true);
  const luz = await encendidos(otros.h1);
  comprobar("H1 se ve encendida en la hoja 2 (píxeles del color de lo encendido)", luz > 0, String(luz));
  await p.captura("4-lampara-hoja-2");
  await centrar(otros.f2);
  await clic(otros.f2);
  await reposo();
  comprobar("clic en F2 (hoja 2): dispara, K1 sin tensión y H1 apagada", JSON.stringify(await bobinaConTension()) === "[]" && (await lampara(otros.h1)) === false);
  comprobar("la pestaña 2 lleva la marca", JSON.stringify(await marcadas()) === "[1]", JSON.stringify(await marcadas()));
  await hoja(0);
  comprobar("vista desde la hoja 1, la pestaña 2 sigue con la marca", (await activa()) === 0 && JSON.stringify(await marcadas()) === "[1]", JSON.stringify(await marcadas()));
  await p.captura("4-marca-pestana");
  await tecla(F5);
  await esperar(80);
  comprobar("Detener: Editar y sin marca", (await modo()) === "editar" && JSON.stringify(await marcadas()) === "[]");

  // ── 5. K1 doble ──
  await hoja(1);
  const k1b = await colocar("contactor.bobina", 14, 24, "K1");
  const r4 = (id) => p.evaluar(`bornera.activo().avisos.de("${id}").filter((a) => a.regla === "R4").length`);
  comprobar("otra bobina K1 en la hoja 2: R4", (await r4(k1b)) === 1);
  await tecla(F5);
  await esperar(80);
  comprobar("no simula: «No se puede simular: K1 está repetida (hojas 1 y 2)»", (await modo()) === "editar" && (await aviso()) === "No se puede simular: K1 está repetida (hojas 1 y 2)", await aviso());
  await hoja(0);
  comprobar("al volver a la hoja 1, K1 también con R4", (await r4(ids.k1)) === 1);
  await seleccionar(ids.k1);
  comprobar("y su panel lista el NA de la hoja 2", JSON.stringify(await seccion("Contactos")) === JSON.stringify(["NA 13-14 · (2: 0, 8)"]), JSON.stringify(await seccion("Contactos")));
  await hoja(1);
  await seleccionar(otros.na);
  comprobar("el panel del NA muestra las dos bobinas K1", JSON.stringify(await seccion("Bobina")) === JSON.stringify(["(1: 0, 24)", "(14, 24)"]), JSON.stringify(await seccion("Bobina")));
  await p.captura("5-k1-doble");
}
