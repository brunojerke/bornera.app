// Motor contra el cálculo lento (T30, ajuste 7): 200 circuitos chicos al azar,
// con semilla fija, y pulsaciones al azar. Después de entrar y de cada pulsar
// o soltar, los dos tienen que dar lo mismo: bobinas, contactos, cargas,
// potenciales, detención y avisos. Además se exige que el lote cubra cada caso
// (estable con algo prendido, carrera, cargas en serie, oscila, tope y corto).
import { describe, expect, it } from "vitest";
import { buscarSimbolo } from "../symbols";
import { accionDe, avanzar, diagnosticoSistemas, iniciar, pausar, paso, proximo, pulsar, reanudar, sensores, soltar, tocar, type Simulacion } from "./motor";
import { armarNetlist } from "./netlist";
import { azar, generar } from "./prueba-azar";
import { SimulacionLenta } from "./prueba-motor";

const SEMILLA = 30;
/** Lote con polos (T34): trifásica y contactores principales; semilla propia, el de arriba no cambia. */
const SEMILLA_POLOS = 34;
/** Lote con mando y protecciones (T36): los otros dos no cambian. */
const SEMILLA_MANDO = 36;
/** Lote con sensores y electroválvulas (T40), sobre el de T36: los otros tres no cambian. */
const SEMILLA_T40 = 40;
/** Lote con motores trifásicos de 3 y 6 bornes (T43), sobre el de polos: los otros cuatro no cambian. */
const SEMILLA_T43 = 43;
/** Lote con clics en protecciones (T44), con el generador de T43 más el mando: los otros cinco no cambian. */
const SEMILLA_T44 = 44;
/** Lote con cortos detrás de protecciones (T45), con el generador de T44 más su bloque: los otros seis no cambian. */
const SEMILLA_T45 = 45;
/** Lote con relés de fases y de sobrecorriente (T46), con el generador de T45 más su bloque: los otros siete no cambian. */
const SEMILLA_T46 = 46;
/** Lote con sistemas (T49): trafos, una G, uniones y lazos, con el generador de T46 más su bloque: los otros ocho no cambian. */
const SEMILLA_T49 = 49;
/** Lote con salidas condicionadas (T50): cadenas, ciclos y fases cruzadas, con el generador de T49 más su bloque: los otros nueve no cambian. */
const SEMILLA_T50 = 50;
/** Lote con corriente (T51): G de continua, conmutada y monos, cargas de una o de las dos, uniones; solo su bloque: los otros diez no cambian. */
const SEMILLA_T51 = 51;
/** Lote con sensores alimentados (T52): G de continua y a veces un mono, PNP al derecho, al revés, por su BK, con BU suelto o por NC; solo su bloque: los otros once no cambian. */
const SEMILLA_T52 = 52;
/** Lote con finales de carrera conmutados (T53): 11 a la fase, por un NC o en cadena; 12 y 14 a cargas, al neutro, sueltos o juntos; retención; solo su bloque: los otros doce no cambian. */
const SEMILLA_T53 = 53;
/**
 * Lote con relés temporizadores (T55): KT de los dos tipos, en cadena, con retención e intermitentes por el 16; solo
 * su bloque: los otros trece no cambian. Desde T56, con su tiempo, `avanzar`, Pausa y Paso, y el reloj comparado.
 */
const SEMILLA_T55 = 55;
/**
 * Lote con falta de fase con retardo (T60): una trifásica a veces sin una fase, protecciones en serie y en paralelo,
 * el térmico F60 con su 95-96 en el mando o no, motores sin un cable y KT60 con S60; solo su bloque: los otros
 * catorce no cambian. Con clics en protecciones, `avanzar`, Pausa y Paso, y el reloj comparado.
 */
const SEMILLA_T60 = 60;
const CIRCUITOS = 200;
const ACCIONES = 10;

function foto(s: Simulacion) {
  return {
    pulsados: [...s.pulsados].sort(),
    tension: [...s.tension],
    conducen: [...s.conducen],
    encendidas: [...s.encendidas],
    posiciones: [...s.posiciones],
    potencialDeRed: [...s.potencialDeRed],
    giros: [...s.giros],
    fases: [...s.fases],
    sensores: [...s.sensores],
    alimentados: [...s.alimentados],
    protecciones: [...s.protecciones].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
    fundidos: [...s.fundidos].flatMap(([c, polos]) => [...polos].map((p) => `${c}|${p}`)).sort(),
    detenida: s.detenida,
    avisos: [...s.avisos],
    nuevos: [...s.nuevos],
  };
}

