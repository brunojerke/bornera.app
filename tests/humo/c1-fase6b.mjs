// C1 de la fase 6b (docs/plan-C1-fase6b.md): la base de `npm run circuito`
// y el §0 de docs/plan-fase6b.md en la app real a 1024×600, sobre
// tests/circuitos/inversion-fases.brn (la inversión con potencia + F3).
//  1. Abre (Ctrl+O) sin errores ni avisos; el documento de la página da
//     `compararRedes` vacío contra `inversionFases()` (la base
//     «inversion-fases» de `npm run circuito`).
//  2. F5: S1, M1 horario; clic en F2: «F2 disparó (sobrecarga)», K1 cae y M1
//     se para; otro clic lo rearma y borra el aviso.
//  3. S2: M1 antihorario; S0 para. F5 vuelve; el .brn igual.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "C1 de la fase 6b: inversion-fases.brn y su base";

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
  const modo = () => p.evaluar(`document.querySelector(".modo button.simular").getAttribute("aria-pressed") === "true" ? "simular" : "editar"`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return g;
  };
  const clic = async (id) => {
    const g = await sobre(id);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
    await reposo();
  };
  const entrarOSalir = async () => {
    await tecla(F5);
    await esperar(80);
    await reposo();
  };
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);

  // ── 1. Abrir y comparar con la base ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "inversion-fases.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta = await p.evaluar("JSON.stringify(bornera.editor.avisos.cuenta)");
  comprobar("inversion-fases.brn abre sin errores ni avisos", cuenta === JSON.stringify({ errores: 0, avisos: 0 }), cuenta);
  const dif = await p.evaluar(`(async () => {
    const { compararRedes } = await import("/src/core/circuitos/compararRedes.ts");
    const { inversionFases } = await import("/src/core/circuitos/inversionPotencia.ts");
    return compararRedes(bornera.editor.documento, inversionFases().doc); })()`);
  comprobar("compararRedes contra inversionFases(): 0 diferencias (base «inversion-fases»)", Array.isArray(dif) && dif.length === 0, JSON.stringify(dif));

  const ids = {};
  for (const [k, e, t] of [
    ["s0", "S0", "pulsador.nc"],
    ["s1", "S1", "pulsador.na"],
    ["s2", "S2", "pulsador.na"],
    ["f2", "F2", "proteccion.termico"],
  ])
    ids[k] = await idDe(e, t);
  comprobar("están S0, S1, S2 y F2", Object.values(ids).every((x) => x !== null), JSON.stringify(ids));
  const documento = await brn();
  /** [K1 y K2, giro de M1, estado de F2]. */
  const estado = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null";
      return JSON.stringify([s.tension, s.giros[0], s.protecciones.get("${ids.f2}") ?? null]); })()`);

  // ── 2. S1 y F2 ──
  await centrar(p, 0.35, 36, 28);
  await reposo();
  await entrarOSalir();
  comprobar("F5: K1 y K2 caídos, M1 quieto, F2 rearmado", (await modo()) === "simular" && (await estado()) === "[[false,false],0,null]", await estado());
  await clic(ids.s1);
  comprobar("S1: K1, M1 horario", (await estado()) === "[[true,false],1,null]", await estado());
  await clic(ids.f2);
  comprobar(
    "clic en F2: «F2 disparó (sobrecarga)», K1 cae y M1 se para",
    (await aviso()).includes("F2 disparó (sobrecarga)") && (await estado()) === '[[false,false],0,"disparada"]',
    `${await estado()} «${await aviso()}»`,
  );
  await p.captura("f2-disparado");
  await clic(ids.f2);
  comprobar("otro clic rearma F2 y borra el aviso; K1 no vuelve solo", (await estado()) === "[[false,false],0,null]" && !(await aviso()).includes("disparó"), `${await estado()} «${await aviso()}»`);

  // ── 3. S2 y S0 ──
  await clic(ids.s2);
  comprobar("S2: K2, M1 antihorario", (await estado()) === "[[false,true],-1,null]", await estado());
  await clic(ids.s0);
  comprobar("S0 para M1", (await estado()) === "[[false,false],0,null]", await estado());
  await entrarOSalir();
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  comprobar("el .brn igual: el estado de Simular no se guarda", (await brn()) === documento);
}
