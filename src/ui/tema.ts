// Tema y apariencia en <html>. Tema (I5b2): oscuro por defecto; el claro es
// `data-tema="claro"`. Desde I5d1 lo elige la configuración
// (`configuracion.ts`), que también pone la familia (`--fuente`), el tamaño
// de letra (`--letra`) y el modo liviano (`data-liviano`). Los humos de tema
// siguen poniendo `data-tema` a mano.

import { CONFIG_POR_DEFECTO, familiaLetra, type Configuracion } from "./configuracion";

export type Tema = "oscuro" | "claro";

/** La clave de antes de I5d (I5b2): la configuración la toma la primera vez. */
export { CLAVE_TEMA_VIEJA as CLAVE_TEMA } from "./configuracion";

/** El tema que manda el atributo de <html>. */
export function temaActual(raiz: HTMLElement = document.documentElement): Tema {
  return raiz.dataset.tema === "claro" ? "claro" : "oscuro";
}

/** Pone el tema (cambia solo el atributo; quien dibuja en canvas lo escucha con `observarTema`). */
export function ponerTema(t: Tema, raiz: HTMLElement = document.documentElement): void {
  if (t === "claro") {
    if (raiz.dataset.tema !== "claro") raiz.dataset.tema = "claro";
  } else if (raiz.dataset.tema !== undefined) delete raiz.dataset.tema;
}

/**
 * Pone en <html> lo que la configuración cambia de la interfaz. Con los
 * valores por defecto no deja nada en el estilo (queda lo de `tema.css`).
 * Recibe la efectiva (con el modo liviano ya aplicado).
 */
export function aplicarApariencia(c: Configuracion, raiz: HTMLElement = document.documentElement): void {
  ponerTema(c.tema, raiz);
  const s = raiz.style;
  if (c.letra === CONFIG_POR_DEFECTO.letra) s.removeProperty("--fuente");
  else s.setProperty("--fuente", familiaLetra(c.letra));
  if (c.tamanoLetra === 100) s.removeProperty("--letra");
  else s.setProperty("--letra", String(c.tamanoLetra / 100));
  if (c.liviano) raiz.dataset.liviano = "";
  else delete raiz.dataset.liviano;
}

/** Llama a `alCambiar` cada vez que cambia el tema. Devuelve la función que deja de escuchar. */
export function observarTema(alCambiar: () => void, raiz: HTMLElement = document.documentElement): () => void {
  const o = new MutationObserver(alCambiar);
  o.observe(raiz, { attributes: true, attributeFilter: ["data-tema"] });
  return () => o.disconnect();
}