describe("motor contra el cálculo lento, al azar, con protecciones a mano (T44)", () => {
  it(`${CIRCUITOS} circuitos con polos, mando, protecciones y motores, con clics en protecciones y en los contactos del térmico, semilla ${SEMILLA_T44}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T44);
    const casos = { estable: 0, corto: 0, abrir: 0, cerrar: 0, disparar: 0, rearmar: 0, fundir: 0, reponer: 0, termicoPorContacto: 0, faltaPorClic: 0, disparoSinEfecto: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, true, false, true);
      const netlist = armarNetlist(hoja);
      const tocables = [...netlist.protecciones.map((p) => p.comp), ...netlist.protecciones.flatMap((p) => p.contactosTermico)];
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      for (let a = 0; a < 2 * ACCIONES; a++) {
        if (tocables.length > 0 && r() < 0.5) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.4, polo: Math.floor(r() * 3) };
          const accion = accionDe(s, comp, toque);
          if (accion) casos[accion]++;
          else if (!s.detenida) casos.disparoSinEfecto++;
          if (accion && !netlist.protecciones.some((p) => p.comp === comp)) casos.termicoPorContacto++;
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
          if (accion && s.nuevos.some((v) => v.tipo === "falta_fase")) casos.faltaPorClic++;
        } else {
          const cuales = pulsadores.filter(() => r() < 0.5);
          if (r() < 0.6) {
            s = pulsar(s, ...cuales);
            lenta.pulsar(...cuales);
          } else {
            s = soltar(s, ...cuales);
            lenta.soltar(...cuales);
          }
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
      }
      if (!s.detenida) casos.estable++;
      if (s.detenida?.tipo === "corto") casos.corto++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con cortos detrás de protecciones (T45)", () => {
  it(`${CIRCUITOS} circuitos con protecciones en serie y en paralelo, fusibles por fase, principales sin enclavamiento y fase-neutro en el mando, con clics en protecciones, semilla ${SEMILLA_T45}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T45);
    const casos = { estable: 0, corto: 0, alEntrar: 0, disparaTM: 0, disparaGuardamotor: 0, funde: 0, fundeParte: 0, faseNeutro: 0, variosALaVez: 0, vuelveADisparar: 0, seDetieneConProtecciones: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, true, false, true, true);
      const netlist = armarNetlist(hoja);
      const tocables = [...netlist.protecciones.map((p) => p.comp), ...netlist.protecciones.flatMap((p) => p.contactosTermico)];
      const cortan = new Set(netlist.protecciones.filter((p) => buscarSimbolo(p.tipo)!.corta).map((p) => p.comp));
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const contar = (accion: string | null, comp: string | null) => {
        const disparos = s.nuevos.filter((v) => v.tipo === "disparo_corto");
        if (disparos.length > 1) casos.variosALaVez++;
        for (const v of disparos) {
          if (v.clase === "maniobra") casos.disparaTM++;
          if (v.clase === "guardamotor") casos.disparaGuardamotor++;
          if (v.clase === "fusible") casos.funde++;
          if (v.clase === "fusible" && v.polos.length < netlist.protecciones.find((p) => p.comp === v.comp)!.polos.length) casos.fundeParte++;
          if (v.nombres.includes("N")) casos.faseNeutro++;
          if (accion !== null && v.comp === comp) casos.vuelveADisparar++;
        }
        if (s.detenida?.tipo === "corto" && cortan.size > 0) casos.seDetieneConProtecciones++;
      };
      if (s.nuevos.some((v) => v.tipo === "disparo_corto")) casos.alEntrar++;
      contar(null, null);
      for (let a = 0; a < 2 * ACCIONES; a++) {
        if (tocables.length > 0 && r() < 0.4) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.3, polo: Math.floor(r() * 3) };
          const accion = accionDe(s, comp, toque);
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
          contar(accion === "rearmar" || accion === "reponer" || accion === "cerrar" ? accion : null, comp);
        } else {
          const cuales = pulsadores.filter(() => r() < 0.5);
          if (r() < 0.6) {
            s = pulsar(s, ...cuales);
            lenta.pulsar(...cuales);
          } else {
            s = soltar(s, ...cuales);
            lenta.soltar(...cuales);
          }
          contar(null, null);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
      }
      if (!s.detenida) casos.estable++;
      if (s.detenida?.tipo === "corto") casos.corto++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con sensores y electroválvulas (T40)", () => {
  it(`${CIRCUITOS} circuitos con sensores, presostato, termostato, electroválvulas, motor de continua y diferencial 3P, semilla ${SEMILLA_T40}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T40);
    // T51: todo es de la red (alterna): el sensor y el motor de continua no encienden y avisan («corriente»).
    const casos = { estable: 0, encendida: 0, serie: 0, oscila: 0, corto: 0, dos_bobinas: 0, corriente: 0, sensorAccionado: 0, en14: 0, vuelveA12: 0, monoAccionada: 0, quietaAlDetenerse: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, true, true);
      const netlist = armarNetlist(hoja);
      const tipoDe = (comp: string) => hoja.componentes.find((k) => k.id === comp)!.tipo;
      const sensores = netlist.cargas.flatMap((c, i) => (tipoDe(c.comp).startsWith("sensor.") ? [i] : []));
      const sensoresComp = pulsadores.filter((p) => /^sensor\.(inductivo|capacitivo|fotoelectrico)$/.test(tipoDe(p)));
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      for (let a = 0; a < ACCIONES; a++) {
        const antes = s.posiciones;
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.encendidas.some((x) => x)) casos.encendida++;
        expect(sensores.some((k) => s.encendidas[k]), `circuito ${n}, acción ${a}: un sensor encendido con alterna`).toBe(false);
        if (sensoresComp.some((p) => s.pulsados.has(p))) casos.sensorAccionado++;
        netlist.valvulas.forEach((v, i) => {
          if (v.biestable && !antes[i] && s.posiciones[i]) casos.en14++;
          if (v.biestable && antes[i] && !s.posiciones[i]) casos.vuelveA12++;
          if (!v.biestable && s.posiciones[i]) casos.monoAccionada++;
          // Detenida, la biestable queda en la última estable (ajuste 2 de Bruno).
          if (v.biestable && s.detenida && s.nuevos.length > 0) {
            expect(s.posiciones[i], `circuito ${n}, acción ${a}: biestable al detenerse`).toBe(antes[i]);
            casos.quietaAlDetenerse++;
          }
        });
      }
      if (!s.detenida) casos.estable++;
      for (const v of s.avisos) if (v.tipo in casos) casos[v.tipo as keyof typeof casos]++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con mando y protecciones (T36)", () => {
  it(`${CIRCUITOS} circuitos con enclavados, protecciones, térmico y bocina, semilla ${SEMILLA_MANDO}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_MANDO);
    const casos = { estable: 0, encendida: 0, carrera: 0, serie: 0, oscila: 0, tope: 0, corto: 0, proteccionConTension: 0, enclavadoAccionado: 0, bocinaEncendida: 0, termicoNA: 0, disparoAlEntrar: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, true);
      const netlist = armarNetlist(hoja);
      const tipoDe = (comp: string) => hoja.componentes.find((k) => k.id === comp)!.tipo;
      const protecciones = netlist.contactos.flatMap((c, i) => (c.accionamiento === null ? [i] : []));
      const bocinas = netlist.cargas.flatMap((c, i) => (tipoDe(c.comp) === "senalizacion.bocina" ? [i] : []));
      const enclavados = pulsadores.filter((p) => buscarSimbolo(tipoDe(p))!.accionamiento === "manual_enclavado");
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      // Las protecciones conducen salvo las que disparó o fundió un corto (T45; este lote no las toca); 97-98 no
      // conduce nunca (el térmico no corta un corto y nadie lo dispara acá).
      const porCorto = (i: number) => {
        const c = netlist.contactos[i]!;
        return s.protecciones.get(c.comp) === "disparada" || (s.fundidos.get(c.comp)?.has(c.polo) ?? false);
      };
      for (const i of protecciones) expect(s.conducen[i], `circuito ${n}, protección`).toBe(!porCorto(i));
      if (protecciones.some(porCorto)) casos.disparoAlEntrar++;
      for (const [i, c] of netlist.contactos.entries()) if (c.accionamiento === "termico") expect(s.conducen[i], `circuito ${n}, térmico`).toBe(!c.na);
      if (netlist.contactos.some((c) => c.accionamiento === "termico" && c.na)) casos.termicoNA++;
      for (let a = 0; a < ACCIONES; a++) {
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.encendidas.some((x) => x)) casos.encendida++;
        if (bocinas.some((k) => s.encendidas[k])) casos.bocinaEncendida++;
        if (enclavados.some((p) => s.pulsados.has(p))) casos.enclavadoAccionado++;
        if (!s.detenida && protecciones.some((i) => s.potencialDeRed[netlist.contactos[i]!.a] !== null)) casos.proteccionConTension++;
      }
      if (!s.detenida) casos.estable++;
      for (const v of s.avisos) if (v.tipo !== "dos_bobinas" && v.tipo !== "falta_fase" && v.tipo !== "disparo" && v.tipo !== "fundido" && v.tipo !== "disparo_corto" && v.tipo !== "rele_fases" && v.tipo !== "corriente" && v.tipo !== "sin_alimentacion" && v.tipo !== "disparo_falta") casos[v.tipo]++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con motores trifásicos (T43)", () => {
  it(`${CIRCUITOS} circuitos con motores de 3 y 6 bornes sobre la trifásica y los principales, semilla ${SEMILLA_T43}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T43);
    const casos = { estable: 0, corto: 0, horario: 0, antihorario: 0, cambiaDeGiro: 0, faltaFase: 0, faltaDosVeces: 0, estrellaGira: 0, trianguloGira: 0, seisSinPuentes: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, false, false, true);
      const netlist = armarNetlist(hoja);
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const mirar = () => {
        if (s.detenida) return;
        s.giros.forEach((g, i) => {
          if (g === 1) casos.horario++;
          if (g === -1) casos.antihorario++;
          const m = netlist.motores[i]!;
          if (m.redes.length !== 6) return;
          const [u1, v1, w1, u2, v2, w2] = m.redes;
          const estrella = u2! >= 0 && u2 === v2 && v2 === w2;
          const triangulo = u1! >= 0 && v1! >= 0 && w1! >= 0 && u1 === w2 && v1 === u2 && w1 === v2;
          if (g !== 0 && estrella) casos.estrellaGira++;
          if (g !== 0 && triangulo) casos.trianguloGira++;
          // Sin puentes y con tres fases distintas en U1, V1 y W1: quieto y sin aviso (D-6b-13 A).
          const fases = [u1!, v1!, w1!].map((red) => (red >= 0 ? s.potencialDeRed[red] : null));
          const tres = fases.every((p) => p !== null && p !== undefined && netlist.potenciales[p]!.papel === "fase") && new Set(fases).size === 3;
          if (!estrella && !triangulo && tres && u2 !== v2 && u2 !== w2 && v2 !== w2) {
            expect(g, `circuito ${n}: el de 6 sin puentes no gira`).toBe(0);
            casos.seisSinPuentes++;
          }
        });
      };
      mirar();
      for (let a = 0; a < ACCIONES; a++) {
        const antes = s.giros;
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.giros.some((g, i) => g !== antes[i])) casos.cambiaDeGiro++;
        mirar();
      }
      if (!s.detenida) casos.estable++;
      if (s.detenida?.tipo === "corto") casos.corto++;
      const faltas = s.avisos.filter((v) => v.tipo === "falta_fase").map((v) => (v.tipo === "falta_fase" ? v.comp : ""));
      casos.faltaFase += faltas.length;
      if (faltas.length > new Set(faltas).size) casos.faltaDosVeces++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con relés (T46)", () => {
  it(`${CIRCUITOS} circuitos con relés de fases (a veces con lazo), de sobrecorriente y contactos con etiquetas cruzadas, con clics en protecciones, semilla ${SEMILLA_T46}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T46);
    const casos = { estable: 0, releAccionado: 0, releEnReposo: 0, falta: 0, secuencia: 0, oscilaConRele: 0, cruzadaEnReposo: 0, disparaSobre: 0, rearmaSobre: 0, sobrePorContacto: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, true, false, true, true, true);
      const netlist = armarNetlist(hoja);
      const tocables = [...netlist.protecciones.map((p) => p.comp), ...netlist.protecciones.flatMap((p) => p.contactosTermico)];
      const sobre = new Set(netlist.protecciones.filter((p) => p.clase === "sobrecorriente").map((p) => p.comp));
      const deRele = new Set([...netlist.relesFases.map((x) => x.etiqueta), ...netlist.protecciones.filter((p) => p.clase === "sobrecorriente").map((p) => p.etiqueta)]);
      const deTermico = new Set(netlist.protecciones.filter((p) => p.clase === "termico").map((p) => p.etiqueta));
      const deBobina = new Set(netlist.bobinas.map((b) => b.etiqueta));
      // Ajuste 1: 11-14/11-12 con la etiqueta de una K o de un térmico (sin relé), o 95-96/97-98 con la de un relé (sin térmico).
      const cruzados = netlist.contactos.flatMap((c, i) =>
        c.etiqueta !== "" &&
        ((c.accionamiento === "rele" && !deRele.has(c.etiqueta) && (deBobina.has(c.etiqueta) || deTermico.has(c.etiqueta))) ||
          (c.accionamiento === "termico" && !deTermico.has(c.etiqueta) && deRele.has(c.etiqueta)))
          ? [i]
          : [],
      );
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const mirar = () => {
        if (s.fases.some((x) => x)) casos.releAccionado++;
        if (s.fases.some((x) => !x)) casos.releEnReposo++;
        for (const v of s.nuevos) if (v.tipo === "rele_fases") casos[v.causa]++;
        for (const i of cruzados) {
          expect(s.conducen[i], `circuito ${n}: un contacto con la etiqueta de otra cosa queda en reposo`).toBe(!netlist.contactos[i]!.na);
          casos.cruzadaEnReposo++;
        }
      };
      mirar();
      for (let a = 0; a < 2 * ACCIONES; a++) {
        if (tocables.length > 0 && r() < 0.4) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.3, polo: Math.floor(r() * 3) };
          const accion = accionDe(s, comp, toque);
          const p = netlist.protecciones.find((x) => x.comp === comp || x.contactosTermico.includes(comp));
          if (p && sobre.has(p.comp) && accion === "disparar") casos.disparaSobre++;
          if (p && sobre.has(p.comp) && accion === "rearmar") casos.rearmaSobre++;
          if (p && sobre.has(p.comp) && accion && p.comp !== comp) casos.sobrePorContacto++;
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
        } else {
          const cuales = pulsadores.filter(() => r() < 0.5);
          if (r() < 0.6) {
            s = pulsar(s, ...cuales);
            lenta.pulsar(...cuales);
          } else {
            s = soltar(s, ...cuales);
            lenta.soltar(...cuales);
          }
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        mirar();
      }
      if (!s.detenida) casos.estable++;
      const d = s.detenida;
      if (d?.tipo === "oscila" && d.etiquetas.some((e) => netlist.relesFases.some((x) => x.etiqueta === e))) casos.oscilaConRele++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con sistemas (T49)", () => {
  it(`${CIRCUITOS} circuitos con trafos, una G, uniones por cable, pulsador o fusible y lazos, con clics en protecciones, semilla ${SEMILLA_T49}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T49);
    // T50: sin «disparoLazo» ni «faltaMezclada» (los secundarios sin entrada quedan sin tensión, y aquí la red casi siempre está
    // en corto): los cubre el lote de T50.
    const casos = { estable: 0, unionPorCable: 0, encendidaUnida: 0, apagadaAislada: 0, cortoLazo: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, true, false, true, true, true, true);
      const netlist = armarNetlist(hoja);
      const tocables = netlist.protecciones.map((p) => p.comp);
      const sistemaDe = (p: number | null) => (p === null ? -1 : netlist.sistemaDe[p]!);
      const deDos = (ps: readonly number[]) => new Set(ps.map((p) => netlist.sistemaDe[p]!)).size >= 2;
      if (netlist.redes.some((x) => deDos(x.potenciales)) && netlist.enCorto.length === 0) casos.unionPorCable++;
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const mirar = () => {
        netlist.cargas.forEach((k, i) => {
          const pa = s.potencialDeRed[k.a]!;
          const pb = s.potencialDeRed[k.b]!;
          if (pa === null || pb === null || pa === pb || sistemaDe(pa) === sistemaDe(pb)) return;
          if (s.encendidas[i]) casos.encendidaUnida++;
          else if (netlist.potenciales[pa]!.papel === "fase" || netlist.potenciales[pb]!.papel === "fase") casos.apagadaAislada++;
        });
        for (const v of s.nuevos) {
          if (v.tipo === "corto" && deDos(v.potenciales)) casos.cortoLazo++;
        }
      };
      mirar();
      for (let a = 0; a < 2 * ACCIONES; a++) {
        if (tocables.length > 0 && r() < 0.3) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.3, polo: Math.floor(r() * 3) };
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
        } else {
          const cuales = pulsadores.filter(() => r() < 0.5);
          if (r() < 0.6) {
            s = pulsar(s, ...cuales);
            lenta.pulsar(...cuales);
          } else {
            s = soltar(s, ...cuales);
            lenta.soltar(...cuales);
          }
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        mirar();
      }
      if (!s.detenida) casos.estable++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con salidas condicionadas (T50)", () => {
  it(`${CIRCUITOS} circuitos con cadenas de trafos, trafos que se alimentan entre sí, fases cruzadas o de menos y uniones con la red, semilla ${SEMILLA_T50}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T50);
    const casos = { estable: 0, cadena: 0, horario: 0, antihorario: 0, faltaTrafo: 0, cicloApagado: 0, cicloEncendido: 0, misma: 0, disparoLazo: 0, faltaMezclada: 0, pasadas: 0, encolados: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true, false, false, true, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const tocables = netlist.protecciones.map((p) => p.comp);
      if (netlist.primarios.filter((p) => p.etiqueta === "T55").length > 1) casos.misma++;
      const antes = { ...diagnosticoSistemas };
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const deT53 = hoja.componentes.find((c) => c.etiqueta === "T53");
      const red53 = deT53 ? netlist.redes.findIndex((x) => x.bornes.some((b) => b.comp === deT53.id && b.borne === "2U1")) : -1;
      const m50 = netlist.motores.findIndex((m) => m.etiqueta === "M50");
      const t56 = netlist.primarios.findIndex((p) => p.etiqueta === "T56");
      const mirar = (entrar: boolean) => {
        if (t56 >= 0 && s.alimentados[t56]) casos.cadena++;
        if (m50 >= 0 && s.giros[m50] === 1) casos.horario++;
        if (m50 >= 0 && s.giros[m50] === -1) casos.antihorario++;
        if (s.nuevos.some((v) => v.tipo === "falta_fase" && v.trafo)) casos.faltaTrafo++;
        for (const v of s.nuevos) {
          if (v.tipo === "disparo_corto" && v.nombres.some((x) => x.includes(".")) && v.nombres.some((x) => !x.includes("."))) casos.disparoLazo++;
          if (v.tipo === "falta_fase" && !v.trafo && v.etiqueta === "M51") {
            const m = netlist.motores.find((x) => x.comp === v.comp)!;
            const fases = m.redes.slice(0, 3).map((x) => (x >= 0 ? s.potencialDeRed[x]! : null));
            if (fases.every((p) => p !== null && netlist.potenciales[p]!.papel === "fase") && new Set(fases).size === 3) casos.faltaMezclada++;
          }
        }
        if (red53 >= 0 && entrar && s.potencialDeRed[red53] === null) casos.cicloApagado++;
        if (red53 >= 0 && !entrar && s.potencialDeRed[red53] !== null) casos.cicloEncendido++;
      };
      mirar(true);
      for (let a = 0; a < 2 * ACCIONES; a++) {
        if (tocables.length > 0 && r() < 0.2) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.3, polo: Math.floor(r() * 3) };
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
        } else {
          const cuales = pulsadores.filter(() => r() < 0.5);
          if (r() < 0.6) {
            s = pulsar(s, ...cuales);
            lenta.pulsar(...cuales);
          } else {
            s = soltar(s, ...cuales);
            lenta.soltar(...cuales);
          }
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        mirar(false);
      }
      if (diagnosticoSistemas.pasadas > antes.pasadas) casos.pasadas++;
      if (diagnosticoSistemas.encolados > antes.encolados) casos.encolados++;
      if (!s.detenida) casos.estable++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con corriente (T51)", () => {
  it(`${CIRCUITOS} circuitos con una G de continua, conmutada, monos desde la red y desde la G, sensores, motores de continua y uniones, semilla ${SEMILLA_T51}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T51);
    const casos = { estable: 0, sensorEncendido: 0, motorContinua: 0, conAlterna: 0, conContinua: 0, mixta: 0, monoDesdeG: 0, unidaPorNeutro: 0, faseFase: 0, porPaso: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, false, false, false, false, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const tipoDe = (comp: string) => hoja.componentes.find((k) => k.id === comp)!.tipo;
      const de = (prefijo: string) => netlist.cargas.flatMap((c, i) => (tipoDe(c.comp).startsWith(prefijo) ? [i] : []));
      const [sensores, motores] = [de("sensor."), de("motor.continua")];
      const g61 = hoja.componentes.find((c) => c.etiqueta === "G61")!.id;
      const redN = netlist.redes.findIndex((x) => x.bornes.some((b) => b.comp === g61 && b.borne === "M"));
      const l1 = netlist.redes.findIndex((x) => x.potenciales.some((q) => netlist.potenciales[q]!.nombre === "L1"));
      if (netlist.redes[redN]!.potenciales.length > 1) casos.unidaPorNeutro++;
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const mirar = () => {
        if (sensores.some((k) => s.encendidas[k])) casos.sensorEncendido++;
        if (motores.some((k) => s.encendidas[k])) casos.motorContinua++;
        for (const v of s.nuevos) {
          if (v.tipo !== "corriente") continue;
          if (v.llega === "alterna") casos.conAlterna++;
          if (v.llega === "continua") casos.conContinua++;
          if (v.llega === "mixta") casos.mixta++;
          if (v.acepta === "alterna" && tipoDe(v.comp) === "transformador.monofasico") casos.monoDesdeG++;
        }
        // Unión fase-fase (contra de D-T51-1 A): la red de L1 toma «G61.L+», el menor del grupo.
        const p = s.potencialDeRed[l1];
        if (p !== null && p !== undefined && netlist.potenciales[p]!.nombre === "G61.L+") casos.faseFase++;
      };
      mirar();
      for (let a = 0; a < ACCIONES; a++) {
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.nuevos.some((v) => v.tipo === "corriente")) casos.porPaso++;
        mirar();
      }
      if (!s.detenida) casos.estable++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con sensores alimentados (T52)", () => {
  it(`${CIRCUITOS} circuitos con PNP en una G y en un mono, al derecho, al revés o por su BK, con BU suelto, por un pulsador NC o por un NC de su K, semilla ${SEMILLA_T52}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T52);
    const casos = { estable: 0, conmuta: 0, sinAlimentacion: 0, corrienteAlAccionar: 0, oscilaConSensor: 0, abreSinSoltar: 0, cierraSinClic: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, false, false, false, false, false, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const sens = sensores(netlist);
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      for (let a = 0; a < ACCIONES; a++) {
        const antes = s;
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.sensores.some((x) => x)) casos.conmuta++;
        if (s.nuevos.some((v) => v.tipo === "sin_alimentacion")) casos.sinAlimentacion++;
        if (s.nuevos.some((v) => v.tipo === "corriente" && !antes.pulsados.has(v.comp) && s.pulsados.has(v.comp))) casos.corrienteAlAccionar++;
        const d = s.detenida;
        if (d?.tipo === "oscila" && sens.some((x) => x.etiqueta !== "" && d.etiquetas.includes(x.etiqueta))) casos.oscilaConSensor++;
        sens.forEach((x, i) => {
          if (!antes.pulsados.has(x.comp) || !s.pulsados.has(x.comp) || antes.detenida) return;
          if (antes.sensores[i] && !s.sensores[i]) casos.abreSinSoltar++;
          if (!antes.sensores[i] && s.sensores[i]) casos.cierraSinClic++;
        });
      }
      if (!s.detenida) casos.estable++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con finales conmutados (T53)", () => {
  it(`${CIRCUITOS} circuitos con 2 a 4 finales conmutados (11 a la fase, por un NC o en cadena; 12 y 14 a cargas, al neutro, sueltos o juntos; retención), semilla ${SEMILLA_T53}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T53);
    const casos = { estable: 0, porNC: 0, porNA: 0, unoSolo: 0, corto: 0, retenida: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, false, false, false, false, false, false, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const finales = new Set(hoja.componentes.filter((c) => c.tipo === "mando.final_conmutado").map((c) => c.id));
      // Por polo de cada final: su índice en la netlist y las cargas en la red de su 12 o su 14.
      const polos = netlist.contactos.flatMap((c, i) => (finales.has(c.comp) ? [{ i, c, cargas: netlist.cargas.flatMap((k, j) => (k.a === c.b || k.b === c.b ? [j] : [])) }] : []));
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      const mirar = () => {
        if (s.detenida) return;
        for (const p of polos) {
          if (s.conducen[p.i] && p.cargas.some((k) => s.encendidas[k])) casos[p.c.na ? "porNA" : "porNC"]++;
        }
        // Nunca los dos polos de un final a la vez ni ninguno.
        for (const comp of finales) {
          const suyos = polos.filter((p) => p.c.comp === comp);
          if (suyos.length === 2) expect(suyos.filter((p) => s.conducen[p.i]).length, `circuito ${n}, ${comp}`).toBe(1);
          if (suyos.length === 2) casos.unoSolo++;
        }
        // Retención: una K10x con tensión y el final de su número sin pulsar.
        netlist.bobinas.forEach((b, i) => {
          const sx = hoja.componentes.find((c) => c.tipo === "mando.final_conmutado" && c.etiqueta === `S${b.etiqueta.slice(1)}`);
          if (/^K10\d$/.test(b.etiqueta) && sx && s.tension[i] && !s.pulsados.has(sx.id)) casos.retenida++;
        });
      };
      mirar();
      for (let a = 0; a < ACCIONES; a++) {
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        mirar();
      }
      if (!s.detenida) casos.estable++;
      if (s.detenida?.tipo === "corto") casos.corto++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con relés temporizadores y reloj (T55; T56)", () => {
  it(`${CIRCUITOS} circuitos con 2 a 4 KT (A1 por un pulsador o en cadena; 15 a la fase o en cadena; 16 y 18 a cargas, al neutro, sueltos o a su propio A1), con pulsar, soltar, avanzar, Pausa y Paso, semilla ${SEMILLA_T55}: el mismo resultado y el mismo reloj en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T55);
    const entero = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    const casos = {
      estable: 0,
      porNC: 0,
      porNA: 0,
      unoSolo: 0,
      corto: 0,
      retenida: 0,
      conexion: 0,
      desconexion: 0,
      vence: 0,
      juntos: 0,
      cancela: 0,
      intermitente: 0,
      saltaPaso: 0,
      quietoEnPausa: 0,
    };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, false, false, false, false, false, false, false, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const kts = new Set(hoja.componentes.filter((c) => c.tipo.startsWith("kt.conmutado_")).map((c) => c.id));
      // Por polo de cada 15-16-18: su índice en la netlist y las cargas en la red de su 16 o su 18.
      const polos = netlist.contactos.flatMap((c, i) => (kts.has(c.comp) ? [{ i, c, cargas: netlist.cargas.flatMap((k, j) => (k.a === c.b || k.b === c.b ? [j] : [])) }] : []));
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      // T56: además de la foto, el reloj: tiempo, salidas, cuentas, vencidos, el próximo y si hay bobinas esperando.
      const comparar = (donde: string) => {
        expect(foto(s), donde).toEqual(lenta.foto());
        expect({ tiempo: s.tiempo, salidas: [...s.salidas], vencen: [...s.vencen], vencidos: [...s.vencidos], vencenFalta: [...s.vencenFalta], faltasVencidas: [...s.faltasVencidas], proximo: proximo(s), espera: s.enCurso !== null }, donde).toEqual({
          ...lenta.reloj(),
          proximo: lenta.proximo(),
          espera: lenta.espera,
        });
      };
      comparar(`circuito ${n}, al entrar`);
      const mirar = () => {
        if (s.detenida) return;
        for (const p of polos) {
          if (s.conducen[p.i] && p.cargas.some((k) => s.encendidas[k])) casos[p.c.na ? "porNA" : "porNC"]++;
        }
        // Nunca los dos polos de un 15-16-18 a la vez ni ninguno.
        for (const comp of kts) {
          const suyos = polos.filter((p) => p.c.comp === comp);
          if (suyos.length === 2) expect(suyos.filter((p) => s.conducen[p.i]).length, `circuito ${n}, ${comp}`).toBe(1);
          if (suyos.length === 2) casos.unoSolo++;
        }
        // Retención: un KT11x con tensión y su pulsador sin pulsar; y de qué tipo es cada uno con tensión.
        netlist.bobinas.forEach((b, i) => {
          if (!/^KT11\d$/.test(b.etiqueta) || !s.tension[i]) return;
          const sx = hoja.componentes.find((c) => c.tipo === "pulsador.na" && c.etiqueta === `S${b.etiqueta.slice(2)}`);
          if (sx && !s.pulsados.has(sx.id)) casos.retenida++;
          const kt = hoja.componentes.find((c) => c.etiqueta === b.etiqueta && c.tipo.startsWith("kt.bobina_"))!;
          casos[kt.tipo === "kt.bobina_conexion" ? "conexion" : "desconexion"]++;
        });
      };
      mirar();
      for (let a = 0; a < 2 * ACCIONES; a++) {
        const antes = s;
        const d = r();
        if (d < 0.35) {
          const cuales = pulsadores.filter(() => r() < 0.5);
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else if (d < 0.6) {
          const cuales = pulsadores.filter(() => r() < 0.5);
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        } else if (d < 0.85) {
          // Hasta: un rato sin vencer, justo al próximo, uno antes, un poco después o lejos (cruza varios).
          const p = proximo(s);
          const e = r();
          const hasta = p === null || e < 0.15 ? s.tiempo + entero(0, 3000) : e < 0.45 ? p : e < 0.6 ? Math.max(s.tiempo, p - 1) : e < 0.85 ? p + entero(0, 1500) : s.tiempo + 20_000;
          if (p !== null && hasta >= p && !s.pausada && s.vencen.filter((v) => v === p).length >= 2) casos.juntos++;
          s = avanzar(s, hasta);
          lenta.avanzar(hasta);
          if (antes.pausada && p !== null && hasta >= p) casos.quietoEnPausa++;
        } else if (d < 0.92) {
          if (s.pausada) {
            s = reanudar(s);
            lenta.reanudar();
          } else {
            s = pausar(s);
            lenta.pausar();
          }
        } else {
          s = paso(s);
          lenta.paso();
          if (s.tiempo > antes.tiempo) casos.saltaPaso++;
        }
        comparar(`circuito ${n}, acción ${a}`);
        if (s.vencidos.length > 0) casos.vence++;
        // Un KT que venció y vuelve a contar: el intermitente por su propio 16.
        if (s.vencidos.some((k) => s.vencen[k]! >= 0)) casos.intermitente++;
        if (antes.vencen.some((v, k) => v >= 0 && s.vencen[k] === -1 && !s.vencidos.includes(k))) casos.cancela++;
        mirar();
      }
      if (!s.detenida) casos.estable++;
      if (s.detenida?.tipo === "corto") casos.corto++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con falta de fase con retardo (T60)", () => {
  it(`${CIRCUITOS} circuitos con una trifásica a veces sin una fase, protecciones en serie y en paralelo, el térmico con o sin su 95-96 en el mando, motores sin un cable y un KT, con pulsar, soltar, clics en protecciones, avanzar, Pausa y Paso, semilla ${SEMILLA_T60}: el mismo resultado y el mismo reloj en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_T60);
    const entero = (a: number, b: number) => a + Math.floor(r() * (b - a + 1));
    const casos = {
      estable: 0,
      cuenta: 0,
      sinCandidata: 0,
      dispara: 0,
      termico: 0,
      guardamotor: 0,
      sobrecorriente: 0,
      variasALaVez: 0,
      dosMotores: 0,
      conKT: 0,
      siguiente: 0,
      recuenta: 0,
      borra: 0,
      saltaPaso: 0,
      quietoEnPausa: 0,
    };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, false, false, false, false, false, false, false, false, false, false, false, false, true);
      const netlist = armarNetlist(hoja);
      const tocables = [...netlist.protecciones.map((p) => p.comp), ...netlist.protecciones.flatMap((p) => p.contactosTermico)];
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      const comparar = (donde: string) => {
        expect(foto(s), donde).toEqual(lenta.foto());
        expect({ tiempo: s.tiempo, salidas: [...s.salidas], vencen: [...s.vencen], vencidos: [...s.vencidos], vencenFalta: [...s.vencenFalta], faltasVencidas: [...s.faltasVencidas], proximo: proximo(s), espera: s.enCurso !== null }, donde).toEqual({
          ...lenta.reloj(),
          proximo: lenta.proximo(),
          espera: lenta.espera,
        });
      };
      comparar(`circuito ${n}, al entrar`);
      /** Por motor: cuántas veces disparó su falta en este circuito. */
      const disparos = netlist.motores.map(() => 0);
      for (let a = 0; a < 2 * ACCIONES; a++) {
        const antes = s;
        const d = r();
        if (d < 0.25) {
          const cuales = pulsadores.filter(() => r() < 0.5);
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else if (d < 0.35) {
          const cuales = pulsadores.filter(() => r() < 0.5);
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        } else if (d < 0.5 && tocables.length > 0) {
          const comp = tocables[Math.floor(r() * tocables.length)]!;
          const toque = { disparo: r() < 0.4, polo: Math.floor(r() * 3) };
          const rearma = accionDe(s, comp, toque) === "rearmar";
          s = tocar(s, comp, toque);
          lenta.tocar(comp, toque);
          if (rearma && s.vencenFalta.some((v, i) => v >= 0 && antes.vencenFalta[i]! < 0)) casos.recuenta++;
        } else if (d < 0.85) {
          // Hasta: un rato sin vencer, justo al próximo, uno antes, un poco después o lejos (cruza varios).
          const p = proximo(s);
          const e = r();
          const hasta = p === null || e < 0.1 ? s.tiempo + entero(0, 3000) : e < 0.5 ? p : e < 0.6 ? Math.max(s.tiempo, p - 1) : e < 0.85 ? p + entero(0, 1500) : s.tiempo + 30_000;
          s = avanzar(s, hasta);
          lenta.avanzar(hasta);
          if (antes.pausada && p !== null && hasta >= p) casos.quietoEnPausa++;
        } else if (d < 0.93) {
          if (s.pausada) {
            s = reanudar(s);
            lenta.reanudar();
          } else {
            s = pausar(s);
            lenta.pausar();
          }
        } else {
          s = paso(s);
          lenta.paso();
          if (s.faltasVencidas.length > 0) casos.saltaPaso++;
        }
        comparar(`circuito ${n}, acción ${a}`);
        if (s.vencenFalta.some((v, i) => v >= 0 && antes.vencenFalta[i]! < 0)) casos.cuenta++;
        if (antes.vencenFalta.some((v, i) => v >= 0 && s.vencenFalta[i] === -1 && !s.faltasVencidas.includes(i))) casos.borra++;
        if (!s.detenida && s.enCurso === null && s.faltas.some((f, i) => f && s.vencenFalta[i] === -1)) casos.sinCandidata++;
        const disparadas = s.nuevos.filter((v) => v.tipo === "disparo_falta");
        if (disparadas.length > 0) casos.dispara++;
        for (const v of disparadas) if (v.tipo === "disparo_falta") casos[v.clase]++;
        if (disparadas.length > 1) casos.variasALaVez++;
        if (s.faltasVencidas.length > 1) casos.dosMotores++;
        if (s.faltasVencidas.length > 0 && s.vencidos.length > 0) casos.conKT++;
        for (const i of s.faltasVencidas) if (++disparos[i]! >= 2) casos.siguiente++;
      }
      if (!s.detenida) casos.estable++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar, con polos (T34)", () => {
  it(`${CIRCUITOS} circuitos con trifásica y principales, semilla ${SEMILLA_POLOS}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA_POLOS);
    const casos = { estable: 0, encendida: 0, carrera: 0, serie: 0, oscila: 0, tope: 0, corto: 0, polosCerrados: 0, cortoEntreFases: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n, true);
      const netlist = armarNetlist(hoja);
      const principales = netlist.contactos.flatMap((c, i) => (hoja.componentes.find((k) => k.id === c.comp)!.tipo === "contactor.principal" ? [i] : []));
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      for (let a = 0; a < ACCIONES; a++) {
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.encendidas.some((x) => x)) casos.encendida++;
        if (!s.detenida && principales.some((i) => s.conducen[i])) casos.polosCerrados++;
      }
      if (!s.detenida) casos.estable++;
      for (const v of s.avisos) if (v.tipo !== "dos_bobinas" && v.tipo !== "falta_fase" && v.tipo !== "disparo" && v.tipo !== "fundido" && v.tipo !== "disparo_corto" && v.tipo !== "rele_fases" && v.tipo !== "corriente" && v.tipo !== "sin_alimentacion" && v.tipo !== "disparo_falta") casos[v.tipo]++;
      const d = s.detenida;
      if (d?.tipo === "corto" && d.potenciales.filter((p) => /^L[123]$/.test(netlist.potenciales[p]!.nombre)).length >= 2) casos.cortoEntreFases++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});

