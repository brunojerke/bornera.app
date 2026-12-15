// Tipos compartidos por los componentes de la interfaz.

import type { CantidadBanco } from "../render/banco";

/** Modo de trabajo: se alterna con el botón grande o con F5. */
export type Modo = "editar" | "simular";

/**
 * Lo que muestra el lienzo: el documento (lo normal) o, desde el menú de
 * desarrollo o con Ctrl+Shift+B, una escena de prueba: la de revisión de
 * símbolos, un banco con esa cantidad de componentes, el banco de 2000 con
 * cables ("cables") o la escena vacía. «Medir reposo (R12)» (T54) muestra su
 * escena X como "reposo".
 */
export type EscenaDesarrollo = "documento" | "simbolos" | CantidadBanco | "cables" | "vacia" | "reposo";

/** Las hojas del documento para las pestañas (I4a): sus nombres, en orden, y cuál está a la vista. */
export interface EstadoHojas {
  nombres: readonly string[];
  activa: number;
}
