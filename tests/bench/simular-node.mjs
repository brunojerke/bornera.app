// node tests/bench/simular-node.mjs: mide en Node, sin navegador, entrar a
// Simular y un clic en dos escenas (riesgo S6/S8 de la fase 6c,
// docs/plan-fase6c.md §4; docs/plan-T49.md §4):
//
// - S6n: entrar a Simular la escena de S6 (`bancoPotencia`: 95 inversiones
//   con potencia, 2000 símbolos).
// - S8n: el clic de S8 (`medirS8`: rearmar el Q de la 1.ª sobre un puente
//   entre fases; el disparo por corto de T45 con 191 candidatas).
// - Y1: entrar a Simular la escena «sistemas» (abajo): 200 celdas con dos
//   trafos encadenados y una G conmutada, 2000 símbolos y 2800 cables.
// - Y2: apretar a la vez los 200 S1 de esa escena (200 bobinas, una por paso
//   de la iteración).
// - Z1 y Z2 (T50, docs/plan-T50.md §5): lo mismo con la escena «trifásica»
//   (abajo): 200 celdas con dos trafos trifásicos encadenados detrás de una Q
//   y un motor por un KM; en A, cada cálculo enciende los 400 por la cola.
// - W1 y W2 (T52, docs/plan-T52.md §4): lo mismo con la escena «sensores»
//   (abajo): 200 celdas con un PNP alimentado que manda una bobina.
//
// La escena «sistemas» se arma acá, sin importar nada (la hoja es un objeto),
// para que A y B usen la misma. Celda: Fase «L1» y Neutro «N» → primario de
// TA; su secundario → primario de TB; S1 (NA) y la autorretención de K1 desde
// TB a la bobina K1; la G conmutada desde L1-N, con su +V por un NA de K1 a
// la lámpara H1. Sin uniones entre sistemas: en `213af9d` una unión es corto
// y la escena no haría lo mismo en A y en B.
//
// La escena «trifásica» (T50), igual, sin importar nada. Celda: trifásica →
// Q (TM tripolar) → primario de TX; su secundario → primario de TY; de 2U, 2V
// y 2W de TY, el KM (contactos principales) al motor M; S1 (NA) y la
// autorretención del KM desde 2U de TY a la bobina, y A2 a 2N. Fases en
// orden: el motor gira horario en A (T50, signos +1) y en B (paridad).
//
// La escena «sensores» (T52), igual. Celda: G continua; el PNP B con BN a L+
// y BU a M (alimentado en los 200: desde T52 conmuta solo así, y en la base
// conmuta siempre: el mismo trabajo en A y en B); BK a la bobina K (A2 a M);
// un NA de K lleva L+ a la lámpara H (a M). Al apretar los 200 B, 200 bobinas
// y 200 lámparas, una bobina por paso de la iteración.
//
// A es este árbol; B, la raíz de `--base` (un worktree de la base). Cada
// proceso carga el código de su raíz con su Vite (sin vite.config: el código
// medido es solo TypeScript del núcleo, del editor y de `medirFase6b`). Los
// procesos van intercalados por bloques AB, BA, AB… (ABBA). Juicio, fijado
// antes de medir (docs/plan-T49.md §4): por ítem, la mediana de A (todas las
// vueltas de sus procesos) ≤ la de B + máx(1 ms, 10 %). Si alguno no pasa,
// código de salida 1. Sin `--base`, solo informa A.
//
// `--brn`: en vez de medir, abre los 13 `.brn` del repo en A y en B, entra a
// Simular (la hoja unida, como la app) y aprieta cada pulsador solo, y
// compara detención, avisos, bobinas, cargas, giros, válvulas y relés.
//
// Opciones:
//   --base=RUTA         raíz de B (un worktree de la base)
//   --procesos=N        procesos por lado (por defecto 3)
//   --calentamiento=N   vueltas sin medir de S6n, Y1, Y2, Z1, Z2, W1 y W2 (por defecto 5)
//   --vueltas=N         vueltas medidas por proceso (por defecto 15)
//   --brn               compara los .brn en vez de medir (pide --base)
//   --json              imprime el resultado crudo en JSON
// No agrega dependencias.

import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const ESTE = fileURLToPath(import.meta.url);
const ITEMS = ["S6n", "S8n", "Y1", "Y2", "Z1", "Z2", "W1", "W2"];
const CELDAS = 200;

