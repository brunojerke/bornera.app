// node tests/bench/probar-webview2.mjs: ABBA de B1–B16 («Probar la fase 3b»)
// en WebView2, con la app real, entre dos exes (T23, etapa 5). Solo Windows.
//
// Cada apertura abre el exe con el puerto de depuración (webview2.mjs), toca
// menú de desarrollo › «Probar la fase 3b…» `--corridas` veces (la 1.ª es
// fría, con el calentamiento de T20; las demás calientes), lee «Copiar» y
// corta el proceso. Las aperturas van en bloques A B B A.
//
// La misma carga previa (T48, docs/plan-T48.md): por defecto, la 1.ª
// corrida (fría) corre en los dos exes el ítem de B, así la caliente de A y
// la de B llegan a B1–B16 después de las mismas escenas. Antes de cada
// corrida se fuerza la GC (2× HeapProfiler.collectGarbage por CDP, 1 s de
// espera). `--sin-igualar` vuelve a lo de antes de T48 (cada exe su ítem en
// todas, sin GC); para comparar con filas anteriores a T48 hace falta esa
// opción. En los dos casos se informa el heap usado antes de cada corrida.
//
// Juicio (regla D6b-C, docs/plan-fase4.md; compararB.mjs): en cada fila, la
// mediana de las calientes de A contra la de B. Tiempos: igual a ≤ 1 ms o
// ±10 %; lentos ±1; B9 el mismo escalón. Las frías se informan y no deciden,
// salvo en B15, donde deciden ellas y las calientes informan
// (docs/plan-banco.md: las calientes caen en dos grupos con el mismo exe).
//
// Con --interfaz, si A tiene «Probar la escena G», la corre dos veces al final
// de cada apertura de A, después de la última caliente, y decide la 2.ª: así G
// no le deja carga a ninguna fila (docs/plan-banco.md). Un exe de T62 a T69 la
// trae adentro de «Probar la fase Interfaz», y se juzga con sus calientes.
//
// Opciones:
//   --exe=A,B       A = la que se prueba (HEAD), B = la base. Obligatorio.
//   --fase4         A corre «Probar la fase 4» y B «Probar la fase 3b» (C1):
//                   además de B1–B16, juzga F1–F3 de A con los topes de la PC
//                   (F1 ≤ 9 ms en las calientes; F2 y F3 ≤ 1 s en todas),
//                   informa las frías con la regla de C4 y los valores K de A
//   --fase5         A corre «Probar la fase 5» y B «Probar la fase 4» (T31):
//                   lo de --fase4 y además S1–S5 de A con los topes de la PC
//   --base-fase5    con --fase5, B también corre «Probar la fase 5» (T32): se
//                   suma la no regresión de S (mediana de A ≤ la de B +
//                   máx(1 ms, 10 %)) y el cierre del ajuste 1 de T32. Desde
//                   T33 (R-A), S1 y S4 solo por tope: su no regresión informa,
//                   y una base sin S4 (anterior a T33) no la tiene
//   --fase6         A corre «Probar la fase 6» y B «Probar la fase 5» (T37):
//                   lo de --base-fase5 (S1–S5 con no regresión) y además S6
//                   de A por tope (ajuste 1 de T37: decide la mediana de las
//                   calientes ≤ 54,5; el máx. ≤ 60,0 aparte, con un pico
//                   aislado se repite el ABBA una vez) y P2 de A, que informa
//   --base-fase6    con --fase6, B también corre «Probar la fase 6» (T38):
//                   se suma la no regresión de S6 y P2 se juzga (mediana de
//                   las aperturas de A ≤ la de B + máx(1 ms, 10 %)). Desde
//                   T38, si A trae P1, se juzga con la regla de S6 (mediana
//                   de las calientes ≤ 9,1; máx. ≤ 10,1 aparte, una sola
//                   repetición); su no regresión, solo si B también la trae
//   --fase6b        A corre «Probar la fase 6b» y B «Probar la fase 6» (T47):
//                   lo de --base-fase6 y además S7 y S8 de A por tope, con la
//                   regla de S6 (S7 1,7 / 5,3; S8 16,7; máx. ≤ tope + máx(1 ms,
//                   10 %) aparte, un pico aislado: repetir) y las candidatas
//                   del disparo de S8, que informan
//   --base-fase6b   con --fase6b, B también corre «Probar la fase 6b» (para
//                   C1): se suma la no regresión de S7 y S8
//   --interfaz      A corre «Probar la fase Interfaz» y B «Probar la fase 6b»
//                   (I1b): lo de --base-fase6b y además S9 de A por tope, con
//                   la regla de S6 (6,0 / 18,2)
//   --base-interfaz las dos corren «Probar la fase Interfaz» (para I2): se
//                   suma la no regresión de S9. Desde I2, si A trae S10 se
//                   juzga por tope con la regla de S6 (6,0), y su no regresión
//                   solo si B también la trae. Desde I4a, si A trae S11a y
//                   S11b: S11a con la regla de S6 (181,8; máx. 200,0 aparte) y
//                   S11b con la de S1 (mediana ≤ 54,5 y máx. ≤ 59,95), y S11b
//                   contra S1 de B, que informa. Desde I4b, si A trae S12
//                   (entrar a Simular con 4 hojas): la regla de S6 (54,5; máx.
//                   60,0 aparte) y S12 ≤ 1,5 × S6 de A (medianas), que decide;
//                   su no regresión, solo si B también la trae. Desde I5b2,
//                   si A trae S13 y S14 (reglas y barra de estado en la
//                   ventana real): S13 mediana ≤ 1 ms (el máx. informa) y
//                   S14 máx. ≤ 1 actualización por cuadro; B sin reglas = 0
//   --bloques=N     bloques ABBA (por defecto 3: 6 aperturas por exe)
//   --corridas=N    corridas por apertura (por defecto 2: fría y caliente)
//   --sin-igualar   como antes de T48: sin fría común ni GC forzada
//   --puerto=N      puerto de depuración (por defecto 9333)
//   --salida=RUTA   guarda los textos crudos de cada corrida en JSON
//   --json          imprime el resultado crudo en JSON
//
// No tiene que haber otra Bornera abierta (ver webview2.mjs). «Probar» no
// toca la hoja ni hace copias de recuperación. No agrega dependencias.

