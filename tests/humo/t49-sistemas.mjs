// T49: sistemas por fuente en la app real a 1024×600 (docs/plan-T49.md).
//  1. T1 con el primario en L-N, 2U2 unido a N por un cable y H1 entre 2U1
//     y N: F5 entra sin corto ni avisos y H1 enciende (un cable une los dos
//     sistemas, D-6c-9 B).
//  2. Además, un cable de 2U1 a L: F5 se detiene con «Cortocircuito entre L,
//     T1.2U1, N y T1.2U2» (el segundo cable cierra el lazo, D-T49-1 B).
//  3. Sin unión: H1 entre 2U1 y 2U2 enciende (el secundario solo alimenta) y
//     H2 entre L y 2U1 no.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T49: sistemas por fuente";

const F5 = ["F5", "F5", 116];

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

/** L, N y T1 con el primario en L-N (la geometría del humo de T39). */
const RED = `const l = poner("fuente.fase", -1, -8, "L"); const n = poner("fuente.neutro", 3, -8, "N");
  const t = poner("transformador.monofasico", 0, 0, "T1");
  tender([l, "L"], [t, "1U1"]); tender([n, "N"], [t, "1U2"], [[3, -5], [1, -5]]);`;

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
      bornera.editor.ejecutar(new Borrar([...h.componentes.map((c) => c.id), ...h.cables.map((w) => w.id)])); })()`);
  /** Encendida alguna carga del componente en Simular. */
  const encendido = (id) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null;
      return s.netlist.cargas.some((k, i) => k.comp === "${id}" && s.encendidas[i]); })()`);
  const estadoSim = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null;
      return { detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, enCorto: s.netlist.enCorto.length, sistemas: s.netlist.sistemas }; })()`);
  const simular = async () => {
    await reposo();
    await tecla(F5);
    await esperar(80);
    await reposo();
  };
  const editar = async () => {
    await tecla(F5);
    await esperar(80);
    comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  };

  // ── 1. 2U2 a N: une los sistemas, sin corto ──
  const u = await armar(p, `${RED} const h = poner("senalizacion.lampara", -1, 9, "H1"); const n2 = poner("fuente.neutro", -3, 13, "N");
    const n3 = poner("fuente.neutro", 4, 5, "N");
    tender([t, "2U1"], [h, "X1"]); tender([h, "X2"], [n2, "N"], [[-1, 14]]); tender([t, "2U2"], [n3, "N"], [[1, 6]]);
    return { t, h };`);
  await centrar(p, 2, 0, 3);
  await simular();
  comprobar("F5 entra a Simular con 2U2 unido a N", (await modo()) === "simular", await aviso());
  const e1 = await estadoSim();
  comprobar("sin corto ni avisos, con dos sistemas (la red y T1)", JSON.stringify(e1) === JSON.stringify({ detenida: null, avisos: 0, enCorto: 0, sistemas: ["", "T1"] }), JSON.stringify(e1));
  comprobar("H1 entre 2U1 y N enciende (unidos)", (await encendido(u.h)) === true);
  await p.captura("t49-union");
  await editar();

  // ── 2. Además 2U1 a L: corto de todo el lazo ──
  await armar(p, `const l2 = poner("fuente.fase", -4, 5, "L"); tender([l2, "L"], ["${u.h}", "X1"], [[-4, 7]]);`);
  await simular();
  comprobar("F5 entra a Simular con el segundo cable", (await modo()) === "simular", await aviso());
  const e2 = await estadoSim();
  comprobar("se detiene por corto, con dos redes en corto por cables", e2?.detenida === "corto" && e2.enCorto === 2, JSON.stringify(e2));
  const t2 = await aviso();
  comprobar("la barra dice «Cortocircuito entre L, T1.2U1, N y T1.2U2»", t2.includes("Cortocircuito entre L, T1.2U1, N y T1.2U2"), t2);
  await p.captura("t49-lazo");
  await editar();
  await vaciar();

  // ── 3. Sin unión: el secundario solo alimenta; entre la red y 2U1, no ──
  const s = await armar(p, `${RED} const h1 = poner("senalizacion.lampara", -1, 9, "H1"); const h2 = poner("senalizacion.lampara", -5, 9, "H2");
    const l2 = poner("fuente.fase", -5, 4, "L");
    tender([t, "2U1"], [h1, "X1"]); tender([t, "2U2"], [h1, "X2"], [[1, 13], [-1, 13]]);
    tender([l2, "L"], [h2, "X1"]); tender([h2, "X2"], [h1, "X1"], [[-3, 11], [-3, 7]]);
    return { h1, h2 };`);
  await centrar(p, 2, -2, 3);
  await simular();
  comprobar("F5 entra a Simular sin unión", (await modo()) === "simular", await aviso());
  const e3 = await estadoSim();
  comprobar("sin corto ni avisos", e3?.detenida === null && e3.avisos === 0 && e3.enCorto === 0, JSON.stringify(e3));
  comprobar("H1 entre 2U1 y 2U2 enciende", (await encendido(s.h1)) === true);
  comprobar("H2 entre L y 2U1 no enciende (sistemas distintos)", (await encendido(s.h2)) === false);
  await p.captura("t49-aislados");
  await editar();
  await vaciar();
}
