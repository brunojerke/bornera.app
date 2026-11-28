// T41 (fase 6b): rótulos de bornes de los 6 de la 0.1.6, en la app real a 1024×600.
//  1. Se colocan TM 1P, 2P, 3P y 4P, guardamotor y motor trifásico (derechos) y
//     una TM 3P y un motor girados 90° y espejados; sin avisos.
//  2. En Editar, lo que se dibuja (`RendererCanvas.texto`, en grilla): el «1»
//     de las TM y el guardamotor entra 0,3 desde el borne (y −1,7, a la
//     derecha); la W del motor, a la derecha de su borne. Girados, igual.
//  3. F5: en Simular (protecciones accionadas) los nombres quedan en el mismo
//     lugar y no hay detención. F5 vuelve a Editar.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { esperar } from "./cdp.mjs";

export const nombre = "T41: rótulos de los 6 de la 0.1.6";

const F5 = ["F5", "F5", 116];

/** Los 6, derechos, en (x, y), y los dos girados; al final, la x del primer polo (borne 1). */
const COLOCADOS = [
  ["proteccion.termomagnetica_unipolar", -14, 0, "Q1", 0, false, 0],
  ["proteccion.termomagnetica_bipolar", -9, 0, "Q2", 0, false, -1],
  ["proteccion.termomagnetica_tripolar", -2, 0, "Q3", 0, false, -2],
  ["proteccion.termomagnetica_tetrapolar", 7, 0, "Q4", 0, false, -3],
  ["proteccion.guardamotor", 18, 0, "Q5", 0, false, -2],
  ["motor.trifasico", 28, 0, "M1", 0, false, -2],
  ["proteccion.termomagnetica_tripolar", -2, 12, "Q6", 90, true, -2],
  ["motor.trifasico", 12, 12, "M2", 90, true, -2],
];

const cerca = (a, b) => Math.abs(a - b) < 1e-6;

export default async function (p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const modo = () => p.evaluar(`document.querySelector(".modo button.simular").getAttribute("aria-pressed") === "true" ? "simular" : "editar"`);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);

  // ── 1. Colocar ──
  const ids = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    return ${JSON.stringify(COLOCADOS)}.map(([tipo, x, y, etiqueta, rot, espejado]) => {
      const k = c.colocar(ed.documento, { tipo, x, y, rot, espejado, etiqueta, params: {} }); ed.ejecutar(k); return k.id; }); })()`);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);
  const cuenta = await p.evaluar("JSON.stringify([bornera.editor.documento.hojas[0].componentes.length, bornera.editor.avisos.cuenta.errores])");
  comprobar("los 8 colocados, sin errores", cuenta === JSON.stringify([8, 0]), cuenta);

  // Anota los nombres de bornes que se dibujan: «texto» del renderer, en grilla.
  await p.evaluar(`(async () => { const { RendererCanvas } = await import("/src/render/canvas2d.ts");
    const P = RendererCanvas.prototype; if (!P.__textoOriginal) P.__textoOriginal = P.texto;
    window.__textos = [];
    P.texto = function (x, y, t, alto, al) { if (window.__textos.length < 20000) window.__textos.push([x, y, t, alto, al ?? "izquierda"]); return P.__textoOriginal.call(this, x, y, t, alto, al); }; })()`);

  /** Vacía lo anotado, redibuja todo y devuelve lo que se dibujó. */
  const dibujados = async () => {
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
      ed.vista.camara.zoom = 0.75; ed.vista.camara.centrar(7, 6, cv.clientWidth, cv.clientHeight); window.__textos = []; ed.vista.invalidarContenido(); })()`);
    await esperar(60);
    await reposo();
    return p.evaluar("window.__textos");
  };
  /** ¿Se dibujó `t` en (x, y) con esa alineación (alto de borne)? */
  const hay = (textos, x, y, t, al) => textos.some(([tx, ty, tt, alto, ta]) => tt === t && cerca(alto, 0.7) && cerca(tx, x) && cerca(ty, y) && ta === al);

  const revisar = async (cuando) => {
    const textos = await dibujados();
    for (const [tipo, x, y, , rot, , x1] of COLOCADOS) {
      if (rot !== 0) continue;
      if (tipo.startsWith("proteccion.")) comprobar(`${cuando}: el «1» de ${tipo} entra 0,3 (derecha, y −1,7)`, hay(textos, x + x1 + 0.25, y - 1.7, "1", "izquierda"));
      else {
        comprobar(`${cuando}: la W de ${tipo} va a la derecha de su borne`, hay(textos, x + 2.25, y - 1.5, "W", "izquierda"));
        comprobar(`${cuando}: la U sigue a la izquierda`, hay(textos, x - 2.25, y - 1.5, "U", "derecha"));
      }
    }
    // Girados 90° y espejados: el borne 1 de la TM 3P (−2, −2) → espejado (2, −2) → 90° (2, 2), sale a la derecha;
    // el nombre entra 0,3 (x 1,7) y su lado («derecha», espejado izquierda, girado arriba) lo pone arriba (y − 0,6).
    comprobar(`${cuando}: girada y espejada, el «1» de la TM 3P entra 0,3 y va arriba`, hay(textos, -2 + 1.7, 12 + 2 - 0.6, "1", "centro"));
    // La W del motor (2, −2) → (−2, −2) → (2, −2), sale a la derecha; entra 0,5 y su lado («derecha» → izquierda → arriba).
    comprobar(`${cuando}: girado y espejado, la W del motor va arriba de su conexión`, hay(textos, 12 + 1.5, 12 - 2 - 0.6, "W", "centro"));
  };

  // ── 2. Editar ──
  await revisar("Editar");
  await p.captura("t41-editar");

  // ── 3. Simular ──
  await tecla(F5);
  await esperar(80);
  await reposo();
  const detenida = await p.evaluar("bornera.simulacion()?.sim?.detenida ?? null");
  comprobar("F5 entra a Simular sin detención", (await modo()) === "simular" && detenida === null, JSON.stringify(detenida));
  await revisar("Simular");
  await p.captura("t41-simular");
  await tecla(F5);
  await esperar(80);
  comprobar("F5 vuelve a Editar", (await modo()) === "editar");

  // Deja el renderer como estaba y la hoja vacía.
  await p.evaluar(`(async () => { const { RendererCanvas } = await import("/src/render/canvas2d.ts"); const P = RendererCanvas.prototype;
    if (P.__textoOriginal) { P.texto = P.__textoOriginal; delete P.__textoOriginal; } delete window.__textos;
    const { Borrar } = await import("/src/core/model/comandos.ts"); bornera.editor.ejecutar(new Borrar(${JSON.stringify(ids)})); })()`);
  comprobar("la hoja queda vacía", (await p.evaluar("bornera.editor.documento.hojas[0].componentes.length")) === 0 && ids.length === 8);
}
