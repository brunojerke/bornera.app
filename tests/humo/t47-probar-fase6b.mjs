// T47: «Probar la fase 6b» del menú de desarrollo (docs/plan-T47.md), en
// `npm run dev` a 1024×600.
//
// Comprueba:
//  - el botón está en el menú de desarrollo, después de «Probar la fase 6»;
//  - corre y la tabla trae B1–B16, F1–F3, S1–S6, P1 y P2 en el orden de
//    «Probar la fase 6» y al final S7 y S8, con los topes de la netbook
//    (S7 ≤ 5 / 16 ms; S8 ≤ 50 ms, máx.), lo medido y sin K;
//  - las notas de la fase 6 siguen y las de S7 y S8 traen la escena y las
//    191 candidatas del disparo de S8 (el peor caso de T45);
//  - la hoja queda igual: documento, historial y título sin «•».
// Las líneas con «·» son lo medido (headless, por software): no son
// comprobaciones; S7 y S8 no se juzgan acá (sin topes de tiempo en el humo).

import { isDeepStrictEqual } from "node:util";
import { esperar } from "./cdp.mjs";

export const nombre = "T47: «Probar la fase 6b» del menú de desarrollo";

const MODAL = '[role="dialog"][aria-modal="true"]';
/** Lo que puede tardar la corrida en el humo (headless, con el calentamiento). */
const LIMITE_CORRIDA_MS = 300_000;

const info = (texto) => console.log(`  ·   ${texto}`);

/** Celdas de las filas «| Xn |» de una tabla en Markdown. */
function celdas(texto, letra) {
  return texto
    .split(/\r?\n/)
    .filter((l) => new RegExp(`^\\| ${letra}\\d+ \\|`).test(l))
    .map((l) => l.split("|").slice(1, -1).map((c) => c.trim()));
}

