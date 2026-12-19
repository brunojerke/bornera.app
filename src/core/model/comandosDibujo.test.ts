// Comandos sobre dibujos (T63, docs/plan-T63.md): colocar, cambiar, mover,
// girar, espejar, borrar, copiar y pegar, solos y mezclados con símbolos y
// cables. Que no sean eléctricos después de operarlos:
// tests/circuitos/dibujos-comandos.test.ts.
import { describe, expect, it } from "vitest";
import { marchaParada } from "../circuitos/marchaParada";
import { deserializar, serializar } from "../io";
import { dibujoAlAzar } from "../io/prueba-dibujos";
import { datos, docCables, meta } from "../io/prueba-documentos";
import { azar } from "../sim/prueba-azar";
import { Borrar, colocar, Espejar, Grupo, Mover, Rotar, unirCambios, type Cambio, type Comando } from "./comandos";
import { CambiarDibujo, colocarDibujo, ColocarDibujo, type DatosDibujo } from "./comandosDibujo";
import { MENSAJE_DIBUJO_FUERA, problemasDibujo, puntosDibujo, type Dibujo } from "./dibujos";
import { crearDocumento, generarId, RANGO_GRILLA, versionParaGuardar, type Documento, type Hoja } from "./documento";
import { Historial } from "./historial";
import { pegar, problemasPegado, recortar, recorteVacio, type Recorte } from "./portapapeles";
import { entornoLineal, planearTransformacion, transformacionGrupo, type Operacion } from "./seguir";
import { consultaHoja } from "./trazado";

const LINEA: DatosDibujo = { tipo: "linea", x1: 2, y1: 3, x2: 9, y2: 7, trazo: "continuo" };
const RECTANGULO: DatosDibujo = { tipo: "rectangulo", x: -4, y: 5, ancho: 7, alto: 2, trazo: "rayas" };
const TEXTO: DatosDibujo = { tipo: "texto", x: 1, y: 1, texto: "Tablero\nprincipal", tamano: "medio" };
const TIPOS: [string, DatosDibujo][] = [["línea", LINEA], ["rectángulo", RECTANGULO], ["texto", TEXTO]];

/** Las hojas como texto: con esto, «igual que antes» incluye el orden de las listas y las claves ausentes. */
const foto = (doc: Documento): string => JSON.stringify(doc.hojas);
const hoja0 = (doc: Documento): Hoja => doc.hojas[0]!;
const dibujosDe = (doc: Documento): Dibujo[] => hoja0(doc).dibujos ?? [];
const primero = (doc: Documento): Dibujo => dibujosDe(doc)[0]!;
const idsDe = (h: Hoja): string[] => [...h.componentes, ...h.cables, ...(h.dibujos ?? [])].map((x) => x.id);
const copia = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

function abre(doc: Documento): void {
  const r = deserializar(serializar(doc));
  if (!r.ok) throw new Error(`el lector no lo abre: ${JSON.stringify(r.errores)}`);
}

/** Un documento vacío con esos dibujos ya puestos (d1, d2…). */
function con(...lista: DatosDibujo[]): Documento {
  const doc = crearDocumento(meta);
  for (const d of lista) colocarDibujo(doc, d).aplicar(doc);
  return doc;
}

/** La marcha-parada con un recuadro que la abarca, una línea y un texto: d1 a d3. */
function dibujada(): Documento {
  const { doc } = marchaParada();
  colocarDibujo(doc, { tipo: "rectangulo", x: -6, y: -5, ancho: 31, alto: 42, trazo: "rayas" }).aplicar(doc);
  colocarDibujo(doc, { tipo: "linea", x1: -6, y1: 18, x2: 25, y2: 18, trazo: "continuo" }).aplicar(doc);
  colocarDibujo(doc, { tipo: "texto", x: -5, y: -4, texto: "Marcha-parada", tamano: "grande" }).aplicar(doc);
  return doc;
}

/** Hace, deshace y rehace `cmd` en un paso: deshacer deja la foto de antes y rehacer la de después. */
function idaYVuelta(doc: Documento, cmd: Comando): { antes: string; despues: string; cambio: Cambio } {
  const h = new Historial(doc);
  const antes = foto(doc);
  const cambio = h.ejecutar(cmd);
  const despues = foto(doc);
  for (let i = 0; i < 2; i++) {
    h.deshacer();
    expect(foto(doc)).toBe(antes);
    expect(h.puedeDeshacer).toBe(false);
    h.rehacer();
    expect(foto(doc)).toBe(despues);
    expect(h.puedeRehacer).toBe(false);
  }
  abre(doc);
  return { antes, despues, cambio };
}

/** El comando tira con ese texto y no cambia nada: ni las hojas ni los contadores. */
function rechaza(doc: Documento, hacer: () => Comando, motivo: string | RegExp): void {
  const antes = JSON.stringify(doc);
  const h = new Historial(doc);
  expect(() => h.ejecutar(hacer())).toThrow(motivo);
  expect(JSON.stringify(doc)).toBe(antes);
  expect(h.puedeDeshacer).toBe(false);
}

