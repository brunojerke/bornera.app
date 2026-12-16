// No regresión de T40 (ajuste 1 de Bruno): los 38 símbolos de antes de T40
// dan la misma netlist (redes, potenciales, polos, cargas, bobinas) y el mismo
// resultado del motor que en `5aeec6a`. Las instantáneas (una huella por
// circuito) se escribieron con `5aeec6a` y no se regeneran: solo cambian los tipos nuevos,
// que acá no entran. Se mira solo lo que ya existía: los campos que suma T40
// (`bornes`, `valvulas`, `posiciones`) quedan afuera. Lo que suma T43 (`motores`,
// `giros`, `faltas` y el aviso «Falta de fase»), también: los motores no cambian
// nada más (bobinas, contactos, cargas, potenciales ni los otros avisos).
//
// Entran el corpus `formato-v1/`, los `.brn` de referencia, un circuito con
// contactos y cargas en serie y 150 circuitos al azar (semilla 405) con los 38
// tipos, cada uno con pulsar y soltar de cada pulsador; además, los tres lotes
// de `motor-azar.test.ts` (semillas 30, 34 y 36), con sus mismas acciones.
//
// T45 (corto con disparo): con un corto detrás de una TM, un guardamotor o un
// fusible, ahora dispara y sigue (alcance aprobado). Las instantáneas se
// comparan con el motor sin disparo (`sinDisparo`: ninguna protección corta),
// que tiene que dar lo mismo que `5aeec6a`; y aparte se exige que, con disparo,
// cada circuito cambie solo a partir de un paso en que antes se detenía por corto.
//
// T49 (sistemas por fuente, D-6c-9 B; docs/plan-T49.md): de los 150 al azar
// cambian 5, con G o T (7, 69, 75, 89 y 144), y sus huellas se regeneraron:
// un fusible, un diferencial o contactos que juntan la salida de una G o de un
// trafo con la red unen sistemas (antes, corto; en el 144 el corto llega
// después, al juntar L1 y N); una conmutada y una lámpara entre la salida de un
// trafo y la red ya no encienden. El resto, igual que `5aeec6a`.
//
// T50 (salidas condicionadas, D-6c-7; docs/plan-T50.md): el secundario y la
// salida de la conmutada tienen tensión solo con su entrada. De los 150 al
// azar cambian 83, y sus huellas se regeneraron: todos tienen un trafo o una
// conmutada con etiqueta (84 los tienen; los sin ellos no cambian): 1, 2, 5–8,
// 11, 13, 14, 16, 17, 19–21, 23, 25–28, 30–34, 36, 38, 44, 47, 51, 53–55,
// 57–59, 63, 64, 66, 68–72, 75, 78, 87–89, 91, 94, 96, 99, 100, 103, 108, 109,
// 111, 114–122, 125, 128–132, 134, 135, 137–139, 141, 142, 144, 145, 147 y
// 150. El corpus, los .brn y los tres lotes no cambian.
//
// T51 (corriente, D-6c-2 A; docs/plan-T51.md): no cambia ninguno. Los 38 no
// tienen PNP ni motor de continua, y en ningún circuito una G lleva continua a
// la entrada de un mono o un variac (test del ajuste 2). Los arreglos nuevos
// de la netlist (`corrienteSistema`, `acepta`) no entran en la huella (ajuste 1).
// @ts-expect-error sin el paquete @types/node (como vite.config.js)
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { deserializar } from "../../src/core/io";
import type { Cable, Componente, Documento, Hoja } from "../../src/core/model/documento";
import { buscarSimbolo, type DefinicionSimbolo, type Primitiva } from "../../src/core/symbols";
import { enclavados, iniciar, pulsables, pulsar, soltar, type Simulacion } from "../../src/core/sim/motor";
import { armarNetlist, type Netlist } from "../../src/core/sim/netlist";
import { azar, generar as generarLote } from "../../src/core/sim/prueba-azar";
import { desempaquetar } from "../../src/ui/brn";

