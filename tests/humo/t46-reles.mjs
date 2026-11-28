// T46: relés de control de fases y de sobrecorriente en la app real a 1024×600 (docs/plan-T46.md).
//  1. Paleta: los 4 nuevos en su lugar (Potencia › Protección y Mando › Contactos); cada uno entra
//     desde la paleta (los relés como F1, los contactos sin etiqueta, con R1), una captura y se borra.
//  2. Relé de sobrecorriente con los comandos de la app: trifásica → F4 → M1 y, desde una Fase L1, su
//     11-14 a H1. F5: M1 gira y H1 apagada; clic en F4: «F4 disparó (sobrecorriente)», contorno, H1 prendida
//     y M1 sigue girando (sus polos conducen); otro clic rearma y borra el aviso. El 11-14 de F4 sin
//     su relé: R2 «No hay ningún relé F9 para este contacto.».
//  3. tests/circuitos/inversion-fases.brn: F5 entra con F3 accionado (su 11-14 cerrado); S1 gira
//     horario, S0 para, S2 antihorario; sin avisos.
//  4. L1 y L2 cruzadas a la entrada (otros dos cables, con los comandos): F5 da «Secuencia invertida
//     en F3», el 11-14 abierto, y ni S1 ni S2 arrancan. F5 vuelve; deshacer deja la hoja igual.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T46: relés de fases y de sobrecorriente";

const O = ["o", "KeyO", 79];
const Z = ["z", "KeyZ", 90];
const F5 = ["F5", "F5", 116];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

/** Los 4 de T46: texto en la paleta, tipo, lugar y etiqueta con que entran. */
const NUEVOS = [
  ["Relé de control de fases", "rele.fases", "Potencia › Protección", "F1"],
  ["Relé de sobrecorriente", "proteccion.sobrecorriente", "Potencia › Protección", "F1"],
  ["Contacto de relé NA", "rele.contacto_na", "Mando › Contactos", ""],
  ["Contacto de relé NC", "rele.contacto_nc", "Mando › Contactos", ""],
];

