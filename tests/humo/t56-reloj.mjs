// T56: el reloj del motor en la app real a 1024×600 (docs/plan-T56.md). Desde
// T57 la app avanza el reloj: la cuenta de 0,5 s vence en tiempo real.
//  1. Circuito armado con comandos: L → S1 (13-14) → KT1 a la desconexión con
//     tiempo «0,5»; el 15 a L, el 16 a H1 y el 18 a H2 (A2 y X2 a N). F5 entra
//     sin avisos: H1 encendida, reloj en 0 y sin cuenta.
//  2. Mantener S1: el 15-18 en el acto (H2 encendida, contacto accionado), sin cuenta.
//  3. Soltar: sigue en 15-18 y cuenta 0,5 s (vence 500 ms después de soltar);
//     0,7 s reales después vuelve a 15-16 (T57).
//  4. F5 vuelve a Editar: el documento no guarda nada del reloj y el tiempo
//     sigue «0,5». F5 otra vez: el reloj vuelve a 0, sin cuenta, H1 encendida.
//  5. Un tiempo que no vale («abc»): R2 avisa (no es error) y F5 entra igual.
// Los avisos se cuentan contra los del mismo circuito con «0,5» (los cables a mano dan los suyos).
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T56: reloj en el motor";

const F5 = ["F5", "F5", 116];

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

