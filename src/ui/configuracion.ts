// Configuración de la PC (I5d1, docs/plan-I5d.md §2 y §4): tema, letra,
// cuadrícula, ajuste, parpadeo, copia de recuperación, modo liviano y (I5d2)
// etiquetado automático. Se
// guarda en `localStorage` (D-1 A), nunca en el `.brn`.
//
// - Una sola clave, `bornera.config`, con `version`. Lo que falta, está roto
//   o no se conoce toma su valor por defecto, campo por campo; un JSON roto
//   da todo por defecto. Nunca tira.
// - Los valores por defecto son lo que había antes de I5d: nadie ve cambios.
// - La primera vez (sin `bornera.config`) toma el tema y las reglas de sus
//   claves de antes (`bornera.tema`, `bornera.reglas`), que no se borran.
// - El modo liviano pisa opciones sin borrarlas (`efectiva`): al apagarlo
//   vuelven las que estaban (ajuste 4).
// - Sin DOM: el almacén se recibe (`localStorage` o uno falso en los tests).

import { MM_POR_UNIDAD } from "../core/symbols";

export const CLAVE_CONFIG = "bornera.config";
/** Marca en `performance` con lo que tardó leer y aplicar la configuración al arrancar (`detail.ms`). */
export const MARCA_CONFIG = "bornera:configuracion";
export const VERSION_CONFIG = 1;
/** Las claves de antes de I5d (I5b2): se leen la primera vez. */
export const CLAVE_TEMA_VIEJA = "bornera.tema";
export const CLAVE_REGLAS_VIEJA = "bornera.reglas";

export type TemaConfig = "oscuro" | "claro";
export type LetraConfig = "plex" | "sistema";
export type ParpadeoConfig = "sistema" | "si" | "no";

export const TAMANOS_LETRA = [100, 110, 125] as const;
export type TamanoLetra = (typeof TAMANOS_LETRA)[number];

/** Paso de la cuadrícula en unidades de 2,5 mm: 2,5 / 5 / 10 mm. */
export const PASOS_CUADRICULA = [1, 2, 4] as const;
export type PasoCuadricula = (typeof PASOS_CUADRICULA)[number];

/**
 * Copia de recuperación (ajuste 1): sale tras `sinCambios` sin comandos y,
 * si se sigue editando, como mucho `maximo` después del primer cambio sin
 * copia (ms). La primera es la de siempre (T23).
 */
export const COPIAS = {
  "10-60": { sinCambios: 10_000, maximo: 60_000 },
  "30-120": { sinCambios: 30_000, maximo: 120_000 },
  "60-300": { sinCambios: 60_000, maximo: 300_000 },
} as const;
export type CopiaConfig = keyof typeof COPIAS;

export interface Configuracion {
  tema: TemaConfig;
  letra: LetraConfig;
  tamanoLetra: TamanoLetra;
  cuadricula: boolean;
  reglas: boolean;
  pasoCuadricula: PasoCuadricula;
  ajuste: boolean;
  parpadeo: ParpadeoConfig;
  copia: CopiaConfig;
  liviano: boolean;
  /** Etiquetado automático al colocar y pegar (I5d2, plan-I5d §5). Apagado, titulares y contactos llegan vacíos. */
  etiquetado: boolean;
}

/** Lo que había antes de I5d. */
export const CONFIG_POR_DEFECTO: Readonly<Configuracion> = Object.freeze({
  tema: "oscuro",
  letra: "plex",
  tamanoLetra: 100,
  cuadricula: true,
  reglas: true,
  pasoCuadricula: 1,
  ajuste: true,
  parpadeo: "sistema",
  copia: "10-60",
  liviano: false,
  etiquetado: true,
});

