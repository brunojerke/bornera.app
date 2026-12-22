import { describe, expect, it } from "vitest";
import { accionDeTecla, type Accion, type Tecla } from "./atajos";

/** Tecla con `key`; el `code` sale de la letra si es una (como en un teclado latino). */
function t(key: string, mods: Partial<Tecla> = {}): Tecla {
  const code = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : key;
  return { key, code, ctrl: false, mayus: false, alt: false, meta: false, repeat: false, ...mods };
}

describe("accionDeTecla", () => {
  it.each<[string, Tecla, Accion | null]>([
    ["R", t("r"), "rotar"],
    ["Mayús+R", t("R", { mayus: true }), "rotarAntihorario"],
    ["Bloq Mayús + R (key R, sin Mayús)", t("R"), "rotar"],
    ["Bloq Mayús + Mayús+R (key r, con Mayús)", t("r", { mayus: true }), "rotarAntihorario"],
    ["M", t("m"), "espejar"],
    ["Bloq Mayús + M", t("M"), "espejar"],
    ["Mayús+M: libre", t("M", { mayus: true }), null],
    ["Supr", t("Delete"), "borrar"],
    ["Retroceso (borra, o quita el último codo del cable en curso)", t("Backspace"), "borrarAtras"],
    ["Mayús+Retroceso: libre", t("Backspace", { mayus: true }), null],
    ["W", t("w"), "cable"],
    ["Bloq Mayús + W", t("W"), "cable"],
    ["Mayús+W: libre", t("W", { mayus: true }), null],
    ["Ctrl+W (cerrar): nada", t("w", { ctrl: true }), null],
    ["L", t("l"), "linea"],
    ["Bloq Mayús + E", t("E"), "rectangulo"],
    ["Mayús+L, Mayús+E: libres", t("L", { mayus: true }), null],
    ["Mayús+E", t("E", { mayus: true }), null],
    ["Ctrl+L y Ctrl+E: nada", t("l", { ctrl: true }), null],
    ["Ctrl+E", t("e", { ctrl: true }), null],
    ["T: herramienta Texto (T66)", t("t"), "texto"],
    ["Mayús+T: nada", t("T", { mayus: true }), null],
    ["Mayús+Supr: cortar", t("Delete", { mayus: true }), "cortar"],
    ["Ctrl+C", t("c", { ctrl: true }), "copiar"],
    ["Ctrl+C con Bloq Mayús", t("C", { ctrl: true }), "copiar"],
    ["Ctrl+Insert: copiar", t("Insert", { ctrl: true }), "copiar"],
    ["Ctrl+X", t("x", { ctrl: true }), "cortar"],
    ["Ctrl+V", t("v", { ctrl: true }), "pegar"],
    ["Mayús+Insert: pegar", t("Insert", { mayus: true }), "pegar"],
    ["Ctrl+D", t("d", { ctrl: true }), "duplicar"],
    ["Ctrl+A", t("a", { ctrl: true }), "seleccionarTodo"],
    ["Insert solo: nada", t("Insert"), null],
    ["Ctrl+Mayús+C: nada", t("C", { ctrl: true, mayus: true }), null],
    ["Ctrl+Mayús+X: nada", t("X", { ctrl: true, mayus: true }), null],
    ["Ctrl+Mayús+V: nada", t("V", { ctrl: true, mayus: true }), null],
    ["Ctrl+Mayús+D: nada", t("D", { ctrl: true, mayus: true }), null],
    ["Ctrl+Mayús+Insert: nada", t("Insert", { ctrl: true, mayus: true }), null],
    ["Alt+Ctrl+V (AltGr): nada", t("v", { ctrl: true, alt: true }), null],
    ["C, X, V y D sin Ctrl: nada", t("c"), null],
    ["Ctrl+Z", t("z", { ctrl: true }), "deshacer"],
    ["Ctrl+Z con Bloq Mayús", t("Z", { ctrl: true }), "deshacer"],
    ["Ctrl+Y", t("y", { ctrl: true }), "rehacer"],
    ["Ctrl+Mayús+Z", t("Z", { ctrl: true, mayus: true }), "rehacer"],
    ["Ctrl+Mayús+Y: nada", t("Y", { ctrl: true, mayus: true }), null],
    ["Ctrl+R (recargar): nada", t("r", { ctrl: true }), null],
    ["Ctrl+M: nada", t("m", { ctrl: true }), null],
    ["Ctrl+Supr: nada", t("Delete", { ctrl: true }), null],
    ["Alt+R: nada", t("r", { alt: true }), null],
    ["Meta+R: nada", t("r", { meta: true }), null],
    ["Alt+Ctrl+Z (AltGr): nada", t("z", { ctrl: true, alt: true }), null],
    ["otra letra", t("q"), null],
    ["espacio", t(" ", { code: "Space" }), null],
    ["Escape: lo maneja aparte el despachador", t("Escape"), null],
  ])("%s", (_, tecla, esperada) => {
    expect(accionDeTecla(tecla)).toBe(esperada);
  });

  it("R, M, W, L, E, Supr y Retroceso no se repiten al mantener la tecla", () => {
    for (const k of ["r", "m", "w", "l", "e", "Delete", "Backspace"]) {
      expect(accionDeTecla(t(k, { repeat: true }))).toBeNull();
    }
    expect(accionDeTecla(t("R", { mayus: true, repeat: true }))).toBeNull();
  });

  it("copiar, cortar, pegar y duplicar no se repiten al mantener la tecla", () => {
    for (const k of [t("c", { ctrl: true }), t("x", { ctrl: true }), t("v", { ctrl: true }), t("d", { ctrl: true })]) {
      expect(accionDeTecla({ ...k, repeat: true })).toBeNull();
    }
    expect(accionDeTecla(t("Insert", { ctrl: true, repeat: true }))).toBeNull();
    expect(accionDeTecla(t("Insert", { mayus: true, repeat: true }))).toBeNull();
    expect(accionDeTecla(t("Delete", { mayus: true, repeat: true }))).toBeNull();
  });

  it("deshacer y rehacer sí se repiten", () => {
    expect(accionDeTecla(t("z", { ctrl: true, repeat: true }))).toBe("deshacer");
    expect(accionDeTecla(t("y", { ctrl: true, repeat: true }))).toBe("rehacer");
  });

  it("con una distribución no latina usa la posición física", () => {
    // Teclado ruso: la tecla de la R física escribe "к".
    expect(accionDeTecla({ ...t("к"), code: "KeyR" })).toBe("rotar");
    expect(accionDeTecla({ ...t("я", { ctrl: true }), code: "KeyZ" })).toBe("deshacer");
  });
});
