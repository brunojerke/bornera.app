// I1b: Play, Pausa, Paso y Detener en la app real (docs/plan-I1b.md §5).
//  1. Los 4 botones en los 4 estados, sin cortarse, encimarse ni cambiar de
//     lugar, a 1024×600 y a 800×480; solo el icono (desde I5b1, debajo de
//     1100 px), con nombre y tecla en el tooltip.
//  2. F5, F6 y F8: desde el lienzo, desde un campo y mantenidas; no recargan.
//  3. Entrar en Pausa desde Editar (D9 A); con una etiqueta repetida no entra.
//  4. oscilante.brn con F8 hasta «Oscila: K1».
//  5. marcha-parada.brn en Pausa: textos, contorno y S1 mantenido con F8 (D5 B).
//  6. El `.brn` y el historial no cambian.
//  7. El color de «espera» se distingue de los demás, en claro y en oscuro.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar, MAYUS } from "./cdp.mjs";

export const nombre = "Play, Pausa, Paso y Detener (I1b)";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const F8 = ["F8", "F8", 119];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

/** Los estados de la tabla del plan. */
const EDITAR = "play:sí pausa:sí paso:gris detener:gris";
const PLAY = "play:marcado pausa:sí paso:gris detener:sí";
const PAUSA = "play:sí pausa:marcado paso:gris detener:sí";
const PAUSA_ESPERA = "play:sí pausa:marcado paso:sí detener:sí";
const DETENIDA = "play:gris pausa:gris paso:gris detener:sí";