/** Los 38 tipos de `5aeec6a`, escritos a mano: los de T40 no entran. */
const TIPOS_38: readonly string[] = [
  "fuente.fase", "fuente.neutro", "pulsador.na", "pulsador.nc", "contactor.bobina", "contactor.auxiliar_na",
  "contactor.auxiliar_nc", "senalizacion.lampara", "fuente.trifasica", "contactor.principal", "fuente.trifasica_n",
  "fuente.tierra", "proteccion.termomagnetica_unipolar", "proteccion.termomagnetica_bipolar",
  "proteccion.termomagnetica_tripolar", "proteccion.termomagnetica_tetrapolar", "proteccion.diferencial_bipolar",
  "proteccion.diferencial_tetrapolar", "proteccion.guardamotor", "maniobra.seccionador", "proteccion.fusible_tripolar",
  "proteccion.termico", "motor.trifasico", "motor.estrella_triangulo", "mando.selector", "mando.seta", "mando.final_na",
  "mando.final_nc", "termico.contacto_nc", "termico.contacto_na", "proteccion.fusible", "senalizacion.bocina",
  "fuente.continua", "fuente.variable", "fuente.conmutada", "transformador.monofasico", "transformador.trifasico",
  "transformador.variac",
];

const CORPUS = new URL("./formato-v1/", import.meta.url);
const AQUI = new URL("./", import.meta.url);

async function abrir(url: URL): Promise<Documento> {
  const p = await desempaquetar(Uint8Array.from(readFileSync(url) as Uint8Array));
  if (!p.ok) throw new Error(`${url}: ${p.error}`);
  const r = deserializar(p.texto);
  if (!r.ok) throw new Error(`${url}: ${JSON.stringify(r.errores)}`);
  return r.documento;
}

/** La netlist con solo los campos de `5aeec6a`. */
function netlistVieja(n: Netlist) {
  return {
    redes: n.redes.map((r) => ({ bornes: r.bornes.map((b) => `${b.comp}:${b.borne}`), cables: r.cables, potenciales: r.potenciales })),
    potenciales: n.potenciales,
    enCorto: n.enCorto,
    contactos: n.contactos.map((c) => [c.comp, c.polo, c.etiqueta, c.na, c.accionamiento, c.a, c.b]),
    cargas: n.cargas.map((k) => [k.comp, k.etiqueta, k.tipo, k.a, k.b]),
    bobinas: n.bobinas,
  };
}

/** Los avisos que ya existían en `5aeec6a`: sin la falta de fase de T43. */
function avisosViejos(avisos: Simulacion["avisos"]) {
  return avisos.filter((a) => a.tipo !== "falta_fase");
}

/** El resultado del motor con solo los campos de `5aeec6a`. */
function fotoVieja(s: Simulacion) {
  return {
    pulsados: [...s.pulsados].sort(),
    tension: s.tension,
    conducen: s.conducen,
    encendidas: s.encendidas,
    potencialDeRed: s.potencialDeRed,
    detenida: s.detenida,
    nuevos: avisosViejos(s.nuevos),
  };
}

/** La netlist con las protecciones que no cortan (T45: `corta` sale del tipo): el motor de antes, que con un corto se detiene. */
function sinDisparo(n: Netlist): Netlist {
  return { ...n, protecciones: n.protecciones.map((p) => ({ ...p, tipo: "" })) };
}

/** Entra, y pulsa (y suelta, si no es enclavado) cada pulsador en orden; un enclavado se libera al final. Sin `disparo`, como antes de T45. */
function correr(h: Hoja, disparo = false) {
  const n = armarNetlist(h);
  let s = iniciar(disparo ? n : sinDisparo(n));
  const fotos = [fotoVieja(s)];
  const encl = enclavados(n);
  const lista = [...pulsables(n)].sort();
  for (const p of lista) {
    s = pulsar(s, p);
    fotos.push(fotoVieja(s));
    if (!encl.has(p)) {
      s = soltar(s, p);
      fotos.push(fotoVieja(s));
    }
  }
  const quedan = lista.filter((p) => encl.has(p));
  if (quedan.length > 0) {
    s = soltar(s, ...quedan);
    fotos.push(fotoVieja(s));
  }
  return { netlist: netlistVieja(n), fotos, avisos: avisosViejos(s.avisos) };
}