const args = process.argv.slice(2);
const valor = (nombre) => args.find((a) => a.startsWith(`--${nombre}=`))?.slice(nombre.length + 3);
const opcion = (nombre, porDefecto) => {
  const v = valor(nombre);
  const n = v === undefined ? porDefecto : Number(v);
  if (!Number.isSafeInteger(n) || n < 1) throw new Error(`--${nombre} tiene que ser un entero mayor que 0 (es ${v})`);
  return n;
};
const bandera = (nombre) => args.includes(`--${nombre}`);

function mediana(valores) {
  const v = [...valores].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

// ── La escena «sistemas» ───────────────────────────────────────────────────

/** La hoja de la escena «sistemas» y los ids de sus S1. */
export function escenaSistemas(celdas = CELDAS) {
  const componentes = [];
  const cables = [];
  const s1 = [];
  const poner = (id, tipo, x, y, etiqueta) => componentes.push({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });
  const unir = (a, b) => {
    const [ca, ba] = a.split(":");
    const [cb, bb] = b.split(":");
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: ca, borne: ba }, hasta: { tipo: "borne", comp: cb, borne: bb }, codos: [] });
  };
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 80;
    const oy = Math.floor(k / 20) * 24;
    const id = (x) => `c${k + 1}${x}`;
    poner(id("f"), "fuente.fase", ox, oy, "L1");
    poner(id("n"), "fuente.neutro", ox + 6, oy, "N");
    poner(id("ta"), "transformador.monofasico", ox + 12, oy + 8, `T${2 * k + 1}`);
    poner(id("tb"), "transformador.monofasico", ox + 22, oy + 8, `T${2 * k + 2}`);
    poner(id("s"), "pulsador.na", ox + 32, oy + 8, `S${k + 1}`);
    poner(id("kh"), "contactor.auxiliar_na", ox + 36, oy + 8, `K${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 40, oy + 8, `K${k + 1}`);
    poner(id("g"), "fuente.conmutada", ox + 50, oy + 8, `G${k + 1}`);
    poner(id("kl"), "contactor.auxiliar_na", ox + 60, oy + 8, `K${k + 1}`);
    poner(id("h"), "senalizacion.lampara", ox + 66, oy + 8, `H${k + 1}`);
    unir(`${id("f")}:L`, `${id("ta")}:1U1`);
    unir(`${id("n")}:N`, `${id("ta")}:1U2`);
    unir(`${id("ta")}:2U1`, `${id("tb")}:1U1`);
    unir(`${id("ta")}:2U2`, `${id("tb")}:1U2`);
    unir(`${id("tb")}:2U1`, `${id("s")}:13`);
    unir(`${id("tb")}:2U1`, `${id("kh")}:13`);
    unir(`${id("s")}:14`, `${id("k")}:A1`);
    unir(`${id("kh")}:14`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("tb")}:2U2`);
    unir(`${id("f")}:L`, `${id("g")}:L`);
    unir(`${id("n")}:N`, `${id("g")}:N`);
    unir(`${id("g")}:+V`, `${id("kl")}:13`);
    unir(`${id("kl")}:14`, `${id("h")}:X1`);
    unir(`${id("h")}:X2`, `${id("g")}:-V`);
    s1.push(id("s"));
  }
  return { hoja: { nombre: "Hoja 1", componentes, cables }, s1 };
}

// ── La escena «trifásica» (T50) ────────────────────────────────────────────

