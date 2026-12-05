// Ayudantes para manejar la app por CDP (Chrome DevTools Protocol) desde las
// pruebas de humo: evaluar en la página, mouse, teclado y capturas. Usa el
// WebSocket que ya trae Node: sin dependencias.

import { writeFileSync } from "node:fs";
import { join } from "node:path";

export const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Modificadores de CDP. */
export const ALT = 1;
export const CTRL = 2;
export const MAYUS = 8;

export class Pagina {
  /** Errores de la página (excepciones y console.error) desde la última carga. */
  errores = [];
  /**
   * Diálogos de `beforeunload` aceptados (T15a): salen al navegar con
   * cambios sin guardar. Se aceptan solos, así ninguna prueba se cuelga.
   */
  salidasConCambios = 0;
  /**
   * Selectores de archivo que se abrieron mientras se interceptan (T15a:
   * Abrir en el navegador es un <input type="file">).
   */
  selectoresAbiertos = 0;
  /** Respuestas para los próximos selectores: una ruta, o null (cancelar). */
  #respuestasSelector = [];
  #ws;
  #n = 0;
  #pendientes = new Map();
  /** Carpeta para las capturas; null si no se guardan. */
  #capturas;
  /** Prefijo de los nombres de captura (la prueba en curso). */
  prefijo = "";

