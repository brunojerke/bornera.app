// Circuitos chicos al azar para los tests del motor (T30, ajuste 7; T34, T36, T40, T43, T49, T50, T51, T52, T53),
// compartidos por src/core/sim/motor-azar.test.ts y
// tests/circuitos/no-regresion-T40.test.ts. Solo los importan los tests: el
// código de la app no los usa.
import type { Cable, Componente, Hoja } from "../model/documento";
import { buscarSimbolo, polosDe } from "../symbols";

/** mulberry32: determinista y sin dependencias. */
export function azar(semilla: number): () => number {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Armado {
  hoja: Hoja;
  pulsadores: string[];
  tope?: number;
}

export function generar(r: () => number, n: number, conPolos = false, conMando = false, conT40 = false, conT43 = false, conT45 = false, conT46 = false, conT49 = false, conT50 = false, conT51 = false, conT52 = false, conT53 = false, conT55 = false, conT60 = false): Armado {
  const entero = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
  const elegir = <T>(xs: readonly T[]): T => xs[Math.floor(r() * xs.length)]!;
  const componentes: Componente[] = [];
  const poner = (tipo: string, etiqueta: string) => {
    const id = `c${componentes.length + 1}`;
    componentes.push({ id, tipo, x: 0, y: 0, rot: 0, espejado: false, etiqueta, params: {} });
    return id;
  };

  for (let i = entero(1, 2); i > 0; i--) poner("fuente.fase", elegir(["L1", "L1", "L2"]));
  poner("fuente.neutro", "N");
  if (r() < 0.05) poner("fuente.fase", "N");
  const pulsadores: string[] = [];
  for (let i = entero(1, 3); i > 0; i--) pulsadores.push(poner(elegir(["pulsador.na", "pulsador.nc"]), `S${i}`));
  const bobinas = entero(1, 4);
  for (let i = 1; i <= bobinas; i++) poner("contactor.bobina", r() < 0.05 ? "K1" : `K${i}`);
  for (let i = entero(0, 6); i > 0; i--) poner(elegir(["contactor.auxiliar_na", "contactor.auxiliar_nc"]), `K${entero(1, bobinas + 1)}`);
  for (let i = entero(0, 2); i > 0; i--) poner("senalizacion.lampara", `H${i}`);
  // Un borne que no es de carga ni de contacto en una red sin potencial: una Fase sin etiqueta (R9).
  if (r() < 0.3) poner("fuente.fase", "");
  // Solo en el lote con polos (T34): consume azar solo ahí, así el otro lote queda igual.
  if (conPolos) {
    if (r() < 0.8) poner("fuente.trifasica", "");
    for (let i = entero(1, 3); i > 0; i--) poner("contactor.principal", `K${entero(1, bobinas + 1)}`);
  }
  // Solo en el lote de T36: enclavados y finales (se pulsan), protecciones que conducen siempre,
  // el térmico con 95-96 y 97-98 (a veces sin su F) y la bocina.
  if (conMando) {
    for (let i = entero(1, 2); i > 0; i--) pulsadores.push(poner(elegir(["mando.selector", "mando.seta", "mando.final_na", "mando.final_nc"]), `S${10 + i}`));
    const protecciones = ["proteccion.fusible", "proteccion.termomagnetica_unipolar", "proteccion.termomagnetica_tripolar", "maniobra.seccionador", "proteccion.diferencial_bipolar", "proteccion.guardamotor"];
    for (let i = entero(1, 3); i > 0; i--) poner(elegir(protecciones), `Q${i}`);
    if (r() < 0.7) poner("proteccion.termico", "F2");
    for (let i = entero(0, 2); i > 0; i--) poner(elegir(["termico.contacto_nc", "termico.contacto_na"]), r() < 0.8 ? "F2" : "F3");
    if (r() < 0.6) poner("senalizacion.bocina", "H9");
  }
  // Solo en el lote de T40: sensores (enclavados con su carga BN-BU), presostato y termostato (se
  // pulsan), electroválvulas (a veces sin etiqueta), el motor de continua y el diferencial 3P.
  if (conT40) {
    for (let i = entero(1, 2); i > 0; i--) pulsadores.push(poner(elegir(["sensor.inductivo", "sensor.capacitivo", "sensor.fotoelectrico"]), `B${i}`));
    for (let i = entero(0, 2); i > 0; i--) pulsadores.push(poner(elegir(["sensor.presostato_na", "sensor.presostato_nc", "sensor.termostato_na", "sensor.termostato_nc"]), `B${10 + i}`));
    for (let i = entero(1, 2); i > 0; i--) poner("valvula.biestable", r() < 0.15 ? "" : `Y${i}`);
    if (r() < 0.5) poner("valvula.monoestable", "Y9");
    if (r() < 0.4) poner("motor.continua", "M1");
    if (r() < 0.3) poner("proteccion.diferencial_tripolar", "Q9");
  }

  // Cada borne va a un nodo al azar (o queda suelto); los bornes de un nodo se unen en cadena. Para que no
  // todo sea corto, las fases suelen ir al nodo 0, los neutros y el A2 de las bobinas al nodo 1.
  const nodos: { comp: string; borne: string }[][] = Array.from({ length: entero(3, 7) }, () => []);
  // Con polos (T34): L2 y L3 de la trifásica tienen su nodo, como la fase el 0, y ahí suelen ir los bornes
  // 3 y 5 de los principales (L1 y el borne 1, al nodo 0). Fuera de `nodos`: no entran en `elegir`.
  const deFases = conPolos ? [[], []] as { comp: string; borne: string }[][] : [];
  const fijoPolos = (c: Componente, borne: string): { comp: string; borne: string }[] | undefined => {
    if (c.tipo === "fuente.trifasica") return borne === "L1" ? nodos[0] : borne === "L2" ? deFases[0] : deFases[1];
    if (c.tipo === "contactor.principal") return borne === "1" ? nodos[0] : borne === "3" ? deFases[0] : borne === "5" ? deFases[1] : undefined;
    return undefined;
  };
  // T36: el segundo borne de cada polo de una protección alimenta un nodo propio, que otros pueden
  // elegir: conduce siempre, y con los dos bornes al azar casi todo sería corto.
  const aguasAbajo = new Map<string, { comp: string; borne: string }[]>();
  if (conMando) {
    for (const c of componentes) {
      const def = buscarSimbolo(c.tipo)!;
      if (def.elemento !== "proteccion") continue;
      for (const [, abajo] of polosDe(def)) {
        const nodo: { comp: string; borne: string }[] = [];
        nodos.push(nodo);
        aguasAbajo.set(`${c.id}|${abajo}`, nodo);
      }
    }
  }
  for (const c of componentes) {
    // T50: la mitad de los bornes sueltos, salvo los de las fuentes (sin consumir más azar): si no, casi todo
    // el lote es corto al entrar y los trafos no llegan a tener tensión.
    const suelto = conT50 && buscarSimbolo(c.tipo)!.elemento !== "fuente" ? 0.5 : 0.9;
    for (const b of buscarSimbolo(c.tipo)!.bornes) {
      if (r() >= suelto) continue;
      const propio = aguasAbajo.get(`${c.id}|${b.nombre}`);
      if (propio) {
        propio.push({ comp: c.id, borne: b.nombre });
        continue;
      }
      const deTres = conPolos ? fijoPolos(c, b.nombre) : undefined;
      // T40: B2 de la electroválvula biestable y BU del sensor, al neutro como A2 (solo existen en ese lote).
      const alNeutro = b.nombre === "A2" || b.nombre === "B2" || b.nombre === "BU";
      const fijo = c.tipo === "fuente.fase" && c.etiqueta !== "" ? 0 : c.tipo === "fuente.neutro" || alNeutro ? 1 : -1;
      // T50: una Fase L2 va con el L2 de la trifásica (sin consumir azar): si no, casi todo el lote es corto L1-L2 al entrar.
      const deL2 = conT50 && c.tipo === "fuente.fase" && c.etiqueta === "L2" ? deFases[0] : undefined;
      const destino = deTres ?? deL2 ?? (fijo >= 0 ? nodos[fijo] : undefined);
      (destino && r() < 0.85 ? destino : elegir(nodos)).push({ comp: c.id, borne: b.nombre });
    }
  }
  nodos.push(...deFases);
  // A veces, una bobina alimentada por su propio NC (oscila), que al azar casi no sale.
  const a1 = nodos.find((nodo) => nodo.some((b) => b.comp === componentes.find((c) => c.tipo === "contactor.bobina")!.id && b.borne === "A1"));
  if (a1 && r() < 0.15) {
    const nc = poner("contactor.auxiliar_nc", componentes.find((c) => c.tipo === "contactor.bobina")!.etiqueta);
    nodos[0]!.push({ comp: nc, borne: "21" });
    a1.push({ comp: nc, borne: "22" });
  }
  // T36: a veces, bocina → fusible → lámpara entre la fase y el neutro (cargas en serie a través de una
  // protección), que al azar casi no sale.
  if (conMando && r() < 0.25) {
    const hb = poner("senalizacion.bocina", "H8");
    const fu = poner("proteccion.fusible", "F8");
    const hl = poner("senalizacion.lampara", "H7");
    nodos[0]!.push({ comp: hb, borne: "X1" });
    nodos.push([{ comp: hb, borne: "X2" }, { comp: fu, borne: "1" }], [{ comp: fu, borne: "2" }, { comp: hl, borne: "X1" }]);
    nodos[1]!.push({ comp: hl, borne: "X2" });
  }
  // T40: a veces, una biestable con un pulsador a cada bobina (A1 y B1 desde L1), que al azar casi no
  // va de 14 a 12.
  if (conT40 && r() < 0.4) {
    const y = poner("valvula.biestable", "Y7");
    const sa = poner("pulsador.na", "S21");
    const sb = poner("pulsador.na", "S22");
    pulsadores.push(sa, sb);
    nodos[0]!.push({ comp: sa, borne: "13" }, { comp: sb, borne: "13" });
    nodos.push([{ comp: sa, borne: "14" }, { comp: y, borne: "A1" }], [{ comp: sb, borne: "14" }, { comp: y, borne: "B1" }]);
    nodos[1]!.push({ comp: y, borne: "A2" }, { comp: y, borne: "B2" });
  }
  // Solo en el lote de T43 (con polos): motores trifásicos. U, V y W (U1, V1 y W1) van a menudo a L1,
  // L2 y L3 en un orden al azar; si no, cada uno a L1, L2, L3 o un nodo al azar (la salida de un
  // principal, el neutro…), o suelto. El de 6, en estrella, en triángulo o con U2, V2 y W2 al azar.
  // Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT43) {
    const fases = [nodos[0]!, ...deFases];
    const linea = (): ({ comp: string; borne: string }[] | undefined)[] => {
      if (r() < 0.6) {
        const orden = [...fases];
        for (let i = orden.length - 1; i > 0; i--) {
          const j = entero(0, i);
          [orden[i], orden[j]] = [orden[j]!, orden[i]!];
        }
        return orden;
      }
      return [0, 1, 2].map(() => (r() < 0.1 ? undefined : r() < 0.5 ? elegir(fases) : elegir(nodos)));
    };
    for (let i = entero(1, 2); i > 0; i--) {
      const m = poner("motor.trifasico", `M${i}`);
      linea().forEach((nodo, k) => nodo?.push({ comp: m, borne: "UVW"[k]! }));
    }
    if (r() < 0.8) {
      const m = poner("motor.estrella_triangulo", r() < 0.1 ? "" : "M9");
      const arriba = linea().map((nodo, k) => {
        const propio = nodo ?? [];
        if (!nodo) nodos.push(propio);
        propio.push({ comp: m, borne: `${"UVW"[k]}1` });
        return propio;
      });
      const modo = r();
      if (modo < 0.35) nodos.push([{ comp: m, borne: "U2" }, { comp: m, borne: "V2" }, { comp: m, borne: "W2" }]);
      else if (modo < 0.7) {
        arriba[0]!.push({ comp: m, borne: "W2" });
        arriba[1]!.push({ comp: m, borne: "U2" });
        arriba[2]!.push({ comp: m, borne: "V2" });
      } else for (const b of ["U2", "V2", "W2"]) if (r() < 0.7) elegir(nodos).push({ comp: m, borne: b });
    }
  }
  // Solo en el lote de T45: cortos detrás de protecciones. Una trifásica propia → 0 a 2 de 3 polos en
  // serie (que cortan o no) → a veces dos en paralelo → a veces fusibles 1P en L1 y L3 → dos principales
  // de las bobinas de arriba, uno derecho y otro con L1 y L3 cruzadas (sin enclavamiento), a veces con
  // un motor. Y a veces, en el mando, L1 → una protección de un polo → un pulsador al neutro (fase-neutro).
  // Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT45) {
    type Nodo = { comp: string; borne: string }[];
    const t = poner("fuente.trifasica", "");
    let linea: Nodo[] = ["L1", "L2", "L3"].map((b) => {
      const nodo: Nodo = [{ comp: t, borne: b }];
      nodos.push(nodo);
      return nodo;
    });
    const tres = ["proteccion.termomagnetica_tripolar", "proteccion.guardamotor", "proteccion.fusible_tripolar", "maniobra.seccionador", "proteccion.diferencial_tripolar", "proteccion.termico"];
    /** Una de 3 polos (o dos en paralelo) entre `linea` y una nueva. */
    const enSerie = (ids: string[]) => {
      const nueva: Nodo[] = [[], [], []];
      nodos.push(...nueva);
      for (const id of ids)
        ["1", "3", "5"].forEach((b, k) => {
          linea[k]!.push({ comp: id, borne: b });
          nueva[k]!.push({ comp: id, borne: String(Number(b) + 1) });
        });
      linea = nueva;
    };
    for (let i = entero(0, 2); i > 0; i--) enSerie([poner(elegir(tres), r() < 0.1 ? "" : `Q${20 + i}`)]);
    if (r() < 0.3) {
      const tipo = elegir(tres);
      enSerie([poner(tipo, "Q31"), poner(tipo, "Q32")]);
    }
    if (r() < 0.3) {
      for (const k of [0, 2]) {
        const f = poner("proteccion.fusible", `F3${k + 1}`);
        const abajo: Nodo = [{ comp: f, borne: "2" }];
        nodos.push(abajo);
        linea[k]!.push({ comp: f, borne: "1" });
        linea[k] = abajo;
      }
    }
    const derecho = poner("contactor.principal", `K${entero(1, bobinas)}`);
    const cruzado = poner("contactor.principal", `K${entero(1, bobinas)}`);
    const salida: Nodo[] = [[], [], []];
    nodos.push(...salida);
    ["1", "3", "5"].forEach((b, k) => linea[k]!.push({ comp: derecho, borne: b }, { comp: cruzado, borne: b }));
    ["2", "4", "6"].forEach((b, k) => {
      salida[k]!.push({ comp: derecho, borne: b });
      salida[2 - k]!.push({ comp: cruzado, borne: b });
    });
    if (r() < 0.4) {
      const m = poner("motor.trifasico", "M45");
      salida.forEach((nodo, k) => nodo.push({ comp: m, borne: "UVW"[k]! }));
    }
    if (r() < 0.5) {
      const q = poner(elegir(["proteccion.fusible", "proteccion.termomagnetica_unipolar", "proteccion.fusible_tripolar"]), "F40");
      const s = poner("pulsador.na", "S40");
      pulsadores.push(s);
      nodos[0]!.push({ comp: q, borne: "1" });
      nodos.push([{ comp: q, borne: "2" }, { comp: s, borne: "13" }]);
      nodos[1]!.push({ comp: s, borne: "14" });
    }
  }
  // Solo en el lote de T46: relés de fases que miden L1, L2 y L3 en un orden al azar (a veces con una
  // fase de menos, o a través de su propio 11-12 u 11-14: el lazo), un relé de sobrecorriente en serie
  // con las fases, y contactos 11-14 y 11-12 con la etiqueta de su relé o de otra cosa (una K, el
  // térmico F2), como 95-96 y 97-98 con la de un relé. Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT46) {
    type Nodo = { comp: string; borne: string }[];
    const fases: Nodo[] = [nodos[0]!, ...deFases];
    const ponerEn = (nodo: Nodo | undefined, comp: string, borne: string) => {
      if (nodo) nodo.push({ comp, borne });
    };
    const etiquetaDeContacto = (propia: string) => (r() < 0.7 ? propia : elegir(["K1", "F2", "F5", "F7", "F6"]));
    for (let i = entero(1, 2); i > 0; i--) {
      const etiqueta = r() < 0.1 ? "" : `F${4 + i}`;
      const rel = poner("rele.fases", etiqueta);
      const orden = [...fases];
      for (let k = orden.length - 1; k > 0; k--) {
        const j = entero(0, k);
        [orden[k], orden[j]] = [orden[j]!, orden[k]!];
      }
      const lazo = r() < 0.25 ? elegir(["rele.contacto_nc", "rele.contacto_na"]) : null;
      orden.forEach((nodo, k) => {
        const borne = `L${k + 1}`;
        if (k === 0 && lazo) {
          // El lazo: L1 del relé llega por su propio contacto.
          const c = poner(lazo, etiqueta);
          const medio: Nodo = [{ comp: c, borne: lazo === "rele.contacto_nc" ? "12" : "14" }, { comp: rel, borne }];
          nodos.push(medio);
          nodo.push({ comp: c, borne: "11" });
          return;
        }
        if (r() < 0.12) return; // una fase de menos
        ponerEn(r() < 0.85 ? nodo : elegir(nodos), rel, borne);
      });
      for (let k = entero(1, 3); k > 0; k--) {
        const tipo = elegir(["rele.contacto_na", "rele.contacto_nc"]);
        const c = poner(tipo, etiquetaDeContacto(etiqueta));
        ponerEn(r() < 0.6 ? nodos[0] : elegir(nodos), c, "11");
        ponerEn(elegir(nodos), c, tipo === "rele.contacto_na" ? "14" : "12");
      }
    }
    if (r() < 0.8) {
      const f = poner("proteccion.sobrecorriente", r() < 0.1 ? "" : "F7");
      ["1", "3", "5"].forEach((b, k) => {
        fases[k]!.push({ comp: f, borne: b });
        const abajo: Nodo = [{ comp: f, borne: String(Number(b) + 1) }];
        nodos.push(abajo);
        if (r() < 0.5) elegir(nodos).push(...abajo.splice(0));
      });
      for (let k = entero(1, 2); k > 0; k--) {
        const tipo = elegir(["rele.contacto_na", "rele.contacto_nc"]);
        const c = poner(tipo, etiquetaDeContacto("F7"));
        ponerEn(r() < 0.6 ? nodos[0] : elegir(nodos), c, "11");
        ponerEn(elegir(nodos), c, tipo === "rele.contacto_na" ? "14" : "12");
      }
    }
    if (r() < 0.4) {
      const tipo = elegir(["termico.contacto_nc", "termico.contacto_na"]);
      const c = poner(tipo, elegir(["F5", "F7"]));
      ponerEn(nodos[0], c, tipo === "termico.contacto_nc" ? "95" : "97");
      ponerEn(elegir(nodos), c, tipo === "termico.contacto_nc" ? "96" : "98");
    }
  }
  // Solo en el lote de T49: sistemas. Un trafo T1 y a veces un trifásico T2 y una G conmutada, con el
  // primario o la entrada en L1-N; cada borne de salida con su nodo. A veces una carga o una bobina en
  // una salida (entre una fase y el neutro de esa fuente, o de otra o de la red); de 0 a 3 uniones entre
  // un borne de salida y la red u otra salida, por cable, por un pulsador o por un fusible (la segunda
  // puede cerrar un lazo); y en T2, a veces un motor con fases de T2 y de la red. Fuera del recorrido de
  // arriba: los otros lotes no cambian. T50: el primario de T2 va a L1, L2 y L3 de la trifásica (sin
  // consumir azar: el lote es el mismo); sin trifásica, T2 queda sin tensión.
  if (conT49) {
    type Nodo = { comp: string; borne: string }[];
    const salidas: { fases: Nodo[]; neutro: Nodo }[] = [];
    const salida = (id: string, fases: string[], neutro: string) => {
      const nodo = (borne: string): Nodo => {
        const x: Nodo = [{ comp: id, borne }];
        nodos.push(x);
        return x;
      };
      salidas.push({ fases: fases.map(nodo), neutro: nodo(neutro) });
    };
    const t1 = poner("transformador.monofasico", "T1");
    nodos[0]!.push({ comp: t1, borne: "1U1" });
    nodos[1]!.push({ comp: t1, borne: "1U2" });
    salida(t1, ["2U1"], "2U2");
    if (r() < 0.6) {
      const t2 = poner("transformador.trifasico", "T2");
      if (deFases.length === 2) [nodos[0]!, deFases[0]!, deFases[1]!].forEach((x, k) => x.push({ comp: t2, borne: `1${"UVW"[k]}` }));
      salida(t2, ["2U", "2V", "2W"], "2N");
    }
    if (r() < 0.6) {
      const g = poner("fuente.conmutada", "G1");
      nodos[0]!.push({ comp: g, borne: "L" });
      nodos[1]!.push({ comp: g, borne: "N" });
      salida(g, ["+V"], "-V");
    }
    for (const x of salidas) {
      if (r() >= 0.7) continue;
      const q = r() < 0.7 ? x : null;
      const tipo = r() < 0.5 ? "senalizacion.lampara" : "contactor.bobina";
      const c = poner(tipo, tipo === "contactor.bobina" ? `K${entero(1, bobinas)}` : `H${40 + salidas.indexOf(x)}`);
      const [b1, b2] = tipo === "contactor.bobina" ? ["A1", "A2"] : ["X1", "X2"];
      elegir(x.fases).push({ comp: c, borne: b1 });
      (q ? q.neutro : r() < 0.5 ? nodos[1]! : elegir(elegir(salidas).fases)).push({ comp: c, borne: b2 });
    }
    const deSalida = salidas.flatMap((x) => [...x.fases, x.neutro]);
    for (let i = entero(0, 3); i > 0; i--) {
      const a = elegir(deSalida);
      const b = r() < 0.5 ? elegir([nodos[0]!, nodos[1]!]) : elegir(deSalida);
      const modo = r();
      if (modo < 0.3) {
        const sx = poner("pulsador.na", `S${50 + i}`);
        pulsadores.push(sx);
        a.push({ comp: sx, borne: "13" });
        b.push({ comp: sx, borne: "14" });
      } else if (modo < 0.5) {
        const f = poner("proteccion.fusible", `F5${i}`);
        a.push({ comp: f, borne: "1" });
        b.push({ comp: f, borne: "2" });
      } else b.push({ ...a[0]! });
    }
    if (salidas.length > 1 && salidas[1]!.fases.length === 3 && r() < 0.5) {
      const m = poner("motor.trifasico", "M49");
      ["U", "V", "W"].forEach((borne, k) => (r() < 0.3 ? nodos[0]! : salidas[1]!.fases[k]!).push({ comp: m, borne }));
    }
  }
  // Solo en el lote de T50: salidas condicionadas. Una cadena de monos desde L1-N (a veces con los dos
  // bornes de la entrada en L1), dos monos que se alimentan entre sí (a veces uno con un pulsador desde
  // la red), y con la trifásica una cadena de trifásicos con las fases a veces cruzadas o con una de
  // menos, un motor y un relé de fases al final, un motor con fases de la red y de T55, y a veces otro
  // trifásico con la misma etiqueta. Cada
  // tramo de una entrada, directo, por un pulsador o por un polo de un principal. En cada salida, a
  // veces una lámpara, un corto por pulsador o fusible, una unión con la red (neutro con N, o fase con
  // L1 por un pulsador) o un lazo con la red por un fusible. Fuera del recorrido de arriba: los otros
  // lotes no cambian.
  if (conT50) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const pulsador = (a: Nodo, b: Nodo) => {
      const sx = poner("pulsador.na", `S${60 + pulsadores.length}`);
      pulsadores.push(sx);
      a.push({ comp: sx, borne: "13" });
      b.push({ comp: sx, borne: "14" });
    };
    const llevar = (desde: Nodo, comp: string, borne: string) => {
      const m = r();
      if (m < 0.6) desde.push({ comp, borne });
      else if (m < 0.85) pulsador(desde, nuevo({ comp, borne }));
      else {
        const k = poner("contactor.principal", `K${entero(1, bobinas)}`);
        desde.push({ comp: k, borne: "1" });
        nuevo({ comp: k, borne: "2" }, { comp, borne });
      }
    };
    const salidas: { fases: Nodo[]; neutro: Nodo }[] = [];
    const mono = (etiqueta: string, a: Nodo | null, b: Nodo | null) => {
      const t = poner("transformador.monofasico", etiqueta);
      if (a) llevar(a, t, "1U1");
      if (b) llevar(b, t, "1U2");
      const x = { fases: [nuevo({ comp: t, borne: "2U1" })], neutro: nuevo({ comp: t, borne: "2U2" }) };
      salidas.push(x);
      return { t, x };
    };
    const m1 = mono("T51", nodos[0]!, r() < 0.15 ? nodos[0]! : nodos[1]!);
    if (r() < 0.7) mono("T52", m1.x.fases[0]!, m1.x.neutro);
    if (r() < 0.5) {
      const a = mono("T53", null, null);
      const b = mono("T54", a.x.fases[0]!, a.x.neutro);
      if (r() < 0.5) {
        llevar(b.x.fases[0]!, a.t, "1U1");
        llevar(b.x.neutro, a.t, "1U2");
      } else {
        // Arranca con un pulsador de L1 a la fase de T54; después T54 alimenta la entrada de T53.
        pulsador(nodos[0]!, b.x.fases[0]!);
        b.x.fases[0]!.push({ comp: a.t, borne: "1U1" });
        nodos[1]!.push({ comp: a.t, borne: "1U2" });
      }
    }
    if (deFases.length === 2) {
      const red = [nodos[0]!, deFases[0]!, deFases[1]!];
      const tri = (etiqueta: string, fases: (Nodo | null)[]) => {
        const t = poner("transformador.trifasico", etiqueta);
        fases.forEach((x, k) => {
          if (x) llevar(x, t, `1${"UVW"[k]}`);
        });
        const x = { fases: ["2U", "2V", "2W"].map((borne) => nuevo({ comp: t, borne })), neutro: nuevo({ comp: t, borne: "2N" }) };
        salidas.push(x);
        return x;
      };
      const cruzar = (xs: Nodo[]): Nodo[] => (r() < 0.35 ? [xs[0]!, xs[2]!, xs[1]!] : xs);
      const falta = r() < 0.15 ? entero(0, 2) : -1;
      const a = tri("T55", cruzar(red).map((x, k) => (k === falta ? null : x)));
      const b = tri("T56", cruzar(a.fases));
      if (r() < 0.7) {
        const m = poner("motor.trifasico", "M50");
        ["U", "V", "W"].forEach((borne, k) => b.fases[k]!.push({ comp: m, borne }));
      }
      if (r() < 0.4) {
        const f = poner("rele.fases", "F50");
        b.fases.forEach((x, k) => x.push({ comp: f, borne: `L${k + 1}` }));
      }
      if (r() < 0.3) {
        // Fases mezcladas: L1 de la red y dos de T55 (falta de fase, T49).
        const m = poner("motor.trifasico", "M51");
        [red[0]!, a.fases[1]!, a.fases[2]!].forEach((x, k) => x.push({ comp: m, borne: "UVW"[k]! }));
      }
      if (r() < 0.15) tri("T55", cruzar(red));
    }
    for (const x of salidas) {
      const fase = elegir(x.fases);
      const m = r();
      if (m < 0.35) {
        const h = poner("senalizacion.lampara", `H${50 + salidas.indexOf(x)}`);
        fase.push({ comp: h, borne: "X1" });
        x.neutro.push({ comp: h, borne: "X2" });
      } else if (m < 0.5) pulsador(fase, x.neutro);
      else if (m < 0.6) {
        const f = poner("proteccion.fusible", `F6${salidas.indexOf(x)}`);
        fase.push({ comp: f, borne: "1" });
        x.neutro.push({ comp: f, borne: "2" });
      } else if (m < 0.7) nodos[1]!.push({ ...x.neutro[0]! });
      else if (m < 0.78) pulsador(nodos[0]!, fase);
      else if (m < 0.88) {
        // Un lazo con la red: el neutro con N y la fase con L1 por un fusible, que lo corta.
        nodos[1]!.push({ ...x.neutro[0]! });
        const f = poner("proteccion.fusible", `F7${salidas.indexOf(x)}`);
        nodos[0]!.push({ comp: f, borne: "1" });
        fase.push({ comp: f, borne: "2" });
      }
    }
  }
  // Solo en el lote de T51: corriente (D-6c-2 A, D-T51-1 A). Una G de continua G61 siempre; a veces una
  // conmutada G62 y un mono T61 desde L1-N y un mono T62 desde G61 (no enciende). De 3 a 6 cargas (sensor,
  // motor de continua, lámpara, bobina, electroválvula o la entrada de un mono T6x), cada una entre una
  // fase de alguna fuente (directo o por un pulsador) y un neutro de alguna, o a veces otra fase (mixta).
  // El sensor lleva BK a una lámpara al neutro de G61. A veces M de G61 a N (unión por los neutros) y a
  // veces L+ con L1 por un pulsador (unión fase-fase). Fuera del recorrido de arriba: los otros lotes no
  // cambian.
  if (conT51) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const pulsador = (a: Nodo, b: Nodo) => {
      const sx = poner("pulsador.na", `S${70 + pulsadores.length}`);
      pulsadores.push(sx);
      a.push({ comp: sx, borne: "13" });
      b.push({ comp: sx, borne: "14" });
    };
    const fases: Nodo[] = [nodos[0]!];
    const neutros: Nodo[] = [nodos[1]!];
    const fuente = (tipo: string, etiqueta: string, entrada: [string, string] | null, desde: [Nodo, Nodo] | null, fase: string, neutro: string) => {
      const g = poner(tipo, etiqueta);
      if (entrada && desde) {
        desde[0].push({ comp: g, borne: entrada[0] });
        desde[1].push({ comp: g, borne: entrada[1] });
      }
      const x = { fase: nuevo({ comp: g, borne: fase }), neutro: nuevo({ comp: g, borne: neutro }) };
      fases.push(x.fase);
      neutros.push(x.neutro);
      return x;
    };
    const g61 = fuente("fuente.continua", "G61", null, null, "L+", "M");
    if (r() < 0.6) fuente("fuente.conmutada", "G62", ["L", "N"], [nodos[0]!, nodos[1]!], "+V", "-V");
    if (r() < 0.6) fuente("transformador.monofasico", "T61", ["1U1", "1U2"], [nodos[0]!, nodos[1]!], "2U1", "2U2");
    if (r() < 0.4) fuente("transformador.monofasico", "T62", ["1U1", "1U2"], [g61.fase, g61.neutro], "2U1", "2U2");
    for (let i = entero(3, 6); i > 0; i--) {
      const tipo = elegir(["sensor.inductivo", "sensor.inductivo", "motor.continua", "motor.continua", "senalizacion.lampara", "contactor.bobina", "valvula.monoestable", "transformador.monofasico"]);
      const etiqueta = tipo === "contactor.bobina" ? `K${entero(1, bobinas)}` : tipo === "sensor.inductivo" ? `B${60 + i}` : tipo === "motor.continua" ? `M${60 + i}` : tipo === "valvula.monoestable" ? `Y${60 + i}` : tipo === "transformador.monofasico" ? `T${70 + i}` : `H${60 + i}`;
      const c = poner(tipo, r() < 0.1 ? "" : etiqueta);
      const [b1, b2] = tipo === "sensor.inductivo" ? ["BN", "BU"] : tipo === "senalizacion.lampara" ? ["X1", "X2"] : tipo === "transformador.monofasico" ? ["1U1", "1U2"] : ["A1", "A2"];
      const fase = elegir(fases);
      if (r() < 0.25) pulsador(fase, nuevo({ comp: c, borne: b1 }));
      else fase.push({ comp: c, borne: b1 });
      (r() < 0.15 ? elegir(fases) : elegir(neutros)).push({ comp: c, borne: b2 });
      if (tipo === "sensor.inductivo") {
        pulsadores.push(c);
        const h = poner("senalizacion.lampara", `H${70 + i}`);
        nuevo({ comp: c, borne: "BK" }, { comp: h, borne: "X1" });
        g61.neutro.push({ comp: h, borne: "X2" });
      }
    }
    if (r() < 0.4) nodos[1]!.push({ ...g61.neutro[0]! });
    if (r() < 0.2) pulsador(nodos[0]!, g61.fase);
  }
  // Solo en el lote de T52: sensores alimentados (docs/plan-T52.md). Una G de continua G81 siempre y a veces
  // un mono T81 desde L1-N (alterna). De 2 a 4 PNP, cada uno con su bobina K8x (A1 en BK, A2 en el − de su
  // fuente) y a veces un NA de esa K a una lámpara. El PNP va al derecho, al revés o con BN solo por su BK
  // (con un pulsador en paralelo); BU directo, suelto, por un pulsador NC o por un NC de alguna K8x (lazos).
  // Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT52) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const g = poner("fuente.continua", "G81");
    const fuentes: { mas: Nodo; menos: Nodo }[] = [{ mas: nuevo({ comp: g, borne: "L+" }), menos: nuevo({ comp: g, borne: "M" }) }];
    if (r() < 0.5) {
      const t = poner("transformador.monofasico", "T81");
      nodos[0]!.push({ comp: t, borne: "1U1" });
      nodos[1]!.push({ comp: t, borne: "1U2" });
      fuentes.push({ mas: nuevo({ comp: t, borne: "2U1" }), menos: nuevo({ comp: t, borne: "2U2" }) });
    }
    const cuantos = entero(2, 4);
    for (let i = 1; i <= cuantos; i++) {
      const f = r() < 0.75 ? fuentes[0]! : elegir(fuentes);
      const b = poner("sensor.inductivo", r() < 0.1 ? "" : `B${80 + i}`);
      pulsadores.push(b);
      const k = poner("contactor.bobina", `K${80 + i}`);
      const bk = nuevo({ comp: b, borne: "BK" }, { comp: k, borne: "A1" });
      f.menos.push({ comp: k, borne: "A2" });
      const lado = r();
      if (lado < 0.1) {
        // Al revés: BN en el − y BU en el +.
        f.menos.push({ comp: b, borne: "BN" });
        f.mas.push({ comp: b, borne: "BU" });
      } else {
        if (lado < 0.25) {
          // BN solo por su BK (BK al +), con un pulsador NA en paralelo desde el +.
          f.mas.push({ comp: b, borne: "BK" });
          bk.length = 0;
          f.mas.push({ comp: k, borne: "A1" });
          const sx = poner("pulsador.na", `S${80 + i}`);
          pulsadores.push(sx);
          f.mas.push({ comp: sx, borne: "13" });
          nuevo({ comp: sx, borne: "14" }, { comp: b, borne: "BN" });
        } else f.mas.push({ comp: b, borne: "BN" });
        const bu = r();
        if (bu < 0.1) {
          // BU suelto.
        } else if (bu < 0.3) {
          const sx = poner("pulsador.nc", `S${90 + i}`);
          pulsadores.push(sx);
          nuevo({ comp: b, borne: "BU" }, { comp: sx, borne: "11" });
          f.menos.push({ comp: sx, borne: "12" });
        } else if (bu < 0.55) {
          const kn = poner("contactor.auxiliar_nc", `K${80 + entero(1, cuantos)}`);
          nuevo({ comp: b, borne: "BU" }, { comp: kn, borne: "21" });
          f.menos.push({ comp: kn, borne: "22" });
        } else f.menos.push({ comp: b, borne: "BU" });
      }
      if (r() < 0.5) {
        const ka = poner("contactor.auxiliar_na", `K${80 + i}`);
        const h = poner("senalizacion.lampara", `H${80 + i}`);
        f.mas.push({ comp: ka, borne: "13" });
        nuevo({ comp: ka, borne: "14" }, { comp: h, borne: "X1" });
        f.menos.push({ comp: h, borne: "X2" });
      }
    }
  }
  // Solo en el lote de T53: finales de carrera conmutados (docs/plan-T53.md). De 2 a 4 S10x, cada uno con
  // el 11 a la fase, por un NC de alguna K10x o al 12 o al 14 de uno anterior (cadena). El 12 y el 14 van
  // cada uno a su lámpara H o a su bobina K10x (A2 al neutro), al neutro (corto por ese polo), sueltos o
  // juntos; a veces un NA de la K10x del 14 entre el 11 y el 14 (retención).
  // Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT53) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const cuantos = entero(2, 4);
    const salidas: Nodo[] = [];
    for (let i = 1; i <= cuantos; i++) {
      const s = poner("mando.final_conmutado", r() < 0.1 ? "" : `S${100 + i}`);
      pulsadores.push(s);
      const entrada = r();
      let once: Nodo;
      if (entrada < 0.55 || salidas.length === 0) once = nodos[0]!;
      else if (entrada < 0.75) {
        const kn = poner("contactor.auxiliar_nc", `K${100 + entero(1, cuantos)}`);
        nodos[0]!.push({ comp: kn, borne: "21" });
        once = nuevo({ comp: kn, borne: "22" });
      } else once = elegir(salidas);
      once.push({ comp: s, borne: "11" });
      const salida = (borne: string): Nodo => {
        const d = r();
        if (d < 0.35) {
          const h = poner("senalizacion.lampara", `H${100 + i}`);
          nodos[1]!.push({ comp: h, borne: "X2" });
          return nuevo({ comp: s, borne }, { comp: h, borne: "X1" });
        }
        if (d < 0.75) {
          const k = poner("contactor.bobina", `K${100 + i}`);
          nodos[1]!.push({ comp: k, borne: "A2" });
          return nuevo({ comp: s, borne }, { comp: k, borne: "A1" });
        }
        if (d < 0.82) {
          nodos[1]!.push({ comp: s, borne });
          return nodos[1]!;
        }
        return nuevo({ comp: s, borne });
      };
      const doce = salida("12");
      if (r() < 0.1) {
        doce.push({ comp: s, borne: "14" });
        salidas.push(doce);
      } else {
        const catorce = salida("14");
        salidas.push(doce, catorce);
        if (r() < 0.3) {
          const ka = poner("contactor.auxiliar_na", `K${100 + i}`);
          once.push({ comp: ka, borne: "13" });
          catorce.push({ comp: ka, borne: "14" });
        }
      }
    }
  }
  // Solo en el lote de T55: relés temporizadores (docs/plan-T55.md). De 2 a 4 KT11x, de un tipo o del otro
  // (con su tiempo desde T56), A2 al neutro y A1 por un pulsador S11x o por la salida de
  // uno anterior (cadena). Su 15-16-18: el 15 a la fase o a la salida de otro; el 16 y el 18 a una lámpara,
  // a una K11x, al neutro (corto por ese polo), sueltos o al A1 de su propia bobina (por el 18, retención;
  // por el 16, intermitente desde T56; sin reloj oscilaba). Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT55) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const cuantos = entero(2, 4);
    const salidas: Nodo[] = [];
    for (let i = 1; i <= cuantos; i++) {
      const conexion = r() < 0.5;
      const etiqueta = `KT${110 + i}`;
      const kt = poner(conexion ? "kt.bobina_conexion" : "kt.bobina_desconexion", etiqueta);
      // T56: su tiempo, de pocos valores (así coinciden vencimientos); a veces sin él o con uno que no vale (5 s).
      const tiempo = elegir(["1", "1", "0,5", "1.5", "2", "", "x"]);
      if (tiempo !== "") componentes[componentes.length - 1]!.params = { tiempo };
      const c = poner(conexion ? "kt.conmutado_conexion" : "kt.conmutado_desconexion", r() < 0.05 ? "" : etiqueta);
      nodos[1]!.push({ comp: kt, borne: "A2" });
      let a1: Nodo;
      if (r() < 0.7 || salidas.length === 0) {
        const s = poner("pulsador.na", `S${110 + i}`);
        pulsadores.push(s);
        nodos[0]!.push({ comp: s, borne: "13" });
        a1 = nuevo({ comp: s, borne: "14" });
      } else a1 = elegir(salidas);
      a1.push({ comp: kt, borne: "A1" });
      (r() < 0.7 || salidas.length === 0 ? nodos[0]! : elegir(salidas)).push({ comp: c, borne: "15" });
      const salida = (borne: string): Nodo => {
        const d = r();
        if (d < 0.3) {
          const h = poner("senalizacion.lampara", `H${110 + i}`);
          nodos[1]!.push({ comp: h, borne: "X2" });
          return nuevo({ comp: c, borne }, { comp: h, borne: "X1" });
        }
        if (d < 0.6) {
          const k = poner("contactor.bobina", `K${110 + i}`);
          nodos[1]!.push({ comp: k, borne: "A2" });
          return nuevo({ comp: c, borne }, { comp: k, borne: "A1" });
        }
        if (d < 0.67) {
          nodos[1]!.push({ comp: c, borne });
          return nodos[1]!;
        }
        if (d < 0.8) {
          a1.push({ comp: c, borne });
          return a1;
        }
        return nuevo({ comp: c, borne });
      };
      salidas.push(salida("16"), salida("18"));
    }
  }
  // Solo en el lote de T60: falta de fase con retardo. Una trifásica propia, a veces sin una fase → 0 a 2 de 3
  // polos en serie (guardamotor, 51, térmico, TM, seccionador o fusible; a veces dos en paralelo) → el principal
  // de K60 → a veces el térmico F60 → 1 o 2 motores (a veces sin un cable) y a veces el de 6 en triángulo. Mando:
  // L1 → a veces el 95-96 de F60 → S60 (a veces con la retención de K60) → K60 y a veces KT60 (5 o 10 s), con su
  // 15-18 a una lámpara. Fuera del recorrido de arriba: los otros lotes no cambian.
  if (conT60) {
    type Nodo = { comp: string; borne: string }[];
    const nuevo = (...bs: Nodo): Nodo => {
      nodos.push(bs);
      return bs;
    };
    const t = poner("fuente.trifasica", "");
    const falta = r() < 0.5 ? entero(0, 2) : -1;
    let linea: Nodo[] = [0, 1, 2].map((k) => nuevo(...(k === falta ? [] : [{ comp: t, borne: `L${k + 1}` }])));
    const tres = ["proteccion.guardamotor", "proteccion.sobrecorriente", "proteccion.termico", "proteccion.termomagnetica_tripolar", "maniobra.seccionador", "proteccion.fusible_tripolar"];
    /** Una de 3 polos (o dos en paralelo) entre `linea` y una nueva. */
    const enSerie = (ids: string[]) => {
      const nueva: Nodo[] = [nuevo(), nuevo(), nuevo()];
      for (const id of ids)
        ["1", "3", "5"].forEach((b, k) => {
          linea[k]!.push({ comp: id, borne: b });
          nueva[k]!.push({ comp: id, borne: String(Number(b) + 1) });
        });
      linea = nueva;
    };
    for (let i = entero(0, 2); i > 0; i--) enSerie([poner(elegir(tres), r() < 0.1 ? "" : `Q${60 + i}`)]);
    if (r() < 0.25) {
      const tipo = elegir(tres);
      enSerie([poner(tipo, "Q66"), poner(tipo, "Q67")]);
    }
    enSerie([poner("contactor.principal", "K60")]);
    const conF = r() < 0.6;
    if (conF) enSerie([poner("proteccion.termico", "F60")]);
    for (let i = entero(1, 2); i > 0; i--) {
      const m = poner("motor.trifasico", r() < 0.1 ? "" : `M${60 + i}`);
      linea.forEach((nodo, k) => {
        if (r() >= 0.1) nodo.push({ comp: m, borne: "UVW"[k]! });
      });
    }
    if (r() < 0.3) {
      const m = poner("motor.estrella_triangulo", "M69");
      ["U1", "V1", "W1"].forEach((b, k) => linea[k]!.push({ comp: m, borne: b }));
      ["W2", "U2", "V2"].forEach((b, k) => linea[k]!.push({ comp: m, borne: b }));
    }
    const s = poner("pulsador.na", "S60");
    pulsadores.push(s);
    let desde = nodos[0]!;
    if (conF && r() < 0.7) {
      const c = poner("termico.contacto_nc", "F60");
      desde.push({ comp: c, borne: "95" });
      desde = nuevo({ comp: c, borne: "96" });
    }
    desde.push({ comp: s, borne: "13" });
    const a1 = nuevo({ comp: s, borne: "14" });
    const k = poner("contactor.bobina", "K60");
    a1.push({ comp: k, borne: "A1" });
    nodos[1]!.push({ comp: k, borne: "A2" });
    if (r() < 0.5) {
      const ret = poner("contactor.auxiliar_na", "K60");
      desde.push({ comp: ret, borne: "13" });
      a1.push({ comp: ret, borne: "14" });
    }
    if (r() < 0.4) {
      const kt = poner("kt.bobina_conexion", "KT60");
      componentes[componentes.length - 1]!.params = { tiempo: elegir(["10", "10", "5"]) };
      a1.push({ comp: kt, borne: "A1" });
      nodos[1]!.push({ comp: kt, borne: "A2" });
      const c = poner("kt.conmutado_conexion", "KT60");
      const h = poner("senalizacion.lampara", "H60");
      nodos[0]!.push({ comp: c, borne: "15" });
      nuevo({ comp: c, borne: "18" }, { comp: h, borne: "X1" });
      nodos[1]!.push({ comp: h, borne: "X2" });
    }
  }
  const cables: Cable[] = [];
  for (const nodo of nodos) {
    for (let i = 1; i < nodo.length; i++) {
      cables.push({ id: `w${cables.length + 1}`, desde: { tipo: "borne", ...nodo[i - 1]! }, hasta: { tipo: "borne", ...nodo[i]! }, codos: [] });
    }
  }
  const tope = r() < 0.2 ? entero(0, 4) : undefined;
  return { hoja: { nombre: `Azar ${n}`, componentes, cables }, pulsadores, ...(tope === undefined ? {} : { tope }) };
}
