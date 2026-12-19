// Formato 2 (T61, docs/plan-T61.md): dibujos, plano y datos del rótulo en el
// .brn. La versión más baja que alcanza, lectura estricta, y la condición de
// D-T61-2 A: todo lo que escribe Bornera lo acepta Bornera (al azar).
import { describe, expect, it } from "vitest";
import { Borrar, cablear, colocar, Mover } from "../model/comandos";
import {
  LARGO_MAXIMO_DIBUJO_TEXTO,
  LINEAS_MAXIMAS_TEXTO,
  problemasDibujo,
  problemasPlano,
  type Dibujo,
  type Plano,
} from "../model/dibujos";
import { crearDocumento, generarId, RANGO_GRILLA, VERSION_FORMATO, versionParaGuardar, type Documento } from "../model/documento";
import { azar } from "../sim/prueba-azar";
import { deserializar, serializar, serializarPorLineas, serializarPorPartes, type ProblemaArchivo } from ".";
import { dibujarAlAzar, dibujoAlAzar, planoAlAzar, sinVacios } from "./prueba-dibujos";
import { datos, docCables, documentosDePrueba, meta } from "./prueba-documentos";

const linea = (cambios: object = {}): Dibujo => ({ id: "d1", tipo: "linea", x1: 0, y1: 0, x2: 10, y2: 3, trazo: "continuo", ...cambios }) as Dibujo;
const rectangulo = (cambios: object = {}): Dibujo => ({ id: "d1", tipo: "rectangulo", x: -4, y: 2, ancho: 20, alto: 8, trazo: "rayas", ...cambios }) as Dibujo;
const texto = (cambios: object = {}): Dibujo => ({ id: "d1", tipo: "texto", x: 1, y: 2, texto: "Tablero 1", tamano: "medio", ...cambios }) as Dibujo;
const A4: Plano = { tamano: "a4", orientacion: "horizontal", x: -5, y: -7 };

/** `docCables` con esos dibujos en la primera hoja (los ids, como vienen). */
function conDibujos(...dibujos: Dibujo[]): Documento {
  const doc = docCables();
  doc.contadores["d"] = 100;
  doc.hojas[0]!.dibujos = dibujos;
  return doc;
}

/** Lo que escriben los tres escritores; el de líneas, con sus saltos. */
const escrituras = (doc: Documento): [string, string][] => [
  ["serializar", serializar(doc)],
  ["serializarPorPartes", [...serializarPorPartes(doc)].join("")],
  ["serializarPorLineas", serializarPorLineas(doc)],
];

const version = (t: string): unknown => (JSON.parse(t) as { version: unknown }).version;

function errores(t: string): ProblemaArchivo[] {
  const r = deserializar(t);
  if (r.ok) throw new Error("abrió y tenía que rechazarse");
  return r.errores;
}

// ── La versión que se escribe ──────────────────────────────────────────────

