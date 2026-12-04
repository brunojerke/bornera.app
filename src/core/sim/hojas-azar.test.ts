// Redes entre hojas al azar (I4b, docs/plan-I4b.md §7): circuitos de los 8
// lotes de `motor-azar.test.ts`, partidos en 2 a 4 hojas (`partir`: entre
// hojas unen solo los nombres de las fuentes, bobinas y contactos), simulan
// igual que la misma hoja unida por cables: el mismo estado y los mismos
// avisos después de cada clic. Y los avisos de cada hoja, con lo de las
// otras (`EtiquetasDocumento`), son los de las hojas unidas.
//
// 300 casos con semilla fija; para la corrida larga del cierre (8000):
// BORNERA_CASOS_HOJAS=8000 npx vitest run hojas-azar
import { describe, expect, it } from "vitest";
import { hojasUnidas } from "../model/documento";
import { EtiquetasDocumento } from "../model/etiquetasDocumento";
import { validar, type Aviso } from "../model/validaciones";
import { entrarSimulacion, pulsar, soltar, tocar, type Simulacion } from "./motor";
import type { Netlist } from "./netlist";
import { azar, generar } from "./prueba-azar";
import { partir } from "./prueba-hojas";

type Banderas = [boolean?, boolean?, boolean?, boolean?, boolean?, boolean?];
const LOTES: readonly (readonly [nombre: string, banderas: Banderas])[] = [
  ["mando (T30)", []],
  ["polos (T34)", [true]],
  ["mando y protecciones (T36)", [true, true]],
  ["sensores y electroválvulas (T40)", [false, true, true]],
  ["motores (T43)", [true, false, false, true]],
  ["protecciones a mano (T44)", [true, true, false, true]],
  ["cortos (T45)", [true, true, false, true, true]],
  ["relés (T46)", [true, true, false, true, true, true]],
];
const SEMILLA = 4402;
/** Sin @types/node ni importar node:process (el núcleo no los usa): la variable, si hay. */
const entorno = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const CASOS = Number(entorno.BORNERA_CASOS_HOJAS ?? 300);
const ACCIONES = 12;

/**
 * Un texto sin índices de red: las redes por cables no son las mismas (unidas
 * por nombre o por cable), así que cada `redes` de un corto pasa a sus bornes.
 */
function sinRedes(n: Netlist, x: unknown): string {
  const red = (j: number) => n.redes[j]!.bornes.map((b) => `${b.comp}.${b.borne}`).sort().join(",");
  return JSON.stringify(x, (k, v: unknown) => {
    if (k === "redes" && Array.isArray(v)) return (v as number[]).map(red).sort();
    return v instanceof Map ? ["Map", ...v] : v instanceof Set ? ["Set", ...v] : v instanceof Uint8Array ? ["U8", ...v] : v;
  });
}

/** Todo el estado, sin la netlist ni lo que va por índice de red. */
function foto(s: Simulacion): string {
  const { netlist: n, potencialDeRed, vistos: _v, nuevos: _u, ...resto } = s;
  // El potencial de cada borne, en vez del de cada red.
  const porBorne: string[] = [];
  for (const [comp, bornes] of n.redDeBorne) {
    for (const [borne, red] of bornes) {
      const p = potencialDeRed[red];
      const pot = p === null || p === undefined ? "-" : `${n.potenciales[p]!.papel}|${n.potenciales[p]!.nombre}`;
      porBorne.push(`${comp}.${borne}=${pot}`);
    }
  }
  porBorne.sort();
  return `${sinRedes(n, resto)}\n${porBorne.join(" ")}`;
}

/** Un clic al azar: pulsar, soltar o tocar una protección (como en pausa-azar). */
type Clic = { tipo: "pulsar" | "soltar"; comps: string[] } | { tipo: "tocar"; comp: string; toque: { disparo: boolean; polo: number } };

function clicAlAzar(r: () => number, n: Netlist, pulsadores: readonly string[]): Clic {
  const tocables = [...n.protecciones.map((p) => p.comp), ...n.protecciones.flatMap((p) => p.contactosTermico)];
  if (tocables.length > 0 && r() < 0.4) return { tipo: "tocar", comp: tocables[Math.floor(r() * tocables.length)]!, toque: { disparo: r() < 0.3, polo: Math.floor(r() * 3) } };
  return { tipo: r() < 0.6 ? "pulsar" : "soltar", comps: pulsadores.filter(() => r() < 0.5) };
}

const aplicar = (s: Simulacion, c: Clic): Simulacion => (c.tipo === "tocar" ? tocar(s, c.comp, c.toque) : c.tipo === "pulsar" ? pulsar(s, ...c.comps) : soltar(s, ...c.comps));