import { existsSync, writeFileSync } from "node:fs";
import { ITEM_G, juzgarB15, juzgarG, planApertura, traenG, TOPES_S_PC, arranqueP2, friasCon, planCorridas, resumenHeap, AVISO_S1_PC_MS, cadenaS4, candidatasS8, cierreS, compararB, desgloseS1, desgloseS6, filasB, filasF, filasS, friasFuera, juzgarF, juzgarP1, juzgarP2, juzgarS, juzgarS6, mediana, metricas, noRegresionP1, noRegresionS, noRegresionS6, noRegresionS7S8, noRegresionS9, paredS5, juzgarS7S8, juzgarS9, juzgarS10, noRegresionS10, traenS10, juzgarS11a, juzgarS11b, noRegresionS11, s11bContraS1, traenS11, juzgarS12, noRegresionS12, s12ContraS6, traenS12, juzgarS13, traenS13 } from "./compararB.mjs";
import { valoresK } from "./factores.mjs";
import { argumentos, cerrarResultado, conLaApp, esperar, textoResultado, tieneItem, tocarMenu, unDecimal } from "./webview2.mjs";

const { opcion, bandera, entero } = argumentos();
const exes = (opcion("exe") ?? "").split(",").filter(Boolean);
const bloques = entero("bloques", 3);
const corridas = entero("corridas", 2);
const puerto = entero("puerto", 9333);
// --fase5 (T31): A corre «Probar la fase 5» y B «Probar la fase 4»; lo de
// --fase4 y además S1–S5 de A con el ajuste 1 de T31 (compararB.mjs, juzgarS).
// --base-fase5 (T32): B también corre «Probar la fase 5» y se juzga la no regresión de S.
// --fase6 (T37): A corre «Probar la fase 6» y B «Probar la fase 5»; lo de
// --base-fase5 más S6 y P2. --base-fase6 (T38): las dos la 6.
// --fase6b (T47): A corre «Probar la fase 6b» y B «Probar la fase 6»; lo de
// --base-fase6 más S7 y S8. --base-fase6b: las dos la 6b.
// --interfaz (I1b): A corre «Probar la fase Interfaz» y B «Probar la fase 6b»;
// lo de --base-fase6b más S9 de A por tope. --base-interfaz (I2): las dos la
// Interfaz, con la no regresión de S9.
const baseInterfaz = bandera("base-interfaz");
const interfaz = bandera("interfaz") || baseInterfaz;
const baseFase6b = bandera("base-fase6b") || interfaz;
const fase6b = bandera("fase6b") || baseFase6b;
const baseFase6 = bandera("base-fase6") || fase6b;
const fase6 = bandera("fase6") || baseFase6;
const baseFase5 = bandera("base-fase5") || fase6;
const fase5 = bandera("fase5") || baseFase5;
const fase4 = bandera("fase4") || fase5;
/** El ítem del menú de cada exe: con --fase4, A corre la fase 4 y B la 3b; con --fase5, A la 5 y B la 4; con --base-fase5, las dos la 5; con --fase6, A la 6 y B la 5; con --base-fase6, las dos la 6; con --fase6b, A la 6b y B la 6; con --base-fase6b, las dos la 6b. */
const items = interfaz
  ? ["Probar la fase Interfaz", baseInterfaz ? "Probar la fase Interfaz" : "Probar la fase 6b"]
  : baseFase6b
    ? ["Probar la fase 6b", "Probar la fase 6b"]
    : fase6b
      ? ["Probar la fase 6b", "Probar la fase 6"]
      : baseFase6
      ? ["Probar la fase 6", "Probar la fase 6"]
      : fase6
        ? ["Probar la fase 6", "Probar la fase 5"]
        : baseFase5
          ? ["Probar la fase 5", "Probar la fase 5"]
          : fase5
            ? ["Probar la fase 5", "Probar la fase 4"]
            : fase4
              ? ["Probar la fase 4", "Probar la fase 3b"]
              : ["Probar la fase 3b", "Probar la fase 3b"];
