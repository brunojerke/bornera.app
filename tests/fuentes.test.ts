// I5c (docs/plan-I5c.md): las letras empaquetadas son las oficiales sin
// modificar (la OFL reserva el nombre «Plex» a los archivos sin cambios), están
// todas las que pide tema.css y cada una con `font-display: fallback`.
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { createHash } from "node:crypto";
// @ts-expect-error sin el paquete @types/node
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const CARPETA = new URL("../static/fuentes/", import.meta.url);

/** SHA-256 de `@ibm/plex-sans` 2.0.0 (npm), `fonts/split/woff2/`. */
const OFICIALES: Record<string, string> = {
  "IBMPlexSans-Regular-Latin1.woff2": "bdb53f2af84b15e0a742428f5e199dacc3e6fd60776f0aebd9f700e2c97c960f",
  "IBMPlexSans-SemiBold-Latin1.woff2": "8251b7fc61b580c2f52550fa69b3c49fb94fc333815ad301ca6b1f6d15420f85",
  "IBMPlexSans-Regular-Greek.woff2": "4bf076fec0d3d5aa2d9fdf3dbaa6db22058628faac52e841f66635a36da67c21",
  "IBMPlexSans-SemiBold-Greek.woff2": "6c5134b0d324480d285af343edccdc013be0662ee8e0bb43c698a87e17defa1f",
};

const tema = readFileSync(new URL("../src/ui/tema.css", import.meta.url), "utf8");
const caras = [...tema.matchAll(/@font-face\s*\{([^}]*)\}/g)].map((m) => m[1]!);

describe("letras de la interfaz (I5c)", () => {
  it("cada woff2 es el oficial, sin modificar", () => {
    for (const [nombre, sha] of Object.entries(OFICIALES)) {
      const bytes = readFileSync(new URL(nombre, CARPETA));
      expect(createHash("sha256").update(bytes).digest("hex"), nombre).toBe(sha);
    }
  });

  it("la licencia OFL va junto a las letras", () => {
    const ofl = readFileSync(new URL("OFL.txt", CARPETA), "utf8");
    expect(ofl).toContain("SIL Open Font License, Version 1.1");
    expect(ofl).toContain('Reserved Font Name "Plex"');
  });

  it("tema.css pide las cuatro, con `font-display: fallback`, y nada más", () => {
    const pedidas = caras.map((c) => /url\("\/fuentes\/([^"]+)"\)/.exec(c)?.[1]);
    expect(pedidas.sort()).toEqual(Object.keys(OFICIALES).sort());
    for (const c of caras) {
      expect(c).toContain('font-family: "IBM Plex Sans"');
      expect(c).toContain("font-display: fallback");
      expect(c).toMatch(/unicode-range: U\+/);
    }
    for (const n of pedidas) expect(existsSync(new URL(n!, CARPETA))).toBe(true);
  });

  it("--fuente empieza por IBM Plex Sans y sigue con la del sistema", () => {
    expect(tema).toMatch(/--fuente: "IBM Plex Sans", system-ui,/);
  });

  it("app.html precarga solo los dos Latin1", () => {
    const html = readFileSync(new URL("../src/app.html", import.meta.url), "utf8");
    const pre = [...html.matchAll(/rel="preload" href="[^"]*\/fuentes\/([^"]+)"/g)].map((m) => m[1]);
    expect(pre).toEqual(["IBMPlexSans-Regular-Latin1.woff2", "IBMPlexSans-SemiBold-Latin1.woff2"]);
  });
});
