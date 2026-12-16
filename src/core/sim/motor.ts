// Motor de simulación (T30, fase 5): pulsar y soltar sobre la netlist de T28,
// hasta que las bobinas quedan quietas. Criterio en docs/plan-T30.md y
// docs/plan-fase5.md (sección 2, D2-B, D3-A, D4-A, D10-A).
//
// - Protecciones y seccionador (T36, D17-A): polos NA, cerrados salvo que un
//   clic los abra, los dispare o los funda (T44, más abajo).
// - Estado: pulsadores apretados y bobinas con tensión, una por etiqueta, en
//   el orden de `netlist.bobinas` (natural: K2 antes que K10). No es
//   documento: sin Comandos ni historial; el documento no cambia.
// - Recálculo (M3-A), de cero en cada iteración: los contactos que conducen
//   unen sus redes (union-find); cada grupo toma los potenciales de sus redes;
//   una carga se enciende con un potencial en cada borne, distintos, del mismo
//   sistema o de dos unidos (T49) y al menos uno fase.
// - Sistemas (T49; D-6c-9 B, D-T49-1 B, docs/plan-T49.md; `sistemas.ts`): un
//   grupo equipara sus potenciales. Dos de sistemas no unidos los unen (un
//   secundario con un borne a N): no es corto. Dos distintos no equiparados
//   del mismo sistema, o de dos ya unidos, son corto de todo el lazo: el
//   grupo y los que unieron esos sistemas. Lo de los cables solos se arma una
//   vez (`preparar`); un cálculo copia esas uniones solo si un grupo junta dos
//   potenciales con más de un sistema. El potencial de un grupo es el menor
//   (una fase, si tiene).
// - Salidas condicionadas (T50; D-6c-7 A, D-T50-1 A, docs/plan-T50.md): un
//   sistema tiene tensión siempre (la red, la continua y la variable) o con
//   su entrada (`netlist.condicionadas`): la conmutada, el mono y el variac
//   con su carga encendida (dos potenciales distintos de un mismo sistema con
//   tensión, o de dos unidos, uno fase; los dos bornes en la misma fase,
//   apagado); el trifásico con tres fases de un sistema en el primario (la
//   regla del motor). Sin tensión, sus potenciales no existen: ni cargas, ni
//   corto, ni unión. Se enciende desde apagado y solo se enciende: dos trafos
//   que se alimentan entre sí, sin otra fuente, quedan apagados. Los de
//   entrada fija por cables que llenan redes vacías se encienden una vez en
//   `preparar` (la base); en cada cálculo, una cola: al encenderse un sistema
//   se revisan solo las condicionadas cuya entrada puede tocar (por cables y
//   contactos). Un corto o una unión fase-fase no son monótonos (pueden
//   apagar una entrada): con alguno, pasadas desde apagado, como el oráculo.
//   Signo (D-6c-7): la red +1; el trifásico, la secuencia de su primario × el
//   signo del sistema de esas fases. El motor y el relé de fases miden la
//   paridad × el signo de su sistema.
// - Corriente (T51; D-6c-2 A, D-T51-1 A, docs/plan-T51.md): a una carga le
//   llega la corriente del sistema de cada potencial fase de sus bornes (el
//   neutro no aporta; con una unión fase-fase, la del potencial del grupo, el
//   menor). Si llega una que no acepta (`netlist.acepta`), no enciende (una
//   entrada de trafo así deja su secundario sin tensión) y avisa «B1 es de
//   continua: no anda con alterna» en cada paso a ese estado en un estado
//   estable, como la falta de fase. El motor, el primario trifásico y el relé
//   de fases no la miran: una G da una sola fase, así que con tres fases de
//   un sistema siempre es alterna (con falta de fase, solo ese aviso).
//   Sin cargas que rechacen una corriente presente, no se mira (`rechaza`);
//   con alguna, el cálculo y el cierre recorren solo esas (`revisar`, de
//   `netlist.rechazan`): las que aceptan las dos no cuestan nada.
// - Primario trifásico (T50): como un motor, alimentado con tres fases de un
//   sistema (`alimentados`, se rellena) y «Falta de fase en T1» al pasar a
//   falta en un estado estable.
// - Iteración (D2-B): de las bobinas que tienen que cambiar, cambia la de
//   etiqueta menor. Si al recalcular otra de esa lista ya no tiene que cambiar,
//   el resultado dependía del orden: «Carrera entre K1 y K2».
// - Se detiene (D3-A) por corto (en el estado en que aparece, M2-A), por un
//   estado de bobinas repetido (oscila) o al llegar al tope de cambios sin
//   repetir (2 × bobinas + 50, «No se estabilizó en N pasos»). Detenido,
//   pulsar y soltar no hacen nada hasta salir.
// - Cargas en serie (M1-B), en cada estado estable.
// - Carrera y cargas en serie avisan una vez por par o por grupo en cada
//   entrada a Simular; las detenciones, una vez (después no se recalcula).
// - Electroválvulas (T40, D-B5 A): `posiciones`, una por válvula de la
//   netlist (true: accionada, en 14). La monoestable sigue a su carga. La
//   biestable queda en la última bobina con tensión: con A1-A2 sola pasa a 14
//   y con B1-B2 sola a 12; sin ninguna queda donde estaba, y con las dos
//   también, con el aviso «Y1 con las dos bobinas» (D-T40-4 A). Solo se toma
//   de un estado estable: detenida (oscila, tope o corto) queda la última
//   estable (ajuste 2 de Bruno). Cada entrada arranca en 12 (D-T40-3 A). No
//   mueve contactos: no entra en el estado de bobinas ni en la iteración.
// - Motores trifásicos (T43; D-6b-2 A, D-6b-12 A, D-6b-13 A): `giros`, uno
//   por motor de la netlist, del último cálculo, como `encendidas`. Gira con
//   tres fases distintas en U, V y W (U1, V1 y W1 en el de 6); el sentido sale
//   de la paridad de sus índices de potencial (orden natural, L1 < L2 < L3):
//   par, horario (IEC 60034-8: U-V-W en L1-L2-L3 gira horario mirando el eje
//   del lado de accionamiento; una rotación cíclica es la misma secuencia y
//   cambiar dos fases la invierte); impar, antihorario. Con 1 o 2 fases (el
//   neutro no cuenta), quieto y «Falta de fase en M1» en cada paso a falta en
//   un estado estable (ajuste 1 de Bruno), no una vez por entrada; sin fases,
//   quieto y sin aviso. El de 6 gira solo en estrella (U2, V2 y W2 unidos) o
//   en triángulo (U1-W2, V1-U2, W1-V2), por grupos después de los contactos;
//   si no, quieto y sin aviso. Desde T49 las tres fases tienen que ser de su
//   propio sistema (una unión no cuenta; con una unión fase-fase, la fase del
//   grupo es la menor): si no, «Falta de fase en M1». El sentido es el de ese
//   sistema por su signo (T50, D-6c-7). No mueve contactos.
// - Protecciones a mano (T44; D-6b-8 a D-6b-11 A, docs/plan-T44.md):
//   `protecciones` (abierta o disparada; sin entrada, cerrada) y `fundidos`
//   (los polos fundidos de cada fusible), solo de la simulación: no van al
//   `.brn`, al historial ni a la netlist, y cada entrada arranca con todo
//   cerrado. `tocar` aplica un clic según la clase (`CLASE_PROTECCION`). Una
//   abierta, disparada o fundida no conduce en esos polos; el térmico
//   disparado no abre los suyos: acciona sus 95-96 y 97-98 (por la etiqueta)
//   y corta el mando. El recálculo es completo, como pulsar (M3-A). Cada
//   disparo y cada fundido avisa; abrir, cerrar, rearmar y reponer no.
// - Corto con disparo (T45; D-6b-6, 7, 8 y 16 A, D-T45-1 a 3 A,
//   docs/plan-T45.md): donde un corto detendría (M2-A), con las mismas
//   bobinas, por cada grupo en corto se buscan las protecciones que cortan
//   (`corta` de su definición: TM, guardamotor y fusibles), cerradas y con un
//   polo que conduce en él. Su distancia a la fuente sale de un BFS por los
//   contactos que conducen desde las redes con potencial (la de un polo, la
//   menor de sus dos redes; la de la protección, la mayor de sus polos en el
//   grupo). De la más lejana a la más cercana, la primera distancia en que
//   alguna, abierta sola, deja el grupo sin dos potenciales, dispara (todas
//   las de esa distancia que lo hagan). La TM y el guardamotor abren todos
//   sus polos; el fusible funde los suyos del grupo (las fases en corto). Si
//   un grupo no tiene ninguna, se detiene como antes, sin disparar. Después se
//   recalcula y la iteración sigue: el disparo vacía los estados vistos y la
//   carrera (las protecciones solo abren dentro del recálculo, así que repetir
//   bobinas tras un disparo no es un ciclo); el tope cuenta solo cambios de
//   bobina. Cada disparo abre un polo más: termina. Avisa cada vez.
// - Relés (T46; D-6b-3, D-6b-14 A, docs/plan-T46.md): el de control de fases
//   está accionado con tres fases distintas en L1, L2 y L3 y paridad par (la
//   del motor, D-6b-12); su estado sale de cada cálculo, como el de una
//   bobina, e itera con ellas en el mismo estado (orden natural de etiquetas):
//   un contacto suyo que corta su propia medición oscila y se detiene. Vive
//   en `fases`, como `tension`: no va al `.brn`, al historial ni a la netlist.
//   Avisa «Falta de fase en F3» o «Secuencia invertida en F3» en cada paso a
//   ese estado, solo en el estado final estable (ajuste 4 de Bruno). El de
//   sobrecorriente es una protección como el térmico: sus polos conducen
//   siempre y disparado acciona sus 11-14 y 11-12. Los contactos 11-14 y
//   11-12 con la etiqueta de otra cosa (una K, un térmico), como los 95-96 y
//   97-98 con la de un relé, quedan en reposo (ajuste 1).
// - Sensor PNP (T52; D-6c-6 A, D-T52-1 a 3 A/B, docs/plan-T52.md): un
//   contacto a mano cuyo componente tiene una carga con un borne del polo
//   (`enPolo`: la BN-BU). Conduce accionado y con BN-BU encendida (la regla
//   de las cargas, T50 y T51, más la polaridad: en continua el + es fase y el −
//   neutro, y el PNP pide BN en fase y BU en neutro; al revés no enciende).
//   Cada sensor es un elemento del estado de la iteración, después de las
//   bobinas y los relés de fases: «conduce», que quiere ser accionado y
//   alimentado en cada cálculo, como el relé de fases. Al accionarlo arranca
//   con la alimentación del último cálculo y al soltarlo, abierto (D-T52-2
//   A): conmuta en el mismo cálculo, como un pulsador; si eso lo deja sin
//   alimentación, la iteración lo abre (con un NC de K1 en BU que él activa,
//   oscila). Accionado sin conducir en un estado estable avisa al pasar, como
//   la falta de fase: «B1 no conmuta: sin alimentación»; si su carga rechaza
//   la corriente (en alterna), el de corriente de T51 en su lugar (D-T52-3 A).
// - Pausa y Paso (I1a; D1, D5 B, D6, D7 y D9 A, D-I1a-1 A, docs/plan-I1a.md):
//   la iteración son dos funciones. `mirar` recalcula y ve qué bobinas tienen
//   que cambiar, con todo lo que eso trae (carrera, corto y su disparo,
//   estable, oscila, tope); `mover` cambia la de etiqueta menor. Una vuelta es
//   `mover` y `mirar`. Play mira y da vueltas hasta que nada cambie. En Pausa,
//   entrar, un clic o un toque solo miran: se aplican y las bobinas esperan;
//   `paso` da una vuelta y `reanudar`, las que faltan. Como el paso termina
//   mirando, la protección dispara en el mismo clic o paso (D6 A) y la
//   oscilación detiene en el paso que repite el estado (D7 A). Lo que la
//   iteración recuerda entre pasos está en `enCurso`; un clic empieza otro
//   recorrido (D-I1a-1 A), como en Play. Con bobinas esperando no salen los
//   avisos de estado estable (serie, dos bobinas, falta de fase, relé de
//   fases) y la biestable queda donde estaba: así, por pasos se llega al mismo
//   estado y a los mismos avisos que en Play.
// - Relés temporizadores (T56; D-TM-1 A, D-T56-1 A, D-T56-2 B, ajustes 1 a 4
//   de Bruno, docs/plan-T56.md): `tiempo`, ms enteros desde que entró, lo
//   mueven `avanzar` y `paso`; el motor no lee la hora. La bobina KT es una
//   bobina más de la iteración; su 15-16-18 (modo 7) sigue a la salida del KT
//   (`salidas`), no a la tensión. Lo instantáneo va en la iteración, al mover
//   la bobina: a la conexión, sin tensión vuelve a reposo (si vuelve la
//   tensión, recuenta, como un K); a la desconexión, con tensión pasa a 15-18.
//   Lo demorado, solo en un estado estable (`cerrar`): si falta la cuenta (a
//   la conexión, con tensión y en reposo; a la desconexión, sin tensión y en
//   15-18) y no hay, vence en `tiempo` + T; si no falta, se cancela. Las idas
//   y vueltas de la iteración no la arrancan ni la cancelan. `avanzar` vence
//   por momentos, en orden: los del mismo ms juntos y un solo recálculo, sin
//   orden entre ellos (ajuste 1); cada momento es otro recorrido. Termina: T
//   ≥ 100 ms, así una cuenta nueva vence después del momento en que arrancó.
//   Los KT van por id interno de su bobina, no por etiqueta (ajuste 2). En
//   Pausa no avanza; `paso` sin bobinas esperando salta al próximo
//   vencimiento y mira (D-T56-2 B). Un intermitente (el KT por su propio 16)
//   da un pulso y otra cuenta: no oscila. La clave de oscila suma las
//   salidas. Nada va al `.brn`: cada entrada arranca en 0, sin cuentas.
// - Falta de fase con retardo (T60; D-TM-4 A, D-T60-1 y 2 A, ajustes 1 a 5 de
//   Bruno, docs/plan-T60.md): un motor en falta en un estado estable, sin
//   cuenta y con alguna protección que la dispare en su camino, cuenta 10 s
//   fijos (`vencenFalta`, por motor); sin falta se borra; si sigue, sigue.
//   Avisa «Falta de fase en M1: dispara en 10 s» al pasar a falta con cuenta.
//   Vence con los KT del mismo ms (juntos, un recálculo): dispara las
//   candidatas del estado de antes, sin repetir, y avisa «F1 disparó: falta de
//   fase en M1» (con varios motores, el primero por etiqueta y después por
//   id). Candidatas (D-T60-1 A): el térmico, el guardamotor y el 51, sin
//   abrir ni disparar, con un polo en el camino: dos BFS por los contactos que
//   conducen, desde los bornes del motor (sin pasar de una fuente) y desde las
//   redes con una fase con tensión; un polo está en el camino si al cruzarlo
//   se aleja del motor y se acerca a la fuente. Gana la más cercana al motor
//   y, empatadas (ramas en paralelo), todas. Si después sigue en falta y hay
//   otra candidata (un térmico disparado cuyos polos conducen, con su 95-96
//   sin cablear), cuenta de cero (ajuste 1). Sin candidata, ni cuenta ni turno.
//   Pausa congela, Paso salta al vencimiento y nada va al `.brn`.
//
// No lee el reloj: el límite es la cantidad de cambios. Sin DOM.

