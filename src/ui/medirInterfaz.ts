// S9 de «Probar la fase Interfaz» (I1b; docs/plan-I1b.md §4): un Paso en la
// cadena de 100 de la escena de mando 2000, con dibujo al 31 % y la cámara en
// la cadena, como S4. No toca la hoja.
//
// En Pausa y con el pulsador apretado, cada Paso mueve un relé y el siguiente
// queda esperando (con su contorno). Primero una vuelta entera sin medir;
// después se suelta, se vuelve a apretar y se miden los primeros Pasos.

//
// S10 (I2; docs/plan-I2.md §7): el parpadeo de un disparo en la escena de S6.
//
// S11a y S11b (I4a; docs/plan-I4a.md §2.7): cambiar a una hoja de 2000 +
// cables, la primera vez y al volver, como lo hacen las pestañas.
//
// S12 (I4b; docs/plan-I4b.md §8): entrar a Simular con la escena de S6 en 4
// hojas, como S6 (`medirEntrada`): una sola simulación de todas las hojas, y
// se dibuja la 1.ª.

import { hojasUnidas, type Documento } from "../core/model/documento";
import { documentoBancoCables } from "../editor/banco";
import { bancoMando } from "../editor/bancoMando";
import { bancoPotencia, potenciaEnHojas } from "../editor/bancoPotencia";
import { DocumentoAbierto } from "../editor/documentoAbierto";
import { Editor, type DestinoVista } from "../editor/editor";
import { Camara } from "../render/camara";
import { Capas } from "../render/capas";
import { PASO_PARPADEO_MS, PASOS_PARPADEO, RelojSimulado } from "../editor/parpadeo";
import type { MuestraS4 } from "./fase5";
import { DISPAROS_S10, PASOS_S9, VUELTAS_S11, VUELTAS_S12, type EscenaS9, type MuestrasS10, type MuestrasS11, type MuestrasS12 } from "./faseInterfaz";
import { cajaBobinas, esperarR11, lienzoAl31, medirEntrada } from "./medirMando";

const respirar = () => new Promise((r) => setTimeout(r, 0));

/** Da un Paso; falla si no había bobinas esperando. */
function darPaso(ed: Editor): void {
  if (!ed.pasoSimulacion()) throw new Error("S9: un Paso no movió nada.");
}

/** S9: `pasos` Pasos medidos en la cadena, después de la vuelta de calentamiento. */
export async function medirS9(ancho: number, alto: number, pasos: number = PASOS_S9): Promise<{ s9: MuestraS4[]; escena: EscenaS9 }> {
  const banco = bancoMando();
  const hoja = banco.doc.hojas[0]!;
  const ed = new Editor(banco.doc);
  await esperarR11(ed);
  const { hastaNitido } = lienzoAl31(ed, ancho, alto, cajaBobinas(ed, banco.cadena.bobinas));
  hastaNitido("S9 (Editar)");
  const errores = ed.entrarSimulacion(undefined, { pausada: true });
  if (errores) throw new Error(`La escena de mando no entra a Simular: ${errores.map((a) => a.regla).join(", ")}.`);
  // Las marchas con un NC en serie pueden esperar al entrar: a Play y otra vez a Pausa, sin nada esperando.
  ed.reanudarSimulacion();
  ed.pausarSimulacion();
  hastaNitido("S9 (entrar)");

  // La vuelta de calentamiento: la cadena entera, un Paso por relé.
  ed.presionarPulsador(banco.cadena.pulsador);
  for (let i = 0; i < banco.cadena.bobinas.length; i++) {
    if (i % 10 === 0) await respirar();
    darPaso(ed);
    hastaNitido("S9 (calentamiento)");
  }
  if (ed.simulacion!.pendiente) throw new Error("S9: la cadena no terminó en un Paso por relé.");
  // La cadena al reposo, y otra vez apretada.
  ed.soltarSimulacion();
  ed.reanudarSimulacion();
  ed.pausarSimulacion();
  ed.presionarPulsador(banco.cadena.pulsador);
  hastaNitido("S9 (reposo)");

  const s9: MuestraS4[] = [];
  for (let i = 0; i < pasos; i++) {
    await respirar();
    const t0 = performance.now();
    darPaso(ed);
    const { maximo, cuadros } = hastaNitido("S9");
    s9.push({ cuadro: maximo, gesto: performance.now() - t0, cuadros });
  }
  ed.salirSimulacion();
  return { s9, escena: { componentes: hoja.componentes.length, cables: hoja.cables.length, cadena: banco.cadena.bobinas.length } };
}