describe("se guarda con la versión más baja que alcanza (D-DD-7 C)", () => {
  it("sin nada nuevo: 1, y el texto no tiene ninguna clave del formato 2", () => {
    for (const [nombre, doc] of documentosDePrueba()) {
      expect(doc.version, nombre).toBe(VERSION_FORMATO);
      expect(versionParaGuardar(doc), nombre).toBe(1);
      for (const [quien, t] of escrituras(doc)) {
        expect(version(t), `${nombre}, ${quien}`).toBe(1);
        expect(t, `${nombre}, ${quien}`).not.toMatch(/"(plano|dibujos|cliente|numero|revision)":/);
      }
    }
  });

  const PONER: [string, (d: Documento) => void][] = [
    ["una línea", (d: Documento) => void (d.hojas[0]!.dibujos = [linea()])],
    ["un plano", (d: Documento) => void (d.hojas[0]!.plano = { ...A4 })],
    ["revisión", (d: Documento) => void (d.meta.revision = "A")],
    ["número de plano", (d: Documento) => void (d.meta.numero = "EL-01")],
    ["cliente", (d: Documento) => void (d.meta.cliente = "Escuela Técnica 1")],
  ];
  it.each(PONER)("con %s: 2 en los tres escritores", (_nombre, poner) => {
    const doc = docCables();
    doc.contadores["d"] = 2;
    poner(doc);
    expect(versionParaGuardar(doc)).toBe(2);
    for (const [quien, t] of escrituras(doc)) {
      expect(version(t), quien).toBe(2);
      expect(deserializar(t), quien).toEqual({ ok: true, documento: doc, avisos: [] });
    }
  });

  it("solo en la última de tres hojas: 2", () => {
    const doc = docCables();
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] }, { nombre: "Hoja 3", componentes: [], cables: [], plano: { ...A4 } });
    expect(versionParaGuardar(doc)).toBe(2);
    expect(deserializar(serializar(doc))).toEqual({ ok: true, documento: doc, avisos: [] });
  });

  it("revisión, número y cliente vacíos cuentan como ausentes: el mismo texto, en 1", () => {
    const doc = docCables();
    const antes = escrituras(doc);
    Object.assign(doc.meta, { revision: "", numero: "", cliente: "" });
    expect(escrituras(doc)).toEqual(antes);
  });

  it("plano null cuenta como ausente: el mismo texto, en 1", () => {
    const doc = docCables();
    const antes = escrituras(doc);
    doc.hojas[0]!.plano = null;
    expect(escrituras(doc)).toEqual(antes);
  });

  it("un v2 vaciado vuelve a guardarse en 1; solo queda su contador, que no baja", () => {
    const original = docCables();
    const doc = docCables();
    doc.meta.revision = "B";
    doc.hojas[0]!.plano = { ...A4 };
    doc.hojas[0]!.dibujos = [linea({ id: generarId(doc, "d") }), texto({ id: generarId(doc, "d") })];
    const r = deserializar(serializar(doc));
    if (!r.ok) throw new Error("no abre");
    r.documento.meta.revision = "";
    r.documento.hojas[0]!.plano = null;
    r.documento.hojas[0]!.dibujos!.length = 0;
    original.contadores["d"] = 3;
    const t = serializar(r.documento);
    expect(version(t)).toBe(1);
    expect(t).toBe(serializar(original));
    expect(deserializar(t)).toEqual({ ok: true, documento: original, avisos: [] });
  });

  it("un archivo v2 escrito a mano con todo vacío abre sin aviso y se guarda en 1", () => {
    const j = JSON.parse(serializar(conDibujos(linea()))) as { hojas: { dibujos: unknown[] }[] };
    j.hojas[0]!.dibujos = [];
    const r = deserializar(JSON.stringify(j));
    expect(r.ok && r.avisos).toEqual([]);
    expect(r.ok && Object.keys(r.documento.hojas[0]!)).toEqual(["nombre", "componentes", "cables"]);
    expect(r.ok && version(serializar(r.documento))).toBe(1);
  });
});

describe("un documento que nunca tuvo dibujos no escribe contadores.d (ajuste 5)", () => {
  it("armado, movido y borrado con comandos", () => {
    const doc = crearDocumento(meta);
    const a = colocar(doc, datos("pulsador.na", 0, 0));
    a.aplicar(doc);
    cablear(doc, { desde: { tipo: "borne", comp: a.id, borne: "13" }, hasta: { tipo: "libre", x: 0, y: -6 }, codos: [] }).aplicar(doc);
    new Mover([a.id], 5, 0).aplicar(doc);
    const b = colocar(doc, datos("contactor.bobina", 20, 0));
    b.aplicar(doc);
    new Borrar([b.id]).aplicar(doc);
    expect(Object.keys(doc.contadores).sort()).toEqual(["c", "w"]);
    const r = deserializar(serializar(doc));
    expect(r.ok && Object.keys(r.documento.contadores).sort()).toEqual(["c", "w"]);
  });

  it("los documentos de prueba, abiertos y vueltos a guardar", () => {
    for (const [nombre, doc] of documentosDePrueba()) {
      const r = deserializar(serializar(doc));
      if (!r.ok) throw new Error(`${nombre}: no abre`);
      for (const [quien, t] of escrituras(r.documento)) expect(t, `${nombre}, ${quien}`).not.toContain('"d":');
    }
  });
});

// ── Forma canónica de la 2 ─────────────────────────────────────────────────

