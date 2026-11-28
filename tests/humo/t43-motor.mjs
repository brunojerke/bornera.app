// T43: motor trifásico como carga en la app real a 1024×600 (docs/plan-T43.md).
//  1. inversion-potencia.brn: F5 entra con M1 quieto. Clic en S1: M1 gira
//     horario y la flecha se ve dentro del círculo (píxeles); S0 lo para y la
//     flecha se va; S2: antihorario, con la otra flecha. F5 vuelve a Editar
//     sin flecha, con el mismo dibujo que antes de entrar, el documento igual
//     y sin cambios sin guardar ni pasos de deshacer.
//  2. Falta de fase: un M2 con U en L1 y V en L2 (W suelta): F5 avisa «Falta
//     de fase en M2» en la barra y M2 queda quieto.
//  3. Estrella-triángulo a mano: M3 con U1, V1 y W1 en L1, L2 y L3; sin
//     puentes, quieto y sin aviso; en estrella (U2-V2-W2), horario; en
//     triángulo (U1-W2, V1-U2, W1-V2), horario también.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T43: motor trifásico";

const O = ["o", "KeyO", 79];
const F5 = ["F5", "F5", 116];
const CIRCUITOS = resolve(dirname(fileURLToPath(import.meta.url)), "../circuitos");

const centrar = (p, zoom, gx, gy) =>
  p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
    ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${gx}, ${gy}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);

