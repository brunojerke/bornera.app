// T52: el sensor conmuta solo alimentado, en la app real a 1024×600 (docs/plan-T52.md).
// G1 (continua) alimenta a B1 (PNP: BN a L+, BU a M por S2, un pulsador NC);
// BK a la bobina K1 (A2 a M).
//  1. F5 entra sin avisos; B1 encendido (relleno), K1 apagada.
//  2. Un clic en B1 conmuta: K1 entra; B1 accionado, sin marca ni avisos.
//  3. Mantener S2 corta la alimentación de B1: K1 cae, B1 sin accionar y
//     marcado (D-T52-1 B), y la barra dice «B1 no conmuta: sin alimentación».
//  4. Soltar S2: K1 vuelve sin otro clic; B1 accionado y sin marca.
//  5. Otro clic en B1 lo libera: K1 cae, sin marca.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T52: sensor alimentado";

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
  const estadoSim = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null;
      return { detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, pulsados: [...s.pulsados],
        encendidas: s.netlist.cargas.flatMap((k, i) => (s.encendidas[i] ? [k.comp] : [])) }; })()`);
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
  /** Un clic sobre el cuerpo de `id` (busca un punto que la escena le atribuya). */
  const clic = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
  };
  const accionado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.accionado === true`);
  const marcado = (id) => p.evaluar(`bornera.editor.escena.obtener("${id}")?.marcado === true`);
  /** Aprieta sobre el cuerpo de `id` y devuelve el punto, para soltar después. */
  const apretar = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -2; dy <= 2; dy += 0.25) for (let dx = -2; dx <= 2; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
    return q;
  };
  const largar = async (q) => {
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
  };

  const ids = await armar(
    p,
    `const g = poner("fuente.continua", 0, 0, "G1"); const sb = poner("sensor.inductivo", -2, 8, "B1");
    const k = poner("contactor.bobina", -1, 16, "K1"); const s = poner("pulsador.nc", -6, 14, "S2");
    tender([g, "L+"], [sb, "BN"]); tender([sb, "BK"], [k, "A1"]);
    tender([sb, "BU"], [s, "11"], [[-3, 12]]);
    tender([k, "A2"], [g, "M"], [[-1, 20], [3, 20], [3, 4], [1, 4]]);
    tender([s, "12"], [k, "A2"], [[-6, 18]]);
    return { b: sb, k, s };`,
  );
  await centrar(p, 1.6, -1, 10);

  // ── 1. Entrar ──
  await simular();
  comprobar("F5 entra a Simular con G1, B1, K1 y S2", (await modo()) === "simular", await aviso());
  const e1 = await estadoSim();
  comprobar("sin avisos; B1 encendido y K1 apagada", e1?.detenida === null && e1.avisos === 0 && e1.encendidas.includes(ids.b) && !e1.encendidas.includes(ids.k), JSON.stringify(e1));

  // ── 2. Clic en B1: conmuta ──
  await clic(ids.b);
  await reposo();
  const e2 = await estadoSim();
  comprobar("un clic en B1 conmuta: K1 entra, sin avisos", e2?.encendidas.includes(ids.k) && e2.avisos === 0, JSON.stringify(e2));
  comprobar("B1 accionado y sin marca", (await accionado(ids.b)) && !(await marcado(ids.b)));
  await p.captura("t52-alimentado");

  // ── 3. Mantener S2: sin alimentación ──
  const q = await apretar(ids.s);
  await reposo();
  const e3 = await estadoSim();
  comprobar("mantener S2 corta la alimentación: B1 apagado y K1 cae, sin detención", e3?.detenida === null && !e3.encendidas.includes(ids.b) && !e3.encendidas.includes(ids.k), JSON.stringify(e3));
  comprobar("B1 sin accionar y marcado (D-T52-1 B)", !(await accionado(ids.b)) && (await marcado(ids.b)));
  const t3 = await aviso();
  comprobar("la barra dice «B1 no conmuta: sin alimentación»", t3.includes("B1 no conmuta: sin alimentación"), t3);
  await p.captura("t52-sin-alimentacion");

  // ── 4. Soltar S2: vuelve sin otro clic ──
  await largar(q);
  await reposo();
  const e4 = await estadoSim();
  comprobar("al soltar S2, K1 vuelve sin otro clic", e4?.encendidas.includes(ids.k) && e4.encendidas.includes(ids.b) && e4.avisos === 1, JSON.stringify(e4));
  comprobar("B1 accionado y sin marca otra vez", (await accionado(ids.b)) && !(await marcado(ids.b)));

  // ── 5. Otro clic en B1: lo libera ──
  await clic(ids.b);
  await reposo();
  const e5 = await estadoSim();
  comprobar("otro clic en B1 lo libera: K1 cae, sin marca", !e5?.encendidas.includes(ids.k) && !e5.pulsados.includes(ids.b) && !(await marcado(ids.b)), JSON.stringify(e5));
  await editar();
  await vaciar();
}
