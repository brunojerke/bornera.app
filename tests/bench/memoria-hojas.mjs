// node tests/bench/memoria-hojas.mjs: la memoria de D13 (I4a, ajuste 3 de la
// fase; `docs/plan-I4a.md` §2.7) en WebView2, con la app real. Solo Windows.
//
// Compara la escena de 2000 + cables partida en 4 hojas de 500 (las 4
// visitadas) contra las mismas franjas en 1 hoja (`bancoEnFranjas`: mismos
// componentes y cables). Por cada apertura:
//   1. abre el exe con el `.brn` como argumento (como el doble clic de T25) y
//      espera «Abierto» en la barra de estado;
//   2. con 4 hojas, toca las pestañas 2, 3 y 4 (`[role="tab"]` de la lista
//      «Hojas»), esperando `--espera` ms en cada una; con 1 hoja espera lo
//      mismo, así las dos están abiertas el mismo tiempo;
//   3. espera otra vez `--espera` ms (R11 en reposo);
//   4. libera lo que no se usa (`HeapProfiler.collectGarbage`, dos veces) y
//      lee la memoria de JavaScript (`Runtime.getHeapUsage`, usedSize);
//   5. suma la memoria privada de los `msedgewebview2.exe` que cuelgan del
//      exe (navegador, página, GPU, utilidades).
// Las aperturas se intercalan (1 hoja, 4 hojas, 1 hoja…). De cada memoria
// decide la mediana; si con 4 hojas alguna es más de 50 % mayor: frenar y
// avisar (la regla está en memoriaD13.mjs).
//
// Antes de medir: no tiene que quedar ningún msedge headless del humo (si
// queda, no mide y dice cuáles), ni otra Bornera abierta (ver webview2.mjs).
// Abrir por argumento cambia «Abrir reciente» de la app instalada: la lista
// se lee con una apertura sin archivo antes de medir y se repone con otra al
// final, también si la medición falla.
// Necesita un exe con pestañas (I4a): `npm run tauri build -- --no-bundle`.
//
// Opciones:
//   --exe=RUTA       por defecto src-tauri/target/release/bornera.exe
//   --aperturas=N    aperturas por escena (por defecto 3)
//   --espera=MS      espera por pestaña y en reposo (por defecto 4000)
//   --puerto=N       puerto de depuración (por defecto 9333)
//   --json           imprime el resultado crudo en JSON
// No agrega dependencias.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { argumentos, conLaApp, esperar, unDecimal } from "./webview2.mjs";
import { juzgarMemoria, msedgeDelHumo, privadaWebView2, TOPE_D13 } from "./memoriaD13.mjs";

const RAIZ = fileURLToPath(new URL("../..", import.meta.url));
const SIMBOLOS = 2000;
const FRANJAS = 4;
const MB = 2 ** 20;
/** La clave de «Abrir reciente» en `localStorage` (`src/ui/recientes.ts`). */
const CLAVE_RECIENTES = "bornera.recientes";

const { opcion, bandera, entero } = argumentos();
const exe = opcion("exe") ?? `${RAIZ}src-tauri/target/release/bornera.exe`;
const aperturas = entero("aperturas", 3);
const espera = entero("espera", 4000);
const puerto = entero("puerto", 9333);