/** La hoja de la escena «trifásica» y los ids de sus S1. */
export function escenaTrifasica(celdas = CELDAS) {
  const componentes = [];
  const cables = [];
  const s1 = [];
  const poner = (id, tipo, x, y, etiqueta) => componentes.push({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });
  const unir = (a, b) => {
    const [ca, ba] = a.split(":");
    const [cb, bb] = b.split(":");
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: ca, borne: ba }, hasta: { tipo: "borne", comp: cb, borne: bb }, codos: [] });
  };
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 80;
    const oy = Math.floor(k / 20) * 30;
    const id = (x) => `c${k + 1}${x}`;
    poner(id("r"), "fuente.trifasica", ox, oy, "");
    poner(id("q"), "proteccion.termomagnetica_tripolar", ox, oy + 6, `Q${k + 1}`);
    poner(id("tx"), "transformador.trifasico", ox, oy + 14, `T${2 * k + 1}`);
    poner(id("ty"), "transformador.trifasico", ox + 12, oy + 14, `T${2 * k + 2}`);
    poner(id("km"), "contactor.principal", ox + 24, oy + 14, `K${k + 1}`);
    poner(id("m"), "motor.trifasico", ox + 24, oy + 22, `M${k + 1}`);
    poner(id("s"), "pulsador.na", ox + 36, oy + 14, `S${k + 1}`);
    poner(id("kh"), "contactor.auxiliar_na", ox + 40, oy + 14, `K${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 44, oy + 14, `K${k + 1}`);
    for (let f = 0; f < 3; f++) {
      const uvw = "UVW"[f];
      unir(`${id("r")}:L${f + 1}`, `${id("q")}:${2 * f + 1}`);
      unir(`${id("q")}:${2 * f + 2}`, `${id("tx")}:1${uvw}`);
      unir(`${id("tx")}:2${uvw}`, `${id("ty")}:1${uvw}`);
      unir(`${id("ty")}:2${uvw}`, `${id("km")}:${2 * f + 1}`);
      unir(`${id("km")}:${2 * f + 2}`, `${id("m")}:${uvw}`);
    }
    unir(`${id("ty")}:2U`, `${id("s")}:13`);
    unir(`${id("ty")}:2U`, `${id("kh")}:13`);
    unir(`${id("s")}:14`, `${id("k")}:A1`);
    unir(`${id("kh")}:14`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("ty")}:2N`);
    s1.push(id("s"));
  }
  return { hoja: { nombre: "Hoja 1", componentes, cables }, s1 };
}

// ── La escena «sensores» (T52) ─────────────────────────────────────────────

/** La hoja de la escena «sensores» y los ids de sus PNP. */
export function escenaSensores(celdas = CELDAS) {
  const componentes = [];
  const cables = [];
  const b = [];
  const poner = (id, tipo, x, y, etiqueta) => componentes.push({ id, tipo, x, y, rot: 0, espejado: false, etiqueta, params: {} });
  const unir = (a, c) => {
    const [ca, ba] = a.split(":");
    const [cb, bb] = c.split(":");
    cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", comp: ca, borne: ba }, hasta: { tipo: "borne", comp: cb, borne: bb }, codos: [] });
  };
  for (let k = 0; k < celdas; k++) {
    const ox = (k % 20) * 40;
    const oy = Math.floor(k / 20) * 20;
    const id = (x) => `c${k + 1}${x}`;
    poner(id("g"), "fuente.continua", ox, oy, `G${k + 1}`);
    poner(id("b"), "sensor.inductivo", ox + 8, oy + 8, `B${k + 1}`);
    poner(id("k"), "contactor.bobina", ox + 16, oy + 8, `K${k + 1}`);
    poner(id("ka"), "contactor.auxiliar_na", ox + 24, oy + 8, `K${k + 1}`);
    poner(id("h"), "senalizacion.lampara", ox + 30, oy + 8, `H${k + 1}`);
    unir(`${id("g")}:L+`, `${id("b")}:BN`);
    unir(`${id("b")}:BU`, `${id("g")}:M`);
    unir(`${id("b")}:BK`, `${id("k")}:A1`);
    unir(`${id("k")}:A2`, `${id("g")}:M`);
    unir(`${id("g")}:L+`, `${id("ka")}:13`);
    unir(`${id("ka")}:14`, `${id("h")}:X1`);
    unir(`${id("h")}:X2`, `${id("g")}:M`);
    b.push(id("b"));
  }
  return { hoja: { nombre: "Hoja 1", componentes, cables }, b };
}

// ── Un proceso ─────────────────────────────────────────────────────────────

async function servidorDe(raiz) {
  const { createServer } = await import("vite");
  return createServer({
    root: raiz,
    configFile: false,
    logLevel: "error",
    clearScreen: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
  });
}

const contar = (xs) => xs.reduce((s, x) => s + (x ? 1 : 0), 0);