const ETIQUETAS = ["K1", "K1", "K2", "S1", "S2", "H1", "Q1", "F1", "M1", "G1", "T1", ""];

/** Un circuito al azar con los 38 tipos: L1 y N fijos, de 4 a 12 más, bornes a nodos al azar. */
function generar(r: () => number, i: number): Hoja {
  const elegir = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const componentes: Componente[] = [];
  const poner = (tipo: string, etiqueta: string) => {
    componentes.push({ id: `c${componentes.length + 1}`, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
  };
  poner("fuente.fase", "L1");
  poner("fuente.neutro", "N");
  const cuantos = 4 + Math.floor(r() * 9);
  for (let k = 0; k < cuantos; k++) {
    const tipo = elegir(TIPOS_38);
    poner(tipo, tipo === "fuente.fase" ? elegir(["L1", "L2", ""]) : tipo === "fuente.neutro" ? "N" : elegir(ETIQUETAS));
  }
  const nodos: { comp: string; borne: string }[][] = Array.from({ length: 3 + Math.floor(r() * 5) }, () => []);
  const libres = nodos.length;
  for (const c of componentes) {
    const def = buscarSimbolo(c.tipo)!;
    for (const b of def.bornes) {
      if (r() >= 0.85) continue;
      // Un borne que da potencial (fuente o salida propia), salvo L1 y N, suele ir a un nodo propio: si
      // no, casi todo es corto en reposo.
      const da = (def.elemento === "fuente" || def.salida?.[b.nombre] !== undefined) && !(c.id === "c1" || c.id === "c2");
      if (da) {
        nodos.push([{ comp: c.id, borne: b.nombre }]);
        continue;
      }
      // Cadenas L1 → contacto → nodo libre → carga → N: el primer borne de un contacto suele ir a L1 y el
      // último de una bobina o carga, a N.
      const j = def.bornes.indexOf(b);
      const contacto = def.elemento === "contacto_na" || def.elemento === "contacto_nc" || def.elemento === "proteccion";
      const carga = def.elemento === "bobina" || def.elemento === "carga";
      const fijo =
        (c.tipo === "fuente.fase" && c.etiqueta === "L1") || (contacto && j === 0 && r() < 0.5) ? 0 : c.tipo === "fuente.neutro" || (carga && j === def.bornes.length - 1) ? 1 : -1;
      // Fuera de L1 y N, los nodos 0 y 1 salen poco: si no, casi todo es corto en reposo.
      const x = r();
      const otro = x < 0.15 ? nodos[Math.floor(r() * 2)]! : x < 0.25 ? elegir(nodos) : nodos[2 + Math.floor(r() * (libres - 2))]!;
      (fijo >= 0 && r() < 0.8 ? nodos[fijo]! : otro).push({ comp: c.id, borne: b.nombre });
    }
  }
  const cables: Cable[] = [];
  for (const nodo of nodos) {
    for (let k = 1; k < nodo.length; k++) {
      cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", ...nodo[k - 1]! }, hasta: { tipo: "borne", ...nodo[k]! }, codos: [] });
    }
  }
  return { nombre: `Azar ${i}`, componentes, cables };
}

/** L1 → S1 (NA) → H1 → H2 → N, y K1 por un NA de S2 con su auxiliar NC en serie con la bocina: cargas en serie. */
function enSerie(): Hoja {
  const c = (id: string, tipo: string, etiqueta: string): Componente => ({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
  const w = (id: string, a: [string, string], b: [string, string]): Cable => ({ id, desde: { tipo: "borne", comp: a[0], borne: a[1] }, hasta: { tipo: "borne", comp: b[0], borne: b[1] }, codos: [] });
  return {
    nombre: "En serie",
    componentes: [
      c("f", "fuente.fase", "L1"), c("n", "fuente.neutro", "N"), c("s1", "pulsador.na", "S1"), c("h1", "senalizacion.lampara", "H1"),
      c("h2", "senalizacion.lampara", "H2"), c("s2", "pulsador.na", "S2"), c("k1", "contactor.bobina", "K1"),
      c("nc", "contactor.auxiliar_nc", "K1"), c("hb", "senalizacion.bocina", "H3"), c("q", "proteccion.fusible", "F1"),
    ],
    cables: [
      w("w1", ["f", "L"], ["s1", "13"]), w("w2", ["s1", "14"], ["h1", "X1"]), w("w3", ["h1", "X2"], ["h2", "X1"]), w("w4", ["h2", "X2"], ["n", "N"]),
      w("w5", ["f", "L"], ["s2", "13"]), w("w6", ["s2", "14"], ["k1", "A1"]), w("w7", ["k1", "A2"], ["n", "N"]),
      w("w8", ["f", "L"], ["nc", "21"]), w("w9", ["nc", "22"], ["hb", "X1"]), w("w10", ["hb", "X2"], ["q", "1"]), w("w11", ["q", "2"], ["h2", "X1"]),
    ],
  };
}

/** Un lote de `motor-azar.test.ts`, con las mismas acciones al azar: 200 circuitos, 10 acciones. Sin `disparo`, como antes de T45. */
function lote(semilla: number, conPolos: boolean, conMando: boolean, disparo = false) {
  const r = azar(semilla);
  const salida = [];
  for (let n = 0; n < 200; n++) {
    const { hoja, pulsadores, tope } = generarLote(r, n, conPolos, conMando);
    const netlist = armarNetlist(hoja);
    let s = iniciar(disparo ? netlist : sinDisparo(netlist), tope === undefined ? {} : { tope });
    const fotos = [fotoVieja(s)];
    for (let a = 0; a < 10; a++) {
      const cuales = pulsadores.filter(() => r() < 0.5);
      s = r() < 0.6 ? pulsar(s, ...cuales) : soltar(s, ...cuales);
      fotos.push(fotoVieja(s));
    }
    salida.push({ netlist: netlistVieja(netlist), fotos, avisos: avisosViejos(s.avisos) });
  }
  return salida;
}

/** FNV-1a de 32 bits con la base `h`: dos seguidos dan 64 bits, de sobra para notar una diferencia. */
function fnv(texto: string, h: number): string {
  for (let i = 0; i < texto.length; i++) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193) >>> 0;
  return h.toString(16).padStart(8, "0");
}

/**
 * Una línea por circuito con la huella de su resultado (netlist y fotos): la
 * instantánea queda chica y una diferencia dice qué circuito cambió (para
 * verlo entero, correr el mismo circuito en `5aeec6a`).
 */
function lineas(xs: readonly unknown[]): string {
  return xs
    .map((x, i) => {
      const t = JSON.stringify(x);
      return `${i} ${fnv(t, 0x811c9dc5)}${fnv(t, 0x050c5d1f)}\n`;
    })
    .join("");
}

describe("no regresión de T40: los 38 símbolos de antes, como en 5aeec6a", () => {
  it("corpus y .brn de referencia", async () => {
    const nombres = [
      ...(readdirSync(CORPUS) as string[]).sort().map((n) => [`formato-v1/${n}`, new URL(n, CORPUS)] as const),
      ...(readdirSync(AQUI) as string[]).filter((n) => n.endsWith(".brn")).sort().map((n) => [n, new URL(n, AQUI)] as const),
    ];
    const salida: string[] = [];
    // Un .brn con tipos de T40 o posteriores no existía en `5aeec6a`: queda afuera (C1 suma biblioteca2.brn).
    // Un tipo desconocido (`simbolo-desconocido.brn.json`) sí entra: es del corpus.
    const nuevo = (tipo: string) => buscarSimbolo(tipo) !== undefined && !TIPOS_38.includes(tipo);
    // Un .brn de referencia posterior a `5aeec6a` con los tipos de antes, tampoco (T45: la inversión sin enclavamiento).
    const posteriores = new Set(["inversion-corto.brn"]);
    const afuera: string[] = [];
    for (const [nombre, url] of nombres) {
      const doc = await abrir(url);
      if (posteriores.has(nombre) || doc.hojas.some((h) => h.componentes.some((c) => nuevo(c.tipo)))) {
        afuera.push(nombre);
        continue;
      }
      salida.push(`${nombre}\n${lineas(doc.hojas.map((h) => correr(h)))}`);
    }
    // T46: inversion-fases.brn lleva los relés (tipos nuevos): afuera por `nuevo`. C1 de 6c: sistemas.brn, también.
    // C1 de Temporizadores: temporizadores.brn (KT y motor de 6), también.
    expect(afuera).toEqual(["biblioteca2.brn", "inversion-corto.brn", "inversion-fases.brn", "sistemas.brn", "temporizadores.brn"]);
    await expect(salida.join("")).toMatchFileSnapshot("./__snapshots__/no-regresion-T40-corpus.txt");
  });

  it("contactos y cargas en serie, y 150 circuitos al azar con los 38 tipos (semilla 405)", async () => {
    const r = azar(405);
    const salida = [correr(enSerie()), ...Array.from({ length: 150 }, (_, i) => correr(generar(r, i)))];
    expect(salida[0]!.avisos.some((a) => a.tipo === "serie")).toBe(true);
    await expect(lineas(salida)).toMatchFileSnapshot("./__snapshots__/no-regresion-T40-azar.txt");
  });

  it.each([
    [30, false, false],
    [34, true, false],
    [36, true, true],
  ])("lote de motor-azar con semilla %i", async (semilla, conPolos, conMando) => {
    await expect(lineas(lote(semilla, conPolos, conMando))).toMatchFileSnapshot(`./__snapshots__/no-regresion-T40-lote${semilla}.txt`);
  });
});

describe("no regresión de T40: la huella y los campos nuevos (ajuste 1 de T51)", () => {
  it("arreglos nuevos de la netlist, aparte o dentro de cada carga, no cambian la huella", () => {
    const r = azar(405);
    const hojas = [enSerie(), ...Array.from({ length: 150 }, (_, i) => generar(r, i))];
    for (const h of hojas) {
      const n = armarNetlist(h);
      const conMas = { ...n, corrienteSistema: n.sistemas.map(() => 2), acepta: n.cargas.map(() => 3), cargas: n.cargas.map((k) => ({ ...k, acepta: 3 })) } as Netlist;
      expect(lineas([netlistVieja(conMas)])).toBe(lineas([netlistVieja(n)]));
    }
  });

  it("ajuste 2 de T51: no cambia ninguno. Sin PNP ni M de continua (no están en los 38); ningún mono o variac recibe continua", () => {
    const r = azar(405);
    const hojas = [enSerie(), ...Array.from({ length: 150 }, (_, i) => generar(r, i))];
    const restringidas = new Set(["sensor.inductivo", "sensor.capacitivo", "sensor.fotoelectrico", "motor.continua"]);
    expect(TIPOS_38.filter((t) => restringidas.has(t))).toEqual([]);
    const conAviso: number[] = [];
    let monoConG = 0;
    hojas.forEach((h, i) => {
      const tipos = new Set(h.componentes.filter((c) => c.etiqueta !== "").map((c) => c.tipo));
      if ((tipos.has("transformador.monofasico") || tipos.has("transformador.variac")) && ["fuente.continua", "fuente.variable", "fuente.conmutada"].some((t) => tipos.has(t))) monoConG++;
      const n = armarNetlist(h);
      let s = iniciar(sinDisparo(n));
      const todos = [...s.avisos];
      for (const p of [...pulsables(n)].sort()) {
        s = pulsar(s, p);
        todos.push(...s.nuevos);
        s = soltar(s, p);
        todos.push(...s.nuevos);
      }
      if (todos.some((a) => a.tipo === "corriente")) conAviso.push(i);
    });
    expect(conAviso).toEqual([]);
    // Hay circuitos con un mono o variac y una G con etiqueta: ninguno lleva la G a la entrada.
    expect(monoConG).toBeGreaterThan(0);
  });
});

describe("no regresión de T40 con el corto con disparo (T45)", () => {
  it("con disparo, cada circuito cambia solo desde un paso en que antes se detenía por corto", () => {
    const r = azar(405);
    const hojas = [enSerie(), ...Array.from({ length: 150 }, (_, i) => generar(r, i))];
    const pares = [
      ...hojas.map((h) => [correr(h), correr(h, true)] as const),
      ...([30, 34, 36] as const).flatMap((semilla) => {
        const [conPolos, conMando] = [semilla !== 30, semilla === 36];
        const antes = lote(semilla, conPolos, conMando);
        const ahora = lote(semilla, conPolos, conMando, true);
        return antes.map((a, i) => [a, ahora[i]!] as const);
      }),
    ];
    let cambian = 0;
    for (const [i, [antes, ahora]] of pares.entries()) {
      expect(ahora.netlist, `circuito ${i}: la netlist`).toEqual(antes.netlist);
      const k = antes.fotos.findIndex((f, j) => JSON.stringify(f) !== JSON.stringify(ahora.fotos[j]));
      if (k < 0) continue;
      cambian++;
      expect(antes.fotos[k]!.detenida?.tipo, `circuito ${i}, paso ${k}: cambia sin un corto antes`).toBe("corto");
    }
    // Los hay: los lotes tienen cortos detrás de protecciones.
    expect(cambian).toBeGreaterThan(0);
  });
});

/**
 * El dibujo sin el botón «T» de T44 (D-6b-9): sin su cuadro (`zonaDisparo`) ni
 * su texto, y con la línea del bloque al toroide entera otra vez, como en
 * `5aeec6a`. Así la instantánea no se regenera y se ve que T44 solo sumó eso.
 */
function sinBotonT(ps: readonly Primitiva[], z: NonNullable<DefinicionSimbolo["zonaDisparo"]>): Primitiva[] {
  const cx = z.x + z.ancho / 2;
  const salida = ps.filter((p) => !(p.forma === "rectangulo" && p.x === z.x && p.y === z.y && p.ancho === z.ancho && p.alto === z.alto) && !(p.forma === "texto" && p.texto === "T"));
  const i = salida.findIndex((p) => p.forma === "linea" && p.x1 === cx && p.x2 === cx && p.y2 === z.y);
  const j = salida.findIndex((p) => p.forma === "linea" && p.x1 === cx && p.x2 === cx && p.y1 === z.y + z.alto);
  const [a, b] = [salida[i], salida[j]];
  if (a?.forma !== "linea" || b?.forma !== "linea") throw new Error("Sin la línea del botón «T»");
  salida[i] = { forma: "linea", x1: cx, y1: a.y1, x2: cx, y2: b.y2 };
  salida.splice(j, 1);
  return salida;
}

// Ajuste 3 de Bruno: `diferencial()` suma el 3P sin N; el 2P y el 4P de antes dibujan igual (mismas
// primitivas en reposo y accionado, mismos bornes, polos y caja), con la instantánea de `5aeec6a`.
// T44 suma el botón «T» (D-6b-9): se compara sin él (`sinBotonT`).
describe("no regresión de T40: diferenciales 2P y 4P", () => {
  it.each(["proteccion.diferencial_bipolar", "proteccion.diferencial_tetrapolar"])("%s", async (tipo) => {
    const d = buscarSimbolo(tipo)!;
    const z = d.zonaDisparo!;
    const dibujo = {
      tamano: d.tamano,
      primitivas: sinBotonT(d.primitivas, z),
      primitivasAccionado: sinBotonT(d.primitivasAccionado!, z),
      bornes: d.bornes,
      polos: d.polos,
      ladoNombresBornes: d.ladoNombresBornes,
      prefijoEtiqueta: d.prefijoEtiqueta,
    };
    await expect(`${JSON.stringify(dibujo, null, 1)}\n`).toMatchFileSnapshot(`./__snapshots__/no-regresion-T40-${tipo}.json`);
  });
});
