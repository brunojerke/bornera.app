// T14a: los extremos siguen al borne. Con el mouse de verdad, a 1024×600:
// arrastrar un contactor cableado (un paso, los cables lo siguen ortogonales;
// la previa da los mismos píxeles que el resultado), R y M; un grupo con
// cables internos y externos; T en cadena (A ← B ← C); soltar donde no vale
// (documento igual, aviso sin ids, sin restos); Esc, botón derecho, cambio de
// modo y de escena en medio del gesto (todo vuelve exacto, sin restos); el
// menú contextual se suprime durante el gesto y fuera de él no; selección
// mezclada con R, Mayús+R, M, Supr, Ctrl+Z y Ctrl+Y; colocar sobre un cable
// no coloca; el arrastre no queda colgado si se pierde el pointerup (la
// ventana pierde el foco, se pierde la captura o llega otro apretar); W dice
// en la barra cómo salir de un toque propio; y sin restos tras soltar, deshacer y rehacer, también con la
// escena corrida (10, 20).

import { CTRL, esperar, MAYUS } from "./cdp.mjs";

export const nombre = "Extremos que siguen al borne";

const R = ["r", "KeyR", 82];
const M = ["m", "KeyM", 77];
const SUPR = ["Delete", "Delete", 46];
const Z = ["z", "KeyZ", 90];
const Y = ["y", "KeyY", 89];
const F5 = ["F5", "F5", 116];
const B = ["B", "KeyB", 66];
const W = ["w", "KeyW", 87];
/** Ids internos en un texto ("w3", "c7"): los avisos no los muestran. */
const CON_IDS = /\b[wc]\d+\b/;

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const foto = async (n) => {
    await reposo();
    await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]");
      (globalThis.__fotos ??= {})["${n}"] = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data; })()`);
  };
  /** Píxeles del lienzo distintos de la foto `n` (la barra de estado y el panel no son del lienzo). */
  const distintos = async (n) => {
    await reposo();
    return p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]");
      const a = globalThis.__fotos["${n}"], b = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      if (a.length !== b.length) return -1; let k = 0;
      for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) k++;
      return k; })()`);
  };
  /** Dónde están los píxeles distintos de la foto `n`: su caja en unidades de grilla (para el detalle de una falla). */
  const donde = (n) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const k = cv.width / cv.clientWidth;
      const a = globalThis.__fotos["${n}"], b = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) {
        const x = (i / 4) % cv.width, y = Math.floor(i / 4 / cv.width); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
      if (x0 === Infinity) return "";
      const cam = bornera.activo().vista.camara, g0 = cam.aGrilla(x0 / k, y0 / k), g1 = cam.aGrilla(x1 / k, y1 / k), f = (v) => v.toFixed(1);
      return " en (" + f(g0.x) + ", " + f(g0.y) + ")–(" + f(g1.x) + ", " + f(g1.y) + ")"; })()`);
  const pasos = () => p.evaluar("bornera.activo().historial.hechos.length");
  const documento = () => p.evaluar("JSON.stringify(bornera.editor.documento.hojas)");
  const seleccionar = (ids) => p.evaluar(`bornera.editor.seleccionarIds(${JSON.stringify(ids)})`);
  const aviso = () => p.evaluar(`document.querySelector(".avisos")?.textContent.trim() ?? null`);
  const pista = () => p.evaluar(`document.querySelector("footer .pista-herramienta")?.textContent.trim() ?? null`);
  const camara = (gx, gy) =>
    p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const v = bornera.editor.vista;
      v.camara.zoom = 1; v.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); v.invalidar(); })()`);
  /** La hoja vale, todos los tramos son ortogonales y sin largo cero, y cada T está sobre su anfitrión. */
  const sana = () =>
    p.evaluar(`(() => { const { cables: k, editor: ed } = bornera; const h = ed.documento.hojas[0];
      if (k.validarHoja(h).length > 0) return "validarHoja: " + JSON.stringify(k.validarHoja(h));
      const ind = k.indexarHoja(h);
      for (const w of h.cables) { const q = k.recorridoCable(ind, w);
        for (let i = 0; i + 3 < q.length; i += 2) { const dx = q[i + 2] - q[i], dy = q[i + 3] - q[i + 1];
          if ((dx !== 0) === (dy !== 0)) return w.id + " no es ortogonal: " + q.join(","); }
        for (const e of [w.desde, w.hasta]) if (e.tipo === "cable" && !k.puntoSobreRecorrido(k.recorridoCable(ind, ind.cables.get(e.cable)), e.x, e.y))
          return w.id + " no está sobre " + e.cable; }
      return "bien"; })()`);
  /** Nada quedó oculto en la escena ni hay un arrastre en curso. */
  const limpio = () =>
    p.evaluar(`(() => { const ed = bornera.editor, h = ed.documento.hojas[0];
      return !ed.arrastrando && h.componentes.every((c) => !ed.escena.oculto(c.id)) && h.cables.every((w) => !ed.escena.cableOculto(w.id)); })()`);
  const recorrido = (id) =>
    p.evaluar(`(() => { const { cables: k, editor: ed } = bornera; const h = ed.documento.hojas[0];
      return k.recorridoCable(k.indexarHoja(h), h.cables.find((w) => w.id === "${id}")).join(","); })()`);

  // ── Mouse en puntos de grilla ──
  const a = async (gx, gy) => p.punto(gx, gy);
  const apretar = async (gx, gy) => {
    const q = await a(gx, gy);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
  };
  /** Con el botón apretado, de (x0, y0) a (x1, y1) en 6 pasos. */
  const llevar = async (x0, y0, x1, y1) => {
    for (let i = 1; i <= 6; i++) {
      const q = await a(x0 + ((x1 - x0) * i) / 6, y0 + ((y1 - y0) * i) / 6);
      await p.mouse("mouseMoved", q.x, q.y, { botones: 1 });
    }
    await esperar(30);
  };
  const soltar = async (gx, gy) => {
    const q = await a(gx, gy);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
  };
  const arrastrar = async (x0, y0, x1, y1) => {
    await apretar(x0, y0);
    await llevar(x0, y0, x1, y1);
    await soltar(x1, y1);
  };

  /**
   * La escena corrida (dx, dy), con comandos. K1 (−6, 0) y S1 (0, 0): w1 de
   * A1 a 13 recto, w2 de A2 a 14 por abajo (y = 5). H0 (−14, 0): w3 de su X1
   * a K1.A1 por arriba (y = −5). wB: T sobre w3 en (−10, −5), sube a (−10, −9).
   * wC: T sobre wB en (−10, −7), a (−7, −7). Cadena: w3 ← wB ← wC.
   */
  const armar = (dx, dy) =>
    p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera; const d = ed.documento;
      const comp = (tipo, x, y, etiqueta) => { const k = c.colocar(d, { tipo, x: x + ${dx}, y: y + ${dy}, rot: 0, espejado: false, etiqueta, params: {} }); ed.ejecutar(k); return k.id; };
      const b = (comp, borne) => ({ tipo: "borne", comp, borne });
      const l = (x, y) => ({ tipo: "libre", x: x + ${dx}, y: y + ${dy} });
      const t = (cable, x, y) => ({ tipo: "cable", cable, x: x + ${dx}, y: y + ${dy} });
      const cab = (desde, hasta, codos = []) => {
        const k = c.cablear(d, { desde, hasta, codos: codos.map(([x, y]) => [x + ${dx}, y + ${dy}]) }); ed.ejecutar(k); return k.id; };
      const K1 = comp("contactor.bobina", -6, 0, "K1");
      const S1 = comp("pulsador.na", 0, 0, "S1");
      const H0 = comp("senalizacion.lampara", -14, 0, "H0");
      const w1 = cab(b(K1, "A1"), b(S1, "13"));
      const w2 = cab(b(K1, "A2"), b(S1, "14"), [[-6, 5], [0, 5]]);
      const w3 = cab(b(H0, "X1"), b(K1, "A1"), [[-14, -5], [-6, -5]]);
      const wB = cab(t(w3, -10, -5), l(-10, -9));
      const wC = cab(t(wB, -10, -7), l(-7, -7));
      return { K1, S1, H0, w1, w2, w3, wB, wC }; })()`);

  // Un componente lejos abre el panel (cambia el ancho del lienzo) antes de las fotos.
  const lejos = await p.evaluar(`(() => { const { editor, comandos: c } = bornera;
    const k = c.colocar(editor.documento, { tipo: "contactor.bobina", x: 500, y: 500, rot: 0, espejado: false, etiqueta: "X", params: {} });
    editor.ejecutar(k); return k.id; })()`);
  await seleccionar([lejos]);
  await p.esc();
  await esperar(200);
  const pasosBase = await pasos();
  const volver = () => p.evaluar(`(() => { const ed = bornera.editor; while (ed.historial.hechos.length > ${pasosBase}) ed.deshacer(); })()`);

  const e = await armar(0, 0);
  comprobar("la escena de prueba es válida", (await sana()) === "bien", await sana());
  await camara(-6, -1);
  await p.esc();
  await foto("ref");
  const docRef = await documento();

  // ── Previa = resultado (píxeles) ──
  // La previa se fotografía con el mouse apretado en el destino; al soltar, la
  // selección y el mouse quedan iguales (la barra de estado no es del lienzo).
  // Se compara sin mosaicos: así la capa estática se dibuja directo en
  // pantalla, con la misma transformación que la dinámica. Con mosaicos, el
  // mismo trazo diagonal o curvo rasterizado en coordenadas del mosaico y de
  // la pantalla puede dar otro suavizado en algún píxel (pasa también moviendo
  // un símbolo solo, sin cables, desde T9): eso se informa, pero no mide la previa.
  //
  // T14b (D6-A): mientras se arrastra, las uniones que tocan algo oculto no se
  // dibujan (las de esta escena tocan todas a K1 o a sus cables), así que la
  // previa no tiene puntos y el resultado sí. Dos comparaciones a 0 px:
  // (a) la previa = el resultado dibujado sin uniones (`mostrarUniones`
  //     apagado): igual de estricta en todo lo demás, y sin puntos fantasma
  //     en el lugar viejo;
  // (b) el resultado con uniones = sin uniones fuera de las cajas de sus
  //     uniones, y dentro de cada caja cambia algo (el punto está y no se sale).
  const conUniones = (si) =>
    p.evaluar(`(() => { const ed = bornera.editor; ed.escena.mostrarUniones = ${si}; ed.vista.invalidarContenido(); })()`);
  /** Píxeles distintos de la foto `n` fuera de las cajas de las uniones, y cajas (en pantalla) sin ningún cambio. */
  const fueraDeUniones = async (n) => {
    await reposo();
    return p.evaluar(`(async () => { const { MARGEN_UNION: M } = await import("/src/render/escenaEditable.ts");
      const cv = document.querySelector("canvas[aria-label^=Lienzo]"), ed = bornera.editor, cam = ed.vista.camara, k = cam.escala;
      const ox = Math.round(cam.x * k), oy = Math.round(cam.y * k);
      const cajas = ed.uniones.todas().map((u) => [Math.floor((u.x - M) * k) - ox - 1, Math.floor((u.y - M) * k) - oy - 1,
        Math.ceil((u.x + M) * k) - ox + 1, Math.ceil((u.y + M) * k) - oy + 1])
        .filter(([x0, y0, x1, y1]) => x0 >= 0 && y0 >= 0 && x1 < cv.width && y1 < cv.height);
      const a = globalThis.__fotos["${n}"], b = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      if (a.length !== b.length) return { fuera: -1, sinCambio: -1, cajas: cajas.length };
      const cambios = new Array(cajas.length).fill(0); let fuera = 0;
      for (let i = 0; i < a.length; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) {
        const x = (i / 4) % cv.width, y = Math.floor(i / 4 / cv.width); let adentro = false;
        cajas.forEach(([x0, y0, x1, y1], j) => { if (x >= x0 && x <= x1 && y >= y0 && y <= y1) { adentro = true; cambios[j]++; } });
        if (!adentro) fuera++; }
      return { fuera, sinCambio: cambios.filter((c) => c === 0).length, cajas: cajas.length }; })()`);
  };
  const previaIgual = async (conMosaicos) => {
    await p.evaluar(`(() => { const v = bornera.editor.vista; v.opciones = { ...v.opciones, cache: ${conMosaicos} }; v.invalidar(); })()`);
    await apretar(-6, 0);
    await llevar(-6, 0, -6, 3);
    const valia = (await pista()) ?? "";
    await foto("previa");
    await soltar(-6, 3);
    await conUniones(false);
    const d = await distintos("previa");
    const lugar = await donde("previa");
    await foto("sinUniones");
    await conUniones(true);
    const b = await fueraDeUniones("sinUniones");
    await p.esc();
    await tecla(Z, CTRL);
    await p.evaluar(`(() => { const v = bornera.editor.vista; v.opciones = { ...v.opciones, cache: true }; v.invalidar(); })()`);
    return { valia, d, lugar, b };
  };
  const sinMosaicos = await previaIgual(false);
  comprobar("mientras se arrastra, la previa vale (sin pista de rechazo)", sinMosaicos.valia === "", sinMosaicos.valia);
  comprobar(
    "previa = resultado sin uniones: el lienzo da los mismos píxeles antes y después de soltar (dibujo directo)",
    sinMosaicos.d === 0,
    `${sinMosaicos.d} píxeles distintos${sinMosaicos.lugar}`,
  );
  comprobar(
    "resultado con uniones = sin uniones fuera de sus cajas, y cada punto cambia su caja (dibujo directo)",
    sinMosaicos.b.fuera === 0 && sinMosaicos.b.sinCambio === 0 && sinMosaicos.b.cajas === 3,
    JSON.stringify(sinMosaicos.b),
  );
  const conMosaicos = await previaIgual(true);
  console.log(
    `  ·   con mosaicos: ${conMosaicos.d} píxeles con otro suavizado${conMosaicos.lugar}; uniones ${JSON.stringify(conMosaicos.b)}`,
  );
  comprobar("después de comparar, todo como antes", (await documento()) === docRef);

  // ── Arrastrar K1 con sus cables: un paso, ortogonales; Ctrl+Z y Ctrl+Y exactos ──
  let n = await pasos();
  await arrastrar(-6, 0, -6, 3);
  let d;
  await p.captura("arrastre");
  comprobar("arrastrar K1 con sus cables es un paso", (await pasos()) === n + 1);
  comprobar("los cables siguen a los bornes, ortogonales, y las T sobre su anfitrión", (await sana()) === "bien", await sana());
  comprobar("nada quedó oculto", await limpio());
  const docMovido = await documento();
  await p.esc();
  await foto("movido");
  await tecla(Z, CTRL);
  d = await distintos("ref");
  comprobar("Ctrl+Z devuelve todo exacto y sin restos", (await documento()) === docRef && d === 0, `${d} píxeles distintos`);
  await tecla(Y, CTRL);
  d = await distintos("movido");
  comprobar("Ctrl+Y vuelve al resultado, también en píxeles", (await documento()) === docMovido && d === 0, `${d} píxeles distintos${await donde("movido")}`);
  await tecla(Z, CTRL);

  // ── R y M sobre K1 ──
  await seleccionar([e.K1]);
  n = await pasos();
  await tecla(R);
  const trasR = [await pasos(), await sana()];
  await tecla(M);
  const trasM = [await pasos(), await sana()];
  comprobar("R sobre K1 cableado: un paso y todo sano", trasR[0] === n + 1 && trasR[1] === "bien", JSON.stringify(trasR));
  comprobar("M sobre K1 cableado: un paso y todo sano", trasM[0] === n + 2 && trasM[1] === "bien", JSON.stringify(trasM));
  await p.esc();
  await tecla(Z, CTRL);
  await tecla(Z, CTRL);
  d = await distintos("ref");
  comprobar("dos Ctrl+Z devuelven todo exacto y sin restos", (await documento()) === docRef && d === 0, `${d} píxeles distintos`);

  // ── 4 × R sobre una bobina con un cable recto por borne: los codos no se acumulan ──
  {
    const docAntes = await documento();
    const nAntes = await pasos();
    const r = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera; const d = ed.documento;
      const comp = (tipo, x, y, rot) => { const k = c.colocar(d, { tipo, x, y, rot, espejado: false, etiqueta: "", params: {} }); ed.ejecutar(k); return k.id; };
      const b = (comp, borne) => ({ tipo: "borne", comp, borne });
      const cab = (desde, hasta) => { const k = c.cablear(d, { desde, hasta, codos: [] }); ed.ejecutar(k); return k.id; };
      const KX = comp("contactor.bobina", 200, 0, 0);
      const HA = comp("senalizacion.lampara", 200, -8, 0);
      const HB = comp("senalizacion.lampara", 200, 8, 180);
      return { KX, wa: cab(b(HA, "X2"), b(KX, "A1")), wb: cab(b(KX, "A2"), b(HB, "X2")) }; })()`);
    comprobar("la bobina de prueba es válida", (await sana()) === "bien", await sana());
    await seleccionar([r.KX]);
    const n4 = await pasos();
    const sanas = [];
    for (let i = 0; i < 4; i++) {
      await tecla(R);
      sanas.push(await sana());
    }
    const codos = await p.evaluar(
      `JSON.stringify(bornera.editor.documento.hojas[0].cables.filter((w) => ${JSON.stringify([r.wa, r.wb])}.includes(w.id)).map((w) => w.codos))`,
    );
    comprobar(
      "4 × R sobre una bobina cableada: 4 pasos, todo sano y los cables vuelven rectos",
      (await pasos()) === n4 + 4 && sanas.every((s) => s === "bien") && codos === "[[],[]]",
      `${(await pasos()) - n4} pasos, ${sanas.join(", ")}, codos ${codos}`,
    );
    await p.esc();
    await p.evaluar(`(() => { const ed = bornera.editor; while (ed.historial.hechos.length > ${nAntes}) ed.deshacer(); })()`);
    comprobar("deshacer todo deja el documento como antes", (await documento()) === docAntes);
  }

  // ── Grupo con cables internos (w1, w2: se trasladan) y externos (w3: se acomoda) ──
  const w1Antes = await recorrido(e.w1);
  await seleccionar([e.K1, e.S1]);
  n = await pasos();
  await arrastrar(-6, 0, -4, 3);
  const corrido = (s) => s.split(",").map((v, i) => Number(v) + (i % 2 === 0 ? 2 : 3)).join(",");
  comprobar(
    "un grupo con cables internos y externos: un paso, el interno se traslada entero y todo queda sano",
    (await pasos()) === n + 1 && (await recorrido(e.w1)) === corrido(w1Antes) && (await sana()) === "bien",
    `${await recorrido(e.w1)} · ${await sana()}`,
  );
  await p.esc();
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z del grupo, exacto", (await documento()) === docRef);

  // ── T en cadena: K1 y H0 juntos (w3 rígido): wB sigue a su T y wC a la de wB ──
  const [bAntes, cAntes] = [await recorrido(e.wB), await recorrido(e.wC)];
  await seleccionar([e.K1, e.H0]);
  n = await pasos();
  await arrastrar(-6, 0, -5, 0);
  const [bDespues, cDespues] = [await recorrido(e.wB), await recorrido(e.wC)];
  comprobar(
    "T en cadena: la derivación y la derivación de la derivación siguen, sobre su anfitrión",
    (await pasos()) === n + 1 && bDespues !== bAntes && cDespues !== cAntes && (await sana()) === "bien",
    `wB ${bAntes} → ${bDespues} · wC ${cAntes} → ${cDespues} · ${await sana()}`,
  );
  await p.esc();
  await tecla(Z, CTRL);
  d = await distintos("ref");
  comprobar("Ctrl+Z de la cadena, exacto y sin restos", (await documento()) === docRef && d === 0, `${d} píxeles distintos`);

  // ── Soltar donde no vale: K1 sobre S1 ──
  n = await pasos();
  await apretar(-6, 0);
  await llevar(-6, 0, 0, 0);
  const pistaRechazo = (await pista()) ?? "";
  await soltar(0, 0);
  const avisoRechazo = (await aviso()) ?? "";
  // K1 quedó seleccionado (se apretó sobre él): sin selección, como la foto de referencia.
  await p.esc();
  d = await distintos("ref");
  comprobar(
    "soltar donde no vale: la pista y el aviso dicen por qué (borne sobre borne, sin ids)",
    pistaRechazo.startsWith("No se puede mover acá: el borne K1 · A1 quedaría sobre el borne S1 · 13") &&
      avisoRechazo === pistaRechazo &&
      !CON_IDS.test(avisoRechazo),
    `${pistaRechazo} / ${avisoRechazo}`,
  );
  comprobar(
    "y no da paso, el documento queda igual y sin restos",
    (await pasos()) === n && (await documento()) === docRef && d === 0 && (await limpio()),
    `${d} píxeles distintos${await donde("ref")}`,
  );

  // ── Cuerpo sobre cuerpo: K1 a (1, 0), su caja (x 0…2) sobre la de S1 (x −2…2), sin bornes encima ──
  n = await pasos();
  await apretar(-6, 0);
  await llevar(-6, 0, 1, 0);
  const pistaEncima = (await pista()) ?? "";
  const cruces = await p.evaluar(
    `JSON.stringify((bornera.editor.planArrastre()?.r.rechazo?.conflictos ?? []).filter((c) => c.clave.startsWith("cuerpoCuerpo|")).map((c) => [c.x, c.y]))`,
  );
  await soltar(1, 0);
  const avisoEncima = (await aviso()) ?? "";
  await p.esc();
  d = await distintos("ref");
  comprobar(
    "K1 sobre S1: la previa marca la ✕ y la barra dice por qué, sin ids",
    pistaEncima === "No se puede mover acá: K1 quedaría encima de S1." && cruces === "[[1,0]]" && avisoEncima === pistaEncima,
    `${pistaEncima} / ${cruces} / ${avisoEncima}`,
  );
  comprobar(
    "y soltar no da paso, el documento queda igual y sin restos",
    (await pasos()) === n && (await documento()) === docRef && d === 0 && (await limpio()),
    `${d} píxeles distintos${await donde("ref")}`,
  );

  // ── El menú contextual: se suprime durante el gesto; fuera, no ──
  await p.evaluar(`(() => { globalThis.__menu = []; if (!globalThis.__menuPuesto) { globalThis.__menuPuesto = true;
    addEventListener("contextmenu", (ev) => globalThis.__menu.push(ev.defaultPrevented)); } })()`);
  const menu = () => p.evaluar("JSON.stringify(globalThis.__menu)");
  const derechoEn = async (gx, gy, botonesAntes) => {
    const q = await a(gx, gy);
    await p.mouse("mousePressed", q.x, q.y, { boton: "right", botones: botonesAntes | 2 });
    await p.mouse("mouseReleased", q.x, q.y, { boton: "right", botones: botonesAntes });
    await esperar(30);
  };

  // ── Cortes del gesto: todo vuelve exacto, sin paso y sin restos ──
  const cortes = [
    ["Esc", async () => p.esc()],
    ["botón derecho", async () => derechoEn(-6, 3, 1)],
    [
      // F5 no cambia de modo durante un gesto (T11); el botón de modo sí puede
      // llegar (con el teclado, o un clic con otro puntero).
      "cambio de modo (botón Simular)",
      async () => {
        await p.evaluar(`document.querySelector(".modo button.play").click()`);
        await esperar(50);
      },
    ],
    // El pointerup se pierde: la ventana pierde el foco, se pierde la captura
    // del puntero, o llega otro apretar sin haber soltado.
    [
      "la ventana pierde el foco (blur)",
      async () => {
        await p.evaluar(`window.dispatchEvent(new Event("blur"))`);
        await esperar(30);
      },
    ],
    [
      "se pierde la captura (lostpointercapture)",
      async () => {
        await p.evaluar(`document.querySelector("canvas[aria-label^=Lienzo]").dispatchEvent(new PointerEvent("lostpointercapture", { pointerId: 1 }))`);
        await esperar(30);
      },
    ],
    [
      "pointerup perdido (otro apretar)",
      async () => {
        const q = await a(-6, 3);
        await p.evaluar(`document.querySelector("canvas[aria-label^=Lienzo]").dispatchEvent(new PointerEvent("pointerdown",
          { pointerId: 1, isPrimary: true, pointerType: "mouse", button: 0, buttons: 1, clientX: ${q.x}, clientY: ${q.y}, bubbles: true, cancelable: true }))`);
        await esperar(30);
      },
    ],
    [
      "cambio de escena (Ctrl+Shift+B)",
      async () => {
        await tecla(B, CTRL | MAYUS);
        await p.esperarA("bornera.activo() !== bornera.editor");
      },
    ],
  ];
  let menuEnGesto = null;
  // F5 en medio del gesto no cambia de modo (T11): el arrastre sigue y Esc lo corta.
  await apretar(-6, 0);
  await llevar(-6, 0, -6, 3);
  await tecla(F5);
  const modoTrasF5 = await p.evaluar(`document.querySelector(".modo button.play").getAttribute("aria-pressed")`);
  const sigue = await p.evaluar("bornera.editor.arrastrando");
  await p.esc();
  await soltar(-6, 3);
  comprobar("F5 en medio del arrastre no cambia de modo y el arrastre sigue", modoTrasF5 === "false" && sigue === true, `${modoTrasF5} ${sigue}`);
  for (const [cual, cortar] of cortes) {
    n = await pasos();
    await apretar(-6, 0);
    await llevar(-6, 0, -6, 3);
    const arrastrando = await p.evaluar("bornera.editor.arrastrando");
    if (cual === "botón derecho") await p.evaluar("globalThis.__menu = []");
    await cortar();
    if (cual === "botón derecho") menuEnGesto = await menu();
    await soltar(-6, 3);
    // Volver a donde estaba: Editar y el documento.
    if (cual.startsWith("cambio de modo")) {
      await p.evaluar(`document.querySelector(".modo button.detener").click()`);
      await p.esperarA(`document.querySelector(".estado .modo.simulando") === null`);
    }
    if (cual.startsWith("cambio de escena")) {
      for (let i = 0; i < 5 && (await p.evaluar("bornera.activo() !== bornera.editor")); i++) await tecla(B, CTRL | MAYUS);
      await p.esperarA("bornera.activo() === bornera.editor");
      await camara(-6, -1);
    }
    await p.esc();
    d = await distintos("ref");
    comprobar(
      `${cual} en medio del arrastre: todo vuelve exacto, sin paso y sin restos`,
      arrastrando && (await pasos()) === n && (await documento()) === docRef && (await limpio()) && d === 0,
      `arrastrando ${arrastrando} · pasos ${await pasos()}/${n} · ${d} píxeles distintos${await donde("ref")}`,
    );
  }
  await p.evaluar("globalThis.__menu = []");
  await derechoEn(-30, -12, 0);
  const menuFuera = await menu();
  if (menuEnGesto === "[]" && menuFuera === "[]") {
    // El navegador no mandó contextmenu por el botón derecho de CDP: se prueba el manejador con un evento sintético.
    const r = await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]");
      const enGesto = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, buttons: 1 });
      const fuera = new MouseEvent("contextmenu", { bubbles: true, cancelable: true, buttons: 0 });
      cv.dispatchEvent(enGesto); cv.dispatchEvent(fuera); return [enGesto.defaultPrevented, fuera.defaultPrevented]; })()`);
    comprobar("menú contextual (evento sintético): suprimido con el botón apretado, normal sin gesto", r[0] === true && r[1] === false, JSON.stringify(r));
  } else {
    comprobar("el menú contextual se suprime durante el gesto", menuEnGesto !== "[]" && !menuEnGesto.includes("false"), menuEnGesto);
    comprobar("y fuera del gesto, sin herramienta, sale normal", menuFuera === "[false]", menuFuera);
  }
  // Un menú que se haya abierto no debe quedar tapando: Esc.
  await p.esc();

  // ── Selección mezclada: R, Mayús+R, M, Supr; Ctrl+Z y Ctrl+Y ──
  await seleccionar([e.K1, e.w1, e.w2]);
  n = await pasos();
  const trasCada = [];
  for (const [k, mods] of [
    [R, 0],
    [R, MAYUS],
    [M, 0],
  ]) {
    await tecla(k, mods);
    trasCada.push([await pasos(), await sana()]);
  }
  comprobar(
    "selección mezclada (K1 y sus dos cables): R, Mayús+R y M dan un paso cada uno, todo sano",
    trasCada.every(([k, s], i) => k === n + i + 1 && s === "bien"),
    JSON.stringify(trasCada) + " · " + ((await aviso()) ?? ""),
  );
  await tecla(SUPR);
  comprobar(
    "Supr borra la selección mezclada en un paso",
    (await pasos()) === n + 4 && (await p.evaluar(`!bornera.editor.escena.obtenerCable("${e.w1}") && !bornera.editor.escena.obtener("${e.K1}")`)),
  );
  await p.esc();
  await foto("mezcla");
  const docMezcla = await documento();
  for (let i = 0; i < 4; i++) await tecla(Z, CTRL);
  d = await distintos("ref");
  comprobar("cuatro Ctrl+Z devuelven todo exacto y sin restos", (await documento()) === docRef && d === 0, `${d} píxeles distintos`);
  for (let i = 0; i < 4; i++) await tecla(Y, CTRL);
  d = await distintos("mezcla");
  comprobar("cuatro Ctrl+Y dan lo mismo que antes", (await documento()) === docMezcla && d === 0, `${d} píxeles distintos`);
  for (let i = 0; i < 4; i++) await tecla(Z, CTRL);
  const avisosConIds = (await aviso()) ?? "";
  comprobar("los avisos no muestran ids internos", !CON_IDS.test(avisosConIds), avisosConIds);

  // ── Colocar sobre un cable no coloca ──
  const lampara = await p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === "Lámpara");
    e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await p.clic(lampara);
  n = await pasos();
  const sobreCable = await a(-3, 5); // el tramo de abajo de w2
  await p.mouse("mouseMoved", sobreCable.x, sobreCable.y);
  await esperar(30);
  const pistaColocar = (await pista()) ?? "";
  await p.clic(sobreCable);
  comprobar(
    "colocar una lámpara sobre un cable no coloca y la barra dice por qué",
    (await pasos()) === n && pistaColocar.startsWith("No se puede colocar acá: ") && !CON_IDS.test(pistaColocar),
    pistaColocar,
  );
  await p.esc();
  d = await distintos("ref");
  comprobar("después de Esc, sin restos de la previa", (await documento()) === docRef && d === 0, `${d} píxeles distintos`);

  // ── W: con el tramo en curso, un toque propio dice en la barra cómo salir ──
  n = await pasos();
  await tecla(W);
  for (const [x, y] of [[3, -10], [8, -10], [8, -7], [6, -7]]) await p.clic(await a(x, y));
  // (6, −12) y no −13: con las reglas (I5b2) el lienzo tiene 16 px menos de alto.
  const cruce = await a(6, -12);
  await p.mouse("mouseMoved", cruce.x, cruce.y);
  await esperar(30);
  const pistaW = (await pista()) ?? "";
  await p.esc();
  await p.esc();
  comprobar(
    "W: la barra dice por qué se rechaza un toque propio y cómo salir",
    pistaW === "El cable se cruzaría consigo mismo: fijá el codo en otro lado, o quitá el último con Retroceso (Esc cancela el cable)." &&
      (await pasos()) === n &&
      (await documento()) === docRef,
    pistaW,
  );
  d = await distintos("ref");
  comprobar("después de Esc, sin restos del cable en curso", d === 0, `${d} píxeles distintos${await donde("ref")}`);

  // ── Sin restos con la escena corrida (10, 20): soltar, deshacer y rehacer ──
  await volver();
  await armar(10, 20);
  await camara(4, 19);
  await p.esc();
  await foto("corrida");
  const docCorrida = await documento();
  n = await pasos();
  await arrastrar(4, 20, 4, 23);
  comprobar("con la escena corrida, arrastrar K1 es un paso y queda sano", (await pasos()) === n + 1 && (await sana()) === "bien", await sana());
  await p.esc();
  await foto("corrida-movida");
  await tecla(Z, CTRL);
  d = await distintos("corrida");
  comprobar("con la escena corrida, Ctrl+Z sin restos", (await documento()) === docCorrida && d === 0, `${d} píxeles distintos`);
  await tecla(Y, CTRL);
  d = await distintos("corrida-movida");
  comprobar("con la escena corrida, Ctrl+Y sin restos", d === 0, `${d} píxeles distintos`);
  await volver();

  // ── La prueba automática de la netbook, corta, sobre la escena con cables ──
  // Los 40 del grupo del centro: mayoría de pasos válidos (si no, falla), un
  // soltar que da paso, soltar con todo y el tope. 0,4 s por combinación, al 58 %.
  for (let i = 0; i < 4; i++) await p.tecla("B", "KeyB", 66, CTRL | MAYUS);
  await p.esperarA("bornera.activo()?.escena.cantidadCables === 3030");
  const docCables = await p.evaluar("JSON.stringify(bornera.activo().documento.hojas)");
  const tabla = await p.evaluar(`bornera.diagnosticarArrastre({ duracionMs: 400, zooms: [0.58] }).catch((e) => "FALLÓ: " + e.message)`);
  const fila = tabla.split("\n").find((l) => l.includes("completos con caché")) ?? "";
  const validos = Number(/· (\d+) válidos · ✕ (\d+)/.exec(fila)?.[1] ?? 0);
  const rechazados = Number(/· (\d+) válidos · ✕ (\d+)/.exec(fila)?.[2] ?? 0);
  comprobar(
    "la prueba de la netbook con cables corre: mayoría de pasos válidos, soltar los 40 da paso, tope y aceptación",
    !tabla.startsWith("FALLÓ") &&
      validos > rechazados &&
      tabla.includes("**Soltar los 40 en (3, 2)**: un paso") &&
      tabla.includes("| 300 |") &&
      tabla.includes("**Aceptación T14a**"),
    tabla.startsWith("FALLÓ") ? tabla : fila,
  );
  console.log(`  ·   prueba de la netbook (corta) en la PC: ${validos} pasos válidos, ${rechazados} rechazados`);
  // Arrastrar con todo seleccionado: fila con el paso de la previa y su criterio (< 33 ms en la netbook).
  const filaTodo = tabla.split("\n").find((l) => l.startsWith("**Arrastrar con todo seleccionado**")) ?? "";
  const pasoTodo = /previa ([\d,]+) \/ ([\d,]+) ms \(mediana \/ máx\., (\d+) puntos/.exec(filaTodo);
  comprobar(
    "la prueba de la netbook mide el paso de la previa con todo seleccionado (12 puntos) y lo suma a la aceptación",
    pasoTodo !== null && pasoTodo[3] === "12" && /^- [✓✗] paso de la previa con todo seleccionado [\d,]+ ms \(mediana\) < 33$/m.test(tabla),
    filaTodo || tabla,
  );
  const soltarTodo = /\*\*Soltar con todo seleccionado\*\* \(\d+\): comando ([\d,]+) ms · primer cuadro ([\d,]+) ms/.exec(tabla);
  if (pasoTodo && soltarTodo)
    console.log(
      `  ·   con todo seleccionado en la PC: paso de la previa ${pasoTodo[1]} / ${pasoTodo[2]} ms, soltar ${soltarTodo[1]} + ${soltarTodo[2]} ms`,
    );
  comprobar("y deja la escena como estaba", (await p.evaluar("JSON.stringify(bornera.activo().documento.hojas)")) === docCables);
  for (let i = 0; i < 2; i++) await p.tecla("B", "KeyB", 66, CTRL | MAYUS);
  await p.esperarA("bornera.activo() === bornera.editor");
}
