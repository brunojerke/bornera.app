// Editor: une el documento con lo que se ve. Tiene el Documento, su Historial
// y la EscenaEditable que dibuja la hoja activa.
//
// Todo cambio pasa por `ejecutar` (o `agrupar`, `deshacer`, `rehacer`). Con el
// Cambio que devuelve cada comando, la escena copia el estado de esos
// componentes desde el documento, y la caja afectada (vieja ∪ nueva) se pasa a
// `invalidarRegion`: solo se rehacen los mosaicos que tocan el cambio, nunca la
// pantalla entera.
//
// También tiene la herramienta activa (Colocar, o Seleccionar cuando no hay
// otra): ejecuta lo que devuelve y dibuja en la capa dinámica su vista previa,
// el resaltado de la selección y el rectángulo de selección.
//
// La selección (ids) es estado de la interfaz, no del documento: no pasa por
// comandos ni se deshace. Seleccionar no invalida ningún mosaico: el resaltado
// va solo en la capa dinámica.
//
// Arrastrar la selección (T9): al empezar, los arrastrados salen de la capa
// estática (una invalidación por componente, en su caja) y se dibujan en la
// dinámica, corridos. Moverse solo pide cuadros. Al soltar se ejecuta un
// `Mover` mientras siguen ocultos (no invalida nada) y recién después vuelven
// a la estática (otra invalidación, en la caja nueva). Esc los vuelve a su
// lugar con la misma invalidación.
//
// Atajos (T10): `accion` recibe lo que pidió el teclado o un botón (girar,
// espejar, borrar, deshacer, rehacer) y decide si se puede hacer ahora:
// - Durante un gesto del puntero en la herramienta de selección (arrastre o
//   rectángulo en curso, o el botón todavía apretado) se ignora todo: girar
//   lo que se arrastra no vale la pena, y deshacer en el medio dejaría el
//   arrastre apuntando a un estado viejo.
// - Colocando, girar y espejar van a la vista previa; borrar no hace nada;
//   deshacer y rehacer valen en modo clic, no mientras se arrastra desde la
//   paleta.
// - Girar, espejar y borrar actúan sobre la selección, con un solo comando
//   (un paso de deshacer). Solo con ids que siguen en la hoja; sin
//   ninguno, no hay comando ni paso.
//
// Cables (T12): la escena dibuja cada cable del documento con su recorrido
// resuelto (`recorridoCable`). La selección puede tener cables y
// componentes; Supr borra todo junto (`Borrar` suelta lo que colgaba de lo
// borrado).
//
// Cables que siguen (T14a): girar, espejar y arrastrar usan
// `planearTransformacion` con el índice y la consulta del editor. Si el plan
// se rechaza (una conexión aparente nueva, un ciclo de apoyos, nada que
// mover), no hay comando ni paso: se avisa, y con R y M se marcan los
// conflictos con una ✕ hasta el próximo cambio. Al empezar a arrastrar, los
// componentes y toda la zona de cables que se pueden acomodar salen de la
// capa estática (una invalidación por caja); en cada punto de grilla se
// planea con la preparación hecha al empezar y la capa dinámica dibuja el
// resultado (a rayas lo inválido, con la ✕ y el motivo en la pista). Al
// soltar va un `Mover` con ese mismo plan, si el documento no cambió. Si el
// documento cambia en medio del arrastre (por otra vía), el arrastre se
// cancela. Con más de TOPE_CABLES_PREVIA cables que se acomodan, la previa
// dibuja gomas y el plan se calcula recién al soltar.
//
// Colocar usa la misma regla (`problemasComponente`): una previa que crearía
// una conexión aparente se ve en aviso y el clic no coloca.
//
// Herramienta cable (T13): W la activa y vacía la selección. Mientras hay un
// tramo en curso, Ctrl+Z (y el botón Deshacer, y Retroceso) quitan el último
// codo y nunca tocan el historial; Ctrl+Y no hace nada; R, M y Supr tampoco.
// Un cable terminado es un `Cablear` (un paso). El editor mantiene al día, de
// forma incremental con cada `Cambio`, el índice de la hoja (componentes y
// cables por id), qué bornes tienen cable y un contador de cambios: la
// herramienta los usa para la vista previa y el comando final, y para
// cancelar el tramo si el documento cambia por otra vía.
//
// Herramientas Línea y Rectángulo (T65): L y E las activan y vacían la
// selección; la misma tecla las termina. Con un trazo en curso ninguna acción
// hace nada, salvo pasar a otra herramienta, que lo cancela: Ctrl+Z nunca
// deshace otra cosa con el trazo a medias. Sin trazo, deshacer y rehacer valen;
// lo demás, nada, como con W.
//
// Reconectar un extremo libre (T14c): con Seleccionar, apretar sobre el
// extremo libre de un cable y arrastrarlo. Al pasar el umbral el cable sale de
// la capa estática con las uniones que lo tocan (una invalidación por caja) y
// queda seleccionado solo. En cada punto de grilla se busca el objetivo
// (`objetivoEn`, sin ese cable) y se planea con `planearReconexion`, con caché
// por objetivo y contador de cambios; la capa dinámica dibuja el recorrido
// entero (acento si vale; aviso, a rayas y con la ✕ si no) y las marcas de los
// bornes, y solo pide cuadro si cambió el objetivo. Al soltar con un destino
// válido va un `CambiarExtremo` con ese mismo resultado, mientras el cable
// sigue oculto, y después vuelve a la estática. Soltar en vacío o en un destino
// que no vale, Esc, el botón derecho o un cambio del documento: vuelve como
// estaba, sin paso. Las uniones nuevas aparecen al soltar.
//
// Estirar (T65b): con un solo dibujo elegido, en Editar, se ven sus tiradores.
// Al arrastrar uno, el dibujo sale de la capa estática y la dinámica dibuja cómo
// queda; moverse pide un cuadro solo si cambió de punto. Al soltar va un
// `CambiarDibujo` mientras sigue oculto. Ctrl+Z en el medio cancela el estirón
// y no deshace nada más; un cambio del documento también lo cancela.
//
// Portapapeles (T16, docs/archivo/plan-T16.md): copiar guarda un `Recorte` de la
// selección en el portapapeles del módulo (portapapeles.ts); cortar es
// copiar más un `Borrar`, en un paso. Pegar abre la `HerramientaPegar`, una
// previa flotante que se suelta con un clic en un solo `Pegar`. Duplicar
// (Ctrl+D) no toca el portapapeles: pega al lado en un paso, o, si choca, abre
// la previa ahí para correrla. Lo pegado queda seleccionado. La previa va en
// la capa dinámica y no invalida mosaicos.

import { hayCablesEn, indexarHoja, puntoSobreRecorrido, recorridoCable, type IndiceHoja } from "../core/model/cables";
import { Borrar, CambiarExtremo, CambiarParametro, Espejar, Grupo, MENSAJE_BORRAR_FUERA, Mover, RechazoBorrar, RenumerarTodo, Rotar, type Cambio, type Comando } from "../core/model/comandos";
import { planearReconexion, type DestinoExtremo, type LadoCable, type ResultadoReconexion } from "../core/model/reconectar";
import {
  enMinuscula,
  MENSAJE_NO_SE_ACOMODA,
  planearTransformacion,
  prefijoRechazo,
  prepararTransformacion,
  type EntornoPlan,
  type Operacion,
  type Preparacion,
  type ResultadoPlan,
} from "../core/model/seguir";
import { MENSAJE_DIBUJO_FUERA, type Dibujo, type DibujoTexto, type Plano, type TamanoTexto, type Trazo } from "../core/model/dibujos";
import { CambiarDibujo } from "../core/model/comandosDibujo";
import { cajaRotulo, CambiarPlano, planoCentrado } from "../core/model/plano";
import { CambiarMeta } from "../core/model/meta";
import { fechaLocal } from "./fecha";
import { conflictoComponente } from "../core/model/limite";
import { consultaSinCable, geometriaComponente, problemasComponente, type Conflicto } from "../core/model/trazado";
import {
  crearDocumento,
  hojasUnidas,
  indiceDeHoja,
  resolverHoja,
  type Cable,
  type Componente,
  type Documento,
  type Extremo,
  type Hoja,
  type RefHoja,
} from "../core/model/documento";
import { esComandoDeHojas } from "../core/model/comandosHoja";
import type { EtiquetasDocumento } from "../core/model/etiquetasDocumento";
import { normalizarEtiqueta } from "../core/model/etiquetas";
import type { MotivoSinArrastre } from "../core/model/etiquetado";
import { Historial, type MarcaGuardado, type OpcionesHistorial } from "../core/model/historial";
import { problemasPegado, recortar, recorteVacio, type Recorte } from "../core/model/portapapeles";
import { bornesColocados, buscarSimbolo, esBobina, nombraRed, sigueABobina, TIEMPO_INICIAL, zonaDeClic, type DefinicionSimbolo } from "../core/symbols";
import type { Toque } from "../core/sim/motor";
import type { Caja } from "../render/camara";
import type { InfoDinamico } from "../render/capas";
import { nivelDetalle } from "../render/detalle";
import { DibujosEscena } from "../render/dibujos";
import { grosorLinea, type ComponenteEscena } from "../render/escena";
import { datosRotulo } from "../render/rotulo";
import { anotarTramos, EscenaEditable, type CableEscena } from "../render/escenaEditable";
import type { Renderer } from "../render/renderer";
import { dibujarCablesArrastre, dibujarCableEnCurso, dibujarCruces, dibujarMarcasCable, type DibujoCableEnCurso } from "../render/cableEnCurso";
import { dibujarAnillos, dibujarDisparos, dibujarRectangulo, dibujarResalte, dibujarSeleccion, dibujarTiradores, MARGEN_RESALTADO } from "../render/resaltado";
import { dibujarCuentas, type CuentasVistas } from "../render/cuentas";
import { dibujarMarcasBornes, dibujarSimbolo } from "../render/simbolo";
import { esDePortapapeles, type Accion, type AccionPortapapeles } from "./atajos";
import { armarDibujoPegado, dibujarPegado, type DibujoPegado } from "./dibujoPegar";
import { guardarRecorte, recorteGuardado } from "./portapapeles";
import { HerramientaPegar } from "./herramientas/pegar";
import { EtiquetasHoja } from "./armarEtiquetas";
import { ReferenciasHoja } from "./referenciasHoja";
import { BornesConCable } from "./bornesConCable";
import { AvisosHoja, type CambioAvisos, type OpcionesR11 } from "./avisosHoja";
import type { Aviso } from "../core/model/validaciones";
import { Uniones } from "./uniones";
import { ConsultaEscena } from "./consultaEscena";
import { HerramientaCable } from "./herramientas/cable";
import { HerramientaColocar, type ModoColocar, type Previa } from "./herramientas/colocar";
import { HerramientaDibujo, type FiguraTrazo, type PreviaDibujo } from "./herramientas/dibujo";
import { radioTirador, tiradores } from "./herramientas/estirar";
import { AVISO_TEXTO_LIMITE, comandoDeBorrador, cuentaTexto, dibujoDeBorrador, ERROR_TEXTO_LIMITE, HerramientaTexto, normalizarSaltos, pasaLimite, type BorradorTexto } from "./herramientas/texto";
import { HerramientaSeleccionar, radioExtremo, TOLERANCIA_PX, type ExtremoAgarrable } from "./herramientas/seleccionar";
import type { OpcionesSimulacion } from "../core/sim/motor";
import { SesionSimulacion } from "./simulacion";
import { aplicarDibujo, dibujoDe, type DibujoSimulacion } from "./dibujoSimulacion";
import { estadoDe, indiceEstado, type EstadoComponente, type IndiceEstado } from "./estadoComponente";
import type { FilaReferencia, Ubicacion } from "../core/model/referencias";
import type { ReferenciasDocumento } from "../core/model/referenciasDocumento";
import { Parpadeo, type RelojParpadeo } from "./parpadeo";
import { RefrescoCuenta, textoCuenta, textoTiempoKT, type FuenteCuenta } from "./cuentaKT";
import { objetivoEn, radioBorne, type Objetivo } from "./objetivo";
import type { Herramienta, Resultado } from "./herramientas/tipos";

/**
 * Lo que se dibuja para un componente cuyo tipo no está en la biblioteca (por
 * ejemplo, de un .brn hecho con otra versión): un cuadrado con "?", sin bornes.
 * No está en SIMBOLOS, así que no aparece en la paleta. Nunca se omite en
 * silencio: el componente sigue en el documento y tiene que verse.
 */
export const SIMBOLO_DESCONOCIDO: DefinicionSimbolo = {
  tipo: "desconocido",
  nombre: "Símbolo desconocido",
  subgrupo: "cargas",
  elemento: "carga",
  tamano: { ancho: 2, alto: 2 },
  primitivas: [
    { forma: "rectangulo", x: -1, y: -1, ancho: 2, alto: 2 },
    { forma: "texto", x: 0, y: 0, texto: "?", alto: 1.2, alineacion: "centro" },
  ],
  bornes: [],
};

const SIN_DISPAROS: readonly string[] = [];
/** Una bobina sin contactos (I3): la misma lista vacía en cada resumen. */
const SIN_FILAS: readonly FilaReferencia[] = [];

/** Lo que el editor necesita de la vista (la Vista real, o un falso en los tests). */
export interface DestinoVista {
  /** Rehacer solo la parte de la capa estática que toca `caja` (unidades de grilla). */
  invalidarRegion(caja: Caja): void;
  /** Pedir un cuadro: cambió solo la capa dinámica. */
  invalidar(): void;
  /**
   * Cambió el estado de la simulación dentro de `cajas` (T33, D8-A): como
   * `invalidarRegion` en cada una, y además se descartan los mosaicos de
   * otros niveles de zoom (ajuste 2). Sin él, se usa `invalidarRegion`.
   */
  invalidarEstado?(cajas: readonly Caja[]): void;
}

/** Un extremo de cable, para mostrar en el panel. */
export type ExtremoResumen =
  | { tipo: "borne"; etiqueta: string; borne: string }
  | { tipo: "cable" }
  | { tipo: "libre" };

/** Lo que el panel de propiedades muestra de la selección. */
export interface ResumenSeleccion {
  /** Componentes más cables más dibujos. */
  cantidad: number;
  componentes: number;
  cables: number;
  /** Líneas, rectángulos y textos (T64): el panel los cuenta; un texto solo, además, se edita (T66). */
  dibujos: number;
  /** Con un solo texto seleccionado (y nada más), sus datos (T66); si no, null. */
  texto: { id: string; texto: string; tamano: TamanoTexto } | null;
  /** El trazo de las líneas y los rectángulos elegidos (T67); "varios" si hay mezcla; ausente si no hay ninguno. */
  trazo?: Trazo | "varios";
  /** Con un solo cable seleccionado (y nada más), sus extremos; si no, null. */
  cable: {
    id: string;
    desde: ExtremoResumen;
    hasta: ExtremoResumen;
    /** Sus validaciones (T19: R8), del caché del editor. */
    avisos: readonly Aviso[];
  } | null;
  /** Con un solo componente seleccionado (y nada más), sus datos; si no, null. */
  unico: {
    id: string;
    /** Nombre del símbolo, para mostrar ("Bobina de contactor"). */
    nombre: string;
    etiqueta: string;
    rot: number;
    espejado: boolean;
    /** Fase o neutro: la etiqueta es el nombre de la red. */
    esFuente: boolean;
    /** En una fuente: cuántas otras alimentaciones del documento están en su misma red; si no, 0. */
    otrasEnRed: number;
    /**
     * Sus validaciones (T19), del caché del editor, en el orden de `validar`.
     * La etiqueta repetida de T17 es ahora R4: un pulsador NA y uno NC con la
     * misma etiqueta no la dan, y dos fuentes con el mismo nombre tampoco.
     */
    avisos: readonly Aviso[];
    /** Lo que hizo el último renombrado de este componente desde el panel; null si no hay. */
    renombre: NotaRenombre | null;
    /**
     * En una bobina (I3): sus contactos, las filas de sus referencias (T18);
     * vacío si no tiene ninguno. En lo que no es bobina, null.
     */
    contactos: readonly FilaReferencia[] | null;
    /**
     * En un contacto seguidor (I4b2, D-I4b-3 A): dónde están las bobinas con
     * su etiqueta, en todas las hojas (vacío: «Sin bobina»; dos: repetida,
     * R4). En lo que no es contacto seguidor, null.
     */
    bobinas: readonly Ubicacion[] | null;
    /** El índice de la hoja del editor (desde 0): las ubicaciones de otra hoja llevan su número. */
    hoja: number;
    /** En una bobina KT o su 15-16-18 (T58), el tiempo; en lo demás, null. */
    tiempo: ResumenTiempo | null;
  } | null;
  /**
   * Con varios: la etiqueta y la rotación de los componentes, si todos tienen
   * la misma; null si son distintas o no hay componentes.
   */
  varios: { etiqueta: string | null; rot: number | null } | null;
}

/** El texto que se escribe en Propiedades (T66), para el panel. */
export interface ResumenTexto {
  /** Todavía no está en la hoja. */
  nuevo: boolean;
  texto: string;
  tamano: TamanoTexto;
  /** Como los cuenta el lector: `length` con los saltos, y líneas. */
  caracteres: number;
  lineas: number;
  /** Pasa el tope (D3 A); null si no. */
  error: string | null;
}

/** Cómo terminó `confirmarTexto` (como `FinEdicion` del panel). */
export type FinTexto = "nada" | "aplicado" | "sinCambios" | "error" | "revertido";

/** El tiempo de un KT para el panel (T58). */
export interface ResumenTiempo {
  /** Como está en el `.brn` («2.5»); null en un contacto sin una única bobina KT. */
  texto: string | null;
  /** Se edita acá (la bobina); en el contacto, solo se muestra (D-T58-1 A). */
  enBobina: boolean;
}

