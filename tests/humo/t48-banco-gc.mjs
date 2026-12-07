// T48: la misma carga previa en B1–B16 (docs/plan-T48.md). `probar-webview2`
// fuerza la GC por CDP antes de cada corrida y lee el heap; con `--interfaz`,
// la fría corre en los dos exes el ítem de la base. Acá, en `npm run dev` y
// por el mismo CDP: la GC forzada responde y recoge lo que se soltó, el heap
// se lee, y los ítems del plan de corridas existen en el menú de desarrollo.
// La app no cambia: solo el banco.

import { isDeepStrictEqual } from "node:util";
import { planCorridas } from "../bench/compararB.mjs";
import { esperar } from "./cdp.mjs";

export const nombre = "Banco con la misma carga previa y GC forzada (T48)";

const info = (texto) => console.log(`  ·   ${texto}`);
const MB = 1048576;
const mb = (b) => (b / MB).toFixed(1).replace(".", ",");

export default async function (p, comprobar) {
  const heap = async () => (await p.cdp("Runtime.getHeapUsage")).usedSize;
  const gc = async () => {
    await p.cdp("HeapProfiler.collectGarbage");
    await p.cdp("HeapProfiler.collectGarbage");
  };

  // ── GC forzada y heap por CDP ─────────────────────────────────────────
  await gc();
  const h0 = await heap();
  comprobar("Runtime.getHeapUsage da el heap usado en bytes", Number.isFinite(h0) && h0 > 0, String(h0));
  await p.evaluar("window.__t48 = Array.from({ length: 300000 }, (_, i) => ({ i, s: 'x' + i })); window.__t48.length");
  const h1 = await heap();
  await p.evaluar("delete window.__t48; true");
  await gc();
  const h2 = await heap();
  comprobar("la basura suma heap y la GC forzada la recoge", h1 - h0 > 5 * MB && h1 - h2 > 5 * MB, `antes ${mb(h0)} · con basura ${mb(h1)} · tras la GC ${mb(h2)} MB`);
  info(`heap: ${mb(h0)} → ${mb(h1)} → ${mb(h2)} MB`);

  // ── Los ítems del plan de corridas están en el menú ───────────────────
  const plan = planCorridas(["Probar la fase Interfaz", "Probar la fase 6b"], 2, true);
  comprobar(
    "igualada, con --interfaz la fría es «Probar la fase 6b» en A y en B",
    isDeepStrictEqual(plan, { A: ["Probar la fase 6b", "Probar la fase Interfaz"], B: ["Probar la fase 6b", "Probar la fase 6b"] }),
    JSON.stringify(plan),
  );
  await p.evaluar(`document.querySelector('button[aria-label="Menú de desarrollo"]').click()`);
  await esperar(100);
  const items = await p.evaluar(`[...document.querySelectorAll('[role="menu"] [role="menuitem"]')].map((b) => b.textContent.trim().replace(/…$/, ""))`);
  const faltan = [...new Set([...plan.A, ...plan.B])].filter((i) => !items.includes(i));
  comprobar("los ítems del plan están en el menú de desarrollo", faltan.length === 0, JSON.stringify({ faltan, items }));
  await p.esc();
  await esperar(100);
  comprobar("el menú se cerró", !(await p.evaluar(`!!document.querySelector('[role="menu"]')`)));
}
