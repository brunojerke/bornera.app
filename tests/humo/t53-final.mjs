// T53: final de carrera conmutado en la app real a 1024×600 (docs/plan-T53.md).
//  1. Paleta: «Final de carrera conmutado» en Sensores; arrastrado a un lugar
//     libre entra como S3 (ya están S1, un final NA, y S2, un final NC: comparte
//     su numeración).
//  2. Circuito armado con comandos: L → S5:11; S5:12 a H1 y S5:14 a K1 (A2 y
//     X2 a N). F5 entra sin avisos: H1 encendida (por el NC) y K1 sin tensión;
//     S5 sin accionar.
//  3. Mantener el botón sobre S5: K1 entra y H1 se apaga; S5 accionado.
//  4. Soltar: vuelve al reposo.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T53: final de carrera conmutado";

const F5 = ["F5", "F5", 116];

const item = (p, texto) =>
  p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === ${JSON.stringify(texto)});
    if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect();
    const g = []; for (let d = e.closest("details"); d; d = d.parentElement?.closest("details")) g.unshift(d.querySelector(":scope > summary")?.textContent.trim() ?? "");
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, grupo: g.join(" › ") }; })()`);

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

/** Arma un circuito con los comandos de la app: `poner(tipo, x, y, etiqueta)` y `tender(a, z, codos)` con [comp, borne]. Devuelve los ids. */
const armar = (p, cuerpo) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    ${cuerpo} })()`);

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const vaciar = () =>
    p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); const h = bornera.editor.documento.hojas[0];
      const ids = [...h.componentes.map((c) => c.id), ...h.cables.map((w) => w.id)];
      if (ids.length > 0) bornera.editor.ejecutar(new Borrar(ids)); })()`);
  const estadoSim = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null;
      return { detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, pulsados: [...s.pulsados],
        tension: s.netlist.bobinas.filter((_, g) => s.tension[g]).map((b) => b.etiqueta),
        encendidas: s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])) }; })()`);
  const accionado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.accionado === true`);

  // ── 1. Paleta ──
  await vaciar();
  await armar(p, `poner("mando.final_na", 20, 0, "S1"); poner("mando.final_nc", 30, 0, "S2");`);
  const LIBRE = [-40, -20];
  await centrar(p, 1, ...LIBRE);
  await esperar(30);
  const it = await item(p, "Final de carrera conmutado");
  comprobar("la paleta tiene «Final de carrera conmutado» en Sensores", it !== null && it.grupo.includes("Sensores"), JSON.stringify(it));
  if (it) {
    const antes = await p.evaluar("bornera.editor.documento.hojas[0].componentes.length");
    await p.arrastrar(it, await p.punto(...LIBRE));
    await esperar(60);
    const c = await p.evaluar(`(() => { const h = bornera.editor.documento.hojas[0].componentes; if (h.length !== ${antes} + 1) return null;
      const c = h[h.length - 1]; return c.tipo === "mando.final_conmutado" ? { id: c.id, x: c.x, y: c.y, etiqueta: c.etiqueta } : null; })()`);
    comprobar("entra como S3 (comparte la numeración con los finales NA y NC)", c?.etiqueta === "S3", JSON.stringify(c));
    if (c) {
      await p.evaluar(`bornera.editor.seleccionarIds([])`);
      await centrar(p, 3, c.x, c.y);
      await reposo();
      await p.captura("t53-paleta");
    }
  }
  await vaciar();

  // ── 2. Circuito: reposo ──
  const ids = await armar(
    p,
    `const l = poner("fuente.fase", 0, -6, "L"); const s = poner("mando.final_conmutado", 0, 0, "S5");
    const h = poner("senalizacion.lampara", 5, 8, "H1"); const k = poner("contactor.bobina", -5, 8, "K1");
    const n = poner("fuente.neutro", 0, 16, "N");
    tender([l, "L"], [s, "11"]); tender([s, "12"], [h, "X1"], [[1, 4], [5, 4]]); tender([s, "14"], [k, "A1"], [[-1, 4], [-5, 4]]);
    tender([h, "X2"], [n, "N"], [[5, 14], [0, 14]]); tender([k, "A2"], [n, "N"], [[-5, 14], [0, 14]]);
    return { s, h, k };`,
  );
  await centrar(p, 1.6, 0, 5);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular", await aviso());
  const e2 = await estadoSim();
  comprobar("reposo: H1 encendida por el NC, K1 sin tensión, sin avisos", e2?.detenida === null && e2.avisos === 0 && e2.encendidas.includes(ids.h) && e2.tension.length === 0, JSON.stringify(e2));
  comprobar("S5 sin accionar", !(await accionado(ids.s)));
  await p.captura("t53-reposo");

  // ── 3. Mantener: accionado ──
  const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${ids.s}");
    for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25)
      if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
    return null; })()`);
  comprobar("hay un punto sobre S5", g !== null);
  if (g) {
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
    await reposo();
    const e3 = await estadoSim();
    comprobar("mantenido: K1 entra y H1 se apaga", e3?.tension.includes("K1") && !e3.encendidas.includes(ids.h) && e3.avisos === 0, JSON.stringify(e3));
    comprobar("S5 accionado", await accionado(ids.s));
    await p.captura("t53-accionado");

    // ── 4. Soltar: vuelve ──
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
    await reposo();
    const e4 = await estadoSim();
    comprobar("al soltar vuelve: H1 encendida y K1 sin tensión", e4?.encendidas.includes(ids.h) && e4.tension.length === 0 && e4.pulsados.length === 0, JSON.stringify(e4));
    comprobar("S5 sin accionar otra vez", !(await accionado(ids.s)));
  }
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  await vaciar();
}
