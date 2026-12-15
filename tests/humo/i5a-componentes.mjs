// I5a: el panel «Componentes» (docs/plan-I5a.md), en `npm run dev`.
//
// Comprueba:
//  - la primera vez, las 6 carpetas cerradas, en orden y con su cuenta, y 0
//    canvas montados (ajuste 4); abrir una monta los suyos, dibujados y
//    después del primer cuadro nítido; plegarla no los desmonta;
//  - el plegado se recuerda al volver a abrir la app (sin .brn);
//  - buscar por etiqueta («k»), sinónimo («disyuntor») y nombre sin tildes
//    («LAMPARA») abre las carpetas con resultados; al borrar vuelve el
//    plegado de antes; sin coincidencias, avisa;
//  - el filtro Mando / Potencia deja lo mismo que en Node;
//  - el pie dice nombre y etiqueta del ítem bajo el puntero;
//  - colocar uno de cada carpeta, la mitad arrastrando y la mitad con clic;
//  - 1024×600 y 800×480: panel de 200 px, sin scroll horizontal, el pie a la
//    vista, y se coloca; capturas en claro y oscuro.
//  - nada de esto toca el historial ni el .brn.

import { esperar } from "./cdp.mjs";

export const nombre = "I5a: panel Componentes con carpetas, buscador y filtro";

const MARCA_ARRANQUE = "bornera:primer-cuadro-nitido";
const MARCA_MONTADAS = "bornera:miniaturas-montadas";
const CLAVE = "bornera.carpetas";
const ORDEN = ["Fuentes", "Protección", "Maniobra", "Cargas", "Sensores", "Otros"];
const CUENTAS = [10, 17, 13, 7, 10, 1]; // Sensores: 10 desde T53 (el final conmutado); Maniobra: 13 desde T55 (los KT)
/** Uno por carpeta, y cómo se coloca. */
const UNO_POR_CARPETA = [
  ["Fuentes", "Fase (L)", "fuente.fase", "arrastrar"],
  ["Protección", "Guardamotor", "proteccion.guardamotor", "clic"],
  ["Maniobra", "Pulsador NA", "pulsador.na", "arrastrar"],
  ["Cargas", "Lámpara", "senalizacion.lampara", "clic"],
  ["Sensores", "Sensor inductivo PNP", "sensor.inductivo", "arrastrar"],
  ["Otros", "Tierra (PE)", "fuente.tierra", "clic"],
];

const info = (texto) => console.log(`  ·   ${texto}`);

