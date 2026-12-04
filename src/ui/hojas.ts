// Atajos de las pestañas de hojas (I4a, pedido 6): Ctrl+AvPág va a la hoja
// siguiente y Ctrl+RePág a la anterior. En la última (o en la primera) no
// dan la vuelta: no hacen nada. Estaban libres (ningún atajo del editor usa
// AvPág ni RePág).

import type { EstadoHojas } from "./tipos";

type Tecla = Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey">;

/** +1 para Ctrl+AvPág, −1 para Ctrl+RePág; null si la tecla es otra. */
export function atajoHoja(e: Tecla): 1 | -1 | null {
  if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return null;
  if (e.key === "PageDown") return 1;
  if (e.key === "PageUp") return -1;
  return null;
}

/** La hoja de al lado de la activa en `sentido`, o null si no hay (sin dar la vuelta) o no hay pestañas. */
export function hojaVecina(estado: EstadoHojas | null, sentido: 1 | -1): number | null {
  if (!estado) return null;
  const i = estado.activa + sentido;
  return i >= 0 && i < estado.nombres.length ? i : null;
}
