// I1b: «Probar la fase Interfaz» del menú de desarrollo (docs/plan-I1b.md §4),
// en `npm run dev` a 1024×600: está después de «Probar la fase 6b», la tabla
// trae lo de la 6b en el mismo orden y al final S9, S10 (I2), S12 (I4b; S11a
// y S11b, con letra, no entran en esta lista), S13 y S14 (I5b2, en el lienzo
// real) y desde C2 de la fase 6c Y1, Y2, Z1, Z2, W1 y W2. Desde la tarea del
// banco (docs/plan-banco.md), G1 a G9 no van ahí: son «Probar la escena G», el
// ítem que sigue, y se corren después;
// y la hoja queda igual, con su vista y las reglas como estaban. Las líneas con «·» son lo medido (headless, por software): no se juzgan acá.

import { isDeepStrictEqual } from "node:util";
import { esperar } from "./cdp.mjs";

export const nombre = "«Probar la fase Interfaz» del menú de desarrollo (I1b)";

const MODAL = '[role="dialog"][aria-modal="true"]';
/** Lo que puede tardar la corrida en el humo (headless, con el calentamiento). */
const LIMITE_CORRIDA_MS = 300_000;

const info = (texto) => console.log(`  ·   ${texto}`);

/** Celdas de las filas «| Xn |» de una tabla en Markdown. */
function celdas(texto, letra, sufijo = "") {
  return texto
    .split(/\r?\n/)
    .filter((l) => new RegExp(`^\\| ${letra}\\d+${sufijo} \\|`).test(l))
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
  const i6 = items.indexOf("Probar la fase 6b…");
  comprobar("«Probar la fase Interfaz…» está en el menú de desarrollo, después de «Probar la fase 6b…»", i6 >= 0 && items[i6 + 1] === "Probar la fase Interfaz…", JSON.stringify(items));
  comprobar("y después, «Probar la escena G…»", items[i6 + 2] === "Probar la escena G…", JSON.stringify(items));

  // ── Corre ──────────────────────────────────────────────────────────────
  const vista = () => p.evaluar(`(() => { const c = bornera.activo().vista.camara; return [c.x, c.y, c.zoom, !!document.querySelector(".regla.sup")]; })()`);
  const antes = { documento: await documento(), pasos: await pasos(), titulo: await titulo(), vista: await vista() };
  await clicEn(boton('[role="menu"] button', "Probar la fase Interfaz…"), "«Probar la fase Interfaz…» en el menú");
  const t0 = Date.now();
  await p.esperarA(`document.querySelector('${MODAL} textarea') !== null`, LIMITE_CORRIDA_MS);
  const d = await dialogo();
  const texto = d.resultado;
  info(`corrida: ${((Date.now() - t0) / 1000).toFixed(1)} s`);

  // ── La tabla ───────────────────────────────────────────────────────────
  const encabezado = texto.split("\n")[0];
  comprobar("el diálogo del resultado se titula «Probar la fase Interfaz»", d.titulo === "Probar la fase Interfaz", String(d.titulo));
  comprobar("encabezado de la fase Interfaz con la versión, el lienzo y «sin disco»", /^Probar la fase Interfaz · Bornera \S+ · .* · lienzo 1366×768 fuera de pantalla · sin disco · \d+ s$/.test(encabezado), encabezado);
  const filas = texto
    .split(/\r?\n/)
    .filter((l) => /^\| [BFSPYZW]\d+ \|/.test(l))
    .map((l) => l.split("|")[1].trim());
  const esperadas = [...Array.from({ length: 16 }, (_, i) => `B${i + 1}`), "F1", "F2", "F3", "S1", "S2", "S3", "S4", "S5", "S6", "P1", "P2", "S7", "S8", "S9", "S10", "S12", "S13", "S14", "Y1", "Y2", "Z1", "Z2", "W1", "W2"];
  comprobar("las filas, en el orden de «Probar la fase 6b» y al final S9, S10, S12, S13, S14 y las de Y, Z y W", isDeepStrictEqual([...new Set(filas)], esperadas), JSON.stringify([...new Set(filas)]));
  const s9 = celdas(texto, "S").find((c) => c[0] === "S9") ?? [];
  comprobar(
    "S9 con el tope de la netbook (≤ 33 / 100 ms), 40 Pasos, lo medido y sin K",
    s9[2] === "máx. de cuadro / por gesto de 40" && s9[3] === "≤ 33 / 100 ms" && /^\d+,\d \/ \d+,\d ms$/.test(s9[4] ?? "") && ["pasa", "no pasa"].includes(s9[5]) && s9[6] === "—",
    JSON.stringify(s9),
  );
  comprobar("las notas de la 6b siguen y la de S9 trae la escena", texto.includes("S8, disparo por corto: 191 candidatas") && texto.includes("S9: escena de mando de 2000 componentes + 2200 cables"));
  info(`S9: ${s9[4]} (${s9[5]})`);
  const s10 = celdas(texto, "S").find((c) => c[0] === "S10") ?? [];
  comprobar(
    "S10 con el tope de la netbook (máx. ≤ 33 ms), 5 disparos de 6 cuadros, lo medido y sin K",
    s10[2] === "mediana / máx. de 30 cuadros" && s10[3] === "máx. ≤ 33 ms" && /^\d+,\d \/ \d+,\d ms$/.test(s10[4] ?? "") && ["pasa", "no pasa"].includes(s10[5]) && s10[6] === "—",
    JSON.stringify(s10),
  );
  comprobar("la nota de S10 trae la escena de potencia", texto.includes("S10: escena de potencia de 2000 componentes"));
  info(`S10: ${s10[4]} (${s10[5]})`);
  const s12 = celdas(texto, "S").find((c) => c[0] === "S12") ?? [];
  comprobar(
    "S12 con el tope de la netbook (≤ 300 ms, el de S6), 5 entradas en 4 hojas, lo medido y sin K",
    s12[1] === "Entrar a Simular, potencia 2000 en 4 hojas, al 31 %, hasta nítido" && s12[2] === "máx. / mediana de 5" && s12[3] === "≤ 300 ms (máx.)" && /^\d+,\d \/ \d+,\d ms$/.test(s12[4] ?? "") && ["pasa", "no pasa"].includes(s12[5]) && s12[6] === "—",
    JSON.stringify(s12),
  );
  comprobar("la nota de S12 trae las 4 hojas y el desglose", texto.includes("S12: la escena de S6 en 4 hojas de 504, 504, 504, 488 componentes") && texto.includes("S12, desglose (máx. de cada parte, ms): R4 "));
  info(`S12: ${s12[4]} (${s12[5]})`);
  const s13 = celdas(texto, "S").find((c) => c[0] === "S13") ?? [];
  const s14 = celdas(texto, "S").find((c) => c[0] === "S14") ?? [];
  comprobar(
    "S13 (reglas por cuadro): 240 cuadros, mediana ≤ 1 ms de la PC, lo medido con dos decimales",
    s13[2] === "mediana / máx. de 240 cuadros" && s13[3] === "mediana ≤ 1 ms (PC; netbook en C1)" && /^\d+,\d\d \/ \d+,\d\d ms$/.test(s13[4] ?? "") && ["pasa", "no pasa"].includes(s13[5]),
    JSON.stringify(s13),
  );
  comprobar("S14 (barra de estado por cuadro): máx. ≤ 1 y pasa", s14[3] === "máx. ≤ 1" && /^\d+ \/ 1 por cuadro$/.test(s14[4] ?? "") && s14[5] === "pasa", JSON.stringify(s14));
  comprobar("la nota de S13 trae la escena de 2000 en el lienzo real", texto.includes("S13 y S14: en el lienzo real de ") && texto.includes("la escena de 2000 componentes"));
  info(`S13: ${s13[4]} (${s13[5]}) · S14: ${s14[4]}`);
  const f6c = [...celdas(texto, "Y"), ...celdas(texto, "Z"), ...celdas(texto, "W")];
  comprobar("sin filas G: van en su ítem (tarea del banco)", celdas(texto, "G", "[abc]?").length === 0);
  await clicEn(boton(`${MODAL} button`, "Cerrar"), "el botón Cerrar");
  await esperar(100);

  // ── La escena G, en su ítem ─────────────────────────────────────────────
  await abrirMenu();
  await clicEn(boton('[role="menu"] button', "Probar la escena G…"), "«Probar la escena G…» en el menú");
  const tG = Date.now();
  await p.esperarA(`document.querySelector('${MODAL} textarea') !== null`, LIMITE_CORRIDA_MS);
  const dG = await dialogo();
  const textoG = dG.resultado;
  info(`corrida de G: ${((Date.now() - tG) / 1000).toFixed(1)} s`);
  comprobar(
    "«Probar la escena G»: título y encabezado con la versión, el lienzo y «sin disco»",
    dG.titulo === "Probar la escena G" && /^Probar la escena G · Bornera \S+ · .* · lienzo 1366×768 fuera de pantalla · sin disco · \d+ s$/.test(textoG.split("\n")[0]),
    `${dG.titulo} · ${textoG.split("\n")[0]}`,
  );
  comprobar("trae solo filas G", !/^\| [A-FH-Z]\d+[ab]? \|/m.test(textoG));
  const g = celdas(textoG, "G", "[abc]?");
  comprobar("G1 a G4b (T62), G5 (T65), G6 (T65b), G7 (T66), G8 (T68) y G9 (T69), en ese orden", isDeepStrictEqual(g.map((c) => c[0]), ["G1", "G2a", "G2b", "G2c", "G3a", "G3b", "G4a", "G4b", "G5a", "G5b", "G6a", "G6b", "G7", "G8", "G9a", "G9b"]) && g.every((c) => /^\d+,\d\d \/ \d+,\d\d ms$/.test(c[4] ?? "")), JSON.stringify(g));
  comprobar("la nota de G trae la escena y la netlist idéntica", textoG.includes("componentes + 3030 cables + 500 dibujos") && textoG.includes("G4: la netlist con y sin dibujos es idéntica."));
  for (const c of g) info(`${c[0]}: ${c[4]} (${c[5]})`);
  comprobar(
    "Y1, Y2, Z1, Z2, W1 y W2 informan: mediana / máx. de 15, sin tope ni K",
    f6c.length === 6 && f6c.every((c) => c[2] === "mediana / máx. de 15" && c[3] === "informa" && /^\d+,\d\d \/ \d+,\d\d ms$/.test(c[4] ?? "") && c[5] === "se anota" && c[6] === "—"),
    JSON.stringify(f6c),
  );
  comprobar(
    "la nota trae las tres escenas con los conteos de simular-node",
    texto.includes("Y: 2000 componentes + 2800 cables, cargas 600 → 1000. Z: 1800 componentes + 4000 cables, motores girando 0 → 200. W: 1000 componentes + 1400 cables, cargas 200 → 600."),
  );
  info(f6c.map((c) => `${c[0]}: ${c[4]}`).join(" · "));

  // ── La hoja quedó igual ────────────────────────────────────────────────
  comprobar(
    "la hoja quedó igual: documento, historial y título, sin «•»",
    isDeepStrictEqual(await documento(), antes.documento) && (await pasos()) === antes.pasos && (await titulo()) === antes.titulo && !(await titulo()).includes("•"),
    await titulo(),
  );
  comprobar("se sigue mostrando la hoja (no una escena del banco)", await p.evaluar("bornera.activo() === bornera.editor"));
  comprobar("la hoja vuelve con su vista y las reglas como estaban (I5b2)", isDeepStrictEqual(await vista(), antes.vista), JSON.stringify({ antes: antes.vista, despues: await vista() }));
  await clicEn(boton(`${MODAL} button`, "Cerrar"), "el botón Cerrar");
  await esperar(100);
}
