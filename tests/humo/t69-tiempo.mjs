// T69: el tiempo del KT en el lienzo, en la app real a 1024×600 (docs/plan-T69.md).
//  1. Un KT de cada tipo en los 4 giros, en los dos temas, al 100 y al 31 %:
//     «2,5 s» se ve en su lugar.
//  2. Cambiar el tiempo en Propiedades, deshacer y rehacer: cambia ese KT y
//     ningún otro; deshecho, la imagen es la de antes.
//  3. Simular: en reposo igual que en Editar; contando, solo la cuenta (con
//     KT1 de 3 s, «3 s» de la cuenta da la misma imagen que «3 s» del tiempo:
//     dos textos encimados darían otra); al vencer y al salir, vuelve.
//  4. Quieto en Editar, en reposo y en Pausa contando: 0 cuadros y sin turno.
// Con `-- --capturas=CARPETA` guarda las capturas.

import { CTRL, esperar } from "./cdp.mjs";
import { aRgb } from "./color.mjs";

export const nombre = "T69: tiempo del KT en el lienzo";

const F5 = ["F5", "F5", 116];
const F6 = ["F6", "F6", 117];
const ENTER = ["Enter", "Enter", 13];
const Z = ["z", "KeyZ", 90];
const Y = ["y", "KeyY", 89];
const CAMPO = "#prop-tiempo";

export default async function (p, comprobar) {
  try {
    await probar(p, comprobar);
  } finally {
    await p.tema("oscuro").catch(() => undefined);
  }
}

