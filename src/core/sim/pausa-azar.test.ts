// Pausa y Paso al azar (I1a, docs/plan-I1a.md §2), con los generadores de los
// 8 lotes de `motor-azar.test.ts` más los de T50 (salidas condicionadas), T51 (corriente), T52 (sensor alimentado) y T53 (final conmutado), con semillas propias:
//  1. Entrar en Pausa y dar pasos después de cada clic hasta que nada cambie
//     termina igual que Play: todos los campos y los mismos avisos, en orden.
//  2. Lo mismo con algunos pasos y después volver a Play (`reanudar`).
//  3. Clics con bobinas esperando, pasos, Pausa y Play mezclados: Play no
//     sirve de guía, así que cada operación se compara con el cálculo lento.
import { describe, expect, it } from "vitest";
import { accionDe, iniciar, paso, pausar, pulsar, reanudar, soltar, tocar, type AvisoSim, type Simulacion } from "./motor";
import { armarNetlist, type Netlist } from "./netlist";
import { azar, generar } from "./prueba-azar";
import { SimulacionLenta } from "./prueba-motor";

type Banderas = [boolean?, boolean?, boolean?, boolean?, boolean?, boolean?, boolean?, boolean?, boolean?, boolean?, boolean?];
const LOTES: readonly (readonly [nombre: string, banderas: Banderas])[] = [
  ["mando (T30)", []],
  ["polos (T34)", [true]],
  ["mando y protecciones (T36)", [true, true]],
  ["sensores y electroválvulas (T40)", [false, true, true]],
  ["motores (T43)", [true, false, false, true]],
  ["protecciones a mano (T44)", [true, true, false, true]],
  ["cortos (T45)", [true, true, false, true, true]],
  ["relés (T46)", [true, true, false, true, true, true]],
  ["salidas condicionadas (T50)", [true, false, false, true, false, false, false, true]],
  ["corriente (T51)", [false, false, false, false, false, false, false, false, true]],
  ["sensor alimentado (T52)", [false, false, false, false, false, false, false, false, false, true]],
  ["final conmutado (T53)", [false, false, false, false, false, false, false, false, false, false, true]],
];
const SEMILLA = 110;
const CIRCUITOS = 200;
const ACCIONES = 12;

/** Todos los campos, también los internos, menos la netlist, la Pausa y los avisos de la última operación. */
function todo(s: Simulacion): string {
  const { netlist: _n, pausada: _p, nuevos: _v, ...resto } = s;
  return JSON.stringify(resto, (_k, v: unknown) => (v instanceof Map ? ["Map", ...v] : v instanceof Set ? ["Set", ...v] : v instanceof Uint8Array ? ["U8", ...v] : v));
}

const estado = (s: Simulacion) => [...s.tension, ...s.fases, ...s.sensores];
const distintas = (a: Simulacion, b: Simulacion) => estado(a).filter((x, i) => x !== estado(b)[i]).length;
const DE_ESTABLE: ReadonlySet<AvisoSim["tipo"]> = new Set(["serie", "dos_bobinas", "falta_fase", "rele_fases", "corriente", "sin_alimentacion"]);

/** Un clic al azar: pulsar, soltar o tocar una protección. */
type Clic = { tipo: "pulsar" | "soltar"; comps: string[] } | { tipo: "tocar"; comp: string; toque: { disparo: boolean; polo: number } };

function clicAlAzar(r: () => number, n: Netlist, pulsadores: readonly string[]): Clic {
  const tocables = [...n.protecciones.map((p) => p.comp), ...n.protecciones.flatMap((p) => p.contactosTermico)];
  if (tocables.length > 0 && r() < 0.4) return { tipo: "tocar", comp: tocables[Math.floor(r() * tocables.length)]!, toque: { disparo: r() < 0.3, polo: Math.floor(r() * 3) } };
  return { tipo: r() < 0.6 ? "pulsar" : "soltar", comps: pulsadores.filter(() => r() < 0.5) };
}