describe.each(TIPOS)("una %s: hacer, deshacer y rehacer", (_, datosDibujo) => {
  it("colocar: da d1 al construir; deshacer saca también la lista que no estaba", () => {
    const doc = crearDocumento(meta);
    const cmd = colocarDibujo(doc, datosDibujo);
    expect(cmd.id).toBe("d1");
    expect(doc.contadores).toEqual({ d: 2 });
    const { cambio } = idaYVuelta(doc, cmd);
    expect(cambio).toEqual({ componentes: [], cables: [], dibujos: ["d1"], hoja: undefined });
    expect(primero(doc)).toEqual({ ...datosDibujo, id: "d1" });
    cmd.deshacer(doc);
    expect("dibujos" in hoja0(doc)).toBe(false);
    expect(doc.contadores).toEqual({ d: 2 });
    expect(versionParaGuardar(doc)).toBe(1);
    // Otro después: no repite el id del que se deshizo.
    expect(colocarDibujo(doc, datosDibujo).id).toBe("d2");
  });

  it("con la lista vacía de antes, deshacer la deja vacía", () => {
    const doc = crearDocumento(meta);
    hoja0(doc).dibujos = [];
    idaYVuelta(doc, colocarDibujo(doc, datosDibujo));
  });

  it("lo colocado no comparte nada con los datos", () => {
    const doc = crearDocumento(meta);
    const d = { ...datosDibujo };
    const cmd = colocarDibujo(doc, d);
    cmd.aplicar(doc);
    Object.assign(primero(doc), { x: 99 });
    cmd.deshacer(doc);
    cmd.aplicar(doc);
    expect(primero(doc)).toEqual({ ...datosDibujo, id: "d1" });
  });

  it("mover", () => {
    const doc = con(datosDibujo);
    const antes = puntosDibujo(copia(primero(doc)));
    const { cambio } = idaYVuelta(doc, new Mover(["d1"], 5, -8));
    expect(cambio.dibujos).toEqual(["d1"]);
    expect(cambio.hojaEntera).toBeUndefined();
    expect(puntosDibujo(primero(doc))).toEqual(antes.map(([x, y]) => [x + 5, y - 8]));
  });

  it("girar y espejar: 4 giros, un giro y su vuelta, o 2 espejos dan lo mismo", () => {
    const doc = con(datosDibujo);
    const antes = foto(doc);
    for (const cmds of [
      [new Rotar(["d1"], 90), new Rotar(["d1"], 90), new Rotar(["d1"], 90), new Rotar(["d1"], 90)],
      [new Rotar(["d1"], -90), new Rotar(["d1"], -90), new Rotar(["d1"], -90), new Rotar(["d1"], -90)],
      [new Rotar(["d1"], 90), new Rotar(["d1"], -90)],
      [new Espejar(["d1"]), new Espejar(["d1"])],
    ]) {
      for (const c of cmds) {
        c.aplicar(doc);
        expect(problemasDibujo(primero(doc))).toEqual([]);
      }
      expect(foto(doc)).toBe(antes);
      for (const c of cmds.reverse()) c.deshacer(doc);
      expect(foto(doc)).toBe(antes);
    }
    idaYVuelta(doc, new Rotar(["d1"], 90));
    idaYVuelta(doc, new Espejar(["d1"]));
  });

  it("borrar, con su lugar en la lista", () => {
    const doc = con(LINEA, datosDibujo, TEXTO);
    const { cambio } = idaYVuelta(doc, new Borrar(["d2"]));
    expect(cambio).toMatchObject({ componentes: [], cables: [], dibujos: ["d2"] });
    expect(dibujosDe(doc).map((d) => d.id)).toEqual(["d1", "d3"]);
  });

  it("copiar no cambia la hoja; pegar da un id nuevo", () => {
    const doc = con(datosDibujo);
    const antes = foto(doc);
    const r = recortar(hoja0(doc), ["d1"]);
    expect(foto(doc)).toBe(antes);
    expect(recorteVacio(r)).toBe(false);
    expect(r.dibujos).toEqual([{ ...datosDibujo, id: "d1" }]);
    const cmd = pegar(doc, r, 10, 4);
    expect(cmd.ids).toEqual(["d2"]);
    expect(idaYVuelta(doc, cmd).cambio.dibujos).toEqual(["d2"]);
    expect(primero(doc)).toEqual({ ...datosDibujo, id: "d1" });
    expect(puntosDibujo(dibujosDe(doc)[1]!)).toEqual(puntosDibujo(primero(doc)).map(([x, y]) => [x + 10, y + 4]));
  });
});