async function probar(p, comprobar) {
  const tecla = ([key, code, vk], mods = 0) => p.tecla(key, code, vk, mods);
  const reposo = () =>
    p.evaluar(`new Promise((listo) => { let quietos = 0; const f = () => {
      quietos = bornera.activo().vista.enReposo ? quietos + 1 : 0;
      if (quietos >= 3) listo(true); else requestAnimationFrame(f); }; requestAnimationFrame(f); })`);
  const ver = async (x, y, zoom) => {
    await p.evaluar(`(() => { const ed = bornera.activo(), cv = document.querySelector("canvas[aria-label^=Lienzo]");
      ed.vista.camara.zoom = ${zoom}; ed.vista.camara.centrar(${x}, ${y}, cv.clientWidth, cv.clientHeight); ed.vista.invalidar(); })()`);
    await esperar(200); // la espera del zoom, para que quede nítido
    await reposo();
  };
  const token = (n) => p.evaluar(`getComputedStyle(document.documentElement).getPropertyValue("${n}").trim()`);
  /** Píxeles con más tinta del símbolo que fondo en el renglón del tiempo de `id` (`letras` de ancho), y la suma de la imagen. */
  const renglon = async (id, letras) => {
    const [s, f] = [aRgb(await token("--simbolo")), aRgb(await token("--lienzo"))];
    return p.evaluar(`(async () => { const { posicionCuenta } = await import("/src/render/simbolo.ts");
      const ed = bornera.activo(), c = ed.escena.obtener("${id}"), q = posicionCuenta(c.def, c), cam = ed.vista.camara, k = cam.escala * devicePixelRatio, w = ${letras} * 0.55;
      const x = c.x + q.x - (q.alineacion === "derecha" ? w : w / 2), y = c.y + q.y - 0.5;
      const cv = document.querySelector("canvas[aria-label^=Lienzo]"), d = cv.getContext("2d").getImageData(Math.round((x - cam.x) * k), Math.round((y - cam.y) * k), Math.round(w * k), Math.round(k)).data;
      const [s, f] = ${JSON.stringify([s, f])}; let n = 0, suma = 0;
      const lejos = (i, z) => Math.abs(d[i] - z[0]) + Math.abs(d[i + 1] - z[1]) + Math.abs(d[i + 2] - z[2]);
      for (let i = 0; i < d.length; i += 4) { if (lejos(i, s) < lejos(i, f)) n++; suma = (Math.imul(suma, 31) + d[i] * 65536 + d[i + 1] * 256 + d[i + 2]) | 0; }
      return { n, suma }; })()`);
  };
  /** Cuadros dibujados en `ms` y si quedó un turno de la cuenta. */
  const quieto = (ms) =>
    p.evaluar(`(async () => { const ed = bornera.activo(), c = ed.vista.capas, antes = c.dibujar; let n = 0; c.dibujar = function (...a) { n++; return antes.apply(this, a); };
      await new Promise((r) => setTimeout(r, ${ms})); delete c.dibujar; return [n, ed.refrescandoCuenta]; })()`);

  const ids = await p.evaluar(`(() => { const { editor: ed, comandos: c } = bornera;
    const poner = (tipo, x, y, etiqueta, params = {}, rot = 0) => { const k = c.colocar(ed.documento, { tipo, x, y, rot, espejado: false, etiqueta, params }); ed.ejecutar(k); return k.id; };
    const b = ([comp, borne]) => ({ tipo: "borne", comp, borne });
    const tender = (a, z, codos = []) => ed.ejecutar(c.cablear(ed.documento, { desde: b(a), hasta: b(z), codos }));
    const l = poner("fuente.fase", 0, -8, "L"); const s = poner("pulsador.na", 0, -2, "S1");
    const t = poner("kt.bobina_conexion", 0, 6, "KT1", { tiempo: "3" }); const n = poner("fuente.neutro", 0, 12, "N", {}, 180);
    tender([l, "L"], [s, "13"]); tender([s, "14"], [t, "A1"]); tender([t, "A2"], [n, "N"]);
    const giros = [];
    ["conexion", "desconexion"].forEach((tipo, i) => [0, 90, 180, 270].forEach((rot, j) => giros.push([tipo, rot, poner("kt.bobina_" + tipo, 12 + j * 9, i * 10, "KT" + (2 + i * 4 + j), { tiempo: "2.5" }, rot)])));
    return { s, t, giros }; })()`);
  await p.esperarA("!bornera.editor.avisos.enReposoR11", 5000);

  // ── 1. Los dos tipos, los 4 giros, los dos temas, 100 y 31 % ──
  for (const tema of ["oscuro", "claro"]) {
    await p.tema(tema);
    for (const zoom of [1, 0.31]) {
      await ver(25, 5, zoom);
      const malos = [];
      for (const [tipo, rot, id] of ids.giros) {
        const { n } = await renglon(id, 5);
        // «2,5 s»: al 100 %, más de 30 píxeles de letra; al 31 % (letra de 6 px), más de 4.
        if (n <= (zoom === 1 ? 30 : 4)) malos.push([tipo, rot, n]);
      }
      comprobar(`${tema}, ${zoom * 100} %: «2,5 s» se ve en los dos tipos y los 4 giros`, malos.length === 0, JSON.stringify(malos));
      await p.captura(`${tema}-${zoom * 100}`);
    }
  }
  await p.tema("oscuro");
  await ver(6, 3, 1);

  // ── 2. Propiedades, deshacer y rehacer ──
  const otro = ids.giros[0][2];
  const antes = [await renglon(ids.t, 9), await renglon(otro, 9)];
  await p.evaluar(`bornera.editor.seleccionarIds(["${ids.t}"])`);
  await p.esperarA(`!!document.querySelector("${CAMPO}")`, 5000);
  const caja = await p.caja(CAMPO);
  await p.clic({ x: caja.cx, y: caja.cy });
  await p.evaluar(`document.querySelector("${CAMPO}").select()`);
  await p.cdp("Input.insertText", { text: "3599,999" });
  await tecla(ENTER);
  const texto = () => p.evaluar(`bornera.activo().escena.obtener("${ids.t}").tiempo`);
  const imagen = async (id = ids.t) => {
    await p.evaluar(`(document.activeElement?.blur(), bornera.editor.seleccionarIds([]))`);
    await ver(6, 3, 1); // el panel se cierra: el lienzo cambia de tamaño
    return renglon(id, 9);
  };
  const cambiado = await imagen();
  comprobar("Propiedades: «3599,999 s» en el lienzo, y el otro KT igual", (await texto()) === "3599,999 s" && cambiado.n > antes[0].n && (await renglon(otro, 9)).suma === antes[1].suma, JSON.stringify([await texto(), antes, cambiado]));
  await p.captura("largo");
  await tecla(Z, CTRL);
  const deshecho = await imagen();
  comprobar("deshacer: «3 s», la misma imagen de antes", (await texto()) === "3 s" && deshecho.suma === antes[0].suma, JSON.stringify([await texto(), deshecho]));
  await tecla(Y, CTRL);
  comprobar("rehacer: «3599,999 s» otra vez", (await imagen()).suma === cambiado.suma && (await texto()) === "3599,999 s", await texto());
  await tecla(Z, CTRL);
  await imagen();
  comprobar("quieto en Editar 1 s: 0 cuadros y sin turno", JSON.stringify(await quieto(1000)) === "[0,false]");

  // ── 3 y 4. Simular ──
  await tecla(F5);
  await esperar(100);
  comprobar("en reposo: «3 s», como en Editar", (await imagen()).suma === antes[0].suma);
  comprobar("quieto en reposo 1 s: 0 cuadros y sin turno", JSON.stringify(await quieto(1000)) === "[0,false]");
  await p.evaluar(`bornera.activo().presionarPulsador("${ids.s}", true)`);
  await reposo();
  const cuenta = [await renglon(ids.t, 9), await p.evaluar(`bornera.activo().textosCuenta().map((c) => c.texto).join()`), await p.evaluar(`bornera.activo().escena.obtener("${ids.t}").cuenta === true`)];
  comprobar("empieza a contar: «3 s» de la cuenta, sola (la misma imagen, no dos encimadas)", cuenta[0].suma === antes[0].suma && cuenta[1] === "3 s" && cuenta[2], JSON.stringify([antes[0], cuenta]));
  await p.esperarA(`bornera.activo().textosCuenta()[0]?.texto === "2 s"`, 3000);
  await tecla(F6);
  await reposo();
  const dos = await renglon(ids.t, 9);
  comprobar("«2 s»: sin «3 s» debajo", dos.n > 10 && dos.n < antes[0].n * 1.5 && dos.suma !== antes[0].suma, JSON.stringify([antes[0], dos]));
  await p.captura("cuenta");
  comprobar("Pausa contando 1 s: 0 cuadros y sin turno", JSON.stringify(await quieto(1000)) === "[0,false]");
  await tecla(F6);
  await p.esperarA("bornera.activo().textosCuenta().length === 0", 5000);
  await reposo();
  comprobar("al vencer vuelve «3 s»", (await renglon(ids.t, 9)).suma === antes[0].suma);
  await tecla(F5);
  await esperar(100);
  comprobar("al salir, «3 s»", (await imagen()).suma === antes[0].suma);
}
