// T50: salidas condicionadas en la app real a 1024×600 (docs/plan-T50.md).
//  1. Trifásica → T2 con el primario en L1, L2 y L3 → M1 en 2U, 2V y 2W: F5
//     entra sin avisos, T2 alimentado (se rellena) y M1 gira horario.
//  2. Sin el cable de 1W: «Falta de fase en T2», T2 sin alimentar y M1 quieto.
//  3. T1 con el primario suelto y H1 en el secundario: H1 no enciende y no hay
//     corto (el secundario no tiene tensión).
//  4. La escena Z del banco (`escenaTrifasica`: 200 celdas, Q → T → T → KM →
//     M) en el motor de la página: entrar y apretar los 200 S1; motores de 0
//     a 200 en horario, sin pasadas. Informa los encolados y las pasadas de
//     cada uno (ajuste 1 de T50).
// Con `-- --capturas=CARPETA` guarda las capturas.

import { escenaTrifasica } from "../../src/editor/bancoSistemas.ts";
import { esperar } from "./cdp.mjs";

export const nombre = "T50: salidas condicionadas";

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
      return { detenida: s.detenida?.tipo ?? null, avisos: s.avisos.length, alimentados: [...s.alimentados], giros: [...s.giros],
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

  // ── 1. Primario en L1, L2 y L3: alimentado, M1 horario ──
  const u = await armar(
    p,
    `const r = poner("fuente.trifasica", 0, -8, ""); const t = poner("transformador.trifasico", 0, 0, "T2");
    const m = poner("motor.trifasico", -1, 9, "M1");
    tender([r, "L1"], [t, "1U"]); tender([r, "L2"], [t, "1V"]); tender([r, "L3"], [t, "1W"]);
    tender([t, "2U"], [m, "U"]); tender([t, "2V"], [m, "V"]); tender([t, "2W"], [m, "W"]);
    return { t, m };`,
  );
  await centrar(p, 2, 0, 1);
  await simular();
  comprobar("F5 entra a Simular con el primario de T2 en L1, L2 y L3", (await modo()) === "simular", await aviso());
  const e1 = await estadoSim();
  comprobar("sin corto ni avisos, T2 alimentado y M1 en horario", JSON.stringify(e1) === JSON.stringify({ detenida: null, avisos: 0, alimentados: [true], giros: [1], encendidas: [] }), JSON.stringify(e1));
  await p.captura("t50-alimentado");
  await editar();

  // ── 2. Sin el cable de 1W: falta de fase en T2 ──
  await p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); const h = bornera.editor.documento.hojas[0];
    const w = h.cables.find((x) => [x.desde, x.hasta].some((e) => e.tipo === "borne" && e.comp === "${u.t}" && e.borne === "1W"));
    bornera.editor.ejecutar(new Borrar([w.id])); })()`);
  await simular();
  comprobar("F5 entra a Simular sin el cable de 1W", (await modo()) === "simular", await aviso());
  const e2 = await estadoSim();
  comprobar("T2 sin alimentar y M1 quieto, sin corto", e2?.detenida === null && e2.alimentados[0] === false && e2.giros[0] === 0, JSON.stringify(e2));
  const t2 = await aviso();
  comprobar("la barra dice «Falta de fase en T2»", t2.includes("Falta de fase en T2"), t2);
  await p.captura("t50-falta");
  await editar();
  await vaciar();

  // ── 3. T1 con el primario suelto: el secundario sin tensión ──
  const s = await armar(
    p,
    `const t = poner("transformador.monofasico", 0, 0, "T1"); const h1 = poner("senalizacion.lampara", -1, 9, "H1");
    tender([t, "2U1"], [h1, "X1"]); tender([t, "2U2"], [h1, "X2"], [[1, 13], [-1, 13]]);
    return { h1 };`,
  );
  await centrar(p, 2, 0, 4);
  await simular();
  comprobar("F5 entra a Simular con el primario de T1 suelto", (await modo()) === "simular", await aviso());
  const e3 = await estadoSim();
  comprobar("H1 no enciende, sin corto ni avisos", e3?.detenida === null && e3.avisos === 0 && !e3.encendidas.includes(s.h1), JSON.stringify(e3));
  await p.captura("t50-sin-primario");
  await editar();
  await vaciar();

  // ── 4. La escena Z en el motor de la página: encolados y pasadas ──
  const z = await p.evaluar(`(async () => { const m = await import("/src/core/sim/motor.ts");
    const { hoja, s1 } = ${JSON.stringify(escenaTrifasica())};
    const uno = (g) => g.filter((x) => x === 1).length;
    const d0 = { ...m.diagnosticoSistemas };
    const e = m.entrarSimulacion(hoja);
    if (!e.ok) return { error: e.errores.map((a) => a.regla).join(", ") };
    const d1 = { ...m.diagnosticoSistemas };
    const c = m.pulsar(e.sim, ...s1);
    const d2 = { ...m.diagnosticoSistemas };
    return { detenida: c.detenida?.tipo ?? null, giros: [uno(e.sim.giros), uno(c.giros)], alimentados: [e.sim.alimentados.filter(Boolean).length, c.alimentados.filter(Boolean).length],
      z1: { encolados: d1.encolados - d0.encolados, pasadas: d1.pasadas - d0.pasadas }, z2: { encolados: d2.encolados - d1.encolados, pasadas: d2.pasadas - d1.pasadas } }; })()`);
  comprobar("Z entra a Simular", z.error === undefined, z.error ?? "");
  comprobar("Z: los 400 T alimentados, motores de 0 a 200 en horario, sin corto", z.detenida === null && z.alimentados.join() === "400,400" && z.giros.join() === "0,200", JSON.stringify(z));
  comprobar("Z: por la cola, sin pasadas (al entrar y con los 200 S1)", z.z1?.pasadas === 0 && z.z2?.pasadas === 0 && z.z1.encolados >= 400, JSON.stringify(z));
  console.log(`  ·   Z1 (entrar): ${z.z1?.encolados} encolados, ${z.z1?.pasadas} pasadas; Z2 (200 S1): ${z.z2?.encolados} encolados, ${z.z2?.pasadas} pasadas`);
}
