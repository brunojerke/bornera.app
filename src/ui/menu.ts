// Menú superior (I5b1, docs/plan-I5b.md §2, D-1 A): dentro de la app, con
// los colores del tema e igual en Windows y en Linux. Solo acciones que ya
// existen (sin menús vacíos: no hay Ventana ni Ayuda; Herramientas desde I5d1) y, al
// lado, el atajo que de verdad las hace (`menu.test.ts` lo comprueba contra
// `atajos.ts`, `archivo.ts`, `hojas.ts`, `modo.ts` y `configuracion.ts`). Exportar PDF no está
// (ajuste 2): vuelve cuando ande.
//
// Puro, sin DOM: la estructura (`menus`) y el teclado (`teclaAbierto`,
// `teclaCerrado`). El componente (MenuPrincipal.svelte) dibuja y pone el foco.
//
// Teclado (ajuste 5): Alt sola (al soltarla, sin otra tecla en el medio) o
// F10 abren el primero; Alt+letra subrayada, ese. Abierto: ← → otro menú,
// ↑ ↓ Inicio Fin otra opción (las grises se saltean), Enter o Espacio la
// hacen, Esc, Tab, Alt o F10 lo cierran. Cualquier otra tecla lo cierra y
// sigue su camino (F5, Ctrl+S…). Alt+F4 no es nuestra: cierra la ventana.

import { nombreDeRuta } from "./archivos";

/** Lo que hace cada opción. Las de Abrir reciente llevan la ruta: `reciente:<ruta>`. */
export type IdOpcion =
  | "nuevo"
  | "abrir"
  | "guardar"
  | "guardarComo"
  | "exportar"
  | "deshacer"
  | "rehacer"
  | "cortar"
  | "copiar"
  | "pegar"
  | "duplicar"
  | "borrar"
  | "seleccionarTodo"
  | "rotar"
  | "rotarAntihorario"
  | "espejar"
  | "acercar"
  | "alejar"
  | "encuadrar"
  | "verComponentes"
  | "verPropiedades"
  | "verReglas"
  | "cable"
  | "linea"
  | "rectangulo"
  | "texto"
  | "hojaNueva"
  | "renombrarHoja"
  | "borrarHoja"
  | "hojaAnterior"
  | "hojaSiguiente"
  | "play"
  | "pausa"
  | "paso"
  | "detener"
  | "renumerar"
  | "configuracion"
  | `reciente:${string}`;

export interface Opcion {
  id: IdOpcion;
  texto: string;
  /** La tecla, tal como se escribe en los tooltips («Ctrl+Mayús+S»). */
  atajo?: string;
  /** Una casilla (Ver › paneles): se marca según el estado. */
  casilla?: boolean;
  /** Texto largo (la ruta de un reciente), para el tooltip. */
  detalle?: string;
}

/** Una opción o una línea que separa grupos. */
export type Entrada = Opcion | "separador";

export interface Menu {
  id: "archivo" | "editar" | "ver" | "insertar" | "proyecto" | "simulacion" | "herramientas";
  texto: string;
  /** La letra de Alt+letra (en minúscula), que se subraya. */
  letra: string;
  entradas: readonly Entrada[];
}

/** Cuántos recientes entran en Archivo (la lista guarda más; el resto, en la flecha de la barra). */
export const RECIENTES_EN_MENU = 5;

/**
 * Los menús. `recientes`: las rutas de Abrir reciente (la más nueva primero),
 * o null en el navegador, donde no hay.
 */
