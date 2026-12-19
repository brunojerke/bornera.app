// Tarea P2b (docs/netbook-p2b.md): qué retiene T1 y T4 al abrir Bornera.
//
//   node tests/bench/p2b-traza.mjs RUTA-1.json [RUTA-2.json ...] [--json] [--top=N]
//
// Lee las trazas de `p2-arranque.ps1 -Caso traza` (p2b-traza-<equipo>-<k>.json,
// --trace-startup de WebView2) y su -pagina.json (tramos de esa apertura, en ms
// desde la página). Alinea traza y página por la marca `bornera:configuracion`.
//
// Camino crítico (decide la regla de P2b):
//   T1 (página -> HTML terminado): las fases de la navegación del HTML, de los
//      tramos asíncronos de Blink/Edge (BeginNavigationToLoaderStart,
//      FetchStartToReceiveHeaders...). El resto de T1, «HTML: cuerpo y fin».
//   T4 (fin de la ola 1 -> pedido de nodes/2): el hilo de la página
//      (Renderer / CrRendererMain). Cada tarea se baja por su hijo más largo
//      mientras ese hijo ocupe al menos la mitad del padre: la «actividad» es el
//      último de esa cadena. Sin tarea: «hilo de la página libre».
// Regla: una actividad que explique más de la mitad de T1 + T4 es causa.
// Contexto (informa): por hilo, ocupado (unión de tareas toplevel), CPU (tdur) y
// sin CPU (ocupado - CPU: en curso sin correr, por espera de disco o de núcleo).
// La traza estorba: sus ms no se comparan con mediciones sin traza.
// Desde «Arreglo arranque»: sección de almacenamiento (DOM Storage e IndexedDB)
// de la página al nítido; cualquier DOM Storage en el hilo de la página antes de
// la configuración es FRENAR para E4. IndexedDB informa.
import { readFileSync } from "node:fs";

const args = process.argv.slice(2);
const comoJson = args.includes("--json");
const top = Number((args.find((a) => a.startsWith("--top=")) ?? "--top=6").slice(6));
const rutas = args.filter((a) => !a.startsWith("--"));
if (rutas.length === 0) {
  console.error("Uso: node tests/bench/p2b-traza.mjs p2b-traza-<equipo>-<k>.json [...] [--json] [--top=N]");
  process.exit(2);
}