describe("girar y espejar", () => {
  it("un rectángulo cambia el ancho por el alto y sigue derecho", () => {
    const doc = con({ tipo: "rectangulo", x: 0, y: 0, ancho: 10, alto: 4, trazo: "continuo" });
    new Rotar(["d1"], 90).aplicar(doc);
    expect(primero(doc)).toMatchObject({ x: 3, y: -3, ancho: 4, alto: 10 });
  });

  it("D-T63-1 A: un texto se corre con su ancla y no cambia nada más", () => {
    const doc = con({ tipo: "linea", x1: 0, y1: 0, x2: 10, y2: 0, trazo: "continuo" }, { ...TEXTO, x: 2, y: 0 } as DatosDibujo);
    new Espejar(["d1", "d2"]).aplicar(doc);
    expect(dibujosDe(doc)[1]).toEqual({ ...TEXTO, id: "d2", x: 8, y: 0 });
    new Rotar(["d1", "d2"], 90).aplicar(doc);
    expect(dibujosDe(doc)[1]).toEqual({ ...TEXTO, id: "d2", x: 5, y: 3 });
  });

  it("D-T63-3 B: girar un texto solo no cambia nada y es un paso, como espejar un cable libre vertical", () => {
    const doc = con(TEXTO);
    const h = new Historial(doc);
    const antes = foto(doc);
    for (const cmd of [new Rotar(["d1"], 90), new Espejar(["d1"])]) {
      h.ejecutar(cmd);
      expect(foto(doc)).toBe(antes);
      expect(h.siguienteDeshacer).toBe(cmd);
    }
    h.deshacer();
    h.deshacer();
    expect(foto(doc)).toBe(antes);
  });

  it("mezclado, todo gira sobre un solo centro: el de la caja de los centros de los símbolos y los puntos de los dibujos", () => {
    const doc = con({ tipo: "rectangulo", x: 0, y: 0, ancho: 20, alto: 20, trazo: "continuo" });
    colocar(doc, datos("pulsador.na", 4, 10)).aplicar(doc);
    new Rotar(["c1", "d1"], 90).aplicar(doc);
    // El centro es (10, 10): el recuadro queda en su lugar y el pulsador pasa de la izquierda a arriba.
    expect(primero(doc)).toMatchObject({ x: 0, y: 0, ancho: 20, alto: 20 });
    expect(hoja0(doc).componentes[0]).toMatchObject({ x: 10, y: 4, rot: 90 });
  });
});

// Ajuste 2: con un lado par y el otro impar, el centro cae en media unidad en
// un solo eje y `transformacionGrupo` corre el grupo ½; con los dos pares o los
// dos impares, no. En los cuatro casos todo queda entero.
describe("coordenadas enteras con la caja de lado par e impar (aj. 2)", () => {
  const OPERACIONES: Operacion[] = [{ tipo: "rotar", sentido: 90 }, { tipo: "rotar", sentido: -90 }, { tipo: "espejar" }];
  const comandoDe = (op: Operacion, ids: string[]): Comando =>
    op.tipo === "rotar" ? new Rotar(ids, op.sentido) : op.tipo === "espejar" ? new Espejar(ids) : new Mover(ids, op.dx, op.dy);

  const enteras = (doc: Documento): void => {
    const numeros = dibujosDe(doc).flatMap((d) => Object.values(d).filter((v) => typeof v === "number"));
    expect(numeros.length).toBeGreaterThan(0);
    for (const n of numeros) {
      expect(Number.isInteger(n)).toBe(true);
      // Un -0 no sobrevive al archivo: el documento abierto no sería igual.
      expect(Object.is(n, -0)).toBe(false);
    }
    for (const c of hoja0(doc).componentes) expect(Number.isInteger(c.x) && Number.isInteger(c.y)).toBe(true);
  };

  it.each([
    [10, 6, false],
    [7, 3, false],
    [7, 6, true],
    [10, 3, true],
  ])("caja de %i × %i (con la corrección de ½: %s)", (ancho, alto, corrige) => {
    // Que el caso pase de verdad por la corrección: el centro exacto no es entero en un solo eje.
    const t = transformacionGrupo({ tipo: "rotar", sentido: 90 }, { x0: 0, y0: 0, x1: ancho, y1: alto });
    const centro = t.punto(ancho / 2, alto / 2);
    expect(centro.x !== ancho / 2 || centro.y !== alto / 2).toBe(corrige);

    for (const [x, y] of [[0, 0], [-5, -3], [-ancho, 4]] as const) {
      for (const conSimbolo of [false, true]) {
        for (const op of OPERACIONES) {
          const doc = con(
            { tipo: "rectangulo", x, y, ancho, alto, trazo: "continuo" },
            { tipo: "linea", x1: x, y1: y + alto, x2: x + ancho, y2: y, trazo: "rayas" },
            { tipo: "linea", x1: x + 1, y1: y, x2: x + 1, y2: y + alto, trazo: "continuo" },
            { tipo: "texto", x: x + 3, y: y + 2, texto: "Q1", tamano: "chico" },
          );
          const ids = ["d1", "d2", "d3", "d4"];
          if (conSimbolo) {
            colocar(doc, datos("pulsador.na", x + 2, y + 1)).aplicar(doc);
            ids.push("c1");
          }
          const h = new Historial(doc);
          const antes = foto(doc);
          for (let i = 0; i < 4; i++) {
            h.ejecutar(comandoDe(op, ids));
            enteras(doc);
            abre(doc);
            const r = deserializar(serializar(doc));
            if (r.ok) expect(r.documento.hojas).toEqual(doc.hojas);
          }
          expect(foto(doc)).toBe(antes);
          while (h.puedeDeshacer) {
            h.deshacer();
            enteras(doc);
          }
          expect(foto(doc)).toBe(antes);
        }
      }
    }
  });
});