/**
 * S10: en la escena de S6 (potencia 2000, al 31 %), dispara el F2 de la 1.ª
 * inversión con su motor girando y se miden los 6 cuadros de su parpadeo, con
 * el reloj simulado. Falla si hay otra cantidad de pedidos, si un redibujo
 * lleva más de un cuadro o si queda algo después de 0,6 s.
 */
export async function medirS10(ancho: number, alto: number, disparos: number = DISPAROS_S10): Promise<MuestrasS10> {
  const banco = bancoPotencia();
  const hoja = banco.doc.hojas[0]!;
  const ed = new Editor(banco.doc);
  await esperarR11(ed);
  const f2 = hoja.componentes.find((c) => c.tipo === "proteccion.termico")!;
  const { capas, hastaNitido, soltar } = lienzoAl31(ed, ancho, alto, { x: f2.x, y: f2.y, ancho: 0, alto: 0 });
  capas.dinamico = ed.dibujarDinamico;
  let pedidos = 0;
  ed.vista = { ...ed.vista!, invalidar: () => void pedidos++ };
  const reloj = new RelojSimulado();
  ed.relojParpadeo = reloj;
  hastaNitido("S10 (Editar)");
  const errores = ed.entrarSimulacion();
  if (errores) throw new Error(`La escena de potencia no entra a Simular: ${errores.map((a) => a.regla).join(", ")}.`);
  ed.presionarPulsador(banco.inversiones[0]!.s1);
  ed.soltarSimulacion();
  hastaNitido("S10 (entrar)");

  const m: MuestrasS10 = { cuadros: [], clics: [], componentes: hoja.componentes.length, cables: hoja.cables.length };
  for (let i = 0; i <= disparos; i++) {
    await respirar();
    if (!ed.tocarProteccion(f2.id) || !ed.parpadeando) throw new Error("S10: F2 no disparó.");
    const clic = hastaNitido("S10 (clic)").maximo;
    if (i > 0) m.clics.push(clic);
    pedidos = 0;
    for (let k = 1; k <= PASOS_PARPADEO; k++) {
      await respirar();
      reloj.avanzar(PASO_PARPADEO_MS);
      if (pedidos !== k) throw new Error(`S10: ${pedidos} redibujos en vez de ${k}.`);
      if (ed.contornoDisparo(f2.id) !== (k % 2 === 0)) throw new Error("S10: el contorno no parpadeó.");
      const { maximo, cuadros } = hastaNitido("S10");
      if (cuadros !== 1) throw new Error(`S10: un redibujo llevó ${cuadros} cuadros.`);
      if (i > 0) m.cuadros.push(maximo);
    }
    reloj.avanzar(10_000);
    if (pedidos !== PASOS_PARPADEO || reloj.pendientes !== 0) throw new Error("S10: quedó algo por dibujar después del parpadeo.");
    ed.tocarProteccion(f2.id); // se rearma
    hastaNitido("S10 (rearmar)");
  }
  // Al terminar no queda nada vivo para lo que se mida después (I2, plan §13):
  // el parpadeo cortado, 0 relojes y 0 cuadros pendientes, y la escena y los
  // mosaicos sueltos.
  ed.desconectar();
  if (ed.parpadeando || reloj.pendientes !== 0) throw new Error("S10: quedó el parpadeo vivo al terminar.");
  hastaNitido("S10 (fin)"); // hasta que no quede ningún cuadro pendiente (falla si no llega)
  soltar();
  return m;
}

/** Cuadros como máximo hasta nítido en S11 (como en medirMando). */
const CUADROS_MAX_S11 = 500;

/**
 * S11a y S11b: un documento de 2 hojas (la 1.ª vacía, la 2.ª el banco de
 * 2000 + cables) en un lienzo fuera de pantalla, con lo que hace el Lienzo al
 * cambiar de hoja (I4a): la escena de la hoja nueva, sus capas invalidadas y
 * su cámara (encuadrada la primera vez; la guardada al volver).
 *
 * S11a es la primera visita, desde `elegir` hasta nítido: arma su editor
 * (D13: uno por hoja visitada). S11b es volver a ella desde la 1.ª. Entre una
 * y otra, R11 en reposo termina (no se mide). Cada vuelta, con un documento
 * abierto nuevo; la primera no se mide.
 */
