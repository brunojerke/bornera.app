// Cuándo se abre solo el panel de propiedades, y cómo se muestran sus datos.

/**
 * True si el panel tiene que abrirse solo: la selección pasó de vacía a tener
 * algo y el usuario no lo plegó a mano. Si lo plegó, queda plegado hasta que
 * lo vuelva a abrir él (el panel le quita lugar al lienzo en 1024×600). En
 * Simular nunca se abre solo (ajuste 2 de la fase Interfaz, I3): el clic
 * acciona y selecciona, y el panel plegado no le quita lugar al lienzo.
 */
export function abrirAlSeleccionar(antes: number, despues: number, plegadoPorUsuario: boolean, simulando = false): boolean {
  return !simulando && antes === 0 && despues > 0 && !plegadoPorUsuario;
}

import type { ExtremoResumen, NotaRenombre } from "../editor/editor";
import type { EstadoComponente } from "../editor/estadoComponente";
import { textoPolos, textoUbicacion, type FilaReferencia, type Ubicacion } from "../core/model/referencias";
import { textoAviso, type Aviso } from "../core/model/validaciones";

/** Cuánto dura un aviso en la barra de estado, en ms. */
export const DURACION_AVISO_MS = 4000;

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

/**
 * "1 componente seleccionado", "3 cables seleccionados", "2 componentes y 1
 * cable seleccionados", "2 componentes, 1 cable y 3 dibujos seleccionados".
 */
export function textoCantidad(componentes: number, cables = 0, dibujos = 0): string {
  const partes: string[] = [];
  if (componentes > 0 || cables + dibujos === 0) partes.push(cuenta(componentes, "componente", "componentes"));
  if (cables > 0) partes.push(cuenta(cables, "cable", "cables"));
  if (dibujos > 0) partes.push(cuenta(dibujos, "dibujo", "dibujos"));
  const lista = partes.length > 1 ? `${partes.slice(0, -1).join(", ")} y ${partes.at(-1)!}` : partes[0]!;
  return `${lista} ${componentes + cables + dibujos === 1 ? "seleccionado" : "seleccionados"}`;
}

/** Un extremo de cable: "K1 · A1", "Sobre otro cable", "Suelto". */
export function textoExtremo(e: ExtremoResumen): string {
  if (e.tipo === "borne") return `${e.etiqueta} · ${e.borne}`;
  return e.tipo === "cable" ? "Sobre otro cable" : "Suelto";
}

/** Con varios seleccionados, un valor distinto entre ellos. */
export const VARIAS = "Varias";

/** Etiqueta para mostrar: "—" si está vacía, "Varias" si son distintas (null). */
export function textoEtiqueta(e: string | null): string {
  if (e === null) return VARIAS;
  return e === "" ? "—" : e;
}

/** Rotación para mostrar: "90°", o "Varias" si son distintas (null). */
export function textoRotacion(r: number | null): string {
  return r === null ? VARIAS : `${r}°`;
}

/** Nota fija bajo el campo de una fase o un neutro. */
export const NOTA_RED = "Las alimentaciones con el mismo nombre están unidas.";

/** "Red L1: unida a 2 alimentaciones más". */
export function textoRed(red: string, otras: number): string {
  if (red === "") return "Sin nombre de red";
  if (otras === 0) return `Red ${red}: sin otras alimentaciones`;
  return `Red ${red}: unida a ${otras} ${otras === 1 ? "alimentación" : "alimentaciones"} más`;
}

/**
 * Etiqueta repetida (T17, D-manuales B): "Otra bobina de contactor ya se
 * llama K1.". Desde T19 vive en el núcleo, porque es el texto de la regla R4
 * (src/core/model/validaciones.ts), y el panel la muestra como una nota más
 * de `notasAvisos`.
 */
export { textoRepetida } from "../core/model/validaciones";

/**
 * Contador fijo de la barra de estado (T19): "Sin avisos", "1 error",
 * "3 avisos", "1 error · 3 avisos".
 */
export function textoContador(c: { errores: number; avisos: number }): string {
  const partes: string[] = [];
  if (c.errores > 0) partes.push(cuenta(c.errores, "error", "errores"));
  if (c.avisos > 0) partes.push(cuenta(c.avisos, "aviso", "avisos"));
  return partes.length === 0 ? "Sin avisos" : partes.join(" · ");
}

/** Una nota de validación del panel (T19). `error`: impedirá simular (lleva el rótulo «Error»). */
export interface NotaAviso {
  texto: string;
  error: boolean;
}