describe("cambiar campos", () => {
  it("estirar una punta, un lado, el texto, el tamaño y el trazo", () => {
    const doc = con(LINEA, RECTANGULO, TEXTO);
    expect(idaYVuelta(doc, new CambiarDibujo("d1", { x2: 40, trazo: "rayas" })).cambio.dibujos).toEqual(["d1"]);
    idaYVuelta(doc, new CambiarDibujo("d2", { x: -10, ancho: 13 }));
    idaYVuelta(doc, new CambiarDibujo("d3", { texto: "Bomba 2", tamano: "chico" }));
    expect(dibujosDe(doc)).toEqual([
      { ...LINEA, id: "d1", x2: 40, trazo: "rayas" },
      { ...RECTANGULO, id: "d2", x: -10, ancho: 13 },
      { ...TEXTO, id: "d3", texto: "Bomba 2", tamano: "chico" },
    ]);
  });

  it("un campo de otro tipo, el id, el tipo o un dibujo que no está: tira y no cambia nada", () => {
    const doc = con(LINEA, TEXTO);
    rechaza(doc, () => new CambiarDibujo("d1", { texto: "a" }), 'No se puede cambiar "texto" en un dibujo de tipo "linea".');
    rechaza(doc, () => new CambiarDibujo("d2", { ancho: 3 }), 'No se puede cambiar "ancho"');
    rechaza(doc, () => new CambiarDibujo("d1", { id: "d9" } as never), 'No se puede cambiar "id"');
    rechaza(doc, () => new CambiarDibujo("d1", { tipo: "texto" } as never), 'No se puede cambiar "tipo"');
    rechaza(doc, () => new CambiarDibujo("d7", { x1: 0 }), 'No existe el dibujo "d7"');
  });

  it("deshacer sin haberlo aplicado tira", () => {
    expect(() => new CambiarDibujo("d1", { x1: 0 }).deshacer(con(LINEA))).toThrow("no se aplicó");
  });
});

describe("D-T63-2 A: lo inválido se rechaza entero, sin recortar ni gastar ids", () => {
  const MALOS: [string, DatosDibujo, RegExp][] = [
    ["línea sin largo", { ...LINEA, x2: 2, y2: 3 } as DatosDibujo, /no tiene largo/],
    ["línea afuera", { ...LINEA, x1: -10_001 } as DatosDibujo, /fuera de la grilla/],
    ["línea con decimales", { ...LINEA, y1: 2.5 } as DatosDibujo, /entero/],
    ["rectángulo sin alto", { ...RECTANGULO, alto: 0 } as DatosDibujo, /mayor que 0/],
    ["rectángulo con la esquina opuesta afuera", { ...RECTANGULO, x: 9_999, ancho: 2 } as DatosDibujo, /esquina opuesta/],
    ["texto en blanco", { ...TEXTO, texto: " \n " } as DatosDibujo, /en blanco/],
    ["texto de 11 líneas", { ...TEXTO, texto: Array(11).fill("a").join("\n") } as DatosDibujo, /10 líneas/],
    ["texto de 201 caracteres", { ...TEXTO, texto: "a".repeat(201) } as DatosDibujo, /200 caracteres/],
    ["texto con \\r", { ...TEXTO, texto: "a\r\nb" } as DatosDibujo, /retorno de carro/],
  ];

  it.each(MALOS)("%s: ni colocar, ni cambiar, ni pegar", (_, malo, motivo) => {
    const doc = con(LINEA, RECTANGULO, TEXTO);
    rechaza(doc, () => colocarDibujo(doc, malo), motivo);
    rechaza(doc, () => new ColocarDibujo({ ...malo, id: "d9" }), motivo);
    const { tipo, ...campos } = malo;
    rechaza(doc, () => new CambiarDibujo(dibujosDe(doc).find((d) => d.tipo === tipo)!.id, campos), motivo);
    const r: Recorte = { componentes: [], cables: [], dibujos: [{ ...malo, id: "d1" }], caja: null };
    rechaza(doc, () => pegar(doc, r, 0, 0), motivo);
  });

  it("justo en el tope vale: 10 líneas, 200 caracteres y ±10 000", () => {
    const doc = con();
    colocarDibujo(doc, { ...TEXTO, texto: `${"a\n".repeat(9)}${"b".repeat(182)}` } as DatosDibujo).aplicar(doc);
    colocarDibujo(doc, { tipo: "linea", x1: -RANGO_GRILLA, y1: -RANGO_GRILLA, x2: RANGO_GRILLA, y2: RANGO_GRILLA, trazo: "rayas" }).aplicar(doc);
    abre(doc);
  });

  it("un id repetido, una hoja que no está o un dibujo que no existe: tira", () => {
    const doc = con(LINEA);
    colocar(doc, datos("pulsador.na", 0, 0)).aplicar(doc);
    for (const id of ["d1", "c1"]) rechaza(doc, () => new ColocarDibujo({ ...TEXTO, id } as Dibujo), `Ya existe el id "${id}"`);
    rechaza(doc, () => new ColocarDibujo({ ...TEXTO, id: "d5" } as Dibujo, 3), "No existe la hoja 3");
    for (const cmd of [() => new Mover(["c1", "d8"], 1, 0), () => new Rotar(["d1", "d8"], 90), () => new Espejar(["d8"]), () => new Borrar(["c1", "d8"])]) {
      rechaza(doc, cmd, 'No existe "d8".');
    }
  });

  it("dibujos de dos hojas no se mueven juntos", () => {
    const doc = con(LINEA);
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    colocarDibujo(doc, TEXTO, 1).aplicar(doc);
    rechaza(doc, () => new Mover(["d1", "d2"], 1, 1), "hojas distintas");
  });
});