export async function medirS11(ancho: number, alto: number, vueltas: number = VUELTAS_S11): Promise<MuestrasS11> {
  const plantilla = documentoBancoCables(2000);
  plantilla.hojas.unshift({ nombre: "Hoja 1", componentes: [], cables: [] });
  plantilla.hojas[1]!.nombre = "Hoja 2";
  const grande = plantilla.hojas[1]!;
  const m: MuestrasS11 = { a: [], b: [], armar: [], cuadros: [0, 0], componentes: grande.componentes.length, cables: grande.cables.length };

  const lienzo = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const ctx = lienzo.getContext("2d", { alpha: false });
  if (!ctx) throw new Error("Sin Canvas 2D.");
  const capas = new Capas(ctx);
  const camara = new Camara();
  const vista: DestinoVista = {
    invalidarRegion: (k) => void capas.invalidarRegion(k),
    invalidar: () => {},
    invalidarEstado: (cajas) => {
      capas.descartarOtrosNiveles();
      for (const k of cajas) capas.invalidarRegion(k);
    },
  };
  const hastaNitido = (que: string): number => {
    for (let cuadros = 1; ; cuadros++) {
      const med = capas.dibujar(camara, ancho, alto, 1);
      ctx.getImageData(0, 0, 1, 1); // fuerza el rasterizado, como el banco
      if (!med.pendiente) return cuadros;
      if (cuadros >= CUADROS_MAX_S11) throw new Error(`${que}: no quedó nítido en ${CUADROS_MAX_S11} cuadros.`);
    }
  };

  try {
    for (let i = 0; i <= vueltas; i++) {
      await respirar();
      const doc: Documento = structuredClone(plantilla);
      const da = new DocumentoAbierto(doc);
      // Lo que hace el Lienzo (mostrarHoja): guarda la cámara de la que se va y muestra la nueva.
      const camaras = new Map<Editor, { x: number; y: number; zoom: number }>();
      let actual: Editor | null = null;
      let armado = 0;
      const mostrar = (ed: Editor) => {
        if (actual) {
          camaras.set(actual, { x: camara.x, y: camara.y, zoom: camara.zoom });
          actual.vista = null;
        }
        actual = ed;
        ed.vista = vista;
        capas.contenido = ed.escena;
        capas.dinamico = ed.dibujarDinamico;
        capas.invalidarEstatica();
        const g = camaras.get(ed);
        if (g) {
          camara.x = g.x;
          camara.y = g.y;
          camara.zoom = g.zoom;
        } else {
          const caja = ed.escena.caja;
          if (caja) camara.encuadrar(caja, ancho, alto);
          else {
            camara.zoom = 1;
            camara.centrar(0, 0, ancho, alto);
          }
        }
      };
      da.alCambiarActiva = mostrar;
      mostrar(da.editor);
      hastaNitido("S11 (Hoja 1)");

      await respirar();
      const t0 = performance.now();
      if (!da.elegir(1)) throw new Error("S11a: no cambió de hoja.");
      armado = performance.now() - t0;
      const ca = hastaNitido("S11a");
      const a = performance.now() - t0;
      await esperarR11(da.editor);

      da.elegir(0);
      hastaNitido("S11 (vuelta a la Hoja 1)");
      await respirar();
      const t1 = performance.now();
      da.elegir(1);
      const cb = hastaNitido("S11b");
      const b = performance.now() - t1;
      if (da.armados !== 2) throw new Error(`S11: ${da.armados} editores en vez de 2 (D13).`);

      if (i > 0) {
        m.a.push(a);
        m.b.push(b);
        m.armar.push(armado);
        m.cuadros = [Math.max(m.cuadros[0], ca), Math.max(m.cuadros[1], cb)];
      }
      da.soltar();
      capas.contenido = null;
      capas.dinamico = null;
      capas.liberarCache();
    }
  } finally {
    capas.liberarCache();
    capas.contenido = null;
    lienzo.width = 0;
    lienzo.height = 0;
  }
  return m;
}

/** Veces que se mide unir las hojas solo (S12, informa). */
const VECES_UNIR = 100;

/** S12: entrar a Simular con la escena de S6 en `hojas` hojas, desde la 1.ª, hasta nítido. */
export async function medirS12(ancho: number, alto: number, hojas = 4): Promise<MuestrasS12> {
  await respirar();
  const banco = potenciaEnHojas(hojas);
  const doc = banco.doc;
  // Unir las hojas, solo (está dentro de R4 en cada entrada).
  const unir: number[] = [];
  for (let i = 0; i < VECES_UNIR; i++) {
    const t0 = performance.now();
    hojasUnidas(doc);
    unir.push(performance.now() - t0);
  }
  unir.sort((a, b) => a - b);
  const vueltas = await medirEntrada(doc, ancho, alto, VUELTAS_S12, "S12", `de potencia en ${hojas} hojas`);
  return { vueltas, unir: unir[Math.floor(unir.length / 2)]!, porHoja: banco.porHoja, cables: doc.hojas.reduce((n, h) => n + h.cables.length, 0) };
}
