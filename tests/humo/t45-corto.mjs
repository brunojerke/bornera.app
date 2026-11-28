// T45: corto con disparo en la app real a 1024×600 (docs/plan-T45.md, ajuste 6).
//  1. tests/circuitos/inversion-corto.brn (la inversión sin enclavamiento): F5;
//     S1 fijado con Mayús, M1 gira.
//  2. S2 fijado: K1 y K2 cerrados, corto entre L1 y L3: «Q1 disparó:
//     cortocircuito entre L1 y L3» en la barra, Q1 abierto con contorno, M1
//     quieto, la simulación sigue (sin «Simulación detenida») y ningún cable
//     en --conflicto (ajuste 2).
//  3. Clic en Q1 con los dos apretados: rearma y vuelve a disparar, con el aviso.
//  4. Sigue: soltar S1 y S2 y apretar S0 apaga K1 y K2; clic en Q1: cerrado,
//     sin aviso nuevo.
//  5. F5 vuelve a Editar: el `.brn` serializado igual, sin cambios sin guardar
//     ni pasos de deshacer nuevos; F5 entra con Q1 cerrado.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar, MAYUS } from "./cdp.mjs";

export const nombre = "T45: corto con disparo";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");
/** `CLASE_CORTO` de la escena (src/render/escenaEditable.ts). */
const CLASE_CORTO = 3;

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
  const modo = () => p.evaluar(`document.querySelector(".modo button.simular").getAttribute("aria-pressed") === "true" ? "simular" : "editar"`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  /** [giro de M1, K1 y K2 con tensión, estado de Q1, Q1 abierto en el dibujo, contorno de Q1, detenida, cables en --conflicto, disparos por corto]. */
  const estado = (ids) =>
    p.evaluar(`(() => { const ses = bornera.simulacion(); const s = ses?.sim; if (!s) return "null"; const ed = bornera.editor;
      const g = s.giros[s.netlist.motores.findIndex((m) => m.comp === "${ids.m1}")];
      const k = ["K1", "K2"].map((e) => s.tension[s.netlist.bobinas.findIndex((b) => b.etiqueta === e)]);
      const conflicto = ed.documento.hojas[0].cables.filter((c) => ed.escena.claseDeCable(c.id) === ${CLASE_CORTO}).length;
      const q = ed.escena.obtener("${ids.q1}");
      return JSON.stringify([g, k, s.protecciones.get("${ids.q1}") ?? null, !(q?.accionado ?? false), q?.marcado ?? false, ses.detenida, conflicto,
        s.avisos.filter((a) => a.tipo === "disparo_corto").length]); })()`);
  /** Un punto de la hoja sobre `id` (el primero que elige el clic). */
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return g;
  };
  const clic = async (id, mods = 0) => {
    const g = await sobre(id);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y, { mods });
    await p.mouse("mousePressed", q.x, q.y, { mods });
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y, { mods });
    await esperar(30);
    await reposo();
  };
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);
  const historial = () => p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.puedeRehacer, bornera.editor.modificado])");

  // ── 1. inversion-corto.brn: S1 fijado, M1 gira ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "inversion-corto.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const ids = {};
  for (const [k, e, t] of [
    ["s0", "S0", "pulsador.nc"],
    ["s1", "S1", "pulsador.na"],
    ["s2", "S2", "pulsador.na"],
    ["q1", "Q1", "proteccion.termomagnetica_tripolar"],
    ["m1", "M1", "motor.trifasico"],
  ])
    ids[k] = await idDe(e, t);
  comprobar("los ids del circuito, sin los NC de enclavamiento", Object.values(ids).every((x) => x !== null) && (await p.evaluar(`bornera.editor.documento.hojas[0].componentes.filter((c) => c.tipo === "contactor.auxiliar_nc").length`)) === 0, JSON.stringify(ids));
  const documento = await brn();
  const deshacer = await historial();

  await centrar(p, 0.35, 36, 26);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra con Q1 cerrado, sin avisos", (await modo()) === "simular" && (await estado(ids)) === "[0,[false,false],null,false,false,false,0,0]", await estado(ids));
  await clic(ids.s1, MAYUS);
  comprobar("S1 fijado: K1 y M1 gira", (await estado(ids)) === "[1,[true,false],null,false,false,false,0,0]", await estado(ids));

  // ── 2. S2 fijado: corto entre L1 y L3, Q1 dispara y sigue ──
  await clic(ids.s2, MAYUS);
  comprobar(
    "S2 fijado: «Q1 disparó: cortocircuito entre L1 y L3», Q1 abierto con contorno, M1 quieto, K1 y K2 siguen, sin detenerse",
    (await aviso()).includes("Q1 disparó: cortocircuito entre L1 y L3") && (await estado(ids)) === "[0,[true,true],\"disparada\",true,true,false,0,1]",
    `${await estado(ids)} «${await aviso()}»`,
  );
  comprobar("ninguna red en --conflicto ni «Cortocircuito entre…» ni «Simulación detenida» (ajuste 2)", !/Cortocircuito entre|detenida/.test(await aviso()), await aviso());
  comprobar("los dos fijados", (await p.evaluar("bornera.simulacion().fijados.length")) === 2);
  await p.captura("q1-disparado");

  // ── 3. Rearmar con los dos apretados: vuelve a disparar ──
  await clic(ids.q1);
  comprobar("clic en Q1 con S1 y S2 apretados: vuelve a disparar, con el aviso", (await aviso()).includes("Q1 disparó: cortocircuito entre L1 y L3") && (await estado(ids)) === "[0,[true,true],\"disparada\",true,true,false,0,2]", `${await estado(ids)} «${await aviso()}»`);

  // ── 4. Sigue: soltar, S0, rearmar sin corto ──
  await clic(ids.s1, MAYUS);
  await clic(ids.s2, MAYUS);
  await clic(ids.s0);
  comprobar("S1 y S2 sueltos y S0: K1 y K2 caen (la simulación siguió)", (await p.evaluar("bornera.simulacion().fijados.length")) === 0 && (await estado(ids)) === "[0,[false,false],\"disparada\",true,true,false,0,2]", await estado(ids));
  await clic(ids.q1);
  comprobar("clic en Q1 sin el corto: cerrado, sin contorno ni disparo nuevo", (await estado(ids)) === "[0,[false,false],null,false,false,false,0,2]" && !(await aviso()).includes("disparó"), `${await estado(ids)} «${await aviso()}»`);

  // ── 5. Salir y volver a entrar ──
  await clic(ids.s1, MAYUS);
  await clic(ids.s2, MAYUS);
  comprobar("otra vez S1 y S2: dispara", (await estado(ids)).startsWith("[0,[true,true],\"disparada\""), await estado(ids));
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  comprobar("el .brn igual: el disparo no se guarda", (await brn()) === documento);
  comprobar("sin cambios sin guardar ni pasos de deshacer nuevos", (await historial()) === deshacer, deshacer);
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 otra vez: Q1 cerrado", (await estado(ids)) === "[0,[false,false],null,false,false,false,0,0]", await estado(ids));
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
}