/** Lo que se usa de `localStorage` (inyectable, para probarlo). */
export interface AlmacenConfig {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

/** `localStorage`, o null si el navegador no deja usarlo. */
export function almacenConfig(): AlmacenConfig | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

const uno = <T>(v: unknown, posibles: readonly T[], defecto: T): T => (posibles.includes(v as T) ? (v as T) : defecto);
const booleano = (v: unknown, defecto: boolean): boolean => (typeof v === "boolean" ? v : defecto);

/** Arma una configuración válida desde cualquier cosa: campo por campo, lo que no vale toma su defecto. */
export function normalizarConfig(v: unknown, base: Readonly<Configuracion> = CONFIG_POR_DEFECTO): Configuracion {
  const o = (typeof v === "object" && v !== null && !Array.isArray(v) ? v : {}) as Record<string, unknown>;
  return {
    tema: uno(o.tema, ["oscuro", "claro"] as const, base.tema),
    letra: uno(o.letra, ["plex", "sistema"] as const, base.letra),
    tamanoLetra: uno(o.tamanoLetra, TAMANOS_LETRA, base.tamanoLetra),
    cuadricula: booleano(o.cuadricula, base.cuadricula),
    reglas: booleano(o.reglas, base.reglas),
    pasoCuadricula: uno(o.pasoCuadricula, PASOS_CUADRICULA, base.pasoCuadricula),
    ajuste: booleano(o.ajuste, base.ajuste),
    parpadeo: uno(o.parpadeo, ["sistema", "si", "no"] as const, base.parpadeo),
    copia: uno(o.copia, Object.keys(COPIAS) as CopiaConfig[], base.copia),
    liviano: booleano(o.liviano, base.liviano),
    etiquetado: booleano(o.etiquetado, base.etiquetado),
  };
}

function leerClave(almacen: AlmacenConfig | null, clave: string): string | null {
  try {
    return almacen?.getItem(clave) ?? null;
  } catch {
    return null;
  }
}

/** La configuración guardada; sin ella, la de antes de I5d (con el tema y las reglas viejos). Nunca tira. */
export function leerConfig(almacen: AlmacenConfig | null): Configuracion {
  const texto = leerClave(almacen, CLAVE_CONFIG);
  if (texto === null) {
    // Primera vez: las claves de I5b2.
    return {
      ...CONFIG_POR_DEFECTO,
      tema: leerClave(almacen, CLAVE_TEMA_VIEJA) === "claro" ? "claro" : "oscuro",
      reglas: leerClave(almacen, CLAVE_REGLAS_VIEJA) !== "0",
    };
  }
  try {
    return normalizarConfig(JSON.parse(texto));
  } catch {
    return { ...CONFIG_POR_DEFECTO };
  }
}

/** Guarda la configuración (con su versión). Si no se puede, vale para esta sesión. */
export function guardarConfig(almacen: AlmacenConfig | null, c: Configuracion): void {
  try {
    almacen?.setItem(CLAVE_CONFIG, JSON.stringify({ version: VERSION_CONFIG, ...c }));
  } catch {
    // Sin almacenamiento o lleno: sigue en memoria.
  }
}

/** Lo que el modo liviano pisa (ajuste 4). */
export const PISADAS_LIVIANO = ["cuadricula", "reglas", "parpadeo"] as const satisfies readonly (keyof Configuracion)[];

/** La que manda: con el modo liviano, sin cuadrícula, reglas ni parpadeo (y sin transiciones, en el CSS). */
export function efectiva(c: Configuracion): Configuracion {
  return c.liviano ? { ...c, cuadricula: false, reglas: false, parpadeo: "no" } : c;
}

/** El paso al que se ajusta al colocar, pegar y arrastrar: el de la cuadrícula, o 1 unidad sin ajuste (D-4 A). */
export function pasoAjuste(c: Configuracion): number {
  return c.ajuste ? c.pasoCuadricula : 1;
}

/** «2,5 mm», «5 mm», «10 mm». */
export function textoPaso(paso: number): string {
  return `${String(paso * MM_POR_UNIDAD).replace(".", ",")} mm`;
}

/** «10 s / 1 min»: cómo se ve una opción de la copia. */
export function textoCopia(c: CopiaConfig): string {
  const t = (ms: number) => (ms < 60_000 ? `${ms / 1000} s` : `${ms / 60_000} min`);
  return `${t(COPIAS[c].sinCambios)} / ${t(COPIAS[c].maximo)}`;
}

/**
 * Ctrl+, abre la configuración (I5d1). Por la tecla impresa o, en un teclado
 * que no la tenga ahí, por la posición física (`Comma`). Libre en la app y
 * en WebView2 (plan-I5d §1).
 */
export function esAtajoConfiguracion(e: { key: string; code: string; ctrlKey: boolean; shiftKey: boolean; altKey: boolean; metaKey: boolean }): boolean {
  return e.ctrlKey && !e.shiftKey && !e.altKey && !e.metaKey && (e.key === "," || e.code === "Comma");
}

/** La familia de la interfaz para cada opción (la de Plex es la de `tema.css`, I5c). */
export const FAMILIA_SISTEMA = 'system-ui, -apple-system, "Segoe UI", Ubuntu, Cantarell, "Noto Sans", sans-serif';
export const FAMILIA_PLEX = `"IBM Plex Sans", ${FAMILIA_SISTEMA}`;
export function familiaLetra(l: LetraConfig): string {
  return l === "plex" ? FAMILIA_PLEX : FAMILIA_SISTEMA;
}
