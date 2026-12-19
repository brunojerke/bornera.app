// T61: formato 2 en la app real a 1024×600 (docs/plan-T61.md). Los dibujos
// se ven desde T62 (t62-dibujos.mjs): acá se mira abrir, editar y guardar.
//  1. La marcha-parada dibujada del corpus (v2) abre sin diálogo, con sus
//     dibujos, su plano y su rótulo en el documento.
//  2. Se mueve un componente y se guarda: sigue en v2, con los dibujos iguales.
//  3. Deshacer, y Simular entra igual que siempre.
//  4. La misma en el formato 1 abre sin diálogo y se guarda en el 1, igual.
//  5. Un v2 con un dibujo inválido (11 líneas; \r) y uno del formato 3 no
//     abren: el diálogo dice qué falló y el documento queda como estaba.

import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { fileURLToPath } from "node:url";
import { CTRL, esperar } from "./cdp.mjs";

export const nombre = "T61: formato 2 (dibujos en el archivo)";

const S = ["s", "KeyS", 83];
const O = ["o", "KeyO", 79];
const Z = ["z", "KeyZ", 90];
const F5 = ["F5", "F5", 116];
const DIALOGO = '[role="dialog"][aria-modal="true"]';
const delCorpus = (ruta) => fileURLToPath(new URL(`../circuitos/${ruta}`, import.meta.url));