export default async function (p, comprobar) {
  const documento = () => p.evaluar("JSON.parse(JSON.stringify(bornera.editor.documento))");
  const pasos = () => p.evaluar("bornera.editor.historial.hechos.length");
  const titulo = () => p.evaluar("document.title");
  const dialogo = () =>
    p.evaluar(`(() => { const d = document.querySelector('${MODAL}'); if (!d) return null;
      return { titulo: d.querySelector("h2")?.textContent.trim(), resultado: d.querySelector("textarea")?.value ?? null }; })()`);
  const clicEn = async (expresion, que) => {
    const k = await p.evaluar(`(() => { const b = ${expresion}; if (!b) return null; b.scrollIntoView({ block: "nearest" });
      const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!k) throw new Error(`No está ${que}.`);
    await p.clic(k);
  };
  const boton = (selector, texto) => `[...document.querySelectorAll('${selector}')].find((b) => b.textContent.trim() === ${JSON.stringify(texto)})`;
  const abrirMenu = () => clicEn(`document.querySelector('button[aria-label="Menú de desarrollo"]')`, "el menú de desarrollo");

  // ── El botón ───────────────────────────────────────────────────────────
  await abrirMenu();
  const items = await p.evaluar(`[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((b) => b.textContent.trim())`);
  const i6 = items.indexOf("Probar la fase 6…");
  comprobar("«Probar la fase 6b…» está en el menú de desarrollo, después de «Probar la fase 6…»", i6 >= 0 && items[i6 + 1] === "Probar la fase 6b…", JSON.stringify(items));

  // ── Corre ──────────────────────────────────────────────────────────────
  const antes = { documento: await documento(), pasos: await pasos(), titulo: await titulo() };
  await clicEn(boton('[role="menu"] button', "Probar la fase 6b…"), "«Probar la fase 6b…» en el menú");
  const t0 = Date.now();
  await p.esperarA(`document.querySelector('${MODAL} textarea') !== null`, LIMITE_CORRIDA_MS);
  const d = await dialogo();
  const texto = d.resultado;
  info(`corrida: ${((Date.now() - t0) / 1000).toFixed(1)} s`);

  // ── La tabla ───────────────────────────────────────────────────────────
  const encabezado = texto.split("\n")[0];
  comprobar("el diálogo del resultado se titula «Probar la fase 6b»", d.titulo === "Probar la fase 6b", String(d.titulo));
  comprobar("encabezado de la fase 6b con la versión, el lienzo y «sin disco»", /^Probar la fase 6b · Bornera \S+ · .* · lienzo 1366×768 fuera de pantalla · sin disco · \d+ s$/.test(encabezado), encabezado);
  const filas = texto
    .split(/\r?\n/)
    .filter((l) => /^\| [BFSP]\d+ \|/.test(l))
    .map((l) => l.split("|")[1].trim());
  const esperadas = [...Array.from({ length: 16 }, (_, i) => `B${i + 1}`), "F1", "F2", "F3", "S1", "S2", "S3", "S4", "S5", "S6", "P1", "P2", "S7", "S8"];
  comprobar("las filas, en el orden de «Probar la fase 6» y al final S7 y S8", isDeepStrictEqual([...new Set(filas)], esperadas), JSON.stringify([...new Set(filas)]));
  const s = celdas(texto, "S");
  const s7 = s.find((c) => c[0] === "S7") ?? [];
  const s8 = s.find((c) => c[0] === "S8") ?? [];
  comprobar(
    "S7 con el tope de la netbook (≤ 5 / 16 ms), «mediana / máx. de 20», lo medido y sin K",
    s7[2] === "mediana / máx. de 20" && s7[3] === "≤ 5 / 16 ms" && /^\d+,\d \/ \d+,\d ms$/.test(s7[4] ?? "") && ["pasa", "no pasa"].includes(s7[5]) && s7[6] === "—",
    JSON.stringify(s7),
  );
  comprobar(
    "S8 con el tope de la netbook (≤ 50 ms, máx.), «máx. / mediana de 20», lo medido y sin K",
    s8[2] === "máx. / mediana de 20" && s8[3] === "≤ 50 ms (máx.)" && /^\d+,\d \/ \d+,\d ms$/.test(s8[4] ?? "") && ["pasa", "no pasa"].includes(s8[5]) && s8[6] === "—",
    JSON.stringify(s8),
  );
  const candidatas = texto.split("\n").find((l) => l.startsWith("S8, disparo por corto:"));
  comprobar("la nota de S8 trae 191 candidatas (el peor caso de T45)", /^S8, disparo por corto: 191 candidatas y \d+ recálculos por clic/.test(candidatas ?? ""), String(candidatas));
  comprobar("la nota de S7 y S8 trae la escena con el puente (2000 + 3520) y los 95 M", texto.includes("S7 y S8: escena de potencia de 2000 componentes + 3520 cables (S8, con el puente), los S1 de las 95 inversiones apretados"));
  comprobar(
    "las notas de la fase 6 siguen (escena de potencia y desglose de S6, escena de mando)",
    texto.includes("S6: escena de potencia de 2000 componentes + 3519 cables (95 trifásicas, 1526 redes)") && texto.includes("S6, desglose") && texto.includes("2000 componentes + 2200 cables (300 bobinas)"),
  );
  for (const c of [s7, s8]) info(`${c[0]}: ${c[4]} (${c[5]})`);
  if (candidatas) info(candidatas);

  // ── La hoja quedó igual ────────────────────────────────────────────────
  comprobar(
    "la hoja quedó igual: documento, historial y título, sin «•»",
    isDeepStrictEqual(await documento(), antes.documento) && (await pasos()) === antes.pasos && (await titulo()) === antes.titulo && !(await titulo()).includes("•"),
    await titulo(),
  );
  comprobar("se sigue mostrando la hoja (no una escena del banco)", await p.evaluar("bornera.activo() === bornera.editor"));
  await clicEn(boton(`${MODAL} button`, "Cerrar"), "el botón Cerrar");
  await esperar(100);
}
