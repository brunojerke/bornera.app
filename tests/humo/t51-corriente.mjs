// T51: corriente (AC/DC) en la app real a 1024×600 (docs/plan-T51.md).
//  1. G1 (continua) → M1 (motor de continua): F5 entra sin avisos y M1
//     enciende (se rellena).
//  2. L1-N → T1 (mono) → M2 (motor de continua): M2 no enciende y la barra
//     dice «M2 es de continua: no anda con alterna».
//  3. L1-N → G2 (conmutada) → B1 (PNP, BN-BU): B1 enciende, sin avisos.
//  4. L1-N → T1 → B2 (PNP): no enciende y avisa; un clic en B2 lo acciona
//     sin conmutar (T52) y repite el aviso (D-T52-3 A).
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T51: corriente";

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

  // ── 1. G1 → M1 (continua): enciende ──
  const a = await armar(
    p,
    `const g = poner("fuente.continua", 0, 0, "G1"); const m = poner("motor.continua", -1, 9, "M1");
    tender([g, "L+"], [m, "A1"]); tender([g, "M"], [m, "A2"], [[1, 13], [-1, 13]]);
    return { m };`,
  );
  await centrar(p, 2, 0, 5);
  await simular();
  comprobar("F5 entra a Simular con G1 y M1", (await modo()) === "simular", await aviso());
  const e1 = await estadoSim();
  comprobar("M1 enciende con continua, sin corto ni avisos", e1?.detenida === null && e1.avisos === 0 && e1.encendidas.includes(a.m), JSON.stringify(e1));
  await p.captura("t51-continua");
  await editar();
  await vaciar();

  // ── 2. L1-N → T1 → M2: no enciende y avisa ──
  const b = await armar(
    p,
    `const l = poner("fuente.fase", -1, -8, "L1"); const n = poner("fuente.neutro", 1, -8, "N");
    const t = poner("transformador.monofasico", 0, 0, "T1"); const m = poner("motor.continua", -1, 9, "M2");
    tender([l, "L"], [t, "1U1"]); tender([n, "N"], [t, "1U2"]);
    tender([t, "2U1"], [m, "A1"]); tender([t, "2U2"], [m, "A2"], [[1, 13], [-1, 13]]);
    return { m };`,
  );
  await centrar(p, 1.6, 0, 2);
  await simular();
  comprobar("F5 entra a Simular con T1 y M2", (await modo()) === "simular", await aviso());
  const e2 = await estadoSim();
  comprobar("M2 no enciende con alterna, sin corto; un aviso", e2?.detenida === null && e2.avisos === 1 && !e2.encendidas.includes(b.m), JSON.stringify(e2));
  const t2 = await aviso();
  comprobar("la barra dice «M2 es de continua: no anda con alterna»", t2.includes("M2 es de continua: no anda con alterna"), t2);
  await p.captura("t51-alterna");
  await editar();
  await vaciar();

  // ── 3. L1-N → G2 (conmutada) → B1 (PNP): enciende ──
  const c = await armar(
    p,
    `const l = poner("fuente.fase", -2, -8, "L1"); const n = poner("fuente.neutro", 0, -8, "N");
    const g = poner("fuente.conmutada", 0, 0, "G2"); const s = poner("sensor.inductivo", 0, 10, "B1");
    tender([l, "L"], [g, "L"]); tender([n, "N"], [g, "N"]);
    tender([g, "+V"], [s, "BN"], [[-1, 5], [1, 5]]); tender([g, "-V"], [s, "BU"], [[1, 3], [3, 3], [3, 14], [-1, 14]]);
    return { s };`,
  );
  await centrar(p, 1.6, 0, 3);
  await simular();
  comprobar("F5 entra a Simular con G2 y B1", (await modo()) === "simular", await aviso());
  const e3 = await estadoSim();
  comprobar("B1 enciende con la conmutada (continua), sin corto ni avisos", e3?.detenida === null && e3.avisos === 0 && e3.encendidas.includes(c.s), JSON.stringify(e3));
  await p.captura("t51-conmutada");
  await editar();
  await vaciar();

  // ── 4. L1-N → T1 → B2 (PNP): no enciende y avisa; el clic no conmuta (T52) ──
  const d = await armar(
    p,
    `const l = poner("fuente.fase", -1, -8, "L1"); const n = poner("fuente.neutro", 1, -8, "N");
    const t = poner("transformador.monofasico", 0, 0, "T1"); const s = poner("sensor.inductivo", 0, 10, "B2");
    tender([l, "L"], [t, "1U1"]); tender([n, "N"], [t, "1U2"]);
    tender([t, "2U1"], [s, "BN"], [[-1, 5], [1, 5]]); tender([t, "2U2"], [s, "BU"], [[1, 4], [3, 4], [3, 14], [-1, 14]]);
    return { s };`,
  );
  await centrar(p, 1.6, 0, 3);
  await simular();
  comprobar("F5 entra a Simular con T1 y B2", (await modo()) === "simular", await aviso());
  const e4 = await estadoSim();
  comprobar("B2 no enciende con alterna; un aviso", e4?.detenida === null && e4.avisos === 1 && !e4.encendidas.includes(d.s), JSON.stringify(e4));
  const t4 = await aviso();
  comprobar("la barra dice «B2 es de continua: no anda con alterna»", t4.includes("B2 es de continua: no anda con alterna"), t4);
  await clic(d.s);
  await reposo();
  const e5 = await estadoSim();
  comprobar("un clic en B2 lo acciona sin conmutar (T52) y repite el aviso de T51", e5?.pulsados.includes(d.s) && e5.avisos === 2, JSON.stringify(e5));
  await p.captura("t51-pnp-alterna");
  await editar();
  await vaciar();
}