import { buscarSimbolo } from "../symbols";
import type { Hoja } from "../model/documento";
import { listaY, validar, type Aviso } from "../model/validaciones";
import { ALTERNA, armarNetlist, compararEtiquetas, CONTINUA, LAS_DOS, type ClaseProteccion, type CondicionadaNetlist, type MotorNetlist, type Netlist, type ProteccionNetlist } from "./netlist";
import type { Corriente } from "../symbols";
import { caminoDuenos, copiarUniones, sistemasUnidos, unionesPorCables, unirPotenciales, UNIDOS, CORTO, type Uniones } from "./sistemas";

/** Sentido de giro de un motor trifásico (T43): 1 horario, −1 antihorario, 0 quieto. */
export type Giro = 1 | -1 | 0;

/** Un aviso de la simulación. Las etiquetas van normalizadas. */
export type AvisoSim =
  /** `etiquetas`: la bobina que cambió y la que dejó de cambiar, en ese orden. */
  | { readonly tipo: "carrera"; readonly etiquetas: readonly [string, string] }
  /** `cargas`: los componentes, en el orden de la netlist; `etiquetas`, las suyas. */
  | { readonly tipo: "serie"; readonly cargas: readonly string[]; readonly etiquetas: readonly string[] }
  /** `etiquetas`: las bobinas que cambian en el ciclo, en orden natural. */
  | { readonly tipo: "oscila"; readonly etiquetas: readonly string[] }
  | { readonly tipo: "tope"; readonly pasos: number }
  /** Electroválvula biestable con las dos bobinas con tensión (T40, D-B5 A); `etiqueta` normalizada, "" sin etiqueta. */
  | { readonly tipo: "dos_bobinas"; readonly comp: string; readonly etiqueta: string }
  /**
   * Motor trifásico (T43) o primario trifásico (T50, `trafo`) con 1 o 2 fases; `etiqueta` normalizada, "" sin
   * etiqueta. Avisa en cada paso a falta. `dispara`: el motor arrancó la cuenta de 10 s (T60).
   */
  | { readonly tipo: "falta_fase"; readonly comp: string; readonly etiqueta: string; readonly trafo?: true; readonly dispara?: true }
  /** Protección disparada por la falta de fase de un motor (T60); `motor`, su etiqueta normalizada ("" sin etiqueta). Avisa cada vez. */
  | { readonly tipo: "disparo_falta"; readonly comp: string; readonly etiqueta: string; readonly clase: ClaseFalta; readonly motor: string }
  /**
   * Carga con una corriente que no acepta (T51, D-6c-2 A): `acepta`, la suya; `llega`, la que le llega ("mixta":
   * las dos). `etiqueta` normalizada, "" sin etiqueta. Avisa en cada paso a ese estado, como la falta de fase.
   */
  | { readonly tipo: "corriente"; readonly comp: string; readonly etiqueta: string; readonly acepta: Corriente; readonly llega: Corriente | "mixta" }
  /** Sensor accionado que no conduce por falta de alimentación (T52); `etiqueta` normalizada, "" sin etiqueta. Avisa en cada paso a ese estado. */
  | { readonly tipo: "sin_alimentacion"; readonly comp: string; readonly etiqueta: string }
  /** Protección disparada con un clic (T44): el térmico y el guardamotor (sobrecarga) y el diferencial (su «T»). Avisa cada vez. */
  | { readonly tipo: "disparo"; readonly comp: string; readonly etiqueta: string; readonly clase: Extract<ClaseProteccion, "termico" | "guardamotor" | "diferencial" | "sobrecorriente"> }
  /** Relé de control de fases (T46) con falta de fase o con la secuencia invertida; `etiqueta` normalizada, "" sin etiqueta. Avisa en cada paso a ese estado. */
  | { readonly tipo: "rele_fases"; readonly comp: string; readonly etiqueta: string; readonly causa: "falta" | "secuencia" }
  /** Polo fundido de un fusible con un clic (T44); `donde`: el potencial de su red («L2») o sus bornes («3-4»). Avisa cada vez. */
  | { readonly tipo: "fundido"; readonly comp: string; readonly etiqueta: string; readonly polo: number; readonly donde: string }
  /**
   * Protección disparada (TM, guardamotor) o fundida (fusible) por un corto (T45). `polos`: los que abrió el
   * fusible (índices en `polosDe`; vacío en las otras); `donde`: el potencial de cada uno, del lado de la fuente;
   * `nombres`: los del corto, como en «Cortocircuito entre…». Avisa cada vez.
   */
  | {
      readonly tipo: "disparo_corto";
      readonly comp: string;
      readonly etiqueta: string;
      readonly clase: Extract<ClaseProteccion, "maniobra" | "guardamotor" | "fusible">;
      readonly polos: readonly number[];
      readonly donde: readonly string[];
      readonly nombres: readonly string[];
    }
  /** `redes`: índices en `netlist.redes`; `potenciales`: en `netlist.potenciales`; `nombres`: los suyos, como se muestran. */
  | { readonly tipo: "corto"; readonly redes: readonly number[]; readonly potenciales: readonly number[]; readonly nombres: readonly string[] };

/** Por qué se detuvo: el aviso de la detención. */
export type Detencion = Extract<AvisoSim, { tipo: "oscila" | "tope" | "corto" }>;

export interface Simulacion {
  readonly netlist: Netlist;
  /** Cambios de bobina permitidos en cada recálculo. */
  readonly tope: number;
  /** Ids de los pulsadores apretados (un clic acciona todos sus polos). */
  readonly pulsados: ReadonlySet<string>;
  /** Por bobina de `netlist.bobinas`. */
  readonly tension: readonly boolean[];
  /** Por polo de `netlist.contactos`. */
  readonly conducen: readonly boolean[];
  /** Por carga de `netlist.cargas`. */
  readonly encendidas: readonly boolean[];
  /** Por válvula de `netlist.valvulas` (T40): accionada (en 14). */
  readonly posiciones: readonly boolean[];
  /** Por red de `netlist.redes`: índice en `netlist.potenciales` (con una unión, el menor del grupo, T49), o null sin potencial o en corto. */
  readonly potencialDeRed: readonly (number | null)[];
  /** Por motor de `netlist.motores` (T43). */
  readonly giros: readonly Giro[];
  /** Por motor: le faltaba fase en el último estado estable (interno: el aviso sale al pasar a falta). */
  readonly faltas: readonly boolean[];
  /** Por primario de `netlist.primarios` (T50): alimentado, con tres fases de un sistema. */
  readonly alimentados: readonly boolean[];
  /** Por primario (T50): le faltaba fase en el último estado estable (interno, como `faltas`). */
  readonly faltasPrimario: readonly boolean[];
  /**
   * Por carga (T51): la corriente que le llegaba y no acepta en el último estado estable, por bits (0 ninguna;
   * interno, como `faltas`: el aviso sale al pasar). Vacío si ninguna la rechazaba (falta = 0).
   */
  readonly rechazos: readonly number[];
  /** Por relé de `netlist.relesFases` (T46): accionado (fases bien: 11-14 cerrado, 11-12 abierto). */
  readonly fases: readonly boolean[];
  /** Por relé: su estado en el último estado estable (interno: 0 sin fases, 1 bien, −1 invertida, `FALTA`; el aviso sale al pasar). */
  readonly estadoFases: readonly number[];
  /** Por sensor de `sensores(netlist)` (T52): conduce (accionado y alimentado). */
  readonly sensores: readonly boolean[];
  /** Por sensor (T52): accionado sin conducir en el último estado estable (interno, como `faltas`: el aviso sale al pasar). */
  readonly sinAlimentar: readonly boolean[];
  /** Tiempo de la simulación (T56, D-TM-1 A): ms enteros desde que entró. Lo mueven `avanzar` y `paso`. */
  readonly tiempo: number;
  /** Por KT de `temporizadores(netlist)` (T56): su 15-16-18 en 15-18. Vacío sin KT. */
  readonly salidas: readonly boolean[];
  /** Por KT (T56): cuándo vence su cuenta (ms, en la escala de `tiempo`), o −1 sin cuenta. Vacío sin KT. */
  readonly vencen: readonly number[];
  /** Los KT que vencieron en la última operación (`avanzar` o `paso`), índices en `temporizadores`, en orden; un intermitente puede repetirse. */
  readonly vencidos: readonly number[];
  /** Por motor de `netlist.motores` (T60): cuándo vence su falta de fase (ms, en la escala de `tiempo`), o −1. Vacío sin motores. */
  readonly vencenFalta: readonly number[];
  /** Los motores cuya falta venció en la última operación (`avanzar` o `paso`), índices en `netlist.motores`, en orden (T60). */
  readonly faltasVencidas: readonly number[];
  /** Protecciones abiertas o disparadas (T44), por id; sin entrada, cerrada. */
  readonly protecciones: ReadonlyMap<string, EstadoProteccion>;
  /** Polos fundidos de los fusibles (T44), por id: índices en `polosDe`. */
  readonly fundidos: ReadonlyMap<string, ReadonlySet<number>>;
  /** Por polo de `netlist.contactos` (interno): 1 abre la protección (modo 3) o acciona el contacto del térmico (modo 4). */
  readonly forzado: Uint8Array;
  readonly detenida: Detencion | null;
  /** En Pausa (I1a): entrar, pulsar, soltar y tocar se aplican y las bobinas esperan. */
  readonly pausada: boolean;
  /** Solo en Pausa con bobinas esperando (I1a, interno): lo que la iteración recuerda hasta el próximo paso. */
  readonly enCurso: Recorrido | null;
  /** Todos los de esta entrada a Simular, en el orden en que salieron; sin repetir, salvo la falta de fase (T43), el disparo y el fundido (T44), el disparo por corto (T45), la corriente (T51) y el sensor sin alimentación (T52). */
  readonly avisos: readonly AvisoSim[];
  /** Los que sumó la última operación (entrar, pulsar, soltar, tocar, paso o reanudar). */
  readonly nuevos: readonly AvisoSim[];
  /** Claves de los avisos ya dados (interno). */
  readonly vistos: ReadonlySet<string>;
}

/** Lo que la iteración recuerda entre una vuelta y la siguiente (avisos de carrera y oscila, y el tope). */
export interface Recorrido {
  /** Estado de bobinas → cuántos de `cambios` había al pasar por él. */
  readonly visitados: Map<string, number>;
  /** Las bobinas que cambiaron, en orden, desde el último disparo por corto. */
  readonly cambios: number[];
  /** Cambios de bobina en todo el recálculo: los que cuenta el tope (un disparo no lo reinicia). */
  hechos: number;
  /** Las que tenían que cambiar en la última mirada. */
  anteriores: number[];
  /** De `anteriores`, la que cambia (o la que cambió, hasta la mirada siguiente); -1 si ninguna. */
  cambiada: number;
}

/** Estado de una protección que no está cerrada (T44). */
export type EstadoProteccion = "abierta" | "disparada";

/** Las clases que dispara una falta de fase (T60, D-T60-1 A): las de sobrecarga. La TM y el fusible, nunca. */
export type ClaseFalta = Extract<ClaseProteccion, "termico" | "guardamotor" | "sobrecorriente">;

/** Lo que cuenta un motor en falta antes de disparar (T60, D-TM-4 A): 10 s fijos. */
export const MS_FALTA = 10_000;

/** Lo de los cables solos con unos sistemas con tensión (T50): la base de un cálculo. */
interface Base {
  /** Por red: índice de su potencial con tensión menor (T49), -1 sin ninguno. */
  potRed: Int32Array;
  /** Por red, null si no hay ninguna: en corto por cables con su lazo (T49). */
  cortoRed: Uint8Array | null;
  /** Las uniones de los cables solos (T49). */
  uniones: Uniones;
  /** Por potencial: su sistema unido por los cables solos (T49). */
  sisCables: Int32Array;
}

/** Las salidas condicionadas de la netlist (T50): lo que no cambia en toda la entrada. */
interface Condicion {
  /** Por sistema: 1 con tensión siempre (la red, la continua y la variable). */
  siempre: Uint8Array;
  /** Por sistema: 1 con tensión en la base (siempre, o encendido por cables en `preparar`). */
  activoBase: Uint8Array;
  /** Por sistema: su signo en la base (D-6c-7). */
  signoBase: Int8Array;
  /** Índices en `netlist.condicionadas` de las que no están en la base. */
  dinamicas: number[];
  /** De esas, las que puede tocar la base: las primeras de la cola. */
  iniciales: number[];
  /** Por sistema: las de `dinamicas` cuya entrada puede tocar (por cables y contactos, conduzcan o no). */
  hijos: number[][];
  /** Por sistema: sus potenciales. */
  potsDe: number[][];
  /** Por potencial: su red. */
  redDePot: Int32Array;
  /**
   * Un sistema con dos condicionadas y alguna trifásica (dos T con la misma
   * etiqueta): el signo depende de cuál enciende primero, así que van siempre
   * las pasadas (gana la primera de la netlist en su pasada).
   */
  ambiguo: boolean;
}

/** Lo que miran la secuencia y la entrada de una condicionada. */
type Fases = Pick<Pre, "esFase" | "sistemaDe" | "faseCorr" | "rechaza">;

/** Lo que no cambia en toda la entrada: armado una vez por netlist. */
interface Pre {
  /** Los cables con los sistemas con tensión en la base (T50; sin condicionadas, todos). */
  base: Base;
  /** Las salidas condicionadas (T50); null si no hay ninguna. */
  cond: Condicion | null;
  /** Por sistema, 1: todos con tensión (sin condicionadas). */
  unos: Uint8Array;
  /** Por sistema, 1: el signo de todos (sin condicionadas). */
  signos: Int8Array;
  /** Por potencial: su sistema (`netlist.sistemaDe`, T49). */
  sistemaDe: Int32Array;
  /** Más de un sistema (T49): con uno solo, dos potenciales en un grupo son corto sin más. */
  variosSistemas: boolean;
  /** Por potencial: es fase. */
  esFase: boolean[];
  /** Por potencial (T51): la corriente de su sistema si es fase; 0 si es neutro (no aporta). */
  faseCorr: Uint8Array;
  /** Por carga (T51): las corrientes presentes que no acepta, por bits; null si ninguna rechaza nada (no se mira). */
  rechaza: Uint8Array | null;
  /** Las cargas de `netlist.rechazan` que rechazan una corriente presente (T51), en orden; vacío con `rechaza` null. */
  revisar: Int32Array;
  /**
   * Por contacto: 0 a mano (pulsado), 1 por bobina (`bobinaDe`), 2 en reposo, 3
   * protección (cerrada salvo `forzado`, T36 y T44), 4 contacto del térmico o
   * del relé de sobrecorriente de su etiqueta (accionado con `forzado`, T44 y
   * T46), 5 contacto del relé de fases de su etiqueta (T46), 6 sensor (T52:
   * accionado y alimentado, su elemento del estado), 7 contacto de un KT (T56:
   * sigue a su salida).
   */
  modo: Int8Array;
  /**
   * Por contacto con modo 1, 5 o 6: índice en el estado de la iteración (las
   * bobinas de `netlist.bobinas`, los relés de `netlist.relesFases` y,
   * después, los sensores, T52). Con modo 7: el de su KT en `kts` (T56).
   */
  bobinaDe: Int32Array;
  /** Los relés temporizadores (T56), por id interno de su bobina (ajuste 2): el orden de `salidas` y `vencen`. */
  kts: TemporizadorSim[];
  /** Por elemento del estado de la iteración (T56): su KT en `kts`, o −1. */
  ktDe: Int32Array;
  /** Los sensores (T52), en el orden de su primer polo en `netlist.contactos`. */
  sensores: SensorSim[];
  /** Por id de sensor: su índice en `sensores`. */
  sensorDe: Map<string, number>;
  /** Por elemento del estado de la iteración (bobinas, relés de fases, T46, y sensores, T52): su lugar en el orden natural de etiquetas. */
  rango: Int32Array;
  /** Los elementos del estado de la iteración en el orden natural de etiquetas (la inversa de `rango`): `mirar` los recorre así sin ordenar en cada cálculo (T52). */
  porRango: Int32Array;
  /** Por elemento del estado de la iteración: su etiqueta. */
  etiquetas: string[];
  /** Ids de los contactos a mano. */
  pulsables: Set<string>;
  /** Ids de los contactos a mano enclavados (selector y seta, T36): un clic acciona y otro libera. */
  enclavados: Set<string>;
  /** Por carga: índice de su bobina en `netlist.bobinas`, o -1. */
  cargaBobina: Int32Array;
  /** Por red: las cargas con un borne en ella (repetida si tiene los dos), en el orden de `netlist.cargas`. */
  cargasEnRed: number[][];
  /** Por red: los polos con un borne en ella (repetido si tiene los dos). */
  contactosEnRed: number[][];
  /** Por red: bornes que no son de cargas ni de contactos. */
  otrosEnRed: Int32Array;
  /** Por id de protección, o de un contacto 95-96 o 97-98 de un térmico: índice en `netlist.protecciones` (T44). */
  objetivo: Map<string, number>;
  /** Por protección (T44): en el térmico y en el de sobrecorriente (T46), sus contactos de modo 4 (índices en `netlist.contactos`). */
  contactosTermico: number[][];
  /** `forzado` sin nada abierto ni disparado (T44): el de cada entrada, sin pedir memoria al pulsar. */
  ceros: Uint8Array;
  /** Las protecciones que cortan un corto (T45, `corta` de su definición): índices en `netlist.protecciones`. */
  cortan: number[];
}

