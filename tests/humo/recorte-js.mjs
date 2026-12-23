// Recorte del JS estable (docs/plan-recorte-js.md), en `npm run dev` a 1024×600:
// «Probar» no baja al abrir la app.
//
// Comprueba:
//  - al abrir no se pide probar.ts, ni ninguna prueba, ni el banco;
//  - «Probar la fase 3b» lo pide y arranca;
//  - todo terminó de bajar antes del calentamiento: la bajada no entra en
//    ninguna fila;
//  - «Probar la fase Interfaz», ya bajado, no vuelve a pedirlo y arranca.
// Los archivos del build los cuida tests/arranque.test.ts; acá, con Vite en
// desarrollo, cada módulo es un pedido.

import { esperar } from "./cdp.mjs";

export const nombre = "Recorte del JS estable: «Probar» baja al usarlo";

const MODAL = '[role="dialog"][aria-modal="true"]';

export default async function (p, comprobar, { url }) {
  // El navegador guarda 250 pedidos y en desarrollo hay más: se agranda antes
  // de cargar. Ventana.svelte es el control de que la lista está completa.
  await p.cdp("Page.enable");
  const { identifier } = await p.cdp("Page.addScriptToEvaluateOnNewDocument", { source: "performance.setResourceTimingBufferSize(5000)" });
  await p.abrir(url);
  const todos = () =>
    p.evaluar(`performance.getEntriesByType("resource").map((r) => ({ ruta: decodeURI(new URL(r.name).pathname), fin: r.responseEnd }))`);
  const pedidos = async () =>
    (await todos())
      .filter((r) => /\/src\/ui\/probar\w*\.ts$|\/tests\/bench\/escenarios\.ts$/.test(r.ruta))
      .map((r) => ({ archivo: r.ruta.split("/").pop(), fin: r.fin }));
  const estaVentana = async () => (await todos()).some((r) => r.ruta.endsWith("/src/ui/Ventana.svelte"));
  const clicEn = async (expresion, que) => {
    const k = await p.evaluar(`(() => { const b = ${expresion}; if (!b) return null; b.scrollIntoView({ block: "nearest" });
      const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!k) throw new Error(`No está ${que}.`);
    await p.clic(k);
  };
  const probar = async (fase) => {
    // Anota cuándo sale por primera vez el progreso de la primera escena.
    await p.evaluar(`(() => { globalThis.primerPaso = null;
      const mirar = () => { const t = [...document.querySelectorAll('[role="status"]')].map((e) => e.textContent.trim())
          .find((t) => t.startsWith(${JSON.stringify(fase + ": ")}));
        if (t && !globalThis.primerPaso) { globalThis.primerPaso = { t: performance.now(), texto: t }; obs.disconnect(); } };
      const obs = new MutationObserver(mirar); obs.observe(document.body, { subtree: true, childList: true, characterData: true }); })()`);
    await clicEn(`document.querySelector('button[aria-label="Menú de desarrollo"]')`, "el menú de desarrollo");
    await clicEn(`[...document.querySelectorAll('[role="menu"] button')].find((b) => b.textContent.trim() === ${JSON.stringify(fase + "…")})`, `«${fase}…»`);
    await p.esperarA("globalThis.primerPaso !== null", 30_000);
    return p.evaluar("globalThis.primerPaso");
  };

  await esperar(500);
  const alAbrir = await pedidos();
  comprobar("al abrir la app no se pide «Probar» ni el banco", (await estaVentana()) && alAbrir.length === 0, JSON.stringify(alAbrir));

  const paso = await probar("Probar la fase 3b");
  const bajados = await pedidos();
  const nombres = bajados.map((r) => r.archivo).sort();
  const esperados = ["escenarios.ts", "probar.ts", "probarFase3b.ts", "probarFase4.ts", "probarFase5.ts", "probarFase6.ts", "probarFase6b.ts", "probarG.ts", "probarInterfaz.ts"];
  comprobar("«Probar la fase 3b» lo pide, con el banco", JSON.stringify(nombres) === JSON.stringify(esperados), JSON.stringify(nombres));
  comprobar("arranca por el calentamiento", paso.texto.startsWith("Probar la fase 3b: Calentando: "), paso.texto);
  const ultimo = Math.max(...bajados.map((r) => r.fin));
  comprobar("todo terminó de bajar antes de la primera escena", bajados.length > 0 && ultimo <= paso.t, `${ultimo.toFixed(1)} contra ${paso.t.toFixed(1)} ms`);

  await p.esperarA(`document.querySelector('${MODAL} textarea') !== null`, 45_000);
  await clicEn(`[...document.querySelectorAll('${MODAL} button')].find((b) => b.textContent.trim() === "Cerrar")`, "el botón Cerrar");
  await esperar(100);
  const paso2 = await probar("Probar la fase Interfaz");
  comprobar("«Probar la fase Interfaz», ya bajado, arranca sin volver a pedirlo", bajados.length > 0 && (await pedidos()).length === bajados.length && !paso2.texto.includes("Calentando"), paso2.texto);

  // Corta la corrida: se recarga la app.
  await p.abrir(url);
  comprobar("al recargar, otra vez no se pide", (await estaVentana()) && (await pedidos()).length === 0);
  await p.cdp("Page.removeScriptToEvaluateOnNewDocument", { identifier });
}