async function medirProceso(raiz, calentamiento, vueltas) {
  const servidor = await servidorDe(raiz);
  try {
    const { entrarSimulacion, pulsar } = await servidor.ssrLoadModule("/src/core/sim/motor.ts");
    const { bancoPotencia } = await servidor.ssrLoadModule("/src/editor/bancoPotencia.ts");
    const { medirS8 } = await servidor.ssrLoadModule("/src/ui/medirFase6b.ts");

    const hojaS6 = bancoPotencia().doc.hojas[0];
    const { hoja: hojaY, s1 } = escenaSistemas();
    const { hoja: hojaZ, s1: s1Z } = escenaTrifasica();
    const { hoja: hojaW, b: bW } = escenaSensores();
    const entrar = (hoja, nombre) => {
      const e = entrarSimulacion(hoja);
      if (!e.ok) throw new Error(`${nombre}: no entra a Simular (${e.errores.map((a) => a.regla).join(", ")}).`);
      if (e.sim.detenida) throw new Error(`${nombre}: entra detenida (${e.sim.detenida.tipo}).`);
      return e.sim;
    };
    // La escena «sistemas» hace lo mismo en A y en B: 600 cargas encendidas al entrar
    // (primarios de TA y TB, entradas de G) y 1000 con los S1 (más bobinas y lámparas).
    const simY = entrar(hojaY, "Y1");
    const conS1 = pulsar(simY, ...s1);
    const escena = {
      s6: { componentes: hojaS6.componentes.length, cables: hojaS6.cables.length },
      y: { componentes: hojaY.componentes.length, cables: hojaY.cables.length, potenciales: simY.netlist.potenciales.length },
      encendidasY: [contar(simY.encendidas), contar(conS1.encendidas)],
      bobinasY: contar(conS1.tension),
    };
    if (conS1.detenida || escena.encendidasY[0] !== 3 * CELDAS || escena.encendidasY[1] !== 5 * CELDAS || escena.bobinasY !== CELDAS) {
      throw new Error(`Y: la escena no hace lo esperado (${JSON.stringify(escena)}).`);
    }
    // La escena «trifásica» hace lo mismo en A y en B: al entrar, motores quietos y bobinas sin
    // tensión; con los S1, 200 bobinas y 200 motores en horario.
    const simZ = entrar(hojaZ, "Z1");
    const conS1Z = pulsar(simZ, ...s1Z);
    escena.z = { componentes: hojaZ.componentes.length, cables: hojaZ.cables.length, potenciales: simZ.netlist.potenciales.length };
    escena.girosZ = [contar(simZ.giros.map((g) => g === 1)), contar(conS1Z.giros.map((g) => g === 1))];
    escena.bobinasZ = [contar(simZ.tension), contar(conS1Z.tension)];
    if (conS1Z.detenida || escena.girosZ[0] !== 0 || escena.girosZ[1] !== CELDAS || escena.bobinasZ[0] !== 0 || escena.bobinasZ[1] !== CELDAS) {
      throw new Error(`Z: la escena no hace lo esperado (${JSON.stringify(escena)}).`);
    }
    // La escena «sensores» hace lo mismo en A y en B: al entrar, los 200 PNP alimentados (200 cargas)
    // y bobinas sin tensión; con los B, 200 bobinas y 600 cargas encendidas (PNP, bobinas y lámparas).
    const simW = entrar(hojaW, "W1");
    const conBW = pulsar(simW, ...bW);
    escena.w = { componentes: hojaW.componentes.length, cables: hojaW.cables.length, potenciales: simW.netlist.potenciales.length };
    escena.encendidasW = [contar(simW.encendidas), contar(conBW.encendidas)];
    escena.bobinasW = [contar(simW.tension), contar(conBW.tension)];
    escena.avisosW = conBW.avisos.length;
    if (conBW.detenida || escena.encendidasW[0] !== CELDAS || escena.encendidasW[1] !== 3 * CELDAS || escena.bobinasW[0] !== 0 || escena.bobinasW[1] !== CELDAS || escena.avisosW !== 0) {
      throw new Error(`W: la escena no hace lo esperado (${JSON.stringify(escena)}).`);
    }

    let suma = 0;
    for (let i = 0; i < calentamiento; i++) {
      suma += entrar(hojaS6, "S6n").encendidas.length + entrar(hojaY, "Y1").encendidas.length + pulsar(simY, ...s1).tension.length;
      suma += entrar(hojaZ, "Z1").giros.length + pulsar(simZ, ...s1Z).tension.length;
      suma += entrar(hojaW, "W1").encendidas.length + pulsar(simW, ...bW).tension.length;
    }
    const tiempos = { S6n: [], S8n: [], Y1: [], Y2: [], Z1: [], Z2: [], W1: [], W2: [] };
    for (let i = 0; i < vueltas; i++) {
      let t0 = performance.now();
      suma += entrar(hojaS6, "S6n").encendidas.length;
      tiempos.S6n.push(performance.now() - t0);
      t0 = performance.now();
      suma += entrar(hojaY, "Y1").encendidas.length;
      tiempos.Y1.push(performance.now() - t0);
      t0 = performance.now();
      suma += pulsar(simY, ...s1).tension.length;
      tiempos.Y2.push(performance.now() - t0);
      t0 = performance.now();
      suma += entrar(hojaZ, "Z1").giros.length;
      tiempos.Z1.push(performance.now() - t0);
      t0 = performance.now();
      suma += pulsar(simZ, ...s1Z).tension.length;
      tiempos.Z2.push(performance.now() - t0);
      t0 = performance.now();
      suma += entrar(hojaW, "W1").encendidas.length;
      tiempos.W1.push(performance.now() - t0);
      t0 = performance.now();
      suma += pulsar(simW, ...bW).tension.length;
      tiempos.W2.push(performance.now() - t0);
    }
    const r8 = await medirS8(vueltas);
    tiempos.S8n = r8.s8;
    escena.candidatasS8 = r8.candidatas;
    if (suma === 0) throw new Error("Ningún paso devolvió nada.");
    return { escena, tiempos };
  } finally {
    await servidor.close();
  }
}