  constructor(ws, capturas) {
    this.#ws = ws;
    this.#capturas = capturas;
    ws.addEventListener("message", (m) => {
      const d = JSON.parse(m.data);
      if (d.id && this.#pendientes.has(d.id)) {
        this.#pendientes.get(d.id)(d);
        this.#pendientes.delete(d.id);
      }
      if (d.method === "Runtime.exceptionThrown") {
        const e = d.params.exceptionDetails;
        this.errores.push(e.exception?.description ?? e.text);
      }
      if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") {
        this.errores.push(d.params.args.map((a) => a.value ?? a.description ?? "").join(" "));
      }
      // Solo el diálogo de beforeunload se acepta. Cualquier otro (alert,
      // confirm, prompt) se descarta y cuenta como error de la página: si
      // quedara abierto, la prueba se colgaría hasta el límite.
      if (d.method === "Page.javascriptDialogOpening") {
        const salir = d.params.type === "beforeunload";
        if (salir) this.salidasConCambios++;
        else this.errores.push(`Diálogo inesperado (${d.params.type}): ${d.params.message}`);
        this.cdp("Page.handleJavaScriptDialog", { accept: salir }).catch(() => undefined);
      }
      if (d.method === "Page.fileChooserOpened") {
        this.selectoresAbiertos++;
        void this.#responderSelector(d.params.backendNodeId);
      }
      if (d.method === "Inspector.targetCrashed") this.#alCortarse?.();
    });
  }

  /** Quien espera el evento de página cortada (`cortar`). */
  #alCortarse = null;

  /**
   * Corta la página como «Finalizar tarea» (T23, S4): mata su proceso, sin
   * `beforeunload` ni `pagehide`. `Page.crash` nunca responde (el proceso que
   * respondería muere), así que no se espera su respuesta sino el evento
   * `Inspector.targetCrashed` (hasta 5 s). Después, `abrir` vuelve a cargar
   * la pestaña con el mismo perfil.
   */
  async cortar() {
    const cortada = new Promise((r) => (this.#alCortarse = r));
    this.#ws.send(JSON.stringify({ id: ++this.#n, method: "Page.crash", params: {} }));
    const ok = await Promise.race([cortada.then(() => true), esperar(5000).then(() => false)]);
    this.#alCortarse = null;
    if (!ok) throw new Error("La página no se cortó (no llegó Inspector.targetCrashed).");
  }

  /**
   * Responde un selector de archivos con la próxima respuesta preparada
   * (`elegirArchivo`). Uno sin respuesta se cancela y cuenta como error de la
   * página: así ninguna prueba queda esperando.
   */
  async #responderSelector(backendNodeId) {
    const hay = this.#respuestasSelector.length > 0;
    const ruta = hay ? this.#respuestasSelector.shift() : null;
    if (!hay) this.errores.push("Se abrió un selector de archivos inesperado");
    try {
      if (ruta !== null) {
        await this.cdp("DOM.setFileInputFiles", { files: [ruta], backendNodeId });
      } else {
        // Cancelar: el evento que da el navegador al cerrar el selector.
        const { object } = await this.cdp("DOM.resolveNode", { backendNodeId });
        await this.cdp("Runtime.callFunctionOn", {
          objectId: object.objectId,
          functionDeclaration: "function () { this.dispatchEvent(new Event('cancel')); }",
        });
        await this.cdp("Runtime.releaseObject", { objectId: object.objectId });
      }
    } catch (e) {
      this.errores.push(`Selector de archivos: ${e instanceof Error ? e.message : e}`);
    }
  }

  /**
   * Los selectores de archivo no se muestran: se responden con lo preparado
   * en `elegirArchivo` (T15a). Con `false`, vuelve a lo de siempre.
   */
  async interceptarSelector(si = true) {
    if (si) await this.cdp("DOM.enable");
    await this.cdp("Page.setInterceptFileChooserDialog", { enabled: si });
    if (!si) {
      this.#respuestasSelector = [];
      await this.cdp("DOM.disable");
    }
  }

  /** El próximo selector de archivos elige `ruta` (ruta completa), o se cancela con null. */
  elegirArchivo(ruta) {
    this.#respuestasSelector.push(ruta);
  }

  /** Respuestas preparadas que ningún selector usó todavía. */
  get respuestasPendientes() {
    return this.#respuestasSelector.length;
  }

  /** Se conecta a la pestaña `url` del WebSocket de depuración. */
  static async conectar(url, capturas = null) {
    const ws = new WebSocket(url);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", () => reject(new Error("No pude conectar con el navegador.")), { once: true });
    });
    const p = new Pagina(ws, capturas);
    await p.cdp("Page.enable");
    await p.cdp("Runtime.enable");
    // Para el evento de página cortada (`cortar`, T23).
    await p.cdp("Inspector.enable");
    return p;
  }

  /** Manda un comando CDP; si falla, tira el error. */
  cdp(method, params = {}) {
    return new Promise((resolve, reject) => {
      const id = ++this.#n;
      this.#pendientes.set(id, (d) => (d.error ? reject(new Error(`${method}: ${d.error.message}`)) : resolve(d.result)));
      this.#ws.send(JSON.stringify({ id, method, params }));
    });
  }

  /** Evalúa una expresión en la página y devuelve su valor (debe ser serializable). */
  async evaluar(expresion) {
    const r = await this.cdp("Runtime.evaluate", { expression: expresion, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(`En la página: ${r.exceptionDetails.exception?.description ?? r.exceptionDetails.text}`);
    return r.result.value;
  }

  /**
   * Tema (I5b2): "oscuro" (el de siempre) o "claro" (la opción interna,
   * `data-tema="claro"` en <html>). Vuelve después de dos cuadros: el lienzo
   * y las reglas ya releyeron los colores.
   */
  async tema(t) {
    await this.evaluar(`((t) => { const r = document.documentElement; if (t === "claro") r.dataset.tema = "claro"; else delete r.dataset.tema;
      return new Promise((listo) => requestAnimationFrame(() => requestAnimationFrame(() => listo(true)))); })(${JSON.stringify(t)})`);
  }

  /** Espera a que la expresión dé verdadero (o tira error al pasar `ms`). */
  async esperarA(expresion, ms = 15000) {
    const fin = Date.now() + ms;
    while (Date.now() < fin) {
      if (await this.evaluar(expresion).catch(() => false)) return;
      await esperar(100);
    }
    throw new Error(`No se cumplió a tiempo: ${expresion}`);
  }

  /**
   * Carga la app de cero (documento vacío) en 1024×600 y espera a que el
   * lienzo esté listo. Antes pasa por about:blank y borra IndexedDB del
   * origen (T23): una copia de recuperación de la página anterior abriría el
   * diálogo «Bornera no se cerró bien». Con `conservarCopias`, recarga sin
   * borrar (las pruebas de recuperar). Después abre todas las carpetas de la
   * paleta (I5a, ajuste 6), salvo con `abrirCarpetas: false`.
   */
  async abrir(url, ancho = 1024, alto = 600, { conservarCopias = false, abrirCarpetas = true } = {}) {
    this.errores = [];
    await this.cdp("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });
    if (!conservarCopias) {
      // Primero se descarga la página: suelta sus candados y su conexión a la base.
      await this.cdp("Page.navigate", { url: "about:blank" });
      await this.esperarA(`location.href === "about:blank"`, 5000);
      await this.cdp("Storage.clearDataForOrigin", { origin: new URL(url).origin, storageTypes: "indexeddb" });
    }
    await this.cdp("Page.navigate", { url });
    await this.esperarA("!!globalThis.bornera?.editor?.vista");
    await esperar(100);
    if (abrirCarpetas) await this.abrirCarpetas();
  }

  /**
   * Abre todas las carpetas (y grupos) plegados de la paleta, de afuera hacia
   * adentro, con un clic en cada título (I5a, ajuste 6): los humos que buscan
   * un `.item` lo encuentran a la vista sin abrir su carpeta. Espera a que la
   * página aplique cada clic antes del siguiente; si uno no abre, para.
   * Devuelve cuántas abrió.
   */
  async abrirCarpetas() {
    return this.evaluar(`(async () => {
      const cerrada = () => document.querySelector('aside[aria-label="Paleta de componentes"] details:not([open]) > summary');
      let n = 0;
      for (let s = cerrada(); s; s = cerrada()) {
        s.click();
        await new Promise((r) => setTimeout(r, 0));
        if (!s.parentElement.open) break;
        n++;
      }
      return n;
    })()`);
  }

  /** Caja de un elemento en la página ({x, y, ancho, alto, cx, cy}), o null. */
  async caja(selector) {
    return this.evaluar(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); if (!e) return null;
      const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, ancho: r.width, alto: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 }; })()`);
  }

  /** Punto de grilla (gx, gy) del editor activo → coordenadas de la página. El lienzo se busca por su aria-label: desde T38 las miniaturas de la paleta también son canvas. */
  async punto(gx, gy) {
    return this.evaluar(`(() => { const r = document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect();
      const p = bornera.activo().vista.camara.aPantalla(${gx}, ${gy}); return { x: r.left + p.x, y: r.top + p.y }; })()`);
  }

  /** Mouse. `botones` es la máscara de botones apretados después del evento. */
  mouse(tipo, x, y, { mods = 0, botones = tipo === "mousePressed" ? 1 : 0, boton = "left" } = {}) {
    const button = tipo === "mouseMoved" && botones === 0 ? "none" : boton;
    return this.cdp("Input.dispatchMouseEvent", { type: tipo, x, y, button, buttons: botones, clickCount: 1, modifiers: mods, pointerType: "mouse" });
  }

  async clic(p, mods = 0) {
    await this.mouse("mouseMoved", p.x, p.y, { mods });
    await this.mouse("mousePressed", p.x, p.y, { mods });
    await this.mouse("mouseReleased", p.x, p.y, { mods });
    await esperar(30);
  }

  /** Apretar en `a`, moverse en `pasos` y soltar en `b`. */
  async arrastrar(a, b, { mods = 0, pasos = 8 } = {}) {
    await this.mouse("mouseMoved", a.x, a.y, { mods });
    await this.mouse("mousePressed", a.x, a.y, { mods });
    for (let i = 1; i <= pasos; i++) {
      await this.mouse("mouseMoved", a.x + ((b.x - a.x) * i) / pasos, a.y + ((b.y - a.y) * i) / pasos, { mods, botones: 1 });
    }
    await this.mouse("mouseReleased", b.x, b.y, { mods });
    await esperar(30);
  }

  /** Rueda del mouse en (x, y); deltaY > 0 aleja. */
  rueda(x, y, deltaY) {
    return this.cdp("Input.dispatchMouseEvent", { type: "mouseWheel", x, y, deltaX: 0, deltaY });
  }

  /**
   * Aprieta y suelta una tecla: `key` ("Escape", "b"), `code` ("KeyB") y código de Windows.
   * Con `texto`, la tecla también escribe ese texto (en un campo con foco).
   */
  async tecla(key, code, codigoWindows, mods = 0, texto = undefined) {
    const base = { key, code, windowsVirtualKeyCode: codigoWindows, modifiers: mods };
    await this.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...base, ...(texto ? { text: texto } : {}) });
    await this.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...base });
    await esperar(30);
  }

  /**
   * Mantiene apretada una tecla: un keyDown, `repeticiones` keyDown con
   * autorrepetición (`e.repeat`) y un keyUp.
   */
  async teclaMantenida(key, code, codigoWindows, mods = 0, repeticiones = 3) {
    const base = { key, code, windowsVirtualKeyCode: codigoWindows, modifiers: mods };
    await this.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...base });
    for (let i = 0; i < repeticiones; i++) {
      await esperar(30);
      await this.cdp("Input.dispatchKeyEvent", { type: "keyDown", ...base, autoRepeat: true });
    }
    await this.cdp("Input.dispatchKeyEvent", { type: "keyUp", ...base });
    await esperar(30);
  }

  esc() {
    return this.tecla("Escape", "Escape", 27);
  }

  /**
   * Las descargas van a `carpeta`, sin preguntar (T15a: Guardar en el
   * navegador es una descarga). Con `null`, vuelve a lo de siempre.
   */
  async descargasEn(carpeta) {
    const p = carpeta ? { behavior: "allow", downloadPath: carpeta } : { behavior: "default" };
    try {
      await this.cdp("Browser.setDownloadBehavior", p);
    } catch {
      // Desde la pestaña, algunas versiones solo aceptan la variante vieja.
      await this.cdp("Page.setDownloadBehavior", p);
    }
  }

  /** Guarda una captura si se pidieron (--capturas=CARPETA). */
  async captura(nombre) {
    if (!this.#capturas) return;
    await esperar(100);
    const r = await this.cdp("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(this.#capturas, `${this.prefijo}${nombre}.png`), Buffer.from(r.data, "base64"));
  }

  cerrar() {
    this.#ws.close();
  }
}