// Ajuste 3: lo eléctrico y los dibujos van juntos o no va ninguno.
describe("rechazo simétrico (aj. 3)", () => {
  /** Componentes girados y cables con codos y T (`docCables`), cerca del origen, y un dibujo (d1). */
  function mezcla(d: DatosDibujo): Documento {
    const doc = docCables();
    colocarDibujo(doc, d).aplicar(doc);
    return doc;
  }

  it("un dibujo que se sale frena también lo eléctrico: mover, girar, espejar y pegar", () => {
    const borde = mezcla({ tipo: "linea", x1: 9_998, y1: 0, x2: 10_000, y2: 0, trazo: "continuo" });
    const todo = idsDe(hoja0(borde));
    // Sin el dibujo, lo eléctrico sí se mueve.
    new Mover(todo.filter((id) => id !== "d1"), 1, 0).aplicar(copia(borde));
    rechaza(borde, () => new Mover(todo, 1, 0), "No se puede mover acá: un dibujo quedaría fuera de la grilla.");
    // Una línea larga abajo de todo: al girar sobre el centro de la caja, una punta se sale.
    const abajo = mezcla({ tipo: "linea", x1: 9_000, y1: 9_990, x2: -9_000, y2: 9_990, trazo: "continuo" });
    for (const sentido of [90, -90] as const) rechaza(abajo, () => new Rotar(idsDe(hoja0(abajo)), sentido), "No se puede girar: un dibujo quedaría fuera de la grilla.");

    const r = recortar(hoja0(borde), todo);
    expect(r.componentes.length).toBeGreaterThan(0);
    rechaza(borde, () => pegar(borde, r, 1, 100), /fuera de la grilla/);
    const previa = problemasPegado(r, 1, 100, consultaHoja(hoja0(borde)), borde.contadores);
    expect(previa).toEqual([{ mensaje: MENSAJE_DIBUJO_FUERA, x: 10_001, y: 100, clave: `fuera|dibujo:d${borde.contadores["d"]}` }]);
  });

  it("espejar una selección dentro de la grilla no puede sacar un dibujo: la caja queda en su lugar", () => {
    const doc = mezcla({ tipo: "linea", x1: -10_000, y1: 10_000, x2: 10_000, y2: -10_000, trazo: "continuo" });
    idaYVuelta(doc, new Espejar(idsDe(hoja0(doc))));
  });

  it("algo eléctrico que choca frena también los dibujos: mover, girar y espejar", () => {
    const doc = crearDocumento(meta);
    colocar(doc, datos("pulsador.na", 0, 0)).aplicar(doc);
    colocar(doc, datos("pulsador.na", 20, 0)).aplicar(doc);
    colocarDibujo(doc, { tipo: "linea", x1: 0, y1: 0, x2: 40, y2: 0, trazo: "continuo" }).aplicar(doc);
    rechaza(doc, () => new Mover(["c1", "d1"], 20, 0), /^No se puede mover acá: /);
    // Con la línea, el centro es (20, 0): espejar lleva c1 a x = 40, donde está c3; girar, a (20, -20), donde está c4.
    colocar(doc, datos("pulsador.na", 40, 0)).aplicar(doc);
    rechaza(doc, () => new Espejar(["c1", "d1"]), /^No se puede espejar: /);
    colocar(doc, datos("pulsador.na", 20, -20)).aplicar(doc);
    rechaza(doc, () => new Rotar(["c1", "d1"], 90), /^No se puede girar: /);
    // Solo el dibujo, sobre los símbolos: no choca con nada.
    idaYVuelta(doc, new Mover(["d1"], -10, 0));
  });

  it("el plan rechazado trae dónde marcar y el intento, para la previa", () => {
    const doc = con({ tipo: "rectangulo", x: 9_990, y: 0, ancho: 10, alto: 5, trazo: "continuo" }, TEXTO);
    const r = planearTransformacion(hoja0(doc), ["d1", "d2"], { tipo: "mover", dx: 3, dy: 0 }, entornoLineal(hoja0(doc)));
    expect(r.rechazo).toEqual({
      motivo: "No se puede mover acá: un dibujo quedaría fuera de la grilla.",
      conflictos: [{ mensaje: MENSAJE_DIBUJO_FUERA, x: 10_003, y: 5, clave: "fuera|dibujo:d1" }],
    });
    expect(r.plan.dibujos.map((d) => d.id)).toEqual(["d1", "d2"]);
  });
});

