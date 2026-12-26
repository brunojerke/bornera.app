// node tests/bench/r12-quieto.mjs --exe=RUTA: R12 en WebView2 con marco y
// dibujos, y con el tiempo del KT a la vista (C1 de la fase Dibujo y
// documentación, docs/plan-C1-dibujo.md §1 d). Solo Windows, con un exe de
// prerelease (usa «Medir reposo (R12)» del menú de desarrollo, sin tocar la app).
//
// En cada apertura, con el `.brn` dibujado como argumento:
//   control      un KT contando, sin Pausa: tiene que dar MÁS de 0 cuadros en
//                cada ventana. Va al empezar y al terminar. Con 0, el script no
//                ve lo que corre y los 0/0 no valen.
//   dibujos      el archivo quieto, en Editar y en Simular.
//   KT «5 s»     la escena X de 1 celda, quieta: en Simular, en Pausa y en Editar.
//   KT contando  en Pausa.
// Regla, fijada antes de medir: en los seis quietos, 0 cuadros y 0 turnos en
// cada ventana válida (página visible al empezar y al terminar); una ventana
// que no vale se repite hasta 3 veces y, si no, no pasa.
//
// Durante una ventana no se le pide nada a la página. No tocar la PC mientras
// corre. Abrir por argumento cambia «Abrir reciente»: se lee antes y se repone
// al final, como en memoria-hojas.mjs.
//
// Opciones:
//   --exe=RUTA        obligatorio
//   --brn=RUTA        el archivo dibujado (tests/circuitos/formato-v2/marcha-parada-dibujada.brn.json)
//   --aperturas=N     2
//   --ventanas=N      por estado (3)
//   --segundos=N      por ventana (10)
//   --capturas=CARPETA  una captura por estado, de la 1.ª apertura
//   --salida=RUTA     el crudo en JSON
//   --puerto=N        9333
// Sale con 1 si no pasa. No agrega dependencias.

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { argumentos, conLaApp, esperar, tocarMenu } from "./webview2.mjs";

const { opcion, entero } = argumentos();
const exe = opcion("exe") ?? "";
const brn = resolve(opcion("brn") ?? fileURLToPath(new URL("../circuitos/formato-v2/marcha-parada-dibujada.brn.json", import.meta.url)));
const aperturas = entero("aperturas", 2);
const ventanas = entero("ventanas", 3);
const segundos = entero("segundos", 10);
const puerto = entero("puerto", 9333);
const capturas = opcion("capturas");
const CLAVE_RECIENTES = JSON.stringify("bornera.recientes");
const F5 = /** @type {const} */ (["F5", "F5", 116]);
const F6 = /** @type {const} */ (["F6", "F6", 117]);
/** Lo quieto que tiene que estar antes de las ventanas: 5 s seguidos, hasta 6 veces. */
const QUIETO_S = 5;

/** Una ventana: cuadros y turnos que corrieron en `s` segundos. */
async function ventana(p, s) {
  const antes = JSON.parse(await p.evaluar("borneraR12.abrir()"));
  await esperar(s * 1000);
  const r = JSON.parse(await p.evaluar("borneraR12.cerrar()"));
  return { cuadros: r.cuadros, turnos: r.turnos, corridas: r.corridas, valida: antes.visible === "visible" && r.visible === "visible", foco: antes.foco && r.foco };
}

/** Las ventanas de un estado. `mueve`: el control, que no espera quieto y pide más de 0 cuadros. */
async function medir(p, apertura, estado, mueve = false) {
  let quieto = mueve ? null : false;
  for (let i = 0; quieto === false && i < 6; i++) {
    const v = await ventana(p, QUIETO_S);
    quieto = v.cuadros + v.turnos === 0;
  }
  if (capturas && apertura === 1) {
    const { data } = await p.cdp("Page.captureScreenshot", { format: "png" });
    mkdirSync(capturas, { recursive: true });
    writeFileSync(join(capturas, `${estado.replace(/[«»,]/g, "").replace(/ /g, "-")}.png`), Buffer.from(data, "base64"));
    await esperar(1000);
  }
  const lista = [];
  for (let k = 0; k < ventanas; k++) {
    let v = await ventana(p, segundos);
    for (let i = 0; i < 2 && !v.valida; i++) v = await ventana(p, segundos);
    lista.push(v);
  }
  const pasa = lista.every((v) => v.valida && (mueve ? v.cuadros > 0 : v.cuadros === 0 && v.turnos === 0));
  console.log(
    `| ${apertura} | ${estado} | ${lista.map((v) => `${v.cuadros}/${v.turnos}${v.valida ? "" : " (no vale)"}`).join(" · ")} | ${lista.every((v) => v.foco) ? "sí" : "no"} | ${mueve ? "más de 0 cuadros" : "0/0"} | ${pasa ? "pasa" : "NO PASA"}${quieto === false ? " (no quedó quieto antes)" : ""} |`,
  );
  return { apertura, estado, mueve, quieto, ventanas: lista, pasa };
}

