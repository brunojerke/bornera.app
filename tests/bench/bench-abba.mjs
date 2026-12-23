// node tests/bench/bench-abba.mjs --base=RAIZ --salida=CARPETA: `npm run bench`
// de este árbol (A) contra el de otra raíz (B, un worktree de la base con
// node_modules), con su juicio (tarea del banco; docs/plan-banco.md).
//
// Corre 4 bloques A B B A: 8 corridas por árbol, unos 5 a 6 minutos en la PC.
// Con 4 por árbol, el mismo código contra sí mismo no pasaba en 1 de cada 3.
//
// El juicio está en juzgarBench.mjs.
//
// Opciones:
//   --base=RAIZ       la raíz de B (la de este árbol: contra sí mismo)
//   --head=RAIZ       la raíz de A (por defecto, este árbol)
//   --salida=CARPETA  donde quedan bench-NN-a.json y bench-NN-b.json
//   --bloques=N       bloques A B B A (4)
//   --juzgar=CARPETA  no mide: juzga lo guardado ahí
// Sale con 1 si no pasa. No agrega dependencias.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CORRIDAS, juzgarBench, ordenAbba, tablaBench } from "./juzgarBench.mjs";

async function principal() {
  const opcion = (/** @type {string} */ n) => process.argv.find((x) => x.startsWith(`--${n}=`))?.slice(n.length + 3);
  const juzgar = opcion("juzgar");
  const carpeta = resolve(juzgar ?? opcion("salida") ?? "");
  if (!juzgar) {
    const aqui = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
    const raices = { a: resolve(opcion("head") ?? aqui), b: resolve(opcion("base") ?? "") };
    if (!opcion("base") || !opcion("salida")) throw new Error("Hacen falta --base=RAIZ y --salida=CARPETA (o --juzgar=CARPETA).");
    for (const r of Object.values(raices)) if (!existsSync(join(r, "tests/bench/correr.mjs"))) throw new Error(`${r} no es una raíz de Bornera.`);
    mkdirSync(carpeta, { recursive: true });
    if (readdirSync(carpeta).some((f) => /^bench-\d+-[ab]\.json$/.test(f))) throw new Error(`${carpeta} ya tiene corridas: usá otra carpeta.`);
    console.log(`A = ${raices.a}\nB = ${raices.b}`);
    for (const [i, x] of ordenAbba(Number(opcion("bloques") ?? CORRIDAS / 2)).entries()) {
      const t0 = Date.now();
      writeFileSync(join(carpeta, `bench-${String(i).padStart(2, "0")}-${x}.json`), await correr(raices[x]));
      console.log(`corrida ${i + 1} · ${x.toUpperCase()} · ${Math.round((Date.now() - t0) / 1000)} s`);
    }
  }
  const lee = (/** @type {string} */ x) =>
    readdirSync(carpeta)
      .filter((f) => new RegExp(`^bench-\\d+-${x}\\.json$`).test(f))
      .sort()
      .map((f) => JSON.parse(readFileSync(join(carpeta, f), "utf8")).mediciones);
  const [a, b] = [lee("a"), lee("b")];
  const juicio = juzgarBench(b, a);
  console.log(`\nMediana de ${a.length} corridas de A y ${b.length} de B.${Math.min(a.length, b.length) < CORRIDAS ? ` Con menos de ${CORRIDAS} por árbol no decide.` : ""}\n`);
  console.log(tablaBench(juicio));
  if (!juicio.pasa) process.exitCode = 1;
}

/**
 * Una corrida de `correr.mjs --json` en `raiz`: su salida.
 * @param {string} raiz
 * @returns {Promise<string>}
 */
function correr(raiz) {
  return new Promise((listo, falla) => {
    const p = spawn(process.execPath, ["tests/bench/correr.mjs", "--json"], { cwd: raiz, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    let [salida, error] = ["", ""];
    p.stdout.setEncoding("utf8").on("data", (t) => (salida += t));
    p.stderr.setEncoding("utf8").on("data", (t) => (error += t));
    p.on("error", falla);
    p.on("close", (codigo) => (codigo === 0 ? listo(salida) : falla(new Error(`El banco falló en ${raiz} (sale ${codigo}).\n${error}`))));
  });
}

await principal();