describe("selección mezclada: un solo paso", () => {
  const electricos = (h: Hoja) => [...h.componentes, ...h.cables].map((x) => x.id);

  it.each<[string, (ids: string[]) => Comando]>([
    ["mover", (ids) => new Mover(ids, 12, -7)],
    ["girar", (ids) => new Rotar(ids, 90)],
    ["espejar", (ids) => new Espejar(ids)],
    ["borrar", (ids) => new Borrar(ids)],
  ])("%s todo: símbolos, cables y dibujos", (_, hacer) => {
    const doc = dibujada();
    const ids = idsDe(hoja0(doc));
    expect(electricos(hoja0(doc)).length).toBeGreaterThan(10);
    const { cambio, antes, despues } = idaYVuelta(doc, hacer(ids));
    expect(despues).not.toBe(antes);
    expect([...cambio.componentes, ...cambio.cables, ...cambio.dibujos!].sort()).toEqual([...ids].sort());
  });

  it("borrar un símbolo con un dibujo: el cable se suelta y todo vuelve a su lugar", () => {
    const doc = dibujada();
    const k1 = hoja0(doc).componentes.find((c) => c.tipo === "contactor.bobina")!;
    const { cambio } = idaYVuelta(doc, new Borrar(["d2", k1.id]));
    expect(cambio.cables.length).toBeGreaterThan(0);
    expect(cambio.dibujos).toEqual(["d2"]);
    expect(dibujosDe(doc).map((d) => d.id)).toEqual(["d1", "d3"]);
  });

  it("mover un símbolo cableado con un dibujo: los cables se acomodan igual que sin el dibujo", () => {
    const doc = dibujada();
    const h1 = hoja0(doc).componentes.find((c) => c.tipo === "senalizacion.lampara")!;
    const sin = copia(doc);
    new Mover([h1.id], 3, 0).aplicar(sin);
    idaYVuelta(doc, new Mover([h1.id, "d3"], 3, 0));
    expect(hoja0(doc).componentes).toEqual(hoja0(sin).componentes);
    expect(hoja0(doc).cables).toEqual(hoja0(sin).cables);
    expect(dibujosDe(doc)[2]).toMatchObject({ x: -2, y: -4 });
  });

  it("toda la hoja menos los dibujos, y la hoja entera: `hojaEntera` mira solo lo eléctrico", () => {
    for (const conDibujos of [false, true]) {
      const doc = dibujada();
      const ids = conDibujos ? idsDe(hoja0(doc)) : electricos(hoja0(doc));
      const cambio = new Mover(ids, 4, 6).aplicar(doc);
      expect(cambio.hojaEntera!(1, 1)).toEqual({ x: 5, y: 7 });
      expect(cambio.dibujos).toEqual(conDibujos ? ["d1", "d2", "d3"] : undefined);
    }
  });

  it("la previa del arrastre vale si los dibujos siguen igual; si cambiaron, se planea de nuevo", () => {
    const doc = dibujada();
    const h = hoja0(doc);
    const ids = [h.componentes[0]!.id, "d2"];
    const plan = planearTransformacion(h, ids, { tipo: "mover", dx: -3, dy: 0 }, entornoLineal(h)).plan;
    new CambiarDibujo("d2", { x2: 60 }).aplicar(doc);
    new Mover(ids, -3, 0, { plan }).aplicar(doc);
    expect(dibujosDe(doc)[1]).toMatchObject({ x1: -9, x2: 57 });
  });

  it("un Grupo junta los ids de los dibujos sin repetir, y sin dibujos no trae la lista", () => {
    const doc = dibujada();
    const { cambio } = idaYVuelta(doc, new Grupo([new Mover(["d1"], 1, 0), new Mover(["d1", "d2"], 0, 1), new CambiarDibujo("d3", { texto: "Otro" })]));
    expect(cambio.dibujos).toEqual(["d1", "d2", "d3"]);
    expect("dibujos" in unirCambios([{ componentes: ["c1"], cables: [] }])).toBe(false);
  });
});

