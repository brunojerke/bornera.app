// Configuración de vite para tests/bench/js-estable.mjs: la de la app
// (svelte.config.js), sin el adaptador, a la carpeta de JS_ESTABLE_SALIDA, y
// anota qué módulos tiene cada archivo del cliente. Es un archivo y no va en
// el script porque SvelteKit la vuelve a leer para compilar el cliente.

import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import svelte from "../../svelte.config.js";

const raiz = `${process.cwd().replaceAll("\\", "/")}/`;

export default defineConfig({
  plugins: [
    sveltekit({ preprocess: svelte.preprocess, outDir: process.env.JS_ESTABLE_SALIDA }),
    {
      name: "bornera-js-estable",
      generateBundle(_, archivos) {
        if (this.environment.name !== "client") return;
        globalThis.borneraTrozos = Object.values(archivos)
          .filter((t) => t.type === "chunk")
          .map((t) => ({
            archivo: t.fileName,
            fijos: t.imports,
            modulos: Object.entries(t.modules)
              .filter(([, m]) => m.renderedLength > 0)
              .map(([id]) => id.replaceAll("\\", "/").replace(raiz, "").replace(/\?.*$/, "")),
          }));
      },
    },
  ],
});