/** Un relé temporizador (T56): su bobina y su tiempo. */
export interface TemporizadorSim {
  /** Id de su bobina. */
  readonly comp: string;
  /** Etiqueta normalizada. */
  readonly etiqueta: string;
  /** Su bobina: índice en `netlist.bobinas` (y en el estado de la iteración). */
  readonly bobina: number;
  /** A la conexión (true) o a la desconexión. */
  readonly conexion: boolean;
  /** Tiempo en ms enteros (100 a 3 600 000). */
  readonly ms: number;
}

/** Un sensor PNP (T52): un contacto a mano con su carga BN-BU. */
export interface SensorSim {
  readonly comp: string;
  /** Etiqueta normalizada ("" sin etiqueta). */
  readonly etiqueta: string;
  /** Su carga BN-BU: índice en `netlist.cargas`. */
  readonly carga: number;
  /** El borne del polo (BN) es el `a` de la carga. */
  readonly bnEnA: boolean;
}

const CACHE = new WeakMap<Netlist, Pre>();

/** Sin relés de fases (T46): la misma lista vacía en cada recálculo. */
const SIN_FASES: readonly boolean[] = [];

/** Sin KT (T56): `vencen` y `vencidos` vacíos, siempre los mismos. */
const SIN_NUMEROS: readonly number[] = [];

/** Sin KT (T56): la salida de un recálculo; `mover` no la toca (sin KT no hay a quién). */
const SIN_SALIDA: boolean[] = [];

function preparar(n: Netlist): Pre {
  const hecho = CACHE.get(n);
  if (hecho) return hecho;
  const R = n.redes.length;
  const sistemaDe = Int32Array.from(n.sistemaDe);
  const variosSistemas = n.sistemas.length > 1;
  const esFase = n.potenciales.map((p) => p.papel === "fase");
  // Corriente (T51): la de cada fase; las que no acepta cada carga, de las que hay.
  const faseCorr = new Uint8Array(n.potenciales.length);
  let presentes = 0;
  n.potenciales.forEach((p, i) => {
    if (p.papel === "fase") presentes |= faseCorr[i] = n.corrienteSistema[sistemaDe[i]!]!;
  });
  const sinAceptar = Uint8Array.from(n.acepta, (a) => LAS_DOS & ~a & presentes);
  const revisar = Int32Array.from(n.rechazan.filter((k) => sinAceptar[k] !== 0));
  const rechaza = revisar.length > 0 ? sinAceptar : null;
  const { base, cond } = prepararCondicion(n, { esFase, sistemaDe, faseCorr, rechaza });
  const unos = new Uint8Array(n.sistemas.length).fill(1);
  const signos = new Int8Array(n.sistemas.length).fill(1);

  const indiceBobina = new Map(n.bobinas.map((b, i) => [b.etiqueta, i]));
  const modo = new Int8Array(n.contactos.length);
  const bobinaDe = new Int32Array(n.contactos.length).fill(-1);
  const pulsables = new Set<string>();
  const enclavados = new Set<string>();
  // Protecciones (T44): cada una y los contactos de cada térmico (y de cada relé de sobrecorriente, T46) por su etiqueta (única: R4 impide entrar con dos).
  const objetivo = new Map<string, number>();
  const termicoDe = new Map<string, number>();
  const sobreDe = new Map<string, number>();
  const contactosTermico: number[][] = n.protecciones.map(() => []);
  n.protecciones.forEach((p, k) => {
    objetivo.set(p.comp, k);
    if (p.clase !== "termico" && p.clase !== "sobrecorriente") return;
    for (const id of p.contactosTermico) objetivo.set(id, k);
    if (p.etiqueta !== "") (p.clase === "termico" ? termicoDe : sobreDe).set(p.etiqueta, k);
  });
  // Relés de fases (T46): van en el estado de la iteración después de las bobinas.
  const B = n.bobinas.length;
  const faseDe = new Map<string, number>();
  n.relesFases.forEach((r, k) => {
    if (r.etiqueta !== "") faseDe.set(r.etiqueta, B + k);
  });
  // Sensores (T52): un contacto a mano cuyo componente tiene una carga con un borne del polo (la BN-BU); van
  // en el estado de la iteración después de los relés de fases.
  const F = n.relesFases.length;
  const cargaDelPolo = new Map<string, number>();
  n.cargas.forEach((k, i) => {
    if ((k.enPolo[0] || k.enPolo[1]) && !cargaDelPolo.has(k.comp)) cargaDelPolo.set(k.comp, i);
  });
  const sensores: SensorSim[] = [];
  const sensorDe = new Map<string, number>();
  if (cargaDelPolo.size > 0) {
    for (const c of n.contactos) {
      if (c.accionamiento !== "manual_momentaneo" && c.accionamiento !== "manual_enclavado") continue;
      const k = cargaDelPolo.get(c.comp);
      if (k === undefined || sensorDe.has(c.comp)) continue;
      sensorDe.set(c.comp, sensores.length);
      sensores.push({ comp: c.comp, etiqueta: c.etiqueta, carga: k, bnEnA: n.cargas[k]!.enPolo[0] });
    }
  }
  const etiquetas = [...n.bobinas.map((b) => b.etiqueta), ...n.relesFases.map((r) => r.etiqueta), ...sensores.map((s) => s.etiqueta)];
  const rango = new Int32Array(etiquetas.length);
  const porRango = new Int32Array(etiquetas.length);
  etiquetas
    .map((_, g) => g)
    .sort((x, y) => compararEtiquetas(etiquetas[x]!, etiquetas[y]!) || x - y)
    .forEach((g, i) => {
      rango[g] = i;
      porRango[i] = g;
    });
  // Relés temporizadores (T56): las bobinas con `kt`, por id interno de la bobina (ajuste 2), no por etiqueta.
  const kts: TemporizadorSim[] = [];
  n.bobinas.forEach((b, g) => {
    if (b.kt) kts.push({ comp: b.kt.comp, etiqueta: b.etiqueta, bobina: g, conexion: b.kt.conexion, ms: b.kt.ms });
  });
  kts.sort((x, y) => compararEtiquetas(x.comp, y.comp) || x.bobina - y.bobina);
  const ktDe = new Int32Array(etiquetas.length).fill(-1);
  kts.forEach((k, i) => (ktDe[k.bobina] = i));
  n.contactos.forEach((c, i) => {
    if (c.accionamiento === "manual_momentaneo" || c.accionamiento === "manual_enclavado") {
      const s = sensorDe.get(c.comp);
      modo[i] = s === undefined ? 0 : 6;
      if (s !== undefined) bobinaDe[i] = B + F + s;
      pulsables.add(c.comp);
      if (c.accionamiento === "manual_enclavado") enclavados.add(c.comp);
    } else if (c.accionamiento === null) {
      modo[i] = 3; // protección o seccionador: cerrado en 6a (T36, D17-A)
    } else if (c.accionamiento === "bobina" && indiceBobina.has(c.etiqueta)) {
      // El de un KT (T56) sigue a la salida del KT, no a la tensión de la bobina.
      const g = indiceBobina.get(c.etiqueta)!;
      const k = ktDe[g]!;
      modo[i] = k >= 0 ? 7 : 1;
      bobinaDe[i] = k >= 0 ? k : g;
    } else if (c.accionamiento === "termico" && termicoDe.has(c.etiqueta)) {
      modo[i] = 4; // 95-96 o 97-98: sigue al térmico de su etiqueta (T44)
      contactosTermico[termicoDe.get(c.etiqueta)!]!.push(i);
    } else if (c.accionamiento === "rele" && sobreDe.has(c.etiqueta)) {
      modo[i] = 4; // 11-14 u 11-12: sigue al relé de sobrecorriente de su etiqueta (T46)
      contactosTermico[sobreDe.get(c.etiqueta)!]!.push(i);
    } else if (c.accionamiento === "rele" && faseDe.has(c.etiqueta)) {
      modo[i] = 5; // 11-14 u 11-12: sigue al relé de fases de su etiqueta (T46)
      bobinaDe[i] = faseDe.get(c.etiqueta)!;
    } else {
      modo[i] = 2; // sin bobina, térmico o relé de su etiqueta (o de otro tipo, ajuste 1 de T46): en reposo
    }
  });

  const cargaBobina = new Int32Array(n.cargas.length).fill(-1);
  n.bobinas.forEach((b, g) => b.cargas.forEach((k) => (cargaBobina[k] = g)));

  // Por los extremos de cada polo y de cada carga (T34): un componente puede
  // tener varios polos, así que no se busca por componente. Cada extremo es
  // un borne; los que sobran en la red son de otros (fuentes, desconocidos…).
  const cargasEnRed: number[][] = Array.from({ length: R }, () => []);
  const contactosEnRed: number[][] = Array.from({ length: R }, () => []);
  const otrosEnRed = new Int32Array(R);
  n.redes.forEach((r, i) => (otrosEnRed[i] = r.bornes.length));
  n.cargas.forEach((k, i) => {
    cargasEnRed[k.a]!.push(i);
    cargasEnRed[k.b]!.push(i);
    // Por borne: el BN del sensor (T40) es de la carga y del polo, y ya se restó con el polo.
    if (!k.enPolo[0]) otrosEnRed[k.a]!--;
    if (!k.enPolo[1]) otrosEnRed[k.b]!--;
  });
  n.contactos.forEach((c, i) => {
    contactosEnRed[c.a]!.push(i);
    contactosEnRed[c.b]!.push(i);
    otrosEnRed[c.a]!--;
    otrosEnRed[c.b]!--;
  });

  const ceros = new Uint8Array(n.contactos.length);
  const cortan = n.protecciones.flatMap((p, k) => (buscarSimbolo(p.tipo)?.corta === true ? [k] : []));
  const pre: Pre = { base, cond, unos, signos, sistemaDe, variosSistemas, esFase, faseCorr, rechaza, revisar, modo, bobinaDe, kts, ktDe, sensores, sensorDe, rango, porRango, etiquetas, pulsables, enclavados, cargaBobina, cargasEnRed, contactosEnRed, otrosEnRed, objetivo, contactosTermico, ceros, cortan };
  CACHE.set(n, pre);
  return pre;
}

/** La base con los potenciales de los sistemas de `activo` (null: todos): los cables solos (T49, T50). */
function armarBase(n: Netlist, sistemaDe: Int32Array, activo: Uint8Array | null): Base {
  const R = n.redes.length;
  const conTension = (p: number) => activo![sistemaDe[p]!] === 1;
  const listas = activo === null ? n.redes.map((r) => r.potenciales) : n.redes.map((r) => (r.potenciales.every(conTension) ? r.potenciales : r.potenciales.filter(conTension)));
  const potRed = new Int32Array(R);
  listas.forEach((ps, i) => (potRed[i] = ps.length === 0 ? -1 : ps[0]!));
  const { uniones, enLazo } = unionesPorCables(listas, sistemaDe, n.sistemas.length);
  let cortoRed: Uint8Array | null = null;
  if (enLazo.length > 0) {
    cortoRed = new Uint8Array(R);
    for (const i of enLazo) cortoRed[i] = 1;
  }
  return { potRed, cortoRed, uniones, sisCables: sistemasUnidos(uniones) };
}

/** Las redes de la entrada de una condicionada (T50): las de su carga o las de su primario. */
function redesEntrada(n: Netlist, c: CondicionadaNetlist): number[] {
  if (c.primario >= 0) return n.primarios[c.primario]!.redes.filter((r) => r >= 0);
  if (c.carga < 0) return [];
  const k = n.cargas[c.carga]!;
  return [k.a, k.b];
}

/** Pone cada potencial en su red si todas están vacías (−1) y son distintas; si no, no cambia nada. */
function llenar(pots: readonly number[], redDePot: Int32Array, potG: Int32Array): boolean {
  for (let j = 0; j < pots.length; j++) {
    const red = redDePot[pots[j]!]!;
    if (potG[red] !== -1) {
      for (let x = 0; x < j; x++) potG[redDePot[pots[x]!]!] = -1;
      return false;
    }
    potG[red] = pots[j]!;
  }
  return true;
}

/**
 * La base y las condicionadas (T50). La base sale de los cables solos: desde
 * la red, la continua y la variable, una condicionada entra si su entrada
 * enciende y sus potenciales llenan redes vacías (sin unión ni corto nuevos);
 * así, en cada cálculo sin corto ni unión fase-fase, está encendida. Las demás
 * van a la cola de cada cálculo, con lo que cada sistema puede tocar.
 */