/**
 * Lo que hizo un renombrado de bobina con sus contactos (T17, D-manuales b),
 * para la nota del panel. Dura hasta el próximo cambio del documento o de la
 * selección.
 */
export interface NotaRenombre {
  /** Etiqueta vieja y nueva de la bobina, normalizadas. */
  vieja: string;
  nueva: string;
  /** Contactos que pasaron a la etiqueta nueva. */
  contactos: number;
  /** Por qué los contactos no la siguieron; null si la siguieron. */
  motivo: MotivoSinArrastre | null;
}

export const SIN_SELECCION: ResumenSeleccion = Object.freeze({
  cantidad: 0,
  componentes: 0,
  cables: 0,
  dibujos: 0,
  texto: null,
  cable: null,
  unico: null,
  varios: null,
});

/**
 * Con más cables que se acomodan (no rígidos) que esto, la previa del
 * arrastre no planea en cada punto de grilla: dibuja gomas rectas y el plan
 * se calcula al soltar. Fijado con la medición de la netbook (v0.1.3-alpha.5,
 * 2026-11-09, una corrida): paso mediano 50 → 9 · 100 → 19 · 150 → 31 ms,
 * ~0,18 ms por cable; con 40 da ~7,2 ms, debajo del criterio de 8 ms.
 */
export const TOPE_CABLES_PREVIA = 40;

/** Pista del modo reducido: la previa no los revisa; se revisan todos al soltar. */
export function textoReducido(cables: number): string {
  return `${cables} cables se acomodan al soltar; recién ahí se revisa si se puede.`;
}

/** Avisos del portapapeles (T16, E6). */
export const AVISO_NADA_PARA_COPIAR = "Nada seleccionado para copiar.";
export const AVISO_NADA_PARA_CORTAR = "Nada seleccionado para cortar.";
export const AVISO_NADA_PARA_DUPLICAR = "Nada seleccionado para duplicar.";
export const AVISO_NADA_PARA_PEGAR = "No hay nada para pegar.";
export const AVISO_DUPLICAR_SIN_LUGAR = "No hay lugar al lado: mové la copia y hacé clic para soltarla.";
/** Solo cables seleccionados y ninguno con sus dos extremos en lo elegido: el recorte queda vacío (D2b-A). */
export const AVISO_RECORTE_VACIO = "Para copiar un cable, seleccioná también lo que conecta en sus dos puntas.";
/** "Etiquetar los vacíos" sin ningún titular vacío en la hoja (T17). */
export const AVISO_SIN_VACIOS = "No hay componentes sin etiqueta.";
/** Con un tramo en curso, ni copiar ni pegar. */
export const AVISO_ESC_CABLE = "Esc cancela el cable en curso.";

/** Aviso al borrar (o cortar) un cable que tenía cables en T colgando (T26, D7-A): Ctrl+Z los trae. */
export function textoCascada(n: number): string {
  return n === 1 ? "Se borró también 1 cable en T." : `Se borraron también ${n} cables en T.`;
}

/** Aviso cuando el documento cambia por otra vía en medio de un arrastre. */
export const AVISO_ARRASTRE_CANCELADO = "El documento cambió: se canceló el arrastre.";

/** Un arrastre de la selección en curso, del lado del editor. */
interface ArrastreEditor {
  /** Lo que se arrastra (los componentes y los dibujos, ocultos en la capa estática). */
  ids: ReadonlySet<string>;
  /** Preparación del plan (null si la hoja tiene un cable que no se puede resolver). */
  prep: Preparacion | null;
  /** `cambios` al empezar: el plan vale mientras el documento no cambie. */
  cambios: number;
  /** Zona de cables, ocultos en la capa estática mientras dura el arrastre. */
  cables: readonly string[];
  /**
   * Componentes que no se mueven pero tienen un borne donde termina un cable
   * de la zona: también salen de la estática y la dinámica los dibuja
   * después de los cables, como la estática (si no, el cable de la previa
   * tapa la marca del borne). Vacío si serían más de LIMITE_ARRASTRE_COMPLETO.
   */
  fijos: ReadonlySet<string>;
  /** Último plan, del punto de grilla (dx, dy). */
  plan: PlanArrastre | null;
}

/** El plan de un punto de grilla del arrastre, listo para dibujar. */
interface PlanArrastre {
  dx: number;
  dy: number;
  r: ResultadoPlan;
  /** Recorrido nuevo de cada cable que cambia. */
  cambiados: Map<string, CableEscena>;
  /** Cables que aparecen en algún conflicto (van a rayas). */
  invalidos: Set<string>;
}

/** Pista sobre un extremo libre que se puede agarrar (T14c). */
export const PISTA_SOBRE_EXTREMO = "Extremo suelto: arrastralo hasta un borne o un cable para conectarlo";
/** Pista reconectando sobre vacío (ahí soltar no conecta). */
export const PISTA_RECONECTAR_VACIO = "Soltalo sobre un borne o un cable · Esc cancela";

/** Una reconexión de un extremo libre en curso (T14c), del lado del editor. */
interface ReconexionEditor {
  id: string;
  lado: LadoCable;
  /** El cable como estaba (oculto en la capa estática): se dibuja así si no hay destino. */
  original: CableEscena;
  /** Clave del objetivo de la última previa (con el contador de cambios). */
  clave: string | null;
  previa: PreviaReconexion | null;
}

/** La previa de un punto de grilla de la reconexión: la misma cuenta que soltar ahí. */
interface PreviaReconexion {
  /** A dónde iría el extremo; null en vacío o sobre algo bloqueado. */
  destino: DestinoExtremo | null;
  r: ResultadoReconexion | null;
  /** Por qué no vale (se avisa al soltar); null si vale o en vacío. */
  motivo: string | null;
  pista: string;
  dibujo: DibujoCableEnCurso;
}

/** Los extremos libres de un cable, x, y seguidos. */
function libresDe(c: { desde: Extremo; hasta: Extremo }): number[] {
  const l: number[] = [];
  for (const e of [c.desde, c.hasta]) if (e.tipo === "libre") l.push(e.x, e.y);
  return l;
}

/** Un plan que no se pudo hacer: solo el rechazo. */
type PlanFallido = { plan: null; rechazo: { motivo: string; conflictos: Conflicto[] } };

/** Ids de cables que aparecen en los conflictos ("cable:w3" en la clave). */
function cablesEnConflicto(conflictos: readonly Conflicto[]): Set<string> {
  const ids = new Set<string>();
  for (const c of conflictos) for (const parte of c.clave.split("|")) if (parte.startsWith("cable:")) ids.add(parte.slice(6));
  return ids;
}

/**
 * Hasta cuántos componentes visibles se dibujan completos mientras se
 * arrastran. Con más, solo el contorno de cada uno: la capa dinámica se
 * redibuja entera en cada cuadro. Tope fijo, medido en la netbook (alpha.2):
 * 40 completos con el caché de textos dan 5–7 ms por cuadro. Un límite por
 * tiempo no sirve allá: hasta los contornos pasan de 5 ms con la sonda.
 */
export const LIMITE_ARRASTRE_COMPLETO = 80;

/**
 * Diagnóstico del arrastre (alpha.2, menú de desarrollo): cómo se dibujan los
 * arrastrados, para medir en la netbook qué parte del costo es cada cosa.
 * - "auto": lo normal (completos hasta LIMITE_ARRASTRE_COMPLETO visibles).
 * - "completos", "sinTextos", "sinTextosNiBornes": completos sin límite, con
 *   menos detalle.
 * - "contornos": solo el contorno del cuerpo.
 * - "nada": la capa dinámica queda vacía (ni arrastrados ni resaltado). El
 *   arrastre y la composición siguen: es la base.
 */
export type ModoArrastreDiagnostico = "auto" | "completos" | "sinTextos" | "sinTextosNiBornes" | "contornos" | "nada";

export interface DiagnosticoArrastre {
  modo: ModoArrastreDiagnostico;
  /** Medir con la sonda (`InfoDinamico.medir`) los cuadros de muestra del arrastre. */
  sonda: boolean;
}

/**
 * Cuadros de un arrastre que se miden con la sonda: los 3 primeros y después
 * 1 cada 15 (el 17, el 32…). Medir todos contaminaría lo que se mide.
 */
export function esCuadroDeMuestra(i: number): boolean {
  return i < 3 || (i - 2) % 15 === 0;
}

/** Documento vacío para arrancar la app, con la fecha de hoy (la de la PC, no la de UTC). */
export function documentoNuevo(): Documento {
  return crearDocumento({ titulo: "Sin título", autor: "", fecha: fechaLocal() });
}

export class Editor {
  readonly historial: Historial;
  /** La hoja que edita (I4a); undefined si se pidió un índice que no existe. */
  readonly hojaEditada: Hoja | undefined;
  /** La hoja, por objeto si existe; si no, el índice pedido. */
  private readonly refHoja: RefHoja;
  /**
   * Deshacer o rehacer un paso de otra hoja, o de hojas (I4a): lo atiende
   * quien tiene las hojas (cambia a esa hoja y le pasa el paso a su editor).
   * Sin esto (un editor suelto), lo hace este editor.
   */
  otraHoja: ((accion: "deshacer" | "rehacer") => Cambio | null) | null = null;
  /**
   * Un cambio de esta hoja tocó componentes de otras (I4b2: renombrar una
   * bobina arrastra sus contactos de otras hojas): quien tiene las hojas se
   * los pasa a sus editores (`reflejarDeOtraHoja`) cuando vuelven a verse.
   */
  alTocarOtrasHojas: ((ajenos: ReadonlyMap<Hoja, readonly string[]>) => void) | null = null;
  readonly escena = new EscenaEditable();
  /** Vista que muestra la escena; null si no se está mostrando (no hay nada que invalidar). */
  vista: DestinoVista | null = null;
  /** Herramienta elegida (Colocar, Cable o Pegar); null si no hay ninguna y está la de selección. */
  herramienta: HerramientaColocar | HerramientaCable | HerramientaPegar | HerramientaDibujo | HerramientaTexto | null = null;
  /** Se avisa cuando empieza o termina una herramienta (para la paleta). */
  alCambiarHerramienta: (() => void) | null = null;
  /**
   * Se avisa cuando cambia la selección o algo de lo seleccionado (para el
   * panel de propiedades).
   */
  alCambiarSeleccion: (() => void) | null = null;
  /**
   * Se avisa cuando cambia lo que se puede deshacer o rehacer (para los
   * botones) o la marca de cambios sin guardar (`modificado`).
   */
  alCambiarHistorial: (() => void) | null = null;
  /** Aviso para la barra de estado: una acción que no se pudo hacer. */
  alAvisar: ((texto: string) => void) | null = null;
  /** Se avisa cuando cambia la pista de la herramienta (para la barra de estado). */
  alCambiarPista: ((pista: string | null) => void) | null = null;
  /**
   * Se avisa cuando empieza, cambia o termina el texto que se escribe (T66),
   * para el panel. `foco`: empezó ahora y el campo tiene que tomar el foco.
   */
  alCambiarTexto: ((foco: boolean) => void) | null = null;
  /** Qué bornes tienen cable (marcas de la herramienta W). Al día con cada cambio. */
  readonly bornesConCable: BornesConCable;
  /** Puntos de unión de la hoja (T14b). Al día con cada cambio de cables. */
  readonly uniones: Uniones;
  /** Bornes, cables y cuerpos cerca de una caja, con el índice de la escena (herramienta W). */
  readonly consulta: ConsultaEscena;
  /** Componentes y cables de la hoja por id, al día con cada cambio. */
  private readonly indiceHoja: { componentes: Map<string, Componente>; cables: Map<string, Cable> };
  /** Sube con cada cambio del documento que se refleja. */
  private _cambios = 0;
  private pistaAvisada: string | null = null;
  /** Lo último que se avisó de `enTramo` (cambia lo que se puede deshacer). */
  private tramoAvisado = false;
  /** Bornes visibles para las marcas de la herramienta W, y de qué vista y cambio son. */
  private marcas: { clave: string; libres: number[]; ocupados: number[] } = { clave: "", libres: [], ocupados: [] };
  /** La herramienta que está cuando no hay otra. */
  readonly seleccionar: HerramientaSeleccionar;
  private _seleccion: ReadonlySet<string> = new Set();
  /** El arrastre de la selección en curso; null si no hay. */
  private arrastre: ArrastreEditor | null = null;
  /** La reconexión de un extremo libre en curso (T14c); null si no hay. */
  private reconexion: ReconexionEditor | null = null;
  /** El dibujo que se está estirando (T65b), fuera de la capa estática; null si no hay. */
  private estirado: string | null = null;
  /** Preparación hecha al ver si se puede arrastrar; se usa al empezar si nada cambió. */
  private preparado: { ids: ReadonlySet<string>; prep: Preparacion; cambios: number } | null = null;
  /** Se está ejecutando el `Mover` del arrastre (no es un cambio "por otra vía"). */
  private soltando = false;
  /** El texto que se escribe en Propiedades (T66); null si no hay. Uno de la hoja va fuera de la capa estática. */
  private borrador: BorradorTexto | null = null;
  /** El tamaño de un texto nuevo: el último elegido (al abrir, chico). */
  private tamanoNuevo: TamanoTexto = "chico";
  /** Se ejecuta el comando del borrador (no es un cambio "por otra vía"). */
  private confirmandoTexto = false;
  /** ✕ del último R o M rechazado; se borran con el próximo cambio. */
  private crucesRechazo: readonly { x: number; y: number }[] = [];
  /** Tramos de los cables del arrastre en el cuadro en curso (x0, y0, x1, y1 seguidos): se reusa. */
  private readonly tramosArrastre: number[] = [];
  /** Diagnóstico del arrastre (menú de desarrollo). */
  diagnostico: DiagnosticoArrastre = { modo: "auto", sonda: false };
  /** Cuadros dibujados del arrastre en curso (para elegir los de muestra). */
  private cuadrosArrastre = 0;
  /** Mediciones con la sonda (ms), desde la última vez que se leyeron con `tomarMuestras`. */
  private muestras: number[] = [];
  private readonly desconocidos = new Set<string>();
  /** Lo que dibuja la previa de pegar, armado una vez por recorte. */
  private dibujoPegado: DibujoPegado | null = null;
  /** Etiquetas de los titulares de la hoja, en memoria hasta el próximo cambio (T17). */
  readonly etiquetas: EtiquetasHoja;
  /** Listas de referencias cruzadas de las bobinas de la hoja, al día con cada cambio (T18). */
  readonly referencias: ReferenciasHoja;
  /** Validaciones de la hoja (T19), al día con cada comando; nunca por cuadro. */
  readonly avisos: AvisosHoja;
  /** Se avisa cuando cambia la cuenta de errores y avisos (para la barra de estado). */
  alCambiarAvisos: (() => void) | null = null;
  /** La sesión de Simular (T32); null en Editar. */
  private _simulacion: SesionSimulacion | null = null;
  /** Lo que la escena dibuja de la simulación (T33); null en Editar. */
  private dibujoSim: DibujoSimulacion | null = null;
  /** Dónde está cada componente en la netlist de la sesión (I3); se arma la primera vez que se pide un estado. */
  private indiceSim: IndiceEstado | null = null;
  /** Las protecciones con el contorno de lo disparado (I2); en Editar, ninguna. */
  private _disparados: readonly string[] = SIN_DISPAROS;
  private readonly parpadeo = new Parpadeo(() => this.vista?.invalidar());
  private _relojParpadeo: RelojParpadeo | null = null;
  /** El reloj del parpadeo (I2) y, desde T57, el del tiempo de Simular; sin él (los bancos), el contorno queda fijo y el tiempo no corre. */
  get relojParpadeo(): RelojParpadeo | null {
    return this._relojParpadeo;
  }
  /** T59: al cambiar de hoja la sesión llega antes que el reloj; con él, la cuenta de esta hoja empieza a refrescarse. */
  set relojParpadeo(r: RelojParpadeo | null) {
    this._relojParpadeo = r;
    if (this._simulacion) this.refrescoCuenta.conectar(r, this.fuenteCuenta);
  }
  /** Se avisa cuando cambia la simulación: entrar, salir, pulsar o soltar (para la barra de estado). */
  alCambiarSimulacion: (() => void) | null = null;
  private readonly ocultaParpadeo = (id: string) => this.parpadeo.oculta(id);
  /** La ventana está oculta (T59): la cuenta no pide cuadros. En Node (tests y bancos), nunca. */
  ventanaOculta: () => boolean = () => typeof document !== "undefined" && document.visibilityState === "hidden";
  /** Las cuentas de los KT que corren en esta hoja, para el refresco (T59, ajuste 1: las de otra hoja no piden cuadros). */
  private readonly fuenteCuenta: FuenteCuenta = {
    restantes: () => {
      const s = this._simulacion;
      if (!s || !s.corre || this.ventanaOculta()) return [];
      const r: number[] = [];
      for (const c of s.cuentas()) if (this.escena.obtener(c.comp)) r.push(c.restante);
      return r;
    },
    tiempo: () => this._simulacion?.tiempoAhora ?? 0,
  };
  /** Un turno para todas las cuentas a la vista (T59): pide un cuadro cuando cambia un texto. */
  private readonly refrescoCuenta = new RefrescoCuenta(() => this.vista?.invalidar());
  /** Las cuentas del último cuadro (T69): una nueva espera a que su mosaico deje de mostrar el tiempo. */
  private cuentasVistas: CuentasVistas = new Map();
  /** Anillos de la selección única (R7, R8 y R11): x, y seguidos, y de qué cambio y selección son. */
  private anillos: { clave: string; puntos: number[] } = { clave: "", puntos: [] };
  /** La nota del último renombrado, con el id del componente; se borra con el próximo cambio o selección. */
  private notaRenombre: { id: string; nota: NotaRenombre } | null = null;
  /** La nota del renombrado que se está ejecutando: pasa a `notaRenombre` al reflejar su cambio. */
  private notaPendiente: { id: string; nota: NotaRenombre } | null = null;

