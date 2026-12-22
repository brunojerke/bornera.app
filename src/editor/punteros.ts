// Despachador de punteros: lleva los eventos del lienzo (y del arrastre que
// empieza en la paleta) a la herramienta activa del Editor (Colocar, o
// Seleccionar si no hay otra), ya pasados a unidades de grilla. La cámara la sigue manejando navegacion.ts, que se
// conecta antes: lo que ella consume (botón del medio, espacio + arrastrar)
// llega con `defaultPrevented` y acá se ignora.
//
// El arrastre desde la paleta usa Pointer Events y no el drag & drop de HTML:
// en Tauri sobre Windows, la ventana intercepta el drag & drop del WebView
// (`dragDropEnabled`) y no llegaría al lienzo.
//
// Con el botón izquierdo apretado sobre el lienzo, el puntero se captura: el
// rectángulo de selección sigue al mouse y termina aunque se suelte afuera.
// Si igual se pierde el pointerup (la captura se pierde, o la ventana pierde
// el foco con el botón apretado), el gesto se corta como con pointercancel:
// un arrastre vuelve a su lugar. Y si aun así queda uno abierto, el próximo
// apretar lo descarta (Seleccionar).
//
// Teclado: Esc y los atajos del editor (atajos.ts: R, M, Supr, Ctrl+Z…) van
// por un solo listener en window, así andan aunque el foco quede en la
// paleta o en un botón. Se ignoran en los campos donde se escribe (el campo
// recibe su letra y su propio Ctrl+Z), con un diálogo modal abierto y cuando
// `atajosActivos` dice que no (modo Simular). Hay un solo listener por
// lienzo: `desconectar` lo quita, y Lienzo desconecta antes de conectar otro
// editor (escenas del banco), así una tecla nunca actúa dos veces.
//
// Simular (T32, D5-B): con la sesión del Editor abierta, el botón izquierdo
// sobre un pulsador lo aprieta (con Mayús lo fija) y el puntero se captura:
// soltar el botón en cualquier lado lo suelta, y también perder la captura,
// pointercancel o la ventana (M-A: los fijados siguen). Sobre un pulsador, el
// cursor es la mano. Las herramientas no reciben nada.

import type { DefinicionSimbolo } from "../core/symbols";
import type { Camara } from "../render/camara";
import { accionDeTecla, teclaDe } from "./atajos";
import type { Editor } from "./editor";
import { HerramientaColocar } from "./herramientas/colocar";
import { UMBRAL_ARRASTRE_PX, type EventoHerramienta } from "./herramientas/tipos";
import { esCampoEditable } from "./navegacion";

export { UMBRAL_ARRASTRE_PX };

export interface OpcionesHerramientas {
  camara: Camara;
  editor: Editor;
  /**
   * Si se edita ahora (no en modo Simular). Por defecto, sí. En Simular ni
   * los atajos ni el puntero llegan a las herramientas: clic, rectángulo y
   * arrastre no cambian la selección ni el documento. La navegación (rueda,
   * botón del medio, espacio) va aparte y sigue andando.
   */
  atajosActivos?: () => boolean;
  /** Paso de ajuste en unidades (I5d1, configuración); sin esto, 1. */
  pasoAjuste?: () => number;
}

/** Hay un diálogo modal abierto: el teclado es suyo. */
export function hayModal(): boolean {
  return document.querySelector('[aria-modal="true"]') !== null;
}

/**
 * Si el foco está en un campo (la etiqueta del panel), lo suelta: el campo
 * confirma lo escrito en su blur, sobre el componente que se estaba editando,
 * antes de que la herramienta cambie la selección. Sin esto, el pointerdown
 * llega antes que la pérdida de foco (y con preventDefault puede no haberla).
 */
function soltarFocoDeCampo(): void {
  const a = document.activeElement;
  if (a instanceof HTMLElement && esCampoEditable(a)) a.blur();
}

export interface Herramientas {
  /** Empieza a colocar `def` desde un pointerdown en la paleta. */
  desdePaleta(def: DefinicionSimbolo, e: PointerEvent): void;
  /**
   * La cámara cambió (rueda, desplazar, encuadrar, botones de zoom), o se
   * entró o salió de Simular: la herramienta (o la mano de Simular) vuelve a
   * mirar qué hay bajo el cursor, que quedó quieto.
   */
  refrescar(): void;
  desconectar(): void;
}