function prepararCondicion(n: Netlist, f: Fases): { base: Base; cond: Condicion | null } {
  if (n.condicionadas.length === 0) return { base: armarBase(n, f.sistemaDe, null), cond: null };
  const S = n.sistemas.length;
  const R = n.redes.length;
  const siempre = new Uint8Array(S).fill(1);
  for (const c of n.condicionadas) siempre[c.sistema] = 0;
  const potsDe: number[][] = Array.from({ length: S }, () => []);
  f.sistemaDe.forEach((s, p) => potsDe[s]!.push(p));
  const redDePot = new Int32Array(f.sistemaDe.length).fill(-1);
  n.redes.forEach((r, i) => {
    for (const p of r.potenciales) redDePot[p] = i;
  });

  const activoBase = siempre.slice();
  const signoBase = new Int8Array(S).fill(1);
  const b0 = armarBase(n, f.sistemaDe, siempre);
  const raiz = new Int32Array(R);
  for (let i = 0; i < R; i++) raiz[i] = i;
  const potG = b0.potRed.slice();
  if (b0.cortoRed !== null) for (let i = 0; i < R; i++) if (b0.cortoRed[i] === 1) potG[i] = -2;
  let quedan = n.condicionadas.map((_, k) => k);
  for (let cambio = true; cambio; ) {
    cambio = false;
    const siguen: number[] = [];
    for (const k of quedan) {
      const c = n.condicionadas[k]!;
      const sg = encendida(n, f, c, raiz, potG, b0.sisCables, signoBase);
      if (sg === 0 || !llenar(potsDe[c.sistema]!, redDePot, potG)) {
        siguen.push(k);
        continue;
      }
      activoBase[c.sistema] = 1;
      signoBase[c.sistema] = sg;
      cambio = true;
    }
    quedan = siguen;
  }
  const dinamicas = quedan;
  // La base: la de la red, la continua y la variable más lo llenado. Cada potencial llenado quedó solo en
  // una red vacía: no une sistemas ni cierra lazos, así que las uniones y el corto por cables son los de
  // `b0` (sin armar la base otra vez).
  const potRed = potG;
  if (b0.cortoRed !== null) for (let i = 0; i < R; i++) if (b0.cortoRed[i] === 1) potRed[i] = b0.potRed[i]!;
  const base: Base = { potRed, cortoRed: b0.cortoRed, uniones: b0.uniones, sisCables: b0.sisCables };

  // Lo que puede tocar cada sistema: componentes de redes por cables y contactos, conduzcan o no.
  const hijos: number[][] = Array.from({ length: S }, () => []);
  let iniciales: number[] = [];
  if (dinamicas.length > 0) {
    const padre = new Int32Array(R);
    for (let i = 0; i < R; i++) padre[i] = i;
    const buscar = (i: number): number => {
      while (padre[i] !== i) {
        padre[i] = padre[padre[i]!]!;
        i = padre[i]!;
      }
      return i;
    };
    for (const c of n.contactos) {
      const a = buscar(c.a);
      const b = buscar(c.b);
      if (a !== b) padre[Math.max(a, b)] = Math.min(a, b);
    }
    const porComp = new Map<number, number[]>();
    for (const k of dinamicas) {
      for (const red of redesEntrada(n, n.condicionadas[k]!)) {
        const r = buscar(red);
        let l = porComp.get(r);
        if (!l) porComp.set(r, (l = []));
        if (l[l.length - 1] !== k) l.push(k);
      }
    }
    const desdeBase = new Set<number>();
    for (let s = 0; s < S; s++) {
      const vistos = new Set<number>();
      for (const p of potsDe[s]!) for (const k of porComp.get(buscar(redDePot[p]!)) ?? []) vistos.add(k);
      hijos[s] = [...vistos];
      if (activoBase[s] === 1) for (const k of vistos) desdeBase.add(k);
    }
    iniciales = [...desdeBase].sort((a, b) => a - b);
  }
  const cuantas = new Int32Array(S);
  const conPrimario = new Uint8Array(S);
  for (const c of n.condicionadas) {
    cuantas[c.sistema]++;
    if (c.primario >= 0) conPrimario[c.sistema] = 1;
  }
  const ambiguo = n.condicionadas.some((c) => cuantas[c.sistema]! > 1 && conPrimario[c.sistema] === 1);
  return { base, cond: { siempre, activoBase, signoBase, dinamicas, iniciales, hijos, potsDe, redDePot, ambiguo } };
}

/** Un recálculo: pasos 1 a 3 de la sección 2, con las bobinas quietas. */
interface Calculo {
  conducen: boolean[];
  /** Por red: la raíz de su grupo. */
  raiz: Int32Array;
  /** Por raíz: índice del potencial (el menor, T49), -1 sin potencial, -2 en corto. */
  potG: Int32Array;
  encendidas: boolean[];
  /** Por elemento del estado de la iteración: la bobina, con alguna de sus cargas encendida; el relé de fases (T46), con las fases bien. */
  deseado: boolean[];
  corto: boolean;
  /** Por potencial: su sistema unido en este cálculo (T49). */
  sis: Int32Array;
  /** Por raíz en corto (T49): union-find de los grupos de un mismo lazo; null si cada corto es de un grupo solo. */
  lazo: Int32Array | null;
  /** Por sistema (T50): 1 con tensión. No se cambia: puede ser el de la base. */
  activo: Uint8Array;
  /** Por sistema (T50, D-6c-7): su signo. No se cambia. */
  signo: Int8Array;
  /** Por carga (T51): la corriente que le llega y no acepta (por bits; con ella no enciende); null si no hay ninguna. */
  rechazos: Uint8Array | null;
  /** La base con que se calculó (T50): por red, su potencial con tensión menor (−1 sin ninguno) y si está en corto por cables. */
  potRed: Int32Array;
  cortoRed: Uint8Array | null;
}

/** Los potenciales de los grupos de un cálculo (T49), antes de marcar los cortos. */
interface Potenciales {
  /** Por raíz: el potencial menor; −1 sin potencial (−2 en corto, después de `marcarCortos`). */
  potG: Int32Array;
  /** Las raíces en corto (con repetidas), o null. */
  enCorto: number[] | null;
  /** Las uniones del cálculo; null si ningún grupo juntó dos potenciales. */
  u: Uniones | null;
  lazo: Int32Array | null;
  /** Hubo una unión fase-fase (T50): puede cambiar la fase de un grupo y apagar un primario. */
  faseFase: boolean;
}

/**
 * Diagnóstico de las salidas condicionadas (T50, docs/plan-T50.md): las
 * pasadas y los encolados, acumulados desde que cargó el módulo. Solo lo leen
 * el banco, el humo y los tests (por diferencia); no cambia nada del cálculo.
 */
export const diagnosticoSistemas = { pasadas: 0, encolados: 0 };

/** Pasos 2 y 3 de T49 con una base: cada grupo equipara sus potenciales (las raíces de `raiz`). */
function potencialesDe(n: Netlist, pre: Pre, base: Base, raiz: Int32Array): Potenciales {
  const R = n.redes.length;
  const potG = new Int32Array(R).fill(-1);
  let enCorto: number[] | null = null;
  let u: Uniones | null = null;
  let lazo: Int32Array | null = null;
  let faseFase = false;
  // Las raíces en corto se marcan al final: así un grupo en corto sigue uniendo sus sistemas y el
  // resultado no depende del orden de las redes.
  for (let i = 0; i < R; i++) {
    const r = raiz[i]!;
    const p = base.potRed[i]!;
    if (p < 0) continue;
    if (base.cortoRed !== null && base.cortoRed[i] === 1) (enCorto ??= []).push(r);
    const g = potG[r]!;
    if (g === -1) {
      potG[r] = p;
      continue;
    }
    // Otro potencial en el grupo. Con un solo sistema, corto sin más (como antes de T49).
    if (!pre.variosSistemas) {
      (enCorto ??= []).push(r);
      continue;
    }
    u ??= copiarUniones(base.uniones);
    const res = unirPotenciales(u, g, p, r);
    if (res === UNIDOS) {
      if (pre.esFase[g]! && pre.esFase[p]!) faseFase = true;
      if (p < g) potG[r] = p;
    }
    if (res !== CORTO) continue;
    (enCorto ??= []).push(r);
    // El lazo (D-T49-1 B): los grupos que unieron los dos sistemas (un dueño es una red o una raíz).
    for (const d of caminoDuenos(u, pre.sistemaDe[g]!, pre.sistemaDe[p]!)) {
      const rd = raiz[d]!;
      enCorto.push(rd);
      if (lazo === null) {
        lazo = new Int32Array(R);
        for (let j = 0; j < R; j++) lazo[j] = j;
      }
      let a = r;
      let b = rd;
      while (lazo[a] !== a) a = lazo[a]!;
      while (lazo[b] !== b) b = lazo[b]!;
      if (a !== b) lazo[Math.max(a, b)] = Math.min(a, b);
    }
  }
  return { potG, enCorto, u, lazo, faseFase };
}

function marcarCortos(st: Potenciales): void {
  if (st.enCorto !== null) for (const r of st.enCorto) st.potG[r] = -2;
}

/**
 * Si la entrada de la condicionada `c` enciende su sistema (T50): 0 no; sí,
 * su signo (D-6c-7): en el trifásico, la secuencia del primario por el signo
 * del sistema de esas fases; 1 en los otros. `potG` por raíz (−2 en corto).
 */
function encendida(n: Netlist, f: Fases, c: CondicionadaNetlist, raiz: Int32Array, potG: Int32Array, sis: Int32Array, signo: Int8Array): number {
  if (c.primario >= 0) {
    const s = secuenciaDe(n.primarios[c.primario]!.redes, f, raiz, potG, signo);
    return s === 1 || s === -1 ? s : 0;
  }
  if (c.carga < 0) return 0;
  const k = n.cargas[c.carga]!;
  const pa = potG[raiz[k.a]!]!;
  const pb = potG[raiz[k.b]!]!;
  return pa >= 0 && pb >= 0 && pa !== pb && (f.esFase[pa]! || f.esFase[pb]!) && sis[pa] === sis[pb] && llegaRechazada(f, c.carga, pa, pb) === 0 ? 1 : 0;
}

/** La corriente que le llega a la carga `k` con `pa` y `pb` y no acepta (T51), por bits: 0 si la acepta. */
function llegaRechazada(f: Fases, k: number, pa: number, pb: number): number {
  if (f.rechaza === null) return 0;
  const llega = f.faseCorr[pa]! | f.faseCorr[pb]!;
  return (llega & f.rechaza[k]!) === 0 ? 0 : llega;
}

/** Lo que enciende un cálculo (T50): los sistemas con tensión, su signo y el sistema unido de cada potencial. */
interface Encendido {
  activo: Uint8Array;
  signo: Int8Array;
  sis: Int32Array;
}

/**
 * La cola (T50) sobre `st`, sin corto ni unión fase-fase en la base: al
 * encenderse un sistema, sus potenciales llenan grupos y se revisan las
 * condicionadas que puede tocar (con una unión, todas las que faltan).
 * Devuelve null si aparece un corto o una unión fase-fase: van las pasadas.
 */
function encender(n: Netlist, pre: Pre, cond: Condicion, raiz: Int32Array, st: Potenciales): Encendido | null {
  let sis = st.u === null ? pre.base.sisCables : sistemasUnidos(st.u);
  if (cond.dinamicas.length === 0) return { activo: cond.activoBase, signo: cond.signoBase, sis };
  const activo = cond.activoBase.slice();
  const signo = cond.signoBase.slice();
  const enCola = new Uint8Array(n.condicionadas.length);
  const cola = cond.iniciales.slice();
  for (const k of cola) enCola[k] = 1;
  const encolar = (k: number): void => {
    if (enCola[k] === 1 || activo[n.condicionadas[k]!.sistema] === 1) return;
    enCola[k] = 1;
    cola.push(k);
  };
  const potG = st.potG;
  for (let q = 0; q < cola.length; q++) {
    const k = cola[q]!;
    enCola[k] = 0;
    const c = n.condicionadas[k]!;
    const s = c.sistema;
    if (activo[s] === 1) continue;
    const sg = encendida(n, pre, c, raiz, potG, sis, signo);
    if (sg === 0) continue;
    activo[s] = 1;
    signo[s] = sg;
    let unio = false;
    for (const p of cond.potsDe[s]!) {
      const r = raiz[cond.redDePot[p]!]!;
      const g = potG[r]!;
      if (g === -1) {
        potG[r] = p;
        continue;
      }
      st.u ??= copiarUniones(pre.base.uniones);
      const res = unirPotenciales(st.u, g, p, r);
      if (res === CORTO || (res === UNIDOS && pre.esFase[g]! && pre.esFase[p]!)) {
        diagnosticoSistemas.encolados += cola.length;
        return null;
      }
      if (res === UNIDOS) {
        unio = true;
        if (p < g) potG[r] = p;
      }
    }
    if (unio) {
      sis = sistemasUnidos(st.u!);
      for (const j of cond.dinamicas) encolar(j);
    } else for (const j of cond.hijos[s]!) encolar(j);
  }
  diagnosticoSistemas.encolados += cola.length;
  return { activo, signo, sis };
}

/**
 * Las pasadas (T50), como el oráculo: desde la red, la continua y la
 * variable, cada una con la base de los sistemas con tensión, hasta que no se
 * enciende ninguno más (solo se encienden).
 */
function pasadas(n: Netlist, pre: Pre, cond: Condicion, raiz: Int32Array): Encendido & { base: Base; st: Potenciales } {
  const activo = cond.siempre.slice();
  const signo = new Int8Array(n.sistemas.length).fill(1);
  for (;;) {
    diagnosticoSistemas.pasadas++;
    const base = armarBase(n, pre.sistemaDe, activo);
    const st = potencialesDe(n, pre, base, raiz);
    marcarCortos(st);
    const sis = st.u === null ? base.sisCables : sistemasUnidos(st.u);
    // Encender en el acto no cambia lo que miran las demás de esta pasada (sus potenciales entran en la
    // próxima); de un sistema con dos que encienden, gana la primera.
    let nuevas = 0;
    for (const c of n.condicionadas) {
      if (activo[c.sistema] === 1) continue;
      const sg = encendida(n, pre, c, raiz, st.potG, sis, signo);
      if (sg === 0) continue;
      activo[c.sistema] = 1;
      signo[c.sistema] = sg;
      nuevas++;
    }
    if (nuevas === 0) return { activo, signo, sis, base, st };
  }
}

/** La raíz del lazo de un grupo en corto (T49): la del grupo si cada corto es de un grupo solo. */
function lazoDe(calc: Calculo, r: number): number {
  const l = calc.lazo;
  if (l === null) return r;
  while (l[r] !== r) r = l[r]!;
  return r;
}

