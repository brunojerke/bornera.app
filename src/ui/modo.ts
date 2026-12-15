// Teclas y botones de Simular (I1b, docs/plan-I1b.md §1): F5 es Play en Editar
// y Detener en Simular (D-I1b-2 A), F6 es Pausa y F8, Paso. Los 4 botones
// están siempre y el que no se usa queda gris (D10 A).
//
// F5 alterna entre Editar y Simular. Lo atiende Ventana, también con el foco
// en un campo del panel (antes de cambiar, el panel confirma lo escrito).
// Sin esto, F5 recarga la página (también en el WebView de Tauri) y se pierde
// el documento. Ctrl+R, Ctrl+F5 y Mayús+F5 se anulan en la app compilada
// (`esTeclaRecarga` en archivo.ts, D15-C); en desarrollo quedan para recargar.

import type { Modo } from "./tipos";

type Tecla = Pick<KeyboardEvent, "key" | "ctrlKey" | "shiftKey" | "altKey" | "metaKey">;

const sola = (e: Tecla, tecla: string) => e.key === tecla && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey;

/** true si la tecla es F5 sola, sin modificadores. */
export function esAtajoModo(e: Tecla): boolean {
  return sola(e, "F5");
}

/** Pausa con F6 y Paso con F8, solas (I1b, D11 A); null si es otra tecla. */
export function atajoSimulacion(e: Tecla): "pausa" | "paso" | null {
  return sola(e, "F6") ? "pausa" : sola(e, "F8") ? "paso" : null;
}

/** Lo que los botones necesitan saber de la sesión de Simular. */
export interface EstadoSesion {
  pausada: boolean;
  detenida: boolean;
  /** Un Paso movería algo: bobinas esperando o, sin ellas, una cuenta (T57). */
  pendiente: boolean;
}

export interface EstadoBoton {
  /** Se puede usar; si no, gris. */
  activo: boolean;
  /** Es el estado de ahora (Play o Pausa). */
  marcado: boolean;
}

/**
 * Los 4 botones. `sesion` es null en Editar y en las escenas sin editor
 * (`conEditor` falso), donde Simular no tiene sesión: ahí no hay Pausa ni Paso.
 */
export function botonesSimulacion(modo: Modo, sesion: EstadoSesion | null, conEditor: boolean): Record<"play" | "pausa" | "paso" | "detener", EstadoBoton> {
  const simulando = modo === "simular";
  const detenida = simulando && (sesion?.detenida ?? false);
  const pausada = simulando && !detenida && (sesion?.pausada ?? false);
  const conSesion = simulando ? sesion !== null : conEditor;
  return {
    play: { activo: !detenida, marcado: simulando && !detenida && !pausada },
    pausa: { activo: conSesion && !detenida, marcado: pausada },
    paso: { activo: pausada && (sesion?.pendiente ?? false), marcado: false },
    detener: { activo: simulando, marcado: false },
  };
}

export function otroModo(m: Modo): Modo {
  return m === "editar" ? "simular" : "editar";
}

/**
 * Si F5 cambia de modo ahora; vale igual para F6 y F8 (I1b). La tecla es
 * nuestra siempre (preventDefault), pero no hace nada si se repite al mantenerla, con un diálogo modal abierto ni
 * durante un gesto del puntero.
 */
export function f5CambiaModo(estado: { repetida: boolean; modal: boolean; gesto: boolean }): boolean {
  return !estado.repetida && !estado.modal && !estado.gesto;
}