export default async function (p, comprobar) {
  const carpeta = mkdtempSync(join(tmpdir(), "bornera-descargas-"));
  const archivos = mkdtempSync(join(tmpdir(), "bornera-archivos-"));
  await p.descargasEn(carpeta);
  try {
    await probar(p, comprobar, carpeta, archivos);
  } finally {
    await p.interceptarSelector(false).catch(() => undefined);
    await p.descargasEn(null).catch(() => undefined);
    for (const c of [carpeta, archivos]) rmSync(c, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

async function probar(p, comprobar, carpeta, archivos) {
  const tecla = ([key, code, w], mods = 0) => p.tecla(key, code, w, mods);
  const documento = () => p.evaluar("JSON.parse(JSON.stringify(bornera.editor.documento))");
  const dialogo = () =>
    p.evaluar(`(() => { const d = document.querySelector('${DIALOGO}'); if (!d) return null;
      return { titulo: d.querySelector("h2")?.textContent.trim(), lineas: [...d.querySelectorAll("li")].map((l) => l.textContent.trim()) }; })()`);
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);

  /** Lo que se guardó con Ctrl+S (una descarga), como texto. */
  const guardar = async () => {
    await tecla(S, CTRL);
    const fin = Date.now() + 8000;
    while (Date.now() < fin) {
      const listos = readdirSync(carpeta);
      if (listos.length > 0 && listos.every((f) => !f.endsWith(".crdownload") && !f.endsWith(".tmp"))) {
        await esperar(100); // que termine de escribir
        const texto = readFileSync(join(carpeta, listos[0]), "utf8");
        for (const f of listos) rmSync(join(carpeta, f), { force: true });
        return texto;
      }
      await esperar(100);
    }
    return null;
  };
  /** Ctrl+O con ese archivo; espera al editor nuevo o al diálogo de problemas. */
  const abrir = async (ruta) => {
    await p.evaluar("void (globalThis.editorAntes = bornera.editor)");
    const elegido = p.elegirArchivo(ruta);
    await tecla(O, CTRL);
    await elegido;
    await p.esperarA(`bornera.editor !== globalThis.editorAntes || document.querySelector('${DIALOGO}') !== null`, 8000);
    await esperar(150); // el diálogo de avisos, si lo hubiera, sale después del cuadro
  };
  const escribir = (nombre, datos) => {
    const ruta = join(archivos, nombre);
    writeFileSync(ruta, JSON.stringify(datos));
    return ruta;
  };

  await p.interceptarSelector(true);

  // ── 1. Un v2 abre sin diálogo ──
  const rutaV2 = delCorpus("formato-v2/marcha-parada-dibujada.brn.json");
  const textoV2 = readFileSync(rutaV2, "utf8");
  const v2 = JSON.parse(textoV2);
  await abrir(rutaV2);
  comprobar("un archivo del formato 2 abre sin diálogo", (await dialogo()) === null, JSON.stringify(await dialogo()));
  let doc = await documento();
  comprobar("trae sus dibujos, su plano y su rótulo", isDeepStrictEqual(doc, v2), JSON.stringify(doc.hojas[0].dibujos));

  // ── 2. Guardar lo deja en el 2, con los dibujos iguales ──
  comprobar("sin cambios, se guarda byte por byte igual", (await guardar()) === textoV2);
  const id = v2.hojas[0].componentes[0].id;
  await p.evaluar(`(async () => { const { Mover } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Mover(bornera.editor.documento.hojas[0].componentes.map((c) => c.id), 4, 0)); })()`);
  const movido = JSON.parse((await guardar()) ?? "{}");
  const x = (d) => d.hojas?.[0].componentes.find((c) => c.id === id)?.x;
  comprobar("con todo movido, sigue en el 2", movido.version === 2 && x(movido) === x(v2) + 4, `${movido.version}, x = ${x(movido)}`);
  comprobar(
    "y los dibujos, el plano y el rótulo no cambiaron",
    isDeepStrictEqual([movido.meta, movido.hojas?.[0].plano, movido.hojas?.[0].dibujos], [v2.meta, v2.hojas[0].plano, v2.hojas[0].dibujos]),
  );

  // ── 3. Deshacer y Simular ──
  await tecla(Z, CTRL);
  comprobar("Ctrl+Z: el documento de antes", isDeepStrictEqual(await documento(), v2));
  await tecla(F5);
  comprobar("F5: entra a Simular", (await modo()) === "simular", await modo());
  await tecla(F5);
  comprobar("F5: vuelve a Editar, con el documento igual", (await modo()) === "editar" && isDeepStrictEqual(await documento(), v2));
  comprobar("se guarda de nuevo igual que el original", (await guardar()) === textoV2);

  // ── 4. Un v1 abre sin diálogo y sigue en el 1 ──
  const rutaV1 = delCorpus("formato-v1/marcha-parada.brn.json");
  await abrir(rutaV1);
  comprobar("un archivo del formato 1 abre sin diálogo", (await dialogo()) === null, JSON.stringify(await dialogo()));
  comprobar("y se guarda en el 1, byte por byte igual", (await guardar()) === readFileSync(rutaV1, "utf8"));

  // ── 5. Lo inválido no abre, y dice qué falló ──
  const antes = await documento();
  const conTexto = (texto) => {
    const d = structuredClone(v2);
    d.hojas[0].dibujos[1].texto = texto;
    return d;
  };
  const casos = [
    ["un texto de 11 líneas", "once.brn.json", conTexto(Array(11).fill("a").join("\n")), "hojas[0].dibujos[1].texto: puede tener hasta 10 líneas (tiene 11)"],
    ["un texto con \\r", "retorno.brn.json", conTexto("a\r\nb"), "hojas[0].dibujos[1].texto: tiene un retorno de carro (\\r): los saltos de línea van solo con \\n"],
    ["el formato 3", "tres.brn.json", { ...v2, version: 3 }, "El archivo está hecho con una versión más nueva de Bornera (formato 3; esta lee hasta el 2)"],
  ];
  for (const [que, nombre, datos, linea] of casos) {
    await abrir(escribir(nombre, datos));
    const d = await dialogo();
    comprobar(`${que} no abre y dice por qué`, d !== null && isDeepStrictEqual(d.lineas, [linea]), JSON.stringify(d));
    await p.esc();
    await p.esperarA(`document.querySelector('${DIALOGO}') === null`, 3000);
  }
  comprobar("y el documento abierto no cambió", isDeepStrictEqual(await documento(), antes));
  await p.evaluar("void delete globalThis.editorAntes");
}