/** Un recálculo con el estado de la iteración quieto. `salida`: la de cada KT (T56; vacía sin KT). */
function calcular(n: Netlist, pre: Pre, pulsados: ReadonlySet<string>, tension: readonly boolean[], salida: readonly boolean[], forzado: Uint8Array): Calculo {
  const R = n.redes.length;
  const padre = new Int32Array(R);
  for (let i = 0; i < R; i++) padre[i] = i;
  const buscar = (i: number): number => {
    while (padre[i] !== i) {
      padre[i] = padre[padre[i]!]!;
      i = padre[i]!;
    }
    return i;
  };

  const conducen = n.contactos.map((c, i) => {
    const m = pre.modo[i]!;
    const activo =
      m === 0
        ? pulsados.has(c.comp)
        : m === 1 || m === 5
          ? tension[pre.bobinaDe[i]!]!
          : m === 3
            ? forzado[i] === 0
            : m === 4
              ? forzado[i] === 1
              : m === 6
                ? tension[pre.bobinaDe[i]!]! && pulsados.has(c.comp)
                : m === 7 && salida[pre.bobinaDe[i]!]!;
    const conduce = c.na ? activo : !activo;
    if (conduce) {
      const ra = buscar(c.a);
      const rb = buscar(c.b);
      if (ra !== rb) padre[Math.max(ra, rb)] = Math.min(ra, rb);
    }
    return conduce;
  });

  const raiz = new Int32Array(R);
  for (let i = 0; i < R; i++) raiz[i] = buscar(i);

  // Potenciales de cada grupo (T49) con la base; con salidas condicionadas (T50), la cola o las pasadas.
  let base = pre.base;
  let st = potencialesDe(n, pre, base, raiz);
  let activo = pre.unos;
  let signo = pre.signos;
  let sis: Int32Array;
  const cond = pre.cond;
  const rapido = cond !== null && !cond.ambiguo && st.enCorto === null && !st.faseFase ? encender(n, pre, cond, raiz, st) : null;
  if (cond === null) {
    marcarCortos(st);
    sis = st.u === null ? base.sisCables : sistemasUnidos(st.u);
  } else if (rapido !== null) {
    ({ activo, signo, sis } = rapido);
  } else {
    ({ activo, signo, sis, base, st } = pasadas(n, pre, cond, raiz));
  }
  const potG = st.potG;

  const deseado = pre.etiquetas.map(() => false);
  const encendidas = n.cargas.map((k, i) => {
    const pa = potG[raiz[k.a]!]!;
    const pb = potG[raiz[k.b]!]!;
    const on = pa >= 0 && pb >= 0 && pa !== pb && (pre.esFase[pa]! || pre.esFase[pb]!) && sis[pa] === sis[pb];
    const g = pre.cargaBobina[i]!;
    if (on && g >= 0) deseado[g] = true;
    return on;
  });
  // Corriente (T51): solo las cargas que pueden rechazar una (`revisar`). Si se
  // apaga una de una bobina, `deseado` se rehace (otra carga de esa etiqueta
  // puede seguir encendida).
  let rechazos: Uint8Array | null = null;
  let rehacerDeseado = false;
  for (const i of pre.revisar) {
    if (!encendidas[i]) continue;
    const k = n.cargas[i]!;
    const llega = llegaRechazada(pre, i, potG[raiz[k.a]!]!, potG[raiz[k.b]!]!);
    if (llega === 0) continue;
    encendidas[i] = false;
    (rechazos ??= new Uint8Array(n.cargas.length))[i] = llega;
    if (pre.cargaBobina[i]! >= 0) rehacerDeseado = true;
  }
  if (rehacerDeseado) {
    deseado.fill(false);
    encendidas.forEach((on, i) => {
      const g = pre.cargaBobina[i]!;
      if (on && g >= 0) deseado[g] = true;
    });
  }

  const calc: Calculo = { conducen, raiz, potG, encendidas, deseado, corto: st.enCorto !== null, sis, lazo: st.lazo, activo, signo, rechazos, potRed: base.potRed, cortoRed: base.cortoRed };
  // Relés de fases (T46): accionado con las fases bien (con el signo de su sistema, T50).
  const B = n.bobinas.length;
  const F = n.relesFases.length;
  for (let k = 0; k < F; k++) deseado[B + k] = secuenciaDe(n.relesFases[k]!.redes, pre, raiz, potG, signo) === 1;
  // Sensores (T52): la polaridad (BN en fase y BU en neutro; después de la corriente, así el aviso de T51
  // no cambia) y, accionado y alimentado, quiere conducir.
  const sens = pre.sensores;
  for (let s = 0; s < sens.length; s++) {
    const x = sens[s]!;
    if (encendidas[x.carga]) {
      const k = n.cargas[x.carga]!;
      const pa = potG[raiz[k.a]!]!;
      const pb = potG[raiz[k.b]!]!;
      const bn = x.bnEnA ? pa : pb;
      const bu = x.bnEnA ? pb : pa;
      if (!pre.esFase[bn]! || pre.esFase[bu]!) encendidas[x.carga] = false;
    }
    deseado[B + F + s] = encendidas[x.carga]! && pulsados.has(x.comp);
  }
  return calc;
}

function avisoCorto(n: Netlist, calc: Calculo): Detencion {
  const redes: number[] = [];
  const pots = new Set<number>();
  for (let i = 0; i < n.redes.length; i++) {
    if (calc.potG[calc.raiz[i]!] !== -2) continue;
    redes.push(i);
    // Solo los de sistemas con tensión (T50).
    for (const p of n.redes[i]!.potenciales) if (calc.activo[n.sistemaDe[p]!] === 1) pots.add(p);
  }
  const potenciales = [...pots].sort((a, b) => a - b);
  return { tipo: "corto", redes, potenciales, nombres: nombresPotenciales(n, potenciales) };
}

/** Una protección que dispara por un corto (T45), con lo que abre. */
interface Disparo {
  /** Índice en `netlist.protecciones`. */
  k: number;
  /** Los polos que abre (índices en `polosDe`): todos en la TM y el guardamotor; en el fusible, los del grupo en corto. */
  polos: number[];
  /** Por polo de `polos`: la red de su lado de la fuente (la de menor distancia; empate, la del primer borne). */
  lados: number[];
  /** Los potenciales de los grupos que corta. */
  potenciales: Set<number>;
}

/**
 * Diagnóstico del banco (S8 de T47, docs/plan-T47.md): las candidatas que
 * juntó `cortarCorto` y los recálculos que hizo, acumulados desde que cargó
 * el módulo. Solo lo leen el banco y los tests (por diferencia); no cambia
 * nada del cálculo.
 */
export const diagnosticoDisparo = { candidatas: 0, recalculos: 0 };

/**
 * Las protecciones que cortan los cortos de `calc` (T45; D-6b-6, 7 y 8 A,
 * D-T45-1 a 3 A; docs/plan-T45.md): por grupo en corto, de las que cortan,
 * con un polo que conduce en él, las más lejanas a la fuente que, abiertas
 * solas, lo cortan. null si algún grupo no tiene ninguna (D-T45-2 A: se
 * detiene sin disparar). En el orden de `netlist.protecciones`. Un recálculo
 * por candidata como mucho.
 */
function cortarCorto(n: Netlist, pre: Pre, pulsados: ReadonlySet<string>, tension: readonly boolean[], salida: readonly boolean[], forzado: Uint8Array, calc: Calculo): Disparo[] | null {
  const R = n.redes.length;
  const grupos = new Map<number, number[]>();
  // Por lazo (T49, D-T49-1 B): sus grupos se cortan juntos.
  for (let i = 0; i < R; i++) {
    const r = calc.raiz[i]!;
    if (calc.potG[r] !== -2) continue;
    const l0 = lazoDe(calc, r);
    let l = grupos.get(l0);
    if (!l) grupos.set(l0, (l = []));
    l.push(i);
  }
  const elegidos = new Map<number, Disparo>();
  const dist = new Int32Array(R).fill(-1);
  for (const [r, redesG] of grupos) {
    // Un corto por cables (D10-A, con su lazo desde T49) no lo corta ninguna.
    const cortoRed = calc.cortoRed;
    if (cortoRed !== null && redesG.some((i) => cortoRed[i] === 1)) return null;
    // Distancia a la fuente: BFS por los contactos que conducen, desde las redes con potencial (con tensión, T50).
    const cola: number[] = [];
    for (const i of redesG) {
      if (calc.potRed[i]! < 0) continue;
      dist[i] = 0;
      cola.push(i);
    }
    for (let q = 0; q < cola.length; q++) {
      const i = cola[q]!;
      for (const c of pre.contactosEnRed[i]!) {
        if (!calc.conducen[c]) continue;
        const x = n.contactos[c]!;
        const otra = x.a === i ? x.b : x.a;
        if (dist[otra] !== -1) continue;
        dist[otra] = dist[i]! + 1;
        cola.push(otra);
      }
    }
    // Candidatas, con la distancia de su polo más lejos en el grupo.
    const candidatas: { k: number; d: number; polos: number[]; lados: number[] }[] = [];
    for (const k of pre.cortan) {
      const p = n.protecciones[k]!;
      let d = -1;
      const enGrupo: number[] = [];
      const lados: number[] = [];
      p.polos.forEach((c, polo) => {
        if (c < 0 || !calc.conducen[c]) return;
        const x = n.contactos[c]!;
        const ra = calc.raiz[x.a]!;
        if (calc.potG[ra] !== -2 || lazoDe(calc, ra) !== r) return;
        enGrupo.push(polo);
        lados.push(dist[x.b]! < dist[x.a]! ? x.b : x.a);
        d = Math.max(d, Math.min(dist[x.a]!, dist[x.b]!));
      });
      if (enGrupo.length === 0) continue;
      const fusible = p.clase === "fusible";
      candidatas.push({ k, d, polos: fusible ? enGrupo : p.polos.flatMap((c, polo) => (c >= 0 ? [polo] : [])), lados: fusible ? lados : [] });
    }
    candidatas.sort((x, y) => y.d - x.d || x.k - y.k);
    diagnosticoDisparo.candidatas += candidatas.length;
    // De la más lejana a la más cercana: la primera distancia en que alguna lo corta sola; todas las de esa distancia que lo hagan.
    const cortan: typeof candidatas = [];
    for (let j = 0; j < candidatas.length && cortan.length === 0; ) {
      const d = candidatas[j]!.d;
      for (; j < candidatas.length && candidatas[j]!.d === d; j++) {
        const cand = candidatas[j]!;
        const f = forzado.slice();
        const p = n.protecciones[cand.k]!;
        for (const polo of cand.polos) f[p.polos[polo]!] = 1;
        diagnosticoDisparo.recalculos++;
        const prueba = calcular(n, pre, pulsados, tension, salida, f);
        if (redesG.every((i) => prueba.potG[prueba.raiz[i]!] !== -2)) cortan.push(cand);
      }
    }
    if (cortan.length === 0) return null;
    const pots = new Set<number>();
    for (const i of redesG) for (const p of n.redes[i]!.potenciales) if (calc.activo[n.sistemaDe[p]!] === 1) pots.add(p);
    for (const cand of cortan) {
      const hecho = elegidos.get(cand.k);
      if (!hecho) {
        elegidos.set(cand.k, { k: cand.k, polos: [...cand.polos], lados: [...cand.lados], potenciales: new Set(pots) });
        continue;
      }
      // La misma en otro grupo en corto (un fusible 3P con dos cortos): suma polos y potenciales.
      cand.polos.forEach((polo, j) => {
        if (hecho.polos.includes(polo)) return;
        hecho.polos.push(polo);
        hecho.lados.push(cand.lados[j]!);
      });
      for (const p of pots) hecho.potenciales.add(p);
    }
  }
  return [...elegidos.values()].sort((a, b) => a.k - b.k);
}

/** El aviso de un disparo por corto (T45), con el cálculo de después: el potencial del lado de la fuente de cada polo fundido. */
function avisoDisparo(n: Netlist, calc: Calculo, d: Disparo): AvisoSim {
  const p = n.protecciones[d.k]!;
  const nombres = nombresPotenciales(n, [...d.potenciales].sort((a, b) => a - b));
  const orden = d.polos.map((polo, j) => [polo, d.lados[j] ?? -1] as const).sort((x, y) => x[0] - y[0]);
  const donde = p.clase !== "fusible" ? [] : orden.map(([polo, lado]) => dondeCorto(n, calc, p, polo, lado));
  const clase = p.clase === "guardamotor" || p.clase === "fusible" ? p.clase : "maniobra";
  return { tipo: "disparo_corto", comp: p.comp, etiqueta: p.etiqueta, clase, polos: p.clase === "fusible" ? orden.map(([polo]) => polo) : [], donde, nombres };
}

/** Dónde fundió un polo por un corto (T45): el potencial de su lado de la fuente, si no el del otro; sin ninguno, sus bornes («3-4»). */
function dondeCorto(n: Netlist, calc: Calculo, p: ProteccionNetlist, polo: number, lado: number): string {
  const i = p.polos[polo]!;
  if (i >= 0) {
    const c = n.contactos[i]!;
    for (const red of lado === c.b ? [c.b, c.a] : [c.a, c.b]) {
      const pot = calc.potG[calc.raiz[red]!]!;
      if (pot >= 0) return n.potenciales[pot]!.nombre;
    }
  }
  const b = p.bornes[polo]!;
  return `${b[0]}-${b[1]}`;
}

/** Nombres para mostrar: solo el nombre; con el papel delante si dos se llaman igual (Fase «N» y Neutro «N»). */
function nombresPotenciales(n: Netlist, indices: readonly number[]): string[] {
  const ps = indices.map((i) => n.potenciales[i]!);
  return ps.map((p) => (ps.filter((q) => q.nombre === p.nombre).length > 1 ? `${p.papel === "fase" ? "Fase" : "Neutro"} ${p.nombre}` : p.nombre));
}

/** Cargas en serie (M1-B) en un estado estable, en el orden de la primera red de cada grupo. */
function avisosSerie(n: Netlist, pre: Pre, calc: Calculo): AvisoSim[] {
  const R = n.redes.length;
  const cargas = new Map<number, number[]>();
  const descartado = new Set<number>();
  for (let i = 0; i < R; i++) {
    const r = calc.raiz[i]!;
    if (calc.potG[r] !== -1 || descartado.has(r)) continue;
    if (pre.otrosEnRed[i]! > 0 || pre.contactosEnRed[i]!.some((c) => !calc.conducen[c])) {
      descartado.add(r);
      cargas.delete(r);
      continue;
    }
    let lista = cargas.get(r);
    if (!lista) cargas.set(r, (lista = []));
    lista.push(...pre.cargasEnRed[i]!);
  }
  const avisos: AvisoSim[] = [];
  for (const [r, lista] of cargas) {
    const unicas = [...new Set(lista)].sort((a, b) => a - b);
    if (unicas.length < 2) continue;
    // Del otro lado, dos potenciales distintos de un mismo sistema (o de dos unidos, T49).
    const otros = new Map<number, number>();
    let serie = false;
    for (const k of unicas) {
      const c = n.cargas[k]!;
      for (const [este, otro] of [
        [c.a, c.b],
        [c.b, c.a],
      ] as const) {
        if (calc.raiz[este] !== r) continue;
        const p = calc.potG[calc.raiz[otro]!]!;
        if (p < 0) continue;
        const q = otros.get(calc.sis[p]!);
        if (q === undefined) otros.set(calc.sis[p]!, p);
        else if (q !== p) serie = true;
      }
    }
    if (!serie) continue;
    avisos.push({ tipo: "serie", cargas: unicas.map((k) => n.cargas[k]!.comp), etiquetas: unicas.map((k) => n.cargas[k]!.etiqueta) });
  }
  return avisos;
}

/** Estado de un motor en `estadoMotor`, además de 1 (horario), −1 (antihorario) y 0 (quieto, sin aviso). */
const FALTA = 2;

/**
 * Un motor trifásico en un cálculo (T43): 1 horario, −1 antihorario, 0
 * quieto sin aviso (sin fases, o el de 6 sin estrella ni triángulo) o
 * `FALTA` (1 o 2 fases distintas). No arma arreglos.
 */
function estadoMotor(m: MotorNetlist, pre: Pre, calc: Calculo): number {
  const r = m.redes;
  if (r.length === 6) {
    // Grupo de cada borne; uno sin cable no está unido a nada (−1 − i, distinto por borne).
    const g = (i: number): number => (r[i]! >= 0 ? calc.raiz[r[i]!]! : -1 - i);
    const estrella = g(3) === g(4) && g(4) === g(5);
    const triangulo = g(0) === g(5) && g(1) === g(3) && g(2) === g(4);
    if (!estrella && !triangulo) return 0;
  }
  return secuenciaDe(r, pre, calc.raiz, calc.potG, calc.signo);
}

/**
 * La secuencia de las fases de las tres primeras redes de `r` (U, V y W del
 * motor, U1, V1 y W1 en el de 6; L1, L2 y L3 del relé de fases, T46; 1U, 1V y
 * 1W del primario, T50): 1 directa, −1 invertida (paridad × el signo de su
 * sistema, D-6c-7), `FALTA` con 1 o 2 fases distintas (el neutro no cuenta) y
 * 0 sin fases. `potG` por raíz de `raiz`. No arma arreglos.
 */
