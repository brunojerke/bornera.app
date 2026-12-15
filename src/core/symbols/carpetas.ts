// Carpetas del panel «Componentes» (I5a, docs/plan-I5a.md): en qué carpeta va
// cada símbolo, con qué etiqueta típica se lo busca (K, Q, F, M…) y con qué
// sinónimos. El orden de la tabla es el del panel dentro de cada carpeta.
// No es parte del `.brn` (el archivo guarda el tipo). Un tipo sin fila cae en
// «Otros» (`lugarEnPanel`), y `carpetas.test.ts` lo avisa con su nombre.

import type { DefinicionSimbolo } from "./tipos";

/** Las carpetas, en el orden del panel. */
export const CARPETAS = ["fuentes", "proteccion", "maniobra", "cargas", "sensores", "otros"] as const;

export type Carpeta = (typeof CARPETAS)[number];

export interface LugarPanel {
  carpeta: Carpeta;
  /**
   * Etiqueta típica para buscar, cuando el símbolo no la trae como prefijo o
   * etiqueta inicial: los contactos toman la de quien los acciona.
   */
  etiqueta?: string;
  /** Otros nombres con que se lo busca (se comparan sin tildes ni mayúsculas). */
  sinonimos?: readonly string[];
}

const TERMICA = ["llave térmica", "llave", "térmica", "interruptor automático"];
const DIFERENCIAL = ["disyuntor", "interruptor diferencial", "llave"];
const PROXIMIDAD = ["proximidad"];
const TEMPORIZADOR = ["relé temporizador", "temporizador", "timer", "retardo", "relé"];

/**
 * Tipo → lugar en el panel. Dudosos (plan, punto 2): trafos y variac en
 * Fuentes; los contactos del térmico y de relé, con su relé en Protección (el
 * contacto va con quien lo acciona; los auxiliares de K, en Maniobra); los
 * finales de carrera en Sensores; la tierra en Otros (ajuste 5: no es fuente).
 */
