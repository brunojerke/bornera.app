// «Medir reposo (R12)» del menú de desarrollo (T54; docs/plan-T54.md): deja en
// `globalThis.borneraR12` lo que usan `tests/bench/p2-arranque.ps1 -Caso
// reposo` (por el puerto de depuración) y el humo `t54-reposo.mjs`. La escena
// X va en la ventana real, en Simular con Play, como el botón.
//
//   await borneraR12.preparar("chica" | "grande" | "clic" | "cuenta" | "cien" | "falta")  escena, Play y quieto
//   borneraR12.abrir()    empieza la ventana (sin nada que corra del medidor)
//   borneraR12.cerrar()   la termina: cuadros y turnos que corrieron
//   await borneraR12.salir()  vuelve a Editar y al documento; repone la ventana
//
// «cuenta» (T57; desde T59, KT1 de 3600 s): X chica con S1 fijado, contando
// (la cuenta se ve a 1 Hz). T59 suma «cien»: X de 200 con KT de 3600 s y los
// 200 S1 fijados, 100 cuentas a la conexión. Con cuentas corriendo no se espera
// quieto, y la ventana abre sin tocar nada (lo que corre es de las cuentas).
//
// «falta» (T60, docs/plan-T60.md §4): escena FF de 1 celda (M1 sin L3 tras Q1,
// K1 y F1). Mide al preparar, con el mismo contador: S1 fijado (M1 en falta,
// cuenta 10 s); de 5 a 9,9 s, `cuenta` (sin nada que corra); de 9,9 a 15 s,
// `vence` (el turno del vencimiento, el disparo de F1 con su parpadeo y su
// aviso); después rearma F1 (vuelve a contar) y a los 5 s lo dispara a mano:
// 5,1 s de `mano`, lo mismo sin el turno. Deja F1 disparado y queda quieto.
//
// Entre `abrir` y `cerrar` el medidor no corre nada: quien mide espera afuera.
// Se baja con `import()`: no está en el JS de arranque, y por eso solo importa
// lo suyo (C2a de la fase 6c).

import type { Documento } from "../core/model/documento";
import { escenaFF, escenaX } from "../editor/bancoTemporizadores";
import { contar, cuadros, restar, turnos, type Contador, type Corridas, type VentanaContable } from "./contadoresReposo";

export type CasoReposo = "chica" | "grande" | "clic" | "cuenta" | "cien" | "falta";

/** El tiempo de los KT por caso (T59; s, como lo escribe Bruno); sin entrada, el de la escena X. */
const TIEMPO_CASO: Partial<Record<CasoReposo, string>> = { cuenta: "3600", cien: "3600" };

/**
 * Lo que da la ventana (Ventana.svelte), lo mínimo para no agrandar el JS de
 * arranque: pone la escena (con "reposo", la X de `doc`), espera a Svelte y
 * devuelve el editor a la vista. Play y Detener se tocan por sus botones.
 */
export type ControlReposo = (escena: "reposo" | "documento", doc: Documento | null) => Promise<EditorReposo | null>;

export interface EditorReposo {
  presionarPulsador(id: string, mayus?: boolean): boolean;
  soltarSimulacion(): boolean;
  /** T60: rearmar (sin `toque`) o disparar F1. */
  tocarProteccion(id: string, toque?: { disparo: boolean; polo: number }): boolean;
  readonly disparados: readonly string[];
  readonly simulacion: unknown;
  readonly avisos: { readonly enReposoR11: boolean };
}

/** Lo quieto que tiene que estar antes de abrir una ventana (ms sin que corra nada). */
export const QUIETO_MS = 5000;
/** Cuántas esperas de `QUIETO_MS` como mucho. */
const ESPERAS_QUIETO = 6;

export interface ApiReposo {
  preparar(caso: CasoReposo): Promise<string>;
  abrir(): string;
  cerrar(): string;
  salir(): Promise<void>;
}

/** Muestra `doc` en la ventana real (null: vuelve al documento), espera dos cuadros y da el editor. */
async function mostrar(control: ControlReposo, doc: Documento | null): Promise<EditorReposo | null> {
  let ed = await control("documento", null);
  if (doc) ed = await control("reposo", doc);
  for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r));
  return ed;
}

/** Toca un botón de la barra (Play, Detener) si está activo. */
function tocar(nombre: string): void {
  const b = document.querySelector<HTMLButtonElement>(`button[aria-label="${nombre}"]`);
  if (b && !b.disabled) b.click();
}

const estadoVentana = () => ({ visible: document.visibilityState, foco: document.hasFocus() });

/** Cuadros y turnos de un tramo. */
const tramo = (d: Corridas) => ({ cuadros: cuadros(d), turnos: turnos(d), corridas: d });