/** Un botón de la barra, por su nombre. Tira si no está o no se puede tocar. */
async function boton(p, nombre) {
  const ok = await p.evaluar(`(() => { const b = document.querySelector('button[aria-label="${nombre}"]'); if (!b || b.disabled) return false; b.click(); return true; })()`);
  if (!ok) throw new Error(`No se puede tocar «${nombre}».`);
  await esperar(300);
}
const simulando = (p) => p.evaluar(`!document.querySelector('button[aria-label="Detener"]').disabled`);
/** F5 o F6, y que quede en Simular o en Editar. */
async function tecla(p, [key, code, vk], enSimular) {
  await p.tecla(key, code, vk);
  await esperar(300);
  if ((await simulando(p)) !== enSimular) throw new Error(`${key}: tendría que quedar en ${enSimular ? "Simular" : "Editar"}.`);
}

function unaApertura(n) {
  return conLaApp(
    exe,
    puerto,
    async (p) => {
      await p.esperarA(`(document.querySelector('[role="status"]')?.textContent ?? "").trim().startsWith("Abierto")`, 30_000);
      await tocarMenu(p, "Medir reposo (R12)");
      await p.esperarA("!!globalThis.borneraR12", 10_000);
      const filas = [];
      // Envuelve las funciones de la ventana antes de lo primero que se mira.
      await ventana(p, 1);
      filas.push(await medir(p, n, "dibujos, Editar"));
      await tecla(p, F5, true);
      filas.push(await medir(p, n, "dibujos, Simular"));
      await tecla(p, F5, false);
      await p.evaluar(`borneraR12.preparar("cuenta")`);
      filas.push(await medir(p, n, "control, KT contando", true));
      await tecla(p, F6, true);
      filas.push(await medir(p, n, "KT contando, Pausa"));
      const prep = JSON.parse(await p.evaluar(`borneraR12.preparar("chica")`));
      if (!prep.quieto) console.log(`apertura ${n}: la escena del KT no quedó quieta en ${prep.esperaS} s.`);
      filas.push(await medir(p, n, "KT «5 s», Simular"));
      await tecla(p, F6, true);
      filas.push(await medir(p, n, "KT «5 s», Pausa"));
      await boton(p, "Detener");
      if (await simulando(p)) throw new Error("Detener no volvió a Editar.");
      filas.push(await medir(p, n, "KT «5 s», Editar"));
      await p.evaluar(`borneraR12.preparar("cuenta")`);
      filas.push(await medir(p, n, "control final, KT contando", true));
      await p.evaluar("borneraR12.salir()");
      return { filas };
    },
    [brn],
  );
}

async function main() {
  if (process.platform !== "win32") throw new Error("Solo Windows (WebView2).");
  if (!existsSync(exe)) throw new Error(`Hace falta --exe=RUTA (no existe «${exe}»).`);
  if (!existsSync(brn)) throw new Error(`No existe ${brn}.`);
  console.log(`R12 quieto · ${exe}\n${brn}\n${aperturas} aperturas, ${ventanas} ventanas de ${segundos} s por estado\n`);
  const { recientes } = await conLaApp(exe, puerto, async (p) => ({ recientes: await p.evaluar(`localStorage.getItem(${CLAVE_RECIENTES})`) }));
  const filas = [];
  console.log("| Apertura | Estado | Cuadros/turnos por ventana | Con foco | Tiene que dar | |\n|---|---|---|---|---|---|");
  try {
    for (let n = 1; n <= aperturas; n++) filas.push(...(await unaApertura(n)).filas);
  } finally {
    await conLaApp(exe, puerto, async (p) => {
      await p.evaluar(recientes === null ? `localStorage.removeItem(${CLAVE_RECIENTES})` : `localStorage.setItem(${CLAVE_RECIENTES}, ${JSON.stringify(recientes)})`);
      await esperar(1000);
      return {};
    });
  }
  if (opcion("salida")) writeFileSync(opcion("salida"), JSON.stringify({ exe, brn, aperturas, ventanas, segundos, filas }, null, 2));
  const mal = filas.filter((f) => !f.pasa);
  if (mal.some((f) => f.mueve)) console.log("\nEl control dio 0 cuadros: el script no ve lo que corre y los 0/0 NO VALEN.");
  console.log(mal.length ? `\nNO PASA: ${mal.map((f) => `${f.estado} (${f.apertura})`).join("; ")}.` : "\nPasa.");
  if (mal.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
