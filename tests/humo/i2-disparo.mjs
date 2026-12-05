// I2: contorno y parpadeo de lo disparado en la app real (docs/plan-I2.md §6).
//  1. Reloj simulado: un clic en F2 (térmico) da 6 cuadros y después ninguno.
//  2. Guardamotor, fusible y corto, a 1024×600 y a 800×480: el contorno lleno.
//  3. Reloj real: termina solo; entre 1 s y 2 s, 0 cuadros.
//  4. Pausa y Paso; Detener a mitad y abrir otro archivo: sin relojes.
//  5. Animaciones apagadas (prefers-reduced-motion): 0 relojes, contorno fijo.
//  6. El color, en claro y en oscuro: medido en los píxeles del lienzo, a 40 o
//     más de fase, neutro, «oscila», «espera», bornes, avisos, símbolo y fondo.
// Con `-- --capturas=CARPETA` guarda 6 capturas: 2 temas × 2 tamaños, con
// «espera» y lo disparado a la vez, y una por tema con «oscila» y lo disparado.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "I2: contorno y parpadeo de lo disparado";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const F8 = ["F8", "F8", 119];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");
const TAMANOS = [
  [1024, 600],
  [800, 480],
];
const TEMAS = [
  ["light", "claro"],
  ["dark", "oscuro"],
];
/** Los colores con los que no se puede confundir (ajuste 1). */
const OTROS = { fase: "--sim-fase", neutro: "--sim-neutro", encendida: "--sim-encendida", oscila: "--conflicto", espera: "--sim-espera", borne: "--borne", aviso: "--aviso", simbolo: "--simbolo", fondo: "--lienzo" };