export default async function (p, comprobar, { cargar, url }) {
  const { SIMBOLOS } = await cargar("/src/core/symbols/index.ts");
  const { agruparPorCarpeta } = await cargar("/src/ui/paleta.ts");
  const { serializar } = await cargar("/src/core/io/index.ts");
  const PANEL = 'aside[aria-label="Paleta de componentes"]';
  const pasos = () => p.evaluar("bornera.editor.historial.hechos.length");
  const componentes = () => p.evaluar("bornera.editor.documento.hojas[0].componentes.map((c) => c.tipo)");
  const canvas = () => p.evaluar(`document.querySelectorAll('${PANEL} canvas').length`);
  /** Por carpeta, en orden: nombre, abierta, visible y la cuenta que muestra. */
  const carpetas = () =>
    p.evaluar(`[...document.querySelectorAll('${PANEL} details.carpeta')].map((d) => ({ nombre: d.querySelector(".titulo-carpeta").textContent.trim(),
      abierta: d.open, visible: !d.hidden, cuenta: Number(d.querySelector(".cuenta").dataset.cuenta) }))`);
  const abiertas = async () => (await carpetas()).filter((c) => c.visible && c.abierta).map((c) => c.nombre);
  /** Clic en el título de una carpeta. */
  const alternar = async (carpeta) => {
    const s = await p.evaluar(`(() => { const s = [...document.querySelectorAll('${PANEL} details.carpeta > summary')].find((x) => x.textContent.trim() === ${JSON.stringify(carpeta)});
      if (!s) return null; s.scrollIntoView({ block: "nearest" }); const r = s.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; })()`);
    if (!s) throw new Error(`No está la carpeta «${carpeta}».`);
    await p.clic(s);
    await esperar(30);
  };
  /** Un ítem por su nombre, desplazado a la vista: centro y si el punto cae en él. */
  const item = (nombreItem) =>
    p.evaluar(`(() => { const e = [...document.querySelectorAll(".item")].find((x) => x.getAttribute("aria-label") === ${JSON.stringify(nombreItem)});
      if (!e || !e.checkVisibility()) return null; e.scrollIntoView({ block: "nearest" }); const r = e.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2; return { x, y, tocable: e.contains(document.elementFromPoint(x, y)) }; })()`);
  const buscar = async (texto) => {
    await p.evaluar(`(() => { const i = document.querySelector('input[aria-label="Buscar componente"]'); i.value = ${JSON.stringify(texto)};
      i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    await esperar(50);
  };
  const visibles = () => p.evaluar(`[...document.querySelectorAll(".item")].filter((e) => e.checkVisibility()).map((e) => e.getAttribute("aria-label"))`);
  const filtrar = async (nombreFiltro) => {
    await p.evaluar(`[...document.querySelectorAll('[aria-label="Filtro de componentes"] button')].find((b) => b.textContent.trim() === ${JSON.stringify(nombreFiltro)}).click()`);
    await esperar(50);
  };
  /** Los canvas montados que tienen trazo. */
  const dibujados = () =>
    p.evaluar(`[...document.querySelectorAll('${PANEL} canvas')].filter((c) => { const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 0) return true; return false; }).length`);
  /** Abre la app de cero con el plegado guardado tal como esté (sin el ayudante de los humos viejos). */
  const abrirTalCual = async (ancho = 1024, alto = 600) => {
    await p.abrir(url, ancho, alto, { abrirCarpetas: false });
    // Con 0 canvas no se crean las miniaturas (ni su marca): se espera el primer cuadro nítido y la tarea siguiente.
    await p.esperarA(`performance.getEntriesByName(${JSON.stringify(MARCA_ARRANQUE)}, "mark").length > 0`, 10000);
    await esperar(100);
  };

  // ── 1. Primera vez: todas cerradas, 0 canvas ───────────────────────────
  await p.evaluar(`localStorage.removeItem(${JSON.stringify(CLAVE)})`);
  await abrirTalCual();
  const inicio = await carpetas();
  comprobar("las 6 carpetas, en el orden del plan", JSON.stringify(inicio.map((c) => c.nombre)) === JSON.stringify(ORDEN), JSON.stringify(inicio.map((c) => c.nombre)));
  comprobar("cada una con su cuenta (10, 17, 13, 7, 10, 1)", JSON.stringify(inicio.map((c) => c.cuenta)) === JSON.stringify(CUENTAS), JSON.stringify(inicio.map((c) => c.cuenta)));
  comprobar("la primera vez están todas cerradas", inicio.every((c) => !c.abierta));
  comprobar("al abrir la app no se monta ningún canvas (ajuste 4)", (await canvas()) === 0, String(await canvas()));
  comprobar(`los ${SIMBOLOS.length} ítems están (sin canvas)`, (await p.evaluar(`document.querySelectorAll('${PANEL} .item').length`)) === SIMBOLOS.length);
  await p.captura("cerradas");

  // ── 2. Abrir una carpeta monta los suyos; plegarla no los desmonta ─────
  const pasosAntes = await pasos();
  await alternar("Maniobra");
  await esperar(50);
  comprobar("abrir Maniobra monta sus 13 canvas (T55), dibujados", (await canvas()) === 13 && (await dibujados()) === 13, `${await canvas()} / ${await dibujados()}`);
  const marcas = await p.evaluar(`[${JSON.stringify(MARCA_ARRANQUE)}, ${JSON.stringify(MARCA_MONTADAS)}].map((n) => performance.getEntriesByName(n, "mark").map((m) => m.startTime))`);
  comprobar("se montan después del primer cuadro nítido", marcas[1].length === 1 && marcas[1][0] > marcas[0][0], JSON.stringify(marcas));
  await p.evaluar(`document.querySelectorAll('${PANEL} canvas').forEach((c) => { c.__i5a = true; }), true`);
  await alternar("Maniobra");
  comprobar("plegar Maniobra no desmonta sus canvas", (await canvas()) === 13 && (await p.evaluar(`[...document.querySelectorAll('${PANEL} canvas')].every((c) => c.__i5a)`)), String(await canvas()));
  comprobar("Maniobra queda cerrada", (await abiertas()).length === 0, JSON.stringify(await abiertas()));

  // ── 3. Se recuerda al volver a abrir ───────────────────────────────────
  await alternar("Cargas");
  await alternar("Sensores");
  await abrirTalCual();
  comprobar("al volver a abrir, Cargas y Sensores siguen abiertas", JSON.stringify(await abiertas()) === JSON.stringify(["Cargas", "Sensores"]), JSON.stringify(await abiertas()));
  comprobar("y se montan solo sus canvas (7 + 10)", (await canvas()) === 17 && (await dibujados()) === 17, `${await canvas()} / ${await dibujados()}`);

  // ── 4. Buscador ────────────────────────────────────────────────────────
  await buscar("k");
  comprobar(
    "«k» deja los 4 del contactor, con Maniobra abierta",
    JSON.stringify(await visibles()) === JSON.stringify(["Bobina de contactor", "Contactos principales", "Contacto auxiliar NA", "Contacto auxiliar NC"]) &&
      JSON.stringify(await abiertas()) === JSON.stringify(["Maniobra"]),
    JSON.stringify([await visibles(), await abiertas()]),
  );
  comprobar("buscando, los ítems de una carpeta abierta tienen su miniatura", (await dibujados()) === 17 + 13, String(await dibujados()));
  await buscar("disyuntor");
  const disyuntor = await visibles();
  comprobar("«disyuntor» encuentra los diferenciales", ["Diferencial bipolar", "Diferencial tripolar", "Diferencial tetrapolar"].every((n) => disyuntor.includes(n)), JSON.stringify(disyuntor));
  await buscar("LAMPARA");
  comprobar("«LAMPARA» encuentra la Lámpara, en Cargas", JSON.stringify(await visibles()) === JSON.stringify(["Lámpara"]) && JSON.stringify(await abiertas()) === JSON.stringify(["Cargas"]));
  await buscar("osciloscopio");
  comprobar("sin coincidencias, avisa", (await p.evaluar(`document.querySelector(".vacio")?.textContent.trim() ?? ""`)) === "Ningún componente coincide.");
  await buscar("");
  comprobar("al borrar la búsqueda vuelve el plegado de antes", JSON.stringify(await abiertas()) === JSON.stringify(["Cargas", "Sensores"]), JSON.stringify(await abiertas()));

  // ── 5. Filtro ──────────────────────────────────────────────────────────
  for (const [nombreFiltro, id] of [["Mando", "mando"], ["Potencia", "potencia"]]) {
    await filtrar(nombreFiltro);
    const esperado = agruparPorCarpeta(SIMBOLOS, "", id);
    const cuentas = (await carpetas()).filter((c) => c.visible).map((c) => `${c.nombre} ${c.cuenta}`);
    comprobar(
      `el filtro ${nombreFiltro} deja las carpetas y cuentas que da Node`,
      JSON.stringify(cuentas) === JSON.stringify(esperado.map((c) => `${c.nombre} ${c.simbolos.length}`)),
      JSON.stringify(cuentas),
    );
  }
  await filtrar("Todos");
  comprobar("Todos vuelve a mostrar las 6", (await carpetas()).every((c) => c.visible));

  // ── 6. El pie ──────────────────────────────────────────────────────────
  await alternar("Protección");
  const guardamotor = await item("Guardamotor");
  await p.mouse("mouseMoved", guardamotor.x, guardamotor.y);
  await esperar(30);
  const pie = await p.evaluar(`document.querySelector('${PANEL} .pie').textContent.replace(/\\s+/g, " ").trim()`);
  comprobar("el pie dice nombre y etiqueta del ítem bajo el puntero", pie === "Guardamotor Q", pie);
  await p.mouse("mouseMoved", 600, 300);
  comprobar("plegar, buscar y filtrar no tocan el historial", (await pasos()) === pasosAntes, `${pasosAntes} → ${await pasos()}`);

  // ── 7. Colocar uno de cada carpeta ─────────────────────────────────────
  for (const c of ORDEN) if (!(await abiertas()).includes(c)) await alternar(c);
  await p.captura("abiertas");
  let gx = -16;
  for (const [carpeta, nombreItem, tipo, modo] of UNO_POR_CARPETA) {
    const it = await item(nombreItem);
    const destino = await p.punto(gx, 0);
    gx += 6;
    if (!it?.tocable) {
      comprobar(`«${nombreItem}» se ve en ${carpeta}`, false, JSON.stringify(it));
      continue;
    }
    if (modo === "arrastrar") await p.arrastrar(it, destino);
    else {
      await p.clic(it);
      await p.clic(destino);
      await p.esc();
    }
    await esperar(60);
    comprobar(`${modo === "arrastrar" ? "arrastrar" : "clic y clic"}: «${nombreItem}» de ${carpeta} se coloca`, (await componentes()).includes(tipo), JSON.stringify(await componentes()));
  }

  // ── 8. Ancho: 1024×600 con todo abierto, y 800×480 ─────────────────────
  const medidas = () =>
    p.evaluar(`(() => { const l = document.querySelector('${PANEL} .lista'), pie = document.querySelector('${PANEL} .pie');
      return { panel: document.querySelector('${PANEL}').getBoundingClientRect().width, scrollW: l.scrollWidth, clientW: l.clientWidth,
        pieAbajo: pie.getBoundingClientRect().bottom, alto: innerHeight, lista: l.clientHeight,
        lienzo: document.querySelector("canvas[aria-label^=Lienzo]").getBoundingClientRect().width }; })()`);
  const m1024 = await medidas();
  comprobar("1024×600: panel de 200 px y sin scroll horizontal", m1024.panel === 200 && m1024.scrollW <= m1024.clientW, JSON.stringify(m1024));
  comprobar("1024×600: el pie se ve entero", m1024.pieAbajo <= m1024.alto, JSON.stringify(m1024));
  info(`1024×600: lista ${m1024.lista} px de alto, lienzo ${m1024.lienzo} px de ancho`);
  for (const [tema, nombreTema] of [["light", "claro"], ["dark", "oscuro"]]) {
    await p.tema(tema === "light" ? "claro" : "oscuro"); // I5b2: el claro, por la opción interna
    await esperar(150);
    await p.captura(`panel-${nombreTema}`);
  }
  await p.tema("oscuro");

  await abrirTalCual(800, 480);
  const m800 = await medidas();
  comprobar("800×480: panel de 200 px, sin scroll horizontal y el pie a la vista", m800.panel === 200 && m800.scrollW <= m800.clientW && m800.pieAbajo <= m800.alto, JSON.stringify(m800));
  comprobar("800×480: queda lienzo", m800.lienzo > 200, String(m800.lienzo));
  info(`800×480: lista ${m800.lista} px de alto, lienzo ${m800.lienzo} px de ancho`);
  const seccionador = await item("Seccionador");
  if (seccionador?.tocable) await p.arrastrar(seccionador, await p.punto(0, 0));
  await esperar(60);
  comprobar("800×480: se coloca desde una carpeta", (await componentes()).includes("maniobra.seccionador"), JSON.stringify(seccionador));
  await p.captura("800x480");

  // ── 9. El .brn ─────────────────────────────────────────────────────────
  const texto = serializar(await p.evaluar("JSON.parse(JSON.stringify(bornera.editor.documento))"));
  comprobar("el .brn guarda el tipo y no la carpeta", texto.includes('"maniobra.seccionador"') && !/carpeta|"maniobra"|"otros"/.test(texto), texto.slice(0, 200));

  // Deja el plegado como lo encuentran los humos viejos (el ayudante abre todo igual).
  await p.evaluar(`localStorage.removeItem(${JSON.stringify(CLAVE)})`);
}
