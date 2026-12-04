// S9 de «Probar la fase Interfaz» (I1b; docs/plan-I1b.md §4): un Paso en la
// cadena de 100 de la escena de mando 2000, con dibujo al 31 % y la cámara en
// la cadena, como S4. No toca la hoja.
//
// En Pausa y con el pulsador apretado, cada Paso mueve un relé y el siguiente
// queda esperando (con su contorno). Primero una vuelta entera sin medir;
// después se suelta, se vuelve a apretar y se miden los primeros Pasos.

//
// S10 (I2; docs/plan-I2.md §7): el parpadeo de un disparo en la escena de S6.

import { bancoMando } from "../editor/bancoMando";
import { bancoPotencia } from "../editor/bancoPotencia";
import { Editor } from "../editor/editor";
import { PASO_PARPADEO_MS, PASOS_PARPADEO, RelojSimulado } from "../editor/parpadeo";
import type { MuestraS4 } from "./fase5";
import { DISPAROS_S10, PASOS_S9, type EscenaS9, type MuestrasS10 } from "./faseInterfaz";
import { cajaBobinas, esperarR11, lienzoAl31 } from "./medirMando";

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