/** El ítem de la paleta con ese texto, desplazado a la vista: centro y su lugar (como en t35). */
const item = (p, texto) =>
  p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.textContent.trim() === ${JSON.stringify(texto)});
    if (!e) return null; e.scrollIntoView({ block: "center" }); const r = e.getBoundingClientRect();
    const g = []; for (let d = e.closest("details"); d; d = d.parentElement?.closest("details")) g.unshift(d.querySelector(":scope > summary")?.textContent.trim() ?? "");
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, grupo: g.join(" › ") }; })()`);

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

export default async function (p, comprobar, { url }) {
  await p.interceptarSelector();
  try {
    await probar(p, comprobar, url);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
  }
}

async function probar(p, comprobar, url) {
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
  const clic = async (id, mods = 0) => {
    const g = await sobre(id);
    const q = await p.punto(g.x, g.y);
    await p.mouse("mouseMoved", q.x, q.y, { mods });
    await p.mouse("mousePressed", q.x, q.y, { mods });
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y, { mods });
    await esperar(30);
    await reposo();
  };
  const entrarOSalir = async () => {
    await tecla(F5);
    await esperar(80);
    await reposo();
  };
  const brn = () => p.evaluar(`(async () => { const { serializar } = await import("/src/core/io/index.ts"); return serializar(bornera.editor.documento); })()`);

  // ── 1. Paleta: cada uno entra, una captura y se borra ──
  for (const [texto, tipo, grupo, etiqueta] of NUEVOS) {
    await centrar(p, 1, 0, 0);
    await esperar(30);
    const it = await item(p, texto);
    comprobar(`la paleta tiene «${texto}» en ${grupo}`, it !== null && it.grupo === grupo, JSON.stringify(it));
    if (!it) continue;
    await p.arrastrar(it, await p.punto(0, 0));
    await esperar(60);
    const c = await p.evaluar(`(() => { const c = bornera.editor.documento.hojas[0].componentes.find((x) => x.tipo === "${tipo}"); return c ? { id: c.id, x: c.x, y: c.y, etiqueta: c.etiqueta } : null; })()`);
    comprobar(`«${texto}» entra con la etiqueta «${etiqueta}»`, c !== null && c.etiqueta === etiqueta, JSON.stringify(c));
    if (!c) continue;
    const reglas = await p.evaluar(`bornera.editor.avisos.de("${c.id}").map((a) => a.regla)`);
    comprobar(`«${texto}»: ${etiqueta === "" ? "R1 (sin etiqueta, no sigue a nadie)" : "sin avisos de etiqueta"}`, etiqueta === "" ? reglas.includes("R1") : !reglas.some((r) => ["R1", "R2", "R3", "R4", "R5"].includes(r)), reglas.join(", "));
    await p.evaluar(`bornera.editor.seleccionarIds([])`);
    await centrar(p, 3, c.x, c.y);
    await reposo();
    await p.captura(tipo);
    await p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Borrar(["${c.id}"])); })()`);
    await esperar(30);
  }
  comprobar("la hoja queda vacía después de los 4", (await p.evaluar("bornera.editor.documento.hojas[0].componentes.length")) === 0);

  // ── 2. Relé de sobrecorriente, con los comandos de la app ──
  const ids = await p.evaluar(`(async () => {
    const { colocar, cablear } = await import("/src/core/model/comandos.ts");
    const ed = bornera.editor;
    const poner = (tipo, x, y, etiqueta, rot = 0) => { const c = colocar(ed.documento, { tipo, x, y, rot, espejado: false, etiqueta: etiqueta ?? "N", params: {} }); ed.ejecutar(c); return c.id; };
    const b = (comp, borne) => ({ tipo: "borne", comp, borne });
    const tender = (a, z) => { const c = cablear(ed.documento, { desde: a, hasta: z, codos: [] }); ed.ejecutar(c); return c.id; };
    const t = poner("fuente.trifasica", 20, 0, "");
    const f = poner("proteccion.sobrecorriente", 20, 8, "F4");
    const m = poner("motor.trifasico", 20, 16, "M1");
    const l = poner("fuente.fase", 0, 0, "L1");
    const na = poner("rele.contacto_na", 0, 6, "F4");
    const h = poner("senalizacion.lampara", 0, 14, "H1");
    const n = poner("fuente.neutro", 0, 22, null, 180);
    const suelto = poner("rele.contacto_nc", -8, 8, "F9");
    tender(b(t, "L1"), b(f, "1")); tender(b(t, "L2"), b(f, "3")); tender(b(t, "L3"), b(f, "5"));
    tender(b(f, "2"), b(m, "U")); tender(b(f, "4"), b(m, "V")); tender(b(f, "6"), b(m, "W"));
    tender(b(l, "L"), b(na, "11")); tender(b(na, "14"), b(h, "X1")); tender(b(h, "X2"), b(n, "N"));
    return { t, f, m, na, h, suelto };
  })()`);
  await centrar(p, 1, 10, 8);
  await reposo();
  const r2 = await p.evaluar(`(async () => { const { textoAviso } = await import("/src/core/model/validaciones.ts");
    return bornera.editor.avisos.de("${ids.suelto}").filter((a) => a.regla === "R2").map(textoAviso); })()`);
  comprobar("11-12 «F9» sin su relé: R2 «No hay ningún relé F9 para este contacto.»", JSON.stringify(r2) === JSON.stringify(["No hay ningún relé F9 para este contacto."]), JSON.stringify(r2));
  /** [giro de M1, H1, estado de F4, contorno de F4, 11-14 accionado en el dibujo]. */
  const estado51 = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null"; const ed = bornera.editor;
      return JSON.stringify([s.giros[0], s.encendidas[s.netlist.cargas.findIndex((c) => c.comp === "${ids.h}")], s.protecciones.get("${ids.f}") ?? null,
        ed.escena.obtener("${ids.f}")?.marcado ?? false, ed.escena.obtener("${ids.na}")?.accionado ?? false]); })()`);
  await entrarOSalir();
  comprobar("F5: M1 gira, H1 apagada, F4 rearmado (D-6b-11)", (await modo()) === "simular" && (await estado51()) === "[1,false,null,false,false]", await estado51());
  await clic(ids.f);
  comprobar(
    "clic en F4: «F4 disparó (sobrecorriente)», contorno, 11-14 cerrado y H1 prendida; M1 sigue (sus polos conducen)",
    (await aviso()).includes("F4 disparó (sobrecorriente)") && (await estado51()) === '[1,true,"disparada",true,true]',
    `${await estado51()} «${await aviso()}»`,
  );
  await p.captura("f4-disparado");
  await clic(ids.f);
  comprobar("otro clic rearma y borra el aviso (como el térmico)", (await estado51()) === "[1,false,null,false,false]" && !(await aviso()).includes("disparó"), `${await estado51()} «${await aviso()}»`);
  await clic(ids.na);
  comprobar("un clic en su 11-14 también lo dispara", (await estado51()) === '[1,true,"disparada",true,true]', await estado51());
  await entrarOSalir();
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");

  // ── 3. inversion-fases.brn, con las fases bien ──
  await p.abrir(url);
  await p.interceptarSelector();
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "inversion-fases.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const inv = {};
  for (const [k, e, t] of [
    ["s0", "S0", "pulsador.nc"],
    ["s1", "S1", "pulsador.na"],
    ["s2", "S2", "pulsador.na"],
    ["f3", "F3", "rele.fases"],
    ["c3", "F3", "rele.contacto_na"],
    ["t", "", "fuente.trifasica"],
    ["q1", "Q1", "proteccion.termomagnetica_tripolar"],
  ])
    inv[k] = await idDe(e, t);
  comprobar("los ids del circuito, con F3 y su 11-14", Object.values(inv).every((x) => x !== null), JSON.stringify(inv));
  const documento = await brn();
  const hojas = () => p.evaluar("JSON.stringify(bornera.editor.documento.hojas)");
  const hojasAntes = await hojas();
  /** [F3 accionado, 11-14 accionado en el dibujo, K1 y K2, giro de M1]. */
  const estadoInv = () =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; if (!s) return "null";
      return JSON.stringify([s.fases[0], bornera.editor.escena.obtener("${inv.c3}")?.accionado ?? false, s.tension, s.giros[0]]); })()`);
  await centrar(p, 0.35, 36, 28);
  await reposo();
  await entrarOSalir();
  const avisosSim = () => p.evaluar("bornera.simulacion().sim.avisos.length");
  comprobar("F5: F3 accionado y su 11-14 cerrado, sin avisos de Simular", (await estadoInv()) === "[true,true,[false,false],0]" && (await avisosSim()) === 0, `${await estadoInv()} «${await aviso()}»`);
  await clic(inv.s1);
  comprobar("S1: K1, M1 horario", (await estadoInv()) === "[true,true,[true,false],1]", await estadoInv());
  await clic(inv.s0);
  await clic(inv.s2);
  comprobar("S0 y S2: K2, M1 antihorario", (await estadoInv()) === "[true,true,[false,true],-1]", await estadoInv());
  await p.captura("fases-bien");
  await entrarOSalir();
  comprobar("salir de Simular deja el .brn igual", (await brn()) === documento);

  // ── 4. L1 y L2 cruzadas a la entrada ──
  const pasos = await p.evaluar(`(async () => {
    const { Borrar, cablear } = await import("/src/core/model/comandos.ts");
    const ed = bornera.editor;
    const h = ed.documento.hojas[0];
    const de = (borne) => h.cables.find((w) => [w.desde, w.hasta].some((x) => x.tipo === "borne" && x.comp === "${inv.t}" && x.borne === borne)).id;
    ed.ejecutar(new Borrar([de("L1"), de("L2")]));
    const b = (comp, borne) => ({ tipo: "borne", comp, borne });
    // Trifásica en (60, 0): L1 y L2 en (58, 2) y (60, 2); Q1·1 y Q1·3 en (58, 4) y (60, 4). Se cruzan en y = 3.
    ed.ejecutar(cablear(ed.documento, { desde: b("${inv.t}", "L1"), hasta: b("${inv.q1}", "3"), codos: [[58, 3], [60, 3]] }));
    ed.ejecutar(cablear(ed.documento, { desde: b("${inv.t}", "L2"), hasta: b("${inv.q1}", "1"), codos: [[60, 3], [58, 3]] }));
    return 3;
  })()`);
  await reposo();
  await entrarOSalir();
  comprobar(
    "cruzadas: F5 da «Secuencia invertida en F3» y el 11-14 queda abierto",
    (await modo()) === "simular" && (await aviso()).includes("Secuencia invertida en F3") && (await estadoInv()) === "[false,false,[false,false],0]",
    `${await estadoInv()} «${await aviso()}»`,
  );
  await clic(inv.s1);
  await clic(inv.s2);
  comprobar("ni S1 ni S2 arrancan", (await estadoInv()) === "[false,false,[false,false],0]", await estadoInv());
  await p.captura("fases-cruzadas");
  await entrarOSalir();
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
  for (let i = 0; i < pasos; i++) {
    await tecla(Z, CTRL);
    await esperar(30);
  }
  // Los contadores de ids solo suben (deshacer no los baja): se comparan las hojas.
  comprobar("deshacer los cables cruzados deja la hoja igual (el estado de F3 no se guarda)", (await hojas()) === hojasAntes);
}