export default async function (p, comprobar) {
  await p.interceptarSelector();
  try {
    await probar(p, comprobar);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
    await p.cdp("Emulation.setEmulatedMedia", { features: [] }).catch(() => undefined);
    await p.tema("oscuro").catch(() => undefined);
    await p.cdp("Emulation.setDeviceMetricsOverride", { width: 1024, height: 600, deviceScaleFactor: 1, mobile: false }).catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const tamano = async (width, height) => {
    await p.cdp("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
    await esperar(150);
    await reposo();
  };
  const medios = async (features) => {
    await p.cdp("Emulation.setEmulatedMedia", { features });
    await esperar(150);
    await reposo();
  };
  const abrir = async (archivo) => {
    await p.evaluar("bornera.editor.__anterior = true");
    p.elegirArchivo(resolve(CIRCUITOS, archivo));
    await tecla(O, CTRL);
    await p.esperarA("bornera.editor.__anterior !== true", 5000);
    await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
    await reposo();
  };
  const idDe = (etiqueta, tipo) =>
    p.evaluar(`bornera.editor.documento.hojas[0].componentes.find((x) => x.etiqueta === ${JSON.stringify(etiqueta)} && x.tipo === ${JSON.stringify(tipo)})?.id ?? null`);
  /** La cámara en el componente `id`, con `zoom`. */
  const centrar = async (id, zoom = 1.5) => {
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]"); const c = ed.escena.obtener("${id}");
      ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(c.x, c.y, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
    await reposo();
  };
  const clic = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.escena.obtener("${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === "${id}") return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await p.mouse("mouseReleased", q.x, q.y);
  };
  const tocar = (id, polo = 0) => p.evaluar(`bornera.editor.tocarProteccion("${id}", { disparo: true, polo: ${polo} })`);
  /** [con contorno a la vista, parpadeando]. */
  const contorno = async (id) => JSON.stringify(await p.evaluar(`[bornera.editor.contornoDisparo("${id}"), bornera.editor.parpadeando]`));
  /** Un reloj simulado que anota cuántos avisos quedan; `real` vuelve al de la ventana. */
  const simulado = () => p.evaluar(`(async () => { const { RelojSimulado } = await import("/src/editor/parpadeo.ts"); globalThis.__real ??= bornera.editor.relojParpadeo; bornera.editor.relojParpadeo = globalThis.__reloj = new RelojSimulado(); })()`);
  const pendientes = () => p.evaluar("__reloj.pendientes");
  /** Cuadros dibujados desde `contar`: pasa por el aviso de la Vista. */
  const contar = () => p.evaluar(`(() => { const v = bornera.activo().vista; globalThis.__cuadros = 0; if (!v.__contando) { v.__contando = true; const f = v.alDibujar; v.alDibujar = (m) => { globalThis.__cuadros++; f?.(m); }; } })()`);
  const cuadros = () => p.evaluar("__cuadros");
  /** Cuenta los relojes de la ventana armados por el parpadeo (100 ms o menos) que siguen vivos. */
  const espiar = () =>
    p.evaluar(`(() => { const r = bornera.editor.relojParpadeo; const vivos = (globalThis.__vivos = new Set());
      bornera.editor.relojParpadeo = { ahora: () => r.ahora(), sinAnimaciones: () => r.sinAnimaciones(),
        programar: (f, ms) => { const t = r.programar(() => { vivos.delete(t); f(); }, ms); vivos.add(t); return t; },
        cancelar: (t) => { vivos.delete(t); r.cancelar(t); } }; })()`);
  const vivos = () => p.evaluar("__vivos.size");
  /** Los píxeles del contorno de `id`: cuántos hay del color exacto, y el color que más se repite sobre su línea. */
  const pixeles = async (id) => {
    const k = await p.evaluar(`(async () => { const { MARGEN_CONTORNO } = await import("/src/render/escena.ts"); const c = bornera.editor.escena.obtener("${id}"); const g = c.rotacion === 90 || c.rotacion === 270;
      const mx = (g ? c.def.tamano.alto : c.def.tamano.ancho) / 2 + MARGEN_CONTORNO, my = (g ? c.def.tamano.ancho : c.def.tamano.alto) / 2 + MARGEN_CONTORNO;
      return [c.x - mx, c.y - my, c.x + mx, c.y + my]; })()`);
    const a = await p.punto(k[0], k[1]);
    const b = await p.punto(k[2], k[3]);
    return p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const r = cv.getBoundingClientRect(); const e = cv.width / r.width;
      const x0 = Math.round((${a.x} - r.left) * e), y0 = Math.round((${a.y} - r.top) * e), x1 = Math.round((${b.x} - r.left) * e), y1 = Math.round((${b.y} - r.top) * e);
      const d = cv.getContext("2d").getImageData(x0 - 4, y0 - 4, x1 - x0 + 8, y1 - y0 + 8); const w = d.width, h = d.height;
      const hex = (i) => "#" + [0, 1, 2].map((j) => d.data[i + j].toString(16).padStart(2, "0")).join("");
      const color = getComputedStyle(document.documentElement).getPropertyValue("--sim-disparo").trim();
      let exactos = 0; for (let i = 0; i < d.data.length; i += 4) if (hex(i) === color) exactos++;
      const veces = new Map(); let lado = 0, llenos = 0;
      // El lado de arriba del marco, de esquina a esquina: 3 filas alrededor de la línea.
      for (let x = 4; x < w - 4; x++) { lado++; let si = false; for (const y of [3, 4, 5]) { const c = hex((y * w + x) * 4); veces.set(c, (veces.get(c) ?? 0) + 1); if (c === color) si = true; } if (si) llenos++; }
      return { exactos, lado, llenos, color }; })()`);
  };

  // ── 1. Reloj simulado: 6 cuadros ──
  await abrir("inversion-potencia.brn");
  const f2 = await idDe("F2", "proteccion.termico");
  const f1 = await idDe("F1", "proteccion.fusible");
  await tecla(F5);
  await esperar(80);
  await simulado();
  await centrar(f2);
  await clic(f2);
  await reposo();
  comprobar("clic en F2: disparado, con contorno, parpadeando y un solo reloj", (await contorno(f2)) === "[true,true]" && (await pendientes()) === 1, `${await contorno(f2)} ${await pendientes()}`);
  await contar();
  const visto = [];
  const porPaso = [];
  for (let i = 0; i < 6; i++) {
    const antes = await cuadros();
    await p.evaluar("__reloj.avanzar(100)");
    await reposo();
    porPaso.push((await cuadros()) - antes);
    visto.push((await pixeles(f2)).exactos >= 20);
  }
  comprobar("cada 100 ms, un cuadro: 6 en total", JSON.stringify(porPaso) === "[1,1,1,1,1,1]", JSON.stringify(porPaso));
  comprobar("en los píxeles: no, sí, no, sí, no, sí", JSON.stringify(visto) === "[false,true,false,true,false,true]", JSON.stringify(visto));
  await p.evaluar("__reloj.avanzar(10000)");
  await esperar(150);
  comprobar("después, ni un cuadro ni un reloj; el contorno queda", (await cuadros()) === 6 && (await pendientes()) === 0 && (await contorno(f2)) === "[true,false]", `${await cuadros()} ${await pendientes()}`);
  await tecla(F5);
  await esperar(80);
  comprobar("F5: Editar, sin contornos", (await modo()) === "editar" && (await p.evaluar("bornera.editor.disparados.length")) === 0);

  // ── 2. Guardamotor, diferencial, fusible y corto, a los dos tamaños ──
  const gm = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const k = c.colocar(ed.documento, { tipo: "proteccion.guardamotor", x: -40, y: 0, rot: 90, espejado: false, etiqueta: "Q9", params: {} }); ed.ejecutar(k); return k.id; })()`);
  // Desde I3 (D8 A) el clic de la sección 1 dejó F2 seleccionado, y su recuadro pisa el contorno.
  await p.evaluar("bornera.editor.seleccionarIds([])");
  await tecla(F5);
  await esperar(80);
  await simulado();
  for (const [ancho, alto] of TAMANOS) {
    await tamano(ancho, alto);
    for (const [id, que] of [
      [gm, "guardamotor girado"],
      [f1, "fusible"],
      [f2, "térmico"],
    ]) {
      await centrar(id);
      await tocar(id);
      await p.evaluar("__reloj.avanzar(1000)");
      await reposo();
      const x = await pixeles(id);
      comprobar(`${ancho}×${alto}, ${que}: contorno de trazo lleno (${x.llenos} de ${x.lado} píxeles del lado)`, x.lado > 20 && x.llenos >= x.lado - 1, JSON.stringify(x));
      await tocar(id); // se rearma o se repone
      await reposo();
      if (await p.evaluar(`bornera.editor.disparados.includes("${id}")`)) await p.evaluar(`bornera.editor.tocarProteccion("${id}", { disparo: false, polo: 0 })`);
      await reposo();
      comprobar(`${ancho}×${alto}, ${que}: rearmado, sin contorno`, (await pixeles(id)).exactos === 0 && (await pendientes()) === 0);
    }
  }
  await tamano(1024, 600);
  await tecla(F5);
  await esperar(80);
  await p.evaluar("bornera.editor.deshacer()"); // sin cambios: Abrir no pregunta

  // ── 3. Reloj real: 0 cuadros entre 1 s y 2 s ──
  await p.evaluar("bornera.editor.relojParpadeo = globalThis.__real");
  await espiar();
  await tecla(F5);
  await esperar(80);
  await centrar(f2);
  await contar();
  await clic(f2);
  await esperar(1100);
  const alSegundo = await cuadros();
  comprobar("reloj real: al segundo ya terminó, sin relojes y con el contorno", (await contorno(f2)) === "[true,false]" && (await vivos()) === 0, `${await contorno(f2)} ${await vivos()}`);
  console.log(`  ·   cuadros en el primer segundo (el clic y el parpadeo): ${alSegundo}`);
  await esperar(1000);
  comprobar("entre 1 s y 2 s, 0 cuadros", (await cuadros()) === alSegundo, `${(await cuadros()) - alSegundo}`);

  // ── 4. Detener a mitad, abrir otro archivo, Pausa y Paso ──
  await tocar(f2); // se rearma (en el térmico, el clic)
  await tocar(f2); // vuelve a disparar
  await esperar(150);
  comprobar("a mitad del parpadeo hay un reloj", (await vivos()) === 1, String(await vivos()));
  await p.clic(await p.evaluar(`(() => { const r = document.querySelector(".modo button.detener").getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`));
  await esperar(60);
  comprobar("Detener a mitad: Editar y 0 relojes", (await modo()) === "editar" && (await vivos()) === 0, `${await modo()} ${await vivos()}`);
  await tecla(F5);
  await esperar(80);
  await tocar(f2);
  await esperar(120);
  const antesDeAbrir = await vivos();
  await tecla(F5);
  await p.evaluar("globalThis.__viejo = bornera.editor");
  await abrir("inversion-corto.brn");
  comprobar("volver a Editar y abrir otro archivo a mitad: 0 relojes, el editor viejo suelto", antesDeAbrir === 1 && (await vivos()) === 0 && (await p.evaluar("__viejo.relojParpadeo === null && __viejo.vista === null && !__viejo.parpadeando")), `${antesDeAbrir} ${await vivos()}`);
  comprobar("el editor nuevo tiene su reloj", await p.evaluar("bornera.editor.relojParpadeo !== null"));

  const q1 = await idDe("Q1", "proteccion.termomagnetica_tripolar");
  const s1 = await idDe("S1", "pulsador.na");
  const s2 = await idDe("S2", "pulsador.na");
  await simulado();
  await tecla(F6);
  await esperar(80);
  await p.evaluar(`(bornera.editor.presionarPulsador("${s1}", true), bornera.editor.presionarPulsador("${s2}", true))`);
  comprobar("Pausa con S1 y S2: todavía no disparó nada", (await contorno(q1)) === "[false,false]" && (await pendientes()) === 0);
  let pasos = 0;
  while (pasos < 10 && !(await p.evaluar(`bornera.editor.disparados.includes("${q1}")`))) {
    await tecla(F8);
    await esperar(60);
    pasos++;
  }
  comprobar(`el Paso ${pasos} produce el corto: Q1 con contorno y parpadeando, en Pausa`, (await contorno(q1)) === "[true,true]" && (await pendientes()) === 1 && (await p.evaluar("bornera.simulacion().pausada")), await contorno(q1));
  await p.evaluar("__reloj.avanzar(1000)");
  comprobar("y termina fijo, sin relojes", (await contorno(q1)) === "[true,false]" && (await pendientes()) === 0);

  // ── 6. Los colores y las capturas, con «espera» y lo disparado a la vez ──
  // Se reinicia en Pausa: S1 espera a K1 (verde) y F2 dispara (violeta).
  await tecla(F5);
  await esperar(80);
  await abrir("inversion-potencia.brn");
  const f2b = await idDe("F2", "proteccion.termico");
  const s1b = await idDe("S1", "pulsador.na");
  const k1 = await idDe("K1", "contactor.bobina");
  await simulado();
  await tecla(F6);
  await esperar(80);
  await p.evaluar(`bornera.editor.presionarPulsador("${s1b}", true)`);
  await tecla(F8);
  await esperar(60);
  await p.evaluar(`bornera.editor.tocarProteccion("${f2b}")`); // K1 espera para caer
  await p.evaluar("__reloj.avanzar(1000)");
  comprobar("a la vez: F2 disparado y K1 esperando el Paso", await p.evaluar(`bornera.editor.contornoDisparo("${f2b}") && bornera.editor.escena.obtener("${k1}").espera === true`));
  for (const [tema, nombreTema] of TEMAS) {
    await p.tema(tema === "light" ? "claro" : "oscuro"); // I5b2: el claro, por la opción interna
    await medios([]);
    const todo = {};
    for (const [ancho, alto] of TAMANOS) {
      await tamano(ancho, alto);
      await centrar(f2b);
      const x = await pixeles(f2b);
      comprobar(`${nombreTema}, ${ancho}×${alto}: el contorno dibujado es ${x.color}, lleno (${x.exactos} píxeles)`, x.exactos >= 100 && x.llenos >= x.lado - 1, JSON.stringify(x));
      todo.color = x.color;
      // Las dos cosas en la misma captura.
      await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]"); const a = ed.escena.obtener("${f2b}"), b = ed.escena.obtener("${k1}");
        const z = Math.min(1.2, (cv.clientWidth - 60) / (20 * (Math.abs(a.x - b.x) + 8)), (cv.clientHeight - 60) / (20 * (Math.abs(a.y - b.y) + 8)));
        ed.vista.camara.zoom = z; ed.vista.camara.centrar((a.x + b.x) / 2, (a.y + b.y) / 2, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
      await reposo();
      await p.captura(`${nombreTema}-${ancho}`);
    }
    const cerca = await p.evaluar(`(() => { const css = getComputedStyle(document.documentElement);
      const lab = (t0) => { const h = t0.trim().replace("#", ""); const t = h.length === 3 ? [...h].map((x) => x + x).join("") : h;
        const [r, g, b] = [0, 2, 4].map((i) => parseInt(t.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
        const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047), y = f(0.2126 * r + 0.7152 * g + 0.0722 * b), z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
        return [116 * y - 16, 500 * (x - y), 200 * (y - z)]; };
      const e = lab("${todo.color}");
      return Object.fromEntries(Object.entries(${JSON.stringify(OTROS)}).map(([k, n]) => [k, Math.round(Math.hypot(...lab(css.getPropertyValue(n)).map((v, i) => v - e[i])))])); })()`);
    console.log(`  ·   ${nombreTema}: distancia del contorno dibujado a ${JSON.stringify(cerca)}`);
    comprobar(`${nombreTema}: a 40 o más de oscila, fase, neutro, espera, borne y los demás`, Object.values(cerca).every((d) => d >= 40), JSON.stringify(cerca));
  }
  await tamano(1024, 600);

  // «Oscila» y lo disparado a la vez: los dos colores más parecidos, medidos en el mismo dibujo.
  await tecla(F5);
  await esperar(80);
  await abrir("oscilante.brn");
  const suelto = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera; const b = ed.documento.hojas[0].componentes.find((x) => x.tipo === "contactor.bobina");
    const k = c.colocar(ed.documento, { tipo: "proteccion.fusible", x: b.x + 10, y: b.y, rot: 0, espejado: false, etiqueta: "F9", params: {} }); ed.ejecutar(k); return k.id; })()`);
  await simulado();
  await tecla(F6);
  await esperar(80);
  await tocar(suelto);
  await p.evaluar("__reloj.avanzar(1000)");
  for (let i = 0; i < 10 && !(await p.evaluar("bornera.simulacion().detenida")); i++) {
    await tecla(F8);
    await esperar(60);
  }
  const ko = await idDe("K1", "contactor.bobina");
  comprobar("a la vez: K1 oscila (a rayas) y F9 fundido (lleno)", await p.evaluar(`bornera.editor.escena.obtener("${ko}").marcado === true && bornera.editor.contornoDisparo("${suelto}")`));
  await centrar(ko, 1.2);
  for (const [tema, nombreTema] of TEMAS) {
    await p.tema(tema === "light" ? "claro" : "oscuro"); // I5b2: el claro, por la opción interna
    await medios([]);
    const x = await p.evaluar(`(() => { const css = getComputedStyle(document.documentElement); const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      const n = { disparo: 0, oscila: 0 }; const c = { disparo: css.getPropertyValue("--sim-disparo").trim(), oscila: css.getPropertyValue("--conflicto").trim() };
      for (let i = 0; i < d.length; i += 4) { const h = "#" + [0, 1, 2].map((j) => d[i + j].toString(16).padStart(2, "0")).join(""); if (h === c.disparo) n.disparo++; else if (h === c.oscila) n.oscila++; } return n; })()`);
    comprobar(`${nombreTema}: los dos se ven en el mismo dibujo (${x.disparo} y ${x.oscila} píxeles)`, x.disparo >= 100 && x.oscila >= 20, JSON.stringify(x));
    await p.captura(`oscila-${nombreTema}`);
  }
  await tecla(F5);
  await esperar(80);
  await p.evaluar("bornera.editor.deshacer()");

  // ── 5. Animaciones apagadas ──
  await medios([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await abrir("inversion-corto.brn"); // editor nuevo, con su reloj de verdad
  const f2c = await idDe("F2", "proteccion.termico");
  await espiar();
  await tecla(F5);
  await esperar(80);
  await centrar(f2c);
  await clic(f2c);
  await reposo();
  await contar();
  comprobar("animaciones apagadas: contorno fijo, sin parpadeo ni relojes", (await contorno(f2c)) === "[true,false]" && (await vivos()) === 0, `${await contorno(f2c)} ${await vivos()}`);
  await esperar(700);
  comprobar("y 0 cuadros", (await cuadros()) === 0, String(await cuadros()));
  await tecla(F5);
  await esperar(80);
}
