// Busca un Chrome, Chromium o Edge instalado, para el banco (tests/bench) y
// las pruebas de humo (tests/humo). Sin dependencias: el navegador lo pone la
// máquina.

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { basename, delimiter, join } from "node:path";

function candidatos() {
  const env = process.env;
  if (process.platform === "win32") {
    const raices = [env["PROGRAMFILES"], env["PROGRAMFILES(X86)"], env["LOCALAPPDATA"]].filter(Boolean);
    return raices.flatMap((r) => [
      join(r, "Google", "Chrome", "Application", "chrome.exe"),
      join(r, "Chromium", "Application", "chrome.exe"),
      join(r, "Microsoft", "Edge", "Application", "msedge.exe"),
    ]);
  }
  if (process.platform === "darwin") {
    return [
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Chromium.app/Contents/MacOS/Chromium",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    ];
  }
  const nombres = ["chromium", "chromium-browser", "google-chrome", "google-chrome-stable", "microsoft-edge"];
  const carpetas = (env["PATH"] ?? "").split(delimiter).filter(Boolean);
  return nombres.flatMap((n) => carpetas.map((c) => join(c, n)));
}

/**
 * Ruta del navegador: la pedida (opción --navegador o variable
 * BORNERA_NAVEGADOR) o el primero que encuentre.
 */
export function buscarNavegador(pedido = process.env["BORNERA_NAVEGADOR"]) {
  if (pedido) {
    if (!existsSync(pedido)) throw new Error(`No existe el navegador indicado: ${pedido}`);
    return pedido;
  }
  const encontrado = candidatos().find((c) => existsSync(c));
  if (!encontrado) {
    throw new Error(
      "No encontré Chrome, Chromium ni Edge. Instalá uno o indicá la ruta con " +
        "--navegador=RUTA o la variable BORNERA_NAVEGADOR.",
    );
  }
  return encontrado;
}

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
/** Cuánto se espera a que el navegador se cierre solo, y a que sus procesos desaparezcan. */
const LIMITE_CIERRE_MS = 5000;

/** Le pide al navegador que se cierre, por su puerto de depuración. No falla si no atiende. */
async function pedirCierre(perfil) {
  try {
    const [puerto, ruta] = readFileSync(join(perfil, "DevToolsActivePort"), "utf8").split("\n");
    const ws = new WebSocket(`ws://127.0.0.1:${puerto}${ruta.trim()}`);
    await Promise.race([
      new Promise((listo) => {
        ws.onopen = () => ws.send(JSON.stringify({ id: 1, method: "Browser.close" }));
        ws.onclose = listo;
        ws.onerror = listo;
      }),
      esperar(LIMITE_CIERRE_MS),
    ]);
    ws.close();
  } catch {
    // sin puerto: ya se cerró, o no llegó a abrir
  }
}

/** Windows: los procesos que tienen este perfil en su línea de comando (el nombre de la carpeta es único de la corrida). */
function procesosDe(perfil) {
  const guion = `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne $PID -and $_.CommandLine -like '*${basename(perfil)}*' } | ForEach-Object { $_.ProcessId }`;
  return execFileSync("powershell", ["-NoProfile", "-Command", guion], { encoding: "utf8" })
    .split(/\s+/)
    .filter(Boolean);
}

/** Termina un proceso con sus hijos, por su pid (nunca por nombre de imagen). No falla si ya no está. */
function terminar(pid) {
  try {
    execFileSync("taskkill", ["/PID", String(pid), "/T", "/F"], { stdio: "ignore" });
  } catch {
    // ya no está
  }
}

/**
 * Cierra el navegador con todo su árbol de procesos. En Windows, el Edge que
 * se lanza puede terminar enseguida (código 0) y dejar trabajando a otro
 * proceso, así que no alcanza con el pid propio: se le pide que se cierre por
 * su puerto de depuración y, si algo queda vivo, se terminan los procesos que
 * tienen el perfil de esta corrida. Con uno vivo, el perfil no se puede borrar
 * (EPERM) y el navegador queda abierto sin ventana.
 */
export async function cerrarNavegador(navegador, salida, perfil) {
  await pedirCierre(perfil);
  if (navegador.exitCode === null) {
    if (process.platform === "win32" && navegador.pid !== undefined) terminar(navegador.pid);
    else navegador.kill();
    await salida;
  }
  if (process.platform !== "win32") return;
  try {
    const limite = Date.now() + LIMITE_CIERRE_MS;
    for (;;) {
      const quedan = procesosDe(perfil);
      if (quedan.length === 0) return;
      for (const pid of quedan) terminar(pid);
      if (Date.now() > limite) {
        console.error(`Aviso: quedaron procesos del navegador abiertos (${quedan.join(", ")}).`);
        return;
      }
      await esperar(200);
    }
  } catch (e) {
    console.error(`Aviso: no pude revisar los procesos del navegador (${e instanceof Error ? e.message : e}).`);
  }
}

/** Borra el perfil temporal; si no puede, avisa y sigue (no cambia el código de salida). */
export function borrarPerfil(perfil) {
  try {
    rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  } catch (e) {
    console.error(`Aviso: no pude borrar el perfil temporal ${perfil} (${e instanceof Error ? e.message : e}).`);
  }
}