/** Los procesos de Windows: pid, padre, nombre, memoria privada (bytes) y línea de comandos. */
function procesos() {
  const ps = [
    "$h = @{}; foreach ($x in Get-Process) { $h[[int]$x.Id] = $x.PrivateMemorySize64 }",
    "Get-CimInstance Win32_Process | ForEach-Object { [pscustomobject]@{ pid = [int]$_.ProcessId; padre = [int]$_.ParentProcessId; nombre = $_.Name; privada = [int64]$h[[int]$_.ProcessId]; linea = $_.CommandLine } } | ConvertTo-Json -Compress",
  ].join("; ");
  const salida = execFileSync("powershell", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8", maxBuffer: 64 * MB });
  const lista = JSON.parse(salida);
  return Array.isArray(lista) ? lista : [lista];
}

/** Arma los dos `.brn` (gzip, como los guarda la app) con el código de la app, cargado con Vite. */
async function armarArchivos() {
  const { createServer } = await import("vite");
  const servidor = await createServer({
    root: RAIZ,
    logLevel: "error",
    clearScreen: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const { serializar } = await servidor.ssrLoadModule("/src/core/io/index.ts");
    const { empaquetar } = await servidor.ssrLoadModule("/src/ui/brn.ts");
    const { bancoEnFranjas } = await servidor.ssrLoadModule("/src/editor/banco.ts");
    const { hojas, una, quitados } = bancoEnFranjas(SIMBOLOS, FRANJAS);
    const carpeta = join(tmpdir(), "bornera-memoria-hojas");
    mkdirSync(carpeta, { recursive: true });
    const rutas = {};
    for (const [escena, doc] of [["una", una], ["hojas", hojas]]) {
      const { bytes, comprimido } = await empaquetar(serializar(doc));
      if (!comprimido) throw new Error("No se comprimió (falta CompressionStream).");
      rutas[escena] = join(carpeta, `memoria-${escena}.brn`);
      writeFileSync(rutas[escena], bytes);
    }
    const cables = una.hojas[0].cables.length;
    return { rutas, quitados, cables };
  } finally {
    await servidor.close();
  }
}

const MODAL = '[role="dialog"][aria-modal="true"]';
const PESTANAS = '[role="tablist"][aria-label="Hojas"] [role="tab"]';

/** Una apertura: abre el archivo, visita las hojas, libera y mide. */
function medirApertura(escena, ruta) {
  return conLaApp(
    exe,
    puerto,
    async (pagina, pid) => {
      // 1. «Abierto» en la barra (o un diálogo, que es un error).
      let abierto = false;
      for (let i = 0; i < 1200 && !abierto; i++) {
        const estado = await pagina.evaluar(
          `JSON.stringify({ barra: document.querySelector('[role="status"]')?.textContent.trim() ?? "", modal: document.querySelector('${MODAL} h2')?.textContent.trim() ?? null })`,
        );
        const { barra, modal } = JSON.parse(estado);
        if (modal) throw new Error(`Al abrir salió «${modal}». ¿El exe es de I4a?`);
        abierto = barra.startsWith("Abierto");
        if (!abierto) await esperar(100);
      }
      if (!abierto) throw new Error("El archivo no abrió a tiempo (no salió «Abierto»).");
      // 2. Las pestañas.
      const cantidad = await pagina.evaluar(`document.querySelectorAll('${PESTANAS}').length`);
      const esperadas = escena === "hojas" ? FRANJAS : 1;
      if (cantidad !== esperadas) throw new Error(`Hay ${cantidad} pestañas y tendría que haber ${esperadas}. ¿El exe es de I4a?`);
      for (let i = 1; i < FRANJAS; i++) {
        if (escena === "hojas") {
          await pagina.evaluar(`document.querySelectorAll('${PESTANAS}')[${i}].click()`);
          // Tira si la pestaña no queda elegida en 10 s.
          await pagina.esperarA(`document.querySelectorAll('${PESTANAS}')[${i}]?.getAttribute("aria-selected") === "true"`, 10000);
        }
        await esperar(espera);
      }
      // 3. Reposo.
      await esperar(espera);
      // 4. JavaScript tras liberar.
      await pagina.cdp("HeapProfiler.collectGarbage");
      await esperar(500);
      await pagina.cdp("HeapProfiler.collectGarbage");
      const uso = await pagina.cdp("Runtime.getHeapUsage");
      const js = uso.usedSize;
      if (!Number.isFinite(js)) throw new Error(`No pude leer la memoria de JavaScript: ${JSON.stringify(uso)}`);
      // 5. Privada de WebView2.
      const privada = privadaWebView2(procesos(), pid);
      if (privada.procesos === 0) throw new Error("No encontré procesos de WebView2 colgando del exe.");
      return { escena, js, privada: privada.bytes, procesosWebView2: privada.procesos };
    },
    [ruta],
  );
}

async function main() {
  if (process.platform !== "win32") throw new Error("Solo Windows (WebView2).");
  if (!existsSync(exe)) throw new Error(`No existe ${exe}. Compilá con: npm run tauri build -- --no-bundle`);
  const humo = msedgeDelHumo(procesos());
  if (humo.length > 0) {
    throw new Error(
      `Quedan ${humo.length} msedge headless del humo (pid ${humo.map((p) => p.pid).join(", ")}): cerralos antes de medir, ` +
        `por ejemplo con Stop-Process -Id ${humo.map((p) => p.pid).join(",")}`,
    );
  }
  const { rutas, quitados, cables } = await armarArchivos();
  // Abrir por argumento sube el archivo en «Abrir reciente» (D3-A) del perfil
  // de la app instalada: la lista se lee antes y se repone al final.
  const { recientes } = await conLaApp(exe, puerto, async (p) => ({ recientes: await p.evaluar(`localStorage.getItem(${JSON.stringify(CLAVE_RECIENTES)})`) }));
  const corridas = [];
  try {
    for (let i = 0; i < aperturas; i++) {
      for (const escena of ["una", "hojas"]) {
        const r = await medirApertura(escena, rutas[escena]);
        corridas.push(r);
        if (!bandera("json")) {
          console.log(
            `apertura ${i + 1} · ${escena === "una" ? "1 hoja " : "4 hojas"} · JS ${unDecimal(r.js / MB)} MB · ` +
              `privada ${unDecimal(r.privada / MB)} MB (${r.procesosWebView2} procesos)` +
              (r.recuperar ? " · (salió «Bornera no se cerró bien»: Esc)" : ""),
          );
        }
      }
    }
  } finally {
    const clave = JSON.stringify(CLAVE_RECIENTES);
    await conLaApp(exe, puerto, async (p) => {
      await p.evaluar(recientes === null ? `localStorage.removeItem(${clave})` : `localStorage.setItem(${clave}, ${JSON.stringify(recientes)})`);
      return {};
    });
  }
  const juicio = juzgarMemoria(corridas);
  if (bandera("json")) {
    console.log(JSON.stringify({ tope: TOPE_D13, simbolos: SIMBOLOS, franjas: FRANJAS, cables, quitados, espera, juicio, corridas }, null, 2));
    return;
  }
  console.log(
    `\nMemoria D13: ${SIMBOLOS} + ${cables} cables (sin ${quitados} entre franjas), 1 hoja contra ${FRANJAS} hojas de ` +
      `${SIMBOLOS / FRANJAS} visitadas; mediana de ${aperturas} aperturas.`,
  );
  console.log("| Memoria | 1 hoja (MB) | 4 hojas (MB) | 4 / 1 | Tope | |");
  console.log("|---|---|---|---|---|---|");
  for (const f of juicio.filas) {
    console.log(
      `| ${f.nombre} | ${unDecimal(f.una / MB)} | ${unDecimal(f.hojas / MB)} | ${f.razon.toFixed(2).replace(".", ",")} | ` +
        `${TOPE_D13.toFixed(2).replace(".", ",")} | ${f.pasa ? "pasa" : "no pasa"} |`,
    );
  }
  console.log(juicio.pasa ? "\nPasa." : "\nNo pasa: frenar y avisar (D13 se vuelve a decidir).");
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