/** Arma el circuito de 1 con los comandos de la app, con el tiempo `tiempo` en la bobina; devuelve los ids. */
const armar = (p, tiempo) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta, params = {}) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", -6, -2, "S1");
    const t = poner("kt.bobina_desconexion", -6, 6, "KT1", { tiempo: ${JSON.stringify(tiempo)} }); const kc = poner("kt.conmutado_desconexion", 6, 0, "KT1");
    const h1 = poner("senalizacion.lampara", 11, 8, "H1"); const h2 = poner("senalizacion.lampara", 1, 8, "H2");
    const n = poner("fuente.neutro", 0, 16, "N");
    tender([l, "L"], [s, "13"], [[0, -6], [-6, -6]]); tender([l, "L"], [kc, "15"], [[0, -6], [6, -6]]);
    tender([s, "14"], [t, "A1"]);
    tender([kc, "16"], [h1, "X1"], [[7, 4], [11, 4]]); tender([kc, "18"], [h2, "X1"], [[5, 4], [1, 4]]);
    tender([t, "A2"], [n, "N"], [[-6, 14], [0, 14]]); tender([h2, "X2"], [n, "N"], [[1, 14], [0, 14]]); tender([h1, "X2"], [n, "N"], [[11, 14], [0, 14]]);
    return { s, t, c: kc, h1, h2 }; })()`);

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
  /** El estado de la simulación y, con `contacto`, si se dibuja accionado: en la misma llamada (sin carrera con un vencimiento). */
  const estadoSim = (contacto = null) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null; const contacto = ${JSON.stringify(contacto)};
      return { contacto: contacto ? bornera.editor.escena.obtener(contacto)?.accionado === true : null, detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, pulsados: [...s.pulsados],
        tension: s.netlist.bobinas.filter((_, g) => s.tension[g]).map((b) => b.etiqueta),
        encendidas: s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])),
        tiempo: s.tiempo, salidas: [...s.salidas], vencen: [...s.vencen] }; })()`);
  const accionado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.accionado === true`);
  const cuenta = async () => JSON.parse(await p.evaluar("JSON.stringify(bornera.editor.avisos.cuenta)"));

  // ── 1. Circuito: reposo ──
  await vaciar();
  const ids = await armar(p, "0,5");
  await centrar(p, 1.6, 2, 4);
  await reposo();
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const c0 = await cuenta();
  comprobar("el circuito sin errores («0,5» vale)", c0.errores === 0, JSON.stringify(c0));
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular", await aviso());
  const e1 = await estadoSim();
  comprobar("reposo: H1 encendida, reloj en 0 y sin cuenta", e1?.detenida === null && e1.encendidas.includes(ids.h1) && !e1.encendidas.includes(ids.h2) && e1.tiempo === 0 && JSON.stringify(e1.vencen) === "[-1]", JSON.stringify(e1));

  // ── 2. Mantener S1: 15-18 en el acto ──
  const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${ids.s}");
    let mejor = null;
    for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25)
      if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id && (mejor === null || Math.hypot(dx, dy) < mejor.d)) mejor = { x: c.x + dx, y: c.y + dy, d: Math.hypot(dx, dy) };
    return mejor; })()`);
  comprobar("hay un punto sobre S1", g !== null);
  if (g) {
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
    await reposo();
    const e2 = await estadoSim();
    comprobar("mantenido: KT1 con tensión, 15-18 en el acto (H2 encendida, H1 apagada), sin cuenta", e2?.tension.includes("KT1") && e2.encendidas.includes(ids.h2) && !e2.encendidas.includes(ids.h1) && JSON.stringify(e2.vencen) === "[-1]" && e2.avisos === 0, JSON.stringify(e2));
    comprobar("el 15-16-18 accionado", await accionado(ids.c));

    // ── 3. Soltar: sigue en 15-18 y cuenta ──
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
    await reposo();
    const e3 = await estadoSim(ids.c);
    comprobar("al soltar: KT1 sin tensión y sigue en 15-18 (H2 encendida), cuenta 500 ms desde que soltó (±2 ms: el soltar de la captura ya corrió el tiempo)", e3?.tension.length === 0 && e3.encendidas.includes(ids.h2) && !e3.encendidas.includes(ids.h1) && e3.vencen.length === 1 && e3.vencen[0] >= e3.tiempo + 498 && e3.vencen[0] <= e3.tiempo + 500, JSON.stringify(e3));
    comprobar("el 15-16-18 sigue accionado (en la misma lectura)", e3?.contacto === true, JSON.stringify(e3));
    await p.captura("t56-contando");
    await esperar(700);
    await reposo();
    const e3b = await estadoSim(ids.c);
    comprobar("0,7 s reales después vuelve a 15-16 (T57): H1 encendida, H2 apagada, sin cuenta", e3b?.encendidas.includes(ids.h1) && !e3b.encendidas.includes(ids.h2) && JSON.stringify(e3b.vencen) === "[-1]" && e3b.tiempo >= e3.tiempo + 500, JSON.stringify(e3b));
    comprobar("el 15-16-18 vuelve sin accionar (en la misma lectura)", e3b?.contacto === false, JSON.stringify(e3b));
  }

  // ── 4. Salir y volver: el reloj no queda en el documento y empieza de cero ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  const doc = await p.evaluar(`JSON.stringify(bornera.editor.documento)`);
  comprobar("el documento no guarda el reloj (ni vencen ni salidas) y el tiempo sigue «0,5»", !/vencen|salidas|vencidos/.test(doc) && JSON.parse(doc).hojas[0].componentes.find((c) => c.id === ids.t)?.params?.tiempo === "0,5");
  await tecla(F5);
  await esperar(80);
  await reposo();
  const e4 = await estadoSim();
  comprobar("F5 otra vez: reloj en 0, sin cuenta, H1 encendida y el contacto sin accionar", e4?.tiempo === 0 && JSON.stringify(e4.vencen) === "[-1]" && e4.encendidas.includes(ids.h1) && !e4.encendidas.includes(ids.h2) && !(await accionado(ids.c)), JSON.stringify(e4));
  await tecla(F5);
  await esperar(80);

  // ── 5. Un tiempo que no vale: R2 avisa y simula ──
  await vaciar();
  await armar(p, "abc");
  await esperar(40);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const c5 = await cuenta();
  comprobar("tiempo «abc»: un aviso más que con «0,5» (R2) y ningún error", c5.errores === 0 && c5.avisos === c0.avisos + 1, JSON.stringify([c0, c5]));
  await tecla(F5);
  await esperar(80);
  comprobar("F5 entra igual (simula con 5 s)", (await modo()) === "simular", await aviso());
  await tecla(F5);
  await esperar(80);
  await vaciar();
}