function secuenciaDe(r: readonly number[], pre: Fases, raiz: Int32Array, potG: Int32Array, signo: Int8Array): number {
  // La fase de cada borne: índice del potencial, −1 sin fase (sin potencial o neutro).
  const fase = (i: number): number => {
    if (r[i]! < 0) return -1;
    const p = potG[raiz[r[i]!]!]!;
    return p >= 0 && pre.esFase[p]! ? p : -1;
  };
  const u = fase(0);
  const v = fase(1);
  const w = fase(2);
  if (u < 0 && v < 0 && w < 0) return 0;
  if (u < 0 || v < 0 || w < 0 || u === v || u === w || v === w) return FALTA;
  // Las tres de su propio sistema (T49; una unión no cuenta): si no, falta de fase.
  const s = pre.sistemaDe[u]!;
  if (pre.sistemaDe[v] !== s || pre.sistemaDe[w] !== s) return FALTA;
  const inversiones = (u > v ? 1 : 0) + (u > w ? 1 : 0) + (v > w ? 1 : 0);
  return (inversiones % 2 === 0 ? 1 : -1) * signo[s]!;
}

// ── Falta de fase con retardo (T60) ─────────────────────────────────────────

const POLOS_FALTA = new WeakMap<Netlist, Int32Array>();

/**
 * Por contacto: la protección (índice en `netlist.protecciones`) de la que es
 * polo, si su clase dispara por falta de fase (D-T60-1 A); −1 si no. Se arma
 * la primera vez que hace falta: sin falta, nada.
 */
function polosFalta(n: Netlist): Int32Array {
  const hecho = POLOS_FALTA.get(n);
  if (hecho) return hecho;
  const p = new Int32Array(n.contactos.length).fill(-1);
  n.protecciones.forEach((x, k) => {
    if (x.clase !== "termico" && x.clase !== "guardamotor" && x.clase !== "sobrecorriente") return;
    for (const c of x.polos) if (c >= 0) p[c] = k;
  });
  POLOS_FALTA.set(n, p);
  return p;
}

/**
 * Las protecciones que dispara la falta de cada motor de `motores` (T60,
 * docs/plan-T60.md §2), en el estado de `calc`: por motor, índices en
 * `netlist.protecciones`, de menor a mayor. Dos BFS por los contactos que
 * conducen: la distancia a la fuente (desde las redes con una fase con
 * tensión, una vez) y la distancia al motor (desde sus bornes, sin pasar de
 * una fuente ni entrar donde no llega ninguna). Un polo está en el camino si
 * al cruzarlo se aleja del motor y se acerca a la fuente. De las cerradas
 * (sin entrada en `protecciones`), la de menor distancia al motor (la de su
 * polo más cerca); empatadas, todas.
 */
function candidatasFalta(n: Netlist, pre: Pre, calc: Calculo, protecciones: ReadonlyMap<string, EstadoProteccion>, motores: readonly number[]): number[][] {
  const R = n.redes.length;
  const polo = polosFalta(n);
  const dS = new Int32Array(R).fill(-1);
  const cola: number[] = [];
  for (let i = 0; i < R; i++) {
    for (const p of n.redes[i]!.potenciales) {
      if (!pre.esFase[p] || calc.activo[pre.sistemaDe[p]!] !== 1) continue;
      dS[i] = 0;
      cola.push(i);
      break;
    }
  }
  for (let q = 0; q < cola.length; q++) {
    const i = cola[q]!;
    for (const c of pre.contactosEnRed[i]!) {
      if (!calc.conducen[c]) continue;
      const x = n.contactos[c]!;
      const otra = x.a === i ? x.b : x.a;
      if (dS[otra] !== -1) continue;
      dS[otra] = dS[i]! + 1;
      cola.push(otra);
    }
  }
  const dM = new Int32Array(R).fill(-1);
  return motores.map((m) => {
    const vistas: number[] = [];
    for (const r of n.motores[m]!.redes) {
      if (r < 0 || dM[r] !== -1) continue;
      dM[r] = 0;
      vistas.push(r);
    }
    for (let q = 0; q < vistas.length; q++) {
      const i = vistas[q]!;
      if (dS[i]! <= 0) continue; // una fuente (0) o donde no llega ninguna (−1): no sigue
      for (const c of pre.contactosEnRed[i]!) {
        if (!calc.conducen[c]) continue;
        const x = n.contactos[c]!;
        const otra = x.a === i ? x.b : x.a;
        if (dM[otra] !== -1) continue;
        dM[otra] = dM[i]! + 1;
        vistas.push(otra);
      }
    }
    let mejor = -1;
    let ks: number[] = [];
    for (const i of vistas) {
      if (dS[i]! <= 0) continue;
      for (const c of pre.contactosEnRed[i]!) {
        const k = polo[c]!;
        if (k < 0 || !calc.conducen[c]) continue;
        const x = n.contactos[c]!;
        const otra = x.a === i ? x.b : x.a;
        // Del lado del motor (i) al de la fuente (otra): se aleja del motor y se acerca a la fuente.
        if (dM[otra]! <= dM[i]! || dS[otra]! < 0 || dS[otra]! >= dS[i]!) continue;
        if (protecciones.has(n.protecciones[k]!.comp)) continue;
        const d = dM[i]!;
        if (mejor < 0 || d < mejor) {
          mejor = d;
          ks = [k];
        } else if (d === mejor && !ks.includes(k)) ks.push(k);
      }
    }
    for (const i of vistas) dM[i] = -1;
    return ks.sort((a, b) => a - b);
  });
}

/** Clave de un aviso para darlo una sola vez por entrada. */
function claveAviso(a: AvisoSim): string {
  switch (a.tipo) {
    case "carrera":
      return `carrera\u0000${a.etiquetas.join("\u0000")}`;
    case "serie":
      return `serie\u0000${a.cargas.join("\u0000")}`;
    case "dos_bobinas":
      return `dos_bobinas\u0000${a.comp}`;
    case "falta_fase":
      return `falta_fase\u0000${a.comp}`;
    case "corriente":
      return `corriente\u0000${a.comp}`;
    case "sin_alimentacion":
      return `sin_alimentacion\u0000${a.comp}`;
    case "disparo":
      return `disparo\u0000${a.comp}`;
    case "fundido":
      return `fundido\u0000${a.comp}\u0000${a.polo}`;
    default:
      return a.tipo;
  }
}

/** El tope por defecto: 2 × (bobinas + relés de fases, T46, + sensores, T52) + 50 cambios. */
export function topePorDefecto(n: Netlist): number {
  return 2 * (n.bobinas.length + n.relesFases.length + preparar(n).sensores.length) + 50;
}

/** El estado de la iteración de una simulación: las bobinas y, después, los relés de fases (T46) y los sensores (T52). */
function estadoDe(sim: Simulacion): readonly boolean[] {
  return sim.fases.length === 0 && sim.sensores.length === 0 ? sim.tension : [...sim.tension, ...sim.fases, ...sim.sensores];
}

/** El estado de las protecciones (T44) con que se recalcula. */
type Protecciones = Pick<Simulacion, "protecciones" | "fundidos" | "forzado">;

/** Un recálculo en marcha (I1a): `mirar` y `mover` lo cambian y `cerrar` arma la simulación. */
interface Curso {
  /** La simulación de la que sale la operación. */
  readonly base: Simulacion;
  readonly pre: Pre;
  readonly pulsados: ReadonlySet<string>;
  /** El estado de la iteración: bobinas y relés de fases (`estadoDe`). */
  readonly tension: boolean[];
  /** Por KT (T56): su salida. `mover` le aplica lo instantáneo; sin KT, `SIN_SALIDA`. */
  readonly salida: boolean[];
  // Las protecciones solo cambian acá por un corto (T45): solo abren.
  protecciones: Simulacion["protecciones"];
  fundidos: Simulacion["fundidos"];
  forzado: Uint8Array;
  readonly vistos: Set<string>;
  readonly nuevos: AvisoSim[];
  readonly recorrido: Recorrido;
  /** El último cálculo; null antes de la primera mirada. */
  calc: Calculo | null;
  detenida: Detencion | null;
}

/** Arma el recálculo desde `tension0` (no la cambia). */
function abrir(base: Simulacion, pulsados: ReadonlySet<string>, tension0: readonly boolean[], prot: Protecciones, primeros: readonly AvisoSim[], recorrido: Recorrido): Curso {
  const pre = preparar(base.netlist);
  return {
    base,
    pre,
    pulsados,
    tension: tension0.slice(),
    salida: pre.kts.length > 0 ? base.salidas.slice() : SIN_SALIDA,
    protecciones: prot.protecciones,
    fundidos: prot.fundidos,
    forzado: prot.forzado,
    vistos: new Set(base.vistos),
    nuevos: [...primeros],
    recorrido,
    calc: null,
    detenida: null,
  };
}

/** Da un aviso una sola vez por entrada (`claveAviso`). */
function avisar(c: Curso, a: AvisoSim): void {
  const k = claveAviso(a);
  if (c.vistos.has(k)) return;
  c.vistos.add(k);
  c.nuevos.push(a);
}

/**
 * Recalcula y mira (I1a): carrera con lo que cambió antes, corto (dispara y
 * vuelve a mirar, o detiene), estable, oscila y tope. Devuelve si queda una
 * bobina por mover: es `recorrido.cambiada`.
 */
function mirar(c: Curso): boolean {
  const { pre, pulsados, tension, recorrido: r } = c;
  const n = c.base.netlist;
  const conOtros = n.relesFases.length > 0 || pre.sensores.length > 0;
  let calc = (c.calc = calcular(n, pre, pulsados, tension, c.salida, c.forzado));
  for (;;) {
    const quieren: number[] = [];
    // Por el orden natural de etiquetas. Sin relés de fases (T46) ni sensores (T52) las bobinas ya están en ese
    // orden; con ellos se recorren por `porRango`, sin ordenar en cada cálculo (T52, opción A de Bruno para W2).
    if (conOtros) {
      const orden = pre.porRango;
      for (let i = 0; i < orden.length; i++) {
        const g = orden[i]!;
        if (calc.deseado[g] !== tension[g]) quieren.push(g);
      }
    } else for (let g = 0; g < tension.length; g++) if (calc.deseado[g] !== tension[g]) quieren.push(g);
    for (const q of r.anteriores) {
      if (q !== r.cambiada && !quieren.includes(q)) avisar(c, { tipo: "carrera", etiquetas: [pre.etiquetas[r.cambiada]!, pre.etiquetas[q]!] });
    }
    if (calc.corto) {
      // T45: dispara la que lo corta, con estas bobinas (M2-A); si algún grupo no tiene, se detiene como antes.
      const disparos = cortarCorto(n, pre, pulsados, tension, c.salida, c.forzado, calc);
      if (disparos === null) {
        c.detenida = avisoCorto(n, calc);
        return false;
      }
      const copiaP = new Map(c.protecciones);
      const copiaF = new Map(c.fundidos);
      for (const d of disparos) {
        const p = n.protecciones[d.k]!;
        if (p.clase === "fusible") copiaF.set(p.comp, new Set([...(copiaF.get(p.comp) ?? []), ...d.polos]));
        else copiaP.set(p.comp, "disparada");
      }
      c.protecciones = copiaP;
      c.fundidos = copiaF;
      c.forzado = armarForzado(n, pre, copiaP, copiaF);
      calc = c.calc = calcular(n, pre, pulsados, tension, c.salida, c.forzado);
      for (const d of disparos) c.nuevos.push(avisoDisparo(n, calc, d));
      // Con otras protecciones es otro circuito: un estado de bobinas de antes no es un ciclo, ni hay carrera que comparar.
      r.visitados.clear();
      r.cambios.length = 0;
      r.anteriores = [];
      r.cambiada = -1;
      continue;
    }
    if (quieren.length === 0) {
      for (const a of avisosSerie(n, pre, calc)) avisar(c, a);
      return false;
    }
    let clave = tension.map((t) => (t ? "1" : "0")).join("");
    // T56: con KT, también sus salidas: lo instantáneo las cambia, así que la misma tensión puede ser otro estado.
    if (c.salida.length > 0) clave += c.salida.map((s) => (s ? "1" : "0")).join("");
    const desde = r.visitados.get(clave);
    if (desde !== undefined) {
      const enCiclo = new Set(r.cambios.slice(desde));
      c.detenida = { tipo: "oscila", etiquetas: [...enCiclo].sort((a, b) => pre.rango[a]! - pre.rango[b]!).map((g) => pre.etiquetas[g]!) };
      return false;
    }
    if (r.hechos >= c.base.tope) {
      c.detenida = { tipo: "tope", pasos: c.base.tope };
      return false;
    }
    r.visitados.set(clave, r.cambios.length);
    r.anteriores = quieren;
    r.cambiada = quieren[0]!;
    return true;
  }
}

/** Cambia la bobina que toca (I1a), la que dejó la última mirada. */
function mover(c: Curso): void {
  const r = c.recorrido;
  const g = r.cambiada;
  const con = (c.tension[g] = !c.tension[g]);
  r.cambios.push(g);
  r.hechos++;
  // T56, lo instantáneo del KT: a la conexión, sin tensión vuelve a reposo; a la desconexión, con tensión pasa a 15-18.
  const k = c.pre.ktDe[g]!;
  if (k >= 0 && con !== c.pre.kts[k]!.conexion) c.salida[k] = con;
}

/** Una vuelta de la iteración: mueve una bobina y mira. Devuelve si queda otra por mover. */
function vuelta(c: Curso): boolean {
  mover(c);
  return mirar(c);
}

/**
 * Recalcula desde `tension0` (el estado de la iteración: bobinas y relés de
 * fases, `estadoDe`) con los pulsados y las protecciones dados: hasta estable
 * o detenido o, en Pausa (I1a), sin mover bobinas. Es otro recorrido (D-I1a-1
 * A). `primeros`: los avisos de la operación que van antes que los del
 * recálculo (el disparo o el fundido, T44).
 */
function resolver(
  base: Simulacion,
  pulsados: ReadonlySet<string>,
  tension0: readonly boolean[],
  prot: Protecciones = base,
  primeros: readonly AvisoSim[] = [],
): Simulacion {
  const c = abrir(base, pulsados, tension0, prot, primeros, { visitados: new Map(), cambios: [], hechos: 0, anteriores: [], cambiada: -1 });
  let sigue = mirar(c);
  if (!base.pausada) while (sigue) sigue = vuelta(c);
  return cerrar(c, sigue, base.pausada);
}

/** Retoma el recorrido de una simulación en Pausa con bobinas esperando (I1a), en una copia: `sim` no cambia. */
function retomar(sim: Simulacion, r: Recorrido): Curso {
  return abrir(sim, sim.pulsados, estadoDe(sim), sim, [], { ...r, visitados: new Map(r.visitados), cambios: r.cambios.slice() });
}