describe("forma canónica del formato 2", () => {
  function ejemplo(): Documento {
    const doc = crearDocumento({ titulo: "T", autor: "", fecha: "2026-12-19" });
    doc.meta.revision = "A";
    doc.contadores["d"] = 4;
    doc.hojas[0]!.dibujos = [linea(), rectangulo({ id: "d2" }), texto({ id: "d3", texto: "a\nb" })];
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [], plano: { ...A4 } });
    return doc;
  }

  it("siempre van todas las claves nuevas, también vacías (D-T61-1 A), al final y en orden fijo", () => {
    expect(serializar(ejemplo())).toBe(
      '{"formato":"bornera","version":2,"meta":{"titulo":"T","autor":"","fecha":"2026-12-19","cliente":"","numero":"","revision":"A"},"contadores":{"d":4},"hojas":[' +
        '{"nombre":"Hoja 1","componentes":[],"cables":[],"plano":null,"dibujos":[' +
        '{"id":"d1","tipo":"linea","x1":0,"y1":0,"x2":10,"y2":3,"trazo":"continuo"},' +
        '{"id":"d2","tipo":"rectangulo","x":-4,"y":2,"ancho":20,"alto":8,"trazo":"rayas"},' +
        '{"id":"d3","tipo":"texto","x":1,"y":2,"texto":"a\\nb","tamano":"medio"}]},' +
        '{"nombre":"Hoja 2","componentes":[],"cables":[],"plano":{"tamano":"a4","orientacion":"horizontal","x":-5,"y":-7},"dibujos":[]}]}',
    );
  });

  it("por líneas: el plano en una línea y un dibujo por línea", () => {
    expect(serializarPorLineas(ejemplo())).toBe(
      [
        '{"formato":"bornera","version":2,',
        '"meta":{"titulo":"T","autor":"","fecha":"2026-12-19","cliente":"","numero":"","revision":"A"},',
        '"contadores":{"d":4},',
        '"hojas":[',
        '{"nombre":"Hoja 1",',
        '"componentes":[],',
        '"cables":[],',
        '"plano":null,',
        '"dibujos":[',
        '{"id":"d1","tipo":"linea","x1":0,"y1":0,"x2":10,"y2":3,"trazo":"continuo"},',
        '{"id":"d2","tipo":"rectangulo","x":-4,"y":2,"ancho":20,"alto":8,"trazo":"rayas"},',
        '{"id":"d3","tipo":"texto","x":1,"y":2,"texto":"a\\nb","tamano":"medio"}',
        "]},",
        '{"nombre":"Hoja 2",',
        '"componentes":[],',
        '"cables":[],',
        '"plano":{"tamano":"a4","orientacion":"horizontal","x":-5,"y":-7},',
        '"dibujos":[]}',
        "]}",
        "",
      ].join("\n"),
    );
  });

  it("no depende de la versión ni del orden de las claves en memoria", () => {
    const doc = ejemplo();
    const t = serializar(doc);
    doc.version = 1;
    doc.hojas[0] = { dibujos: doc.hojas[0]!.dibujos!, cables: [], componentes: [], nombre: "Hoja 1" };
    expect(serializar(doc)).toBe(t);
  });

  it("ninguna clave ni tipo lleva ñ ni tildes", () => {
    const claves = [...serializar(ejemplo()).matchAll(/"([^"]+)":/g)].map((m) => m[1]!);
    expect(claves.filter((k) => !/^[a-z0-9_]+$/.test(k))).toEqual([]);
  });
});

// ── Lectura estricta ───────────────────────────────────────────────────────