export default async function (p, comprobar) {
  await p.interceptarSelector();
  try {
    await probar(p, comprobar);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
    await p.cdp("Emulation.setEmulatedMedia", { features: [] }).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const mantener = ([key, code, vk]) => p.teclaMantenida(key, code, vk);
  const botones = () =>
    p.evaluar(`["play", "pausa", "paso", "detener"].map((n) => { const b = document.querySelector(".modo button." + n);
      return n + ":" + (b.disabled ? "gris" : b.getAttribute("aria-pressed") === "true" ? "marcado" : "sí"); }).join(" ")`);
  const es = async (descripcion, esperado) => {
    const v = await botones();
    comprobar(descripcion, v === esperado, v);
  };
  const clicEn = async (n) => {
    const k = await p.evaluar(`(() => { const r = document.querySelector(".modo button.${n}").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    await p.clic(k);
    await esperar(60);
  };
  const texto = () => p.evaluar(`document.querySelector(".estado .pista-herramienta")?.textContent ?? ""`);
  const dice = async (descripcion, esperado) => {
    const v = await texto();
    comprobar(`${descripcion}: «${esperado}»`, v === esperado, v);
  };
  const aviso = () => p.evaluar(`document.querySelector(".estado .avisos").textContent.trim()`);
  /** Etiquetas de los componentes con contorno de espera y con el de la detención. */
  const contornos = () =>
    p.evaluar(`(() => { const ed = bornera.activo(); const v = [[], []];
      for (const c of ed.documento.hojas[0].componentes) { const e = ed.escena.obtener(c.id); if (e.espera) v[0].push(c.etiqueta); if (e.marcado) v[1].push(c.etiqueta); }
      return JSON.stringify(v); })()`);
  const bobinas = () => p.evaluar(`(() => { const s = bornera.simulacion(); return JSON.stringify(s.sim.netlist.bobinas.filter((_, g) => s.sim.tension[g]).map((b) => b.etiqueta)); })()`);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const guardado = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);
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
  const apretar = async (q) => {
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(40);
  };
  const soltar = async (q) => {
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(40);
  };
  const abrir = async (archivo) => {
    await p.evaluar("bornera.editor.__anterior = true");
    p.elegirArchivo(resolve(CIRCUITOS, archivo));
    await tecla(O, CTRL);
    await p.esperarA("bornera.editor.__anterior !== true", 5000);
    await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  };
  /** Píxeles del color exacto de `--sim-espera` alrededor de la bobina K1, en el lienzo dibujado. */
  const verdes = async () => {
    const g = await p.evaluar(`(() => { const c = bornera.activo().documento.hojas[0].componentes.find((x) => x.etiqueta === "K1" && x.tipo === "contactor.bobina"); return { x: c.x, y: c.y }; })()`);
    const a = await p.punto(g.x - 3, g.y - 4);
    const b = await p.punto(g.x + 3, g.y + 4);
    return p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const r = cv.getBoundingClientRect(); const k = cv.width / r.width;
      const h = getComputedStyle(document.documentElement).getPropertyValue("--sim-espera").trim().slice(1);
      const [R, G, B] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
      const d = cv.getContext("2d").getImageData((${a.x} - r.left) * k, (${a.y} - r.top) * k, (${b.x} - ${a.x}) * k, (${b.y} - ${a.y}) * k).data;
      let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] === R && d[i + 1] === G && d[i + 2] === B) n++; return n; })()`);
  };
  const tamano = async (width, height) => {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await esperar(150);
  };
  /** Lugar de cada botón de la barra, y lo que está mal: cortado, encimado o con desborde. */
  const barra = () =>
    p.evaluar(`(() => { const b = document.querySelector(".barra"); const rs = [...b.querySelectorAll("button")].map((x) => { const r = x.getBoundingClientRect(); return { n: x.getAttribute("aria-label") ?? x.textContent.trim(), x: r.left, d: r.right, y: r.top, a: r.bottom, corte: x.scrollWidth > x.clientWidth + 1 }; });
      const mal = []; if (b.scrollWidth > innerWidth) mal.push("la barra mide " + b.scrollWidth);
      rs.forEach((r, i) => { if (r.x < 0 || r.d > innerWidth || r.y < 0 || r.a > b.getBoundingClientRect().bottom || r.corte) mal.push(r.n + " cortado");
        for (const o of rs.slice(i + 1)) if (r.x < o.d - 0.5 && o.x < r.d - 0.5) mal.push(r.n + " encima de " + o.n); });
      return { lugares: JSON.stringify(rs.map((r) => [r.n, r.x, r.d])), mal, cuantos: rs.length }; })()`);

  await p.evaluar("globalThis.__sinRecargar = true");

  // ── 1 y 3. Los estados con los botones, a los dos tamaños ──
  for (const [ancho, alto] of [
    [1024, 600],
    [800, 480],
  ]) {
    const que = `${ancho}×${alto}`;
    await tamano(ancho, alto);
    await abrir("oscilante.brn");
    const lugares = [];
    const mirar = async (estado, esperado) => {
      await es(`${que}, ${estado}`, esperado);
      const b = await barra();
      lugares.push(b.lugares);
      comprobar(`${que}, ${estado}: ningún botón cortado ni encimado (${b.cuantos} botones)`, b.mal.length === 0 && b.cuantos >= 15, JSON.stringify(b.mal));
    };
    await mirar("Editar", EDITAR);
    await clicEn("pausa");
    await mirar("entrar en Pausa desde Editar: K1 espera", PAUSA_ESPERA);
    comprobar(`${que}: al entrar en Pausa ninguna bobina se movió`, (await bobinas()) === "[]" && (await modo()) === "simular", await bobinas());
    await clicEn("detener");
    await es(`${que}: Detener vuelve a Editar`, EDITAR);
    await clicEn("play");
    await mirar("Play con oscilante: detenida", DETENIDA);
    await clicEn("detener");
    await abrir("marcha-parada.brn");
    await clicEn("play");
    await mirar("Play", PLAY);
    await clicEn("play");
    await es(`${que}: Play en Play no hace nada`, PLAY);
    await clicEn("pausa");
    await mirar("Pausa, nada espera", PAUSA);
    await clicEn("play");
    await es(`${que}: Play sale de Pausa`, PLAY);
    await clicEn("detener");
    comprobar(`${que}: ningún botón cambia de lugar entre estados`, new Set(lugares).size === 1, String(new Set(lugares).size));
    const nombres = await p.evaluar(`JSON.stringify([...document.querySelectorAll(".modo button")].map((b) => [b.title, b.getAttribute("aria-label"), getComputedStyle(b.querySelector(".texto-boton")).display !== "none"]))`);
    // Desde I5b1 (docs/plan-I5b.md §3) el texto aparece desde 1100 px: a 1024 y a 800, solo el ícono.
    const visible = ancho >= 1100;
    comprobar(
      `${que}: ${visible ? "con texto" : "solo el icono"}, y el tooltip dice el nombre y la tecla`,
      nombres === JSON.stringify([["Play (F5)", "Play", visible], ["Pausa (F6)", "Pausa", visible], ["Paso (F8)", "Paso", visible], ["Detener (F5)", "Detener", visible]]),
      nombres,
    );
    await p.captura(`barra-${ancho}`);
  }
  // I5b1: a 899 se oculta el grupo Edición y a 1100 aparece el texto de Simular.
  const bordes = [];
  for (const ancho of [899, 900, 1099, 1100]) {
    await tamano(ancho, 600);
    bordes.push((await barra()).mal);
  }
  comprobar("a 899, 900, 1099 y 1100 entra", bordes.every((m) => m.length === 0), JSON.stringify(bordes));
  await tamano(1024, 600);
  comprobar("sin Exportar PDF (I5b1, ajuste 2)", !(await p.evaluar(`!!document.querySelector('[aria-label="Exportar PDF"]')`)));

  // ── 2. Teclas ──
  await tecla(F8);
  await es("F8 en Editar no hace nada", EDITAR);
  await tecla(F6);
  await es("F6 en Editar entra en Pausa", PAUSA);
  await tecla(F8);
  await es("F8 sin nada esperando no hace nada", PAUSA);
  await tecla(F6);
  await es("F6 en Pausa vuelve a Play", PLAY);
  await tecla(F8);
  await es("F8 en Play no hace nada", PLAY);
  await mantener(F6);
  await es("F6 mantenida cuenta una vez: queda en Pausa", PAUSA);
  await tecla(F5);
  await es("F5 en Pausa detiene", EDITAR);
  await tecla(F6, CTRL);
  await tecla(F8, MAYUS);
  await es("Ctrl+F6 y Mayús+F8 no hacen nada", EDITAR);
  // Desde el campo de la etiqueta.
  await p.clic(await sobre("S1", "pulsador.na"));
  await esperar(100);
  const enfocar = () => p.evaluar(`(() => { const c = document.querySelector(".propiedades input, aside input[type=text], input[type=text]"); c?.focus(); return document.activeElement === c && c !== null; })()`);
  comprobar("el campo de la etiqueta tiene el foco", await enfocar());
  await tecla(F6);
  await es("F6 desde el campo entra en Pausa", PAUSA);
  await tecla(F5);
  await es("F5 vuelve a Editar", EDITAR);
  await p.esc();
  comprobar("ninguna tecla recargó la página", await p.evaluar("globalThis.__sinRecargar === true"));

  // ── 5. marcha-parada.brn en Pausa ──
  await abrir("marcha-parada.brn");
  const antes = [await guardado(), await historial()];
  await tecla(F6);
  await dice("al entrar en Pausa", "Pausa · Nada espera");
  const s1 = await sobre("S1", "pulsador.na");
  const s0 = await sobre("S0", "pulsador.nc");
  await apretar(s1);
  await es("S1 mantenido: Paso se puede usar", PAUSA_ESPERA);
  await dice("S1 mantenido", "Pausa · Espera K1 (entra)");
  comprobar("K1 con el contorno de espera y sin el de la detención", (await contornos()) === '[["K1"],[]]', await contornos());
  for (const tema of ["light", "dark"]) {
    await p.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: tema }] });
    await esperar(250);
    const px = await verdes();
    comprobar(`${tema === "light" ? "claro" : "oscuro"}: el contorno de K1 está dibujado en el color de espera (${px} píxeles)`, px >= 20, String(px));
    await p.captura(`espera-${tema === "light" ? "claro" : "oscuro"}`);
  }
  await p.cdp("Emulation.setEmulatedMedia", { features: [] });
  await mantener(F8);
  await dice("F8 con S1 mantenido (D5 B), mantenida: un solo Paso", "Paso 1: entró K1 · Nada espera");
  comprobar("K1 entró y ya no tiene contorno", (await bobinas()) === '["K1"]' && (await contornos()) === "[[],[]]", `${await bobinas()} ${await contornos()}`);
  await soltar(s1);
  await dice("soltar S1 empieza la cuenta de nuevo", "Pausa · Nada espera");
  await apretar(s0);
  await dice("S0 mantenido", "Pausa · Espera K1 (cae)");
  await tecla(F8);
  await dice("F8 con S0 mantenido", "Paso 1: cayó K1 · Nada espera");
  await soltar(s0);
  await apretar(s1);
  await tecla(F6);
  comprobar("volver a Play con S1 mantenido: K1 entra, sin texto ni contorno", (await bobinas()) === '["K1"]' && (await texto()) === "" && (await contornos()) === "[[],[]]", `${await bobinas()} «${await texto()}»`);
  await soltar(s1);
  await tecla(F5);

  // ── 6. El archivo no cambia ──
  comprobar("el documento y el historial, como antes", (await guardado()) === antes[0] && (await historial()) === antes[1], await historial());

  // ── 4. oscilante.brn paso a paso ──
  await abrir("oscilante.brn");
  await tecla(F6);
  await dice("oscilante en Pausa", "Pausa · Espera K1 (entra)");
  await tecla(F8);
  await dice("primer Paso", "Paso 1: entró K1 · Espera K1 (cae)");
  comprobar("K1 espera para caer, con su contorno", (await contornos()) === '[["K1"],[]]', await contornos());
  await tecla(F8);
  await dice("segundo Paso", "Simulación detenida: Oscila: K1 · F5 vuelve a Editar");
  comprobar("el aviso «Oscila: K1» y K1 marcado, sin espera", (await aviso()) === "Oscila: K1" && (await contornos()) === '[[],["K1"]]', `${await aviso()} ${await contornos()}`);
  await es("detenida: solo Detener", DETENIDA);
  await tecla(F8);
  await tecla(F6);
  await es("F8 y F6 detenida no hacen nada", DETENIDA);
  await tecla(F5);
  await es("F5 vuelve a Editar", EDITAR);

  // ── 3. Con una etiqueta repetida no entra en Pausa ──
  await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    for (const x of [0, 8]) ed.ejecutar(c.colocar(ed.documento, { tipo: "contactor.bobina", x: 40 + x, y: 40, rot: 0, espejado: false, etiqueta: "K9", params: {} })); })()`);
  await tecla(F6);
  await esperar(60);
  comprobar("con K9 repetida, Pausa no entra y avisa", (await modo()) === "editar" && (await aviso()) === "No se puede simular: K9 está repetida", await aviso());
  await es("y los botones quedan como en Editar", EDITAR);

  // ── 7. El color de «espera» ──
  for (const tema of ["light", "dark"]) {
    await p.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: tema }] });
    await esperar(100);
    const cerca = await p.evaluar(`(() => { const css = getComputedStyle(document.documentElement);
      const lab = (n) => { const h = css.getPropertyValue(n).trim().replace("#", ""); const t = h.length === 3 ? [...h].map((x) => x + x).join("") : h;
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
        const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
        return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
      const e = lab("--sim-espera");
      return Object.fromEntries(["--sim-fase", "--sim-neutro", "--sim-encendida", "--conflicto", "--aviso", "--borne", "--simbolo", "--lienzo"].map((n) => [n, Math.round(Math.hypot(...lab(n).map((v, i) => v - e[i])))])); })()`);
    console.log(`  ·   ${tema}: distancia de --sim-espera a ${JSON.stringify(cerca)}`);
    comprobar(`${tema === "light" ? "claro" : "oscuro"}: el color de espera se distingue (distancia de 40 o más) de tensión, oscila, avisos y fondo`, Object.values(cerca).every((d) => d >= 40), JSON.stringify(cerca));
  }
}
