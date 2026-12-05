// I5b2: reglas en mm, barra de estado y tema oscuro siempre (docs/plan-I5b.md
// §5–§8, §11 y §16), en `npm run dev`.
//
// Comprueba:
//  1. A 1024×600: reglas de 16 px arriba y a la izquierda, lienzo de 776×478.
//  2. Barra de estado: X/Y en mm («X 25,0 mm · Y 27,5 mm»), cuadrícula 2,5
//     mm, ajuste, zoom de la cámara.
//  3. Las reglas marcan en mm: las marcas largas caen donde `marcasRegla`
//     dice, también después de un pan y de un zoom; la línea del mouse sigue
//     al mouse.
//  4. El cuadro único es solo para mostrar (ajuste 2): un pointermove mueve
//     al instante la previa de Colocar (con el ajuste a la grilla) y el
//     cursor del cable; la barra de estado se pone al día en el cuadro
//     siguiente, una sola vez aunque lleguen 3 pointermove.
//  5. Ver › Reglas las oculta y lo recuerda al volver a abrir (D-4 A).
//  6. Tema: oscuro siempre (sin data-tema); ΔE00 contra el lienzo ≥ 30 de
//     fase, neutro, espera, disparo, selección, borne y encendida, y ≥ 15
//     entre disparo/conflicto y encendida/borne (§7). El claro sigue andando
//     por la opción interna y se pinta distinto.
//  7. 1024×600 y 800×480: la barra de estado entra sin cortarse.
//  8. El Cable salió del panel Componentes (queda en la barra y en Insertar).

import { esperar } from "./cdp.mjs";
import { deltaE00 } from "./color.mjs";

export const nombre = "I5b2: reglas en mm, barra de estado y tema oscuro";

const info = (texto) => console.log(`  ·   ${texto}`);
const LIENZO = "canvas[aria-label^=Lienzo]";

export default async function (p, comprobar, { cargar }) {
  try {
    await probar(p, comprobar, cargar);
  } finally {
    // Que las reglas queden a la vista para los demás humos (localStorage sobrevive a `abrir`).
    await p.evaluar(`localStorage.removeItem("bornera.reglas"); localStorage.removeItem("bornera.config")`).catch(() => undefined);
    await p.tema("oscuro").catch(() => undefined);
  }
}

