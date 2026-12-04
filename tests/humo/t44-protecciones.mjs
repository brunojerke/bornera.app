// T44: protecciones a mano en la app real a 1024×600 (docs/plan-T44.md).
//  1. inversion-potencia.brn: F5 y S1, M1 gira. Clic en Q1: abierta, M1
//     quieto, sin aviso; otro clic la cierra y M1 vuelve a girar (K1 sigue).
//  2. Clic en F2 (térmico): «F2 disparó (sobrecarga)» en la barra, K1 cae, M1
//     quieto, contorno en F2 (píxeles) y 95-96 accionado; el clic en 95-96
//     lo rearma y el aviso se borra (ajuste 3).
//  3. Clic en F1 (fusible): «F1 fundido en L1»; otro clic lo repone y el
//     aviso se borra.
//  4. Un diferencial girado 90° y espejado y un fusible 3P girado 270°: el
//     «T» dispara («Q7 disparó (prueba)») y la palanca rearma; el clic en el
//     polo del medio funde ese («F7 fundido en 3-4»).
//  5. F5 vuelve a Editar: el documento igual (el `.brn` serializado, igual),
//     sin cambios sin guardar ni pasos de deshacer nuevos; F5 entra con todo
//     cerrado (D-6b-11).
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T44: protecciones a mano";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