/** Los avisos por componente, sin la hoja del otro de R4 (las hojas unidas no la tienen). */
function porId(avisos: readonly Aviso[]): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const a of avisos) {
    const sinHoja = a.regla === "R4" ? { ...a, hoja: undefined } : a;
    let l = m.get(a.id);
    if (!l) m.set(a.id, (l = []));
    l.push(JSON.stringify(sinHoja));
  }
  return m;
}

describe("redes entre hojas al azar (I4b)", () => {
  it(`${CASOS} circuitos partidos en 2 a 4 hojas simulan como unidos por cables, y avisan como las hojas unidas`, () => {
    const r = azar(SEMILLA);
    const casos = { variasHojas: 0, copias: 0, noEntra: 0, cortoEntreHojas: 0, disparoEntreHojas: 0, r2Salvado: 0, r4EntreHojas: 0 };
    let diferencias = 0;
    for (let k = 0; k < CASOS; k++) {
      const [nombre, banderas] = LOTES[k % LOTES.length]!;
      const { hoja, pulsadores, tope } = generar(r, k, ...banderas);
      const n = 2 + Math.floor(r() * 3);
      const { doc, referencia, conAlgo } = partir(hoja, n, () => Math.floor(r() * n));
      const donde = (a: number) => `${nombre}, caso ${k} (${n} hojas), ${a < 0 ? "al entrar" : `acción ${a}`}`;
      if (conAlgo >= 2) casos.variasHojas++;
      if (referencia.componentes.some((c) => c.id.startsWith("x"))) casos.copias++;

      // Avisos: cada hoja con lo de las otras da lo mismo que las hojas unidas.
      const etiquetas = new EtiquetasDocumento(doc);
      const unidas = porId(validar(hojasUnidas(doc), undefined));
      const deHojas = porId(doc.hojas.flatMap((h) => validar(h, undefined, etiquetas.externas(h))));
      if ([...deHojas.values()].flat().some((t) => t.includes('"R4"'))) {
        const conHoja = doc.hojas.flatMap((h) => validar(h, ["R4"], etiquetas.externas(h))).some((a) => a.regla === "R4" && a.hoja !== undefined);
        if (conHoja) casos.r4EntreHojas++;
      }
      // R10 entre hojas no sale al azar (no hay Fase «L»): va en validacionesHojas.test.ts.
      const soloHoja = porId(doc.hojas.flatMap((h) => validar(h, ["R2"])));
      if ([...soloHoja.values()].flat().length > [...deHojas.values()].flat().filter((t) => t.includes('"R2"')).length) casos.r2Salvado++;
      expect(deHojas, donde(-1)).toEqual(unidas);

      // Simular: las hojas unidas contra la referencia unida por cables.
      const op = tope === undefined ? {} : { tope };
      const ea = entrarSimulacion(hojasUnidas(doc), op);
      const eb = entrarSimulacion(referencia, op);
      expect(ea.ok, donde(-1)).toBe(eb.ok);
      if (!ea.ok || !eb.ok) {
        casos.noEntra++;
        expect(!ea.ok && !eb.ok && ea.errores.map((x) => x.id), donde(-1)).toEqual(!ea.ok && !eb.ok && eb.errores.map((x) => x.id));
        continue;
      }
      let a = ea.sim;
      let b = eb.sim;
      const comparar = (i: number) => {
        const fa = foto(a);
        const fb = foto(b);
        const na = sinRedes(a.netlist, a.nuevos);
        const nb = sinRedes(b.netlist, b.nuevos);
        if (fa !== fb || na !== nb) diferencias++;
        expect(fa, donde(i)).toBe(fb);
        expect(na, donde(i)).toBe(nb);
        if (a.nuevos.some((v) => v.tipo === "corto") && conAlgo >= 2) casos.cortoEntreHojas++;
        if (a.nuevos.some((v) => v.tipo === "disparo" || v.tipo === "disparo_corto") && conAlgo >= 2) casos.disparoEntreHojas++;
      };
      comparar(-1);
      for (let i = 0; i < ACCIONES; i++) {
        const clic = clicAlAzar(r, a.netlist, pulsadores);
        a = aplicar(a, clic);
        b = aplicar(b, clic);
        comparar(i);
      }
    }
    expect(diferencias).toBe(0);
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `no cubre «${caso}»`).toBeGreaterThan(0);
    // Solo en la corrida larga (con la variable): el resumen para el cierre.
    if (entorno.BORNERA_CASOS_HOJAS !== undefined) (globalThis as { console?: { log(...x: unknown[]): void } }).console?.log(`hojas-azar: ${CASOS} casos, ${diferencias} diferencias`, casos);
  });
});
