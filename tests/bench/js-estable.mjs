// node tests/bench/js-estable.mjs: el JS estable, o sea lo que baja al abrir la
// app (docs/bench.md, «JS estable»; docs/plan-recorte-js.md).
//
// Compila la app con la misma configuración de Svelte que `npm run build`, en
// una carpeta aparte (`.svelte-kit/js-estable-PID`, que se borra): no toca
// `build/` ni `.svelte-kit/output`. Si `.svelte-kit/output` no existe (una copia
// recién clonada, GitHub), compila ahí y borra solo esa carpeta, que creó esta
// corrida: SvelteKit busca `server/internal.js` en ella aunque la salida sea otra.
// Lo que baja al abrir son las entradas (`entry/start`, `entry/app`, `nodes/*`) y
// todo lo que alcanzan por import fijo; el resto baja con `import()` cuando se usa.
//
//   --json   además, los módulos de cada archivo (tests/arranque.test.ts)
//
// El proyecto no tiene los tipos de Node y un test importa este archivo: sin
// chequeo de tipos (lo exportado lleva el suyo en el comentario).
// @ts-nocheck

import { execFile } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { gzipSync } from "node:zlib";
import { build } from "vite";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * Lo de `--json`, en un proceso aparte y sin las variables de Vitest: con
 * ellas no saldría el build de producción.
 * @returns {Promise<{ archivo: string; estable: boolean; bytes: number; gzip: number; fijos: string[]; modulos: string[] }[]>}
 */
export async function jsEstable() {
  const { VITEST: _v, VITEST_MODE: _m, ...entorno } = process.env;
  const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(import.meta.url), "--json"], {
    env: { ...entorno, NODE_ENV: "production" },
    maxBuffer: 32 * 1024 * 1024,
  });
  return JSON.parse(stdout);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await principal();

async function principal() {
  const json = process.argv.includes("--json");
  process.chdir(RAIZ);
  const habiaOutput = existsSync(".svelte-kit/output");
  const outDir = habiaOutput ? `.svelte-kit/js-estable-${process.pid}` : ".svelte-kit";
  process.env.JS_ESTABLE_SALIDA = outDir;
  // Los avisos de SvelteKit van por consola: con --json, la salida es solo el JSON.
  const log = console.log;
  console.log = console.warn = () => {};

  try {
    await build({ configFile: join(RAIZ, "tests/bench/js-estable.config.mjs"), logLevel: "error" });
    const trozos = new Map(globalThis.borneraTrozos.map((t) => [t.archivo, t]));

    const estables = new Set();
    const seguir = (f) => {
      if (!trozos.has(f) || estables.has(f)) return;
      estables.add(f);
      trozos.get(f).fijos.forEach(seguir);
    };
    for (const f of trozos.keys()) if (/\/(entry|nodes)\/[^/]+\.js$/.test(f)) seguir(f);

    const archivos = [...trozos.values()].map((t) => {
      const texto = readFileSync(join(outDir, "output/client", t.archivo));
      return { estable: estables.has(t.archivo), bytes: texto.length, gzip: gzipSync(texto, { level: 9 }).length, ...t };
    });
    archivos.sort((a, b) => Number(b.estable) - Number(a.estable) || b.bytes - a.bytes);

    if (json) log(JSON.stringify(archivos));
    else {
      for (const a of archivos) log(`${a.estable ? "estable" : "aparte "} ${String(a.bytes).padStart(7)} ${String(a.gzip).padStart(7)}  ${a.archivo.replace("_app/immutable/", "")}`);
      for (const estable of [true, false]) {
        const de = archivos.filter((a) => a.estable === estable);
        const suma = (k) => de.reduce((s, a) => s + a[k], 0);
        log(`${estable ? "JS estable" : "Aparte"}: ${de.length} archivos, ${suma("bytes")} bytes, gzip ${suma("gzip")}`);
      }
    }
  } finally {
    rmSync(habiaOutput ? outDir : ".svelte-kit/output", { recursive: true, force: true });
  }
}