  constructor(
    readonly documento: Documento = documentoNuevo(),
    /**
     * La hoja que se dibuja: su índice o la hoja misma. Si existe, el editor
     * la sigue por objeto (I4a): sigue siendo la suya aunque se reordenen.
     */
    hoja: RefHoja = 0,
    /**
     * `modificado`: una copia recuperada, con cambios sin guardar y sin nada que deshacer (T23, D7).
     * `r11`: cómo va R11 en reposo (los tests cambian el umbral y quién programa los tramos).
     * `historial`: el del documento, compartido con los editores de las otras hojas (I4a); sin él, uno propio.
     * `etiquetas`: las del documento (I4b), para los avisos que miran todas las hojas; sin ellas, solo esta.
     * `referencias`: las bobinas y contactos del documento (I4b2), compartidas; sin ellas, unas propias.
     */
    opciones: OpcionesHistorial & {
      r11?: OpcionesR11;
      historial?: Historial;
      etiquetas?: EtiquetasDocumento;
      referencias?: ReferenciasDocumento;
    } = {},
  ) {
    this.hojaEditada = resolverHoja(documento, hoja);
    this.refHoja = this.hojaEditada ?? hoja;
    if (opciones.historial && opciones.historial.documento !== documento) throw new Error("El historial es de otro documento.");
    this.historial = opciones.historial ?? new Historial(documento, opciones);
    this.etiquetas = new EtiquetasHoja(documento, this.refHoja);
    this.referencias = new ReferenciasHoja(documento, this.refHoja, opciones.referencias);
    const h = this.hojaEditada;
    this.bornesConCable = new BornesConCable(h?.cables ?? []);
    // Antes de la escena: `aEscena` toma de acá qué componentes llevan contorno.
    this.avisos = new AvisosHoja(documento, this.refHoja, this.bornesConCable, opciones.r11, opciones.etiquetas ?? null);
    for (const c of this.componentesHoja()) this.escena.agregar(c.id, this.aEscena(c));
    const indice = h ? indexarHoja(h) : { componentes: new Map<string, Componente>(), cables: new Map<string, Cable>() };
    this.indiceHoja = { componentes: new Map(indice.componentes), cables: new Map(indice.cables) };
    this.uniones = new Uniones(this.indiceHoja, h?.cables ?? []);
    this.consulta = new ConsultaEscena(this.escena, () => this.indiceHoja.cables);
    if (h && h.cables.length > 0) {
      for (const w of h.cables) {
        const c = this.cableEscena(indice, w);
        if (c) this.escena.ponerCable(w.id, c);
      }
    }
    for (const u of this.uniones.todas()) this.escena.ponerUnion(u);
    this.escena.ponerDibujos(h?.dibujos ?? []);
    this.reflejarPlano();
    // R11 (T29): con la escena armada, la hoja entera por su índice espacial, en reposo (D6-A). Sin contornos que rehacer.
    this.avisos.alTerminarR11 = (c) => this.alTerminarR11(c);
    this.avisos.iniciarR11(this.indiceHoja, this.consulta);
    this.seleccionar = new HerramientaSeleccionar(
      this.escena,
      () => this._seleccion,
      (ids) => this.motivoArrastre(ids),
      (ids, dx, dy) => this.comandoArrastre(ids, dx, dy),
      {
        extremoEn: (x, y, escala) => this.extremoAgarrable(x, y, escala),
        crear: (x, y, escala) => this.comandoReconexion(x, y, escala),
      },
      () => this.dibujoConTiradores(),
    );
  }

  /**
   * Índice y consulta de la hoja para planear mover, girar y espejar (T14a):
   * los del editor, con el índice espacial de la escena, siempre al día con
   * el documento.
   */
  readonly entornoPlan = (): EntornoPlan => ({ indice: this.indiceHoja, consulta: this.consulta });

  /** La herramienta que recibe los eventos: la elegida, o la de selección. */
  get activa(): Herramienta {
    return this.herramienta ?? this.seleccionar;
  }

  /** La herramienta cable, si es la activa. */
  get cable(): HerramientaCable | null {
    return this.herramienta instanceof HerramientaCable ? this.herramienta : null;
  }

  /** La herramienta Colocar, si es la activa. */
  get colocar(): HerramientaColocar | null {
    return this.herramienta instanceof HerramientaColocar ? this.herramienta : null;
  }

  /** La previa de pegar (T16), si es la herramienta activa. */
  get pegando(): HerramientaPegar | null {
    return this.herramienta instanceof HerramientaPegar ? this.herramienta : null;
  }

  /** La herramienta Línea o Rectángulo (T65), si es la activa. */
  get dibujando(): HerramientaDibujo | null {
    return this.herramienta instanceof HerramientaDibujo ? this.herramienta : null;
  }

  /** La herramienta Texto (T66), si es la activa. */
  get escribiendo(): HerramientaTexto | null {
    return this.herramienta instanceof HerramientaTexto ? this.herramienta : null;
  }

  /** Hay un cable en curso con la herramienta W. */
  get enTramo(): boolean {
    return this.cable?.enTramo ?? false;
  }

  /**
   * Contador de cambios del documento (sube con cada comando, deshacer y
   * rehacer, en cualquier hoja: es el del historial, I4a).
   */
  get cambios(): number {
    return this.historial.cambios;
  }

  /** Índice de la hoja que se dibuja (I4a: cambia si se reordenan las hojas). */
  get hoja(): number {
    return indiceDeHoja(this.documento, this.refHoja);
  }

  /** La hoja que se dibuja, si sigue en el documento. */
  private hojaActual(): Hoja | undefined {
    return resolverHoja(this.documento, this.refHoja);
  }

  /**
   * Pista para la barra de estado: la de la herramienta cable, por qué no se
   * puede colocar o soltar donde está el cursor, o cuántos cables se
   * acomodan al soltar. Null si no hay nada que decir: se limpia sola al
   * volver a una posición que vale.
   */
  get pista(): string | null {
    return this.cable?.pista ?? this.dibujando?.pista ?? this.escribiendo?.pista ?? this.colocar?.pista ?? this.pegando?.pista ?? this.pistaReconexion() ?? (this.seleccionar.estirando?.fuera ? MENSAJE_DIBUJO_FUERA : this.pistaArrastre());
  }

  /** Cursor de un tirador (T65b): debajo del mouse o arrastrándose; "" si no hay o con una herramienta. */
  get cursorTirador(): string {
    return this.herramienta || !this.dibujoConTiradores() ? "" : this.seleccionar.cursorTirador;
  }

  /** Hay un dibujo trazándose (T65) o estirándose (T65b): Mayús y la cámara cambian lo que se ve. */
  get trazando(): boolean {
    return this.dibujando?.enGesto || this.estirado !== null;
  }

  /** El dibujo que muestra tiradores (T65b): el único elegido, si es una línea o un rectángulo, en Editar. */
  private dibujoConTiradores(): Dibujo | null {
    if (this._seleccion.size !== 1 || this._simulacion || this.escena.cantidadDibujos === 0) return null;
    const [id] = this._seleccion;
    const d = this.escena.obtenerDibujo(id!);
    return d && d.tipo !== "texto" ? d : null;
  }

  /** Hay una reconexión de un extremo libre en curso (cursor en cruz). */
  get reconectando(): boolean {
    return this.reconexion !== null;
  }

  /** Lo que dibuja la previa de la reconexión en curso; null si no hay. */
  get dibujoReconexion(): DibujoCableEnCurso | null {
    return this.reconexion?.previa?.dibujo ?? null;
  }

  /** El cursor está sobre un extremo libre que se puede agarrar, sin gesto ni herramienta (cursor de mano). */
  get sobreExtremo(): boolean {
    return !this.herramienta && this.seleccionar.sobreExtremo !== null;
  }

  /** Ids seleccionados. */
  get seleccion(): ReadonlySet<string> {
    return this._seleccion;
  }

  /** Hay un arrastre de la selección en curso (para no deshacer ni rotar en el medio). */
  get arrastrando(): boolean {
    return this.arrastre !== null;
  }

  /**
   * Cambia la selección. Los ids que no están en la hoja se ignoran. Solo
   * pide un cuadro (la capa dinámica): la estática no cambia.
   */
  seleccionarIds(ids: Iterable<string>): void {
    const nueva = new Set<string>();
    for (const id of ids) if (this.escena.existe(id)) nueva.add(id);
    const actual = this._seleccion;
    if (nueva.size === actual.size && [...nueva].every((id) => actual.has(id))) return;
    this.limpiarCruces();
    this._seleccion = nueva;
    this.notaRenombre = null;
    this.alCambiarSeleccion?.();
    this.vista?.invalidar();
  }

  /**
   * Resumen de la selección para el panel de propiedades. Se pide cuando
   * cambia la selección o algo seleccionado, no por cuadro: el rectángulo de
   * selección cambia la selección recién al soltar. Con varios, una pasada por
   * la hoja; el conteo de red, solo con una única fuente.
   */
  resumenSeleccion(): ResumenSeleccion {
    const cantidad = this._seleccion.size;
    if (cantidad === 0) return SIN_SELECCION;
    // Una pasada por los componentes y otra por los cables de la hoja.
    let componentes = 0;
    let cables = 0;
    let etiqueta: string | null = null;
    let rot: number | null = null;
    let unico: Componente | null = null;
    let unicoCable: Cable | null = null;
    for (const c of this.componentesHoja()) {
      if (!this._seleccion.has(c.id)) continue;
      if (componentes === 0) {
        etiqueta = c.etiqueta;
        rot = c.rot;
        unico = c;
      } else {
        if (etiqueta !== c.etiqueta) etiqueta = null;
        if (rot !== c.rot) rot = null;
      }
      componentes++;
    }
    for (const w of this.cablesHoja()) {
      if (!this._seleccion.has(w.id)) continue;
      if (cables === 0) unicoCable = w;
      cables++;
    }
    const base: ResumenSeleccion = { cantidad, componentes, cables, dibujos: cantidad - componentes - cables, texto: null, cable: null, unico: null, varios: null };
    if (base.dibujos > 0) {
      const trazos = new Set(this.trazados().map((d) => d.trazo));
      if (trazos.size > 0) base.trazo = trazos.size > 1 ? "varios" : [...trazos][0];
    }
    if (cantidad > 1) return { ...base, varios: { etiqueta, rot } };
    if (base.dibujos === 1) {
      const [id] = this._seleccion;
      const d = this.escena.obtenerDibujo(id!);
      return d?.tipo === "texto" ? { ...base, texto: { id: d.id, texto: d.texto, tamano: d.tamano } } : base;
    }
    if (unicoCable) {
      const w = unicoCable;
      return {
        ...base,
        cable: { id: w.id, desde: this.extremoResumen(w.desde), hasta: this.extremoResumen(w.hasta), avisos: this.avisos.de(w.id) },
      };
    }
    if (!unico) return base;
    const c = unico;
    const def = buscarSimbolo(c.tipo) ?? SIMBOLO_DESCONOCIDO;
    // La etiqueta es el nombre de la red solo en Fase y Neutro; en la trifásica es libre (T34, D1-A).
    const esFuente = nombraRed(def);
    const nota = this.notaRenombre;
    return {
      ...base,
      unico: {
        id: c.id,
        nombre: def.nombre,
        etiqueta: c.etiqueta,
        rot: c.rot,
        espejado: c.espejado,
        esFuente,
        otrasEnRed: esFuente ? this.otrasEnRed(c) : 0,
        avisos: this.avisos.de(c.id),
        renombre: nota && nota.id === c.id ? nota.nota : null,
        contactos: esBobina(def) ? (this.referencias.filas(c.id) ?? SIN_FILAS) : null,
        bobinas: sigueABobina(def) ? this.referencias.bobinasDe(c.etiqueta) : null,
        hoja: this.referencias.indice,
        tiempo: this.tiempoResumen(c, def),
      },
    };
  }

  /**
   * El estado en Simular del único componente seleccionado (I3), para el
   * panel; null en Editar o sin un único componente seleccionado. No recorre
   * la hoja: el índice de la netlist se arma una vez por sesión. Quien lo
   * pide lo junta en un cuadro (`PedidoEstado`), nunca por iteración del motor.
   */
  estadoSeleccionado(): EstadoComponente | null {
    const s = this._simulacion;
    if (!s || this._seleccion.size !== 1) return null;
    const [id] = this._seleccion;
    if (!this.escena.obtener(id!)) return null; // un cable
    const sim = s.sim;
    if (this.indiceSim?.netlist !== sim.netlist) this.indiceSim = indiceEstado(sim.netlist);
    return estadoDe(sim, this.indiceSim, id!);
  }

  /** Un extremo para el panel: en un borne, la etiqueta del componente (o su id, si no tiene). */
  private extremoResumen(e: Extremo): ExtremoResumen {
    if (e.tipo !== "borne") return { tipo: e.tipo };
    const c = this.componentesHoja().find((k) => k.id === e.comp);
    return { tipo: "borne", etiqueta: c?.etiqueta || e.comp, borne: e.borne };
  }

  /** Cuántas otras fuentes del documento (todas las hojas) tienen el mismo nombre de red que `f`. */
  private otrasEnRed(f: Componente): number {
    const red = normalizarEtiqueta(f.etiqueta);
    let n = 0;
    for (const hoja of this.documento.hojas) {
      for (const c of hoja.componentes) {
        if (c.id === f.id || normalizarEtiqueta(c.etiqueta) !== red) continue;
        if (nombraRed(buscarSimbolo(c.tipo))) n++;
      }
    }
    return n;
  }

  // ── Simular (T32, E-A) ────────────────────────────────────────────────────
  // La sesión no es documento: entrar, pulsar, soltar y salir no ejecutan
  // Comandos ni tocan el historial (sin «•» ni copia de recuperación).

  /** La sesión de Simular; null en Editar. */
  get simulacion(): SesionSimulacion | null {
    return this._simulacion;
  }

  /**
   * Entra a Simular (F5, D4-A): termina la herramienta activa y arma la sesión
   * sobre todas las hojas del documento (I4b, `hojasUnidas`: una sola
   * simulación; con una hoja, la de siempre). Con errores no entra y los
   * devuelve; si entra, null. Es la entrada que mide S1 (S-A); `marcar`, como
   * en `entrarSimulacion`. Con `opciones.pausada` entra en Pausa (I1b, D9 A).
   */
  entrarSimulacion(marcar?: () => void, opciones: OpcionesSimulacion = {}): readonly Aviso[] | null {
    // Lo que se escribía en un texto (T66) se confirma; pasado del tope, se revierte y avisa (aj. 3).
    this.confirmarTexto("salir");
    this.cancelarHerramienta();
    // T57: el tiempo corre con el reloj de la ventana (el del parpadeo); sin él (bancos, tests), no corre.
    const r = SesionSimulacion.entrar(hojasUnidas(this.documento), opciones, marcar, this.relojParpadeo);
    if (!r.ok) return r.errores;
    this.mostrarSimulacion(r.sesion, true); // D-I2-4 A: lo que dispara al entrar también parpadea
    return null;
  }

  /**
   * Esta hoja pasa a la vista en medio de una simulación (I4b): toma la
   * sesión, que es de todo el documento, y dibuja su estado una vez. Lo
   * disparado mientras no se veía queda con el contorno fijo, sin parpadeo
   * (D-I4b-5 A). La sesión no cambia.
   */
  conectarSimulacion(sesion: SesionSimulacion): void {
    if (this._simulacion === sesion) return;
    this.cancelarHerramienta();
    if (this._simulacion) this.salirSimulacion();
    this.mostrarSimulacion(sesion, false);
  }

  /** Vencieron KT con un turno del reloj (T57): se dibuja lo que cambió, una vez. */
  private alVencerSimulacion(): void {
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
  }

  /** La ventana vuelve a verse (T57, D-T57-1 A): la sesión procesa lo atrasado ya; la cuenta (T59), al día. */
  despertarSimulacion(): void {
    const s = this._simulacion;
    if (!s) return;
    s.despertar();
    this.refrescoCuenta.actualizar();
    if (s.sim.vencen.length > 0) this.vista?.invalidar();
  }

  /** Las cuentas de esta hoja con su texto (T59), congeladas en Pausa; vacío fuera de Simular. */
  textosCuenta(): { comp: string; texto: string }[] {
    const s = this._simulacion;
    if (!s) return [];
    const r: { comp: string; texto: string }[] = [];
    for (const c of s.cuentas()) if (this.escena.obtener(c.comp)) r.push({ comp: c.comp, texto: textoCuenta(c.restante) });
    return r;
  }

  /** Hay un turno de refresco de la cuenta programado (T59). */
  get refrescandoCuenta(): boolean {
    return this.refrescoCuenta.programado;
  }

  /** Toma `sesion` y la dibuja en la escena entera (T33, I-A); `parpadea`: lo que disparó en ella parpadea. */
  private mostrarSimulacion(sesion: SesionSimulacion, parpadea: boolean): void {
    // En Simular los dibujos no se eligen (D-DD-5 A): los que estaban elegidos salen de la selección.
    if (this.escena.cantidadDibujos > 0) this.seleccionarIds([...this._seleccion].filter((id) => !this.escena.esDibujo(id)));
    this._simulacion = sesion;
    sesion.alVencer = () => this.alVencerSimulacion();
    const d = dibujoDe(sesion.sim);
    aplicarDibujo(this.escena, null, d);
    this.dibujoSim = d;
    this.escena.simulando = true;
    this.invalidarEscenaEntera();
    this.refrescoCuenta.conectar(this.relojParpadeo, this.fuenteCuenta);
    if (parpadea) this.anotarDisparos(sesion, d.disparados);
    else if (d.disparados.length > 0) {
      this._disparados = d.disparados;
      this.parpadeo.conservar(d.disparados);
    }
    this.alCambiarSimulacion?.();
  }