/** Lo que puede tardar una corrida (con el calentamiento, en la PC, ~35 s). */
const LIMITE_CORRIDA_MS = 240_000;

/** T48: igualar la carga previa (por defecto); `--sin-igualar`, lo de antes. */
const igualar = !bandera("sin-igualar");
const plan = planCorridas(items, corridas, igualar);

/**
 * El heap usado (bytes) antes de una corrida (T48, informa). Igualada, antes
 * fuerza la GC dos veces y espera 1 s; con `--sin-igualar` solo lo lee.
 */
async function heapAntes(pagina) {
  if (igualar) {
    await pagina.cdp("HeapProfiler.collectGarbage");
    await pagina.cdp("HeapProfiler.collectGarbage");
    await esperar(1000);
  }
  const uso = await pagina.cdp("Runtime.getHeapUsage");
  if (!Number.isFinite(uso?.usedSize)) throw new Error(`No pude leer el heap: ${JSON.stringify(uso)}`);
  return uso.usedSize;
}

/** Una apertura: los ítems de `lista` (uno por corrida), con el texto de cada una y el heap de antes. Con `conG`, al final la escena G, si el exe la tiene (`textosG`). */
function unaApertura(exe, lista, conG) {
  return conLaApp(exe, puerto, async (pagina) => {
    const textos = [];
    const textosG = [];
    const heap = [];
    const correr = async (item) => {
      heap.push(await heapAntes(pagina));
      await tocarMenu(pagina, item);
      const t0 = Date.now();
      let texto = "";
      while (Date.now() - t0 < LIMITE_CORRIDA_MS) {
        texto = await textoResultado(pagina);
        if (texto.startsWith(`${item} ·`) || texto.startsWith("La prueba falló")) break;
        await esperar(250);
      }
      if (!texto.startsWith(`${item} ·`)) throw new Error(texto || `«${item}» no terminó a tiempo.`);
      await cerrarResultado(pagina);
      await esperar(500);
      return texto;
    };
    for (const item of planApertura(lista, conG && (await tieneItem(pagina, ITEM_G)))) {
      const texto = await correr(item);
      if (item === ITEM_G) {
        if (!traenG([texto])) throw new Error(`La tabla no tiene G:\n${texto}`);
        textosG.push(texto);
        continue;
      }
      if (filasB(texto).size !== 16) throw new Error(`La tabla no tiene B1 a B16:\n${texto}`);
      textos.push(texto);
    }
    return { textos, textosG, heap };
  });
}