const ms = (x) => (x == null ? "-" : x.toFixed(1).replace(".", ","));
const corto = (u) => {
  try { return new URL(u).pathname.replace(/^\/_app\/immutable\//, "") || "/"; } catch { return ""; }
};
const recortar = (a, b, v0, v1) => Math.max(0, Math.min(b, v1) - Math.max(a, v0));

/** Largo de la unión de intervalos [a, b] recortados a [v0, v1]. */
function union(intervalos, v0, v1) {
  const xs = intervalos.map(([a, b]) => [Math.max(a, v0), Math.min(b, v1)]).filter(([a, b]) => b > a).sort((p, q) => p[0] - q[0]);
  let total = 0;
  let fin = -Infinity;
  for (const [a, b] of xs) {
    if (a > fin) { total += b - a; fin = b; } else if (b > fin) { total += b - fin; fin = b; }
  }
  return total;
}

// Fases de la navegación, en orden (las de Blink; se toma la primera de cada nombre).
const FASES = [
  "BeginNavigationToLoaderStart",
  "LoaderStartToFetchStart",
  "FetchStartToReceiveHeaders",
  "ReceiveHeadersToReceiveResponse",
  "ReceiveResponseToCommit",
  "NavigationCommitSentToParseStart",
];

function analizar(ruta) {
  const crudo = JSON.parse(readFileSync(ruta, "utf8"));
  const ev = Array.isArray(crudo) ? crudo : crudo.traceEvents;
  const pagina = JSON.parse(readFileSync(ruta.replace(/\.json$/, "-pagina.json"), "utf8").replace(/^﻿/, ""));
  const d = pagina.d;

  const procesos = {};
  const hilos = {};
  for (const e of ev) {
    if (e.ph !== "M") continue;
    if (e.name === "process_name") procesos[e.pid] = e.args.name;
    if (e.name === "thread_name") hilos[`${e.pid}:${e.tid}`] = e.args.name;
  }
  const nombreHilo = (k) => `${procesos[k.split(":")[0]] ?? k.split(":")[0]} / ${hilos[k] ?? k.split(":")[1]}`;

  const marca = ev.find((e) => e.name === "bornera:configuracion" && /^[IRi]$/.test(e.ph));
  if (!marca) throw new Error(`${ruta}: no está la marca bornera:configuracion (¿la traza terminó antes?).`);
  const origen = marca.ts - d.cfg * 1000; // µs de la traza en el 0 de la página
  const aMs = (ts) => (ts - origen) / 1000;
  const T1 = [0, d.t1];
  const T4 = d.t4 == null ? null : [d.finOla1, d.finOla1 + d.t4];
  const largo = d.t1 + (d.t4 ?? 0);

  // --- T1: fases de la navegación (tramos asíncronos b/e) ---
  const abiertos = new Map();
  const fases = {};
  for (const e of ev) {
    if ((e.ph !== "b" && e.ph !== "e") || !FASES.includes(e.name)) continue;
    const k = `${e.name}#${e.id ?? JSON.stringify(e.id2)}`;
    if (e.ph === "b") abiertos.set(k, e.ts);
    else if (abiertos.has(k) && !fases[e.name]) {
      const a = aMs(abiertos.get(k));
      const b = aMs(e.ts);
      if (b > a && a > -100 && a < d.t1 + 50) fases[e.name] = [a, b];
    }
  }
  const actividadesT1 = [];
  let cubierto = 0;
  for (const f of FASES) {
    if (!fases[f]) continue;
    const x = recortar(fases[f][0], fases[f][1], T1[0], T1[1]);
    if (x > 0) { actividadesT1.push({ actividad: `T1 · navegación: ${f}`, ms: x }); cubierto += x; }
  }
  if (d.t1 - cubierto > 0.05) actividadesT1.push({ actividad: "T1 · HTML: cuerpo y fin (fuera de las fases)", ms: d.t1 - cubierto });
  // Cookies: si el servicio de red terminó de cargarlas dentro de T1, se informa cuándo.
  const cookies = ev.find((e) => e.name === "SQLitePersistentCookieStore::Backend::FinishedLoadingCookies" && e.ph === "X");

  // --- Tareas por hilo ---
  const porHilo = new Map();
  for (const e of ev) {
    if (e.ph !== "X" || !e.dur) continue;
    const k = `${e.pid}:${e.tid}`;
    if (!porHilo.has(k)) porHilo.set(k, { top: [], todos: [] });
    const h = porHilo.get(k);
    h.todos.push(e);
    if (String(e.cat).split(",").includes("toplevel")) h.top.push(e);
  }
  for (const h of porHilo.values()) {
    h.top.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
    h.externas = [];
    let fin = -Infinity;
    for (const e of h.top) if (e.ts >= fin) { h.externas.push(e); fin = e.ts + e.dur; }
    h.todos.sort((a, b) => a.ts - b.ts || b.dur - a.dur);
  }

  // Baja por el hijo más largo mientras ocupe al menos la mitad del padre.
  function cadena(h, t) {
    const pasos = [t];
    let actual = t;
    for (;;) {
      let mejor = null;
      for (const e of h.todos) {
        if (e.ts < actual.ts) continue;
        if (e.ts >= actual.ts + actual.dur) break;
        if (e === actual || e.dur >= actual.dur) continue;
        if (e.ts + e.dur <= actual.ts + actual.dur && (!mejor || e.dur > mejor.dur)) mejor = e;
      }
      if (!mejor || mejor.dur < actual.dur / 2) break;
      pasos.push(mejor);
      actual = mejor;
    }
    return pasos;
  }
  const rotulo = (e) => `${e.name}${e.args?.data?.url ? ` ${corto(e.args.data.url)}` : ""}`;

  // --- T4: el hilo de la página ---
  const actividadesT4 = [];
  const principal = [...porHilo.entries()].filter(([k]) => hilos[k] === "CrRendererMain" && /Renderer/.test(procesos[k.split(":")[0]] ?? ""))
    .map(([k, h]) => ({ k, h, x: h.externas.filter((t) => T4 && aMs(t.ts) < T4[1] && aMs(t.ts + t.dur) > T4[0]).length }))
    .sort((a, b) => b.x - a.x)[0];
  if (T4 && principal) {
    const acts = new Map();
    let ocupado = 0;
    for (const t of principal.h.externas) {
      const x = recortar(aMs(t.ts), aMs(t.ts + t.dur), T4[0], T4[1]);
      if (x <= 0) continue;
      ocupado += x;
      const c = cadena(principal.h, t);
      const hoja = c[c.length - 1];
      // La hoja, con el módulo o script que la contiene si lo hay en la cadena.
      const conUrl = [...c].reverse().find((e) => e.args?.data?.url);
      const nombre = `T4 · página: ${hoja.name}${conUrl && conUrl !== hoja ? ` (en ${rotulo(conUrl)})` : hoja.args?.data?.url ? ` ${corto(hoja.args.data.url)}` : ""}`;
      const v = acts.get(nombre) ?? { ms: 0, cpu: 0 };
      v.ms += x;
      if (hoja.tdur != null) v.cpu += (hoja.tdur / hoja.dur) * x;
      acts.set(nombre, v);
    }
    for (const [actividad, v] of acts) actividadesT4.push({ actividad, ms: v.ms, cpu: v.cpu });
    if (d.t4 - ocupado > 0.05) actividadesT4.push({ actividad: "T4 · hilo de la página libre (esperando)", ms: d.t4 - ocupado });
  }

  // --- Contexto: ocupado / CPU / sin CPU por hilo, en T1 y en T4 ---
  function contexto(v) {
    if (!v) return [];
    const v0 = origen + v[0] * 1000;
    const v1 = origen + v[1] * 1000;
    const filas = [];
    for (const [k, h] of porHilo) {
      const dentro = h.externas.filter((t) => t.ts < v1 && t.ts + t.dur > v0);
      if (dentro.length === 0) continue;
      const ocupado = union(dentro.map((t) => [t.ts, t.ts + t.dur]), v0, v1) / 1000;
      let cpu = 0;
      for (const t of dentro) if (t.tdur != null) cpu += (t.tdur / t.dur) * (recortar(t.ts, t.ts + t.dur, v0, v1) / 1000);
      filas.push({ hilo: nombreHilo(k), ocupado, cpu, sinCpu: Math.max(0, ocupado - cpu) });
    }
    return filas.sort((a, b) => b.ocupado - a.ocupado);
  }
  const ctx = { T1: contexto(T1), T4: contexto(T4) };
  const suma = (filas, p) => filas.reduce((a, f) => a + f[p], 0);

  // --- Almacenamiento (desde «Arreglo arranque», docs/netbook-arranque.md) ---
  // DOM Storage (sessionStorage / localStorage) e IndexedDB, de la página al
  // nítido, en todos los hilos. «Crítico»: en el hilo de la página, antes de la
  // configuración (una lectura sincrónica ahí detiene el arranque). Regla de E4:
  // ningún DOM Storage crítico. IndexedDB solo informa.
  const RX_DOM = /GetAll|StorageArea|DOMStorage|LocalStorage|SessionStorage/i;
  const RX_IDB = /IndexedDB|\bIDB/;
  const paginaPrincipal = principal?.x ? principal : [...porHilo.entries()]
    .filter(([k]) => hilos[k] === "CrRendererMain" && /Renderer/.test(procesos[k.split(":")[0]] ?? ""))
    .map(([k, h]) => ({ k, h, x: h.externas.filter((t) => aMs(t.ts) < d.cfg && aMs(t.ts + t.dur) > 0).length }))
    .sort((a, b) => b.x - a.x)[0];
  const hasta = pagina.p2 ?? d.cfg;
  const almacen = [];
  for (const e of ev) {
    if (e.ph !== "X" || !(RX_DOM.test(e.name) || RX_IDB.test(e.name))) continue;
    const a = aMs(e.ts);
    const dur = (e.dur ?? 0) / 1000;
    if (a + dur < 0 || a > hasta) continue;
    const k = `${e.pid}:${e.tid}`;
    const tipo = RX_IDB.test(e.name) ? "IndexedDB" : "DOM Storage";
    almacen.push({ tipo, nombre: e.name, hilo: nombreHilo(k), desde: a, ms: dur, critico: !!paginaPrincipal && k === paginaPrincipal.k && a < d.cfg });
  }
  almacen.sort((p, q) => p.desde - q.desde);
  // Archivos del servicio de almacenamiento de WebView2 (abrir, bloquear, borrar)
  // por tramo: antes de la página, página a configuración, configuración a
  // nítido y después (hasta 1 s más). Sumados entre hilos; informa (E5: tiene
  // que salir de configuración a nítido).
  const archivos = { antes: 0, aConfig: 0, aNitido: 0, despues: 0 };
  for (const e of ev) {
    if (e.ph !== "X" || !/storage/i.test(procesos[e.pid] ?? "") || !/^(Directory::|FileLock::)/.test(e.name)) continue;
    const a = aMs(e.ts);
    const x = (e.dur ?? 0) / 1000;
    if (a < 0) archivos.antes += x;
    else if (a < d.cfg) archivos.aConfig += x;
    else if (a < hasta) archivos.aNitido += x;
    else if (a < hasta + 1000) archivos.despues += x;
  }

  const actividades = [...actividadesT1, ...actividadesT4].map((a) => ({ ...a, parte: a.ms / largo })).sort((a, b) => b.ms - a.ms);
  return {
    ruta, equipo: pagina.equipo, afin: pagina.afin, t1: d.t1, t4: d.t4, largo, cfg: d.cfg,
    cookiesListas: cookies ? aMs(cookies.ts) : null,
    almacen, archivos,
    domCritico: almacen.filter((x) => x.critico && x.tipo === "DOM Storage").reduce((s, x) => s + x.ms, 0),
    domCriticos: almacen.filter((x) => x.critico && x.tipo === "DOM Storage").length,
    actividades,
    causa: actividades.filter((a) => a.parte > 0.5).map((a) => a.actividad),
    contexto: Object.fromEntries(Object.entries(ctx).map(([k, f]) => [k, { hilos: f.length, ocupado: suma(f, "ocupado"), cpu: suma(f, "cpu"), sinCpu: suma(f, "sinCpu"), top: f.slice(0, top) }])),
  };
}

const todos = rutas.map(analizar);
if (comoJson) {
  console.log(JSON.stringify(todos, null, 2));
} else {
  for (const r of todos) {
    console.log(`\n## ${r.ruta}`);
    console.log(`Equipo ${r.equipo}${r.afin ? ` · ${r.afin}` : ""} · T1 ${ms(r.t1)} · T4 ${ms(r.t4)} · T1+T4 ${ms(r.largo)} ms (con la traza puesta) · cookies cargadas a los ${ms(r.cookiesListas)} ms`);
    console.log("\nCamino crítico (regla: > 50 % de T1+T4 es causa)");
    for (const a of r.actividades) {
      console.log(`- ${a.actividad}: ${ms(a.ms)} ms (${Math.round(100 * a.parte)} %)${a.cpu != null ? ` · CPU ${ms(a.cpu)}` : ""}${a.parte > 0.5 ? " **CAUSA**" : ""}`);
    }
    console.log(`\nAlmacenamiento, de la página al nítido (crítico = hilo de la página antes de la configuración, ${ms(r.cfg)} ms)`);
    if (r.almacen.length === 0) console.log("- ninguno (ni DOM Storage ni IndexedDB)");
    // Las de menos de 0,1 ms se cuentan, no se listan.
    const chicos = r.almacen.filter((x) => x.ms < 0.1);
    for (const x of r.almacen.filter((x) => x.ms >= 0.1)) {
      console.log(`- ${x.tipo} · ${x.nombre} · ${x.hilo} · a los ${ms(x.desde)} ms · ${ms(x.ms)} ms${x.critico ? " · **CRÍTICO**" : ""}`);
    }
    if (chicos.length) console.log(`- y ${chicos.length} de menos de 0,1 ms (${chicos.filter((x) => x.critico).length} críticos)`);
    console.log(`Archivos del StorageService (Directory:: y FileLock::, ms sumados): antes de la página ${ms(r.archivos.antes)} · página a configuración ${ms(r.archivos.aConfig)} · configuración a nítido ${ms(r.archivos.aNitido)} · después (1 s) ${ms(r.archivos.despues)}`);
    console.log(`DOM Storage en el camino crítico: ${r.domCriticos} (${ms(r.domCritico)} ms)${r.domCriticos ? " → **FRENAR (regla de E4)**" : " → pasa la regla de E4"}`);
    for (const [v, c] of Object.entries(r.contexto)) {
      if (!c.hilos) continue;
      console.log(`\nContexto ${v}: ${c.hilos} hilos con tareas · ocupado ${ms(c.ocupado)} · CPU ${ms(c.cpu)} · sin CPU ${ms(c.sinCpu)} ms (sumados)`);
      console.log("| Hilo | Ocupado | CPU | Sin CPU |\n|---|---:|---:|---:|");
      for (const f of c.top) console.log(`| ${f.hilo} | ${ms(f.ocupado)} | ${ms(f.cpu)} | ${ms(f.sinCpu)} |`);
    }
  }
}