export function menus(recientes: readonly string[] | null): Menu[] {
  const archivo: Entrada[] = [
    { id: "nuevo", texto: "Nuevo", atajo: "Ctrl+N" },
    { id: "abrir", texto: "Abrir…", atajo: "Ctrl+O" },
    "separador",
    { id: "guardar", texto: "Guardar", atajo: "Ctrl+S" },
    { id: "guardarComo", texto: "Guardar como…", atajo: "Ctrl+Mayús+S" },
    { id: "exportar", texto: "Exportar sin comprimir (.brn.json)…" },
  ];
  if (recientes && recientes.length > 0) {
    archivo.push("separador");
    recientes.slice(0, RECIENTES_EN_MENU).forEach((ruta, i) => {
      archivo.push({ id: `reciente:${ruta}`, texto: `${i + 1} ${nombreDeRuta(ruta)}`, detalle: ruta });
    });
  }
  return [
    { id: "archivo", texto: "Archivo", letra: "a", entradas: archivo },
    {
      id: "editar",
      texto: "Editar",
      letra: "e",
      entradas: [
        { id: "deshacer", texto: "Deshacer", atajo: "Ctrl+Z" },
        { id: "rehacer", texto: "Rehacer", atajo: "Ctrl+Y" },
        "separador",
        { id: "cortar", texto: "Cortar", atajo: "Ctrl+X" },
        { id: "copiar", texto: "Copiar", atajo: "Ctrl+C" },
        { id: "pegar", texto: "Pegar", atajo: "Ctrl+V" },
        { id: "duplicar", texto: "Duplicar", atajo: "Ctrl+D" },
        { id: "borrar", texto: "Borrar", atajo: "Supr" },
        { id: "seleccionarTodo", texto: "Seleccionar todo", atajo: "Ctrl+A" },
        "separador",
        { id: "rotar", texto: "Girar a la derecha", atajo: "R" },
        { id: "rotarAntihorario", texto: "Girar a la izquierda", atajo: "Mayús+R" },
        { id: "espejar", texto: "Espejar", atajo: "M" },
      ],
    },
    {
      id: "ver",
      texto: "Ver",
      letra: "v",
      entradas: [
        { id: "acercar", texto: "Acercar" },
        { id: "alejar", texto: "Alejar" },
        { id: "encuadrar", texto: "Encuadrar todo", atajo: "F" },
        "separador",
        { id: "verComponentes", texto: "Panel Componentes", casilla: true },
        { id: "verPropiedades", texto: "Panel Propiedades", casilla: true },
        { id: "verReglas", texto: "Reglas", casilla: true },
      ],
    },
    {
      id: "insertar",
      texto: "Insertar",
      letra: "i",
      entradas: [
        { id: "cable", texto: "Cable", atajo: "W" },
        "separador",
        { id: "linea", texto: "Línea", atajo: "L" },
        { id: "rectangulo", texto: "Rectángulo", atajo: "E" },
        { id: "texto", texto: "Texto", atajo: "T" },
      ],
    },
    {
      id: "proyecto",
      texto: "Proyecto",
      letra: "p",
      entradas: [
        { id: "hojaNueva", texto: "Hoja nueva" },
        { id: "renombrarHoja", texto: "Renombrar hoja…" },
        { id: "borrarHoja", texto: "Borrar hoja" },
        "separador",
        { id: "hojaAnterior", texto: "Hoja anterior", atajo: "Ctrl+RePág" },
        { id: "hojaSiguiente", texto: "Hoja siguiente", atajo: "Ctrl+AvPág" },
      ],
    },
    {
      id: "simulacion",
      texto: "Simulación",
      letra: "s",
      entradas: [
        { id: "play", texto: "Play", atajo: "F5" },
        { id: "pausa", texto: "Pausa", atajo: "F6" },
        { id: "paso", texto: "Paso", atajo: "F8" },
        { id: "detener", texto: "Detener", atajo: "F5" },
      ],
    },
    // I5d1 (D-2 A, como la maqueta); «Renumerar todo…», I5d2.
    {
      id: "herramientas",
      texto: "Herramientas",
      letra: "h",
      entradas: [{ id: "renumerar", texto: "Renumerar todo…" }, "separador", { id: "configuracion", texto: "Configuración…", atajo: "Ctrl+," }],
    },
  ];
}

// ── Teclado ──────────────────────────────────────────────────────────────

/** Qué menú está abierto y qué opción tiene el foco (índice en `entradas`; null: ninguna). */
export interface EstadoMenu {
  abierto: number;
  opcion: number | null;
}

/** Lo que pasa con una tecla: el estado nuevo, cerrar, o hacer una opción (y cerrar). */
export type Resultado = { tipo: "estado"; estado: EstadoMenu } | { tipo: "cerrar" } | { tipo: "hacer"; id: IdOpcion };

/** Si una opción se puede hacer ahora. */
export type Habilitada = (id: IdOpcion) => boolean;

type Tecla = Pick<KeyboardEvent, "key" | "code" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">;

/** Las opciones que se pueden elegir con el teclado, en orden: sin separadores ni grises. */
function elegibles(m: Menu, habilitada: Habilitada): number[] {
  const r: number[] = [];
  m.entradas.forEach((e, i) => {
    if (e !== "separador" && habilitada(e.id)) r.push(i);
  });
  return r;
}

