// node tests/bench/renumerar-node.mjs: mide en Node, sin navegador, cuánto
// tarda «Renumerar todo» (I5d2, docs/plan-I5d.md §6) con la escena del banco
// de 2000 + cables (`documentoBancoCables(2000)`) y con las mismas franjas en
// 4 hojas de 500 (`bancoEnFranjas`). Solo informa (no está en `npm test` ni
// tiene tope).
//
// Para que el renumerado cambie de verdad, antes de medir se mezclan las
// etiquetas de los titulares de cada prefijo (con semilla fija; los contactos
// pasan a la etiqueta nueva de su titular): así cambian casi todas. Se mide:
// - plan: `renumerarTodo(hojas)`, el mapa entero (lo que se calcula al abrir
//   el diálogo);
// - aplicar: `RenumerarTodo` sobre el documento (Historial.ejecutar);
// - deshacer: Historial.deshacer.
// Cada vuelta parte del documento mezclado.
//
// Opciones:
//   --procesos=N       procesos (por defecto 3)
//   --calentamiento=N  vueltas sin medir (por defecto 5)
//   --vueltas=N        vueltas medidas por proceso (por defecto 5)
//   --json             imprime el resultado crudo en JSON
// No agrega dependencias.

import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const ESTE = fileURLToPath(import.meta.url);
const SIMBOLOS = 2000;

const args = process.argv.slice(2);
const valor = (nombre) => args.find((a) => a.startsWith(`--${nombre}=`))?.split("=")[1];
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