const fmt = (v) => (typeof v === "number" ? unDecimal(v) : String(v));

async function main() {
  if (process.platform !== "win32") throw new Error("Solo Windows (WebView2).");
  if (exes.length !== 2) throw new Error("Hace falta --exe=A,B (A = la que se prueba, B = la base).");
  for (const exe of exes) if (!existsSync(exe)) throw new Error(`No existe ${exe}.`);
  if (corridas < 2) throw new Error("Hace falta --corridas=2 o más: la 1.ª es fría y el juicio usa las calientes.");
  if (bloques < 1) throw new Error("Hace falta --bloques=1 o más.");
  const orden = [];
  for (let b = 0; b < bloques; b++) orden.push(0, 1, 1, 0);
  const aperturas = [];
  const inicio = new Date();
  for (const [n, i] of orden.entries()) {
    const t0 = Date.now();
    const r = await unaApertura(exes[i], i === 0 ? plan.A : plan.B, interfaz && i === 0);
    aperturas.push({ exe: i === 0 ? "A" : "B", textos: r.textos, textosG: r.textosG, heap: r.heap, recuperar: r.recuperar, hora: new Date().toLocaleTimeString("es-AR") });
    if (!bandera("json")) {
      console.log(
        `apertura ${n + 1}/${orden.length} · ${i === 0 ? "A" : "B"} · ${Math.round((Date.now() - t0) / 1000)} s` +
          (r.recuperar ? " · (salió «Bornera no se cerró bien»: Esc)" : ""),
      );
    }
    if (opcion("salida")) writeFileSync(opcion("salida"), JSON.stringify({ exes, igualar, plan, inicio, aperturas }, null, 2));
  }
  const de = (quien, frias) => aperturas.filter((a) => a.exe === quien).flatMap((a) => (frias ? a.textos.slice(0, 1) : a.textos.slice(1)));
  const calientes = compararB(de("B", false), de("A", false), ["B15"]);
  const b15 = juzgarB15(de("B", true), de("A", true));
  const frias = compararB(de("B", false), de("A", true));
  const deFrias = { A: de("A", true), B: de("B", true) };
  // T48: igualada, la fría de A es el ítem de B y le pueden faltar las filas
  // propias de A; esas filas salen sin frías (solo informaban).
  const frA = (...ids) => friasCon(deFrias.A, ids);
  // P2 es la misma en todas las corridas de una apertura: la 1.ª que la traiga.
  const p2De = (quien) => aperturas.filter((a) => a.exe === quien).map((a) => a.textos.find((t) => !Number.isNaN(arranqueP2(t))) ?? a.textos[0]);
  const fuera = { A: friasFuera(deFrias.A, de("A", false)), B: friasFuera(deFrias.B, de("B", false)) };
  const f = fase4 ? juzgarF(deFrias.A, de("A", false)) : null;
  const s = fase5 ? juzgarS(frA(...Object.keys(TOPES_S_PC)), de("A", false)) : null;
  const sB = baseFase5 ? juzgarS(deFrias.B, de("B", false), true) : null;
  const regresion = baseFase5 ? noRegresionS(de("B", false), de("A", false)) : null;
  const cierre = s && regresion ? cierreS(s, regresion) : null;
  const s6 = fase6 ? juzgarS6(frA("S6"), de("A", false)) : null;
  const regresionS6 = baseFase6 ? noRegresionS6(de("B", false), de("A", false)) : null;
  const p2 = fase6 ? juzgarP2(p2De("A"), baseFase6 ? p2De("B") : []) : null;
  // P1 (T38): solo si A la trae (desde T38 «Probar la fase 6» la tiene).
  const conP1 = fase6 && de("A", false).length > 0 && de("A", false).every((t) => filasS(t, "P").has("P1"));
  const p1 = conP1 ? juzgarP1(frA("P1"), de("A", false)) : null;
  const regresionP1 = conP1 && baseFase6 ? noRegresionP1(de("B", false), de("A", false)) : null;
  const s7s8 = fase6b ? juzgarS7S8(frA("S7", "S8"), de("A", false)) : null;
  const regresionS7S8 = baseFase6b ? noRegresionS7S8(de("B", false), de("A", false)) : null;
  const candidatas = fase6b ? de("A", false).map(candidatasS8) : null;
  const s9 = interfaz ? juzgarS9(frA("S9"), de("A", false)) : null;
  const regresionS9 = baseInterfaz ? noRegresionS9(de("B", false), de("A", false)) : null;
  // S10 (I2): solo si A la trae.
  const s10 = interfaz && traenS10(de("A", false)) ? juzgarS10(frA("S10"), de("A", false)) : null;
  const regresionS10 = s10 && baseInterfaz && traenS10(de("B", false)) ? noRegresionS10(de("B", false), de("A", false)) : null;
  // S11a y S11b (I4a): solo si A las trae. S11a con la regla de S6; S11b con la de S1, y contra S1 de B (informa).
  const conS11 = interfaz && traenS11(de("A", false));
  const s11a = conS11 ? juzgarS11a(frA("S11a"), de("A", false)) : null;
  const s11b = conS11 ? juzgarS11b(frA("S11b"), de("A", false)) : null;
  const s11bS1 = conS11 ? s11bContraS1(de("B", false), de("A", false)) : null;
  const regresionS11 = conS11 && baseInterfaz && traenS11(de("B", false)) ? noRegresionS11(de("B", false), de("A", false)) : null;
  // S12 (I4b): solo si A la trae. La regla de S6 y S12 ≤ 1,5 × S6 de A, que deciden las dos.
  const conS12 = interfaz && traenS12(de("A", false));
  const s12 = conS12 ? juzgarS12(frA("S12"), de("A", false)) : null;
  const s12S6 = conS12 ? s12ContraS6(de("A", false)) : null;
  const regresionS12 = conS12 && baseInterfaz && traenS12(de("B", false)) ? noRegresionS12(de("B", false), de("A", false)) : null;
  // S13 y S14 (I5b2): solo si A las trae; en B (sin reglas) cuentan 0.
  const s13 = interfaz && traenS13(de("A", false)) ? juzgarS13(frA("S13"), de("A", false)) : null;
  // G (T62): con y sin dibujos en el mismo exe, solo si A la trae: la última de cada apertura o, en un exe de T62 a T69, las calientes.
  const ultimasG = aperturas.flatMap((a) => (a.textosG ?? []).slice(-1));
  const textosG = ultimasG.length > 0 ? ultimasG : de("A", false);
  const g = interfaz && traenG(textosG) ? juzgarG(textosG) : null;
  if (s && !bandera("json")) {
    for (const x of s.filas) console.log(`S ${x.id} ${x.nombre}: tope ${fmt(x.tope)} (máx. ${fmt(x.margen)}) · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${x.pasa ? "pasa" : "NO pasa"} · frías ${x.informan.map(fmt).join(", ")}`);
    const s1 = s.filas.find((x) => x.id === "S1");
    if (s1 && s1.maximo > AVISO_S1_PC_MS) console.log(`AVISO: S1 pasa de ${AVISO_S1_PC_MS} ms en la PC.`);
    const cal = de("A", false);
    console.log("Desglose S1 (mediana): " + ["R4", "netlist", "iniciar", "cuadro"].map((p) => `${p} ${fmt(mediana(cal.map((t) => desgloseS1(t).get(p) ?? NaN)))}`).join(" · "));
    console.log(`Pared S5 (informa): ${fmt(mediana(cal.map(paredS5)))} ms`);
    const cad = cal.map(cadenaS4);
    if (cad.some((c) => !Number.isNaN(c.gesto))) {
      console.log(`S4 cadena de 100 (informa, no frena): cuadro máx. mediana ${fmt(mediana(cad.map((c) => c.cuadro)))} · gesto máx. mediana ${fmt(mediana(cad.map((c) => c.gesto)))} ms`);
    }
    if (sB) for (const x of sB.filas) console.log(`S de B ${x.id} ${x.nombre} (informa): mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)}`);
    if (regresion) {
      for (const x of regresion.filas) {
        const juicio = x.informa ? "informa (R-A)" : x.pasa ? "pasa" : "NO pasa";
        console.log(`No regresión ${x.id} ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${juicio}`);
      }
      console.log(`Cierre de S (ajuste 1 de T32): ${cierre}`);
    }
  }
  if (s6 && !bandera("json")) {
    for (const x of s6.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`S6 ${x.nombre} (ajuste 1 de T37): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    const cal = de("A", false);
    console.log("Desglose S6 (mediana): " + ["R4", "netlist", "iniciar", "cuadro"].map((p) => `${p} ${fmt(mediana(cal.map((t) => desgloseS6(t).get(p) ?? NaN)))}`).join(" · "));
    if (regresionS6) for (const x of regresionS6.filas) console.log(`No regresión S6 ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S6: no aplica (la base corre «Probar la fase 5», sin S6).");
    if (p1) {
      for (const x of p1.filas) {
        const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
        console.log(`P1 ${x.nombre} (ajuste 4 de T38, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
      }
      if (regresionP1) for (const x of regresionP1.filas) console.log(`No regresión P1 ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
      else console.log("No regresión P1: sin base (B no tiene P1).");
    } else console.log("P1: A no la trae (antes de T38).");
    if (p2) {
      const juicio = p2.juzga ? (p2.pasa ? "pasa" : "NO pasa") : "informa (la base no tiene la marca)";
      console.log(`P2 (una por apertura, ms): A ${p2.a.map(fmt).join(", ")} · mediana ${fmt(p2.medianaA)}` + (p2.juzga ? ` · B mediana ${fmt(p2.medianaB)} · límite ${fmt(p2.limite)}` : "") + ` · ${juicio}`);
    }
    console.log("B2 por mediana (a mano, docs/plan-T37.md): B2 1.º decide; si B2 2.º sale «sube», se anota «informa» y no cuenta.");
  }
  if (s7s8 && !bandera("json")) {
    for (const x of s7s8.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`${x.id} ${x.nombre} (T47, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    if (regresionS7S8) for (const x of regresionS7S8.filas) console.log(`No regresión ${x.id} ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S7 y S8: no aplica (la base corre «Probar la fase 6», sin S7 ni S8).");
    const c = [...new Set(candidatas.map((x) => (x ? `${x.candidatas} candidatas / ${x.recalculos} recálculos` : "sin nota")))];
    console.log(`S8, disparo por corto (informa): ${c.join(" · ")}`);
  }
  if (s9 && !bandera("json")) {
    for (const x of s9.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`S9 ${x.nombre} (I1b, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    if (regresionS9) for (const x of regresionS9.filas) console.log(`No regresión S9 ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S9: sin base (B corre «Probar la fase 6b», sin S9).");
  }
  if (s10 && !bandera("json")) {
    for (const x of s10.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`S10 ${x.nombre} (I2, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    if (regresionS10) for (const x of regresionS10.filas) console.log(`No regresión S10 ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S10: sin base (B no tiene S10).");
  } else if (interfaz && !bandera("json")) console.log("S10: A no la trae (antes de I2).");
  if (s11a && s11b && !bandera("json")) {
    for (const x of s11a.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`S11a ${x.nombre} (I4a, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    for (const x of s11b.filas) {
      console.log(`S11b ${x.nombre} (I4a, regla de S1): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${x.pasa ? "pasa" : "NO pasa"} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    if (s11bS1) console.log(`S11b de A contra S1 de B (informa, medianas): S1 de B ${fmt(s11bS1.s1B)} · S11b de A ${fmt(s11bS1.s11bA)}`);
    if (regresionS11) for (const x of regresionS11.filas) console.log(`No regresión ${x.id} ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S11: sin base (B no tiene S11).");
  } else if (interfaz && !bandera("json")) console.log("S11: A no la trae (antes de I4a).");
  if (s12 && s12S6 && !bandera("json")) {
    for (const x of s12.filas) {
      const juicio = x.estado === "repetir" ? `REPETIR el ABBA una vez (pico aislado: ${x.sobreMargen.map(fmt).join(", ")})` : x.estado === "pasa" ? "pasa" : "NO pasa";
      console.log(`S12 ${x.nombre} (I4b, regla de S6): tope ${fmt(x.tope)} (mediana) · máx. ≤ ${fmt(x.margen)} aparte · mediana ${fmt(x.mediana)} · máx. ${fmt(x.maximo)} · ${juicio} · calientes ${x.deciden.map(fmt).join(", ")} · frías ${x.informan.map(fmt).join(", ")}`);
    }
    console.log(`S12 ≤ 1,5 × S6 de A (I4b, medianas): S6 ${fmt(s12S6.s6)} · S12 ${fmt(s12S6.s12)} · límite ${fmt(s12S6.limite)} · ${s12S6.pasa ? "pasa" : "NO pasa"}`);
    const cal = de("A", false);
    console.log("Desglose S12 (mediana): " + ["R4", "netlist", "iniciar", "cuadro"].map((p) => `${p} ${fmt(mediana(cal.map((t) => desgloseS1(t, "S12").get(p) ?? NaN)))}`).join(" · "));
    if (regresionS12) for (const x of regresionS12.filas) console.log(`No regresión S12 ${x.nombre}: B ${fmt(x.base)} · A ${fmt(x.head)} · límite ${fmt(x.limite)} · ${x.pasa ? "pasa" : "NO pasa"}`);
    else console.log("No regresión S12: sin base (B no tiene S12).");
  } else if (interfaz && !bandera("json")) console.log("S12: A no la trae (antes de I4b).");
  if (s13 && !bandera("json")) {
    const r = s13.reglas;
    const e = s13.estado;
    const base = traenS13(de("B", false)) ? "B también la trae" : "B sin reglas = 0";
    console.log(`S13 reglas por cuadro (I5b2): tope ${fmt(r.tope)} ms (mediana) · mediana ${fmt(r.mediana)} · máx. ${fmt(r.maximo)} (informa) · ${r.pasa ? "pasa" : "NO pasa"} · calientes ${r.deciden.map(fmt).join(", ")} · frías ${r.informan.map(fmt).join(", ")} · ${base}`);
    console.log(`S14 barra de estado por cuadro (I5b2): máx. ≤ ${e.tope} · máx. ${e.maximo} · ${e.pasa ? "pasa" : "NO pasa"} · calientes ${e.deciden.join(", ")} · frías ${e.informan.join(", ")}`);
  } else if (interfaz && !bandera("json")) console.log("S13 y S14: A no las trae (antes de I5b2).");
  if (g && !bandera("json")) {
    for (const x of g.filas) console.log(`${x.id} (T62, medianas de A): con ${fmt(x.con)} · sin ${fmt(x.sin)} · diferencia ${fmt(x.diferencia)} ≤ ${fmt(x.limite)}${x.tope === null ? "" : ` · tope ${fmt(x.tope)}`} · ${x.pasa ? "pasa" : "NO pasa"}`);
    console.log(`G4, netlist con y sin dibujos: ${g.netlist ? "idéntica" : "DISTINTA"}`);
  }
  if (bandera("json")) {
    console.log(JSON.stringify({ exes, items, igualar, plan, heap: resumenHeap(aperturas), inicio, calientes, b15, frias, fuera, f, s, sB, regresion, cierre, s6, regresionS6, p1, regresionP1, p2, s7s8, regresionS7S8, candidatas, s9, regresionS9, s10, regresionS10, s11a, s11b, s11bS1, regresionS11, s12, s12S6, regresionS12, s13, g, aperturas }, null, 2));
    return;
  }
  console.log(`\nA = ${exes[0]}\nB = ${exes[1]}`);
  console.log(`Motor: ${aperturas[0].textos[0].split("\n")[0].split(" · ")[3]}`);
  console.log(`${bloques} bloques ABBA, ${corridas} corridas por apertura (la 1.ª fría). Mediana de ${de("A", false).length} calientes por exe.`);
  console.log(
    igualar
      ? `Carga previa igualada (T48): la fría corre «${plan.A[0]}» en A y en B; GC forzada antes de cada corrida.`
      : "Sin igualar (--sin-igualar, como antes de T48): cada exe corre su ítem en todas, sin GC forzada.",
  );
  console.log(`Heap usado antes de cada corrida (MB, ${igualar ? "tras la GC" : "sin GC"}; mediana, rango):`);
  for (const h of resumenHeap(aperturas)) console.log(`  ${h.exe} corrida ${h.corrida}: ${fmt(h.mediana)} (${fmt(h.min)}–${fmt(h.max)})`);
  console.log("");
  console.log("| # | Métrica | B (base) | A (HEAD) | Juicio | A fría (informa) |");
  console.log("|---|---|---|---|---|---|");
  for (const [k, f] of calientes.filas.entries()) {
    const fr = frias.filas[k];
    console.log(`| ${f.id} | ${f.nombre} | ${fmt(f.base)} | ${fmt(f.head)} | ${f.juicio ?? "se informa"} | ${fmt(fr.head)} |`);
  }
  console.log(`\nCalientes: ${calientes.pasa ? "pasa (nada sube)" : "NO pasa: " + calientes.filas.filter((f) => f.juicio === "sube" || f.juicio === "distinto").map((f) => `${f.id} ${f.nombre}`).join(", ")}`);
  for (const f of b15.filas) console.log(`B15 ${f.nombre}, deciden las frías: B ${fmt(f.base)} · A ${fmt(f.head)} · ${f.juicio} · ${f.juicio === "sube" ? "NO pasa" : "pasa"}`);
  // El rango de las calientes de cada exe, para ver el ruido.
  const rango = (quien, id, k) => {
    const v = de(quien, false).map((t) => metricas(filasB(t).get(id))[k].valor);
    return typeof v[0] === "number" ? `${fmt(Math.min(...v))}–${fmt(Math.max(...v))} (med. ${fmt(mediana(v))})` : v.join(" ");
  };
  console.log("\nRango de las calientes (B | A):");
  let previo = null;
  let k = 0;
  for (const f of calientes.filas) {
    k = f.id === previo ? k + 1 : 0;
    previo = f.id;
    if (f.juicio === null && !(f.id === "B15" && f.tipo !== "info")) continue;
    console.log(`  ${f.id} ${f.nombre}: ${rango("B", f.id, k)} | ${rango("A", f.id, k)}`);
  }
  // Frías con la regla de C4 (informan; seguimiento de B1 y B3 máx. en C1).
  for (const quien of ["B", "A"]) {
    const n = fuera[quien].reduce((s, x) => s + x.fuera.length, 0);
    console.log(`\nFrías de ${quien} fuera del rango de sus calientes (+1 ms): ${n}`);
    for (const x of fuera[quien]) console.log(`  ${x.id} ${x.nombre}: ${x.fuera.map(fmt).join(", ")} (calientes ${fmt(x.min)}–${fmt(x.max)})`);
  }
  if (!f) return;
  console.log("\nF en la PC (A, criterio de C1; máximos en ms):");
  for (const x of f.filas) {
    const cuales = x.id === "F1" ? "calientes" : "todas";
    console.log(`  ${x.id} ≤ ${x.tope} (${cuales}): ${x.pasa ? "pasa" : "NO pasa"} · ${x.deciden.map(fmt).join(", ")}` + (x.informan.length ? ` · frías (informan): ${x.informan.map(fmt).join(", ")}` : ""));
  }
  const medianasF = (id) => mediana(de("A", false).map((t) => filasF(t).get(id)?.mediana ?? NaN));
  console.log(`  Medianas de las calientes: F1 ${fmt(medianasF("F1"))} · F2 ${fmt(medianasF("F2"))} · F3 ${fmt(medianasF("F3"))}`);
  // K de la PC (C1 solo los anota; el factor sale en C4).
  const porK = new Map();
  for (const t of de("A", false)) for (const [id, v] of valoresK(t)) porK.set(id, [...(porK.get(id) ?? []), v]);
  console.log("\nValores K de A (mediana de las calientes):");
  for (const [id, vs] of porK) console.log(`  ${id} ${vs[0].grupo}: ${fmt(mediana(vs.map((v) => v.valor)))}`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exitCode = 1;
});