/** El menú `i` abierto con el foco en su primera opción elegible (o en ninguna). */
export function abrir(lista: readonly Menu[], i: number, habilitada: Habilitada): EstadoMenu {
  const n = lista.length;
  const abierto = ((i % n) + n) % n;
  return { abierto, opcion: elegibles(lista[abierto]!, habilitada)[0] ?? null };
}

/**
 * Una tecla con un menú abierto. Null si no es del menú: quien llama lo
 * cierra y deja que la tecla siga (F5, Ctrl+S, Alt+F4…).
 */
export function teclaAbierto(lista: readonly Menu[], e: EstadoMenu, t: Tecla, habilitada: Habilitada): Resultado | null {
  if (t.metaKey) return null;
  if ((t.key === "Alt" || t.key === "F10") && !t.ctrlKey && !t.shiftKey) return { tipo: "cerrar" };
  if (t.altKey) {
    const otro = menuDeLetra(lista, t);
    return otro === null ? null : { tipo: "estado", estado: abrir(lista, otro, habilitada) };
  }
  if (t.ctrlKey) return null;
  const menu = lista[e.abierto]!;
  const ops = elegibles(menu, habilitada);
  const pos = e.opcion === null ? -1 : ops.indexOf(e.opcion);
  const a = (opcion: number | null): Resultado => ({ tipo: "estado", estado: { abierto: e.abierto, opcion } });
  switch (t.key) {
    case "Escape":
    case "Tab":
      return { tipo: "cerrar" };
    case "ArrowRight":
      return { tipo: "estado", estado: abrir(lista, e.abierto + 1, habilitada) };
    case "ArrowLeft":
      return { tipo: "estado", estado: abrir(lista, e.abierto - 1, habilitada) };
    case "ArrowDown":
      return ops.length === 0 ? a(null) : a(ops[(pos + 1) % ops.length]!);
    case "ArrowUp":
      return ops.length === 0 ? a(null) : a(ops[pos <= 0 ? ops.length - 1 : pos - 1]!);
    case "Home":
      return a(ops[0] ?? null);
    case "End":
      return a(ops[ops.length - 1] ?? null);
    case "Enter":
    case " ": {
      const o = e.opcion === null ? undefined : menu.entradas[e.opcion];
      if (o === undefined || o === "separador" || !habilitada(o.id)) return a(e.opcion);
      return { tipo: "hacer", id: o.id };
    }
  }
  return null;
}

/** El menú de Alt+letra (A, E, V, I, P, S, H), o null. Sin Ctrl ni Mayús: Alt+F4 y los del sistema siguen de largo. */
export function menuDeLetra(lista: readonly Menu[], t: Tecla): number | null {
  if (!t.altKey || t.ctrlKey || t.shiftKey || t.metaKey) return null;
  const l = /^Key([A-Z])$/.exec(t.code)?.[1]?.toLowerCase() ?? (/^[a-z]$/i.test(t.key) ? t.key.toLowerCase() : null);
  if (l === null) return null;
  const i = lista.findIndex((m) => m.letra === l);
  return i < 0 ? null : i;
}

/**
 * Alt sola: se abre al soltarla si no hubo otra tecla ni un clic en el medio
 * (Alt+Tab, Alt+F4 y Alt+clic no abren nada). Lleva la cuenta entre eventos.
 */
export class AltSola {
  private armada = false;

  /** Una tecla bajó. True si es la Alt que arma. */
  bajar(t: Pick<KeyboardEvent, "key" | "repeat" | "ctrlKey" | "shiftKey" | "metaKey">): boolean {
    if (t.key === "Alt" && !t.ctrlKey && !t.shiftKey && !t.metaKey) {
      if (!t.repeat) this.armada = true;
      return this.armada;
    }
    this.armada = false;
    return false;
  }

  /** Una tecla subió. True si es la Alt armada: abrir (o cerrar) el menú. */
  subir(t: Pick<KeyboardEvent, "key">): boolean {
    const abrir = t.key === "Alt" && this.armada;
    this.armada = false;
    return abrir;
  }

  /** Un clic o perder el foco (Alt+Tab): no abre. */
  cancelar(): void {
    this.armada = false;
  }
}