// ── Los .brn en una raíz ───────────────────────────────────────────────────

function archivosBrn() {
  return execFileSync("git", ["ls-files", "*.brn"], { cwd: RAIZ, encoding: "utf8" }).trim().split("\n").filter(Boolean).sort();
}

async function brnProceso(raiz) {
  const servidor = await servidorDe(raiz);
  try {
    const motor = await servidor.ssrLoadModule("/src/core/sim/motor.ts");
    const { deserializar } = await servidor.ssrLoadModule("/src/core/io/index.ts");
    const { hojasUnidas } = await servidor.ssrLoadModule("/src/core/model/documento.ts");
    const { desempaquetar } = await servidor.ssrLoadModule("/src/ui/brn.ts");
    const resumen = (s) => ({
      detenida: s.detenida ? motor.textoAvisoSim(s.detenida) : null,
      avisos: s.avisos.map(motor.textoAvisoSim),
      tension: s.tension.map(Number).join(""),
      encendidas: s.encendidas.map(Number).join(""),
      giros: s.giros.join(","),
      posiciones: s.posiciones.map(Number).join(""),
      fases: s.fases.map(Number).join(""),
      protecciones: [...s.protecciones].map(([k, v]) => `${k}:${v}`).sort().join(","),
    });
    const salida = {};
    for (const archivo of archivosBrn()) {
      const p = await desempaquetar(Uint8Array.from(readFileSync(join(RAIZ, archivo))));
      if (!p.ok) throw new Error(`${archivo}: ${p.error}`);
      const r = deserializar(p.texto);
      if (!r.ok) throw new Error(`${archivo}: no abre`);
      const e = motor.entrarSimulacion(hojasUnidas(r.documento));
      if (!e.ok) {
        salida[archivo] = { errores: e.errores.map((a) => a.regla) };
        continue;
      }
      const pulsados = {};
      for (const id of [...motor.pulsables(e.sim.netlist)].sort()) pulsados[id] = resumen(motor.pulsar(e.sim, id));
      salida[archivo] = { entrada: resumen(e.sim), pulsados };
    }
    return salida;
  } finally {
    await servidor.close();
  }
}

// ── Resumen ────────────────────────────────────────────────────────────────

function git(cwd, ...a) {
  try {
    return execFileSync("git", a, { cwd, encoding: "utf8" }).trim();
  } catch {
    return "?";
  }
}

async function correrHijo(raiz, extra) {
  const hijo = spawn(process.execPath, [ESTE, "--hijo", `--raiz=${raiz}`, ...extra], { cwd: RAIZ, stdio: ["ignore", "pipe", "inherit"] });
  let salida = "";
  hijo.stdout.setEncoding("utf8");
  hijo.stdout.on("data", (d) => (salida += d));
  const [codigo] = await once(hijo, "close");
  if (codigo !== 0) throw new Error(`Un proceso (${raiz}) terminó con código ${codigo}.`);
  return JSON.parse(salida);
}

const e = (x) => x.toFixed(2).replace(".", ",");