/** La simulación que queda. `sigue`: hay bobinas esperando (solo en Pausa, I1a); entonces, como detenida, no es un estado estable. */
function cerrar(c: Curso, sigue: boolean, pausada: boolean): Simulacion {
  const { base, pre, tension, detenida, nuevos } = c;
  const n = base.netlist;
  const calc = c.calc!;
  const conReles = n.relesFases.length > 0;
  const S = pre.sensores.length;
  const estable = detenida === null && !sigue;
  if (detenida) avisar(c, detenida);

  const posiciones = n.valvulas.map((v, i) => {
    const antes = base.posiciones[i] ?? false;
    const conA = v.a >= 0 && calc.encendidas[v.a]!;
    if (!v.biestable) return conA;
    if (!estable) return antes;
    const conB = v.b >= 0 && calc.encendidas[v.b]!;
    if (conA && conB) avisar(c, { tipo: "dos_bobinas", comp: v.comp, etiqueta: v.etiqueta });
    return conA === conB ? antes : conA;
  });

  // Motores (T43): el giro, del último cálculo; la falta de fase avisa al pasar a falta en un estado estable.
  const estados = n.motores.map((m) => estadoMotor(m, pre, calc));
  const giros = estados.map((e): Giro => (e === 1 ? 1 : e === -1 ? -1 : 0));
  let faltas = base.faltas;
  // T60: la cuenta de la falta, como la del KT, solo en un estado estable: sin falta se borra; en falta, sin
  // cuenta y con candidata, arranca; si ya había, sigue. Sin motores en falta, ni BFS ni arreglos.
  let vencenFalta = base.vencenFalta;
  if (estable && estados.length > 0) {
    let copia: number[] | null = null;
    let arrancan: number[] | null = null;
    for (let i = 0; i < estados.length; i++) {
      const v = base.vencenFalta[i]!;
      if (estados[i] !== FALTA) {
        if (v >= 0) (copia ??= base.vencenFalta.slice())[i] = -1;
      } else if (v < 0) (arrancan ??= []).push(i);
    }
    if (arrancan !== null) {
      const cand = candidatasFalta(n, pre, calc, c.protecciones, arrancan);
      arrancan.forEach((i, j) => {
        if (cand[j]!.length > 0) (copia ??= base.vencenFalta.slice())[i] = base.tiempo + MS_FALTA;
      });
    }
    if (copia !== null) vencenFalta = copia;
  }
  if (estable) {
    faltas = estados.map((e) => e === FALTA);
    faltas.forEach((f, i) => {
      if (!f || base.faltas[i]) return;
      const m = n.motores[i]!;
      nuevos.push(vencenFalta[i]! >= 0 ? { tipo: "falta_fase", comp: m.comp, etiqueta: m.etiqueta, dispara: true } : { tipo: "falta_fase", comp: m.comp, etiqueta: m.etiqueta });
    });
  }

  // Primarios trifásicos (T50): alimentados del último cálculo; la falta, como en el motor.
  let alimentados = base.alimentados;
  let faltasPrimario = base.faltasPrimario;
  if (n.primarios.length > 0) {
    const deP = n.primarios.map((p) => secuenciaDe(p.redes, pre, calc.raiz, calc.potG, calc.signo));
    alimentados = deP.map((e) => e === 1 || e === -1);
    if (estable) {
      faltasPrimario = deP.map((e) => e === FALTA);
      faltasPrimario.forEach((f, i) => {
        if (!f || base.faltasPrimario[i]) return;
        const p = n.primarios[i]!;
        nuevos.push({ tipo: "falta_fase", comp: p.comp, etiqueta: p.etiqueta, trafo: true });
      });
    }
  }

  // Corriente (T51): avisa al pasar a una que no acepta, en un estado estable, como la falta de fase.
  let rechazos = base.rechazos;
  if (estable && pre.rechaza !== null) {
    const r = calc.rechazos;
    rechazos = r === null ? [] : Array.from(r);
    for (const i of pre.revisar) {
      const x = r === null ? 0 : r[i]!;
      if (x === 0 || (base.rechazos[i] ?? 0) !== 0) continue;
      const k = n.cargas[i]!;
      nuevos.push({ tipo: "corriente", comp: k.comp, etiqueta: k.etiqueta, acepta: n.acepta[i] === CONTINUA ? "continua" : "alterna", llega: x === CONTINUA ? "continua" : x === ALTERNA ? "alterna" : "mixta" });
    }
  }

  // Relés de fases (T46): avisan al pasar a falta o a invertida, solo en un estado estable (ajuste 4: mientras oscila, nada).
  const B = n.bobinas.length;
  let estadoFases = base.estadoFases;
  if (estable && conReles) {
    estadoFases = n.relesFases.map((r) => secuenciaDe(r.redes, pre, calc.raiz, calc.potG, calc.signo));
    estadoFases.forEach((e, i) => {
      if (e === base.estadoFases[i] || (e !== FALTA && e !== -1)) return;
      const r = n.relesFases[i]!;
      nuevos.push({ tipo: "rele_fases", comp: r.comp, etiqueta: r.etiqueta, causa: e === FALTA ? "falta" : "secuencia" });
    });
  }

  // Sensores (T52): accionado sin conducir avisa al pasar, en un estado estable; si su carga rechaza la
  // corriente, el aviso de T51 en su lugar (D-T52-3 A), salvo que ya haya salido en este mismo paso.
  const F = n.relesFases.length;
  let sinAlimentar = base.sinAlimentar;
  if (estable && S > 0) {
    sinAlimentar = pre.sensores.map((x, s) => c.pulsados.has(x.comp) && !tension[B + F + s]);
    sinAlimentar.forEach((sin, s) => {
      if (!sin || base.sinAlimentar[s]) return;
      const x = pre.sensores[s]!;
      const r = calc.rechazos === null ? 0 : calc.rechazos[x.carga]!;
      if (r === 0) nuevos.push({ tipo: "sin_alimentacion", comp: x.comp, etiqueta: x.etiqueta });
      else if ((base.rechazos[x.carga] ?? 0) !== 0)
        nuevos.push({ tipo: "corriente", comp: x.comp, etiqueta: x.etiqueta, acepta: n.acepta[x.carga] === CONTINUA ? "continua" : "alterna", llega: r === CONTINUA ? "continua" : r === ALTERNA ? "alterna" : "mixta" });
    });
  }

  // Relés temporizadores (T56): las cuentas arrancan y se cancelan solo en un estado estable, por lo que queda
  // (las idas y vueltas de la iteración no cuentan). Falta una: a la conexión, con tensión y en reposo; a la
  // desconexión, sin tensión y en 15-18. Si ya hay, sigue; si no, vence en `tiempo` + T.
  const K = pre.kts.length;
  let vencen = base.vencen;
  if (estable && K > 0) {
    vencen = pre.kts.map((k, i) => {
      const falta = k.conexion ? tension[k.bobina]! && !c.salida[i]! : !tension[k.bobina]! && c.salida[i]!;
      const v = base.vencen[i]!;
      return !falta ? -1 : v >= 0 ? v : base.tiempo + k.ms;
    });
  }

  const otros = conReles || S > 0;
  return {
    netlist: n,
    tope: base.tope,
    pulsados: c.pulsados,
    tension: otros ? tension.slice(0, B) : tension,
    fases: conReles ? tension.slice(B, B + F) : SIN_FASES,
    sensores: S > 0 ? tension.slice(B + F) : SIN_FASES,
    sinAlimentar,
    tiempo: base.tiempo,
    salidas: K > 0 ? c.salida : base.salidas,
    vencen,
    vencidos: SIN_NUMEROS,
    vencenFalta,
    faltasVencidas: SIN_NUMEROS,
    estadoFases,
    conducen: calc.conducen,
    encendidas: calc.encendidas,
    posiciones,
    potencialDeRed: n.redes.map((_, i) => {
      const p = calc.potG[calc.raiz[i]!]!;
      return p >= 0 ? p : null;
    }),
    giros,
    faltas,
    alimentados,
    faltasPrimario,
    rechazos,
    protecciones: c.protecciones,
    fundidos: c.fundidos,
    forzado: c.forzado,
    detenida,
    pausada,
    enCurso: sigue ? c.recorrido : null,
    avisos: [...base.avisos, ...nuevos],
    nuevos,
    vistos: c.vistos,
  };
}

export interface OpcionesSimulacion {
  /** Cambios de bobina permitidos en cada recálculo. Por defecto, `topePorDefecto`. */
  tope?: number;
  /** Entra ya en Pausa (I1a, D9 A): las bobinas que el reposo movería esperan. */
  pausada?: boolean;
}

/** Entra a Simular sobre una netlist: todo suelto, las protecciones cerradas (D-6b-11), bobinas sin tensión, y recalcula (el reposo puede mover bobinas; en Pausa, esperan). */
export function iniciar(n: Netlist, opciones: OpcionesSimulacion = {}): Simulacion {
  const K = preparar(n).kts.length;
  const vacia: Simulacion = {
    netlist: n,
    tope: opciones.tope ?? topePorDefecto(n),
    pulsados: new Set(),
    tension: [],
    conducen: [],
    encendidas: [],
    posiciones: n.valvulas.map(() => false),
    potencialDeRed: [],
    giros: [],
    faltas: n.motores.map(() => false),
    alimentados: [],
    faltasPrimario: n.primarios.map(() => false),
    rechazos: [],
    fases: SIN_FASES,
    estadoFases: n.relesFases.map(() => 0),
    sensores: SIN_FASES,
    sinAlimentar: preparar(n).sensores.map(() => false),
    // T56: cada entrada arranca en 0, los KT en reposo y sin cuentas.
    tiempo: 0,
    salidas: K > 0 ? new Array<boolean>(K).fill(false) : SIN_FASES,
    vencen: K > 0 ? new Array<number>(K).fill(-1) : SIN_NUMEROS,
    vencidos: SIN_NUMEROS,
    // T60: sin cuentas de falta.
    vencenFalta: n.motores.length > 0 ? new Array<number>(n.motores.length).fill(-1) : SIN_NUMEROS,
    faltasVencidas: SIN_NUMEROS,
    protecciones: new Map(),
    fundidos: new Map(),
    forzado: preparar(n).ceros,
    detenida: null,
    pausada: opciones.pausada ?? false,
    enCurso: null,
    avisos: [],
    nuevos: [],
    vistos: new Set(),
  };
  return resolver(vacia, vacia.pulsados, preparar(n).etiquetas.map(() => false));
}

/** Sin cambios: la misma simulación, sin avisos nuevos ni vencidos (T56). */
function igual(sim: Simulacion): Simulacion {
  return sim.nuevos.length === 0 && sim.vencidos.length === 0 && sim.faltasVencidas.length === 0 ? sim : { ...sim, nuevos: [], vencidos: SIN_NUMEROS, faltasVencidas: SIN_NUMEROS };
}

/** Aprieta uno o varios pulsadores a la vez y recalcula. Detenida, o si nada cambia, no hace nada. */
export function pulsar(sim: Simulacion, ...comps: string[]): Simulacion {
  if (sim.detenida) return igual(sim);
  const pre = preparar(sim.netlist);
  const nuevos = comps.filter((c) => pre.pulsables.has(c) && !sim.pulsados.has(c));
  if (nuevos.length === 0) return igual(sim);
  return resolver(sim, new Set([...sim.pulsados, ...nuevos]), conSensores(sim, pre, nuevos, true));
}

/**
 * El estado de la iteración con que arranca un clic (T52, D-T52-2 A): el de
 * `sim` y, para los sensores de `comps`, accionados (`accionar`) con la
 * alimentación del último cálculo, o soltados, abiertos. Sin sensores, el
 * mismo estado.
 */
function conSensores(sim: Simulacion, pre: Pre, comps: readonly string[], accionar: boolean): readonly boolean[] {
  const estado = estadoDe(sim);
  if (pre.sensorDe.size === 0) return estado;
  const B = sim.netlist.bobinas.length + sim.netlist.relesFases.length;
  let copia: boolean[] | null = null;
  for (const c of comps) {
    const s = pre.sensorDe.get(c);
    if (s === undefined) continue;
    copia ??= estado.slice();
    copia[B + s] = accionar && sim.encendidas[pre.sensores[s]!.carga] === true;
  }
  return copia ?? estado;
}

/** Suelta uno o varios pulsadores a la vez y recalcula. Detenida, o si nada cambia, no hace nada. */
export function soltar(sim: Simulacion, ...comps: string[]): Simulacion {
  if (sim.detenida) return igual(sim);
  const sueltos = comps.filter((c) => sim.pulsados.has(c));
  if (sueltos.length === 0) return igual(sim);
  const quedan = new Set(sim.pulsados);
  for (const c of sueltos) quedan.delete(c);
  return resolver(sim, quedan, conSensores(sim, preparar(sim.netlist), sueltos, false));
}

// ── Pausa y Paso (I1a) ──────────────────────────────────────────────────────

/** Pasa a Pausa: lo que sigue se aplica y las bobinas esperan. Detenida, o ya en Pausa, no hace nada. */
export function pausar(sim: Simulacion): Simulacion {
  if (sim.detenida || sim.pausada) return igual(sim);
  return { ...sim, pausada: true, nuevos: [], vencidos: SIN_NUMEROS, faltasVencidas: SIN_NUMEROS };
}

/** Sale de Pausa: da las vueltas que faltan, con el mismo recorrido de los pasos. Detenida, o sin Pausa, no hace nada. */
export function reanudar(sim: Simulacion): Simulacion {
  if (sim.detenida || !sim.pausada) return igual(sim);
  if (sim.enCurso === null) return { ...sim, pausada: false, nuevos: [], vencidos: SIN_NUMEROS, faltasVencidas: SIN_NUMEROS };
  const c = retomar(sim, sim.enCurso);
  while (vuelta(c));
  return cerrar(c, false, false);
}

/**
 * Un Paso: mueve una bobina (la de etiqueta menor) y mira. Sin bobinas
 * esperando, en Pausa y con cuenta (T56, D-T56-2 B), salta al próximo
 * vencimiento y mira: lo que eso mueva espera el Paso siguiente. Sin nada de
 * eso (o detenida, o sin Pausa) no hace nada.
 */
export function paso(sim: Simulacion): Simulacion {
  if (sim.enCurso === null) {
    const t = sim.pausada ? proximo(sim) : null;
    return t === null ? igual(sim) : vencer(sim, t);
  }
  const c = retomar(sim, sim.enCurso);
  return cerrar(c, vuelta(c), true);
}

// ── Reloj (T56) ─────────────────────────────────────────────────────────────

/** Los relés temporizadores de la netlist (T56), en el orden de `salidas` y `vencen`: por id interno de su bobina. */
export function temporizadores(n: Netlist): readonly TemporizadorSim[] {
  return preparar(n).kts;
}

/** El próximo vencimiento (T56): el menor de `vencen` y, desde T60, de `vencenFalta`, en ms; null sin cuentas o detenida. */
export function proximo(sim: Simulacion): number | null {
  if (sim.detenida) return null;
  let t = -1;
  for (const v of sim.vencen) if (v >= 0 && (t < 0 || v < t)) t = v;
  for (const v of sim.vencenFalta) if (v >= 0 && (t < 0 || v < t)) t = v;
  return t < 0 ? null : t;
}

/**
 * Vencen los KT de `t`, juntos (ajuste 1: los del mismo ms, sin orden entre
 * ellos), y un solo recálculo, que es otro recorrido; en Pausa (Paso) solo
 * mira y lo que eso mueva espera. Desde T60, también las faltas de fase de
 * `t`, en el mismo recálculo: disparan sus candidatas en el estado de antes.
 */
