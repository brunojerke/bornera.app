// La regla de memoria de D13 (I4a, ajuste 3 de la fase; `docs/plan-I4a.md`
// §2.7), fijada antes de medir: la escena de 2000 + cables partida en 4 hojas
// de 500, las 4 visitadas, contra las mismas franjas en 1 hoja. Se miden la
// memoria de JavaScript tras liberar lo que no se usa y la memoria privada de
// los procesos de WebView2 del exe; de cada una, la mediana de las aperturas.
// Si con 4 hojas alguna es más de 50 % mayor: frenar y avisar (D13 se vuelve
// a decidir). Lo usa `memoria-hojas.mjs`; sin DOM ni procesos, se prueba en
// `memoriaD13.test.ts`.

/** Cuánto puede crecer cada memoria con 4 hojas (4 hojas ≤ 1,5 × 1 hoja). */
export const TOPE_D13 = 1.5;

/** Nombre del proceso de WebView2 en Windows. */
export const PROCESO_WEBVIEW2 = "msedgewebview2.exe";

/** Las dos memorias que se juzgan: clave en cada corrida y nombre para el texto. */
export const MEMORIAS = [
  { clave: "js", nombre: "JS tras GC" },
  { clave: "privada", nombre: "Privada de WebView2" },
];

/**
 * Mediana (con cantidad par, el promedio de las dos del medio).
 * @param {readonly number[]} valores
 */
export function mediana(valores) {
  const v = [...valores].sort((a, b) => a - b);
  const m = v.length >> 1;
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}

/**
 * Juzga las corridas: `{ escena: "una" | "hojas", js, privada }` (bytes).
 * Cada memoria pasa si la mediana con 4 hojas ≤ TOPE_D13 × la de 1 hoja.
 * Sin corridas de alguna escena, tira.
 * @param {readonly { escena: string, js: number, privada: number }[]} corridas
 */
export function juzgarMemoria(corridas) {
  const de = (/** @type {string} */ escena) => corridas.filter((c) => c.escena === escena);
  if (de("una").length === 0 || de("hojas").length === 0) throw new Error("Faltan corridas de alguna de las dos escenas.");
  const filas = MEMORIAS.map(({ clave, nombre }) => {
    const una = mediana(de("una").map((c) => c[/** @type {"js" | "privada"} */ (clave)]));
    const hojas = mediana(de("hojas").map((c) => c[/** @type {"js" | "privada"} */ (clave)]));
    const razon = hojas / una;
    return { clave, nombre, una, hojas, razon, pasa: Number.isFinite(razon) && razon <= TOPE_D13 };
  });
  return { filas, pasa: filas.every((f) => f.pasa) };
}

/**
 * Los pids que cuelgan de `raiz` (hijos, nietos…), sin `raiz`.
 * @param {readonly { pid: number, padre: number }[]} procesos
 * @param {number} raiz
 * @returns {Set<number>}
 */
export function descendientes(procesos, raiz) {
  /** @type {Map<number, number[]>} */
  const hijos = new Map();
  for (const p of procesos) {
    if (p.pid === p.padre) continue;
    if (!hijos.has(p.padre)) hijos.set(p.padre, []);
    hijos.get(p.padre)?.push(p.pid);
  }
  /** @type {Set<number>} */
  const vistos = new Set();
  const pila = [...(hijos.get(raiz) ?? [])];
  while (pila.length > 0) {
    const pid = /** @type {number} */ (pila.pop());
    if (vistos.has(pid) || pid === raiz) continue;
    vistos.add(pid);
    pila.push(...(hijos.get(pid) ?? []));
  }
  return vistos;
}

/**
 * La memoria privada (bytes) de los procesos de WebView2 que cuelgan de
 * `raiz`: la suma de todos (navegador, página, GPU, utilidades), y cuántos
 * son.
 * @param {readonly { pid: number, padre: number, nombre: string, privada: number }[]} procesos
 * @param {number} raiz
 */
export function privadaWebView2(procesos, raiz) {
  const deRaiz = descendientes(procesos, raiz);
  const suyos = procesos.filter((p) => deRaiz.has(p.pid) && p.nombre.toLowerCase() === PROCESO_WEBVIEW2);
  return { bytes: suyos.reduce((s, p) => s + p.privada, 0), procesos: suyos.length };
}

/**
 * Los msedge del humo que siguen vivos (los headless).
 * @template {{ nombre: string, linea?: string | null }} P
 * @param {readonly P[]} procesos
 */
export function msedgeDelHumo(procesos) {
  return procesos.filter((p) => p.nombre.toLowerCase() === "msedge.exe" && /--headless/.test(p.linea ?? ""));
}
