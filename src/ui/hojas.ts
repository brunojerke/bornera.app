// Atajos de las pestañas de hojas (I4a, pedido 6): Ctrl+AvPág va a la hoja
// siguiente y Ctrl+RePág a la anterior. En la última (o en la primera) no
// dan la vuelta: no hacen nada. Estaban libres (ningún atajo del editor usa
// AvPág ni RePág). También, qué se pregunta al borrar una hoja (T64).

import type { ResumenHoja } from "../editor/documentoAbierto";
import type { EstadoHojas } from "./tipos";

type Tecla = Pick<KeyboardEvent, "key" | "ctrlKey" | "altKey" | "metaKey" | "shiftKey">;

/** +1 para Ctrl+AvPág, −1 para Ctrl+RePág; null si la tecla es otra. */
export function atajoHoja(e: Tecla): 1 | -1 | null {
  if (!e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return null;
  if (e.key === "PageDown") return 1;
  if (e.key === "PageUp") return -1;
  return null;
}

type Contenido = Pick<ResumenHoja, "componentes" | "cables" | "dibujos">;

/** Si la hoja no tiene nada: se borra sin preguntar (T64, D-T64-2 A). Con algo, aunque sean solo cables o dibujos, se pregunta. */
export function hojaVacia(h: Contenido): boolean {
  return h.componentes === 0 && h.cables === 0 && h.dibujos === 0;
}

/** Lo que tiene la hoja, para el diálogo de borrarla: «2 componentes, 1 cable y 3 dibujos». */
export function textoContenidoHoja(h: Contenido): string {
  const partes = (
    [
      [h.componentes, "componente"],
      [h.cables, "cable"],
      [h.dibujos, "dibujo"],
    ] as const
  ).flatMap(([n, que]) => (n === 0 ? [] : [`${n} ${que}${n === 1 ? "" : "s"}`]));
  return partes.length < 2 ? partes.join("") : `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)!}`;
}

/** La hoja de al lado de la activa en `sentido`, o null si no hay (sin dar la vuelta) o no hay pestañas. */
export function hojaVecina(estado: EstadoHojas | null, sentido: 1 | -1): number | null {
  if (!estado) return null;
  const i = estado.activa + sentido;
  return i >= 0 && i < estado.nombres.length ? i : null;
}
