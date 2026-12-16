// T55: relés temporizadores en la app real a 1024×600 (docs/plan-T55.md).
//  1. Paleta: las 2 bobinas y los 2 contactos KT en Maniobra; la bobina a la
//     conexión, arrastrada a un lugar libre con K1 en la hoja, entra como KT1
//     (no K2) y con su tiempo («5») en params.
//  2. Circuito armado con comandos: L → S1 (13-14) → KT1 A1 («0,5» s); el 15
//     a L, el 16 a H1 y el 18 a H2 (A2 y X2 a N). F5 entra sin avisos: H1
//     encendida (por el 15-16) y H2 apagada; el contacto sin accionar.
//  3. Mantener S1: KT1 con tensión y contando (T56): H1 sigue encendida, H2
//     apagada y el contacto sin accionar. Desde T57 la app avanza el reloj:
//     0,7 s después venció (H2 encendida, H1 apagada, contacto accionado).
//  4. Soltar: vuelve al reposo en el acto.
//  5. Un segundo 15-16-18 con KT1: dos errores en la cuenta (R2) y F5 no
//     entra: «No se puede simular: otro contacto 15-16-18 ya sigue a KT1…».
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T55: relés temporizadores";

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
    const poner = (tipo, x, y, etiqueta, params = {}) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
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
  /** El estado de la simulación y, con `contacto`, si se dibuja accionado: en la misma llamada (sin carrera con un vencimiento). */
  const estadoSim = (contacto = null) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null; const contacto = ${JSON.stringify(contacto)};
      return { contacto: contacto ? bornera.editor.escena.obtener(contacto)?.accionado === true : null, detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, pulsados: [...s.pulsados],
        tension: s.netlist.bobinas.filter((_, g) => s.tension[g]).map((b) => b.etiqueta),
        encendidas: s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])), tiempo: s.tiempo, vencen: [...s.vencen] }; })()`);
  const accionado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.accionado === true`);

  // ── 1. Paleta ──
  await vaciar();
  for (const nombre of ["Bobina de temporizador a la conexión", "Bobina de temporizador a la desconexión", "Contacto de temporizador a la conexión", "Contacto de temporizador a la desconexión"]) {
    const i = await item(p, nombre);
    comprobar(`la paleta tiene «${nombre}» en Maniobra`, i !== null && i.grupo.includes("Maniobra"), JSON.stringify(i));
  }
  await armar(p, `poner("contactor.bobina", 20, 0, "K1");`);
  const LIBRE = [-40, -20];
  await centrar(p, 1, ...LIBRE);
  await esperar(30);
  const it = await item(p, "Bobina de temporizador a la conexión");
  if (it) {
    const antes = await p.evaluar("bornera.editor.documento.hojas[0].componentes.length");
    await p.arrastrar(it, await p.punto(...LIBRE));
    await esperar(60);
    const c = await p.evaluar(`(() => { const h = bornera.editor.documento.hojas[0].componentes; if (h.length !== ${antes} + 1) return null;
      const c = h[h.length - 1]; return c.tipo === "kt.bobina_conexion" ? { id: c.id, x: c.x, y: c.y, etiqueta: c.etiqueta, params: c.params } : null; })()`);
    comprobar("entra como KT1 con K1 en la hoja (KT no es K + T1)", c?.etiqueta === "KT1", JSON.stringify(c));
    comprobar("con su tiempo en params: «5», como texto", JSON.stringify(c?.params) === JSON.stringify({ tiempo: "5" }), JSON.stringify(c?.params));
    if (c) {
      await p.evaluar(`bornera.editor.seleccionarIds([])`);
      await centrar(p, 3, c.x, c.y);
      await reposo();
      await p.captura("t55-paleta");
    }
  }
  await vaciar();

  // ── 2. Circuito: reposo ──
  const ids = await armar(
    p,
    `const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", -6, -2, "S1");
    const t = poner("kt.bobina_conexion", -6, 6, "KT1", { tiempo: "0,5" }); const kc = poner("kt.conmutado_conexion", 6, 0, "KT1");
    const h1 = poner("senalizacion.lampara", 11, 8, "H1"); const h2 = poner("senalizacion.lampara", 1, 8, "H2");
    const n = poner("fuente.neutro", 0, 16, "N");
    tender([l, "L"], [s, "13"], [[0, -6], [-6, -6]]); tender([l, "L"], [kc, "15"], [[0, -6], [6, -6]]);
    tender([s, "14"], [t, "A1"]);
    tender([kc, "16"], [h1, "X1"], [[7, 4], [11, 4]]); tender([kc, "18"], [h2, "X1"], [[5, 4], [1, 4]]);
    tender([t, "A2"], [n, "N"], [[-6, 14], [0, 14]]); tender([h2, "X2"], [n, "N"], [[1, 14], [0, 14]]); tender([h1, "X2"], [n, "N"], [[11, 14], [0, 14]]);
    return { s, t, c: kc, h1, h2 };`,
  );
  await centrar(p, 1.6, 2, 4);
  await reposo();
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta0 = await p.evaluar("JSON.stringify(bornera.editor.avisos.cuenta)");
  comprobar("el circuito sin errores", JSON.parse(cuenta0).errores === 0, cuenta0);
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular", await aviso());
  const e2 = await estadoSim();
  comprobar("reposo: H1 encendida por el 15-16, H2 apagada, KT1 sin tensión, sin avisos", e2?.detenida === null && e2.avisos === 0 && e2.encendidas.includes(ids.h1) && !e2.encendidas.includes(ids.h2) && e2.tension.length === 0, JSON.stringify(e2));
  comprobar("el 15-16-18 sin accionar", !(await accionado(ids.c)));
  await p.captura("t55-reposo");

  // ── 3. Mantener S1: KT1 con tensión y contando; a los 0,5 s vence (T57) ──
  // El punto sobre S1 más cerca de su centro (lejos de los bornes con cable).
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
    const e3 = await estadoSim(ids.c);
    // Exacto: la cuenta empezó al apretar y desde ahí no corrió ninguna operación.
    comprobar("mantenido: KT1 con tensión y contando 0,5 s (exacto), H1 sigue encendida y H2 apagada", e3?.tension.includes("KT1") && e3.encendidas.includes(ids.h1) && !e3.encendidas.includes(ids.h2) && e3.avisos === 0 && e3.vencen[0] === e3.tiempo + 500, JSON.stringify(e3));
    comprobar("el 15-16-18 sin accionar mientras cuenta (en la misma lectura)", e3?.contacto === false, JSON.stringify(e3));
    await p.captura("t55-contando");
    await esperar(700);
    await reposo();
    const e3b = await estadoSim(ids.c);
    comprobar("0,7 s después venció (T57): H2 encendida, H1 apagada, sin cuenta", e3b?.tension.includes("KT1") && e3b.encendidas.includes(ids.h2) && !e3b.encendidas.includes(ids.h1) && JSON.stringify(e3b.vencen) === "[-1]" && e3b.tiempo >= 500, JSON.stringify(e3b));
    comprobar("el 15-16-18 accionado al vencer (en la misma lectura)", e3b?.contacto === true, JSON.stringify(e3b));

    // ── 4. Soltar: vuelve ──
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
    await reposo();
    const e4 = await estadoSim();
    comprobar("al soltar vuelve: H1 encendida, H2 apagada, KT1 sin tensión", e4?.encendidas.includes(ids.h1) && !e4.encendidas.includes(ids.h2) && e4.tension.length === 0 && e4.pulsados.length === 0, JSON.stringify(e4));
    comprobar("el 15-16-18 sin accionar otra vez", !(await accionado(ids.c)));
  }
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");

  // ── 5. Un segundo 15-16-18 con KT1: error y no simula ──
  await armar(p, `poner("kt.conmutado_conexion", 20, 0, "KT1");`);
  await esperar(40);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta5 = await p.evaluar("JSON.stringify(bornera.editor.avisos.cuenta)");
  comprobar("dos 15-16-18 con KT1: dos errores (R2)", JSON.parse(cuenta5).errores === 2, cuenta5);
  await tecla(F5);
  await esperar(80);
  comprobar(
    "F5 no entra: «No se puede simular: otro contacto 15-16-18 ya sigue a KT1…»",
    (await modo()) === "editar" && (await aviso()) === "No se puede simular: otro contacto 15-16-18 ya sigue a KT1: el temporizador tiene uno solo",
    await aviso(),
  );
  await vaciar();
}
