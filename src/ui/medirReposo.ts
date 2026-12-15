// «Medir reposo (R12)» del menú de desarrollo (T54; docs/plan-T54.md): deja en
// `globalThis.borneraR12` lo que usan `tests/bench/p2-arranque.ps1 -Caso
// reposo` (por el puerto de depuración) y el humo `t54-reposo.mjs`. La escena
// X va en la ventana real, en Simular con Play, como el botón.
//
//   await borneraR12.preparar("chica" | "grande" | "clic" | "cuenta")  escena, Play y quieto
//   borneraR12.abrir()    empieza la ventana (sin nada que corra del medidor)
//   borneraR12.cerrar()   la termina: cuadros y turnos que corrieron
//   await borneraR12.salir()  vuelve a Editar y al documento; repone la ventana
//
// «cuenta» (T57, informa): X chica con KT1 de 60 s y S1 fijado, contando.
//
// Entre `abrir` y `cerrar` el medidor no corre nada: quien mide espera afuera.
// Se baja con `import()`: no está en el JS de arranque, y por eso solo importa
// lo suyo (C2a de la fase 6c).

import type { Documento } from "../core/model/documento";
import { escenaX } from "../editor/bancoTemporizadores";
import { contar, cuadros, restar, turnos, type Contador, type Corridas, type VentanaContable } from "./contadoresReposo";

export type CasoReposo = "chica" | "grande" | "clic" | "cuenta";

/**
 * Lo que da la ventana (Ventana.svelte), lo mínimo para no agrandar el JS de
 * arranque: pone la escena (con "reposo", la X de `doc`), espera a Svelte y
 * devuelve el editor a la vista. Play y Detener se tocan por sus botones.
 */
export type ControlReposo = (escena: "reposo" | "documento", doc: Documento | null) => Promise<EditorReposo | null>;

export interface EditorReposo {
  presionarPulsador(id: string, mayus?: boolean): boolean;
  soltarSimulacion(): boolean;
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

export function crearApiReposo(control: ControlReposo, ventana: VentanaContable): ApiReposo {
  let contador: Contador | null = null;
  let inicio: { corridas: Corridas; t: number } | null = null;
  const cont = () => (contador ??= contar(ventana));

  return {
    async preparar(caso) {
      const c = cont();
      tocar("Detener");
      const x = escenaX(caso === "grande" ? undefined : 1);
      // T57: KT1 de 60 s; S1 fijado lo deja contando.
      if (caso === "cuenta") for (const k of x.doc.hojas[0]!.componentes) if (k.tipo.startsWith("kt.bobina")) k.params = { ...k.params, tiempo: "60" };
      const ed = await mostrar(control, x.doc);
      tocar("Play");
      if (!ed?.simulacion) throw new Error("R12: la escena X no entra a Simular.");
      if (caso === "clic") {
        // S1 da tensión a KT1 (a la conexión: cuenta); al soltar cae y cancela.
        if (!ed.presionarPulsador(x.s1[0]!)) throw new Error("R12: S1 no hizo nada.");
        await c.esperar(300);
        if (!ed.soltarSimulacion()) throw new Error("R12: soltar S1 no hizo nada.");
      } else if (caso === "cuenta" && !ed.presionarPulsador(x.s1[0]!, true)) throw new Error("R12: S1 no hizo nada.");
      while (ed.avisos.enReposoR11) await c.esperar(50);
      // Quieto: QUIETO_MS seguidos sin que corra nada (zoom, avisos, R11…).
      let quieto = false;
      let esperas = 0;
      while (!quieto && esperas < ESPERAS_QUIETO) {
        const antes = c.leer();
        await c.esperar(QUIETO_MS);
        esperas++;
        const d = restar(c.leer(), antes);
        quieto = cuadros(d) + turnos(d) === 0;
      }
      const hoja = x.doc.hojas[0]!;
      return JSON.stringify({ caso, componentes: hoja.componentes.length, cables: hoja.cables.length, quieto, esperaS: (esperas * QUIETO_MS) / 1000 });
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
