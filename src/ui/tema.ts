// Tema (I5b2, D-3 A): oscuro siempre. El claro queda como opción interna:
// `data-tema="claro"` en <html>. Lo ponen los humos de tema (para probar los
// dos) o, a mano, `localStorage["bornera.tema"] = "claro"` antes de abrir.
// El selector visible llega en I5d.

export type Tema = "oscuro" | "claro";

/** Clave de la opción interna en `localStorage`. */
export const CLAVE_TEMA = "bornera.tema";

/** El tema que manda el atributo de <html>. */
export function temaActual(raiz: HTMLElement = document.documentElement): Tema {
  return raiz.dataset.tema === "claro" ? "claro" : "oscuro";
}

/** Pone el tema (cambia solo el atributo; quien dibuja en canvas lo escucha con `observarTema`). */
export function ponerTema(t: Tema, raiz: HTMLElement = document.documentElement): void {
  if (t === "claro") raiz.dataset.tema = "claro";
  else delete raiz.dataset.tema;
}

/** Al arrancar: la opción interna guardada, si la hay. Sin `localStorage`, oscuro. */
export function aplicarTemaGuardado(): void {
  let guardado: string | null = null;
  try {
    guardado = localStorage.getItem(CLAVE_TEMA);
  } catch {
    // Sin almacenamiento: oscuro.
  }
  ponerTema(guardado === "claro" ? "claro" : "oscuro");
}

/** Llama a `alCambiar` cada vez que cambia el tema. Devuelve la función que deja de escuchar. */
export function observarTema(alCambiar: () => void, raiz: HTMLElement = document.documentElement): () => void {
  const o = new MutationObserver(alCambiar);
  o.observe(raiz, { attributes: true, attributeFilter: ["data-tema"] });
  return () => o.disconnect();
}
