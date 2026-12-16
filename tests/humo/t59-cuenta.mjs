// T59: la cuenta regresiva del KT en la app real a 1024×600 (docs/plan-T59.md),
// con tiempo real (márgenes amplios: el humo no mide, solo mira el orden).
//  1. L → S1 → KT1 a la conexión de «3» s → su 15-18 → H1. F5 y S1 fijado:
//     la cuenta aparece junto a KT1 («3 s») y baja de a 1 s (D-T59-3 B).
//  2. En 1 s se pide 1 cuadro (o 2 por el borde), no uno por cuadro de pantalla.
//  3. F6 (Pausa): el texto queda quieto y no se pide ningún cuadro.
//  4. F6 (Play): al vencer, el texto desaparece (H1 encendida).
//  5. F5: fuera de Simular, sin texto.
// Con `-- --capturas=CARPETA` guarda la captura de dónde queda la cuenta (ajuste 3).

import { esperar } from "./cdp.mjs";

export const nombre = "T59: cuenta del KT";

const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const MAYUS = 8;

const armar = (p) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta, params = {}) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", -6, -2, "S1");
    const t = poner("kt.bobina_conexion", -6, 6, "KT1", { tiempo: "3" }); const kc = poner("kt.conmutado_conexion", 6, 0, "KT1");
    const h1 = poner("senalizacion.lampara", 6, 8, "H1"); const n = poner("fuente.neutro", 0, 16, "N");
    tender([l, "L"], [s, "13"], [[0, -6], [-6, -6]]); tender([l, "L"], [kc, "15"], [[0, -6], [6, -6]]);
    tender([s, "14"], [t, "A1"]); tender([kc, "18"], [h1, "X1"], [[5, 4], [6, 4]]);
    tender([t, "A2"], [n, "N"], [[-6, 14], [0, 14]]); tender([h1, "X2"], [n, "N"], [[6, 14], [0, 14]]);
    return { s, t, c: kc, h1 }; })()`);

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const vaciar = () =>
    p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); const h = bornera.editor.documento.hojas[0];
      const ids = [...h.componentes.map((c) => c.id), ...h.cables.map((w) => w.id)];
      if (ids.length > 0) bornera.editor.ejecutar(new Borrar(ids)); })()`);
  const textos = () => p.evaluar(`bornera.activo().textosCuenta().map((c) => c.comp + ":" + c.texto)`);
  /** Cuadros pedidos (rAF) en `ms`, contados en la página. */
  const cuadrosEn = (ms) =>
    p.evaluar(`new Promise((listo) => { const raf = window.requestAnimationFrame; let n = 0;
      window.requestAnimationFrame = (f) => { n++; return raf.call(window, f); };
      setTimeout(() => { window.requestAnimationFrame = raf; listo(n); }, ${ms}); })`);
  const encendida = (id) => p.evaluar(`(() => { const s = bornera.simulacion()?.sim; return !!s && s.netlist.cargas.some((k, i) => k.comp === "${id}" && s.encendidas[i]); })()`);

  await vaciar();
  const ids = await armar(p);
  await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = 1.6; ed.vista.camara.centrar(0, 4, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
  await reposo();
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const s1 = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${ids.s}");
    for (let d = 0; d <= 2; d += 0.25) for (const [dx, dy] of [[d, 0], [-d, 0], [0, d], [0, -d]])
      if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
    return null; })()`);
  comprobar("hay un punto sobre S1", s1 !== null);
  if (!s1) return;
  const q = await p.punto(s1.x, s1.y);

  // ── 1. F5 y S1 fijado: la cuenta aparece junto a KT1 ──
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("en Simular sin cuenta, sin texto", JSON.stringify(await textos()) === "[]");
  await p.mouse("mouseMoved", q.x, q.y, { mods: MAYUS });
  await p.mouse("mousePressed", q.x, q.y, { mods: MAYUS });
  await p.mouse("mouseReleased", q.x, q.y, { mods: MAYUS });
  await esperar(60);
  const t1 = await textos();
  comprobar("S1 fijado: la cuenta de KT1 junto a la bobina, «3 s»", t1.length === 1 && t1[0] === `${ids.t}:3 s`, JSON.stringify(t1));
  await p.captura("t59-cuenta");

  // ── 2. Un cuadro por segundo, no uno por cuadro de pantalla ──
  const c2 = await cuadrosEn(1000);
  comprobar("en 1 s, 1 o 2 cuadros pedidos", c2 >= 1 && c2 <= 2, String(c2));
  const t2 = await textos();
  comprobar("la cuenta bajó a «2 s»", t2.length === 1 && t2[0].endsWith(":2 s"), JSON.stringify(t2));

  // ── 3. Pausa: quieta y sin cuadros ──
  await tecla(F6);
  await esperar(100);
  const t3 = await textos();
  const c3 = await cuadrosEn(600);
  const t3b = await textos();
  comprobar("Pausa: el texto no cambia y no se pide ningún cuadro", JSON.stringify(t3) === JSON.stringify(t3b) && t3.length === 1 && c3 === 0, JSON.stringify([t3, t3b, c3]));

  // ── 4. Play: al vencer, el texto desaparece ──
  await tecla(F6);
  await p.esperarA("bornera.activo().textosCuenta().length === 0", 4000);
  comprobar("al vencer: sin texto y H1 encendida", JSON.stringify(await textos()) === "[]" && (await encendida(ids.h1)));
  await reposo();
  const c4 = await cuadrosEn(500);
  comprobar("vencida, sin cuenta: 0 cuadros", c4 === 0, String(c4));

  // ── 5. Salir ──
  await tecla(F5);
  await esperar(80);
  comprobar("en Editar, sin texto", JSON.stringify(await textos()) === "[]");
  await vaciar();
}
