// Corpus congelado del formato 2 (T61, docs/plan-T61.md):
// tests/circuitos/formato-v2/. Son `.brn.json` (la forma por líneas de T21)
// armados con el código de la app el día que se generaron. Los abre
// `formato-v2.test.ts`, que fija el largo y el sha256 de cada uno.
//
// CONGELADO, como `formato-v1.mjs`: si la carpeta ya tiene algún `.brn.json`,
// no escribe nada, y ningún test lo regenera. Regenerarlo pide el OK de Bruno:
// se borran a mano, se corre `node tests/circuitos/formato-v2.mjs` y se
// actualizan los sha256 del test. Hasta que el formato 2 salga publicado
// (0.1.11) puede sumar campos, y entonces se regenera; después, tienen que
// seguir abriendo tal cual (con sus migraciones).

import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { isDeepStrictEqual } from "node:util";

export const CARPETA = fileURLToPath(new URL("./formato-v2/", import.meta.url));
const RAIZ = fileURLToPath(new URL("../..", import.meta.url));

/** Los documentos del corpus. `m` son los módulos de la app cargados con Vite. */
function documentos(m) {
  const { crearDocumento, generarId, RANGO_GRILLA } = m.documento;
  const { PREFIJO_DIBUJO } = m.dibujos;
  const { RAROS } = m.prueba;
  const poner = (doc, hoja, d) => (hoja.dibujos ??= []).push({ id: generarId(doc, PREFIJO_DIBUJO), ...d });

  // El «Pasa cuando» de la fase: la marcha-parada con marco A4, rótulo, un recuadro y un texto.
  function marchaParadaDibujada() {
    const { doc } = m.marchaParada.marchaParada();
    Object.assign(doc.meta, { autor: "Bruno Jerke", cliente: "Escuela Técnica", numero: "EL-01", revision: "A" });
    const hoja = doc.hojas[0];
    hoja.plano = { tamano: "a4", orientacion: "horizontal", x: -50, y: -40 };
    poner(doc, hoja, { tipo: "rectangulo", x: -6, y: -8, ancho: 30, alto: 40, trazo: "rayas" });
    poner(doc, hoja, { tipo: "texto", x: -5, y: -10, texto: "Mando\nMarcha y parada de K1", tamano: "medio" });
    return doc;
  }

  // Cada tipo con cada trazo y tamaño, los topes, textos raros; y hojas con solo plano, vacía y con solo dibujos.
  function todo() {
    const doc = crearDocumento({ titulo: "Todos los dibujos", autor: "", fecha: "2026-12-19" });
    doc.hojas.push({ nombre: "Solo plano", componentes: [], cables: [] }, { nombre: "Vacía", componentes: [], cables: [] }, { nombre: "Solo un texto", componentes: [], cables: [] });
    const [h1, h2, , h4] = doc.hojas;
    for (const trazo of ["continuo", "rayas"]) {
      poner(doc, h1, { tipo: "linea", x1: 0, y1: 0, x2: 12, y2: trazo === "rayas" ? 0 : -7, trazo });
      poner(doc, h1, { tipo: "rectangulo", x: -20, y: 5, ancho: 1, alto: 30, trazo });
    }
    for (const tamano of ["chico", "medio", "grande"]) poner(doc, h1, { tipo: "texto", x: 4, y: 9, texto: `Letra ${tamano}`, tamano });
    poner(doc, h1, { tipo: "texto", x: 0, y: 20, texto: RAROS, tamano: "chico" });
    poner(doc, h1, { tipo: "texto", x: 0, y: 30, texto: `${"a\n".repeat(9)}${"b".repeat(182)}`, tamano: "chico" });
    poner(doc, h1, { tipo: "linea", x1: -RANGO_GRILLA, y1: -RANGO_GRILLA, x2: RANGO_GRILLA, y2: RANGO_GRILLA, trazo: "continuo" });
    poner(doc, h1, { tipo: "rectangulo", x: -RANGO_GRILLA, y: -RANGO_GRILLA, ancho: 2 * RANGO_GRILLA, alto: 2 * RANGO_GRILLA, trazo: "rayas" });
    h2.plano = { tamano: "a3", orientacion: "vertical", x: 0, y: 0 };
    poner(doc, h4, { tipo: "texto", x: 0, y: 0, texto: "Notas", tamano: "grande" });
    return doc;
  }

  // Sin dibujos ni plano: está en el formato 2 solo por un dato del rótulo.
  function soloRevision() {
    const { doc } = m.inversion.inversion();
    doc.meta.revision = "B";
    return doc;
  }

  return [
    { nombre: "marcha-parada-dibujada", doc: marchaParadaDibujada() },
    { nombre: "todo", doc: todo() },
    { nombre: "solo-revision", doc: soloRevision() },
  ];
}

/** El texto `.brn.json` de un documento, revisado. Tira si algo no da. */
function textoRevisado({ nombre, doc }, io) {
  const texto = io.serializarPorLineas(doc);
  const falla = (que) => new Error(`${nombre}: ${que}`);
  if (JSON.parse(texto).version !== 2) throw falla("no es del formato versión 2");
  if (texto.replaceAll("\n", "") !== io.serializar(doc)) throw falla("sin los saltos de línea no es el .brn");
  const r = io.deserializar(texto);
  if (!r.ok) throw falla(`no abre: ${JSON.stringify(r.errores)}`);
  if (r.avisos.length > 0) throw falla(`abre con avisos: ${JSON.stringify(r.avisos)}`);
  if (!isDeepStrictEqual(r.documento, doc)) throw falla("lo que abre no es igual al documento");
  if (io.serializarPorLineas(r.documento) !== texto) throw falla("al volver a guardarlo, el texto cambia");
  return texto;
}

async function generar() {
  if (existsSync(CARPETA) && readdirSync(CARPETA).some((f) => f.endsWith(".brn.json"))) {
    throw new Error(`${CARPETA} ya tiene el corpus. Está congelado: regenerarlo pide el OK de Bruno (ver el comentario de este script).`);
  }
  const { createServer } = await import("vite");
  const servidor = await createServer({
    root: RAIZ,
    logLevel: "error",
    clearScreen: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
  });
  try {
    const cargar = (ruta) => servidor.ssrLoadModule(ruta);
    const io = await cargar("/src/core/io/index.ts");
    const m = {
      documento: await cargar("/src/core/model/documento.ts"),
      dibujos: await cargar("/src/core/model/dibujos.ts"),
      prueba: await cargar("/src/core/io/prueba-documentos.ts"),
      marchaParada: await cargar("/src/core/circuitos/marchaParada.ts"),
      inversion: await cargar("/src/core/circuitos/inversion.ts"),
    };
    // Primero se revisan todos; si uno falla, no se escribe ninguno.
    const archivos = documentos(m).map((d) => ({ ruta: join(CARPETA, `${d.nombre}.brn.json`), texto: textoRevisado(d, io) }));
    mkdirSync(CARPETA, { recursive: true });
    for (const { ruta, texto } of archivos) {
      // UTF-8 sin BOM, con "\n": `*.brn.json -text` en .gitattributes.
      const bytes = new TextEncoder().encode(texto);
      writeFileSync(ruta, bytes, { flag: "wx" });
      console.log(`${ruta}: ${bytes.length} bytes`);
    }
  } finally {
    await servidor.close();
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  generar().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  });
}