describe("lo inválido no abre y dice qué falló", () => {
  const D = "hojas[0].dibujos[0]";
  /** Los errores de un v2 con ese dibujo, escrito tal cual. */
  const de = (d: unknown) => errores(serializar(conDibujos(linea())).replace(/"dibujos":\[.*?\]/, `"dibujos":[${JSON.stringify(d)}]`));
  const sin = (d: Dibujo, clave: string) => Object.fromEntries(Object.entries(d).filter(([k]) => k !== clave));
  const ENTERO = "tiene que ser un número entero (es ";
  const LADO = "tiene que ser un entero mayor que 0 (es ";
  const FUERA = `está fuera de la grilla: tiene que estar entre -${RANGO_GRILLA} y ${RANGO_GRILLA} (es `;

  const casos: [string, unknown, string, string][] = [
    ["tipo desconocido", { ...linea(), tipo: "circulo" }, `${D}.tipo`, 'tiene que ser "linea", "rectangulo" o "texto" (es "circulo")'],
    ["sin tipo", sin(linea(), "tipo"), `${D}.tipo`, "falta"],
    ["no es un objeto", 7, D, "tiene que ser un objeto (es 7)"],
    ["clave de más", linea({ color: "rojo" }), `${D}.color`, "sobra: Bornera no conoce esta clave"],
    ["clave de otro tipo", rectangulo({ x1: 0 }), `${D}.x1`, "sobra: Bornera no conoce esta clave"],
    ["falta una clave", sin(linea(), "trazo"), `${D}.trazo`, "falta"],
    ["falta una coordenada: un solo error", sin(linea(), "x2"), `${D}.x2`, "falta"],
    ["línea con decimales", linea({ x1: 4.5 }), `${D}.x1`, `${ENTERO}4.5)`],
    ["línea con un texto por coordenada", linea({ y2: "3" }), `${D}.y2`, `${ENTERO}"3")`],
    ["línea fuera de la grilla", linea({ y2: RANGO_GRILLA + 1 }), `${D}.y2`, `${FUERA}10001)`],
    ["línea sin largo", linea({ x2: 0, y2: 0 }), D, "la línea no tiene largo: sus dos puntas están en el mismo punto"],
    ["trazo desconocido", linea({ trazo: "puntos" }), `${D}.trazo`, 'tiene que ser "continuo" o "rayas" (es "puntos")'],
    ["rectángulo con decimales", rectangulo({ y: -0.5 }), `${D}.y`, `${ENTERO}-0.5)`],
    ["rectángulo fuera de la grilla", rectangulo({ x: -RANGO_GRILLA - 1 }), `${D}.x`, `${FUERA}-10001)`],
    ["ancho 0", rectangulo({ ancho: 0 }), `${D}.ancho`, `${LADO}0)`],
    ["alto negativo", rectangulo({ alto: -3 }), `${D}.alto`, `${LADO}-3)`],
    ["ancho con decimales", rectangulo({ ancho: 2.5 }), `${D}.ancho`, `${LADO}2.5)`],
    ["la esquina opuesta se sale", rectangulo({ x: 9_990, ancho: 11 }), `${D}.ancho`, "se sale de la grilla: la esquina opuesta no puede pasar de 10000"],
    ["trazo de rectángulo desconocido", rectangulo({ trazo: null }), `${D}.trazo`, 'tiene que ser "continuo" o "rayas" (es null)'],
    ["texto fuera de la grilla", texto({ x: RANGO_GRILLA + 1 }), `${D}.x`, `${FUERA}10001)`],
    ["texto vacío", texto({ texto: "" }), `${D}.texto`, "no puede estar en blanco"],
    ["texto de espacios y saltos", texto({ texto: " \n\t " }), `${D}.texto`, "no puede estar en blanco"],
    ["texto que no es texto", texto({ texto: 12 }), `${D}.texto`, "tiene que ser un texto (es 12)"],
    ["texto con \\r\\n", texto({ texto: "a\r\nb" }), `${D}.texto`, "tiene un retorno de carro (\\r): los saltos de línea van solo con \\n"],
    ["11 líneas", texto({ texto: Array(11).fill("a").join("\n") }), `${D}.texto`, "puede tener hasta 10 líneas (tiene 11)"],
    ["201 caracteres", texto({ texto: "a".repeat(201) }), `${D}.texto`, "puede tener hasta 200 caracteres, con los saltos de línea (tiene 201)"],
    ["201 contando los saltos", texto({ texto: `${"a".repeat(100)}\n${"b".repeat(100)}` }), `${D}.texto`, "puede tener hasta 200 caracteres, con los saltos de línea (tiene 201)"],
    ["tamaño desconocido", texto({ tamano: "enorme" }), `${D}.tamano`, 'tiene que ser "chico", "medio" o "grande" (es "enorme")'],
    ["id vacío", linea({ id: "" }), `${D}.id`, "no puede estar vacío"],
    ["id de un componente", linea({ id: "c1" }), `${D}.id`, 'el id "c1" está repetido (ya está en hojas[0].componentes[0].id)'],
    ["id adelante del contador", linea({ id: "d100" }), `${D}.id`, '"d100" pide que contadores.d sea mayor que 100 (es 100)'],
  ];

  it.each(casos)("%s", (_nombre, d, donde, mensaje) => {
    expect(de(d)).toEqual([{ donde, mensaje }]);
  });

  it("en los topes, abre: 10 líneas, 200 caracteres con los saltos, y los bordes de la grilla", () => {
    const diez = Array(LINEAS_MAXIMAS_TEXTO).fill("a").join("\n");
    const doscientos = `${"a".repeat(100)}\n${"b".repeat(99)}`;
    expect(doscientos).toHaveLength(LARGO_MAXIMO_DIBUJO_TEXTO);
    const doc = conDibujos(
      texto({ texto: diez }),
      texto({ id: "d2", texto: doscientos }),
      linea({ id: "d3", x1: -RANGO_GRILLA, y1: -RANGO_GRILLA, x2: RANGO_GRILLA, y2: RANGO_GRILLA }),
      rectangulo({ id: "d4", x: -RANGO_GRILLA, y: RANGO_GRILLA - 1, ancho: 2 * RANGO_GRILLA, alto: 1 }),
    );
    for (const [quien, t] of escrituras(doc)) expect(deserializar(t), quien).toEqual({ ok: true, documento: doc, avisos: [] });
  });

  it("los ids son únicos también entre hojas", () => {
    const doc = conDibujos(linea());
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [], dibujos: [texto()] });
    expect(errores(serializar(doc))).toEqual([{ donde: "hojas[1].dibujos[0].id", mensaje: 'el id "d1" está repetido (ya está en hojas[0].dibujos[0].id)' }]);
  });

  it("junta los errores de varios dibujos, cada uno con su ruta", () => {
    const doc = conDibujos(linea({ trazo: "x" }), linea({ id: "d2" }), rectangulo({ id: "d3", ancho: 0, alto: 0 }));
    expect(errores(serializar(doc)).map((e) => e.donde)).toEqual(["hojas[0].dibujos[0].trazo", "hojas[0].dibujos[2].ancho", "hojas[0].dibujos[2].alto"]);
  });

  describe("plano y datos del rótulo", () => {
    const P = "hojas[0].plano";
    /** Los errores de un v2 con un plano A4, cambiado sobre su JSON. */
    const cambiado = (f: (d: { meta: Record<string, unknown>; hojas: Record<string, unknown>[] }) => void) => {
      const doc = docCables();
      doc.hojas[0]!.plano = { ...A4 };
      const j = JSON.parse(serializar(doc)) as Parameters<typeof f>[0];
      f(j);
      return errores(JSON.stringify(j));
    };
    it.each([
      ["papel desconocido", { ...A4, tamano: "a2" }, `${P}.tamano`, 'tiene que ser "a4" o "a3" (es "a2")'],
      ["orientación desconocida", { ...A4, orientacion: "diagonal" }, `${P}.orientacion`, 'tiene que ser "horizontal" o "vertical" (es "diagonal")'],
      ["esquina con decimales", { ...A4, x: 1.5 }, `${P}.x`, `${ENTERO}1.5)`],
      ["esquina fuera de la grilla", { ...A4, y: RANGO_GRILLA + 1 }, `${P}.y`, `${FUERA}10001)`],
      ["clave de más", { ...A4, zonas: true }, `${P}.zonas`, "sobra: Bornera no conoce esta clave"],
      ["no es un objeto", "a4", P, 'tiene que ser null o un objeto (es "a4")'],
    ] as const)("%s", (_nombre, plano, donde, mensaje) => {
      expect(cambiado((d) => (d.hojas[0]!["plano"] = plano))).toEqual([{ donde, mensaje }]);
    });

    it("en un v2, una clave nueva que falta es un error (D-T61-1 A)", () => {
      expect(cambiado((d) => delete d.hojas[0]!["plano"])).toEqual([{ donde: P, mensaje: "falta" }]);
      expect(cambiado((d) => delete d.hojas[0]!["dibujos"])).toEqual([{ donde: "hojas[0].dibujos", mensaje: "falta" }]);
      for (const clave of ["cliente", "numero", "revision"]) expect(cambiado((d) => delete d.meta[clave])).toEqual([{ donde: `meta.${clave}`, mensaje: "falta" }]);
      expect(cambiado((d) => (d.meta["revision"] = 2))).toEqual([{ donde: "meta.revision", mensaje: "tiene que ser un texto (es 2)" }]);
    });
  });
});

