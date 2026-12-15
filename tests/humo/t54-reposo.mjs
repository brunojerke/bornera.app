// T54: «Medir reposo (R12)» en la app real a 1024×600 (docs/plan-T54.md).
//  1. El ítem está en el menú de desarrollo; al tocarlo queda `borneraR12`.
//  2. X chica, X grande y «tras un clic» (S1 y soltar): Simular en Play, quieto,
//     y en una ventana de 3 s corren 0 cuadros y 0 turnos (R12-0), con la
//     página visible.
//  3. Al salir vuelven Editar, el documento y las funciones de la ventana; el
//     documento no cambió.

import { isDeepStrictEqual } from "node:util";
import { esperar } from "./cdp.mjs";

export const nombre = "T54: medir reposo (R12)";

const VENTANA_MS = 3000;

export default async function (p, comprobar) {
  const documento = () => p.evaluar("JSON.parse(JSON.stringify(bornera.editor.documento))");
  const pasos = () => p.evaluar("bornera.editor.historial.hechos.length");
  const modo = () => p.evaluar(`document.querySelector(".estado .modo.simulando") !== null ? "simular" : "editar"`);
  const clicEn = async (expresion, que) => {
    const k = await p.evaluar(`(() => { const b = ${expresion}; if (!b) return null; b.scrollIntoView({ block: "nearest" });
      const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!k) throw new Error(`No está ${que}.`);
    await p.clic(k);
  };

  // ── 1. El ítem ─────────────────────────────────────────────────────────
  const antes = { documento: await documento(), pasos: await pasos() };
  await clicEn(`document.querySelector('button[aria-label="Menú de desarrollo"]')`, "el menú de desarrollo");
  const items = await p.evaluar(`[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((b) => b.textContent.trim())`);
  comprobar("«Medir reposo (R12)» está en el menú de desarrollo, después de «Medir la copia (F1)…»", items[items.indexOf("Medir la copia (F1)…") + 1] === "Medir reposo (R12)", JSON.stringify(items));
  await clicEn(`[...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.trim() === "Medir reposo (R12)")`, "«Medir reposo (R12)»");
  await p.esperarA("!!globalThis.borneraR12", 10_000);
  comprobar("al tocarlo queda borneraR12", true);

  // ── 2. Las ventanas ────────────────────────────────────────────────────
  for (const caso of ["chica", "grande", "clic"]) {
    const prep = JSON.parse(await p.evaluar(`borneraR12.preparar("${caso}")`));
    comprobar(`${caso}: en Simular y quieto antes de la ventana`, (await modo()) === "simular" && prep.quieto, JSON.stringify(prep));
    const ab = JSON.parse(await p.evaluar("borneraR12.abrir()"));
    await esperar(VENTANA_MS);
    const r = JSON.parse(await p.evaluar("borneraR12.cerrar()"));
    comprobar(`${caso} (${prep.componentes} símbolos): R12-0, 0 cuadros y 0 turnos en ${VENTANA_MS / 1000} s, visible`, r.cuadros === 0 && r.turnos === 0 && ab.visible === "visible" && r.visible === "visible", JSON.stringify(r));
  }

  // Control: los contadores ven un redibujo de verdad (si no, un 0 no dice nada).
  await p.evaluar("borneraR12.abrir()");
  await p.evaluar("bornera.activo().vista.invalidar()");
  await esperar(500);
  const control = JSON.parse(await p.evaluar("borneraR12.cerrar()"));
  comprobar("control: un redibujo pedido cuenta como cuadro", control.cuadros >= 1, JSON.stringify(control));

  // ── 3. Salir ───────────────────────────────────────────────────────────
  await p.evaluar("borneraR12.salir()");
  const nativas = await p.evaluar(`["requestAnimationFrame", "setTimeout", "setInterval", "requestIdleCallback"].every((f) => /\\[native code\\]/.test(String(window[f])))`);
  comprobar("al salir: Editar, el documento a la vista y las funciones de la ventana repuestas", (await modo()) === "editar" && (await p.evaluar("bornera.activo() === bornera.editor")) && nativas);
  comprobar("el documento no cambió", isDeepStrictEqual(await documento(), antes.documento) && (await pasos()) === antes.pasos);
}