describe("motor contra el cálculo lento, al azar (ajuste 7)", () => {
  it(`${CIRCUITOS} circuitos, semilla ${SEMILLA}: el mismo resultado en cada paso, y cubre cada caso`, () => {
    const r = azar(SEMILLA);
    const casos = { estable: 0, encendida: 0, carrera: 0, serie: 0, oscila: 0, tope: 0, corto: 0 };
    for (let n = 0; n < CIRCUITOS; n++) {
      const { hoja, pulsadores, tope } = generar(r, n);
      const netlist = armarNetlist(hoja);
      let s = iniciar(netlist, tope === undefined ? {} : { tope });
      const lenta = new SimulacionLenta(netlist, tope);
      expect(foto(s), `circuito ${n}, al entrar`).toEqual(lenta.foto());
      for (let a = 0; a < ACCIONES; a++) {
        const cuales = pulsadores.filter(() => r() < 0.5);
        if (r() < 0.6) {
          s = pulsar(s, ...cuales);
          lenta.pulsar(...cuales);
        } else {
          s = soltar(s, ...cuales);
          lenta.soltar(...cuales);
        }
        expect(foto(s), `circuito ${n}, acción ${a}`).toEqual(lenta.foto());
        if (s.encendidas.some((x) => x)) casos.encendida++;
      }
      if (!s.detenida) casos.estable++;
      for (const v of s.avisos) if (v.tipo !== "dos_bobinas" && v.tipo !== "falta_fase" && v.tipo !== "disparo" && v.tipo !== "fundido" && v.tipo !== "disparo_corto" && v.tipo !== "rele_fases" && v.tipo !== "corriente" && v.tipo !== "sin_alimentacion" && v.tipo !== "disparo_falta") casos[v.tipo]++;
    }
    for (const [caso, veces] of Object.entries(casos)) expect(veces, `el lote no cubre «${caso}»`).toBeGreaterThan(0);
  });
});