  /**
   * Vuelve a Editar: la sesión se descarta, también con algo apretado, y su
   * reloj se corta (T57). Con `sigue`, la sesión pasa al editor de otra hoja
   * (I4b): su reloj sigue y avisa al editor nuevo.
   */
  salirSimulacion(sigue = false): void {
    const s = this._simulacion;
    if (!s) return;
    if (sigue) s.alVencer = null;
    else s.terminar();
    this.refrescoCuenta.cortar();
    this._simulacion = null;
    this.indiceSim = null;
    this.parpadeo.cortar();
    this._disparados = SIN_DISPAROS;
    // T33 (I-A): vuelve el dibujo de Editar, en la escena entera.
    this.escena.limpiarEstado();
    this.escena.simulando = false;
    this.dibujoSim = null;
    this.invalidarEscenaEntera();
    this.alCambiarSimulacion?.();
  }

  /**
   * El editor deja de mostrarse (Abrir, Nuevo, otra escena o cerrar el
   * lienzo): termina la simulación y el parpadeo, y suelta la vista, el reloj
   * y los avisos a la interfaz.
   */
  desconectar(): void {
    this.salirSimulacion();
    this.alCambiarSimulacion = null;
    this.relojParpadeo = null;
    this.vista = null;
    this.alCambiarHerramienta = null;
    this.alCambiarSeleccion = null;
    this.alCambiarHistorial = null;
    this.alCambiarAvisos = null;
    this.alAvisar = null;
    this.alCambiarPista = null;
  }

  /** Las protecciones con el contorno de lo disparado (I2). */
  get disparados(): readonly string[] {
    return this._disparados;
  }

  /** El contorno de lo disparado de `id` se ve en este momento (el parpadeo puede tenerlo apagado). */
  contornoDisparo(id: string): boolean {
    return this._disparados.includes(id) && !this.parpadeo.oculta(id);
  }

  /** Hay un parpadeo en curso (I2). */
  get parpadeando(): boolean {
    return this.parpadeo.activo;
  }

  /**
   * Los contornos de lo disparado después de una operación (I2): lo rearmado
   * deja de parpadear y lo que disparó en ella empieza. Sale de los avisos,
   * no de comparar estados: lo que se rearma y vuelve a disparar en el mismo
   * clic, o el segundo polo de un fusible, también parpadea.
   */
  private anotarDisparos(s: SesionSimulacion, disparados: readonly string[]): void {
    if (disparados.length === 0 && this._disparados.length === 0) return;
    this._disparados = disparados;
    this.parpadeo.conservar(disparados);
    // Solo lo de esta hoja (I4b): lo que dispara en otra no pide redibujos acá; al verla, queda fijo (D-I4b-5 A).
    const nuevos = s.nuevos.flatMap((a) =>
      (a.tipo === "disparo" || a.tipo === "disparo_corto" || a.tipo === "disparo_falta" || a.tipo === "fundido") && disparados.includes(a.comp) && this.escena.obtener(a.comp) ? [a.comp] : [],
    );
    if (nuevos.length > 0 && this.relojParpadeo) this.parpadeo.empezar(nuevos, this.relojParpadeo);
    this.vista?.invalidar();
  }

  /** Rehace la escena entera por un cambio de estado de la simulación (I-A). */
  private invalidarEscenaEntera(): void {
    const k = this.escena.caja;
    this.invalidarEstado(k ? [k] : []);
  }

  /** Cambió el estado de la simulación en `cajas` (D8-A): solo esa parte, sin mosaicos de otro zoom (ajuste 2). */
  private invalidarEstado(cajas: readonly Caja[]): void {
    const v = this.vista;
    if (!v) return;
    if (v.invalidarEstado) v.invalidarEstado(cajas);
    else for (const k of cajas) v.invalidarRegion(k);
  }

  /** Después de pulsar o soltar: dibuja solo lo que cambió (D8-A). */
  private actualizarDibujoSim(): void {
    const s = this._simulacion;
    if (!s) return;
    const d = dibujoDe(s.sim);
    const cajas = aplicarDibujo(this.escena, this.dibujoSim, d);
    this.dibujoSim = d;
    this.invalidarEstado(cajas);
    this.anotarDisparos(s, d.disparados);
    // T59: con KT, la cuenta pudo arrancar, cortarse o vencer: el texto cambia en este mismo cuadro.
    if (s.sim.vencen.length > 0) {
      this.vista?.invalidar();
      this.refrescoCuenta.actualizar();
    }
  }

  /**
   * El pulsador o la protección (T44) bajo (x, y) en Simular, con la
   * tolerancia del clic de Editar (P-A); null si no hay.
   */
  private clicableEn(x: number, y: number, escala: number): string | null {
    const s = this._simulacion;
    if (!s) return null;
    const id = this.escena.componenteEnPunto(x, y, TOLERANCIA_PX / escala);
    return id !== null && (s.esPulsable(id) || s.esProteccion(id)) ? id : null;
  }

  /** Hay un pulsador o una protección bajo (x, y) en Simular (cursor de mano). */
  sobrePulsador(x: number, y: number, escala: number): boolean {
    return this.clicableEn(x, y, escala) !== null;
  }

  /**
   * Lo que toca un clic en (x, y) del componente `id` (T44): la zona de
   * disparo y el polo, en coordenadas del símbolo (girado y espejado).
   */
  private toqueEn(id: string, x: number, y: number, tolerancia: number): Toque {
    const c = this.indiceHoja.componentes.get(id);
    const def = c ? buscarSimbolo(c.tipo) : undefined;
    if (!c || !def) return { disparo: false, polo: 0 };
    return zonaDeClic(def, c.x, c.y, { rotacion: c.rot, espejado: c.espejado }, x, y, tolerancia);
  }

