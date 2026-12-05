// Contenido del panel «Componentes» (I5a, docs/plan-I5a.md): los símbolos de
// la biblioteca por carpeta (la tabla `PANEL_COMPONENTES` del core), con el
// buscador (nombre, sinónimos y etiqueta típica), el filtro Mando / Potencia
// (D-I5a-1 B: el grupo de la paleta de T38, que sale del subgrupo) y el
// plegado, que se recuerda (D-I5a-3 A).

import { CARPETAS, PANEL_COMPONENTES, etiquetaTipica, lugarEnPanel, type Carpeta, type DefinicionSimbolo, type Subgrupo } from "../core/symbols";

export type Grupo = "mando" | "potencia";

/** Filtro del panel: todos, o solo los de mando o de potencia. */
export type Filtro = "todos" | Grupo;

/** Opciones del filtro, en orden, con su nombre visible. */
export const FILTROS: readonly { id: Filtro; nombre: string }[] = [
  { id: "todos", nombre: "Todos" },
  { id: "mando", nombre: "Mando" },
  { id: "potencia", nombre: "Potencia" },
];

/** Subgrupo → grupo (Mando o Potencia), el de la paleta de T38. `satisfies` obliga a tener todos. */
export const GRUPO_DE = {
  alimentacion: "mando",
  entradas: "mando",
  sensores: "mando",
  contactos: "mando",
  bobinas: "mando",
  actuadores: "mando",
  senalizacion: "mando",
  proteccion: "potencia",
  maniobra: "potencia",
  cargas: "potencia",
  fuentes: "potencia",
  transformacion: "potencia",
} as const satisfies Record<Subgrupo, Grupo>;

/** Nombre visible de cada carpeta. */
export const NOMBRES_CARPETA = {
  fuentes: "Fuentes",
  proteccion: "Protección",
  maniobra: "Maniobra",
  cargas: "Cargas",
  sensores: "Sensores",
  otros: "Otros",
} as const satisfies Record<Carpeta, string>;

export interface CarpetaPaleta {
  id: Carpeta;
  nombre: string;
  simbolos: DefinicionSimbolo[];
}

/** Minúsculas y sin tildes, para buscar "lampara" y encontrar "Lámpara". */
export function normalizar(texto: string): string {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase().trim();
}

/** Posición de un tipo en la tabla del core: el orden dentro de su carpeta. */
const ORDEN = new Map(Object.keys(PANEL_COMPONENTES).map((t, i) => [t, i]));

/** Las etiquetas típicas que existen (k, q, f, m, pe…), normalizadas. */
function etiquetas(simbolos: readonly DefinicionSimbolo[]): Set<string> {
  return new Set(simbolos.map((s) => normalizar(etiquetaTipica(s))).filter((e) => e !== ""));
}

/**
 * El símbolo coincide con la búsqueda `b` (ya normalizada). Si `b` es una
 * etiqueta típica (k, q, pe…), solo por etiqueta: «f» da los F y no todo lo
 * que tenga una efe. Si no, el nombre o un sinónimo la contienen.
 */
function coincide(def: DefinicionSimbolo, b: string, esEtiqueta: boolean): boolean {
  if (esEtiqueta) return normalizar(etiquetaTipica(def)) === b;
  if (normalizar(def.nombre).includes(b)) return true;
  return (lugarEnPanel(def.tipo).sinonimos ?? []).some((s) => normalizar(s).includes(b));
}

/**
 * Agrupa por carpeta, en el orden de `CARPETAS` y, dentro de cada una, en el
 * de la tabla (los tipos sin fila, al final de Otros, en el orden de la
 * biblioteca). Con `busqueda` y `filtro` quedan los que coinciden con los
 * dos. Las carpetas vacías no van.
 */
export function agruparPorCarpeta(simbolos: readonly DefinicionSimbolo[], busqueda = "", filtro: Filtro = "todos"): CarpetaPaleta[] {
  const b = normalizar(busqueda);
  const esEtiqueta = b !== "" && etiquetas(simbolos).has(b);
  const quedan = simbolos.filter(
    (s) => (filtro === "todos" || GRUPO_DE[s.subgrupo] === filtro) && (b === "" || coincide(s, b, esEtiqueta)),
  );
  const orden = (s: DefinicionSimbolo) => ORDEN.get(s.tipo) ?? Infinity;
  const carpetas: CarpetaPaleta[] = [];
  for (const id of CARPETAS) {
    // `sort` es estable: los sin fila (Infinity) quedan en el orden de la biblioteca.
    const lista = quedan.filter((s) => lugarEnPanel(s.tipo).carpeta === id).sort((x, y) => orden(x) - orden(y));
    if (lista.length > 0) carpetas.push({ id, nombre: NOMBRES_CARPETA[id], simbolos: lista });
  }
  return carpetas;
}

/** Clave del plegado en `localStorage`. */
export const CLAVE_CARPETAS = "bornera.carpetas";

/** Lo que se usa de `localStorage` (inyectable, para probarlo). */
export interface AlmacenCarpetas {
  getItem(clave: string): string | null;
  setItem(clave: string, valor: string): void;
}

/**
 * Plegado de las carpetas (D-I5a-3 A). Sin búsqueda mandan las que abrió el
 * usuario, que se recuerdan en el almacén (la primera vez, todas cerradas).
 * Con búsqueda, las que tienen resultados se ven abiertas, salvo las que se
 * pleguen durante esa búsqueda; al cambiarla o borrarla eso se olvida y
 * vuelve el plegado de antes (como D28-A). Todo acceso al almacén va con
 * `try`: si falla, el plegado vive solo en memoria.
 */
export class Plegado {
  private readonly abiertas = new Set<string>();
  private readonly plegadasBusqueda = new Set<string>();
  private buscando = false;

  constructor(private readonly almacen: AlmacenCarpetas | null = null) {
    try {
      const guardado: unknown = JSON.parse(almacen?.getItem(CLAVE_CARPETAS) ?? "[]");
      if (Array.isArray(guardado)) for (const id of guardado) if (typeof id === "string") this.abiertas.add(id);
    } catch {
      // ilegible: todas cerradas
    }
  }

  /** Avisa la búsqueda actual; una distinta de la anterior olvida lo plegado en la búsqueda. */
  filtrar(busqueda: string): void {
    this.plegadasBusqueda.clear();
    this.buscando = normalizar(busqueda) !== "";
  }

  abierto(id: string): boolean {
    return this.buscando ? !this.plegadasBusqueda.has(id) : this.abiertas.has(id);
  }

  alternar(id: string): void {
    if (this.buscando) {
      if (!this.plegadasBusqueda.delete(id)) this.plegadasBusqueda.add(id);
      return;
    }
    if (!this.abiertas.delete(id)) this.abiertas.add(id);
    try {
      this.almacen?.setItem(CLAVE_CARPETAS, JSON.stringify([...this.abiertas]));
    } catch {
      // no se pudo guardar: sigue en memoria
    }
  }
}
