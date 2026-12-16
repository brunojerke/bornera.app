// C1 de la fase Temporizadores (docs/plan-C1-temporizadores.md): la base
// `temporizadores` de `npm run circuito` y el §0 de
// docs/plan-fase-temporizadores.md en la app real a 1024×600, sobre
// tests/circuitos/temporizadores.brn (estrella-triángulo con KT1 a la conexión
// y KT2 a la desconexión, D-C1-1 A). Con tiempo real y márgenes amplios: el
// humo no mide, solo mira el orden; los 5 s ±0,3 s van a mano (paso b). La
// falta de fase con el M1 de 6 bornes está en
// `src/core/circuitos/temporizadores.test.ts` y t60.
//  1. Abre (Ctrl+O) sin errores, con el R7 del 16 de KT2 sin usar;
//     `compararRedes` vacío contra `temporizadores()`.
//  2. F5: todo quieto, sin avisos ni cuentas.
//  3. Clic en S1: KM1, KM3 (estrella), KT1, KT2 y H1; a los 5 s, KM2 entra y
//     KM3 cae (triángulo).
//  4. Clic en S0: cae todo menos H1, que se apaga 5 s después.
//  5. F5, F5, clic en S1, F6 y F8: Paso salta al vencimiento de KT1 y la barra
//     lo dice; F6 sigue: triángulo.
//  6. F5 vuelve; el .brn igual.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "C1 de la fase Temporizadores: temporizadores.brn y su base";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const F8 = ["F8", "F8", 119];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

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
  const barra = () => p.evaluar(`document.querySelector(".estado .pista-herramienta")?.textContent ?? ""`);
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  const clic = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
    await reposo();
  };
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);

  // ── 1. Abrir y comparar con la base ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "temporizadores.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta = await p.evaluar("JSON.stringify([bornera.editor.documento.hojas[0].componentes.length, bornera.editor.avisos.cuenta])");
  comprobar("temporizadores.brn: 28 componentes, sin errores; un aviso (el 16 de KT2 sin usar)", cuenta === JSON.stringify([28, { errores: 0, avisos: 1 }]), cuenta);
  const dif = await p.evaluar(`(async () => {
    const { compararRedes } = await import("/src/core/circuitos/compararRedes.ts");
    const { temporizadores } = await import("/src/core/circuitos/temporizadores.ts");
    return compararRedes(bornera.editor.documento, temporizadores().doc); })()`);
  comprobar("compararRedes contra temporizadores(): 0 diferencias (base «temporizadores»)", Array.isArray(dif) && dif.length === 0, JSON.stringify(dif));

  const ids = {};
  for (const [k, e, t] of [
    ["s0", "S0", "pulsador.nc"],
    ["s1", "S1", "pulsador.na"],
    ["h1", "H1", "senalizacion.lampara"],
  ])
    ids[k] = await idDe(e, t);
  comprobar("están S0, S1 y H1", Object.values(ids).every((x) => x !== null), JSON.stringify(ids));
  const documento = await brn();
  /** [KM1, KM2, KM3, KT1, KT2, H1, giro de M1, avisos de la última operación, cuentas de KT]. */
  const estado = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null";
      const b = (e) => s.tension[s.netlist.bobinas.findIndex((x) => x.etiqueta === e)];
      const h = s.netlist.cargas.some((k, i) => k.comp === "${ids.h1}" && s.encendidas[i]);
      return JSON.stringify([b("KM1"), b("KM2"), b("KM3"), b("KT1"), b("KT2"), h, s.giros[0], s.nuevos.length, s.vencen.filter((v) => v >= 0).length]); })()`);
  const es = async (texto, esperado) => {
    const r = await estado();
    comprobar(texto, r === JSON.stringify(esperado), r);
  };
  const tiempo = () => p.evaluar("bornera.simulacion()?.sim.tiempo ?? -1");
  /** El vencimiento de la cuenta que hay (una sola): arranca al apretar, no al soltar. */
  const vence = () => p.evaluar("bornera.simulacion()?.sim.vencen.find((v) => v >= 0) ?? -1");
  const REPOSO = [false, false, false, false, false, false, 0, 0, 0];
  const ESTRELLA = [true, false, true, true, true, true, 1, 0, 1];
  const TRIANGULO = [true, true, false, true, true, true, 1, 0, 0];

  // ── 2. Entrar ──
  await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = 0.6; ed.vista.camara.centrar(30, 26, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 entra a Simular", (await modo()) === "simular");
  await es("reposo: todo quieto, sin avisos ni cuentas", REPOSO);

  // ── 3. S1: estrella y, a los 5 s, triángulo ──
  await clic(ids.s1);
  const [t3, v3] = [await tiempo(), await vence()];
  await es("clic en S1: KM1 y KM3 (estrella), KT1, KT2 y H1; KT1 cuenta", ESTRELLA);
  await p.captura("temporizadores-estrella");
  await p.esperarA(`(() => { const s = bornera.simulacion()?.sim; return s.tension[s.netlist.bobinas.findIndex((x) => x.etiqueta === "KM2")]; })()`, 8000);
  await reposo();
  const t3b = await tiempo();
  await es("vence KT1: KM2 entra y KM3 cae (triángulo)", TRIANGULO);
  comprobar("vence a los 5 s de apretar S1 (tiempo de la simulación)", t3b >= v3 && t3b - v3 < 1000 && v3 - t3 > 4800 && v3 - t3 <= 5000, JSON.stringify([t3, v3, t3b]));
  await p.captura("temporizadores-triangulo");

  // ── 4. S0: H1 se apaga 5 s después ──
  await clic(ids.s0);
  const [t4, v4] = [await tiempo(), await vence()];
  await es("clic en S0: cae todo menos H1 (KT2 a la desconexión cuenta)", [false, false, false, false, false, true, 0, 0, 1]);
  await p.esperarA(`(() => { const s = bornera.simulacion()?.sim; return !s.netlist.cargas.some((k, i) => k.comp === "${ids.h1}" && s.encendidas[i]); })()`, 8000);
  await reposo();
  const t4b = await tiempo();
  await es("vence KT2: H1 apagada, todo quieto", REPOSO);
  comprobar("H1 se apaga a los 5 s de apretar S0", t4b >= v4 && t4b - v4 < 1000 && v4 - t4 > 4800 && v4 - t4 <= 5000, JSON.stringify([t4, v4, t4b]));

  // ── 5. Paso salta al vencimiento ──
  await tecla(F5);
  await esperar(80);
  await tecla(F5);
  await esperar(80);
  await reposo();
  await clic(ids.s1);
  await tecla(F6);
  await esperar(60);
  await tecla(F8);
  await esperar(60);
  await reposo();
  const b5 = await barra();
  comprobar("F6 y F8: la barra dice «Paso 1: venció KT1»", b5.startsWith("Paso 1: venció KT1"), b5);
  await tecla(F6);
  await esperar(60);
  await reposo();
  await es("F6 sigue: triángulo", TRIANGULO);

  // ── 6. Volver ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  comprobar("el .brn igual: el estado de Simular no se guarda", (await brn()) === documento);
}