const aplicar = (s: Simulacion, c: Clic): Simulacion => (c.tipo === "tocar" ? tocar(s, c.comp, c.toque) : c.tipo === "pulsar" ? pulsar(s, ...c.comps) : soltar(s, ...c.comps));
const aplicarLenta = (l: SimulacionLenta, c: Clic): void => (c.tipo === "tocar" ? l.tocar(c.comp, c.toque) : c.tipo === "pulsar" ? l.pulsar(...c.comps) : l.soltar(...c.comps));

const cubre = (casos: Record<string, number>) => {
  for (const [caso, veces] of Object.entries(casos)) expect(veces, `los lotes no cubren «${caso}»`).toBeGreaterThan(0);
};

describe("por pasos se llega a lo mismo que en Play (I1a)", () => {
  it(`${LOTES.length} lotes de ${CIRCUITOS} circuitos: el mismo estado y los mismos avisos, con todos los pasos o con algunos y después Play`, () => {
    const casos = { unPaso: 0, variosPasos: 0, carreraEnPaso: 0, oscilaEnPaso: 0, topeEnPaso: 0, cortoEnPaso: 0, cortoEnClic: 0, disparoEnPaso: 0, disparoEnClic: 0, alEntrar: 0, serieAlFinal: 0, faltaAlFinal: 0, corrienteAlFinal: 0, dosBobinasAlFinal: 0, releAlFinal: 0, playConEspera: 0 };
    LOTES.forEach(([nombre, banderas], l) => {
      const r = azar(SEMILLA + l);
      for (let k = 0; k < CIRCUITOS; k++) {
        const { hoja, pulsadores, tope } = generar(r, k, ...banderas);
        const n = armarNetlist(hoja);
        const op = tope === undefined ? {} : { tope };
        let play = iniciar(n, op);
        let porPasos = iniciar(n, { ...op, pausada: true });
        let mezcla = iniciar(n, { ...op, pausada: true });
        const donde = (a: number) => `${nombre}, circuito ${k}, ${a < 0 ? "al entrar" : `acción ${a}`}`;

        const comparar = (a: number) => {
          // 1. Pasos hasta que nada cambie.
          const avisos: AvisoSim[] = [...porPasos.nuevos];
          const enClic = porPasos;
          if (enClic.nuevos.some((v) => v.tipo === "disparo_corto")) casos.disparoEnClic++;
          if (enClic.detenida?.tipo === "corto" && enClic.nuevos.some((v) => v.tipo === "corto")) casos.cortoEnClic++;
          let pasos = 0;
          for (; porPasos.enCurso; pasos++) {
            if (pasos > 1000) throw new Error(`${donde(a)}: no termina.`);
            const antes = porPasos;
            const foto = todo(antes);
            const despues = paso(antes);
            expect(distintas(antes, despues), `${donde(a)}: un paso mueve una`).toBe(1);
            expect(todo(antes), `${donde(a)}: el paso no cambia la simulación de antes`).toBe(foto);
            if (despues.enCurso && despues.nuevos.some((v) => DE_ESTABLE.has(v.tipo))) throw new Error(`${donde(a)}: un aviso de estado estable con bobinas esperando.`);
            for (const v of despues.nuevos) {
              if (v.tipo === "carrera") casos.carreraEnPaso++;
              if (v.tipo === "oscila") casos.oscilaEnPaso++;
              if (v.tipo === "tope") casos.topeEnPaso++;
              if (v.tipo === "corto") casos.cortoEnPaso++;
              if (v.tipo === "disparo_corto") casos.disparoEnPaso++;
              if (v.tipo === "serie") casos.serieAlFinal++;
              if (v.tipo === "falta_fase") casos.faltaAlFinal++;
              if (v.tipo === "corriente") casos.corrienteAlFinal++;
              if (v.tipo === "dos_bobinas") casos.dosBobinasAlFinal++;
              if (v.tipo === "rele_fases") casos.releAlFinal++;
            }
            avisos.push(...despues.nuevos);
            porPasos = despues;
          }
          if (pasos === 1) casos.unPaso++;
          if (pasos > 1) casos.variosPasos++;
          if (a < 0 && pasos > 0) casos.alEntrar++;
          expect(todo(porPasos), donde(a)).toBe(todo(play));
          expect(avisos, donde(a)).toEqual(play.nuevos);

          // 2. Algunos pasos y después Play; para el clic que sigue, otra vez Pausa.
          const deMezcla: AvisoSim[] = [...mezcla.nuevos];
          for (let i = Math.floor(r() * 4); i > 0 && mezcla.enCurso; i--) {
            mezcla = paso(mezcla);
            deMezcla.push(...mezcla.nuevos);
          }
          if (mezcla.enCurso) casos.playConEspera++;
          mezcla = reanudar(mezcla);
          deMezcla.push(...mezcla.nuevos);
          expect([todo(mezcla), mezcla.pausada && mezcla.detenida === null], donde(a)).toEqual([todo(play), false]);
          expect(deMezcla, donde(a)).toEqual(play.nuevos);
          mezcla = pausar(mezcla);
        };

        comparar(-1);
        for (let a = 0; a < ACCIONES; a++) {
          const clic = clicAlAzar(r, n, pulsadores);
          play = aplicar(play, clic);
          porPasos = aplicar(porPasos, clic);
          mezcla = aplicar(mezcla, clic);
          comparar(a);
        }
      }
    });
    cubre(casos);
  });
});