// Ajuste 1: `recortar` es Copiar (no cambia la hoja); Cortar es copiar y borrar.
describe("copiar, cortar y pegar (aj. 1)", () => {
  it("copiar → pegar mezclado: lo copiado no cambia y todo lo pegado lleva ids nuevos", () => {
    const doc = dibujada();
    const antes = foto(doc);
    const originales = new Set(idsDe(hoja0(doc)));
    const r = recortar(hoja0(doc), originales);
    const guardado = JSON.stringify(r);
    expect(foto(doc)).toBe(antes);

    const cmd = pegar(doc, r, 60, 0);
    idaYVuelta(doc, cmd);
    expect(cmd.ids).toHaveLength(originales.size);
    for (const id of cmd.ids) expect(originales.has(id)).toBe(false);
    // Los originales, en su lugar; lo pegado, al final y con la misma forma corrida 60.
    const h = hoja0(doc);
    const [n, m, k] = [r.componentes.length, r.cables.length, r.dibujos!.length];
    expect(JSON.stringify([{ ...h, componentes: h.componentes.slice(0, n), cables: h.cables.slice(0, m), dibujos: h.dibujos!.slice(0, k) }])).toBe(antes);
    expect(h.dibujos!.slice(k).map(puntosDibujo)).toEqual(r.dibujos!.map((d) => puntosDibujo(d).map(([x, y]) => [x + 60, y])));
    // Cambiar lo pegado no toca ni el recorte ni el original.
    new CambiarDibujo(cmd.ids.at(-1)!, { texto: "Copia" }).aplicar(doc);
    expect(JSON.stringify(r)).toBe(guardado);
    expect(h.dibujos![k - 1]).toMatchObject({ texto: "Marcha-parada" });
  });

  it("pegar, deshacer y volver a pegar no repite ids", () => {
    const doc = dibujada();
    const r = recortar(hoja0(doc), idsDe(hoja0(doc)));
    const h = new Historial(doc);
    const vistos = new Set(idsDe(hoja0(doc)));
    for (let i = 0; i < 3; i++) {
      const cmd = pegar(doc, r, 60, 0);
      for (const id of cmd.ids) {
        expect(vistos.has(id)).toBe(false);
        vistos.add(id);
      }
      h.ejecutar(cmd);
      h.deshacer();
    }
    expect(colocarDibujo(doc, LINEA).id).toBe(`d${3 + 3 * 3 + 1}`);
  });

  it("cortar y pegar en otra hoja y en otro documento", () => {
    const doc = dibujada();
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    const r = recortar(hoja0(doc), idsDe(hoja0(doc)));
    const h = new Historial(doc);
    const fotos = [foto(doc)];
    h.ejecutar(new Borrar(idsDe(hoja0(doc))));
    expect(hoja0(doc)).toEqual({ nombre: "Hoja 1", componentes: [], cables: [], dibujos: [] });
    fotos.push(foto(doc));
    h.ejecutar(pegar(doc, r, 0, 0, 1));
    expect(doc.hojas[1]!.dibujos!.map((d) => d.id)).toEqual(["d4", "d5", "d6"]);
    abre(doc);
    h.deshacer();
    expect(foto(doc)).toBe(fotos[1]);
    h.deshacer();
    expect(foto(doc)).toBe(fotos[0]);

    const otro = crearDocumento(meta);
    idaYVuelta(otro, pegar(otro, r, 0, 0));
    expect(dibujosDe(otro).map((d) => d.id)).toEqual(["d1", "d2", "d3"]);
  });

  it("la caja abarca los dibujos; de un texto, el ancla", () => {
    expect(recortar(hoja0(con(LINEA, RECTANGULO)), ["d1", "d2"]).caja).toEqual({ x: -4, y: 3, ancho: 13, alto: 4 });
    expect(recortar(hoja0(con(TEXTO)), ["d1"]).caja).toEqual({ x: 1, y: 1, ancho: 0, alto: 0 });
  });

  it("sin dibujos elegidos, el recorte no trae la lista; un id que no está no cuenta", () => {
    const doc = dibujada();
    const r = recortar(hoja0(doc), [...hoja0(doc).componentes.map((c) => c.id), "d77"]);
    expect("dibujos" in r).toBe(false);
    expect(recorteVacio(recortar(hoja0(doc), ["d77"]))).toBe(true);
  });

  it("un recorte con un dibujo repetido o un id ya usado no se pega", () => {
    const doc = con(LINEA);
    const d = primero(doc);
    rechaza(doc, () => pegar(doc, { componentes: [], cables: [], dibujos: [d, d], caja: null }, 0, 0), "repetido en lo copiado");
    const cmd = pegar(doc, recortar(hoja0(doc), ["d1"]), 0, 1);
    cmd.aplicar(doc);
    expect(() => cmd.aplicar(doc)).toThrow('Ya existe el id "d2".');
    new Borrar(["d2"]).aplicar(doc);
    expect(() => cmd.deshacer(doc)).toThrow('No existe "d2".');
  });
});