async function probar(p, comprobar, cargar) {
  const reglas = await cargar("/src/ui/reglas.ts");
  const url = await p.evaluar("location.href");
  const cuadros = (n = 2) => p.evaluar(`new Promise((r) => { let k = ${n}; const f = () => (--k <= 0 ? r(true) : requestAnimationFrame(f)); requestAnimationFrame(f); })`);
  const camara = () => p.evaluar(`(() => { const c = bornera.activo().vista.camara; return { x: c.x, y: c.y, zoom: c.zoom }; })()`);
  const texto = (clase) => p.evaluar(`document.querySelector("footer.estado .dato.${clase}")?.textContent.trim() ?? null`);

  // ── 1. Tamaños ──
  const medidas = () =>
    p.evaluar(`(() => { const caja = (s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };
      return { sup: caja(".regla.sup"), izq: caja(".regla.izq"), lienzo: caja("${LIENZO}") }; })()`);
  const m = await medidas();
  comprobar("1. reglas de 16 px: la de arriba de 16 de alto, la de la izquierda de 16 de ancho", m.sup?.[1] === 16 && m.izq?.[0] === 16, JSON.stringify(m));
  comprobar("1. a 1024×600 el lienzo mide 776×478 (494 − 16 de alto, 792 − 16 de ancho)", m.lienzo?.[0] === 776 && m.lienzo?.[1] === 478, JSON.stringify(m.lienzo));

  // ── 2. Barra de estado ──
  const p1011 = await p.punto(10, 11);
  await p.mouse("mouseMoved", p1011.x, p1011.y);
  await cuadros();
  comprobar("2. con el mouse en (10, 11): «X 25,0 mm · Y 27,5 mm»", (await texto("coordenadas")) === "X 25,0 mm · Y 27,5 mm", await texto("coordenadas"));
  comprobar("2. cuadrícula de 2,5 mm y ajuste", (await texto("cuadricula")) === "Cuadrícula: 2,5 mm" && (await texto("ajuste")) === "Ajuste: sí");
  comprobar("2. el zoom de la barra es el de la cámara", (await texto("zoom")) === `Zoom ${Math.round((await camara()).zoom * 100)} %`, await texto("zoom"));
  const pNeg = await p.punto(-4, -2);
  await p.mouse("mouseMoved", pNeg.x, pNeg.y);
  await cuadros();
  comprobar("2. negativos con el signo menos: «X −10,0 mm · Y −5,0 mm»", (await texto("coordenadas")) === "X −10,0 mm · Y −5,0 mm", await texto("coordenadas"));

  // ── 3. Las reglas en mm, tras pan y zoom ──
  /** Para la regla de arriba: las marcas largas (números) están pintadas y entre dos marcas chicas no hay nada. */
  const revisarRegla = async (que) => {
    const c = await camara();
    const ancho = (await medidas()).lienzo[0];
    const ms = reglas.marcasRegla(c.x, ancho, c.zoom).filter((x) => x.px >= 2 && x.px <= ancho - 2);
    const numeros = ms.filter((x) => x.tipo === "numero").map((x) => Math.round(x.px));
    const pasos = reglas.pasosRegla(c.zoom);
    const r = await p.evaluar(`(() => {
      const cv = document.querySelector(".regla.sup canvas"), dpr = cv.width / cv.getBoundingClientRect().width;
      const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      const px = (x, y) => { const i = (Math.round(y * dpr) * cv.width + Math.round(x * dpr)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
      const fondo = px(1, 3);
      const distinto = (a) => Math.abs(a[0] - fondo[0]) + Math.abs(a[1] - fondo[1]) + Math.abs(a[2] - fondo[2]) > 30;
      // Altura 8: solo la llega la marca larga (la media mide 6, la chica 3).
      const largas = ${JSON.stringify(numeros)}.map((x) => distinto(px(x, 8)));
      const marcas = ${JSON.stringify(ms.map((x) => x.px))};
      let vacios = 0, mal = 0;
      for (let i = 1; i < marcas.length; i++) { const medio = (marcas[i - 1] + marcas[i]) / 2; if (marcas[i] - marcas[i - 1] < 6) continue; vacios++; if (distinto(px(medio, 14))) mal++; }
      return { largas, vacios, mal };
    })()`);
    comprobar(
      `3. ${que}: números cada ${pasos.numero} mm y marcas cada ${String(pasos.marca).replace(".", ",")} mm donde dice la escala (${numeros.length} números)`,
      numeros.length > 0 && r.largas.every(Boolean) && r.mal === 0,
      JSON.stringify({ c, numeros, r }),
    );
  };
  await revisarRegla("al abrir");
  const lz = await p.caja(LIENZO);
  // Pan con el botón del medio.
  await p.mouse("mouseMoved", lz.cx, lz.cy);
  await p.mouse("mousePressed", lz.cx, lz.cy, { boton: "middle", botones: 4 });
  for (let i = 1; i <= 6; i++) await p.mouse("mouseMoved", lz.cx - 23 * i, lz.cy - 9 * i, { boton: "middle", botones: 4 });
  await p.mouse("mouseReleased", lz.cx - 138, lz.cy - 54, { boton: "middle" });
  await cuadros();
  await revisarRegla("después de un pan");
  for (const [deltaY, que] of [
    [-600, "acercado"],
    [1500, "alejado"],
    [2500, "alejado al mínimo"],
  ]) {
    await p.rueda(lz.cx, lz.cy, deltaY);
    await cuadros(3);
    await revisarRegla(`${que} (zoom ${Math.round((await camara()).zoom * 100)} %)`);
  }
  await p.tecla("f", "KeyF", 70);
  await cuadros();
  // La línea del mouse.
  await p.mouse("mouseMoved", lz.x + 123, lz.y + 77);
  await cuadros();
  const lineas = await p.evaluar(`[".regla.sup .linea", ".regla.izq .linea"].map((s) => { const e = document.querySelector(s); return [e.style.display, e.style.transform]; })`);
  comprobar("3. la línea del mouse en las reglas sigue al mouse (123, 77)", lineas[0][0] === "" && lineas[0][1] === "translateX(123px)" && lineas[1][1] === "translateY(77px)", JSON.stringify(lineas));
  await p.mouse("mouseMoved", lz.x - 30, lz.y + 50);
  await cuadros();
  const fuera = await p.evaluar(`document.querySelector(".regla.sup .linea").style.display`);
  comprobar("3. fuera del lienzo, la línea se oculta y la barra dice «X – · Y –»", fuera === "none" && (await texto("coordenadas")) === "X – · Y –", `${fuera} · ${await texto("coordenadas")}`);

  // ── 4. Ajuste 2: lo de las herramientas, en cada evento; lo que se muestra, una vez por cuadro ──
  const lampara = await p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === "Lámpara"); e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
  await p.clic(lampara);
  await cuadros();
  info(`herramienta después del clic en Lámpara: ${await p.evaluar("bornera.editor.herramienta?.modo ?? null")}`);
  const enMismoEvento = (herramienta) =>
    p.evaluar(`(() => { const cv = document.querySelector("${LIENZO}"), r = cv.getBoundingClientRect(), cam = bornera.activo().vista.camara;
      const mover = (gx, gy) => { const q = cam.aPantalla(gx, gy); cv.dispatchEvent(new PointerEvent("pointermove", { clientX: r.left + q.x, clientY: r.top + q.y, pointerId: 1, pointerType: "mouse", isPrimary: true, bubbles: true })); };
      const ver = () => (${herramienta});
      const barra = () => document.querySelector("footer.estado .dato.coordenadas").textContent.trim();
      const antes = barra();
      mover(6.2, 4.9); const a = ver();
      mover(7.1, 5.3); const b = ver();
      mover(8.4, 6.2); const c = ver();
      const enElEvento = barra();
      return new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo({ a, b, c, antes, enElEvento, despues: barra() }))));
    })()`);
  const contar = () => p.evaluar(`bornera.contadoresMuestra?.() ?? null`);
  const c0 = await contar();
  const colocar = await enMismoEvento(`(() => { const v = bornera.editor.herramienta?.previa; return v ? [v.x, v.y] : null; })()`);
  const c1 = await contar();
  comprobar(
    "4. Colocar: cada pointermove mueve la previa en el acto, ajustada a la grilla (6, 5) → (7, 5) → (8, 6)",
    JSON.stringify([colocar.a, colocar.b, colocar.c]) === JSON.stringify([[6, 5], [7, 5], [8, 6]]),
    JSON.stringify(colocar),
  );
  comprobar(
    "4. la barra de estado no cambia en el evento y se pone al día en el cuadro siguiente (8,4 → «X 21,0 mm · Y 15,5 mm»)",
    colocar.enElEvento === colocar.antes && colocar.despues === "X 21,0 mm · Y 15,5 mm",
    JSON.stringify(colocar),
  );
  comprobar("4. 3 pointermove en un cuadro: 1 actualización de la barra", c0 !== null && c1 !== null && c1.actualizacionesEstado - c0.actualizacionesEstado === 1, JSON.stringify({ c0, c1 }));
  await p.esc();
  await p.tecla("w", "KeyW", 87);
  await cuadros();
  const cable = await enMismoEvento(`(() => { const u = bornera.editor.herramienta?.ultimo; return u ? [Math.round(u.x * 10) / 10, Math.round(u.y * 10) / 10] : null; })()`);
  comprobar(
    "4. Cable: cada pointermove llega en el acto a la herramienta (6,2; 4,9) → (7,1; 5,3) → (8,4; 6,2)",
    JSON.stringify([cable.a, cable.b, cable.c]) === JSON.stringify([[6.2, 4.9], [7.1, 5.3], [8.4, 6.2]]),
    JSON.stringify(cable),
  );
  await p.esc();
  await cuadros();

  // ── 5. Ver › Reglas, recordado ──
  const verReglas = async () => {
    const ver = await p.caja('nav.menu-principal [data-menu="2"]');
    await p.clic({ x: ver.cx, y: ver.cy });
    await esperar(60);
    const op = await p.evaluar(`(() => { const o = [...document.querySelectorAll("nav.menu-principal .opcion")].find((e) => e.querySelector(".texto")?.textContent === "Reglas"); if (!o) return null; const r = o.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, marcada: o.getAttribute("aria-checked") }; })()`);
    if (!op) throw new Error("No está Ver › Reglas.");
    await p.clic(op);
    await cuadros();
    return op.marcada;
  };
  const marcadaAntes = await verReglas();
  const ocultas = await medidas();
  comprobar("5. Ver › Reglas estaba marcada y al elegirla se ocultan: el lienzo vuelve a 792×494", marcadaAntes === "true" && ocultas.sup === null && ocultas.izq === null && ocultas.lienzo[0] === 792 && ocultas.lienzo[1] === 494, JSON.stringify({ marcadaAntes, ocultas }));
  await p.abrir(url);
  comprobar("5. al volver a abrir siguen ocultas", (await medidas()).sup === null);
  await verReglas();
  await p.abrir(url);
  const devuelta = await medidas();
  comprobar("5. se muestran de nuevo y al volver a abrir siguen a la vista", devuelta.sup?.[1] === 16 && devuelta.lienzo?.[0] === 776, JSON.stringify(devuelta));

  // ── 6. Tema ──
  comprobar("6. oscuro siempre: <html> sin data-tema", (await p.evaluar(`document.documentElement.dataset.tema ?? null`)) === null);
  const colores = () =>
    p.evaluar(`(() => { const cv = document.querySelector("${LIENZO}"), img = cv.getContext("2d").getImageData(0, 0, 40, 40).data;
      // El fondo pintado: el color que más se repite en una esquina (los puntos de la grilla son pocos).
      const cuenta = new Map(); for (let i = 0; i < img.length; i += 4) { const k = img[i] + "," + img[i + 1] + "," + img[i + 2]; cuenta.set(k, (cuenta.get(k) ?? 0) + 1); }
      const d = [...cuenta.entries()].sort((a, b) => b[1] - a[1])[0][0].split(",").map(Number);
      const css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim();
      return { fondoPintado: [d[0], d[1], d[2]], lienzo: v("--lienzo"), fase: v("--sim-fase"), neutro: v("--sim-neutro"), espera: v("--sim-espera"), disparo: v("--sim-disparo"),
        seleccion: v("--acento"), borne: v("--borne"), encendida: v("--sim-encendida"), conflicto: v("--conflicto"), regla: v("--regla"), menu: v("--menu") }; })()`);
  await cuadros(3);
  const k = await colores();
  const dLienzo = Object.fromEntries(["fase", "neutro", "espera", "disparo", "seleccion", "borne", "encendida"].map((n) => [n, Math.round(deltaE00(k[n], k.fondoPintado) * 10) / 10]));
  info(`oscuro: lienzo pintado rgb(${k.fondoPintado.join(", ")}) (token ${k.lienzo}); ΔE00 contra el lienzo ${JSON.stringify(dLienzo)}`);
  comprobar("6. el lienzo se pinta con --lienzo (#090b0e, de la maqueta)", deltaE00(k.fondoPintado, k.lienzo) < 2, JSON.stringify(k.fondoPintado));
  comprobar("6. ΔE00 ≥ 30 contra el lienzo: fase, neutro, espera, disparo, selección, borne y encendida", Object.values(dLienzo).every((x) => x >= 30), JSON.stringify(dLienzo));
  const pares = { "disparo/conflicto": deltaE00(k.disparo, k.conflicto), "encendida/borne": deltaE00(k.encendida, k.borne) };
  info(`oscuro: pares ${JSON.stringify(Object.fromEntries(Object.entries(pares).map(([n, x]) => [n, Math.round(x * 10) / 10])))}`);
  comprobar("6. ΔE00 ≥ 15 entre disparo/conflicto y encendida/borne", Object.values(pares).every((x) => x >= 15), JSON.stringify(pares));
  await p.captura("i5b2-oscuro");
  await p.tema("claro");
  await cuadros();
  const kc = await colores();
  const reglaClara = await p.evaluar(`(() => { const cv = document.querySelector(".regla.sup canvas"), d = cv.getContext("2d").getImageData(2, 2, 1, 1).data; return [d[0], d[1], d[2]]; })()`);
  comprobar("6. el claro (opción interna) sigue andando: lienzo y regla se repintan claros", deltaE00(kc.fondoPintado, kc.lienzo) < 2 && kc.lienzo === "#fbfbfc" && deltaE00(reglaClara, kc.regla) < 2, JSON.stringify({ kc: kc.fondoPintado, reglaClara }));
  await p.captura("i5b2-claro");
  await p.tema("oscuro");
  await cuadros();
  const reglaOscura = await p.evaluar(`(() => { const cv = document.querySelector(".regla.sup canvas"), d = cv.getContext("2d").getImageData(2, 2, 1, 1).data; return [d[0], d[1], d[2]]; })()`);
  comprobar("6. al volver al oscuro, la regla vuelve a --regla (#0e1013)", deltaE00(reglaOscura, "#0e1013") < 2, JSON.stringify(reglaOscura));

  // ── 7. La barra de estado entra ──
  for (const [ancho, alto] of [
    [1024, 600],
    [800, 480],
  ]) {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
    await esperar(150);
    await p.mouse("mouseMoved", 300, 200);
    await cuadros();
    const b = await p.evaluar(`(() => { const f = document.querySelector("footer.estado"), r = f.getBoundingClientRect();
      const cortados = [...f.querySelectorAll(".modo, .dato, .avisos")].filter((e) => { const q = e.getBoundingClientRect(); return q.right > r.right + 0.5 || e.scrollWidth > e.clientWidth + 1; }).map((e) => e.className);
      return { cortados, alto: Math.round(r.height), reglas: !!document.querySelector(".regla.sup") }; })()`);
    comprobar(`7. ${ancho}×${alto}: barra de estado de 24 px, nada cortado, reglas a la vista`, b.cortados.length === 0 && b.alto === 24 && b.reglas, JSON.stringify(b));
    await p.captura(`i5b2-${ancho}`);
  }
  await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false });
  await esperar(150);

  // ── 8. Cable fuera del panel ──
  const cableEn = await p.evaluar(`({ panel: [...document.querySelectorAll('aside[aria-label="Paleta de componentes"] button')].some((b) => /cable/i.test(b.textContent)), barra: !!document.querySelector('header.barra button[aria-label="Cable"]') })`);
  comprobar("8. el Cable ya no está en el panel Componentes y sí en la barra", !cableEn.panel && cableEn.barra, JSON.stringify(cableEn));
  comprobar("sin errores en la página", p.errores.length === 0, p.errores.join(" | "));
}