export function conectarHerramientas(canvas: HTMLCanvasElement, op: OpcionesHerramientas): Herramientas {
  const { camara, editor } = op;
  /** Hay un arrastre desde la paleta en curso: sus eventos van por window. */
  let arrastrando = false;
  let quitarArrastre: (() => void) | null = null;

  /** Último puntero sobre el lienzo (px de la ventana); null si salió. */
  let ultimo: { clientX: number; clientY: number; buttons: number; mayus: boolean } | null = null;

  const editando = () => op.atajosActivos?.() !== false;
  /** Hay una sesión de Simular abierta (T32): el puntero va a ella y no a las herramientas. */
  const simulando = () => editor.simulacion !== null;
  /** En Simular, el cursor sobre un pulsador (mano); "" si no hay. */
  let cursorSimulacion = "";

  const evento = (e: Pick<PointerEvent, "clientX" | "clientY" | "button" | "buttons" | "shiftKey" | "ctrlKey">): EventoHerramienta => {
    const r = canvas.getBoundingClientRect();
    const p = camara.aGrilla(e.clientX - r.left, e.clientY - r.top);
    return {
      x: p.x,
      y: p.y,
      boton: e.button,
      botones: e.buttons,
      mayus: e.shiftKey,
      ctrl: e.ctrlKey,
      escala: camara.escala,
      ajuste: op.pasoAjuste?.() ?? 1,
    };
  };

  const sobreLienzo = (e: PointerEvent): boolean => {
    const r = canvas.getBoundingClientRect();
    return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom;
  };

  // El cursor va en el contenedor: el canvas no tiene cursor propio y lo
  // hereda, salvo cuando la navegación le pone uno (mano al desplazar).
  const contenedor = canvas.parentElement;
  let cursor = "";
  const actualizarCursor = () => {
    // Reconectar (T14c): cruz mientras se arrastra el extremo; mano sobre un extremo libre que se puede agarrar.
    const nuevo = simulando()
      ? cursorSimulacion
      : editor.cable || editor.dibujando
      ? "crosshair"
      : editor.escribiendo
      ? "text"
      : editor.herramienta
        ? "copy"
        : editor.reconectando
          ? "crosshair"
          : editor.arrastrando
            ? "move"
            : editor.sobreExtremo
              ? "pointer"
              : editor.cursorTirador;
    if (contenedor && nuevo !== cursor) contenedor.style.cursor = cursor = nuevo;
  };
  const avisoAnterior = editor.alCambiarHerramienta;
  editor.alCambiarHerramienta = () => {
    actualizarCursor();
    avisoAnterior?.();
  };

  const alMover = (e: PointerEvent) => {
    ultimo = { clientX: e.clientX, clientY: e.clientY, buttons: e.buttons, mayus: e.shiftKey };
    if (!arrastrando && simulando()) {
      cursorDeSimulacion();
      return;
    }
    if (arrastrando || !editando()) return;
    // Un botón que se aprieta con otro ya apretado (en acorde) no da
    // pointerdown sino pointermove con ese `button`: el derecho con el
    // izquierdo apretado corta el gesto, como un pointerdown del derecho.
    if (e.button === 2 && (e.buttons & 2) !== 0) {
      editor.aplicar(editor.activa.presionar(evento(e)));
      actualizarCursor();
      return;
    }
    editor.aplicar(editor.activa.mover(evento(e)));
    actualizarCursor(); // "move" mientras se arrastra la selección
  };

  const alPresionar = (e: PointerEvent) => {
    soltarFocoDeCampo();
    // Un texto que se escribía sin el foco en su campo (T66): el clic en el lienzo lo confirma igual.
    if (editor.enEdicionTexto) editor.confirmarTexto("salir");
    if (!arrastrando && !e.defaultPrevented && e.button === 0 && simulando()) {
      e.preventDefault();
      const ev = evento(e);
      if (editor.presionarSimulacion(ev.x, ev.y, ev.escala, ev.mayus)) canvas.setPointerCapture(e.pointerId);
      return;
    }
    if (arrastrando || e.defaultPrevented || e.button === 1 || !editando()) return;
    e.preventDefault();
    if (e.button === 0) canvas.setPointerCapture(e.pointerId);
    editor.aplicar(editor.activa.presionar(evento(e)));
  };

  const alSoltar = (e: PointerEvent) => {
    // El arrastre desde la paleta se suelta por su cuenta (en window).
    if (!arrastrando && e.button === 0 && simulando()) {
      editor.soltarSimulacion();
      return;
    }
    if (arrastrando || e.button !== 0 || !editando()) return;
    // Con el puntero capturado, el soltar llega aunque sea afuera: la herramienta cable no fija nada ahí.
    editor.aplicar(editor.activa.soltar({ ...evento(e), fuera: !sobreLienzo(e) }));
    actualizarCursor();
  };

  const alCortar = () => {
    if (!arrastrando && simulando()) {
      editor.soltarSimulacion();
      return;
    }
    if (arrastrando || !editando()) return;
    editor.aplicar(editor.activa.soltar(null));
    actualizarCursor();
  };

  // La captura se pierde también después de un pointerup normal: ahí ya no
  // hay gesto y no se hace nada.
  const alPerderCaptura = () => {
    if (simulando()) editor.soltarSimulacion();
    else if (editor.enGesto) alCortar();
  };

  // La ventana pierde el foco (Alt+Tab, otra app) con el botón apretado: el
  // pointerup puede no llegar nunca. Se corta el gesto del lienzo y el
  // arrastre desde la paleta.
  const alPerderFoco = () => {
    if (arrastrando) {
      terminarArrastre();
      editor.cancelarHerramienta();
      actualizarCursor();
      return;
    }
    if (simulando()) editor.perderVentanaSimulacion();
    else if (editor.enGesto) alCortar();
  };

  // La ventana vuelve a verse (T57, D-T57-1 A): oculta, WebView2 demora los
  // turnos; la simulación procesa ya lo atrasado, en orden.
  const alCambiarVisibilidad = () => {
    if (document.visibilityState === "visible" && simulando()) editor.despertarSimulacion();
  };

  const alSalir = () => {
    ultimo = null;
    if (cursorSimulacion) {
      cursorSimulacion = "";
      actualizarCursor();
    }
    if (!arrastrando && editando()) editor.aplicar(editor.activa.salir());
  };

  // Doble clic (T66): un texto se edita en el panel. Llega después de los dos
  // pointerup (el primer clic ya lo eligió); en Simular o con una herramienta, nada.
  const alDobleClic = (e: MouseEvent) => {
    if (arrastrando || e.button !== 0 || !editando() || simulando()) return;
    const ev = evento(e);
    editor.dobleClic(ev.x, ev.y, ev.escala);
  };

  // Con una herramienta activa, el botón derecho la termina; con el izquierdo
  // apretado, corta el gesto (un arrastre vuelve a su lugar): sin menú del navegador.
  const alMenu = (e: MouseEvent) => {
    if (editor.herramienta || (e.buttons & 1) !== 0 || editor.enGesto) e.preventDefault();
  };

  // Esc: termina Colocar o cancela el cable o el trazo en curso (sin nada en
  // curso, termina la herramienta); sin herramienta, corta el rectángulo o deselecciona.
  // Los demás atajos van al editor, que decide si se pueden hacer ahora.
  /** Mayús con el mouse quieto, en medio de un trazo (T65) o de un estirón (T65b): la línea se endereza o se suelta ya, y al soltar queda lo que se ve. */
  const alMayus = (apretada: boolean) => {
    if (!ultimo || !editor.trazando) return;
    ultimo.mayus = apretada;
    alPuntoActual();
  };

  const alSoltarTecla = (e: KeyboardEvent) => {
    if (e.key === "Shift") alMayus(false);
  };

  const alTecla = (e: KeyboardEvent) => {
    if (esCampoEditable(e.target)) return;
    if (e.key === "Shift") alMayus(true);
    if (e.key === "Escape") {
      e.preventDefault();
      if (editor.herramienta) {
        terminarArrastre();
        editor.escape();
        actualizarCursor();
      } else {
        editor.aplicar(editor.seleccionar.cancelar());
        actualizarCursor();
      }
      return;
    }
    const accion = accionDeTecla(teclaDe(e));
    if (!accion || hayModal() || op.atajosActivos?.() === false) return;
    // Aunque el editor la ignore (en medio de un arrastre), la tecla es
    // nuestra: Ctrl+Y no abre el historial del navegador.
    e.preventDefault();
    const habiaPrevia = editor.pegando;
    editor.accion(accion);
    // Pegar o duplicar abrió una previa nueva: con el mouse sobre el lienzo,
    // aparece ahí sin esperar a que se mueva (y Ctrl+D toma ese punto como
    // referencia, E5-A). Si ya estaba abierta, sigue en su punto.
    if (editor.pegando && editor.pegando !== habiaPrevia) alPuntoActual();
    actualizarCursor();
  };

  /** En Simular, la mano sobre un pulsador en el último punto del mouse; fuera de Simular, nada. */
  function cursorDeSimulacion() {
    let nuevo = "";
    if (simulando() && ultimo) {
      const ev = evento({ ...ultimo, button: 0, shiftKey: false, ctrlKey: false });
      if (editor.sobrePulsador(ev.x, ev.y, ev.escala)) nuevo = "pointer";
    }
    cursorSimulacion = nuevo;
    actualizarCursor();
  }

  /** Le pasa a la herramienta activa el último punto del mouse sobre el lienzo, si lo hay. */
  function alPuntoActual() {
    if (arrastrando || !ultimo || !editando()) return;
    editor.aplicar(editor.activa.mover(evento({ ...ultimo, button: 0, shiftKey: editor.trazando && ultimo.mayus, ctrlKey: false })));
  }

  function terminarArrastre() {
    quitarArrastre?.();
    quitarArrastre = null;
    arrastrando = false;
  }

  function desdePaleta(def: DefinicionSimbolo, e: PointerEvent) {
    if (e.button !== 0 || !editando()) return;
    e.preventDefault(); // sin selección de texto ni foco al arrastrar
    soltarFocoDeCampo();
    terminarArrastre();
    // Clic otra vez en el símbolo que ya se está colocando: se deja de colocar.
    const actual = editor.herramienta;
    if (actual instanceof HerramientaColocar && actual.modo === "clic" && actual.def.tipo === def.tipo) {
      editor.cancelarHerramienta();
      return;
    }
    const h = editor.iniciarColocar(def, "arrastre");
    if (!h) return;

    arrastrando = true;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const id = e.pointerId;
    let movio = false;

    const mover = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      if (Math.hypot(m.clientX - x0, m.clientY - y0) > UMBRAL_ARRASTRE_PX) movio = true;
      editor.aplicar(sobreLienzo(m) ? h.mover(evento(m)) : h.salir());
    };
    const soltar = (s: PointerEvent) => {
      if (s.pointerId !== id) return;
      terminarArrastre();
      if (sobreLienzo(s)) {
        editor.aplicar(h.soltar(evento(s)));
      } else if (!movio) {
        h.aClic(); // fue un clic en la paleta: ahora se coloca con clic en el lienzo
      } else {
        editor.aplicar(h.soltar(null));
      }
    };
    const cancelar = (c: PointerEvent) => {
      if (c.pointerId !== id) return;
      terminarArrastre();
      editor.cancelarHerramienta();
    };
    window.addEventListener("pointermove", mover);
    window.addEventListener("pointerup", soltar);
    window.addEventListener("pointercancel", cancelar);
    quitarArrastre = () => {
      window.removeEventListener("pointermove", mover);
      window.removeEventListener("pointerup", soltar);
      window.removeEventListener("pointercancel", cancelar);
    };
  }

  canvas.addEventListener("pointermove", alMover);
  canvas.addEventListener("pointerdown", alPresionar);
  canvas.addEventListener("pointerup", alSoltar);
  canvas.addEventListener("pointercancel", alCortar);
  canvas.addEventListener("pointerleave", alSalir);
  canvas.addEventListener("contextmenu", alMenu);
  canvas.addEventListener("dblclick", alDobleClic);
  canvas.addEventListener("lostpointercapture", alPerderCaptura);
  window.addEventListener("keydown", alTecla);
  window.addEventListener("keyup", alSoltarTecla);
  window.addEventListener("blur", alPerderFoco);
  document.addEventListener("visibilitychange", alCambiarVisibilidad);

  return {
    desdePaleta,
    refrescar() {
      // Entrar o salir de Simular, o la cámara: la mano vuelve a mirar qué hay bajo el cursor.
      if (simulando() || cursorSimulacion) cursorDeSimulacion();
      if (editor.cable || editor.pegando || editor.trazando) alPuntoActual();
    },
    desconectar() {
      terminarArrastre();
      editor.cancelarHerramienta();
      editor.alCambiarHerramienta = avisoAnterior;
      actualizarCursor();
      canvas.removeEventListener("pointermove", alMover);
      canvas.removeEventListener("pointerdown", alPresionar);
      canvas.removeEventListener("pointerup", alSoltar);
      canvas.removeEventListener("pointercancel", alCortar);
      canvas.removeEventListener("pointerleave", alSalir);
      canvas.removeEventListener("contextmenu", alMenu);
      canvas.removeEventListener("dblclick", alDobleClic);
      canvas.removeEventListener("lostpointercapture", alPerderCaptura);
      window.removeEventListener("keydown", alTecla);
      window.removeEventListener("keyup", alSoltarTecla);
      window.removeEventListener("blur", alPerderFoco);
      document.removeEventListener("visibilitychange", alCambiarVisibilidad);
    },
  };
}