// El riesgo principal de T63: una secuencia larga de operaciones sobre
// selecciones al azar de símbolos, cables y dibujos. Cada una es un paso; las
// que se rechazan no dejan rastro; deshacer pasa, foto por foto, por cada
// estado anterior, y rehacer por los siguientes.
describe("mezcla al azar, con semilla", () => {
  const SEMILLAS = [63, 631, 632, 633, 634, 635, 636, 637];
  const PASOS = 60;
  const total = { hechos: 0, rechazados: 0, mezclados: 0, abren: 0, porTipo: new Map<string, number>() };

  it.each(SEMILLAS)("semilla %i: deshacer y rehacer pasan por las mismas hojas", (semilla) => {
    const r = azar(semilla);
    const entre = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    const doc = semilla % 2 === 0 ? docCables() : marchaParada().doc;
    doc.hojas.push({ nombre: "Hoja 2", componentes: [], cables: [] });
    hoja0(doc).dibujos = Array.from({ length: 10 }, () => dibujoAlAzar(r, generarId(doc, "d")));
    const h = new Historial(doc);
    const fotos = [foto(doc)];

    for (let paso = 0; paso < PASOS; paso++) {
      const n = r() < 0.8 ? 0 : 1;
      const hoja = doc.hojas[n]!;
      const cuanto = r();
      const ids = idsDe(hoja).filter(() => r() < cuanto);
      const tipo = (["mover", "mover", "rotar", "espejar", "borrar", "pegar", "pegar", "colocar", "cambiar"] as const)[entre(0, 8)]!;
      const hacer = (): Comando => {
        switch (tipo) {
          case "mover":
            return new Mover(ids, entre(-12, 12), entre(-12, 12));
          case "rotar":
            return new Rotar(ids, r() < 0.5 ? 90 : -90);
          case "espejar":
            return new Espejar(ids);
          case "borrar":
            // Pocos a la vez, para que quede con qué seguir.
            return new Borrar(ids.slice(0, 3));
          case "pegar":
            return pegar(doc, recortar(hoja, ids.slice(0, 12)), entre(-40, 40), entre(-40, 40), entre(0, 1));
          case "colocar": {
            const { id: _id, ...d } = dibujoAlAzar(r, "");
            return colocarDibujo(doc, d, n);
          }
          case "cambiar": {
            const d = hoja.dibujos?.[0];
            if (!d) throw new Error("sin dibujos");
            return new CambiarDibujo(d.id, d.tipo === "texto" ? { texto: "x".repeat(entre(1, 210)) } : { trazo: r() < 0.5 ? "rayas" : "continuo" });
          }
        }
      };
      const antes = foto(doc);
      let cambio: Cambio;
      try {
        cambio = h.ejecutar(hacer());
      } catch {
        expect(foto(doc)).toBe(antes);
        total.rechazados++;
        continue;
      }
      for (const k of doc.hojas) for (const d of k.dibujos ?? []) expect(problemasDibujo(d)).toEqual([]);
      // El lector lo abre. Lo único que puede objetar es un símbolo o un cable
      // fuera de ±10 000: los comandos todavía no lo frenan (docs/ideas.md, «Un
      // símbolo o cable puede salir de ±10 000»). Al arreglarlo, acá va `abre(doc)`.
      const leido = deserializar(serializar(doc));
      if (leido.ok) total.abren++;
      else expect(leido.errores.filter((e) => !(/^hojas\[\d+\]\.(componentes|cables)\[/.test(e.donde) && e.mensaje.startsWith("está fuera de la grilla")))).toEqual([]);
      fotos.push(foto(doc));
      total.hechos++;
      total.porTipo.set(tipo, (total.porTipo.get(tipo) ?? 0) + 1);
      if (cambio.componentes.length + cambio.cables.length > 0 && cambio.dibujos) total.mezclados++;
    }

    const contadores = JSON.stringify(doc.contadores);
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      for (let i = fotos.length - 2; i >= 0; i--) {
        h.deshacer();
        expect(foto(doc)).toBe(fotos[i]);
      }
      expect(h.puedeDeshacer).toBe(false);
      for (let i = 1; i < fotos.length; i++) {
        h.rehacer();
        expect(foto(doc)).toBe(fotos[i]);
      }
      expect(h.puedeRehacer).toBe(false);
    }
    expect(JSON.stringify(doc.contadores)).toBe(contadores);
  });

  it("el azar pasó por todo: cada operación, mezclas y rechazos", () => {
    expect(total.hechos).toBeGreaterThan(150);
    expect(total.rechazados).toBeGreaterThan(30);
    expect(total.mezclados).toBeGreaterThan(40);
    expect(total.abren / total.hechos).toBeGreaterThan(0.9);
    for (const t of ["mover", "rotar", "espejar", "borrar", "pegar", "colocar", "cambiar"]) expect(total.porTipo.get(t) ?? 0, t).toBeGreaterThan(5);
  });
});
