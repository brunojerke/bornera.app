// T57: el reloj de Simular en la app real a 1024×600 (docs/plan-T57.md), con
// tiempo real (márgenes amplios: el humo no mide, solo mira el orden).
//  1. Circuito con comandos: L → S1 → KT1 a la conexión de «1» s; el 15 a L,
//     el 16 a H1 y el 18 a H2. F5 y S1 fijado con Mayús+clic: cuenta.
//  2. F6 a los ~0,3 s: Pausa congela (1,5 s reales después, igual: tiempo
//     quieto y sin vencer). El botón Paso se habilita (hay una cuenta).
//  3. F6 otra vez (Play): sigue desde donde quedó; vence ~0,7 s después, no antes.
//  4. F5, F5 y S1 fijado de nuevo: el tiempo arranca en 0. F6 y F8: salta al
//     vencimiento, la barra dice «Paso 1: venció KT1 · Nada espera» y Paso
//     queda gris.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T57: reloj en la app";

const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const F8 = ["F8", "F8", 119];
const MAYUS = 8;

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

const armar = (p) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta, params = {}) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", -6, -2, "S1");
    const t = poner("kt.bobina_conexion", -6, 6, "KT1", { tiempo: "1" }); const kc = poner("kt.conmutado_conexion", 6, 0, "KT1");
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
  const barra = () => p.evaluar(`document.querySelector(".estado .pista-herramienta")?.textContent ?? ""`);
  const paso = () => p.evaluar(`document.querySelector(".modo button.paso").disabled ? "gris" : "sí"`);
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
      return { pausada: s.pausada, encendidas: s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])), tiempo: s.tiempo, vencen: [...s.vencen] }; })()`);
  const accionado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.accionado === true`);

  await vaciar();
  const ids = await armar(p);
  await centrar(p, 1.6, 2, 4);
  await reposo();
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const s1 = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${ids.s}");
    let mejor = null;
    for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25)
      if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id && (mejor === null || Math.hypot(dx, dy) < mejor.d)) mejor = { x: c.x + dx, y: c.y + dy, d: Math.hypot(dx, dy) };
    return mejor; })()`);
  comprobar("hay un punto sobre S1", s1 !== null);
  if (!s1) return;
  const q = await p.punto(s1.x, s1.y);
  /** F5 y Mayús+clic en S1 (lo fija y KT1 cuenta). Devuelve el estado leído entre el apretar y el soltar: ahí no corrió ninguna otra operación. */
  const entrarYFijar = async () => {
    await tecla(F5);
    await esperar(80);
    await reposo();
    await p.mouse("mouseMoved", q.x, q.y, { mods: MAYUS });
    await p.mouse("mousePressed", q.x, q.y, { mods: MAYUS });
    const e = await estadoSim();
    await p.mouse("mouseReleased", q.x, q.y, { mods: MAYUS });
    await esperar(40);
    return e;
  };

  // ── 1. Entrar y fijar S1: cuenta 1 s ──
  const e1 = await entrarYFijar();
  comprobar("F5 entra a Simular", (await modo()) === "simular");
  comprobar("S1 fijado: KT1 cuenta 1 s exacto desde el clic, H2 apagada", e1 !== null && e1.vencen[0] === e1.tiempo + 1000 && !e1.encendidas.includes(ids.h2), JSON.stringify(e1));

  // ── 2. Pausa congela ──
  await esperar(300);
  await tecla(F6);
  await esperar(40);
  const e2 = await estadoSim();
  await esperar(1500);
  await reposo();
  const e2b = await estadoSim();
  comprobar("Pausa: 1,5 s después, el mismo tiempo y sin vencer", e2?.pausada === true && JSON.stringify(e2b) === JSON.stringify(e2) && !e2b.encendidas.includes(ids.h2), JSON.stringify([e2, e2b]));
  comprobar("en Pausa con una cuenta, Paso habilitado", (await paso()) === "sí");
  await p.captura("t57-pausa");

  // ── 3. Play: sigue desde donde quedó ──
  await tecla(F6);
  await esperar(250);
  const e3 = await estadoSim();
  comprobar("Play: 0,25 s después todavía no venció (faltaban ~0,7 s)", e3?.pausada === false && !e3.encendidas.includes(ids.h2), JSON.stringify(e3));
  await esperar(1000);
  await reposo();
  const e3b = await estadoSim();
  comprobar("Play: 1,25 s después venció (H2 encendida, sin cuenta)", e3b?.encendidas.includes(ids.h2) && JSON.stringify(e3b.vencen) === "[-1]", JSON.stringify(e3b));
  comprobar("el 15-16-18 accionado", await accionado(ids.c));

  // ── 4. Salir reinicia; Paso salta al vencimiento ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  const e4 = await entrarYFijar();
  await tecla(F6);
  await esperar(60);
  comprobar("al volver a entrar, el tiempo arranca de 0", e4 !== null && e4.tiempo < 1000 && e4.vencen[0] === e4.tiempo + 1000, JSON.stringify(e4));
  await tecla(F8);
  await esperar(60);
  await reposo();
  const e5 = await estadoSim();
  comprobar("F8 salta al vencimiento: H2 encendida y el tiempo en el vencimiento", e5?.encendidas.includes(ids.h2) && e5.tiempo === e4.vencen[0] && e5.pausada, JSON.stringify([e4, e5]));
  const b5 = await barra();
  comprobar("la barra: «Paso 1: venció KT1 · Nada espera»", b5 === "Paso 1: venció KT1 · Nada espera", b5);
  comprobar("sin cuenta, Paso gris", (await paso()) === "gris");
  await p.captura("t57-paso");
  await tecla(F5);
  await esperar(80);
  await vaciar();
}