// ── Al azar (ajuste 4) ─────────────────────────────────────────────────────

describe("al azar, con semilla: lo que escriben los tres escritores, el lector lo acepta y vuelve igual", () => {
  it("400 documentos con dibujos, planos y rótulo, sobre los documentos de prueba", () => {
    const r = azar(61);
    const vistas = { 1: 0, 2: 0 };
    let dibujos = 0;
    for (let i = 0; i < 400; i++) {
      const [nombre, base] = documentosDePrueba()[i % documentosDePrueba().length]!;
      for (let n = Math.floor(r() * 3); n > 0; n--) base.hojas.push({ nombre: `Hoja ${base.hojas.length + 1}`, componentes: [], cables: [] });
      const doc = dibujarAlAzar(r, base);
      const esperado = sinVacios(doc);
      const antes = JSON.stringify(doc);
      const [[, t], [, partes], [, lineas]] = escrituras(doc) as [[string, string], [string, string], [string, string]];
      const donde = `${i} (${nombre})`;
      expect(partes, donde).toBe(t);
      expect(lineas.replaceAll("\n", ""), donde).toBe(t);
      for (const x of [t, lineas]) expect(deserializar(x), donde).toEqual({ ok: true, documento: esperado, avisos: [] });
      // Vuelto a guardar, el mismo texto; y guardar no cambia el documento.
      expect(serializar(esperado), donde).toBe(t);
      expect(JSON.stringify(doc), donde).toBe(antes);
      const v = versionParaGuardar(doc);
      expect(version(t), donde).toBe(v);
      vistas[v]++;
      for (const h of doc.hojas) dibujos += h.dibujos?.length ?? 0;
    }
    // La prueba prueba algo: salieron de las dos versiones y con dibujos.
    expect(vistas[1]).toBeGreaterThan(10);
    expect(vistas[2]).toBeGreaterThan(200);
    expect(dibujos).toBeGreaterThan(1000);
  });

  /** Valores que pueden dejar mal un campo (o no: depende del dibujo). */
  const MALOS: Record<string, readonly unknown[]> = {
    numero: [0, 1, -1, 4.5, RANGO_GRILLA, -RANGO_GRILLA, RANGO_GRILLA + 1, -RANGO_GRILLA - 1, Number.NaN, Infinity, 2 ** 60],
    texto: ["", " ", "\n", "\r", "a\r\nb", "a".repeat(200), "a".repeat(201), "\n".repeat(9) + "a", "\n".repeat(10) + "a", "\u00a0", "\ufeff", "continuo", "chico", "a4", "Rayas"],
  };

  /** Cambia 0 a 2 campos (no el id ni el tipo) por un valor de MALOS de su clase. */
  function estropear<T extends object>(r: () => number, o: T): T {
    const campos = Object.entries(o).filter(([k]) => k !== "id" && k !== "tipo");
    const copia = { ...o } as Record<string, unknown>;
    for (let n = Math.floor(r() * 3); n > 0; n--) {
      const [k, v] = campos[Math.floor(r() * campos.length)]!;
      const malos = MALOS[typeof v === "number" ? "numero" : "texto"]!;
      copia[k] = malos[Math.floor(r() * malos.length)];
    }
    return copia as T;
  }

  it("problemasDibujo acepta exactamente lo que acepta el lector (4000 dibujos, válidos o no)", () => {
    const r = azar(612);
    const cuenta = { vale: 0, no: 0 };
    for (let i = 0; i < 4000; i++) {
      const d = estropear(r, dibujoAlAzar(r, "d1"));
      const vale = problemasDibujo(d).length === 0;
      cuenta[vale ? "vale" : "no"]++;
      for (const [quien, t] of escrituras(conDibujos(d))) {
        const a = deserializar(t);
        expect(a.ok, `${quien}: ${JSON.stringify(d)}`).toBe(vale);
        if (!a.ok) for (const e of a.errores) expect(e.donde).toMatch(/^hojas\[0\]\.dibujos\[0\]/);
      }
    }
    expect(Math.min(cuenta.vale, cuenta.no)).toBeGreaterThan(500);
  });

  it("problemasPlano acepta exactamente lo que acepta el lector (2000 planos)", () => {
    const r = azar(613);
    const cuenta = { vale: 0, no: 0 };
    for (let i = 0; i < 2000; i++) {
      const p = estropear(r, planoAlAzar(r));
      const vale = problemasPlano(p).length === 0;
      cuenta[vale ? "vale" : "no"]++;
      const doc = docCables();
      doc.hojas[0]!.plano = p;
      const a = deserializar(serializar(doc));
      expect(a.ok, JSON.stringify(p)).toBe(vale);
      if (!a.ok) for (const e of a.errores) expect(e.donde).toMatch(/^hojas\[0\]\.plano/);
    }
    expect(Math.min(cuenta.vale, cuenta.no)).toBeGreaterThan(200);
  });
});