export const PANEL_COMPONENTES: Readonly<Record<string, LugarPanel>> = {
  // Fuentes
  "fuente.fase": { carpeta: "fuentes", sinonimos: ["línea", "vivo"] },
  "fuente.neutro": { carpeta: "fuentes" },
  "fuente.trifasica": { carpeta: "fuentes", etiqueta: "L", sinonimos: ["red trifásica", "380"] },
  "fuente.trifasica_n": { carpeta: "fuentes", etiqueta: "L", sinonimos: ["red trifásica", "380"] },
  "fuente.continua": { carpeta: "fuentes", sinonimos: ["cc", "dc", "24 v", "12 v"] },
  "fuente.variable": { carpeta: "fuentes", sinonimos: ["regulable", "cc", "dc"] },
  "fuente.conmutada": { carpeta: "fuentes", sinonimos: ["switching", "riel din", "cc", "dc"] },
  "transformador.monofasico": { carpeta: "fuentes", sinonimos: ["trafo"] },
  "transformador.trifasico": { carpeta: "fuentes", sinonimos: ["trafo"] },
  "transformador.variac": { carpeta: "fuentes", sinonimos: ["autotransformador", "trafo", "regulable"] },
  // Protección
  "proteccion.termomagnetica_unipolar": { carpeta: "proteccion", sinonimos: TERMICA },
  "proteccion.termomagnetica_bipolar": { carpeta: "proteccion", sinonimos: TERMICA },
  "proteccion.termomagnetica_tripolar": { carpeta: "proteccion", sinonimos: TERMICA },
  "proteccion.termomagnetica_tetrapolar": { carpeta: "proteccion", sinonimos: TERMICA },
  "proteccion.diferencial_bipolar": { carpeta: "proteccion", sinonimos: DIFERENCIAL },
  "proteccion.diferencial_tripolar": { carpeta: "proteccion", sinonimos: DIFERENCIAL },
  "proteccion.diferencial_tetrapolar": { carpeta: "proteccion", sinonimos: DIFERENCIAL },
  "proteccion.guardamotor": { carpeta: "proteccion", sinonimos: ["interruptor de motor", "disyuntor de motor"] },
  "proteccion.fusible": { carpeta: "proteccion", sinonimos: ["portafusible"] },
  "proteccion.fusible_tripolar": { carpeta: "proteccion", sinonimos: ["portafusible"] },
  "proteccion.termico": { carpeta: "proteccion", sinonimos: ["sobrecarga", "térmico"] },
  "termico.contacto_nc": { carpeta: "proteccion", etiqueta: "F", sinonimos: ["relé térmico", "95", "96"] },
  "termico.contacto_na": { carpeta: "proteccion", etiqueta: "F", sinonimos: ["relé térmico", "97", "98"] },
  "rele.fases": { carpeta: "proteccion", sinonimos: ["falta de fase", "secuencia de fases"] },
  "proteccion.sobrecorriente": { carpeta: "proteccion", sinonimos: ["sobrecarga"] },
  "rele.contacto_na": { carpeta: "proteccion", etiqueta: "F" },
  "rele.contacto_nc": { carpeta: "proteccion", etiqueta: "F" },
  // Maniobra
  "pulsador.na": { carpeta: "maniobra", sinonimos: ["botón", "marcha"] },
  "pulsador.nc": { carpeta: "maniobra", sinonimos: ["botón", "parada"] },
  "mando.selector": { carpeta: "maniobra", sinonimos: ["llave selectora", "selectora", "llave"] },
  "mando.seta": { carpeta: "maniobra", sinonimos: ["emergencia", "parada de emergencia", "hongo", "botón"] },
  "contactor.bobina": { carpeta: "maniobra", sinonimos: ["contactor", "relé"] },
  "contactor.principal": { carpeta: "maniobra", etiqueta: "K", sinonimos: ["contactor", "potencia"] },
  "contactor.auxiliar_na": { carpeta: "maniobra", etiqueta: "K", sinonimos: ["contactor", "relé", "13", "14"] },
  "contactor.auxiliar_nc": { carpeta: "maniobra", etiqueta: "K", sinonimos: ["contactor", "relé", "21", "22"] },
  // Relés temporizadores (T55): después del contactor, como relés que son.
  "kt.bobina_conexion": { carpeta: "maniobra", sinonimos: TEMPORIZADOR },
  "kt.bobina_desconexion": { carpeta: "maniobra", sinonimos: TEMPORIZADOR },
  "kt.conmutado_conexion": { carpeta: "maniobra", etiqueta: "KT", sinonimos: [...TEMPORIZADOR, "15", "16", "18"] },
  "kt.conmutado_desconexion": { carpeta: "maniobra", etiqueta: "KT", sinonimos: [...TEMPORIZADOR, "15", "16", "18"] },
  "maniobra.seccionador": { carpeta: "maniobra", sinonimos: ["llave", "interruptor", "corte"] },
  // Cargas
  "motor.trifasico": { carpeta: "cargas", sinonimos: ["asincrónico", "jaula"] },
  "motor.estrella_triangulo": { carpeta: "cargas", sinonimos: ["arranque"] },
  "motor.continua": { carpeta: "cargas", sinonimos: ["cc", "dc"] },
  "senalizacion.lampara": { carpeta: "cargas", sinonimos: ["piloto", "luz", "ojo de buey", "señalización", "indicador"] },
  "senalizacion.bocina": { carpeta: "cargas", sinonimos: ["sirena", "alarma", "señalización"] },
  "valvula.monoestable": { carpeta: "cargas", sinonimos: ["solenoide"] },
  "valvula.biestable": { carpeta: "cargas", sinonimos: ["solenoide"] },
  // Sensores
  "sensor.inductivo": { carpeta: "sensores", sinonimos: PROXIMIDAD },
  "sensor.capacitivo": { carpeta: "sensores", sinonimos: PROXIMIDAD },
  "sensor.fotoelectrico": { carpeta: "sensores", sinonimos: ["fotocélula", "barrera"] },
  "sensor.presostato_na": { carpeta: "sensores", sinonimos: ["presión"] },
  "sensor.presostato_nc": { carpeta: "sensores", sinonimos: ["presión"] },
  "sensor.termostato_na": { carpeta: "sensores", sinonimos: ["temperatura"] },
  "sensor.termostato_nc": { carpeta: "sensores", sinonimos: ["temperatura"] },
  "mando.final_na": { carpeta: "sensores", sinonimos: ["fin de carrera", "límite", "posición"] },
  "mando.final_nc": { carpeta: "sensores", sinonimos: ["fin de carrera", "límite", "posición"] },
  "mando.final_conmutado": { carpeta: "sensores", sinonimos: ["fin de carrera", "límite", "posición", "inversor"] },
  // Otros
  "fuente.tierra": { carpeta: "otros", sinonimos: ["masa", "puesta a tierra"] },
};

/** El lugar de un tipo en el panel; sin fila, «Otros». */
export function lugarEnPanel(tipo: string): LugarPanel {
  return PANEL_COMPONENTES[tipo] ?? { carpeta: "otros" };
}

/** La etiqueta con que se busca el símbolo: la de la tabla, el prefijo o la etiqueta inicial; "" si no tiene. */
export function etiquetaTipica(def: DefinicionSimbolo): string {
  return lugarEnPanel(def.tipo).etiqueta ?? def.prefijoEtiqueta ?? def.etiquetaInicial ?? "";
}