/** "A1", "A1 y A2", "13, 14 y 21". */
function enumerar(nombres: readonly string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? "";
  return `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;
}

/**
 * Las notas del panel para los avisos de un componente o un cable, en su
 * orden. Los bornes sin conectar (R7) van en una sola línea, donde estaba el
 * primero (D2): "Bornes A1 y A2 sin conectar.". La alimentación sin nombre
 * (R9) no se repite: la fuente ya muestra "Sin nombre de red" (D3).
 */
export function notasAvisos(avisos: readonly Aviso[]): NotaAviso[] {
  const salida: NotaAviso[] = [];
  const bornes: string[] = [];
  let lugarBornes = -1;
  for (const a of avisos) {
    if (a.regla === "R9") continue;
    if (a.regla === "R7") {
      if (lugarBornes < 0) {
        lugarBornes = salida.length;
        salida.push({ texto: "", error: false });
      }
      bornes.push(a.borne);
      continue;
    }
    salida.push({ texto: textoAviso(a), error: a.severidad === "error" });
  }
  if (lugarBornes >= 0) {
    const texto = bornes.length === 1 ? `Borne ${bornes[0]} sin conectar.` : `Bornes ${enumerar(bornes)} sin conectar.`;
    salida[lugarBornes] = { texto, error: false };
  }
  return salida;
}

/** Lo que hizo un renombrado de bobina con sus contactos (T17, D-manuales b). */
export function textoRenombre(n: NotaRenombre): string {
  switch (n.motivo) {
    case null:
      return n.contactos === 1 ? `1 contacto pasó a ${n.nueva}.` : `${n.contactos} contactos pasaron a ${n.nueva}.`;
    case "otra_bobina_vieja":
      return `Los contactos ${n.vieja} no cambiaron: hay otra bobina ${n.vieja}.`;
    case "otra_bobina_nueva":
      return `Los contactos ${n.vieja} no cambiaron: ya hay una bobina ${n.nueva}.`;
    case "nueva_vacia":
      return `La bobina quedó sin etiqueta; los contactos siguen como ${n.vieja}.`;
  }
}

/** Botón del panel sin selección (T17): rellena los titulares vacíos de la hoja. */
export const ETIQUETAR_VACIOS = "Etiquetar los vacíos";

/** Mientras se escribe en una fuente: a qué red pasa al confirmar. */
export function textoCambioRed(de: string, a: string): string {
  return de === "" ? `Al confirmar pasa a la red ${a}` : `Al confirmar pasa de la red ${de} a la red ${a}`;
}

/** Una bobina sin contactos (I3, ajuste 3), o sin etiqueta. */
export const SIN_CONTACTOS = "Sin contactos asociados";

/**
 * Un contacto de la bobina (I3): «NA 13-14 · (10, 11)»; «NA 1-2, 3-4, 5-6 ·
 * (30, 4)» en los principales. Visto desde la hoja `desde` (I4b2, D15 A): si
 * el contacto está en otra, con su número, «NA 13-14 · (2: 10, 11)».
 */
export function textoContacto(f: FilaReferencia, desde: number = f.ubicacion.hoja): string {
  return `${f.clase} ${textoPolos(f)} · ${textoUbicacion(f.ubicacion, desde)}`;
}

/** Un contacto sin bobina con su etiqueta en ninguna hoja, o sin etiqueta (I4b2). */
export const SIN_BOBINA = "Sin bobina";

/** Bajo el tiempo de un 15-16-18 (T58, D-T58-1 A): el tiempo es de la bobina. */
export const NOTA_TIEMPO_CONTACTO = "Se cambia en la bobina.";

/** El tiempo de un KT como se ve (T58): con coma decimal («2.5» → «2,5»); sin una única bobina KT, «—». */
export function textoTiempoVisible(texto: string | null): string {
  return texto === null ? "—" : texto.replace(".", ",");
}

/**
 * Dónde está la bobina de un contacto (I4b2, D-I4b-3 A), como en las
 * referencias: «(10, 11)» en la misma hoja, «(2: 10, 11)» en otra.
 */
export function textoBobina(u: Ubicacion, desde: number): string {
  return textoUbicacion(u, desde);
}

/** Sin estado propio en la simulación (una fuente). */
export const SIN_ESTADO = "Sin estado en la simulación";

/** Una línea de la sección Estado: rótulo y valor. */
export interface LineaEstado {
  rotulo: string;
  valor: string;
}

const SENTIDO: Record<number, string> = { 1: "Gira (horario)", [-1]: "Gira (antihorario)", 0: "Quieto" };
const PROTECCION: Record<string, string> = { cerrada: "Cerrada", abierta: "Abierta", disparada: "Disparada" };

/**
 * Las líneas de la sección Estado (I3), en orden: carga (bobina o lámpara),
 * contacto y sus polos, protección y lo fundido, válvula, motor y relé.
 */
export function lineasEstado(e: EstadoComponente): LineaEstado[] {
  if (!e.simulado) return [{ rotulo: "Estado", valor: SIN_ESTADO }];
  const l: LineaEstado[] = [];
  if (e.carga) {
    const c = e.carga;
    if (c.bobina) l.push({ rotulo: "Bobina", valor: c.encendida ? "Con tensión" : "Sin tensión" });
    else l.push({ rotulo: "Carga", valor: c.encendida ? "Encendida" : "Apagada" });
    if (c.espera) l.push({ rotulo: "Paso", valor: c.espera === "entra" ? "Espera el Paso (entra)" : "Espera el Paso (cae)" });
  }
  if (e.contacto) {
    l.push({ rotulo: "Contacto", valor: e.contacto.accionado ? "Accionado" : "En reposo" });
    for (const p of e.contacto.polos) l.push({ rotulo: `${p.bornes[0]}-${p.bornes[1]}`, valor: p.cerrado ? "Cerrado" : "Abierto" });
  }
  if (e.proteccion) {
    l.push({ rotulo: "Protección", valor: PROTECCION[e.proteccion.estado]! });
    for (const [a, b] of e.proteccion.fundidos) l.push({ rotulo: `${a}-${b}`, valor: "Fundido" });
  }
  if (e.valvula) l.push({ rotulo: "Válvula", valor: e.valvula.accionada ? "Accionada (14)" : "En reposo (12)" });
  if (e.motor) l.push({ rotulo: "Motor", valor: SENTIDO[e.motor.giro]! });
  if (e.rele) l.push({ rotulo: "Fases", valor: e.rele.fases ? "Correctas" : "Incorrectas o faltan" });
  return l;
}