async function compararBrn(base) {
  const a = await correrHijo(RAIZ, ["--brn"]);
  const b = await correrHijo(base, ["--brn"]);
  const filas = Object.keys(a).map((archivo) => ({ archivo, igual: JSON.stringify(a[archivo]) === JSON.stringify(b[archivo]) }));
  if (bandera("json")) console.log(JSON.stringify({ a, b, filas }, null, 2));
  console.log(`simular-node --brn: A = ${git(RAIZ, "rev-parse", "--short", "HEAD")} + árbol, B = ${git(base, "rev-parse", "--short", "HEAD")}`);
  for (const f of filas) console.log(`  ${f.igual ? "igual    " : "DISTINTO "} ${f.archivo}`);
  const distintos = filas.filter((f) => !f.igual);
  for (const f of distintos) console.log(`\n${f.archivo}\n  A: ${JSON.stringify(a[f.archivo])}\n  B: ${JSON.stringify(b[f.archivo])}`);
  console.log(`\n${filas.length} archivos, ${distintos.length} distintos.`);
  if (distintos.length > 0) process.exitCode = 1;
}

async function principal() {
  const calentamiento = opcion("calentamiento", 5);
  const vueltas = opcion("vueltas", 15);
  if (bandera("hijo")) {
    const raiz = valor("raiz") ?? RAIZ;
    process.stdout.write(JSON.stringify(bandera("brn") ? await brnProceso(raiz) : await medirProceso(raiz, calentamiento, vueltas)));
    return;
  }
  const base = valor("base");
  if (bandera("brn")) {
    if (!base) throw new Error("--brn pide --base=RUTA");
    await compararBrn(base);
    return;
  }
  const procesos = opcion("procesos", 3);
  const lados = base ? { A: RAIZ, B: base } : { A: RAIZ };
  const orden = [];
  for (let k = 0; k < procesos; k++) orden.push(...(!base ? ["A"] : k % 2 === 0 ? ["A", "B"] : ["B", "A"]));
  const res = { A: [], B: [] };
  for (const [i, lado] of orden.entries()) {
    process.stderr.write(`proceso ${i + 1}/${orden.length} (${lado})…\n`);
    res[lado].push(await correrHijo(lados[lado], [`--calentamiento=${calentamiento}`, `--vueltas=${vueltas}`]));
  }
  const med = (lado, item) => mediana(res[lado].flatMap((r) => r.tiempos[item]));
  const porProceso = (lado, item) => res[lado].map((r) => e(mediana(r.tiempos[item]))).join(" | ");
  const filas = ITEMS.map((item) => {
    const a = med("A", item);
    if (!base) return { item, a };
    const b = med("B", item);
    const tope = b + Math.max(1, 0.1 * b);
    return { item, a, b, tope, pasa: a <= tope };
  });
  if (bandera("json")) {
    console.log(JSON.stringify({ orden, filas, res }, null, 2));
    return;
  }
  const escena = res.A[0].escena;
  console.log(`simular-node: A = ${git(RAIZ, "rev-parse", "--short", "HEAD")} + árbol${base ? `, B = ${git(base, "rev-parse", "--short", "HEAD")}` : ""}; orden ${orden.join("")}; ${vueltas} vueltas por proceso (+${calentamiento} sin medir)`);
  console.log(`S6: ${escena.s6.componentes} componentes + ${escena.s6.cables} cables; S8: ${escena.candidatasS8} candidatas; Y: ${escena.y.componentes} + ${escena.y.cables}, ${escena.y.potenciales} potenciales, cargas ${escena.encendidasY.join(" → ")}; Z: ${escena.z.componentes} + ${escena.z.cables}, ${escena.z.potenciales} potenciales, giros ${escena.girosZ.join(" → ")}; W: ${escena.w.componentes} + ${escena.w.cables}, ${escena.w.potenciales} potenciales, cargas ${escena.encendidasW.join(" → ")}`);
  for (const f of filas) {
    const linea = `  ${f.item.padEnd(4)} A ${e(f.a)} ms (${porProceso("A", f.item)})`;
    console.log(base ? `${linea}  B ${e(f.b)} ms (${porProceso("B", f.item)})  tope ${e(f.tope)}  ${f.pasa ? "pasa" : "NO PASA"}` : linea);
  }
  if (base && filas.some((f) => !f.pasa)) process.exitCode = 1;
}

// Solo si se corre este archivo (así otro puede importar `escenaSistemas`, `escenaTrifasica` y `escenaSensores`).
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  principal().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