  /**
   * El botón se aprieta en (x, y) en Simular (D5-B): el pulsador de ahí se
   * mantiene o, con Mayús, se fija; uno fijado se suelta. En una protección
   * (T44), el clic la maneja según la zona tocada (`SesionSimulacion.tocar`).
   * Devuelve si cambió algo. No es un gesto: F5 sale aunque haya algo
   * apretado (ajuste 4).
   */
  presionarSimulacion(x: number, y: number, escala: number, mayus: boolean): boolean {
    const s = this._simulacion;
    if (!s) return false;
    // D8 A (I3): el clic además selecciona lo que toca, sea clicable o no; en vacío, deselecciona (D-I3-2 A).
    const tocado = this.escena.componenteEnPunto(x, y, TOLERANCIA_PX / escala);
    this.seleccionarIds(tocado === null ? [] : [tocado]);
    const id = this.clicableEn(x, y, escala);
    if (id === null) return false;
    const hecho = s.esPulsable(id) ? s.presionar(id, mayus) : s.tocar(id, this.toqueEn(id, x, y, TOLERANCIA_PX / escala));
    if (!hecho) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /**
   * Un clic en la protección `id` con `toque` (T44), sin buscarla por el
   * punto: para el banco y el humo. Devuelve si cambió algo.
   */
  tocarProteccion(id: string, toque: Toque = { disparo: false, polo: 0 }): boolean {
    const s = this._simulacion;
    if (!s || !s.tocar(id, toque)) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /** Se soltó el botón (en cualquier lado) o se cortó el puntero: vuelve el mantenido. */
  soltarSimulacion(): boolean {
    if (!this._simulacion?.soltarBoton()) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /** La ventana perdió el foco (M-A): se suelta el mantenido; los fijados siguen. */
  perderVentanaSimulacion(): boolean {
    if (!this._simulacion?.perderVentana()) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /** Pasa a Pausa (I1b). Devuelve si cambió algo. */
  pausarSimulacion(): boolean {
    return this.operarSimulacion((s) => s.pausar());
  }

  /** Vuelve a Play (I1b): se mueven las bobinas que esperaban. Devuelve si cambió algo. */
  reanudarSimulacion(): boolean {
    return this.operarSimulacion((s) => s.reanudar());
  }

  /** Un Paso (I1b): se mueve una bobina y se dibuja lo que cambió. Devuelve si cambió algo. */
  pasoSimulacion(): boolean {
    return this.operarSimulacion((s) => s.paso());
  }

  private operarSimulacion(operar: (s: SesionSimulacion) => boolean): boolean {
    const s = this._simulacion;
    if (!s || !operar(s)) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /**
   * Pulsa o suelta el pulsador `id` como un clic sobre él (D5-B), sin buscarlo
   * por el punto: para el banco (S4) y el humo. Devuelve si cambió algo.
   */
  presionarPulsador(id: string, mayus = false): boolean {
    const s = this._simulacion;
    if (!s || !s.presionar(id, mayus)) return false;
    this.actualizarDibujoSim();
    this.alCambiarSimulacion?.();
    return true;
  }

  /**
   * Hay un gesto del puntero en curso: rectángulo o arrastre de la selección,
   * un arrastre desde la paleta o un trazo de Línea o Rectángulo. F5 no cambia de modo en el medio. Un
   * pulsador mantenido en Simular no es un gesto (ajuste 4 de T32).
   */
  get enGesto(): boolean {
    return this.seleccionar.enGesto || this.arrastre !== null || this.colocar?.modo === "arrastre" || (this.cable?.enGesto ?? false) || (this.dibujando?.enGesto ?? false);
  }

  /**
   * Cambia la etiqueta de un componente con un solo `CambiarEtiquetas` (un
   * paso de deshacer). Si es una bobina, sus contactos la siguen cuando se
   * cumplen las cuatro condiciones de `planRenombrarBobina` (T17,
   * D-manuales b), y el panel muestra una nota con lo que pasó. El texto
   * llega ya validado y normalizado por el panel. No hace nada (y devuelve
   * false) si el valor es el mismo, si el componente ya no está en la hoja o
   * en medio de un gesto.
   */
  cambiarEtiqueta(id: string, etiqueta: string): boolean {
    if (this.enGesto) return false;
    const c = this.componentesHoja().find((k) => k.id === id);
    if (!c || c.etiqueta === etiqueta) return false;
    const { comando, plan } = this.etiquetas.renombrar(id, etiqueta);
    if (!comando) return false;
    const contactos = plan.cambios.size - (plan.cambios.has(id) ? 1 : 0);
    if (contactos > 0 || plan.motivo !== null) {
      const vieja = normalizarEtiqueta(c.etiqueta);
      this.notaPendiente = { id, nota: { vieja, nueva: plan.cambios.get(id) ?? vieja, contactos, motivo: plan.motivo } };
    }
    try {
      this.ejecutar(comando);
    } finally {
      this.notaPendiente = null;
    }
    return true;
  }

  /**
   * Cambia un parámetro de un componente de la hoja con un `CambiarParametro`
   * (T58: el tiempo del KT), un paso de deshacer. El valor llega validado.
   * No hace nada (y devuelve false) en Simular, en medio de un gesto, si el
   * componente ya no está en la hoja o si el valor es el mismo.
   */
  cambiarParametro(id: string, clave: string, valor: string): boolean {
    if (this.enGesto || this._simulacion) return false;
    const c = this.componentesHoja().find((k) => k.id === id);
    if (!c || c.params[clave] === valor) return false;
    this.ejecutar(new CambiarParametro(id, clave, valor));
    return true;
  }

  // ── Texto (T66, docs/plan-T66.md) ─────────────────────────────────────────
  // El borrador vive acá: la capa dinámica lo dibuja y el panel le pasa cada
  // tecla. Escribir no toca el documento; confirmar es un paso (o ninguno).

  /** El texto que se escribe; null si no hay. */
  get textoEnEdicion(): ResumenTexto | null {
    const b = this.borrador;
    if (!b) return null;
    const { caracteres, lineas } = cuentaTexto(b.texto);
    return { nuevo: b.id === null, texto: b.texto, tamano: b.tamano, caracteres, lineas, error: pasaLimite(b.texto) ? ERROR_TEXTO_LIMITE : null };
  }

  /** Las líneas y los rectángulos elegidos: lo que tiene trazo. */
  private trazados(): Exclude<Dibujo, DibujoTexto>[] {
    return (this.hojaEditada?.dibujos ?? []).filter((d) => d.tipo !== "texto" && this._seleccion.has(d.id)) as Exclude<Dibujo, DibujoTexto>[];
  }

  /**
   * El trazo de todas las líneas y los rectángulos elegidos (T67, D3 A), en un
   * paso; lo demás elegido queda igual. Devuelve si hubo un paso: si ya lo
   * tenían todos, no.
   */
  cambiarTrazo(trazo: Trazo): boolean {
    if (this._simulacion || this.enGesto) return false;
    const comandos = this.trazados()
      .filter((d) => d.trazo !== trazo)
      .map((d) => new CambiarDibujo(d.id, { trazo }));
    if (comandos.length === 0) return false;
    this.agrupar(comandos);
    return true;
  }

  // ── El marco (T68) ───────────────────────────────────────────────────────

  /**
   * Pone el marco con ese papel, centrado en lo dibujado, o lo saca (null), en
   * un paso; con el papel que ya tiene, solo lo centra. Devuelve si hubo un
   * paso: si queda igual, no.
   */
  cambiarMarco(papel: Pick<Plano, "tamano" | "orientacion"> | null): boolean {
    const h = this.hojaActual();
    if (this._simulacion || this.enGesto || !h) return false;
    const antes = h.plano ?? null;
    const p = papel && planoCentrado(papel.tamano, papel.orientacion, this.escena.cajaOcupada());
    if (p === antes || (p && antes && p.tamano === antes.tamano && p.orientacion === antes.orientacion && p.x === antes.x && p.y === antes.y)) return false;
    this.ejecutar(new CambiarPlano(p, this.hoja));
    return true;
  }

  /** Lleva a la escena el marco del documento, si es otro, y rehace lo que pisaba y lo que pisa. */
  private reflejarPlano(): void {
    const h = this.hojaActual();
    const plano = h?.plano ?? null;
    if (plano === this.escena.plano) return;
    for (const k of this.escena.ponerPlano(plano, () => datosRotulo(this.documento, h!))) this.vista?.invalidarRegion(k);
  }

  /** Cambió un dato del rótulo (del documento o de sus hojas): se rehace solo su caja. Sin marco, nada. */
  refrescarRotulo(): void {
    if (this.escena.plano) this.vista?.invalidarRegion(cajaRotulo(this.escena.plano));
  }

  /** Hay un texto que se escribe. */
  get enEdicionTexto(): boolean {
    return this.borrador !== null;
  }

  /** El tamaño con que empieza un texto nuevo: el último elegido. */
  get tamanoTextoNuevo(): TamanoTexto {
    return this.tamanoNuevo;
  }

  /** `id` es un texto de la hoja. */
  esTexto(id: string): boolean {
    return this.escena.obtenerDibujo(id)?.tipo === "texto";
  }

  /** Empieza un texto nuevo con el ancla en (x, y), ya en la grilla. Lo que se escribía antes se confirma. */
  empezarTexto(x: number, y: number): boolean {
    if (this._simulacion || this.enGesto) return false;
    if (this.borrador) this.confirmarTexto("salir");
    this.borrador = { id: null, x, y, texto: "", tamano: this.tamanoNuevo, base: null };
    this.vista?.invalidar();
    this.alCambiarTexto?.(true);
    return true;
  }

  /**
   * Empieza a editar el texto `id` de la hoja: sale de la capa estática y la
   * dinámica dibuja el borrador. `foco`: el campo del panel tiene que tomarlo
   * (doble clic, herramienta); no, si ya lo tiene. False si no es un texto.
   */
  editarTexto(id: string, foco = true): boolean {
    if (this._simulacion || this.enGesto) return false;
    if (this.borrador?.id === id) {
      if (foco) this.alCambiarTexto?.(true);
      return true;
    }
    const d = this.escena.obtenerDibujo(id);
    if (d?.tipo !== "texto") return false;
    if (this.borrador) this.confirmarTexto("salir");
    this.borrador = { id, x: d.x, y: d.y, texto: d.texto, tamano: d.tamano, base: { texto: d.texto, tamano: d.tamano } };
    for (const k of this.escena.ocultarDibujo(id)) this.vista?.invalidarRegion(k);
    this.vista?.invalidar();
    this.alCambiarTexto?.(foco);
    return true;
  }

  /** Lo escrito en el campo (cada tecla): solo el borrador y un cuadro de la capa dinámica. */
  escribirTexto(texto: string): void {
    const b = this.borrador;
    if (!b) return;
    const t = normalizarSaltos(texto);
    if (t === b.texto) return;
    b.texto = t;
    this.vista?.invalidar();
    this.alCambiarTexto?.(false);
  }

  /** Elige el tamaño del borrador; también es el de los textos nuevos que siguen. */
  elegirTamanoTexto(t: TamanoTexto): void {
    this.tamanoNuevo = t;
    const b = this.borrador;
    if (!b || b.tamano === t) return;
    b.tamano = t;
    this.vista?.invalidar();
    this.alCambiarTexto?.(false);
  }

  /** El tamaño de un texto de la hoja sin estar escribiéndolo: un `CambiarDibujo`, un paso. */
  cambiarTamanoTexto(id: string, t: TamanoTexto): boolean {
    if (!this.editarTexto(id, false)) return false;
    this.elegirTamanoTexto(t);
    return this.confirmarTexto("enter") === "aplicado";
  }

  /**
   * Deja lo escrito en la hoja: un `colocarDibujo` o un `CambiarDibujo`, un
   * paso; igual o en blanco, ninguno (D4 A). Pasado del tope (D3 A): con
   * "enter" sigue la edición; con "salir" (perder el foco, entrar a Simular,
   * cambiar de hoja) se revierte y avisa (aj. 3).
   */
  confirmarTexto(modo: "enter" | "salir"): FinTexto {
    const b = this.borrador;
    if (!b) return "nada";
    if (pasaLimite(b.texto)) {
      if (modo === "enter") return "error";
      this.terminarBorrador();
      this.alAvisar?.(AVISO_TEXTO_LIMITE);
      return "revertido";
    }
    const comando = comandoDeBorrador(this.documento, this.hoja, b);
    if (!comando) {
      this.terminarBorrador();
      return b.base && b.texto !== b.base.texto ? "revertido" : "sinCambios";
    }
    this.confirmandoTexto = true;
    try {
      this.ejecutar(comando);
    } finally {
      this.confirmandoTexto = false;
      this.terminarBorrador();
    }
    return "aplicado";
  }

  /** Esc: nada queda; el texto de la hoja vuelve a verse como estaba (aj. 6). */
  cancelarTexto(): boolean {
    if (!this.borrador) return false;
    this.terminarBorrador();
    return true;
  }

  private terminarBorrador(): void {
    const b = this.borrador;
    if (!b) return;
    this.borrador = null;
    if (b.id !== null) for (const k of this.escena.mostrarDibujo(b.id)) this.vista?.invalidarRegion(k);
    this.vista?.invalidar();
    this.alCambiarTexto?.(false);
  }

  /**
   * Doble clic en Editar (T66, D-DD-6 A): si el clic lo gana un texto (cable >
   * símbolo > dibujo), queda elegido y se edita en el panel. Si gana otra
   * cosa, nada. Con una herramienta, en Simular o en un gesto, nada.
   */
  dobleClic(x: number, y: number, escala: number): boolean {
    if (this._simulacion || this.herramienta || this.enGesto) return false;
    const id = this.escena.idEnPunto(x, y, TOLERANCIA_PX / escala);
    if (id === null || !this.esTexto(id)) return false;
    this.seleccionarIds([id]);
    return this.editarTexto(id);
  }

  /**
   * El tiempo que muestra el panel (T58, D-T58-1 A): en una bobina KT, el
   * suyo; en un contacto que sigue a una bobina, el de la única bobina KT con
   * su etiqueta, en cualquier hoja (sin ella, repetida o de otro tipo: null).
   * Sin `tiempo` escrito, el de colocar, que es con el que simula.
   */
  private tiempoResumen(c: Componente, def: DefinicionSimbolo): ResumenTiempo | null {
    if (esBobina(def)) return def.temporizador === undefined ? null : { texto: c.params["tiempo"] ?? TIEMPO_INICIAL, enBobina: true };
    if (!sigueABobina(def) || def.temporizador === undefined) return null;
    const e = normalizarEtiqueta(c.etiqueta);
    let bobina: Componente | null = null;
    let n = 0;
    if (e !== "") {
      for (const hoja of this.documento.hojas) {
        for (const k of hoja.componentes) {
          if (normalizarEtiqueta(k.etiqueta) !== e) continue;
          const d = buscarSimbolo(k.tipo);
          if (!esBobina(d)) continue;
          n++;
          bobina = d!.temporizador === undefined ? null : k;
        }
      }
    }
    return { texto: n === 1 && bobina ? (bobina.params["tiempo"] ?? TIEMPO_INICIAL) : null, enBobina: false };
  }

  /**
   * "Etiquetar los vacíos" (T17): les da el menor libre de su prefijo a los
   * titulares sin etiqueta de la hoja, en orden (y, x), en un solo paso. Sin
   * ninguno, avisa y no hace paso. No en medio de un gesto ni con un tramo de
   * cable en curso. Devuelve true si hizo algo.
   */
  etiquetarVacios(): boolean {
    if (this.enGesto || this.enTramo) return false;
    const comando = this.etiquetas.vacios();
    if (!comando) {
      this.alAvisar?.(AVISO_SIN_VACIOS);
      return false;
    }
    this.ejecutar(comando);
    return true;
  }

  /** Tipos de símbolo del documento que no están en la biblioteca (se dibujan con SIMBOLO_DESCONOCIDO). */
  get tiposDesconocidos(): ReadonlySet<string> {
    return this.desconocidos;
  }

  /** Con un tramo en curso, siempre: Deshacer quita el último codo (o cancela el tramo). */
  get puedeDeshacer(): boolean {
    return this.enTramo || this.historial.puedeDeshacer;
  }

  /** Con un tramo en curso, nunca. */
  get puedeRehacer(): boolean {
    return !this.enTramo && this.historial.puedeRehacer;
  }

  /**
   * El documento difiere de lo último guardado o abierto (T15a, D16-A). Un
   * tramo de cable en curso no cuenta: todavía no está en el documento.
   */
  get modificado(): boolean {
    return this.historial.modificado;
  }

  /**
   * Toma la marca de guardado. Se llama en el mismo instante en que se
   * serializa el documento; la marca se aplica con `marcarGuardado` solo si
   * la escritura salió bien.
   */
  tomarMarca(): MarcaGuardado {
    return this.historial.tomarMarca();
  }

  /** Da por guardado el documento tal como estaba al tomar la marca, y lo avisa. */
  marcarGuardado(marca: MarcaGuardado): void {
    this.historial.marcarGuardado(marca);
    this.alCambiarHistorial?.();
  }

  /** Ejecuta el comando y muestra el cambio. Si el comando tira un error, no cambia nada. */
  ejecutar(comando: Comando): Cambio {
    return this.trasHistorial(this.reflejar(this.historial.ejecutar(comando, this.hojaEditada)));
  }

  /** Varios comandos en un solo paso de deshacer. */
  agrupar(comandos: readonly Comando[]): Cambio {
    return this.trasHistorial(this.reflejar(this.historial.agrupar(comandos, this.hojaEditada)));
  }

  /**
   * Deshace el último paso. Lo seleccionado que sale del documento (por
   * ejemplo, al deshacer su Colocar) sale también de la selección. Para el
   * teclado y los botones, usar `accion("deshacer")`, que no lo hace en medio
   * de un gesto.
   */
  deshacer(): Cambio | null {
    // Un paso de otra hoja o de hojas (I4a): lo atiende quien tiene las hojas.
    if (this.otraHoja && this.esDeOtraHoja(this.historial.siguienteDeshacer, this.historial.hojaSiguienteDeshacer)) return this.otraHoja("deshacer");
    // Deshacer un Grupo: R6 en toda la hoja (T19, etapa 3b, D1).
    const grupo = this.historial.siguienteDeshacer instanceof Grupo;
    const cambio = this.historial.deshacer();
    return cambio && this.trasHistorial(this.reflejar(cambio, grupo));
  }

  /** Rehace el último paso deshecho. Igual que `deshacer` con la selección. */
  rehacer(): Cambio | null {
    if (this.otraHoja && this.esDeOtraHoja(this.historial.siguienteRehacer, this.historial.hojaSiguienteRehacer)) return this.otraHoja("rehacer");
    const grupo = this.historial.siguienteRehacer instanceof Grupo;
    const cambio = this.historial.rehacer();
    return cambio && this.trasHistorial(this.reflejar(cambio, grupo));
  }

  /** El paso es un comando de hoja, tocó otra hoja (I4a) o es de todo el documento («Renumerar todo», I5d2, o un dato, T67). */
  private esDeOtraHoja(comando: Comando | undefined, hoja: Hoja | undefined): boolean {
    if (!comando) return false;
    return esComandoDeHojas(comando) || comando instanceof RenumerarTodo || comando instanceof CambiarMeta || (hoja !== undefined && hoja !== this.hojaEditada);
  }

  /**
   * Hace la acción de un atajo o un botón, si se puede ahora (ver el
   * comentario del principio). Devuelve true si hizo algo.
   */
  accion(a: Accion): boolean {
    this.limpiarCruces();
    if (a === "cable") return this.alternarCable();
    if (a === "linea" || a === "rectangulo") return this.alternarDibujo(a);
    if (a === "texto") return this.alternarTexto();
    if (this.escribiendo) {
      // Con la herramienta Texto, deshacer y rehacer normales; lo demás, nada.
      if (a === "deshacer") return this.deshacer() !== null;
      if (a === "rehacer") return this.rehacer() !== null;
      return false;
    }
    const d = this.dibujando;
    if (d) {
      // Con un trazo en curso, nada; sin trazo, deshacer y rehacer normales (T65, aj. 3).
      if (d.enGesto) return false;
      if (a === "deshacer") return this.deshacer() !== null;
      if (a === "rehacer") return this.rehacer() !== null;
      return false;
    }
    const w = this.cable;
    if (w) {
      // Herramienta cable: con un tramo, deshacer (o Retroceso) quita el último
      // codo; rehacer no hace nada. Sin tramo, deshacer y rehacer normales.
      // Girar, espejar y borrar no hacen nada. Con el botón apretado, nada.
      if (w.enGesto) return false;
      if (a === "deshacer" || a === "borrarAtras") {
        const r = w.quitarCodo();
        if (r) {
          this.aplicar(r);
          return true;
        }
        return a === "deshacer" && this.deshacer() !== null;
      }
      if (a === "rehacer") return !w.enTramo && this.rehacer() !== null;
      // Copiar, cortar, pegar y duplicar: nada. Con un tramo, se avisa cómo cancelarlo.
      if (esDePortapapeles(a) && w.enTramo) this.alAvisar?.(AVISO_ESC_CABLE);
      return false;
    }
    if (a === "borrarAtras") a = "borrar";
    const pg = this.pegando;
    if (pg) {
      // Con la previa de pegar: Ctrl+V vuelve a empezar con el portapapeles,
      // en el mismo punto; deshacer y rehacer valen (la previa se revisa de
      // nuevo al reflejar); lo demás no hace nada.
      if (a === "pegar") {
        const r = recorteGuardado();
        if (!r) return false;
        this.aplicar(pg.reemplazar(r));
        return true;
      }
      if (a === "deshacer") return this.deshacer() !== null;
      if (a === "rehacer") return this.rehacer() !== null;
      return false;
    }
    const h = this.colocar;
    if (h && esDePortapapeles(a)) {
      // Colocando: Ctrl+V termina Colocar y empieza a pegar; lo demás, nada.
      if (a !== "pegar" || h.modo === "arrastre") return false;
      if (!recorteGuardado()) {
        this.alAvisar?.(AVISO_NADA_PARA_PEGAR);
        return false;
      }
      this.aplicar(h.terminar());
      return this.portapapeles(a);
    }
    if (h) {
      // Colocando: girar y espejar cambian la vista previa (también mientras
      // se arrastra desde la paleta).
      if (a === "rotar" || a === "rotarAntihorario") {
        this.aplicar(h.rotar(a === "rotar" ? 90 : -90));
        return true;
      }
      if (a === "espejar") {
        this.aplicar(h.espejar());
        return true;
      }
      if (a === "borrar" || h.modo === "arrastre") return false;
    } else if (this.seleccionar.enGesto) {
      // Estirando, deshacer cancela el estirón y no toca el historial (T65b, L1).
      if (a === "deshacer" && this.estirado !== null) {
        this.aplicar(this.seleccionar.cancelar());
        return true;
      }
      return false;
    }
    switch (a) {
      case "deshacer":
        return this.deshacer() !== null;
      case "rehacer":
        return this.rehacer() !== null;
      case "seleccionarTodo":
        // Con un símbolo en la mano, nada: lo elegido quedaría tapado por la previa.
        return !h && this.seleccionarTodo();
    }
    if (esDePortapapeles(a)) return this.portapapeles(a);
    const ids = this.idsSeleccionados();
    if (ids.length === 0) return false;
    if (a === "borrar") return this.borrarSeleccion(ids, "borrar");
    const op: Operacion = a === "espejar" ? { tipo: "espejar" } : { tipo: "rotar", sentido: a === "rotar" ? 90 : -90 };
    const r = this.planear(ids, op);
    if (r.rechazo || !r.plan) {
      this.alAvisar?.(r.rechazo!.motivo);
      this.crucesRechazo = r.rechazo!.conflictos;
      if (this.crucesRechazo.length > 0) this.vista?.invalidar();
      return false;
    }
    const opciones = { entorno: this.entornoPlan, plan: r.plan };
    this.ejecutar(op.tipo === "rotar" ? new Rotar(ids, op.sentido, opciones) : new Espejar(ids, opciones));
    return true;
  }

  /** Ctrl+A (T64): toda la hoja activa, también lo que no se ve en la pantalla. False si está vacía. */
  private seleccionarTodo(): boolean {
    const hoja = this.hojaActual();
    if (!hoja) return false;
    this.seleccionarIds([...hoja.componentes, ...hoja.cables, ...(hoja.dibujos ?? [])].map((x) => x.id));
    return this._seleccion.size > 0;
  }

  /**
   * Copiar, cortar, pegar o duplicar, ya sin herramienta que lo impida ni
   * gesto en curso. True si hizo algo (un paso, o abrir la previa).
   */
  private portapapeles(a: AccionPortapapeles): boolean {
    if (a === "pegar") {
      const r = recorteGuardado();
      if (!r) {
        this.alAvisar?.(AVISO_NADA_PARA_PEGAR);
        return false;
      }
      return this.iniciarPegar(r) !== null;
    }
    const ids = this.idsSeleccionados();
    if (ids.length === 0) {
      this.alAvisar?.(a === "copiar" ? AVISO_NADA_PARA_COPIAR : a === "cortar" ? AVISO_NADA_PARA_CORTAR : AVISO_NADA_PARA_DUPLICAR);
      return false;
    }
    const hoja = this.hojaActual();
    if (!hoja) return false;
    const r = recortar(hoja, ids);
    if (recorteVacio(r)) {
      this.alAvisar?.(AVISO_RECORTE_VACIO);
      return false;
    }
    if (a === "copiar") {
      guardarRecorte(r);
      return true;
    }
    if (a === "cortar") {
      // Primero se borra: si se rechaza, el portapapeles queda como estaba.
      if (!this.borrarSeleccion(ids, "cortar")) return false;
      guardarRecorte(r);
      return true;
    }
    return this.duplicar(r);
  }

  /**
   * Ctrl+D (D4-B, D5-C): pega `r` al lado, con dx = ancho de su caja
   * (redondeado para arriba) + 2. La caja es la de todo lo elegido, también
   * mezclado con dibujos (T64): de un texto cuenta solo su ancla, así que uno
   * solo se corre 2. Una sola revisión, sin tope. Si vale, un
   * paso y queda seleccionado lo pegado; si choca, avisa y abre la previa ahí,
   * con sus ✕, para correrla. No toca el portapapeles.
   */
  private duplicar(r: Recorte): boolean {
    const lado = { dx: Math.ceil(r.caja?.ancho ?? 0) + 2, dy: 0 };
    const conflictos = this.revisarPegado(r, lado.dx, lado.dy);
    if (conflictos.length === 0) {
      const cmd = this.crearPegado(r, lado.dx, lado.dy);
      this.ejecutar(cmd);
      this.seleccionarIds(cmd.ids);
      return true;
    }
    this.alAvisar?.(AVISO_DUPLICAR_SIN_LUGAR);
    return this.iniciarPegar(r, { lado, conflictos }) !== null;
  }

  /**
   * Abre la previa de pegar `r`: flotante bajo el mouse (Ctrl+V) o, con
   * `duplicar`, al lado y con sus conflictos. Sin vista no hace nada.
   */
  iniciarPegar(r: Recorte, duplicar?: { lado: { dx: number; dy: number }; conflictos: readonly Conflicto[] }): HerramientaPegar | null {
    if (!this.vista) return null;
    const h = new HerramientaPegar(
      r,
      duplicar ? "duplicar" : "pegar",
      (rc, dx, dy) => this.revisarPegado(rc, dx, dy),
      (rc, dx, dy) => this.crearPegado(rc, dx, dy),
      duplicar,
    );
    this.ponerHerramienta(h);
    if (duplicar) this.vista.invalidar();
    return h;
  }

  /** Conflictos de pegar `r` desplazado, con la consulta y los contadores de ahora. */
  private revisarPegado(r: Recorte, dx: number, dy: number): Conflicto[] {
    return problemasPegado(r, dx, dy, this.consulta, this.documento.contadores);
  }

  /**
   * El comando que pega `r` desplazado en esta hoja: da las ids y renumera lo
   * que choca con la hoja ahora (T17, D-duplicar C).
   */
  private crearPegado(r: Recorte, dx: number, dy: number) {
    return this.etiquetas.pegado(r, dx, dy).comando;
  }

  /** Lo que dibuja la previa de `r` (se arma una vez por recorte). */
  private dibujoDe(r: Recorte): DibujoPegado {
    if (this.dibujoPegado?.recorte !== r) this.dibujoPegado = armarDibujoPegado(r, (tipo) => buscarSimbolo(tipo) ?? SIMBOLO_DESCONOCIDO);
    return this.dibujoPegado;
  }

  /**
   * El plan de girar, espejar o mover `ids` con el índice y la consulta del
   * editor. Si la hoja tiene un cable que no se puede resolver, un rechazo.
   */
  private planear(ids: readonly string[], op: Operacion): ResultadoPlan | PlanFallido {
    const hoja = this.hojaActual();
    try {
      if (hoja) return planearTransformacion(hoja, ids, op, this.entornoPlan());
    } catch {
      // un cable que apunta a algo que no está
    }
    return { plan: null, rechazo: { motivo: `${prefijoRechazo(op)}: ${enMinuscula(MENSAJE_NO_SE_ACOMODA)}`, conflictos: [] } };
  }

  /** True si algún componente de `ids` tiene un cable en un borne. Una pasada por los cables. */
  tieneCables(ids: Iterable<string>): boolean {
    const hoja = this.hojaActual();
    return hoja !== undefined && hayCablesEn(hoja, new Set(ids));
  }

  /** Borra las ✕ de un R o M rechazado, si había. */
  private limpiarCruces(): void {
    if (this.crucesRechazo.length === 0) return;
    this.crucesRechazo = [];
    this.vista?.invalidar();
  }

  /** Prepara el plan de mover `ids`; null si la hoja tiene un cable que no se puede resolver. */
  private preparar(ids: Iterable<string>): Preparacion | null {
    const hoja = this.hojaActual();
    if (!hoja) return null;
    try {
      return prepararTransformacion(hoja, ids, this.entornoPlan());
    } catch {
      return null;
    }
  }

  /**
   * Aviso si la selección `ids` no se puede arrastrar (no movería nada);
   * null si se puede. Deja hecha la preparación para el arrastre.
   */
  private motivoArrastre(ids: ReadonlySet<string>): string | null {
    const prep = this.preparar(ids);
    if (!prep) return `${prefijoRechazo({ tipo: "mover", dx: 0, dy: 0 })}: ${enMinuscula(MENSAJE_NO_SE_ACOMODA)}`;
    this.preparado = { ids, prep, cambios: this._cambios };
    return prep.motivoNada;
  }

  /**
   * El comando del arrastre al soltar en (dx, dy), con el plan de la previa si
   * el documento no cambió (si cambió, se planea de nuevo). Null si el plan se
   * rechaza: se avisa y no hay paso.
   */
  private comandoArrastre(ids: string[], dx: number, dy: number): Comando | null {
    const a = this.arrastre;
    const op: Operacion = { tipo: "mover", dx, dy };
    const mismos =
      a !== null && a.prep !== null && a.cambios === this._cambios && a.ids.size === ids.length && ids.every((id) => a.ids.has(id));
    let r: ResultadoPlan | PlanFallido;
    if (mismos && a.plan && a.plan.dx === dx && a.plan.dy === dy) r = a.plan.r;
    else if (mismos) r = a.prep!.planear(op);
    else r = this.planear(ids, op);
    if (r.rechazo || !r.plan) {
      this.alAvisar?.(r.rechazo!.motivo);
      return null;
    }
    return new Mover(ids, dx, dy, { entorno: this.entornoPlan, plan: r.plan });
  }

  /** Con muchos cables que se acomodan, la previa no planea en cada punto (modo reducido). */
  private reducido(a: ArrastreEditor): boolean {
    return (a.prep?.rehechos ?? 0) > TOPE_CABLES_PREVIA;
  }

  /**
   * El plan del punto de grilla actual del arrastre (con caché); null sin
   * arrastre, sin moverse, en modo reducido o si el documento cambió.
   */
  private planArrastre(): PlanArrastre | null {
    const a = this.arrastre;
    const g = this.seleccionar.arrastre;
    if (!a || !g || !a.prep || (g.dx === 0 && g.dy === 0) || this.reducido(a) || a.cambios !== this._cambios) return null;
    if (a.plan && a.plan.dx === g.dx && a.plan.dy === g.dy) return a.plan;
    const r = a.prep.planear({ tipo: "mover", dx: g.dx, dy: g.dy });
    const cambiados = new Map<string, CableEscena>();
    for (const c of r.plan.cables) {
      const libres: number[] = [];
      if (c.desde.tipo === "libre") libres.push(c.desde.x, c.desde.y);
      if (c.hasta.tipo === "libre") libres.push(c.hasta.x, c.hasta.y);
      cambiados.set(c.id, { puntos: c.puntos, libres });
    }
    a.plan = { dx: g.dx, dy: g.dy, r, cambiados, invalidos: r.rechazo ? cablesEnConflicto(r.rechazo.conflictos) : new Set() };
    return a.plan;
  }

  /**
   * Pista del arrastre: por qué no se puede soltar acá o, en modo reducido,
   * que esos cables se acomodan y se revisan recién al soltar.
   */
  private pistaArrastre(): string | null {
    const a = this.arrastre;
    if (!a || !this.seleccionar.arrastre) return null;
    if (this.reducido(a)) return textoReducido(a.prep!.rehechos);
    return this.planArrastre()?.r.rechazo?.motivo ?? null;
  }

  /**
   * Borra lo seleccionado en un solo paso, componentes y cables juntos (Supr
   * y Cortar). `Borrar` se lleva los cables en T que colgaban de un cable
   * borrado y suelta lo que llegaba a un componente borrado. Si hubo cascada,
   * lo avisa en la barra; rehacer no lo vuelve a avisar.
   *
   * False si se rechaza: un cable quedaría suelto fuera de la grilla. Avisa,
   * marca dónde y no cambia nada.
   */
  private borrarSeleccion(ids: readonly string[], que: "borrar" | "cortar"): boolean {
    const cmd = new Borrar(ids);
    try {
      this.ejecutar(cmd);
    } catch (e) {
      if (!(e instanceof RechazoBorrar)) throw e;
      this.alAvisar?.(`No se puede ${que}: ${MENSAJE_BORRAR_FUERA}`);
      this.crucesRechazo = e.conflictos;
      this.vista?.invalidar();
      return false;
    }
    if (cmd.enCascada > 0) this.alAvisar?.(textoCascada(cmd.enCascada));
    return true;
  }

  /**
   * Los ids seleccionados que siguen en la hoja. La selección ya se limpia al
   * reflejar cada cambio; esto es la garantía de que un comando nunca nombra
   * un id que no existe.
   */
  private idsSeleccionados(): string[] {
    if (this._seleccion.size === 0) return [];
    const ids: string[] = [];
    for (const c of this.componentesHoja()) if (this._seleccion.has(c.id)) ids.push(c.id);
    for (const w of this.cablesHoja()) if (this._seleccion.has(w.id)) ids.push(w.id);
    for (const d of this.hojaActual()?.dibujos ?? []) if (this._seleccion.has(d.id)) ids.push(d.id);
    return ids;
  }

  /** Avisa que el historial cambió (después de reflejar el cambio). */
  private trasHistorial(cambio: Cambio): Cambio {
    this.alCambiarHistorial?.();
    return cambio;
  }

  /** Empieza a colocar un símbolo de la paleta (cancela la herramienta cable). Sin vista no hace nada. */
  iniciarColocar(def: DefinicionSimbolo, modo: ModoColocar): HerramientaColocar | null {
    if (!this.vista) return null;
    const h = new HerramientaColocar(
      def,
      modo,
      this.documento,
      this.hoja,
      (p) => this.revisarColocar(p),
      (d) => this.etiquetas.alColocar(d),
    );
    this.ponerHerramienta(h);
    return h;
  }

  /** Si la previa `p` se sale de la grilla, eso; si no, las conexiones aparentes que crearía colocarla (la misma regla que al mover). */
  private revisarColocar(p: Omit<Previa, "conflictos" | "etiqueta">): Conflicto[] {
    const c = {
      id: "nuevo",
      tipo: p.def.tipo,
      x: p.x,
      y: p.y,
      rot: p.rotacion,
      espejado: p.espejado,
      etiqueta: p.def.etiquetaInicial ?? "",
    };
    const fuera = conflictoComponente(c);
    if (fuera) return [fuera];
    const g = geometriaComponente(c);
    return g ? problemasComponente(g, this.consulta) : [];
  }

  /**
   * Activa la herramienta cable (W): cancela Colocar sin colocar y vacía la
   * selección (en W no se puede actuar sobre ella). Sin vista, o en medio de
   * un gesto, no hace nada.
   */
  iniciarCable(): HerramientaCable | null {
    if (!this.vista || this.seleccionar.enGesto || this.arrastre || this.colocar?.modo === "arrastre") return null;
    this.seleccionarIds([]);
    const h = new HerramientaCable({
      documento: this.documento,
      hoja: this.hoja,
      consulta: this.consulta,
      indice: () => this.indiceHoja,
      cambios: () => this._cambios,
    });
    this.ponerHerramienta(h);
    // Las marcas de los bornes aparecen sin esperar a que se mueva el mouse.
    this.vista?.invalidar();
    return h;
  }

  /**
   * W: activa la herramienta cable, o la termina si ya está y no hay tramo.
   * Con un tramo no hace nada (avisa cómo cancelarlo).
   */
  private alternarCable(): boolean {
    const w = this.cable;
    if (!w) return this.iniciarCable() !== null;
    if (w.enTramo || w.enGesto) {
      this.alAvisar?.("Esc cancela el cable en curso.");
      return false;
    }
    this.aplicar(w.terminar());
    return true;
  }

  /**
   * L y E: activa Línea o Rectángulo, o la termina si ya está. Vacía la
   * selección, como W. Con la otra a medio trazar, la cambia y el trazo se
   * descarta; con un cable en curso no hace nada (avisa cómo cancelarlo).
   */
  private alternarDibujo(figura: FiguraTrazo): boolean {
    const d = this.dibujando;
    if (d?.figura === figura) {
      if (d.enGesto) return false;
      this.aplicar(d.terminar());
      return true;
    }
    if (!this.vista || this.seleccionar.enGesto || this.arrastre || this.colocar?.modo === "arrastre") return false;
    if (this.cable?.enTramo || this.cable?.enGesto) {
      this.alAvisar?.(AVISO_ESC_CABLE);
      return false;
    }
    this.seleccionarIds([]);
    this.ponerHerramienta(new HerramientaDibujo(figura, this.documento, this.hoja));
    // Lo que dibujaba la de antes (una previa, un trazo a medias) se borra.
    this.vista.invalidar();
    return true;
  }

  /** T: activa la herramienta Texto, o la termina si ya está. Vacía la selección, como L y E. */
  private alternarTexto(): boolean {
    const t = this.escribiendo;
    if (t) {
      this.aplicar(t.terminar());
      return true;
    }
    if (this._simulacion || this.seleccionar.enGesto || this.arrastre || this.colocar?.modo === "arrastre" || this.dibujando?.enGesto) return false;
    if (this.cable?.enTramo || this.cable?.enGesto) {
      this.alAvisar?.(AVISO_ESC_CABLE);
      return false;
    }
    this.seleccionarIds([]);
    const elegibles = { idEnPunto: (x: number, y: number, t: number) => this.escena.idEnPunto(x, y, t), esTexto: (id: string) => this.esTexto(id) };
    this.ponerHerramienta(new HerramientaTexto(elegibles, TOLERANCIA_PX));
    this.vista?.invalidar();
    return true;
  }

  /** Cambia la herramienta activa y avisa (la paleta, los botones de deshacer y la pista). */
  private ponerHerramienta(h: NonNullable<Editor["herramienta"]>): void {
    const habiaEnCurso = this.cable !== null || this.dibujando !== null;
    this.herramienta = h;
    this.alCambiarHerramienta?.();
    this.avisarTramo();
    this.avisarPista();
    // Lo que dibujaba la herramienta cable (marcas, tramo) o un trazo a medias se borra.
    if (habiaEnCurso) this.vista?.invalidar();
  }

  /**
   * Termina la herramienta activa sin hacer nada (cambio de escena o de
   * modo): un tramo en curso se descarta. Un arrastre en curso vuelve a su lugar.
   */
  cancelarHerramienta(): void {
    if (this.herramienta) this.aplicar(this.herramienta.terminar());
    if (this.arrastre || this.estirado !== null) this.aplicar(this.seleccionar.cancelar());
    if (this.reconexion) this.cortarReconexion();
  }

  /** Esc con una herramienta: Colocar termina; Cable cancela el tramo, y Línea o Rectángulo, el trazo (o terminan si no hay). */
  escape(): void {
    if (this.herramienta) this.aplicar(this.herramienta.cancelar());
  }

  /** La cámara o el documento cambiaron: la herramienta cable vuelve a mirar qué hay bajo el cursor. */
  refrescarHerramienta(): void {
    if (this.cable?.refrescar()) {
      this.avisarTramo(); // un cambio del documento pudo cancelar el tramo
      this.avisarPista();
      this.vista?.invalidar();
    }
    // Colocando en modo clic, o con la previa de pegar, deshacer o rehacer
    // pueden cambiar si la previa vale, y la etiqueta que va a recibir (T17).
    if (this.colocar?.actualizarEtiqueta()) this.vista?.invalidar();
    if (this.colocar?.revisarDeNuevo() || this.pegando?.revisarDeNuevo()) {
      this.avisarPista();
      this.vista?.invalidar();
    }
  }

  /**
   * Si empezó o terminó un tramo, avisa a los botones de deshacer y rehacer.
   * Se compara con lo último avisado: la herramienta cambia su estado antes
   * de que el editor aplique su resultado.
   */
  private avisarTramo(): void {
    const t = this.enTramo;
    if (t === this.tramoAvisado) return;
    this.tramoAvisado = t;
    this.alCambiarHistorial?.();
  }

  private avisarPista(): void {
    const p = this.pista;
    if (p === this.pistaAvisada) return;
    this.pistaAvisada = p;
    this.alCambiarPista?.(p);
  }

  /**
   * Hace lo que pidió la herramienta: empezar un arrastre, ejecutar su
   * comando, terminar el arrastre, cambiar la selección, redibujar, terminar.
   */
  aplicar(r: Resultado): void {
    if (r.aviso) this.alAvisar?.(r.aviso);
    if (r.arrastre?.fase === "empezar") this.empezarArrastre(r.arrastre.ids);
    const rc = r.reconexion;
    if (rc?.fase === "empezar") this.empezarReconexion(rc.id, rc.lado, rc.x, rc.y, rc.escala);
    else if (rc?.fase === "mover") this.moverReconexion(rc.x, rc.y, rc.escala);
    if (r.estiron?.fase === "empezar") this.empezarEstiron(r.estiron.id);
    const termina = r.arrastre?.fase === "terminar";
    const terminaReconexion = rc?.fase === "terminar";
    const terminaEstiron = r.estiron?.fase === "terminar";
    this.soltando = termina || terminaReconexion || terminaEstiron;
    try {
      if (r.comando) this.ejecutar(r.comando);
    } finally {
      this.soltando = false;
      // Aunque el comando falle, lo arrastrado no puede quedar oculto.
      if (termina) this.terminarArrastre();
      if (terminaReconexion) this.terminarReconexion();
      if (terminaEstiron) this.terminarEstiron();
    }
    if (r.seleccion) this.seleccionarIds(r.seleccion);
    if (r.texto) {
      if (r.texto.fase === "nuevo") this.empezarTexto(r.texto.x, r.texto.y);
      else this.editarTexto(r.texto.id);
    }
    if (r.terminar && this.herramienta) {
      this.herramienta = null;
      this.alCambiarHerramienta?.();
    }
    this.avisarTramo();
    this.avisarPista();
    if (r.redibujar || r.terminar) this.vista?.invalidar();
  }

  /** Estirar (T65b): el dibujo sale de la capa estática (se rehace lo que pisaba su trazo). */
  private empezarEstiron(id: string): void {
    this.terminarEstiron();
    this.limpiarCruces();
    this.estirado = id;
    for (const k of this.escena.ocultarDibujo(id)) this.vista?.invalidarRegion(k);
  }

  /** El dibujo estirado vuelve a la capa estática, como esté ahora. */
  private terminarEstiron(): void {
    const id = this.estirado;
    this.estirado = null;
    if (id !== null) for (const k of this.escena.mostrarDibujo(id)) this.vista?.invalidarRegion(k);
  }

  /**
   * El extremo libre que se agarra en (x, y) a esta escala (T14c): el más
   * cercano dentro de `radioExtremo`, salvo que un borne dentro de su
   * tolerancia (`radioBorne`) esté más cerca; con empate, el extremo. Null si
   * no hay.
   */
  extremoAgarrable(x: number, y: number, escala: number): ExtremoAgarrable | null {
    const e = this.escena.extremoLibreEn(x, y, radioExtremo(escala));
    if (!e) return null;
    const rb = radioBorne(escala);
    for (const b of this.consulta.bornesEn({ x: x - rb, y: y - rb, ancho: 2 * rb, alto: 2 * rb })) {
      const d = Math.max(Math.abs(b.x - x), Math.abs(b.y - y));
      if (d <= rb && d < e.distancia) return null;
    }
    const w = this.indiceHoja.cables.get(e.id);
    if (!w) return null;
    const es = (l: Extremo) => l.tipo === "libre" && l.x === e.x && l.y === e.y;
    const lado: LadoCable | null = es(w.desde) ? "desde" : es(w.hasta) ? "hasta" : null;
    return lado ? { id: e.id, lado, x: e.x, y: e.y } : null;
  }

  /**
   * Empieza a reconectar: el cable sale de la capa estática con las uniones
   * que lo tocan (cada caja se invalida) y se arma la previa del primer punto.
   */
  private empezarReconexion(id: string, lado: LadoCable, x: number, y: number, escala: number): void {
    if (this.reconexion) this.terminarReconexion();
    const original = this.escena.obtenerCable(id);
    if (!original) return;
    this.limpiarCruces();
    this.reconexion = { id, lado, original, clave: null, previa: null };
    for (const k of this.escena.ocultarCable(id)) this.vista?.invalidarRegion(k);
    for (const k of this.escena.cajasUnionesDe([id])) this.vista?.invalidarRegion(k);
    this.moverReconexion(x, y, escala);
  }

  /** El cursor se movió reconectando: pide un cuadro solo si cambió el objetivo. */
  private moverReconexion(x: number, y: number, escala: number): void {
    const rc = this.reconexion;
    if (rc && this.previaReconexion(rc, x, y, escala).cambio) this.vista?.invalidar();
  }

  /** El cable vuelve a la capa estática como esté ahora, con sus uniones (cada caja se invalida). */
  private terminarReconexion(): void {
    const rc = this.reconexion;
    this.reconexion = null;
    if (!rc) return;
    for (const k of this.escena.mostrarCable(rc.id)) this.vista?.invalidarRegion(k);
    for (const k of this.escena.cajasUnionesDe([rc.id])) this.vista?.invalidarRegion(k);
  }

  /** Corta la reconexión sin paso y sin tocar la selección. */
  private cortarReconexion(): void {
    this.aplicar(this.seleccionar.cortar());
    if (this.reconexion) this.terminarReconexion();
  }

  /**
   * La previa de soltar en (x, y), con caché por objetivo y contador de
   * cambios. `cambio`: es otra que la anterior (hay que pedir un cuadro).
   */
  private previaReconexion(rc: ReconexionEditor, x: number, y: number, escala: number): { previa: PreviaReconexion; cambio: boolean } {
    const obj = objetivoEn(consultaSinCable(this.consulta, rc.id), x, y, escala);
    const que = obj.tipo === "borne" ? `${obj.borne.comp}:${obj.borne.borne}` : obj.tipo === "cable" ? obj.cable : "";
    const clave = `${obj.tipo}|${obj.x}|${obj.y}|${que}|${this._cambios}`;
    if (rc.previa && rc.clave === clave) return { previa: rc.previa, cambio: false };
    rc.clave = clave;
    rc.previa = this.calcularPrevia(rc, obj);
    return { previa: rc.previa, cambio: true };
  }

  /** Destino, plan, pista y dibujo de soltar en el objetivo `obj`. */
  private calcularPrevia(rc: ReconexionEditor, obj: Objetivo): PreviaReconexion {
    const p = rc.original.puntos;
    const n = p.length;
    const comoEstaba = (conflictos: readonly { x: number; y: number }[]): DibujoCableEnCurso => ({
      puntos: p,
      valido: false,
      conflictos,
      objetivo: obj,
      libres: rc.original.libres,
    });
    let destino: DestinoExtremo | null = null;
    if (obj.tipo === "borne") destino = { tipo: "borne", comp: obj.borne.comp, borne: obj.borne.borne };
    else if (obj.tipo === "cable") destino = { tipo: "cable", cable: obj.cable, x: obj.x, y: obj.y };
    else if (obj.tipo === "bloqueado") return { destino: null, r: null, motivo: obj.mensaje, pista: obj.mensaje, dibujo: comoEstaba([obj]) };
    else {
      // Sobre el mismo cable (fuera de donde estaba el extremo): el núcleo lo rechaza ("sobre sí mismo").
      const [ax, ay] = rc.lado === "hasta" ? [p[n - 2]!, p[n - 1]!] : [p[0]!, p[1]!];
      if ((obj.x !== ax || obj.y !== ay) && puntoSobreRecorrido(p, obj.x, obj.y)) destino = { tipo: "cable", cable: rc.id, x: obj.x, y: obj.y };
    }
    if (!destino) return { destino: null, r: null, motivo: null, pista: PISTA_RECONECTAR_VACIO, dibujo: comoEstaba([]) };
    let r: ResultadoReconexion;
    try {
      r = planearReconexion(this.entornoPlan(), rc.id, rc.lado, destino);
    } catch {
      // Un cable que apunta a algo que no está.
      return { destino: null, r: null, motivo: MENSAJE_NO_SE_ACOMODA, pista: MENSAJE_NO_SE_ACOMODA, dibujo: comoEstaba([]) };
    }
    if (!r.rechazo && r.cable) {
      const pista = obj.tipo === "borne" ? `Conecta con ${obj.borne.nombre} · ${obj.borne.borne}` : "Derivación (T) sobre un cable";
      return { destino, r, motivo: null, pista, dibujo: { puntos: r.cable.puntos, valido: true, conflictos: [], objetivo: obj, libres: libresDe(r.cable) } };
    }
    const motivo = r.rechazo!.motivo;
    const dibujo: DibujoCableEnCurso = r.cable
      ? { puntos: r.cable.puntos, valido: false, conflictos: r.rechazo!.conflictos, objetivo: obj, libres: libresDe(r.cable) }
      : comoEstaba(r.rechazo!.conflictos);
    return { destino, r, motivo, pista: motivo, dibujo };
  }

  /**
   * El comando de soltar reconectando en (x, y), con el resultado de la
   * previa. Null si no vale: avisa el motivo (en vacío o donde estaba, nada).
   */
  private comandoReconexion(x: number, y: number, escala: number): Comando | null {
    const rc = this.reconexion;
    if (!rc) return null;
    const { previa } = this.previaReconexion(rc, x, y, escala);
    if (previa.destino && previa.r && !previa.r.rechazo) {
      return new CambiarExtremo(rc.id, rc.lado, previa.destino, { entorno: this.entornoPlan, plan: previa.r });
    }
    if (previa.motivo) this.alAvisar?.(previa.motivo);
    return null;
  }

  /** Pista de reconectar: la de la previa, o la de estar sobre un extremo libre; null si no. */
  private pistaReconexion(): string | null {
    if (this.reconexion) return this.reconexion.previa?.pista ?? PISTA_RECONECTAR_VACIO;
    return this.sobreExtremo ? PISTA_SOBRE_EXTREMO : null;
  }

  /** Devuelve las mediciones de la sonda juntadas hasta ahora y empieza de cero. */
  tomarMuestras(): number[] {
    const m = this.muestras;
    this.muestras = [];
    return m;
  }

  /**
   * Saca los arrastrados y toda la zona de cables de la capa estática: cada
   * uno invalida sus cajas (por tramo, en los cables). Recién al pasar el
   * umbral: un clic sin movimiento no invalida nada.
   */
  private empezarArrastre(ids: ReadonlySet<string>): void {
    if (this.arrastre) this.terminarArrastre();
    const p = this.preparado;
    const prep = p && p.ids === ids && p.cambios === this._cambios ? p.prep : this.preparar(ids);
    this.preparado = null;
    this.limpiarCruces();
    const cables = prep ? [...prep.zona] : [];
    const fijos = this.fijosDeLaZona(ids, cables);
    this.arrastre = { ids, prep, cambios: this._cambios, cables, fijos, plan: null };
    this.cuadrosArrastre = 0;
    for (const id of [...ids, ...fijos]) {
      const k = this.escena.ocultar(id);
      if (k) this.vista?.invalidarRegion(k);
    }
    for (const id of cables) for (const k of this.escena.ocultarCable(id)) this.vista?.invalidarRegion(k);
    if (this.escena.cantidadDibujos > 0) for (const id of ids) for (const k of this.escena.ocultarDibujo(id)) this.vista?.invalidarRegion(k);
    // Las uniones que tocan algo oculto también se ocultan (D6-A).
    for (const k of this.escena.cajasUnionesDe([...ids, ...fijos, ...cables])) this.vista?.invalidarRegion(k);
  }

  /** Los componentes que no se mueven con un borne donde termina un cable de `cables` (ver ArrastreEditor.fijos). */
  private fijosDeLaZona(ids: ReadonlySet<string>, cables: readonly string[]): ReadonlySet<string> {
    const fijos = new Set<string>();
    for (const id of cables) {
      const w = this.indiceHoja.cables.get(id);
      if (!w) continue;
      for (const e of [w.desde, w.hasta]) if (e.tipo === "borne" && !ids.has(e.comp)) fijos.add(e.comp);
      if (fijos.size > LIMITE_ARRASTRE_COMPLETO) return new Set();
    }
    return fijos;
  }

  /** Vuelve los arrastrados y su zona de cables a la capa estática, como estén ahora: cada uno invalida sus cajas. */
  private terminarArrastre(): void {
    const a = this.arrastre;
    this.arrastre = null;
    if (!a) return;
    for (const id of [...a.ids, ...a.fijos]) {
      const k = this.escena.mostrar(id);
      if (k) this.vista?.invalidarRegion(k);
    }
    for (const id of a.cables) for (const k of this.escena.mostrarCable(id)) this.vista?.invalidarRegion(k);
    if (this.escena.cantidadDibujos > 0) for (const id of a.ids) for (const k of this.escena.mostrarDibujo(id)) this.vista?.invalidarRegion(k);
    for (const k of this.escena.cajasUnionesDe([...a.ids, ...a.fijos, ...a.cables])) this.vista?.invalidarRegion(k);
  }

  /**
   * El documento cambió por otra vía en medio de un arrastre: el plan ya no
   * vale. Se cancela como con Esc (todo vuelve, sin paso) y se avisa. También
   * un estirón (T65b).
   */
  private cancelarArrastrePorCambio(): void {
    this.alAvisar?.(AVISO_ARRASTRE_CANCELADO);
    this.aplicar(this.seleccionar.cancelar());
  }

  /** Lo mismo reconectando: el cable vuelve como estaba, sin paso; la selección queda. */
  private cancelarReconexionPorCambio(): void {
    this.alAvisar?.(AVISO_ARRASTRE_CANCELADO);
    this.cortarReconexion();
  }

  /**
   * Los cables de la zona en la capa dinámica: los rígidos corridos (dx, dy),
   * los que se acomodan con el recorrido del plan (o como estaban), lo
   * inválido a rayas con la ✕; en modo reducido, gomas.
   */
  private dibujarCablesDelArrastre(r: Renderer, info: InfoDinamico, a: ArrastreEditor, dx: number, dy: number, bornes: boolean): void {
    const prep = a.prep;
    if (!prep) return;
    const v = info.visible;
    const plan = this.planArrastre();
    const reducido = this.reducido(a);
    const invalidos: number[][] = [];
    const gomas: number[] = [];
    const libres: number[] = [];
    let n = 0;
    for (const id of a.cables) {
      const c = this.escena.obtenerCable(id);
      if (!c) continue;
      if (prep.rigidos.has(id)) {
        if (plan?.invalidos.has(id)) invalidos.push([...(plan.cambiados.get(id)?.puntos ?? [])]);
        else n = anotarTramos(c, v, this.tramosArrastre, n, dx, dy);
        if (bornes) for (let i = 0; i + 1 < c.libres.length; i += 2) libres.push(c.libres[i]! + dx, c.libres[i + 1]! + dy);
        continue;
      }
      if (reducido) {
        n = this.anotarGoma(id, c, v, dx, dy, prep, n, gomas);
        if (bornes) libres.push(...c.libres);
        continue;
      }
      const k = plan?.cambiados.get(id) ?? c;
      if (plan?.invalidos.has(id)) invalidos.push([...k.puntos]);
      else n = anotarTramos(k, v, this.tramosArrastre, n);
      if (bornes) libres.push(...k.libres);
    }
    dibujarCablesArrastre(r, info, {
      tramos: this.tramosArrastre,
      cantidad: n,
      invalidos,
      gomas,
      libres,
      conflictos: plan?.r.rechazo?.conflictos ?? [],
    });
  }

  /**
   * Modo reducido: la parte fija de un cable que se acomoda, como estaba, y
   * una goma recta desde su último punto fijo hasta cada extremo movido.
   */
  private anotarGoma(id: string, c: CableEscena, v: Caja, dx: number, dy: number, prep: Preparacion, n: number, gomas: number[]): number {
    const w = this.indiceHoja.cables.get(id);
    if (!w) return n;
    const mueve = (e: Extremo) => (e.tipo === "borne" && prep.movidos.has(e.comp)) || (e.tipo === "cable" && prep.rigidos.has(e.cable));
    const p = c.puntos;
    const m = p.length;
    const desde = mueve(w.desde);
    const hasta = mueve(w.hasta);
    const i0 = desde ? 2 : 0;
    const i1 = hasta ? m - 2 : m;
    if (i1 - i0 >= 4) n = anotarTramos({ puntos: p.slice(i0, i1), libres: [] }, v, this.tramosArrastre, n);
    if (desde) gomas.push(p[2]!, p[3]!, p[0]! + dx, p[1]! + dy);
    if (hasta) gomas.push(p[m - 4]!, p[m - 3]!, p[m - 2]! + dx, p[m - 1]! + dy);
    return n;
  }

  /**
   * Capa dinámica: lo que se arrastra (con los colores de siempre), y con el
   * color de acento el resaltado de la selección, el rectángulo de selección
   * y la vista previa de Colocar; en Simular, el contorno de lo disparado
   * (I2). No toca la capa estática.
   */
  readonly dibujarDinamico = (r: Renderer, info: InfoDinamico): void => {
    if (this._disparados.length > 0 && nivelDetalle(info.escala).bornes) dibujarDisparos(r, info, this.escena, this._disparados, this.ocultaParpadeo);
    // T59: la cuenta de los KT, como las etiquetas (sin textos con zoom muy alejado).
    const conCuentas = this._simulacion && this._simulacion.sim.vencen.length > 0 && nivelDetalle(info.escala).textos;
    if (conCuentas) this.cuentasVistas = dibujarCuentas(r, info, this.escena, this.textosCuenta(), this.cuentasVistas);
    else if (this.cuentasVistas.size > 0) this.cuentasVistas = new Map();
    const ae = this.arrastre;
    const a = ae && this.seleccionar.arrastre;
    const rc = this.reconexion;
    if (rc) {
      // Reconectando: las marcas de los bornes (como en W) y el cable entero de la previa.
      if (nivelDetalle(info.escala).bornes) {
        const m = this.marcasVisibles(info.visible);
        dibujarMarcasCable(r, info, m.libres, m.ocupados);
      }
      if (rc.previa) dibujarCableEnCurso(r, info, rc.previa.dibujo);
    } else if (ae && a) {
      const { modo, sonda } = this.diagnostico;
      if (modo === "nada") return; // base: la capa dinámica vacía
      const detalle = nivelDetalle(info.escala);
      if (modo === "sinTextos" || modo === "sinTextosNiBornes") detalle.textos = false;
      if (modo === "sinTextosNiBornes") detalle.bornes = false;
      const limite = modo === "auto" ? LIMITE_ARRASTRE_COMPLETO : modo === "contornos" ? 0 : Infinity;
      const datos = { ...info, detalle };
      const dibujar = () => {
        // Como en la capa estática: primero los dibujos, después los cables y los componentes
        // (los arrastrados y los fijos donde terminan cables de la zona, quietos
        // y completos: son lo que se ve en la estática).
        this.escena.dibujarDibujosDesplazados(r, datos, a.ids, a.dx, a.dy, limite);
        this.dibujarCablesDelArrastre(r, info, ae, a.dx, a.dy, detalle.bornes);
        this.escena.dibujarDesplazados(r, datos, a.ids, a.dx, a.dy, limite);
        if (ae.fijos.size > 0) this.escena.dibujarDesplazados(r, datos, ae.fijos, 0, 0, modo === "auto" ? Infinity : limite);
      };
      if (sonda && esCuadroDeMuestra(this.cuadrosArrastre)) this.muestras.push(info.medir(dibujar));
      else dibujar();
      this.cuadrosArrastre++;
      // El resaltado de un cable sigue su recorrido de la previa (los rígidos, corridos).
      const plan = this.planArrastre();
      dibujarSeleccion(r, info, this.escena, this._seleccion, a.dx, a.dy, (id) => {
        const c = this.escena.obtenerCable(id);
        if (!c) return null;
        if (ae.prep?.rigidos.has(id)) return { cable: c, dx: a.dx, dy: a.dy };
        return { cable: plan?.cambiados.get(id) ?? c, dx: 0, dy: 0 };
      });
    } else if (this._seleccion.size > 0) {
      const e = this.seleccionar.estirando;
      if (e) this.dibujarEstiron(r, info, e);
      else dibujarSeleccion(r, info, this.escena, this.seleccionSinBorrador());
      const d = e ? e.dibujo : this.herramienta ? null : this.dibujoConTiradores();
      if (d) dibujarTiradores(r, info, tiradores(d), radioTirador(d));
      // Anillos (T19, opción C): solo con un único seleccionado y con los bornes visibles.
      if (this._seleccion.size === 1 && nivelDetalle(info.escala).bornes) dibujarAnillos(r, info, this.anillosSeleccion());
    }
    if (this.crucesRechazo.length > 0) dibujarCruces(r, info, this.crucesRechazo);
    const rect = this.seleccionar.rectangulo;
    if (rect) dibujarRectangulo(r, info, rect);
    if (this.borrador) this.dibujarBorrador(r, info, this.borrador);
    const w = this.cable;
    if (w) {
      if (nivelDetalle(info.escala).bornes) {
        const m = this.marcasVisibles(info.visible);
        dibujarMarcasCable(r, info, m.libres, m.ocupados);
      }
      const d = w.dibujo;
      if (d) dibujarCableEnCurso(r, info, d);
      return;
    }
    const pd = this.dibujando?.previa;
    if (pd) {
      // Como va a quedar, con su color (T65); fuera de la grilla, en conflicto.
      const color = pd.fuera ? info.colores.conflicto : undefined;
      new DibujosEscena([pd.dibujo]).dibujar(r, { ...info, detalle: nivelDetalle(info.escala) }, { color, limite: 0 });
      return;
    }
    const pp = this.pegando?.previa;
    if (pp) {
      dibujarPegado(r, info, this.dibujoDe(pp.recorte), pp.dx, pp.dy, pp.conflictos, LIMITE_ARRASTRE_COMPLETO);
      return;
    }
    const p = this.colocar?.previa;
    if (!p) return;
    // Con la orientación de la herramienta (R, M): la misma que va a tener al colocarse.
    const c = { x: p.x, y: p.y, rotacion: p.rotacion, espejado: p.espejado };
    // Si crearía una conexión aparente, en conflicto y con la ✕ (el clic no coloca).
    const valida = p.conflictos.length === 0;
    const color = valida ? info.colores.acento : (info.colores.conflicto ?? info.colores.borne);
    r.estilo({ trazo: color, relleno: color, grosor: grosorLinea(info.escala) });
    const detalle = nivelDetalle(info.escala);
    dibujarSimbolo(r, p.def, c, { textos: detalle.textos, etiqueta: p.etiqueta });
    if (detalle.bornes) dibujarMarcasBornes(r, p.def, c);
    if (!valida) dibujarCruces(r, info, p.conflictos);
  };

  /** La selección sin el texto que se escribe: su caja es la del borrador. */
  private seleccionSinBorrador(): ReadonlySet<string> {
    const id = this.borrador?.id;
    if (!id || !this._seleccion.has(id)) return this._seleccion;
    const s = new Set(this._seleccion);
    s.delete(id);
    return s;
  }

  /**
   * El texto que se escribe (T66), como va a quedar, con su caja de acento;
   * pasado del tope, en conflicto. Vacío, la caja del alto de la letra marca
   * el ancla. Sin cursor: el del campo lo pone el panel (nada de bucle).
   */
  private dibujarBorrador(r: Renderer, info: InfoDinamico, b: BorradorTexto): void {
    const d = dibujoDeBorrador(b);
    const escena = new DibujosEscena([d]);
    const conflicto = pasaLimite(b.texto);
    escena.dibujar(r, { ...info, detalle: nivelDetalle(info.escala) }, { color: conflicto ? info.colores.conflicto : undefined, limite: Infinity });
    const k = escena.resalte(d.id);
    if (!k || !("caja" in k)) return;
    const m = MARGEN_RESALTADO;
    const ancho = Math.max(k.caja.ancho, k.caja.alto / 2);
    const color = conflicto ? (info.colores.conflicto ?? info.colores.acento) : info.colores.acento;
    r.estilo({ trazo: color, relleno: color, grosor: 1.5 * grosorLinea(info.escala) });
    r.rectangulos([k.caja.x - m, k.caja.y - m, ancho + 2 * m, k.caja.alto + 2 * m], 1);
  }

  /** Cómo queda el dibujo que se estira (T65b), con su resaltado; fuera de la grilla, en conflicto y sin él. */
  private dibujarEstiron(r: Renderer, info: InfoDinamico, { dibujo, fuera }: PreviaDibujo): void {
    const escena = new DibujosEscena([dibujo]);
    escena.dibujar(r, { ...info, detalle: nivelDetalle(info.escala) }, { color: fuera ? info.colores.conflicto : undefined, limite: 0 });
    const k = fuera ? null : escena.resalte(dibujo.id);
    if (k && "trazado" in k) dibujarResalte(r, info, k.trazado);
  }

  /**
   * Bornes en `v` para las marcas de la herramienta W: libres (huecos) y con
   * cable (rellenos), x, y seguidos. Se rehacen solo si cambió la vista o el
   * documento; con cable o no sale de `bornesConCable`, sin recorrer los cables.
   */
  private marcasVisibles(v: Caja): { libres: number[]; ocupados: number[] } {
    const clave = `${v.x}|${v.y}|${v.ancho}|${v.alto}|${this._cambios}`;
    if (this.marcas.clave === clave) return this.marcas;
    const libres: number[] = [];
    const ocupados: number[] = [];
    for (const [id, c] of this.escena.componentesEn(v)) {
      if (!buscarSimbolo(c.def.tipo)) continue;
      for (const b of bornesColocados(c.def.bornes, c.x, c.y, c)) {
        if (b.x < v.x - 1 || b.x > v.x + v.ancho + 1 || b.y < v.y - 1 || b.y > v.y + v.alto + 1) continue;
        (this.bornesConCable.tiene(id, b.nombre) ? ocupados : libres).push(b.x, b.y);
      }
    }
    this.marcas = { clave, libres, ocupados };
    return this.marcas;
  }

  /**
   * Dónde van los anillos del único seleccionado (x, y seguidos): sus bornes
   * sin cable (R7) o los extremos libres del cable (R8). Salen del caché de
   * avisos y se rehacen solo si cambió el documento o la selección, no por
   * cuadro.
   */
  private anillosSeleccion(): readonly number[] {
    const [id] = this._seleccion;
    if (id === undefined) return [];
    const clave = `${this._cambios}|${id}`;
    if (this.anillos.clave === clave) return this.anillos.puntos;
    const puntos: number[] = [];
    const cable = this.escena.obtenerCable(id);
    if (cable) {
      puntos.push(...cable.libres);
    } else {
      const c = this.escena.obtener(id);
      const sueltos = this.avisos.bornesSueltos(id);
      if (c && sueltos.length > 0) {
        for (const b of bornesColocados(c.def.bornes, c.x, c.y, c)) if (sueltos.includes(b.nombre)) puntos.push(b.x, b.y);
      }
    }
    // R11 (T29): un anillo en cada conexión aparente del elemento.
    puntos.push(...this.avisos.puntosR11(id));
    this.anillos = { clave, puntos };
    return puntos;
  }

  private componentesHoja(): readonly Componente[] {
    return this.hojaActual()?.componentes ?? [];
  }

  private cablesHoja(): readonly Cable[] {
    return this.hojaActual()?.cables ?? [];
  }

  /**
   * Lo que dibuja la escena para un cable del documento, o null si no se
   * puede resolver (un extremo apunta a algo que no está): no se dibuja y se
   * avisa en la consola, sin romper nada.
   */
  private cableEscena(indice: IndiceHoja, w: Cable): CableEscena | null {
    const puntos = recorridoCable(indice, w);
    if (!puntos) {
      console.warn(`Bornera: el cable "${w.id}" apunta a algo que no está; no se dibuja.`);
      return null;
    }
    const libres: number[] = [];
    if (w.desde.tipo === "libre") libres.push(w.desde.x, w.desde.y);
    if (w.hasta.tipo === "libre") libres.push(w.hasta.x, w.hasta.y);
    return { puntos, libres };
  }

  /** Lo que dibuja la escena para un componente del documento. Avisa una vez por tipo desconocido. */
  private aEscena(c: Componente): ComponenteEscena {
    let def = buscarSimbolo(c.tipo);
    if (!def) {
      def = SIMBOLO_DESCONOCIDO;
      if (!this.desconocidos.has(c.tipo)) {
        this.desconocidos.add(c.tipo);
        console.warn(`Bornera: el símbolo "${c.tipo}" no está en la biblioteca; se dibuja como desconocido.`);
      }
    }
    const e: ComponenteEscena = { def, x: c.x, y: c.y, rotacion: c.rot, espejado: c.espejado, etiqueta: c.etiqueta || undefined };
    const referencias = this.referencias.lineas(c.id);
    if (referencias) e.referencias = referencias;
    if (esBobina(def) && def.temporizador !== undefined) e.tiempo = textoTiempoKT(c.params["tiempo"]);
    if (this.avisos.conContorno(c.id)) e.conAviso = true;
    return e;
  }

  /**
   * Lleva a la escena el estado actual de cada componente del cambio: si sigue
   * en la hoja, se agrega o actualiza; si no (se borró, o es de otra hoja), se
   * quita. Cada componente invalida sus propias cajas, y la vieja y la nueva
   * por separado: unirlas marcaría de más si están lejos entre sí (dos
   * componentes lejanos, o deshacer un movimiento largo).
   *
   * Las bobinas cuya lista de referencias cambió (T18) pasan por lo mismo
   * aunque el cambio no las nombre (borrar su último contacto): la escena
   * invalida su caja vieja, con la lista anterior, y la nueva.
   *
   * `r6Hoja`: el cambio es deshacer o rehacer un Grupo, y las validaciones
   * calculan R6 en toda la hoja (T19, etapa 3b, D1).
   */
  private reflejar(cambio: Cambio, r6Hoja = false): Cambio {
    // Las etiquetas en memoria ya no valen (T17); la nota del renombrado dura hasta el próximo cambio.
    this.etiquetas.invalidar();
    this.notaRenombre = this.notaPendiente;
    this.notaPendiente = null;
    // Un cambio por otra vía en medio de un arrastre: el plan de la previa ya no vale.
    if ((this.arrastre || this.estirado !== null) && !this.soltando) this.cancelarArrastrePorCambio();
    if (this.reconexion && !this.soltando) this.cancelarReconexionPorCambio();
    // Otro cambio del texto que se escribe (no debería pasar con el foco en el campo): se suelta sin paso.
    const b = this.borrador;
    if (b?.id && !this.confirmandoTexto && cambio.dibujos?.includes(b.id)) this.terminarBorrador();
    this.limpiarCruces();
    this._cambios++;
    this.reflejarPlano();
    const tocaDibujos = cambio.dibujos !== undefined && this.reflejarDibujos(cambio.dibujos);
    if (cambio.componentes.length === 0 && cambio.cables.length === 0) {
      // Solo dibujos (T64): ni índices ni avisos que poner al día.
      if (tocaDibujos) {
        this.alCambiarSeleccion?.();
        this.vista?.invalidar();
      }
      return this.trasReflejar(cambio);
    }
    // Una pasada por la hoja, no una búsqueda por id.
    const ids = new Set(cambio.componentes);
    const actuales = new Map<string, Componente>();
    for (const c of this.componentesHoja()) if (ids.has(c.id)) actuales.set(c.id, c);
    for (const id of ids) {
      const c = actuales.get(id);
      if (c) this.indiceHoja.componentes.set(id, c);
      else this.indiceHoja.componentes.delete(id);
    }
    // Los cables del cambio, en el índice y en `bornesConCable` antes de las validaciones (R7).
    const idsCables = new Set(cambio.cables);
    const actualesCables = new Map<string, Cable>();
    if (idsCables.size > 0) {
      for (const w of this.cablesHoja()) if (idsCables.has(w.id) && !actualesCables.has(w.id)) actualesCables.set(w.id, w);
      for (const id of idsCables) {
        const w = actualesCables.get(id);
        if (w) this.indiceHoja.cables.set(id, w);
        else this.indiceHoja.cables.delete(id);
        this.bornesConCable.poner(id, w);
      }
    }
    // Antes de la escena: `aEscena` toma las listas y los contornos ya al día.
    const avisos = this.avisos.reflejar({
      componentes: ids,
      actuales,
      cables: idsCables,
      actualesCables,
      componente: (id) => this.indiceHoja.componentes.get(id),
      r6Hoja,
    });
    const rehechos = new Set<string>();
    const refs = this.referencias.reflejar(ids, actuales);
    for (const id of refs.cambiadas) {
      if (ids.has(id)) continue;
      const c = this.indiceHoja.componentes.get(id);
      if (c) for (const k of this.escena.actualizar(id, this.aEscena(c))) this.vista?.invalidarRegion(k);
      rehechos.add(id);
    }
    if (refs.ajenos) this.alTocarOtrasHojas?.(refs.ajenos);
    // Los componentes cuyo contorno de aviso cambió sin que el cambio los nombre (R2 al borrar la bobina).
    for (const id of avisos.contornos) {
      if (ids.has(id) || rehechos.has(id)) continue;
      const c = this.indiceHoja.componentes.get(id);
      if (c) for (const k of this.escena.actualizar(id, this.aEscena(c))) this.vista?.invalidarRegion(k);
    }

    let tocaSeleccion = tocaDibujos;
    let quitados: string[] | null = null;
    for (const id of ids) {
      const c = actuales.get(id);
      if (c) {
        for (const k of this.escena.actualizar(id, this.aEscena(c))) this.vista?.invalidarRegion(k);
      } else {
        const k = this.escena.quitar(id);
        if (k) this.vista?.invalidarRegion(k);
      }
      if (this._seleccion.has(id)) {
        tocaSeleccion = true;
        if (!c) (quitados ??= []).push(id);
      }
    }
    if (idsCables.size > 0) {
      const indice = this.indiceHoja;
      // Con el índice al día con todo el cambio (los anfitriones de las T también).
      if (cambio.hojaEntera) {
        // La hoja entera transformada (todo seleccionado): cada unión va a T(p), sin recalcular y en bloque.
        // Sin invalidar sus cajas: cada unión está en el extremo de un cable del cambio, y la caja de la
        // unión (± MARGEN_UNION) cabe en la del tramo de ese cable (± MARGEN_CABLE), vieja y nueva, que
        // ya se invalidaron arriba (o al ocultarlo para el arrastre). Con todo seleccionado eran ~3850 más.
        this.uniones.transformar(cambio.hojaEntera);
        this.escena.transformarUniones(cambio.hojaEntera);
      } else {
        const uniones = this.uniones.actualizar(idsCables, indice);
        for (const u of uniones.quitadas) for (const k of this.escena.quitarUnion(u.x, u.y)) this.vista?.invalidarRegion(k);
        for (const u of uniones.puestas) for (const k of this.escena.ponerUnion(u)) this.vista?.invalidarRegion(k);
      }
      for (const id of idsCables) {
        const w = indice.cables.get(id);
        const c = w ? this.cableEscena(indice, w) : null;
        const cajas = c ? this.escena.ponerCable(id, c) : this.escena.quitarCable(id);
        for (const k of cajas) this.vista?.invalidarRegion(k);
        if (this._seleccion.has(id)) {
          tocaSeleccion = true;
          if (!c) (quitados ??= []).push(id);
        }
      }
    }
    // R11 (T29, I-A): con la escena y su índice ya al día, lo del cambio contra lo que tiene cerca.
    const r11 = this.avisos.reflejarR11(ids, idsCables, this.indiceHoja, this.consulta);
    // Lo seleccionado que ya no está (se borró, o se deshizo su Colocar) sale de la selección.
    if (quitados) {
      const nueva = new Set(this._seleccion);
      for (const id of quitados) nueva.delete(id);
      this._seleccion = nueva;
    }
    // Los avisos de algo seleccionado cambiaron sin que el cambio lo nombre (cablear la bobina seleccionada):
    // el panel muestra las notas nuevas y el anillo se rehace.
    if (!tocaSeleccion) for (const id of avisos.ids) if (this._seleccion.has(id)) tocaSeleccion = true;
    if (!tocaSeleccion) for (const id of r11.ids) if (this._seleccion.has(id)) tocaSeleccion = true;
    // Las listas se recalcularon (I4b2): el panel de una bobina o de un contacto seleccionado, también.
    if (!tocaSeleccion && refs.recalculo) tocaSeleccion = this.seleccionTieneReferencias();
    if (tocaSeleccion) {
      this.alCambiarSeleccion?.();
      // El resaltado se mueve con el componente, aunque su región no esté en pantalla.
      this.vista?.invalidar();
    }
    if (avisos.cuenta || r11.cuenta) this.alCambiarAvisos?.();
    return this.trasReflejar(cambio);
  }

  /**
   * Lleva a la escena los dibujos `ids` del cambio (T64) y rehace solo lo que
   * pisaban y lo que pisan sus trazos. Los que ya no están salen de la
   * selección. Devuelve si alguno estaba elegido; el aviso lo da quien llama.
   */
  private reflejarDibujos(ids: readonly string[]): boolean {
    for (const k of this.escena.cambiarDibujos(this.hojaActual()?.dibujos ?? [], ids)) this.vista?.invalidarRegion(k);
    const elegidos = ids.filter((id) => this._seleccion.has(id));
    const quitados = new Set(elegidos.filter((id) => !this.escena.esDibujo(id)));
    if (quitados.size > 0) this._seleccion = new Set([...this._seleccion].filter((id) => !quitados.has(id)));
    return elegidos.length > 0;
  }

  /**
   * Terminó R11 en reposo (T29, D6-A): los avisos aparecen ahora. Si tocan lo
   * seleccionado, el panel y el anillo se rehacen; si cambió la cuenta, la barra.
   */
  private alTerminarR11(c: CambioAvisos): void {
    let tocaSeleccion = false;
    // Por el conjunto más chico: pueden ser miles de ids y un solo seleccionado.
    const [chico, grande] = c.ids.size <= this._seleccion.size ? [c.ids, this._seleccion] : [this._seleccion, c.ids];
    for (const id of chico) {
      if (!grande.has(id)) continue;
      tocaSeleccion = true;
      break;
    }
    if (tocaSeleccion) {
      this.anillos = { clave: "", puntos: [] };
      this.alCambiarSeleccion?.();
      this.vista?.invalidar();
    }
    if (c.cuenta) this.alCambiarAvisos?.();
  }

  /**
   * Esta hoja vuelve a la vista, o cambiaron las hojas (I4b): los avisos que
   * miran todo el documento (R2, R4, R5 y R10) se ponen al día con lo que
   * cambiaron las otras hojas mientras esta no se veía. Los contornos que
   * cambian se rehacen; el panel y la barra, si les toca.
   */
  ponerAlDiaOtrasHojas(): void {
    // Las referencias (I4b2): las listas con contactos de otras hojas, y los números de hoja si se reordenaron.
    const refs = this.referencias.ponerAlDia();
    for (const id of refs.cambiadas) {
      const comp = this.indiceHoja.componentes.get(id);
      if (comp) for (const k of this.escena.actualizar(id, this.aEscena(comp))) this.vista?.invalidarRegion(k);
    }
    const c = this.avisos.ponerAlDiaOtras();
    if (c.ids.size === 0 && !c.cuenta) {
      if (refs.recalculo && this.seleccionTieneReferencias()) {
        this.alCambiarSeleccion?.();
        this.vista?.invalidar();
      }
      return;
    }
    for (const id of c.contornos) {
      const comp = this.indiceHoja.componentes.get(id);
      if (comp) for (const k of this.escena.actualizar(id, this.aEscena(comp))) this.vista?.invalidarRegion(k);
    }
    let tocaSeleccion = refs.recalculo && this.seleccionTieneReferencias();
    for (const id of c.ids) {
      if (!this._seleccion.has(id)) continue;
      tocaSeleccion = true;
      break;
    }
    if (tocaSeleccion) {
      this.anillos = { clave: "", puntos: [] };
      this.alCambiarSeleccion?.();
      this.vista?.invalidar();
    }
    if (c.cuenta) this.alCambiarAvisos?.();
  }

  /** Hay seleccionada una bobina o un contacto seguidor de la hoja (su panel muestra referencias, I4b2). */
  private seleccionTieneReferencias(): boolean {
    for (const id of this._seleccion) if (this.referencias.tieneLista(id)) return true;
    return false;
  }

  /**
   * Componentes de esta hoja que cambió el editor de otra (I4b2: renombrar
   * una bobina de otra hoja arrastró sus contactos de esta). Lo llama quien
   * tiene las hojas cuando esta vuelve a la vista; se refleja como un cambio
   * más (escena, avisos, referencias), sin paso de deshacer propio.
   */
  reflejarDeOtraHoja(ids: Iterable<string>): void {
    this.reflejar({ componentes: [...ids], cables: [] });
  }

  /** Después de un cambio, la herramienta cable vuelve a mirar qué hay bajo el cursor. */
  private trasReflejar(cambio: Cambio): Cambio {
    this.refrescarHerramienta();
    return cambio;
  }
}
