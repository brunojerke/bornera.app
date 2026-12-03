// S9 de «Probar la fase Interfaz» (I1b; docs/plan-I1b.md §4): un Paso en la
// cadena de 100 de la escena de mando 2000, con dibujo al 31 % y la cámara en
// la cadena, como S4. No toca la hoja.
//
// En Pausa y con el pulsador apretado, cada Paso mueve un relé y el siguiente
// queda esperando (con su contorno). Primero una vuelta entera sin medir;
// después se suelta, se vuelve a apretar y se miden los primeros Pasos.

import { bancoMando } from "../editor/bancoMando";
import { Editor } from "../editor/editor";
import type { MuestraS4 } from "./fase5";
import { PASOS_S9, type EscenaS9 } from "./faseInterfaz";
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