describe("Pausa contra el cálculo lento (I1a)", () => {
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

  it(`${LOTES.length} lotes de ${CIRCUITOS} circuitos, con clics, pasos, Pausa y Play mezclados: lo mismo en cada operación`, () => {
    const casos = { entraEnPausa: 0, entraEnPlay: 0, clicConEspera: 0, toqueConEspera: 0, pasoConEspera: 0, pasoSinEspera: 0, playConEspera: 0, playSinEspera: 0, carrera: 0, oscila: 0, tope: 0, corto: 0, disparo: 0, pasoDetenida: 0, girandoConEspera: 0 };
    LOTES.forEach(([nombre, banderas], l) => {
      const r = azar(SEMILLA + 100 + l);
      for (let k = 0; k < CIRCUITOS; k++) {
        const { hoja, pulsadores, tope } = generar(r, k, ...banderas);
        const n = armarNetlist(hoja);
        const pausada = r() < 0.6;
        let s = iniciar(n, tope === undefined ? { pausada } : { tope, pausada });
        const lenta = new SimulacionLenta(n, tope, pausada);
        casos[pausada ? "entraEnPausa" : "entraEnPlay"]++;
        const comparar = (a: string) => {
          const donde = `${nombre}, circuito ${k}, ${a}`;
          expect(foto(s), donde).toEqual(lenta.foto());
          expect(s.enCurso !== null, `${donde}: bobinas esperando`).toBe(lenta.espera);
          if (s.enCurso && (!s.pausada || s.detenida)) throw new Error(`${donde}: solo se espera en Pausa y sin detener.`);
          if (s.enCurso && s.giros.some((g) => g !== 0)) casos.girandoConEspera++;
          for (const v of s.nuevos) {
            if (v.tipo === "carrera" || v.tipo === "oscila" || v.tipo === "tope" || v.tipo === "corto") casos[v.tipo]++;
            if (v.tipo === "disparo_corto") casos.disparo++;
          }
        };
        comparar("al entrar");
        for (let a = 0; a < 2 * ACCIONES; a++) {
          const espera = s.enCurso !== null;
          const que = r();
          if (que < 0.4) {
            const clic = clicAlAzar(r, n, pulsadores);
            if (espera && clic.tipo === "tocar" && accionDe(s, clic.comp, clic.toque) !== null) casos.toqueConEspera++;
            const antes = s.pulsados.size;
            s = aplicar(s, clic);
            aplicarLenta(lenta, clic);
            if (espera && s.pulsados.size !== antes) casos.clicConEspera++;
          } else if (que < 0.8) {
            if (s.detenida) casos.pasoDetenida++;
            casos[espera ? "pasoConEspera" : "pasoSinEspera"]++;
            s = paso(s);
            lenta.paso();
          } else if (que < 0.9) {
            s = pausar(s);
            lenta.pausar();
          } else {
            casos[espera ? "playConEspera" : "playSinEspera"]++;
            s = reanudar(s);
            lenta.reanudar();
          }
          comparar(`operación ${a}`);
        }
      }
    });
    cubre(casos);
  });
});