const armar = (p, cuerpo) =>
  p.evaluar(`(async () => { const { editor: ed, comandos: c } = bornera; const { buscarSimbolo } = await import("/src/core/symbols/index.ts");
    const poner = (tipo, x, y, etiqueta) => { const k = c.colocar(ed.documento, { tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const punto = ([comp, borne]) => { const k = ed.documento.hojas[0].componentes.find((x) => x.id === comp); const d = buscarSimbolo(k.tipo).bornes.find((x) => x.nombre === borne); return [k.x + d.x, k.y + d.y]; };
    const tender = (a, z, codos) => { const [ax, ay] = punto(a); const [zx, zy] = punto(z);
      const k = c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos: codos ?? (ax === zx || ay === zy ? [] : [[ax, zy]]) }); ed.ejecutar(k); return k.id; };
    ${cuerpo} })()`);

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
  /** El giro del motor en la simulación (1, −1, 0) y en la escena (1, −1 o null). */
  const giro = (id) =>
    p.evaluar(`(() => { const s = bornera.simulacion()?.sim; const i = s ? s.netlist.motores.findIndex((m) => m.comp === "${id}") : -1;
      return JSON.stringify([i < 0 ? null : s.giros[i], bornera.editor.escena.obtener("${id}")?.giro ?? null]); })()`);
  const sobre = async (id) => {
    const g = await p.evaluar(`(() => { const ed = bornera.activo(); const c = ed.documento.hojas[0].componentes.find((x) => x.id === "${id}");
      for (let dy = -4; dy <= 4; dy += 0.25) for (let dx = -4; dx <= 4; dx += 0.25)
        if (ed.escena.componenteEnPunto(c.x + dx, c.y + dy, 0) === c.id) return { x: c.x + dx, y: c.y + dy };
      return null; })()`);
    if (!g) throw new Error(`No hay un punto sobre ${id}`);
    return p.punto(g.x, g.y);
  };
  const clic = async (id) => {
    const q = await sobre(id);
    await p.mouse("mouseMoved", q.x, q.y);
    await p.mouse("mousePressed", q.x, q.y);
    await esperar(30);
    await p.mouse("mouseReleased", q.x, q.y);
    await esperar(30);
  };
  /** Los píxeles del lienzo en la caja de grilla (x0, y0)–(x1, y1), guardados como `n`. */
  const foto = async (n, [x0, y0, x1, y1]) => {
    await reposo();
    const a = await p.punto(x0, y0);
    const b = await p.punto(x1, y1);
    await p.evaluar(`(() => { const cv = document.querySelector("canvas[aria-label^=Lienzo]"); const r = cv.getBoundingClientRect(); const k = cv.width / cv.clientWidth;
      const x = Math.round((${a.x} - r.left) * k), y = Math.round((${a.y} - r.top) * k);
      const w = Math.max(1, Math.round((${b.x - a.x}) * k)), h = Math.max(1, Math.round((${b.y - a.y}) * k));
      (globalThis.__fotos ??= {})["${n}"] = cv.getContext("2d").getImageData(x, y, w, h).data; })()`);
  };
  const distintos = (a, b) =>
    p.evaluar(`(() => { const x = globalThis.__fotos["${a}"], y = globalThis.__fotos["${b}"]; if (x.length !== y.length) return -1; let k = 0;
      for (let i = 0; i < x.length; i += 4) if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) k++; return k; })()`);

  // ── 1. inversion-potencia.brn ──
  await p.evaluar("bornera.editor.__anterior = true");
  p.elegirArchivo(resolve(CIRCUITOS, "inversion-potencia.brn"));
  await tecla(O, CTRL);
  await p.esperarA("bornera.editor.__anterior !== true", 5000);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const ids = {};
  for (const [k, e, t] of [
    ["s0", "S0", "pulsador.nc"],
    ["s1", "S1", "pulsador.na"],
    ["s2", "S2", "pulsador.na"],
    ["m1", "M1", "motor.trifasico"],
  ])
    ids[k] = await idDe(e, t);
  const m1 = await p.evaluar(`(() => { const c = bornera.editor.documento.hojas[0].componentes.find((x) => x.id === "${ids.m1}"); return { x: c.x, y: c.y, rot: c.rot, espejado: c.espejado }; })()`);
  comprobar("M1 derecho (la caja de la flecha, a la derecha del centro del círculo)", m1.rot === 0 && !m1.espejado, JSON.stringify(m1));
  // Dentro del círculo, a la derecha de «M» y «3~» y lejos del contorno: donde va la flecha.
  const cajaFlecha = [m1.x + 0.5, m1.y + 0.5 - 0.85, m1.x + 1.1, m1.y + 0.5 + 0.85];
  const documento = await p.evaluar("JSON.stringify(bornera.editor.documento)");
  await centrar(p, 4, m1.x, m1.y);
  await reposo();
  await foto("editar", cajaFlecha);
  const deshacer = await p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.modificado])");
  await tecla(F5);
  await esperar(80);
  await reposo();
  const avisosSim = () => p.evaluar("JSON.stringify(bornera.simulacion().sim.avisos)");
  comprobar("F5 entra a Simular con M1 quieto, sin avisos", (await modo()) === "simular" && (await giro(ids.m1)) === "[0,null]" && (await avisosSim()) === "[]", `${await giro(ids.m1)} ${await avisosSim()}`);
  await foto("quieto", cajaFlecha);
  comprobar("quieto, sin flecha: el círculo como en Editar", (await distintos("editar", "quieto")) === 0);
  // Todo el circuito para los clics (x de −2 a 74, y de −2 a 53).
  await centrar(p, 0.35, 36, 26);
  await clic(ids.s1);
  await reposo();
  comprobar("S1: M1 gira horario (K1, U V W = L1 L2 L3)", (await giro(ids.m1)) === "[1,1]", await giro(ids.m1));
  await centrar(p, 4, m1.x, m1.y);
  await foto("horario", cajaFlecha);
  const nh = await distintos("quieto", "horario");
  comprobar("la flecha horaria se ve dentro del círculo", nh > 20, `${nh} píxeles`);
  await p.captura("m1-horario");
  await centrar(p, 0.35, 36, 26);
  await clic(ids.s0);
  await reposo();
  comprobar("S0 para M1", (await giro(ids.m1)) === "[0,null]", await giro(ids.m1));
  await centrar(p, 4, m1.x, m1.y);
  await foto("parado", cajaFlecha);
  comprobar("parado, la flecha se va", (await distintos("quieto", "parado")) === 0);
  await centrar(p, 0.35, 36, 26);
  await clic(ids.s2);
  await reposo();
  comprobar("S2: M1 gira antihorario (K2, U V W = L3 L2 L1)", (await giro(ids.m1)) === "[-1,-1]", await giro(ids.m1));
  await centrar(p, 4, m1.x, m1.y);
  await foto("antihorario", cajaFlecha);
  const na = await distintos("quieto", "antihorario");
  const nd = await distintos("horario", "antihorario");
  comprobar("la flecha antihoraria se ve y no es la horaria", na > 20 && nd > 0, `${na} y ${nd} píxeles`);
  await p.captura("m1-antihorario");
  comprobar("sin avisos en todo el recorrido", (await avisosSim()) === "[]" && !/Falta de fase|Cortocircuito|Cargas en serie/.test(await aviso()), `${await avisosSim()} «${await aviso()}»`);
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("F5 vuelve a Editar sin flecha", (await modo()) === "editar" && (await giro(ids.m1)) === "[null,null]");
  await foto("de-vuelta", cajaFlecha);
  comprobar("el dibujo de M1, como antes de entrar", (await distintos("editar", "de-vuelta")) === 0);
  comprobar("el documento igual, sin cambios sin guardar ni pasos de deshacer", (await p.evaluar("JSON.stringify(bornera.editor.documento)")) === documento && (await p.evaluar("JSON.stringify([bornera.editor.puedeDeshacer, bornera.editor.modificado])")) === deshacer, deshacer);

  // ── 2. Falta de fase (a la izquierda, lejos del circuito) ──
  const f = await armar(
    p,
    `const t = poner("fuente.trifasica", -40, -10, ""); const m = poner("motor.trifasico", -40, 0, "M2");
    tender([t, "L1"], [m, "U"]); tender([t, "L2"], [m, "V"]);
    return { m };`,
  );
  await centrar(p, 2, -40, -4);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("M2 con L1 y L2: «Falta de fase en M2» y quieto", (await aviso()).includes("Falta de fase en M2") && (await giro(f.m)) === "[0,null]", `«${await aviso()}» ${await giro(f.m)}`);
  await p.captura("falta-de-fase");
  await tecla(F5);
  await esperar(80);

  // ── 3. Estrella-triángulo a mano ──
  const e = await armar(
    p,
    `const t = poner("fuente.trifasica", -70, -12, ""); const m = poner("motor.estrella_triangulo", -70, 0, "M3");
    tender([t, "L1"], [m, "U1"]); tender([t, "L2"], [m, "V1"]); tender([t, "L3"], [m, "W1"]);
    return { t, m };`,
  );
  await centrar(p, 2, -70, -2);
  await reposo();
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("M3 sin puentes: quieto y sin aviso de M3", (await giro(e.m)) === "[0,null]" && !(await aviso()).includes("M3"), `${await giro(e.m)} «${await aviso()}»`);
  await tecla(F5);
  await esperar(80);
  const estrella = await armar(p, `const m = "${e.m}"; return [tender([m, "U2"], [m, "V2"]), tender([m, "V2"], [m, "W2"])];`);
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("en estrella (U2-V2-W2): M3 gira horario", (await giro(e.m)) === "[1,1]", `${await giro(e.m)} «${await aviso()}»`);
  await p.captura("m3-estrella");
  await tecla(F5);
  await esperar(80);
  await p.evaluar(`(async () => { const { Borrar } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Borrar(${JSON.stringify(estrella)})); })()`);
  // M3 en (−70, 0): U1 V1 W1 en y = −3 y U2 V2 W2 en y = 3, en x −72, −70 y −68. Los puentes rodean el
  // motor sin pisar bornes ni los cables de L1–L3 (solo se cruzan, que no une).
  await armar(
    p,
    `const m = "${e.m}";
    tender([m, "U1"], [m, "W2"], [[-74, -3], [-74, 5], [-68, 5]]);
    tender([m, "V1"], [m, "U2"], [[-71, -3], [-71, -5], [-76, -5], [-76, 6], [-72, 6]]);
    tender([m, "W1"], [m, "V2"], [[-66, -3], [-66, 7], [-70, 7]]);`,
  );
  await tecla(F5);
  await esperar(80);
  await reposo();
  comprobar("en triángulo (U1-W2, V1-U2, W1-V2): M3 gira horario, el mismo sentido, sin corto", (await giro(e.m)) === "[1,1]" && (await p.evaluar("bornera.simulacion().sim.detenida")) === null, `${await giro(e.m)} «${await aviso()}»`);
  await p.captura("m3-triangulo");
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");
}
