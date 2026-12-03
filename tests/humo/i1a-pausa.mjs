// I1a: Pausa y Paso en la app real, sin botones (docs/plan-I1a.md; los botones
// y las teclas, en I1b). Los clics son del mouse; Pausa, Paso y Play se piden a
// la sesión (`bornera.simulacion()`).
//  1. marcha-parada.brn en Pausa: Mayús+clic en S1 lo deja apretado y K1
//     espera; un Paso la mueve; otro clic suelta S1 y K1 sigue (D5 B). Con el
//     botón mantenido, un Paso; al soltar sin Paso, se pierde.
//  2. Volver a Play: el clic mueve K1 de una, como siempre.
//  3. El archivo no cambia: mismo texto, sin «•» y sin nada para deshacer.
//  4. oscilante.brn entrando en Pausa (D9 A): dos pasos y se detiene (D7 A).

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar, MAYUS } from "./cdp.mjs";

export const nombre = "Pausa y Paso en el motor (I1a)";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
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
  const sesion = (que) => p.evaluar(`bornera.simulacion().${que}`);
  /** Bobinas con tensión, si hay bobinas esperando y los pulsadores apretados. */
  const ver = () =>
    p.evaluar(`(() => { const s = bornera.simulacion(); return JSON.stringify([s.sim.netlist.bobinas.filter((_, g) => s.sim.tension[g]).map((b) => b.etiqueta), s.pendiente, s.sim.pulsados.size]); })()`);
  const texto = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);
  const historial = () => p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.puedeRehacer, bornera.editor.modificado])");
  const sobre = async (etiqueta, tipo) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const h = ed.documento.hojas[0];
      const c = h.componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)});
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${etiqueta}`);
    return p.punto(g.x, g.y);
  };
  const apretar = async (q, mods = 0) => {
    await p.mouse("mouseMoved", q.x, q.y, { mods });
    await p.mouse("mousePressed", q.x, q.y, { mods });
    await esperar(30);
  };
  const soltar = async (q, mods = 0) => {
    await p.mouse("mouseReleased", q.x, q.y, { mods });
    await esperar(30);
  };
  const clic = async (q, mods = 0) => {
    await apretar(q, mods);
    await soltar(q, mods);
  };
  const abrir = async (archivo) => {
    await p.evaluar("bornera.editor.__anterior = true");
    p.elegirArchivo(resolve(CIRCUITOS, archivo));
    await tecla(O, CTRL);
    await p.esperarA("bornera.editor.__anterior !== true", 5000);
    await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  };
  const es = async (descripcion, esperado) => {
    const v = await ver();
    comprobar(descripcion, v === JSON.stringify(esperado), v);
  };

  // ── 1. marcha-parada.brn en Pausa ──
  await abrir("marcha-parada.brn");
  const antes = [await texto(), await historial()];
  await tecla(F5);
  await esperar(80);
  comprobar("F5 entra en Play, sin bobinas esperando", (await sesion("pausada")) === false && (await ver()) === "[[],false,0]", await ver());
  comprobar("pasa a Pausa", (await sesion("pausar()")) === true && (await sesion("pausada")) === true);
  const s1 = await sobre("S1", "pulsador.na");
  const s0 = await sobre("S0", "pulsador.nc");
  await clic(s1, MAYUS);
  await es("Mayús+clic en S1: queda apretado y K1 espera", [[], true, 1]);
  comprobar("un Paso con S1 apretado", (await sesion("paso()")) === true);
  await es("el Paso mueve K1 y S1 sigue apretado", [["K1"], false, 1]);
  comprobar("otro Paso no hace nada", (await sesion("paso()")) === false);
  await clic(s1);
  await es("otro clic suelta S1: K1 sigue por su retención", [["K1"], false, 0]);
  await apretar(s0);
  await es("S0 mantenido: K1 espera para caer", [["K1"], true, 1]);
  await soltar(s0);
  await es("soltar S0 antes del Paso: se pierde y K1 sigue (D5 B)", [["K1"], false, 0]);
  await apretar(s0);
  await sesion("paso()");
  await es("S0 mantenido y un Paso: K1 cae", [[], false, 1]);
  await soltar(s0);

  // ── 2. Volver a Play ──
  await clic(s1);
  await es("en Pausa, un clic sin Paso en S1 no arranca", [[], false, 0]);
  comprobar("vuelve a Play", (await sesion("reanudar()")) === true && (await sesion("pausada")) === false);
  await clic(s1);
  await es("en Play, el mismo clic arranca K1", [["K1"], false, 0]);

  // ── 3. El archivo no cambia ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 sale de Simular", await p.evaluar("bornera.simulacion() === null"));
  comprobar("el documento y el historial, como antes", (await texto()) === antes[0] && (await historial()) === antes[1], await historial());

  // ── 4. oscilante.brn entrando en Pausa ──
  await abrir("oscilante.brn");
  const r = await p.evaluar(`(async () => { const { SesionSimulacion } = await import("/src/editor/simulacion.ts");
    const e = SesionSimulacion.entrar(bornera.editor.documento.hojas[0], { pausada: true });
    if (!e.ok) return "no entra";
    const s = e.sesion, ver = () => [s.sim.tension[0], s.pendiente, s.detenida, s.textoNuevos()];
    const v = [ver()];
    for (let i = 0; i < 2; i++) { s.paso(); v.push(ver()); }
    return JSON.stringify(v); })()`);
  comprobar("entra en Pausa, K1 entra con el primer Paso y el segundo avisa «Oscila: K1» y se detiene", r === JSON.stringify([[false, true, false, null], [true, true, false, null], [false, false, true, "Oscila: K1"]]), r);
}