function vencer(sim: Simulacion, t: number): Simulacion {
  const n = sim.netlist;
  const pre = preparar(n);
  const kts = pre.kts;
  const salidas = sim.salidas.slice();
  const vencen = sim.vencen.slice();
  const vencidos: number[] = [];
  for (let i = 0; i < kts.length; i++) {
    if (vencen[i] !== t) continue;
    salidas[i] = kts[i]!.conexion;
    vencen[i] = -1;
    vencidos.push(i);
  }
  // Faltas de fase (T60): la cuenta se gasta; si sigue en falta, `cerrar` arranca otra.
  let vencenFalta = sim.vencenFalta;
  const faltasVencidas: number[] = [];
  for (let i = 0; i < vencenFalta.length; i++) {
    if (vencenFalta[i] !== t) continue;
    if (faltasVencidas.length === 0) vencenFalta = vencenFalta.slice();
    (vencenFalta as number[])[i] = -1;
    faltasVencidas.push(i);
  }
  let prot: Protecciones = sim;
  const primeros: AvisoSim[] = [];
  if (faltasVencidas.length > 0) {
    const estado = estadoDe(sim);
    const calc = calcular(n, pre, sim.pulsados, estado, sim.salidas, sim.forzado);
    const cand = candidatasFalta(n, pre, calc, sim.protecciones, faltasVencidas);
    // Cada protección una vez, con el motor que la nombra: el primero por etiqueta y después por id.
    const quien = new Map<number, number>();
    cand.forEach((ks, j) => {
      const i = faltasVencidas[j]!;
      for (const k of ks) {
        const otro = quien.get(k);
        if (otro === undefined || compararMotores(n, i, otro) < 0) quien.set(k, i);
      }
    });
    if (quien.size > 0) {
      const protecciones = new Map(sim.protecciones);
      for (const k of [...quien.keys()].sort((a, b) => a - b)) {
        const p = n.protecciones[k]!;
        protecciones.set(p.comp, "disparada");
        primeros.push({ tipo: "disparo_falta", comp: p.comp, etiqueta: p.etiqueta, clase: p.clase as ClaseFalta, motor: n.motores[quien.get(k)!]!.etiqueta });
      }
      prot = { protecciones, fundidos: sim.fundidos, forzado: armarForzado(n, pre, protecciones, sim.fundidos) };
    }
  }
  return { ...resolver({ ...sim, tiempo: t, salidas, vencen, vencenFalta }, sim.pulsados, estadoDe(sim), prot, primeros), vencidos, faltasVencidas };
}

/** El orden de dos motores en un aviso (T60): por etiqueta, en orden natural, y después por id. */
function compararMotores(n: Netlist, a: number, b: number): number {
  const x = n.motores[a]!;
  const y = n.motores[b]!;
  return compararEtiquetas(x.etiqueta, y.etiqueta) || compararEtiquetas(x.comp, y.comp);
}

/**
 * Avanza el tiempo hasta `hasta` (T56; ms enteros, no antes de
 * `sim.tiempo`): cada momento con vencimientos, en orden, con su recálculo;
 * para si se detiene. En Pausa o detenida no hace nada (D-TM-1 A: Pausa
 * congela). `nuevos`, `vencidos` y `faltasVencidas` (T60) juntan los de todos
 * los momentos.
 */
export function avanzar(sim: Simulacion, hasta: number): Simulacion {
  if (!Number.isInteger(hasta) || hasta < sim.tiempo) throw new RangeError(`avanzar: ${hasta} no es un ms entero desde ${sim.tiempo}`);
  if (sim.detenida || sim.pausada) return igual(sim);
  let s = sim;
  const nuevos: AvisoSim[] = [];
  const vencidos: number[] = [];
  const faltasVencidas: number[] = [];
  for (let t = proximo(s); t !== null && t <= hasta; t = proximo(s)) {
    s = vencer(s, t);
    nuevos.push(...s.nuevos);
    vencidos.push(...s.vencidos);
    faltasVencidas.push(...s.faltasVencidas);
  }
  if (s === sim && hasta === sim.tiempo) return igual(sim);
  return { ...s, tiempo: s.detenida ? s.tiempo : hasta, nuevos, vencidos, faltasVencidas };
}

/** Los pulsadores de la netlist (contactos a mano): los únicos que `pulsar` aprieta. */
export function pulsables(n: Netlist): ReadonlySet<string> {
  return preparar(n).pulsables;
}

/** Los enclavados de la netlist (selector y seta, T36): pulsables que un clic acciona y otro libera. */
export function enclavados(n: Netlist): ReadonlySet<string> {
  return preparar(n).enclavados;
}

/** Los sensores de la netlist (T52), en el orden de `Simulacion.sensores` y del estado de la iteración. */
export function sensores(n: Netlist): readonly SensorSim[] {
  return preparar(n).sensores;
}

// ── Protecciones a mano (T44) ───────────────────────────────────────────────

/** Dónde tocó el clic (T44, `zonaDeClic`): en la zona de disparo y qué polo. */
export interface Toque {
  readonly disparo: boolean;
  readonly polo: number;
}

/** Lo que hace un clic en una protección (T44). */
export type AccionProteccion = "abrir" | "cerrar" | "disparar" | "rearmar" | "fundir" | "reponer";

/**
 * La protección que maneja un clic sobre `comp`: ella misma o, en un contacto
 * 95-96 o 97-98, el térmico de su etiqueta (ajuste 2 de T44); null si ninguna.
 */
export function proteccionDe(n: Netlist, comp: string): ProteccionNetlist | null {
  const k = preparar(n).objetivo.get(comp);
  return k === undefined ? null : n.protecciones[k]!;
}

/** El polo que toca `toque` en `p`, dentro de sus polos. */
function poloDe(p: ProteccionNetlist, toque: Toque): number {
  return Math.min(Math.max(0, Math.trunc(toque.polo)), Math.max(0, p.polos.length - 1));
}

/**
 * Qué haría un clic en `comp` con `toque` (docs/plan-T44.md §1); null si no
 * es una protección, si no hace nada o si la simulación está detenida.
 * - Maniobra (TM, seccionador): abre y cierra.
 * - Diferencial y guardamotor: en la zona de disparo, cerrado, dispara (si no,
 *   nada); en el resto abre y cierra, y disparado rearma y cierra.
 * - Térmico y relé de sobrecorriente (T46): dispara y rearma, se toque donde se
 *   toque (también en 95-96 y 97-98, o en 11-14 y 11-12).
 * - Fusible: funde el polo tocado y otro clic lo repone.
 */
export function accionDe(sim: Simulacion, comp: string, toque: Toque): AccionProteccion | null {
  if (sim.detenida) return null;
  const p = proteccionDe(sim.netlist, comp);
  if (!p) return null;
  const e = sim.protecciones.get(p.comp);
  switch (p.clase) {
    case "termico":
    case "sobrecorriente":
      return e === "disparada" ? "rearmar" : "disparar";
    case "fusible":
      return sim.fundidos.get(p.comp)?.has(poloDe(p, toque)) ? "reponer" : "fundir";
    case "diferencial":
    case "guardamotor":
      if (toque.disparo) return e === undefined ? "disparar" : null;
      break;
    case "maniobra":
      break;
  }
  return e === "disparada" ? "rearmar" : e === "abierta" ? "cerrar" : "abrir";
}

/** El `forzado` de estas protecciones: 1 en cada polo abierto y en cada contacto de un térmico disparado. */
function armarForzado(
  n: Netlist,
  pre: Pre,
  protecciones: ReadonlyMap<string, EstadoProteccion>,
  fundidos: ReadonlyMap<string, ReadonlySet<number>>,
): Uint8Array {
  if (protecciones.size === 0 && fundidos.size === 0) return pre.ceros;
  const f = new Uint8Array(n.contactos.length);
  for (const comp of protecciones.keys()) {
    const k = pre.objetivo.get(comp)!;
    const p = n.protecciones[k]!;
    // El térmico y el de sobrecorriente (T46) disparados no abren sus polos (cortan el mando): accionan sus contactos.
    const indices = p.clase === "termico" || p.clase === "sobrecorriente" ? pre.contactosTermico[k]! : p.polos;
    for (const i of indices) if (i >= 0) f[i] = 1;
  }
  for (const [comp, polos] of fundidos) {
    const p = n.protecciones[pre.objetivo.get(comp)!]!;
    for (const polo of polos) {
      const i = p.polos[polo]!;
      if (i >= 0) f[i] = 1;
    }
  }
  return f;
}

/** Dónde se fundió el polo (T44): el potencial de la red de su primer borne, si no el del segundo; sin ninguno, sus bornes («3-4»). */
function dondeFundido(sim: Simulacion, p: ProteccionNetlist, polo: number): string {
  const i = p.polos[polo]!;
  if (i >= 0) {
    const c = sim.netlist.contactos[i]!;
    const pot = sim.potencialDeRed[c.a] ?? sim.potencialDeRed[c.b] ?? null;
    if (pot !== null) return sim.netlist.potenciales[pot]!.nombre;
  }
  const b = p.bornes[polo]!;
  return `${b[0]}-${b[1]}`;
}

/**
 * Un clic en la protección `comp` (o en un contacto de su térmico) con
 * `toque` (T44): cambia su estado según `accionDe` y recalcula entero, desde
 * las bobinas de ahora (M3-A). Detenida, o si no hace nada, devuelve la misma.
 */
export function tocar(sim: Simulacion, comp: string, toque: Toque): Simulacion {
  const accion = accionDe(sim, comp, toque);
  if (accion === null) return igual(sim);
  const n = sim.netlist;
  const p = proteccionDe(n, comp)!;
  let protecciones = sim.protecciones;
  let fundidos = sim.fundidos;
  const primeros: AvisoSim[] = [];
  if (accion === "fundir" || accion === "reponer") {
    const polo = poloDe(p, toque);
    const polos = new Set(fundidos.get(p.comp));
    const copia = new Map(fundidos);
    if (accion === "fundir") {
      polos.add(polo);
      primeros.push({ tipo: "fundido", comp: p.comp, etiqueta: p.etiqueta, polo, donde: dondeFundido(sim, p, polo) });
    } else polos.delete(polo);
    if (polos.size > 0) copia.set(p.comp, polos);
    else copia.delete(p.comp);
    fundidos = copia;
  } else {
    const copia = new Map(protecciones);
    if (accion === "abrir") copia.set(p.comp, "abierta");
    else if (accion === "disparar") {
      copia.set(p.comp, "disparada");
      if (p.clase !== "maniobra" && p.clase !== "fusible") primeros.push({ tipo: "disparo", comp: p.comp, etiqueta: p.etiqueta, clase: p.clase });
    } else copia.delete(p.comp); // cerrar y rearmar
    protecciones = copia;
  }
  const forzado = armarForzado(n, preparar(n), protecciones, fundidos);
  return resolver(sim, sim.pulsados, estadoDe(sim), { protecciones, fundidos, forzado }, primeros);
}

export type Entrada = { readonly ok: true; readonly sim: Simulacion } | { readonly ok: false; readonly errores: readonly Aviso[] };

/**
 * Entrar a Simular con una hoja (D4-A): solo los errores lo impiden (hoy, R4
 * con una bobina, una lámpara o un símbolo desconocido, y desde T55 R2 con un
 * contacto que no es del tipo de su bobina o un 15-16-18 repetido) y se devuelven. Si no,
 * arma la netlist y arranca. No cambia la hoja. Desde I4b la app pasa todas
 * las hojas unidas (`hojasUnidas`): R4 y la netlist son de todo el documento.
 *
 * `marcar` (T32, S-A) se llama al terminar R4 y al terminar la netlist: así
 * S1 mide cada parte de esta misma entrada (la de F5) sin que el motor lea
 * el reloj.
 */
export function entrarSimulacion(hoja: Hoja, opciones: OpcionesSimulacion = {}, marcar?: () => void): Entrada {
  const errores = validar(hoja, ["R2", "R4"]).filter((a) => a.severidad === "error");
  marcar?.();
  if (errores.length > 0) return { ok: false, errores };
  const n = armarNetlist(hoja);
  marcar?.();
  return { ok: true, sim: iniciar(n, opciones) };
}

/**
 * Un elemento del estado sin etiqueta en «Carrera» y «Oscila»: solo puede ser
 * un sensor (T52; las bobinas van por etiqueta y el relé de fases sin
 * etiqueta no mueve contactos).
 */
const SENSOR_SIN_ETIQUETA = "un sensor sin etiqueta";

/** Cómo se nombra en un aviso la protección disparada sin etiqueta (T44). */
const SIN_ETIQUETA: Readonly<Record<Extract<AvisoSim, { tipo: "disparo" }>["clase"], string>> = {
  termico: "Relé térmico sin etiqueta",
  guardamotor: "Guardamotor sin etiqueta",
  diferencial: "Diferencial sin etiqueta",
  sobrecorriente: "Relé de sobrecorriente sin etiqueta",
};

/** Por qué disparó con un clic (T44, T46): el diferencial, su prueba; el de sobrecorriente, eso; el resto, sobrecarga. */
const CAUSA_DISPARO: Readonly<Record<Extract<AvisoSim, { tipo: "disparo" }>["clase"], string>> = {
  termico: "sobrecarga",
  guardamotor: "sobrecarga",
  diferencial: "prueba",
  sobrecorriente: "sobrecorriente",
};

/** El texto de la barra para un aviso de la simulación. */
export function textoAvisoSim(a: AvisoSim): string {
  switch (a.tipo) {
    case "carrera":
      return `Carrera entre ${a.etiquetas[0] || SENSOR_SIN_ETIQUETA} y ${a.etiquetas[1] || SENSOR_SIN_ETIQUETA}`;
    case "serie":
      return `Cargas en serie: ${listaY(a.etiquetas.map((e) => e || "sin etiqueta"))}`;
    case "oscila":
      return `Oscila: ${listaY(a.etiquetas.map((e) => e || SENSOR_SIN_ETIQUETA))}`;
    case "tope":
      return `No se estabilizó en ${a.pasos} pasos`;
    case "corto":
      return a.nombres.length > 0 ? `Cortocircuito entre ${listaY(a.nombres)}` : "Cortocircuito";
    case "dos_bobinas":
      return `${a.etiqueta || "Electroválvula sin etiqueta"} con las dos bobinas`;
    case "falta_fase":
      return `Falta de fase en ${a.etiqueta || (a.trafo ? "un trafo sin etiqueta" : "un motor sin etiqueta")}${a.dispara ? `: dispara en ${MS_FALTA / 1000} s` : ""}`;
    case "disparo_falta":
      return `${a.etiqueta || SIN_ETIQUETA[a.clase]} disparó: falta de fase en ${a.motor || "un motor sin etiqueta"}`;
    case "corriente":
      return `${a.etiqueta || "Una carga sin etiqueta"} es de ${a.acepta}: no anda con ${a.llega === "mixta" ? "alterna y continua" : a.llega}`;
    case "sin_alimentacion":
      return `${a.etiqueta || "Un sensor sin etiqueta"} no conmuta: sin alimentación`;
    case "disparo":
      return `${a.etiqueta || SIN_ETIQUETA[a.clase]} disparó (${CAUSA_DISPARO[a.clase]})`;
    case "fundido":
      return `${a.etiqueta || "Fusible sin etiqueta"} fundido en ${a.donde}`;
    case "rele_fases":
      return `${a.causa === "falta" ? "Falta de fase" : "Secuencia invertida"} en ${a.etiqueta || "un relé de fases sin etiqueta"}`;
    case "disparo_corto": {
      const corto = `cortocircuito entre ${listaY(a.nombres)}`;
      const quien = a.etiqueta || SIN_ETIQUETA_CORTO[a.clase];
      return a.clase === "fusible" ? `${quien} fundido en ${listaY(a.donde)}: ${corto}` : `${quien} disparó: ${corto}`;
    }
  }
}

/** Cómo se nombra en un aviso la protección sin etiqueta que corta un corto (T45): la «maniobra» que corta es la TM. */
const SIN_ETIQUETA_CORTO: Readonly<Record<Extract<AvisoSim, { tipo: "disparo_corto" }>["clase"], string>> = {
  maniobra: "Termomagnética sin etiqueta",
  guardamotor: "Guardamotor sin etiqueta",
  fusible: "Fusible sin etiqueta",
};