async function medirProceso(calentamiento, vueltas) {
  const { createServer } = await import("vite");
  const servidor = await createServer({
    root: RAIZ,
    logLevel: "error",
    clearScreen: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const { documentoBancoCables, bancoEnFranjas } = await servidor.ssrLoadModule("/src/editor/banco.ts");
    const { renumerarTodo, prefijoDe, esTitular } = await servidor.ssrLoadModule("/src/core/model/etiquetado.ts");
    const { RenumerarTodo } = await servidor.ssrLoadModule("/src/core/model/comandos.ts");
    const { Historial } = await servidor.ssrLoadModule("/src/core/model/historial.ts");
    const { buscarSimbolo, esFuente, esSeguidor } = await servidor.ssrLoadModule("/src/core/symbols/index.ts");
    const { normalizarEtiqueta } = await servidor.ssrLoadModule("/src/core/model/etiquetas.ts");

    /** Mezcla las etiquetas numeradas de los titulares de cada prefijo; los contactos siguen a su titular. */
    const mezclar = (doc) => {
      let a = 20261205;
      const azar = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      const porPrefijo = new Map();
      for (const h of doc.hojas)
        for (const c of h.componentes) {
          const d = buscarSimbolo(c.tipo);
          const p = prefijoDe(d);
          const e = normalizarEtiqueta(c.etiqueta);
          if (p === null || e === "" || !/^[A-Z]+\d+$/.test(e) || !e.startsWith(p)) continue;
          let g = porPrefijo.get(p);
          if (!g) porPrefijo.set(p, (g = new Map()));
          g.set(e, null);
        }
      const nueva = new Map();
      for (const [p, g] of porPrefijo) {
        const viejas = [...g.keys()];
        const destino = viejas.map((_, i) => `${p}${i * 3 + 7}`);
        for (let i = destino.length - 1; i > 0; i--) {
          const j = Math.floor(azar() * (i + 1));
          [destino[i], destino[j]] = [destino[j], destino[i]];
        }
        viejas.forEach((v, i) => nueva.set(v, destino[i]));
      }
      for (const h of doc.hojas)
        for (const c of h.componentes) {
          const d = buscarSimbolo(c.tipo);
          if (d && esFuente(d)) continue;
          const e = normalizarEtiqueta(c.etiqueta);
          if ((esTitular(d) || (d && esSeguidor(d))) && nueva.has(e)) c.etiqueta = nueva.get(e);
        }
      return doc;
    };

    const escenas = {
      una: () => mezclar(documentoBancoCables(SIMBOLOS)),
      cuatro: () => mezclar(bancoEnFranjas(SIMBOLOS, 4).hojas),
    };
    const info = {};
    for (const [n, f] of Object.entries(escenas)) {
      const doc = f();
      const plan = renumerarTodo(doc.hojas);
      info[n] = { hojas: doc.hojas.length, componentes: doc.hojas.reduce((s, h) => s + h.componentes.length, 0), titulares: plan.titulares, contactos: plan.contactos, repetida: plan.repetida };
    }

    let suma = 0;
    const vuelta = (n, tiempos) => {
      const doc = escenas[n]();
      const historial = new Historial(doc);
      let t0 = performance.now();
      const plan = renumerarTodo(doc.hojas);
      const t1 = performance.now();
      if (plan.cambios.size === 0) return;
      const cmd = new RenumerarTodo(plan.cambios);
      const t2 = performance.now();
      suma += historial.ejecutar(cmd).componentes.length;
      const t3 = performance.now();
      historial.deshacer();
      const t4 = performance.now();
      if (tiempos) {
        tiempos[n].plan.push(t1 - t0);
        tiempos[n].aplicar.push(t3 - t1);
        tiempos[n].deshacer.push(t4 - t3);
        tiempos[n].total.push(t1 - t0 + (t3 - t2) + (t2 - t1));
      }
      t0 = 0;
    };
    for (let i = 0; i < calentamiento; i++) for (const n of Object.keys(escenas)) vuelta(n, null);
    const tiempos = Object.fromEntries(Object.keys(escenas).map((n) => [n, { plan: [], aplicar: [], deshacer: [], total: [] }]));
    for (let i = 0; i < vueltas; i++) for (const n of Object.keys(escenas)) vuelta(n, tiempos);
    if (suma === 0) throw new Error("No cambió nada: la mezcla no anduvo.");
    return { info, tiempos };
  } finally {
    await servidor.close();
  }
}

// ── Resumen ────────────────────────────────────────────────────────────────

function git(...a) {
  try {
    return execFileSync("git", a, { cwd: RAIZ, encoding: "utf8" }).trim();
  } catch {
    return "?";
  }
}

async function correrHijo(calentamiento, vueltas) {
  const hijo = spawn(process.execPath, [ESTE, "--hijo", `--calentamiento=${calentamiento}`, `--vueltas=${vueltas}`], { cwd: RAIZ, stdio: ["ignore", "pipe", "inherit"] });
  let salida = "";
  hijo.stdout.setEncoding("utf8");
  hijo.stdout.on("data", (d) => (salida += d));
  const [codigo] = await once(hijo, "close");
  if (codigo !== 0) throw new Error(`Un proceso terminó con código ${codigo}.`);
  return JSON.parse(salida);
}

async function principal() {
  const calentamiento = opcion("calentamiento", 5);
  const vueltas = opcion("vueltas", 5);
  if (bandera("hijo")) {
    process.stdout.write(JSON.stringify(await medirProceso(calentamiento, vueltas)));
    return;
  }
  const procesos = opcion("procesos", 3);
  const corridas = [];
  for (let i = 0; i < procesos; i++) corridas.push(await correrHijo(calentamiento, vueltas));
  const sucio = git("status", "--porcelain", "--untracked-files=no") !== "";
  const pasos = ["plan", "aplicar", "deshacer", "total"];
  const resumen = {};
  for (const n of Object.keys(corridas[0].tiempos)) {
    resumen[n] = {};
    for (const p of pasos) {
      const todos = corridas.flatMap((c) => c.tiempos[n][p]);
      resumen[n][p] = { mediana: mediana(todos), maximo: Math.max(...todos) };
    }
  }
  const resultado = { commit: git("rev-parse", "--short", "HEAD") + (sucio ? " con cambios" : ""), node: process.version, procesos, calentamiento, vueltas, escenas: corridas[0].info, resumen };
  if (bandera("json")) {
    console.log(JSON.stringify(resultado, null, 2));
    return;
  }
  const ms = new Intl.NumberFormat("es-AR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  console.log(`Renumerar todo (I5d2, informa) en Node ${resultado.node}, ${resultado.commit}; ${procesos} procesos, ${calentamiento} de calentamiento y ${vueltas} medidas cada uno`);
  for (const [n, e] of Object.entries(resultado.escenas)) {
    console.log(`- ${n === "una" ? "2000 + cables, 1 hoja" : "4 hojas de 500"}: ${e.componentes} componentes; cambian ${e.titulares} titulares y ${e.contactos} contactos${e.repetida ? `; REPETIDA ${e.repetida}` : ""}`);
  }
  console.log("| Escena | Paso | Mediana | Máximo |");
  console.log("|---|---|---:|---:|");
  for (const [n, r] of Object.entries(resumen)) {
    const nombre = n === "una" ? "1 hoja" : "4 hojas";
    for (const p of pasos) console.log(`| ${nombre} | ${p === "total" ? "plan + aplicar" : p} | ${ms.format(r[p].mediana)} ms | ${ms.format(r[p].maximo)} ms |`);
  }
}

principal().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
