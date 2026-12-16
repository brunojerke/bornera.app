// T60: falta de fase con retardo en la app real a 1024×600 (docs/plan-T60.md),
// con tiempo real (márgenes amplios: el humo no mide, solo mira el orden; los
// 10 s ±0,3 s van a mano, con cronómetro).
//  1. Circuito con comandos: trifásica sin L3 → Q1 (guardamotor) → F1
//     (térmico) → M1. F5: M1 quieto, «Falta de fase en M1: dispara en 10 s»
//     en la barra y la cuenta a los 10 000 ms.
//  2. F6 a ~1 s: Pausa congela (1,5 s reales después, el mismo tiempo) y Paso
//     se habilita. F6 otra vez: sigue desde ahí.
//  3. Vence: F1 disparado con el tiempo en 10 000 ms, «F1 disparó: falta de
//     fase en M1» en la barra, contorno en F1 y Q1 cerrado. F1 no abre sus
//     polos: M1 sigue en falta y cuenta para Q1 (ajuste 1).
//  4. Clic en Q1: abierta, M1 sin fases y sin cuenta. Otro clic: cerrada, y la
//     cuenta arranca de cero.
//  5. F5, F5, F6 y F8: Paso salta al vencimiento; la barra dice «Paso 1:
//     disparó F1 · Nada espera».
//  6. F5: en Editar, el documento como antes de Simular.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T60: falta de fase con retardo";

const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const F8 = ["F8", "F8", 119];