export default async function (p, comprobar) {
  await p.interceptarSelector();
  try {
    await probar(p, comprobar);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  /** [giro de M1, tensión de K1, estado de `id`, fundidos de `id`, con contorno de disparo (I2)]. */
  const estado = (id, m1) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null";
      const g = s.giros[s.netlist.motores.findIndex((m) => m.comp === "${m1}")];
      const k = s.tension[s.netlist.bobinas.findIndex((b) => b.etiqueta === "K1")];
      return JSON.stringify([g, k, s.protecciones.get("${id}") ?? null, [...(s.fundidos.get("${id}") ?? [])].sort(), bornera.editor.disparados.includes("${id}") || null]); })()`);
  /** Un punto de la hoja sobre `id` (el primero que elige el clic). */
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return g;
  };
  /** El punto local (lx, ly) del símbolo `id`, girado y espejado, en la hoja. */
  const local = (id, lx, ly) =>
    p.evaluar(`(async () => { const { transformarPunto } = await import("/src/core/symbols/index.ts");
      const c = bornera.editor.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      const q = transformarPunto(${lx}, ${ly}, { rotacion: c.rot, espejado: c.espejado }); return { x: c.x + q.x, y: c.y + q.y }; })()`);
  const clicEn = async (g) => {
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
    await reposo();
  };
  const clic = async (id) => clicEn(await sobre(id));
  const foto = async (n, [x0, y0, x1, y1]) => {
    await reposo();
    const a = await p.punto(x0, y0);
    const b = await p.punto(x1, y1);
    await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const r = cv.getBoundingClientRect(); const k = cv.width / cv.clientWidth;
      const x = Math.round((${a.x} - r.left) * k), y = Math.round((${a.y} - r.top) * k);
      const w = Math.max(1, Math.round((${b.x - a.x}) * k)), h = Math.max(1, Math.round((${b.y - a.y}) * k));
      (globalThis.__fotos ??= {})["${n}"] = cv.getContext("2d").getImageData(x, y, w, h).data; })()`);
  };
  const distintos = (a, b) =>
    p.evaluar(`(() => { const x = globalThis.__fotos["${a}"], y = globalThis.__fotos["${b}"]; if (x.length !== y.length) return -1; let k = 0;
      for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) k++; return k; })()`);
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);

  // ── 1. inversion-potencia.brn: Q1 abre y cierra ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "inversion-potencia.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const ids = {};
  for (const [k, e, t] of [
    ["s1", "S1", "pulsador.na"],
    ["q1", "Q1", "proteccion.termomagnetica_tripolar"],
    ["f1", "F1", "proteccion.fusible"],
    ["f2", "F2", "proteccion.termico"],
    ["f2c", "F2", "termico.contacto_nc"],
    ["m1", "M1", "motor.trifasico"],
  ])
    ids[k] = await idDe(e, t);
  comprobar("los ids del circuito", Object.values(ids).every((x) => x !== null), JSON.stringify(ids));

  // ── 4 (primero se arma, en Editar): diferencial y fusible 3P girados, a la izquierda ──
  const armados = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, rot, espejado, etiqueta) => { const k = c.colocar(ed.documento, { tipo, x, y, rot, espejado, etiqueta, params: {} }); ed.ejecutar(k); return k.id; };
    return { dif: poner("proteccion.diferencial_bipolar", -40, 0, 90, true, "Q7"), fus: poner("proteccion.fusible_tripolar", -25, 0, 270, false, "F7") }; })()`);
  const documento = await brn();
  const deshacer = await p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.puedeRehacer, bornera.editor.modificado])");

  await centrar(p, 0.35, 36, 26);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra con todo cerrado (D-6b-11)", (await modo()) === "simular" && (await estado(ids.q1, ids.m1)) === "[0,false,null,[],null]", await estado(ids.q1, ids.m1));
  await clic(ids.s1);
  comprobar("S1: M1 gira", (await estado(ids.q1, ids.m1)) === "[1,true,null,[],null]", await estado(ids.q1, ids.m1));
  await clic(ids.q1);
  comprobar("clic en Q1: abierta, M1 quieto, sin contorno ni aviso", (await estado(ids.q1, ids.m1)) === "[0,true,\"abierta\",[],null]" && !/disparó|fundido|Falta de fase/.test(await aviso()), `${await estado(ids.q1, ids.m1)} «${await aviso()}»`);
  await p.captura("q1-abierta");
  await clic(ids.q1);
  comprobar("otro clic: Q1 cerrada y M1 gira de nuevo", (await estado(ids.q1, ids.m1)) === "[1,true,null,[],null]", await estado(ids.q1, ids.m1));

  // ── 2. Térmico F2: dispara por F2 y se rearma por 95-96 ──
  const f2 = await p.evaluar(`(() => { const c = bornera.editor.documento.hojas[0].componentes.find((x) => x.id === "${ids.f2}"); return [c.x - 3.5, c.y - 2.5, c.x + 3.5, c.y + 2.5]; })()`);
  await centrar(p, 3, (f2[0] + f2[2]) / 2, (f2[1] + f2[3]) / 2);
  await foto("f2-cerrado", f2);
  await clic(ids.f2);
  comprobar("clic en F2: «F2 disparó (sobrecarga)», K1 cae, M1 quieto, F2 con contorno", (await aviso()).includes("F2 disparó (sobrecarga)") && (await estado(ids.f2, ids.m1)) === "[0,false,\"disparada\",[],true]", `${await estado(ids.f2, ids.m1)} «${await aviso()}»`);
  await p.esperarA("!bornera.editor.parpadeando", 2000); // I2: termina de parpadear
  await foto("f2-disparado", f2);
  const nc = await distintos("f2-cerrado", "f2-disparado");
  comprobar("el contorno de F2 se ve", nc > 20, `${nc} píxeles`);
  await p.captura("f2-disparado");
  comprobar("95-96 accionado (abierto)", (await p.evaluar(`bornera.editor.escena.obtener("${ids.f2c}")?.accionado ?? null`)) === true);
  await centrar(p, 0.35, 36, 26);
  await clic(ids.f2c);
  comprobar("clic en 95-96: F2 rearmado, sin contorno, el aviso se borra (ajuste 3); K1 no vuelve solo", (await estado(ids.f2, ids.m1)) === "[0,false,null,[],null]" && !(await aviso()).includes("disparó"), `${await estado(ids.f2, ids.m1)} «${await aviso()}»`);

  // ── 3. Fusible F1 (mando) ──
  await clic(ids.f1);
  comprobar("clic en F1: «F1 fundido en L1», con contorno", (await aviso()).includes("F1 fundido en L1") && (await estado(ids.f1, ids.m1)).endsWith(",null,[0],true]"), `${await estado(ids.f1, ids.m1)} «${await aviso()}»`);
  await clic(ids.f1);
  comprobar("otro clic: F1 repuesto y el aviso se borra", (await estado(ids.f1, ids.m1)).endsWith(",null,[],null]") && !(await aviso()).includes("fundido"), `${await estado(ids.f1, ids.m1)} «${await aviso()}»`);

  // ── 4. Diferencial 90° espejado y fusible 3P 270° ──
  await centrar(p, 2, -32, 0);
  await clicEn(await local(armados.dif, -2.5, 0.35));
  comprobar("el «T» del diferencial girado y espejado: «Q7 disparó (prueba)»", (await aviso()).includes("Q7 disparó (prueba)") && (await estado(armados.dif, ids.m1)).endsWith(",\"disparada\",[],true]"), `${await estado(armados.dif, ids.m1)} «${await aviso()}»`);
  await p.captura("q7-disparado");
  await clicEn(await local(armados.dif, 1, -1));
  comprobar("la palanca lo rearma y cierra; el aviso se borra", (await estado(armados.dif, ids.m1)).endsWith(",null,[],null]") && !(await aviso()).includes("Q7"), `${await estado(armados.dif, ids.m1)} «${await aviso()}»`);
  await clicEn(await local(armados.fus, 0.2, 0.6));
  comprobar("el polo del medio del fusible girado: «F7 fundido en 3-4»", (await aviso()).includes("F7 fundido en 3-4") && (await estado(armados.fus, ids.m1)).endsWith(",null,[1],true]"), `${await estado(armados.fus, ids.m1)} «${await aviso()}»`);

  // ── 5. Salir y volver a entrar ──
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  comprobar("el .brn igual: el estado no se guarda", (await brn()) === documento);
  comprobar("sin cambios sin guardar ni pasos de deshacer nuevos", (await p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.puedeRehacer, bornera.editor.modificado])")) === deshacer, deshacer);
  await tecla(F5);
  await esperar(80);
  await reposo();
  const todo = await p.evaluar(`JSON.stringify([bornera.simulacion().sim.protecciones.size, bornera.simulacion().sim.fundidos.size, bornera.editor.escena.obtener("${ids.q1}")?.accionado ?? null])`);
  comprobar("F5 otra vez: todo cerrado", todo === "[0,0,true]", todo);
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
}
