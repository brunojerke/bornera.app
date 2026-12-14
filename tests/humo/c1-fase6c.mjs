// C1 de la fase 6c (docs/plan-C1-fase6c.md): la base `sistemas` de
// `npm run circuito` y el §0 de docs/plan-fase6c.md en la app real a
// 1024×600, sobre tests/circuitos/sistemas.brn (limpia, D-C1-1 B; las fallas
// están en `src/core/circuitos/sistemas.test.ts`, t49, t50, t51 y t52).
//  1. Abre (Ctrl+O) sin errores, con los dos R7 de los bornes sin usar (2N de
//     T2 y PE de G2); `compararRedes` vacío contra `sistemas()`.
//  2. F5: sin avisos, T2 relleno, H1 encendida, K1 caído y M1 quieto.
//  3. Clic en B1: K1 entra y M1 gira horario; otro clic lo suelta.
//  4. Mantener S1 (conmutado): K1 entra y H1 se apaga; soltar vuelve.
//  5. Con B1 accionado, clic en Q1: T2 sin relleno y M1 quieto; otro lo cierra.
//  6. F5 vuelve; el .brn igual.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "C1 de la fase 6c: sistemas.brn y su base";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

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
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  const apretar = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
    await reposo();
    return q;
  };
  const largar = async (q) => {
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
    await reposo();
  };
  const clic = async (id) => largar(await apretar(id));
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);

  // ── 1. Abrir y comparar con la base ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "sistemas.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta = await p.evaluar("JSON.stringify([bornera.editor.documento.hojas[0].componentes.length, bornera.editor.avisos.cuenta])");
  comprobar("sistemas.brn: 12 componentes, sin errores; dos avisos (2N de T2 y PE de G2 sin usar)", cuenta === JSON.stringify([12, { errores: 0, avisos: 2 }]), cuenta);
  const dif = await p.evaluar(`(async () => {
    const { compararRedes } = await import("/src/core/circuitos/compararRedes.ts");
    const { sistemas } = await import("/src/core/circuitos/sistemas.ts");
    return compararRedes(bornera.editor.documento, sistemas().doc); })()`);
  comprobar("compararRedes contra sistemas(): 0 diferencias (base «sistemas»)", Array.isArray(dif) && dif.length === 0, JSON.stringify(dif));

  const ids = {};
  for (const [k, e, t] of [
    ["q1", "Q1", "proteccion.termomagnetica_tripolar"],
    ["t2", "T2", "transformador.trifasico"],
    ["b1", "B1", "sensor.inductivo"],
    ["s1", "S1", "mando.final_conmutado"],
    ["h1", "H1", "senalizacion.lampara"],
  ])
    ids[k] = await idDe(e, t);
  comprobar("están Q1, T2, B1, S1 y H1", Object.values(ids).every((x) => x !== null), JSON.stringify(ids));
  const documento = await brn();
  /** [K1, H1, T2 relleno en el dibujo, giro de M1, S1 y B1 accionados en el dibujo, avisos, detención]. */
  const estado = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null"; const e = bornera.editor.escena;
      const h = s.netlist.cargas.some((k, i) => k.comp === "${ids.h1}" && s.encendidas[i]);
      return JSON.stringify([s.tension[0], h, e.obtener("${ids.t2}")?.encendido === true, s.giros[0],
        e.obtener("${ids.s1}")?.accionado === true, e.obtener("${ids.b1}")?.accionado === true, s.avisos.length, s.detenida?.tipo ?? null]); })()`);
  const es = async (texto, esperado) => {
    const r = await estado();
    comprobar(texto, r === JSON.stringify(esperado), r);
  };
  const REPOSO = [false, true, true, 0, false, false, 0, null];

  // ── 2. Entrar ──
  await centrar(p, 0.8, 14, 14);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular");
  await es("reposo: T2 relleno, H1 encendida por el NC de S1, K1 caído, M1 quieto, sin avisos", REPOSO);
  await p.captura("sistemas-reposo");

  // ── 3. B1 ──
  await clic(ids.b1);
  await es("clic en B1 (24 V DC de G2): K1 entra y M1 gira horario", [true, true, true, 1, false, true, 0, null]);
  await p.captura("sistemas-b1");
  await clic(ids.b1);
  await es("otro clic en B1: vuelve al reposo", REPOSO);

  // ── 4. S1 ──
  const q = await apretar(ids.s1);
  await es("mantener S1: K1 entra por el 14, H1 se apaga y M1 gira", [true, false, true, 1, true, false, 0, null]);
  await p.captura("sistemas-s1");
  await largar(q);
  await es("soltar S1: vuelve al reposo", REPOSO);

  // ── 5. Q1 ──
  await clic(ids.b1);
  await clic(ids.q1);
  await es("con B1, clic en Q1: T2 sin relleno y M1 quieto; K1 sigue", [true, true, false, 0, false, true, 0, null]);
  await p.captura("sistemas-q1");
  await clic(ids.q1);
  await es("otro clic en Q1: T2 relleno y M1 gira", [true, true, true, 1, false, true, 0, null]);

  // ── 6. Volver ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  comprobar("el .brn igual: el estado de Simular no se guarda", (await brn()) === documento);
}
