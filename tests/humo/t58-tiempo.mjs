// T58: tiempo del KT en Propiedades, en la app real a 1024×600 (docs/plan-T58.md).
//  1. L → S1 → KT1 (a la conexión, «5») → 15-18 → H2. Con la bobina
//     seleccionada, el campo «Tiempo (s)» dice «5»; con el 15-16-18, el mismo
//     valor, sin campo (D-T58-1 A).
//  2. Escribir «0,6» y Enter: un paso, `params.tiempo` = «0.6», el campo
//     muestra «0,6» y el contacto también. Deshacer vuelve a «5»; rehacer, «0,6».
//  3. «abc» con Enter: avisa «Va de 0,1 a 3600 s.» y no hay paso; al salir
//     del campo vuelve a «0,6» (D-T58-2 A).
//  4. F5: el campo queda deshabilitado con «0,6». Mantener S1: la cuenta es
//     de 0,6 s (exacto) y vence a los 0,6 s.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T58: tiempo del KT en Propiedades";

const F5 = ["F5", "F5", 116];
const ENTER = ["Enter", "Enter", 13];
const CAMPO = "#prop-tiempo";

const armar = (p, cuerpo) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta, params = {}) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    ${cuerpo} })()`);

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const pasos = () => p.evaluar("bornera.editor.historial.hechos.length");
  const seleccionar = (ids) => p.evaluar(`bornera.editor.seleccionarIds(${JSON.stringify(ids)})`);
  const tiempo = (id) => p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((c) => c.id === ${JSON.stringify(id)})?.params.tiempo ?? null`);
  const campo = () =>
    p.evaluar(`(() => { const e = document.querySelector("${CAMPO}"); if (!e) return null;
      return { valor: e.value, deshabilitado: e.disabled, error: document.querySelector("${CAMPO} ~ .error")?.textContent.trim() ?? null }; })()`);
  const enContacto = () => p.evaluar(`document.querySelector("#prop-tiempo-contacto")?.textContent.trim() ?? null`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const vaciar = () =>
    p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); const h = bornera.editor.documento.hojas[0];
      const ids = [...h.componentes.map((c) => c.id), ...h.cables.map((w) => w.id)];
      if (ids.length > 0) bornera.editor.ejecutar(new Borrar(ids)); })()`);
  /** Escribe en el campo (con el componente ya seleccionado) y aprieta Enter. */
  const escribir = async (texto) => {
    const k = await p.caja(CAMPO);
    await p.clic({ x: k.cx, y: k.cy });
    await p.evaluar(`document.querySelector("${CAMPO}").select()`);
    await p.cdp("Input.insertText", { text: texto });
    await tecla(ENTER);
    await esperar(60);
  };

  // ── 1. Circuito y panel ──
  await vaciar();
  const ids = await armar(
    p,
    `const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", -6, -2, "S1");
    const t = poner("kt.bobina_conexion", -6, 6, "KT1", { tiempo: "5" }); const kc = poner("kt.conmutado_conexion", 6, 0, "KT1");
    const h2 = poner("senalizacion.lampara", 1, 8, "H2"); const n = poner("fuente.neutro", 0, 16, "N");
    tender([l, "L"], [s, "13"], [[0, -6], [-6, -6]]); tender([l, "L"], [kc, "15"], [[0, -6], [6, -6]]);
    tender([s, "14"], [t, "A1"]); tender([kc, "18"], [h2, "X1"], [[5, 4], [1, 4]]);
    tender([t, "A2"], [n, "N"], [[-6, 14], [0, 14]]); tender([h2, "X2"], [n, "N"], [[1, 14], [0, 14]]);
    return { s, t, c: kc };`,
  );
  await seleccionar([ids.t]);
  await p.esperarA(`!!document.querySelector("${CAMPO}")`, 5000);
  await esperar(100);
  const c1 = await campo();
  comprobar("la bobina: «Tiempo (s)» con «5», editable", c1?.valor === "5" && !c1.deshabilitado, JSON.stringify(c1));
  await seleccionar([ids.c]);
  await esperar(100);
  comprobar("el 15-16-18: el mismo «5», sin campo", (await enContacto()) === "5" && (await campo()) === null, `${await enContacto()}`);

  // ── 2. Cambiar, deshacer, rehacer ──
  await seleccionar([ids.t]);
  await esperar(100);
  const antes = await pasos();
  await escribir("0,6");
  comprobar("«0,6» y Enter: un paso y params.tiempo «0.6»", (await pasos()) === antes + 1 && (await tiempo(ids.t)) === "0.6", `${await pasos()} ${await tiempo(ids.t)}`);
  comprobar("el campo muestra «0,6»", (await campo())?.valor === "0,6", JSON.stringify(await campo()));
  await seleccionar([ids.c]);
  await esperar(100);
  comprobar("el contacto muestra «0,6»", (await enContacto()) === "0,6", `${await enContacto()}`);
  await p.evaluar(`bornera.editor.accion("deshacer")`);
  await esperar(100);
  comprobar("deshacer: «5» en el documento y en el contacto", (await tiempo(ids.t)) === "5" && (await enContacto()) === "5", `${await tiempo(ids.t)} ${await enContacto()}`);
  await p.evaluar(`bornera.editor.accion("rehacer")`);
  await esperar(100);
  comprobar("rehacer: «0,6» otra vez", (await tiempo(ids.t)) === "0.6" && (await enContacto()) === "0,6", `${await tiempo(ids.t)} ${await enContacto()}`);

  // ── 3. Inválido ──
  await seleccionar([ids.t]);
  await esperar(100);
  const antes3 = await pasos();
  await escribir("abc");
  const c3 = await campo();
  comprobar("«abc» y Enter: avisa y no aplica", c3?.error === "Va de 0,1 a 3600 s." && c3.valor === "abc" && (await pasos()) === antes3 && (await tiempo(ids.t)) === "0.6", JSON.stringify(c3));
  await p.captura("t58-invalido");
  await p.evaluar(`document.querySelector("${CAMPO}").blur()`);
  await esperar(60);
  const c3b = await campo();
  comprobar("al salir vuelve a «0,6», sin paso ni error", c3b?.valor === "0,6" && c3b.error === null && (await pasos()) === antes3, JSON.stringify(c3b));

  // ── 4. Simular ──
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular");
  await seleccionar([ids.t]);
  await esperar(100);
  const c4 = await campo();
  comprobar("en Simular el campo queda deshabilitado con «0,6»", c4?.deshabilitado === true && c4.valor === "0,6", JSON.stringify(c4));
  await p.captura("t58-simular");
  await seleccionar([]);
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
    // En una sola lectura, como t55: la cuenta empezó al apretar.
    const e = await p.evaluar(`(() => { const s = bornera.simulacion().sim; return { tiempo: s.tiempo, vencen: [...s.vencen] }; })()`);
    comprobar("mantener S1: cuenta de 0,6 s (exacto)", e.vencen[0] === e.tiempo + 600, JSON.stringify(e));
    await esperar(800);
    const v = await p.evaluar(`(() => { const s = bornera.simulacion().sim; return { tiempo: s.tiempo, vencen: [...s.vencen], accionado: bornera.editor.escena.obtener("${ids.c}")?.accionado === true }; })()`);
    comprobar("0,8 s después venció: 15-18 accionado, sin cuenta", v.accionado && JSON.stringify(v.vencen) === "[-1]" && v.tiempo >= 600, JSON.stringify(v));
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
  }
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  await vaciar();
}