// En una columna, con los polos alineados (cables rectos, sin codos). L3 queda suelta.
const armar = (p) =>
  p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos: [] }));
    const t = poner("fuente.trifasica", 0, -8, ""); const q = poner("proteccion.guardamotor", 0, 0, "Q1");
    const f = poner("proteccion.termico", 0, 8, "F1"); const m = poner("motor.trifasico", 0, 16, "M1");
    tender([t, "L1"], [q, "1"]); tender([t, "L2"], [q, "3"]);
    for (const p of [1, 3, 5]) tender([q, String(p + 1)], [f, String(p)]);
    ["U", "V", "W"].forEach((x, i) => tender([f, String(2 * i + 2)], [m, x]));
    return { q, f, m }; })()`);

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const barra = () => p.evaluar(`document.querySelector(".estado .pista-herramienta")?.textContent ?? ""`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos").textContent.trim()`);
  const paso = () => p.evaluar(`document.querySelector(".modo button.paso").disabled ? "gris" : "sí"`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const vaciar = () =>
    p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); const h = bornera.editor.documento.hojas[0];
      const ids = [...h.componentes.map((c) => c.id), ...h.cables.map((w) => w.id)];
      if (ids.length > 0) bornera.editor.ejecutar(new Borrar(ids)); })()`);
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);
  /** Tiempo, Pausa, giro de M1, estado de Q1 y F1, la cuenta y los contornos de disparo. */
  const estadoSim = (ids) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return null;
      return { tiempo: s.tiempo, pausada: s.pausada, giro: s.giros[0], q: s.protecciones.get("${ids.q}") ?? null, f: s.protecciones.get("${ids.f}") ?? null,
        cuenta: s.vencenFalta[0], disparados: [...bornera.editor.disparados] }; })()`);
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -3; dy <= 3; dy += 0.25) for (let dx = -3; dx <= 3; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return p.punto(g.x, g.y);
  };
  const clic = async (q) => {
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
    await reposo();
  };

  await vaciar();
  const ids = await armar(p);
  await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = 1.4; ed.vista.camara.centrar(0, 4, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
  await reposo();
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const documento = await brn();
  const enQ1 = await sobre(ids.q);

  // ── 1. F5: en falta, cuenta 10 s ──
  await tecla(F5);
  await esperar(80);
  await reposo();
  const e1 = await estadoSim(ids);
  const a1 = await aviso();
  comprobar("F5: M1 quieto, nada disparado y la cuenta a los 10 000 ms", (await modo()) === "simular" && e1?.giro === 0 && e1.q === null && e1.f === null && e1.cuenta === 10_000, JSON.stringify(e1));
  comprobar("la barra: «Falta de fase en M1: dispara en 10 s»", a1.includes("Falta de fase en M1: dispara en 10 s"), a1);
  await p.captura("t60-cuenta");

  // ── 2. Pausa congela ──
  await esperar(1000);
  await tecla(F6);
  await esperar(40);
  const e2 = await estadoSim(ids);
  await esperar(1500);
  const e2b = await estadoSim(ids);
  comprobar("Pausa: 1,5 s después, el mismo tiempo y F1 sin disparar", e2?.pausada === true && JSON.stringify(e2b) === JSON.stringify(e2) && e2.f === null, JSON.stringify([e2, e2b]));
  comprobar("en Pausa con la cuenta, Paso habilitado", (await paso()) === "sí");
  await tecla(F6);
  await esperar(40);

  // ── 3. Vence: dispara F1 (el más cercano); M1 sigue en falta y cuenta para Q1 ──
  const antes = await estadoSim(ids);
  comprobar("Play: sigue desde donde quedó, todavía sin disparar", antes?.pausada === false && antes.f === null && antes.tiempo < 10_000, JSON.stringify(antes));
  await p.esperarA(`bornera.simulacion()?.sim.protecciones.get("${ids.f}") === "disparada"`, 12_000);
  const e3 = await estadoSim(ids);
  const a3 = await aviso();
  comprobar("vence: F1 disparado a los 10 000 ms, con contorno; Q1 cerrado", e3?.f === "disparada" && e3.q === null && e3.disparados.includes(ids.f) && e3.tiempo >= 10_000 && e3.tiempo < 11_000, JSON.stringify(e3));
  comprobar("la barra: «F1 disparó: falta de fase en M1»", a3.includes("F1 disparó: falta de fase en M1"), a3);
  comprobar("F1 no abre sus polos: M1 sigue en falta y cuenta para Q1, 10 s más (ajuste 1)", e3?.giro === 0 && e3.cuenta === 20_000, JSON.stringify(e3));
  await p.captura("t60-disparo");

  // ── 4. Q1 abre (sin fases, sin cuenta) y cierra (cuenta de cero) ──
  await clic(enQ1);
  const e4 = await estadoSim(ids);
  comprobar("clic en Q1: abierta, M1 sin fases y sin cuenta", e4?.q === "abierta" && e4.cuenta === -1, JSON.stringify(e4));
  await clic(enQ1);
  const e4b = await estadoSim(ids);
  // El soltar del clic también pone el tiempo al día: la cuenta es la del apretar, entre el clic anterior y ahora.
  comprobar("otro clic: cerrada y la cuenta arranca de cero", e4b?.q === null && e4b.cuenta >= e4.tiempo + 10_000 && e4b.cuenta <= e4b.tiempo + 10_000, JSON.stringify([e4, e4b]));

  // ── 5. Salir reinicia; Paso salta al vencimiento ──
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  await tecla(F5);
  await esperar(80);
  await tecla(F6);
  await esperar(60);
  const e5 = await estadoSim(ids);
  comprobar("al volver a entrar: todo cerrado y la cuenta de nuevo a los 10 000 ms", e5?.f === null && e5.q === null && e5.cuenta === 10_000 && e5.tiempo < 10_000, JSON.stringify(e5));
  await tecla(F8);
  await esperar(60);
  await reposo();
  const e5b = await estadoSim(ids);
  const b5 = await barra();
  comprobar("F8 salta al vencimiento: F1 disparado en 10 000 ms", e5b?.f === "disparada" && e5b.tiempo === 10_000 && e5b.pausada, JSON.stringify(e5b));
  comprobar("la barra: «Paso 1: disparó F1 · Nada espera»", b5 === "Paso 1: disparó F1 · Nada espera", b5);
  await p.captura("t60-paso");

  // ── 6. Editar: el documento como antes ──
  await tecla(F5);
  await esperar(80);
  comprobar("en Editar, el documento como antes de Simular", (await modo()) === "editar" && (await brn()) === documento);
  await vaciar();
}
