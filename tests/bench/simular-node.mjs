// node tests/bench/simular-node.mjs: mide en Node, sin navegador, entrar a
// Simular y un clic en dos escenas (riesgo S6/S8 de la fase 6c,
// docs/plan-fase6c.md §4; docs/plan-T49.md §4):
//
// - S6n: entrar a Simular la escena de S6 (`bancoPotencia`: 95 inversiones
//   con potencia, 2000 símbolos).
// - S8n: el clic de S8 (`medirS8`: rearmar el Q de la 1.ª sobre un puente
//   entre fases; el disparo por corto de T45 con 191 candidatas).
// - Y1: entrar a Simular la escena «sistemas»: 200 celdas con dos
//   trafos encadenados y una G conmutada, 2000 símbolos y 2800 cables.
// - Y2: apretar a la vez los 200 S1 de esa escena (200 bobinas, una por paso
//   de la iteración).
// - Z1 y Z2 (T50, docs/plan-T50.md §5): lo mismo con la escena «trifásica»:
//   200 celdas con dos trafos trifásicos encadenados detrás de una Q
//   y un motor por un KM; en A, cada cálculo enciende los 400 por la cola.
// - W1 y W2 (T52, docs/plan-T52.md §4): lo mismo con la escena «sensores»:
//   200 celdas con un PNP alimentado que manda una bobina.
//
// - X1 a X4 (T56, docs/plan-T56.md §6): la escena X (`bancoTemporizadores`,
//   200 celdas S1 → KT1 de 5 s → 15-18 → K1 → H1, mitad de cada tipo): entrar,
//   apretar los 200 S1, vencer 100 a la vez (X3) y soltar y vencer los otros
//   100 (X4). En su propio bucle, después del resto; informan. X3 y X4 solo
//   donde el motor tiene reloj (no en una base anterior a T56).
// - FF1 a FF4 (T60, docs/plan-T60.md §4): la escena FF (`bancoTemporizadores`,
//   200 celdas: trifásica sin L3 → Q → K → F → M, con S1 y el 95-96 de F en el
//   mando): entrar, apretar los 200 S1 (200 motores en falta, cuentan),
//   vencer los 200 (disparan los F y caen los K) y rearmar un F (vuelve a
//   contar). Después de X; informan. FF3 y FF4 solo donde el motor tiene la
//   falta con retardo (no en una base anterior a T60).
// - Una base sin KT (anterior a T55, como `f22a8cb` en C1 de la fase
//   Temporizadores) no arma X ni FF: se saltean en B y sus filas quedan solo
//   en A (sin tope); la salida lo dice.
//
// Las tres escenas están en `src/editor/bancoSistemas.ts` desde C2 de la fase
// 6c (también las mide «Probar la fase Interfaz», con los mismos nombres).
// Las carga el Vite de cada proceso, siempre de este árbol, para que A y B usen
// la misma. No con un `import` de Node: cargar un .ts así (lo convierte Node)
// sube S8n, Y2, Z2 y W2 cerca de 10 % en todo el proceso (medido en C2).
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
// compara detención, avisos, bobinas, cargas, giros, válvulas y relés. Desde
// T60 (ajuste 5), también 30 s después de entrar y de cada pulsar (`avanzar`,
// el mismo en A y en B: los dos tienen reloj desde T56), y separa los que
// solo cambian en el texto de los avisos.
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
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const ESTE = fileURLToPath(import.meta.url);
const ESCENAS = join(RAIZ, "src/editor/bancoSistemas.ts").replaceAll("\\", "/");
const ESCENA_X = join(RAIZ, "src/editor/bancoTemporizadores.ts").replaceAll("\\", "/");
const ITEMS = ["S6n", "S8n", "Y1", "Y2", "Z1", "Z2", "W1", "W2"];
/** Los de la escena X (T56): informan, no deciden. */
const ITEMS_X = ["X1", "X2", "X3", "X4"];
/** Los de la escena FF (T60): informan. */
const ITEMS_FF = ["FF1", "FF2", "FF3", "FF4"];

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
    // Siempre las de este árbol (A), también en B.
    const { CELDAS, escenaSensores, escenaSistemas, escenaTrifasica } = await servidor.ssrLoadModule(`/@fs/${ESCENAS}`);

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

    // C1 de la fase Temporizadores (docs/plan-C1-temporizadores.md §2): una base sin KT (anterior a T55,
    // como `f22a8cb`) no arma X ni FF. Se saltean: sus filas quedan solo en A, que informa.
    const { buscarSimbolo } = await servidor.ssrLoadModule("/src/core/symbols/index.ts");
    escena.conKT = buscarSimbolo("kt.bobina_conexion") !== undefined;
    if (!escena.conKT) {
      if (suma === 0) throw new Error("Ningún paso devolvió nada.");
      return { escena, tiempos };
    }

    // Escena X (T56, docs/plan-T56.md §6): en su propio bucle, después de todo lo de arriba, así lo que
    // decide corre como antes. Informa. X3 y X4 solo si el motor tiene reloj (`avanzar`).
    const { escenaX } = await servidor.ssrLoadModule(`/@fs/${ESCENA_X}`);
    const { soltar, avanzar } = await servidor.ssrLoadModule("/src/core/sim/motor.ts");
    const { doc: docX, s1: s1X } = escenaX();
    const hojaX = docX.hojas[0];
    const simX = entrar(hojaX, "X1");
    const conS1X = pulsar(simX, ...s1X);
    const reloj = typeof avanzar === "function";
    escena.x = { componentes: hojaX.componentes.length, cables: hojaX.cables.length, bobinas: [contar(simX.tension), contar(conS1X.tension)], reloj };
    // Con reloj: 200 KT y las 100 K de los de desconexión; sin reloj (B), las 200 K en el acto.
    if (conS1X.detenida || escena.x.bobinas[0] !== 0 || escena.x.bobinas[1] !== (reloj ? 300 : 400)) throw new Error(`X: la escena no hace lo esperado (${JSON.stringify(escena.x)}).`);
    let vencidos3 = null;
    if (reloj) {
      vencidos3 = avanzar(conS1X, 5000);
      const v4 = avanzar(soltar(vencidos3, ...s1X), 10_000);
      escena.x.vencidos = [vencidos3.vencidos.length, v4.vencidos.length];
      escena.x.bobinasX3X4 = [contar(vencidos3.tension), contar(v4.tension)];
      if (vencidos3.detenida || v4.detenida || escena.x.vencidos.join() !== "100,100" || escena.x.bobinasX3X4.join() !== "400,0") throw new Error(`X: la escena no hace lo esperado (${JSON.stringify(escena.x)}).`);
    }
    const unaX = (medir) => {
      let t0 = performance.now();
      suma += entrar(hojaX, "X1").encendidas.length;
      if (medir) tiempos.X1.push(performance.now() - t0);
      t0 = performance.now();
      suma += pulsar(simX, ...s1X).tension.length;
      if (medir) tiempos.X2.push(performance.now() - t0);
      if (!reloj) return;
      t0 = performance.now();
      suma += avanzar(conS1X, 5000).vencidos.length;
      if (medir) tiempos.X3.push(performance.now() - t0);
      t0 = performance.now();
      suma += avanzar(soltar(vencidos3, ...s1X), 10_000).vencidos.length;
      if (medir) tiempos.X4.push(performance.now() - t0);
    };
    Object.assign(tiempos, { X1: [], X2: [], X3: [], X4: [] });
    for (let i = 0; i < calentamiento; i++) unaX(false);
    for (let i = 0; i < vueltas; i++) unaX(true);

    // Escena FF (T60, docs/plan-T60.md §4): después de X; informa. FF3 y FF4 solo si el motor tiene la falta
    // con retardo (`vencenFalta`).
    const { escenaFF, CELDAS_FF } = await servidor.ssrLoadModule(`/@fs/${ESCENA_X}`);
    const { tocar } = await servidor.ssrLoadModule("/src/core/sim/motor.ts");
    const ff = escenaFF();
    const hojaFF = ff.doc.hojas[0];
    const simFF = entrar(hojaFF, "FF1");
    const conS1FF = pulsar(simFF, ...ff.s1);
    const conFalta = Array.isArray(conS1FF.vencenFalta);
    const rearmar = { disparo: false, polo: 0 };
    escena.ff = { componentes: hojaFF.componentes.length, cables: hojaFF.cables.length, bobinas: contar(conS1FF.tension), conFalta };
    if (conS1FF.detenida || escena.ff.bobinas !== CELDAS_FF) throw new Error(`FF: la escena no hace lo esperado (${JSON.stringify(escena.ff)}).`);
    let vencidaFF = null;
    if (conFalta) {
      vencidaFF = avanzar(conS1FF, 10_000);
      const rearmada = tocar(vencidaFF, ff.f[0], rearmar);
      Object.assign(escena.ff, {
        cuentan: contar(conS1FF.vencenFalta.map((v) => v >= 0)),
        disparan: vencidaFF.faltasVencidas.length,
        bobinasFF3: contar(vencidaFF.tension),
        cuentanFF4: contar(rearmada.vencenFalta.map((v) => v >= 0)),
      });
      const { cuentan, disparan, bobinasFF3, cuentanFF4 } = escena.ff;
      if (vencidaFF.detenida || cuentan !== CELDAS_FF || disparan !== CELDAS_FF || bobinasFF3 !== 0 || cuentanFF4 !== 1) throw new Error(`FF: la escena no hace lo esperado (${JSON.stringify(escena.ff)}).`);
    }
    const unaFF = (medir) => {
      let t0 = performance.now();
      suma += entrar(hojaFF, "FF1").encendidas.length;
      if (medir) tiempos.FF1.push(performance.now() - t0);
      t0 = performance.now();
      suma += pulsar(simFF, ...ff.s1).tension.length;
      if (medir) tiempos.FF2.push(performance.now() - t0);
      if (!conFalta) return;
      t0 = performance.now();
      suma += avanzar(conS1FF, 10_000).faltasVencidas.length;
      if (medir) tiempos.FF3.push(performance.now() - t0);
      t0 = performance.now();
      suma += tocar(vencidaFF, ff.f[0], rearmar).tension.length;
      if (medir) tiempos.FF4.push(performance.now() - t0);
    };
    Object.assign(tiempos, { FF1: [], FF2: [], FF3: [], FF4: [] });
    for (let i = 0; i < calentamiento; i++) unaFF(false);
    for (let i = 0; i < vueltas; i++) unaFF(true);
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
      // T60 (ajuste 5): también 30 s después, con el mismo `avanzar` en A y en B. Una base sin reloj
      // (anterior a T56, como `f22a8cb` en C1 de Temporizadores) no cambia con el tiempo: el estado de ahora.
      const a30 = (s) => resumen(typeof motor.avanzar === "function" ? motor.avanzar(s, 30_000) : s);
      const pulsados = {};
      const pulsados30 = {};
      for (const id of [...motor.pulsables(e.sim.netlist)].sort()) {
        const s = motor.pulsar(e.sim, id);
        pulsados[id] = resumen(s);
        pulsados30[id] = a30(s);
      }
      salida[archivo] = { entrada: resumen(e.sim), entrada30: a30(e.sim), pulsados, pulsados30 };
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
  // Sin el texto de los avisos: lo que cambia solo ahí (T60: «…: dispara en 10 s») se lista aparte.
  const sinAvisos = (x) => JSON.stringify(x, (k, v) => (k === "avisos" ? undefined : v));
  const filas = Object.keys(a).map((archivo) => ({ archivo, igual: JSON.stringify(a[archivo]) === JSON.stringify(b[archivo]), soloAvisos: sinAvisos(a[archivo]) === sinAvisos(b[archivo]) }));
  if (bandera("json")) console.log(JSON.stringify({ a, b, filas }, null, 2));
  console.log(`simular-node --brn: A = ${git(RAIZ, "rev-parse", "--short", "HEAD")} + árbol, B = ${git(base, "rev-parse", "--short", "HEAD")}`);
  for (const f of filas) console.log(`  ${f.igual ? "igual          " : f.soloAvisos ? "solo avisos    " : "SIMULA DISTINTO"} ${f.archivo}`);
  const distintos = filas.filter((f) => !f.igual);
  for (const f of distintos) console.log(`\n${f.archivo}\n  A: ${JSON.stringify(a[f.archivo])}\n  B: ${JSON.stringify(b[f.archivo])}`);
  console.log(`\n${filas.length} archivos, ${distintos.length} distintos (${distintos.filter((f) => !f.soloAvisos).length} simulan distinto, ${distintos.filter((f) => f.soloAvisos).length} solo en los avisos).`);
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
  // Escena X (T56): informa; B sin reloj no tiene X3 ni X4.
  const x = escena.x;
  console.log(`X (informa): ${x.componentes} + ${x.cables}, bobinas ${x.bobinas.join(" → ")}${x.vencidos ? `, vencen ${x.vencidos.join(" y ")}` : ""}`);
  // T60: con B, X lleva también el tope y el juicio de la regla (los juzga el plan de la tarea, a mano).
  const informar = (items) => {
    for (const item of items) {
      if (res.A[0].tiempos[item].length === 0) continue;
      const enB = base && res.B[0].tiempos[item]?.length > 0;
      const b = enB ? med("B", item) : 0;
      const tope = b + Math.max(1, 0.1 * b);
      console.log(`  ${item.padEnd(4)} A ${e(med("A", item))} ms (${porProceso("A", item)})${enB ? `  B ${e(b)} ms (${porProceso("B", item)})  tope ${e(tope)}  ${med("A", item) <= tope ? "pasa" : "NO PASA"}` : ""}`);
    }
  };
  if (base && res.B.some((r) => r.escena.conKT === false)) console.log("  B no conoce los KT (anterior a T55): X y FF se saltean en B; solo A, sin tope.");
  informar(ITEMS_X);
  const ff = escena.ff;
  console.log(`FF (informa): ${ff.componentes} + ${ff.cables}, bobinas ${ff.bobinas}${ff.conFalta ? `, cuentan ${ff.cuentan}, disparan ${ff.disparan}, tras rearmar uno cuenta ${ff.cuentanFF4}` : ""}`);
  informar(ITEMS_FF);
  if (base && filas.some((f) => !f.pasa)) process.exitCode = 1;
}

principal().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
