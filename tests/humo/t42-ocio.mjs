// T42 (fase 6b): la copia por partes pide el ocio con un timeout de 100 ms, en la app real.
//  1. `pedirOcio` llama a `requestIdleCallback` con `{ timeout: 100 }`
//     (`TIMEOUT_OCIO_MS`).
//  2. Como en ~1 de cada 15 procesos de WebView2: un `requestIdleCallback` que
//     no da ocio y solo responde por timeout. Con un cambio, la copia del
//     autoguardado termina igual, todos sus pedidos con timeout de 100 ms y
//     todos sus ocios por timeout.
//  3. Se deja todo como estaba: `requestIdleCallback` original y la hoja vacía.
// Sin topes de tiempo real: el tiempo lo cubre `copiaPorPartes.test.ts`.

export const nombre = "T42: ocio que no llega (timeout de 100 ms)";

export default async function (p, comprobar) {
  // ── 1. pedirOcio ──
  const pedido = await p.evaluar(`(async () => { const m = await import("/src/ui/copiaPorPartes.ts");
    const original = window.requestIdleCallback; let opciones = null;
    window.requestIdleCallback = (cb, o) => { opciones = o; return original.call(window, cb, o); };
    try { await new Promise((r) => m.pedirOcio(r)); } finally { window.requestIdleCallback = original; }
    return JSON.stringify([m.TIMEOUT_OCIO_MS, opciones]); })()`);
  comprobar("pedirOcio pide el ocio con timeout de 100 ms", pedido === JSON.stringify([100, { timeout: 100 }]), pedido);

  // ── 2. Ocio que no llega ──
  await p.evaluar(`(() => { const original = window.requestIdleCallback; window.__ricT42 = { original, timeouts: [], porTimeout: 0, total: 0 };
    window.requestIdleCallback = (cb, o) => { const r = window.__ricT42; r.timeouts.push(o?.timeout ?? null);
      return setTimeout(() => { r.total++; r.porTimeout++; cb({ didTimeout: true, timeRemaining: () => 0 }); }, o?.timeout ?? 0); };
    return true; })()`);
  const antes = await p.evaluar("bornera.autoguardado.estado.hechas");
  const id = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const k = c.colocar(ed.documento, { tipo: "proteccion.termomagnetica_tripolar", x: 0, y: 0, rot: 0, espejado: false, etiqueta: "Q1", params: {} });
    ed.ejecutar(k); return k.id; })()`);
  await p.evaluar("void bornera.autoguardado.copiarYa()");
  const termino = await p
    .esperarA(`bornera.autoguardado.estado.hechas > ${antes} && !bornera.autoguardado.copiando`, 10000)
    .then(() => true, () => false);
  const r = JSON.parse(await p.evaluar("JSON.stringify(window.__ricT42)"));
  comprobar("sin ocio, la copia del autoguardado termina igual", termino, JSON.stringify(r));
  comprobar(
    "todos sus pedidos van con timeout de 100 ms y sus ocios llegan por timeout",
    r.timeouts.length > 0 && r.timeouts.every((t) => t === 100) && r.porTimeout === r.total && r.total > 0,
    JSON.stringify(r),
  );

  // ── 3. Dejar todo como estaba ──
  await p.evaluar(`(async () => { window.requestIdleCallback = window.__ricT42.original; delete window.__ricT42;
    const { Borrar } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Borrar([${JSON.stringify(id)}])); })()`);
  await p.esperarA("!bornera.autoguardado.copiando", 5000).catch(() => {});
  comprobar("la hoja queda vacía", (await p.evaluar("bornera.editor.documento.hojas[0].componentes.length")) === 0);
}