/** «falta» (T60): la cuenta, el vencimiento y el disparo a mano de F1, medidos con `c`. */
async function medirFalta(c: Contador, ed: EditorReposo, s1: string, f: string) {
  if (!ed.presionarPulsador(s1, true)) throw new Error("R12: S1 no hizo nada.");
  const t0 = performance.now();
  const hasta = (ms: number) => c.esperar(Math.max(0, t0 + ms - performance.now()));
  await hasta(5000);
  const a = c.leer();
  await hasta(9900);
  const b = c.leer();
  await hasta(15_000);
  const d = c.leer();
  if (ed.disparados.length !== 1) throw new Error("R12: la falta no disparó F1.");
  if (!ed.tocarProteccion(f)) throw new Error("R12: rearmar F1 no hizo nada.");
  await c.esperar(5000);
  const e = c.leer();
  if (!ed.tocarProteccion(f, { disparo: true, polo: 0 }) || ed.disparados.length !== 1) throw new Error("R12: disparar F1 no hizo nada.");
  await c.esperar(5100);
  const g = c.leer();
  return { cuenta: tramo(restar(b, a)), vence: tramo(restar(d, b)), mano: tramo(restar(g, e)) };
}

export function crearApiReposo(control: ControlReposo, ventana: VentanaContable): ApiReposo {
  let contador: Contador | null = null;
  let inicio: { corridas: Corridas; t: number } | null = null;
  const cont = () => (contador ??= contar(ventana));

  return {
    async preparar(caso) {
      const c = cont();
      tocar("Detener");
      const ff = caso === "falta" ? escenaFF(1) : null;
      const x = ff ?? escenaX(caso === "grande" || caso === "cien" ? undefined : 1);
      // T57 y T59: el tiempo de los KT del caso; S1 fijado los deja contando.
      const tiempo = TIEMPO_CASO[caso];
      if (tiempo) for (const k of x.doc.hojas[0]!.componentes) if (k.tipo.startsWith("kt.bobina")) k.params = { ...k.params, tiempo };
      const ed = await mostrar(control, x.doc);
      tocar("Play");
      if (!ed?.simulacion) throw new Error("R12: la escena X no entra a Simular.");
      const corriendo = caso === "cuenta" || caso === "cien";
      if (caso === "cien") {
        for (const id of x.s1) if (!ed.presionarPulsador(id, true)) throw new Error("R12: S1 no hizo nada.");
      } else if (caso === "clic") {
        // S1 da tensión a KT1 (a la conexión: cuenta); al soltar cae y cancela.
        if (!ed.presionarPulsador(x.s1[0]!)) throw new Error("R12: S1 no hizo nada.");
        await c.esperar(300);
        if (!ed.soltarSimulacion()) throw new Error("R12: soltar S1 no hizo nada.");
      } else if (caso === "cuenta" && !ed.presionarPulsador(x.s1[0]!, true)) throw new Error("R12: S1 no hizo nada.");
      while (ed.avisos.enReposoR11) await c.esperar(50);
      const falta = ff ? await medirFalta(c, ed, ff.s1[0]!, ff.f[0]!) : undefined;
      // Quieto: QUIETO_MS seguidos sin que corra nada (zoom, avisos, R11…). Con cuentas corriendo (T59) nunca lo
      // está: se espera QUIETO_MS y queda null.
      let quieto: boolean | null = corriendo ? null : false;
      let esperas = 0;
      if (corriendo) {
        await c.esperar(QUIETO_MS);
        esperas = 1;
      }
      while (quieto === false && esperas < ESPERAS_QUIETO) {
        const antes = c.leer();
        await c.esperar(QUIETO_MS);
        esperas++;
        const d = restar(c.leer(), antes);
        quieto = cuadros(d) + turnos(d) === 0;
      }
      const hoja = x.doc.hojas[0]!;
      return JSON.stringify({ caso, componentes: hoja.componentes.length, cables: hoja.cables.length, quieto, esperaS: (esperas * QUIETO_MS) / 1000, falta });
    },
    abrir() {
      inicio = { corridas: cont().leer(), t: performance.now() };
      return JSON.stringify(estadoVentana());
    },
    cerrar() {
      if (!inicio) throw new Error("R12: cerrar sin abrir.");
      const d = restar(cont().leer(), inicio.corridas);
      const ms = performance.now() - inicio.t;
      inicio = null;
      return JSON.stringify({ cuadros: cuadros(d), turnos: turnos(d), corridas: d, ms, ...estadoVentana() });
    },
    async salir() {
      tocar("Detener");
      await mostrar(control, null);
      contador?.reponer();
      contador = null;
      inicio = null;
    },
  };
}

/** El ítem del menú: deja la API en `globalThis.borneraR12` (una sola vez). */
export function instalarReposo(control: ControlReposo): void {
  const g = globalThis as Record<string, unknown>;
  if (!g.borneraR12) g.borneraR12 = crearApiReposo(control, window as unknown as VentanaContable);
}
