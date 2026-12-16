// Cálculo lento de referencia del motor (T30), escrito aparte a propósito:
// recorre las redes una por una (BFS por los contactos que conducen), sin
// union-find, sin tablas armadas de antemano y con conjuntos. Mismo criterio
// que `motor.ts` (docs/plan-T30.md), para comparar resultados en los tests.
// Con polos (T34): cada polo es un contacto; los de un componente se accionan juntos.
// T40: un borne es de una carga o de un polo por su nombre (el BN del sensor,
// de los dos), y las electroválvulas tienen su posición (la biestable, la
// última bobina con tensión en un estado estable).
// T43: los motores trifásicos giran por grupos (BFS) y el sentido sale de
// comparar con las tres rotaciones del orden de menor a mayor, no de contar
// inversiones como `motor.ts`; la falta de fase avisa en cada paso a falta.
// T44: protecciones a mano. El estado va en un mapa por id y un conjunto de
// «id|polo» fundidos; la protección de un clic se busca recorriendo la lista,
// y el contacto del térmico mira en cada cálculo si hay un térmico disparado
// con su etiqueta.
// T45: corto con disparo. Por grupo en corto: la distancia a la fuente sale de
// relajar los contactos que conducen hasta que nada cambia (no un BFS), se
// prueban todas las candidatas abriéndolas en el estado y recalculando, y de
// las que cortan se quedan las de mayor distancia (no se recorre por niveles).
// T46: relés. El de fases mira la secuencia con las rotaciones, como el motor,
// e itera con las bobinas en una lista de «actores» ordenada por etiqueta (no
// con un rango armado de antemano); avisa al pasar a falta o a invertida en
// un estado estable. El de sobrecorriente, como el térmico: el contacto 11-14
// u 11-12 busca en cada cálculo un 51 disparado o un relé de fases con su
// etiqueta.
// I1a: Pausa y Paso con un generador que se frena antes de mover cada bobina
// (no con datos guardados, como `motor.ts`): Play lo corre entero, un paso lo
// sigue hasta la próxima bobina y un clic arranca otro.
// T49: sistemas, con la misma regla de potenciales equiparados pero sin
// union-find: un grafo con un nodo por sistema y otro por grupo, y una arista
// por potencial. Un grupo está en corto si tiene dos potenciales de un sistema
// o si está en un ciclo (dos de sus sistemas se alcanzan sin él); como cada
// potencial está en una sola red, es lo mismo. Dos en corto son del mismo lazo
// si están en un ciclo común (ningún nodo, quitado, los separa), y lo que esto
// junta. Los cables solos, igual, con una red por grupo.
// T50: salidas condicionadas por pasadas, sin cola ni base: cada pasada
// recalcula todo con los potenciales de los sistemas con tensión (de entrada,
// la red, la continua y la variable) y enciende los que su entrada enciende
// (la carga encendida; el primario, con la secuencia), hasta que no se
// enciende ninguno. El signo de cada sistema (D-6c-7) va en un mapa y da
// vuelta la secuencia de las rotaciones.
// T51: corriente con conjuntos de nombres («continua», «alterna»): las que
// llegan (las de los sistemas de las fases de sus bornes) contra las que
// acepta; avisa al pasar a rechazar en un estado estable, como la falta.
// T52: sensor PNP. Un componente con un contacto a mano y una carga que
// comparte un borne con su polo (por el nombre: BN); en la lista de actores,
// después de los relés de fases, conduce accionado y con su carga encendida.
// La polaridad, por papel: el borne del polo en una fase y el otro en un
// neutro (después de la corriente). Al accionar arranca con la carga del
// último cálculo; al soltar, abierto. Accionado sin conducir avisa al pasar
// (o el de corriente, si su carga la rechaza).
// T56: relés temporizadores con banderas, no con la salida guardada: a la
// conexión, «vencido» (el 15-18 es tensión y vencido; se borra al caer la
// bobina); a la desconexión, «sostiene» (el 15-18 es tensión o sostiene; se
// pone al caer la bobina). La cuenta guarda cuándo arrancó, no cuándo vence,
// y se mira al terminar un recorrido estable. `avanzar` busca el menor
// vencimiento cada vez; los del mismo ms, juntos. La clave de oscila suma lo
// que da cada 15-18.
// T60: falta de fase con retardo. Como el KT, la cuenta guarda cuándo arrancó
// (por motor) y se mira al terminar un recorrido estable. El camino, con dos
// relajaciones (no BFS): la distancia a una fase con tensión y la distancia al
// motor (solo se sigue desde una red a la que llega una fase y que no es
// fuente); las candidatas se buscan recorriendo las protecciones. Al vencer,
// las del estado de antes de tocar los KT, en el orden de los motores por
// etiqueta (y por id): la primera que nombra cada protección.
// Solo lo importan los tests: el código de la app no lo usa.
import { buscarSimbolo } from "../symbols";
import { compararEtiquetas, type CondicionadaNetlist, type Netlist } from "./netlist";

type AvisoLento = { tipo: string; [k: string]: unknown };

export interface FotoLenta {
  pulsados: string[];
  tension: boolean[];
  conducen: boolean[];
  encendidas: boolean[];
  posiciones: boolean[];
  potencialDeRed: (number | null)[];
  giros: number[];
  fases: boolean[];
  sensores: boolean[];
  alimentados: boolean[];
  protecciones: [string, string][];
  fundidos: string[];
  detenida: unknown;
  avisos: unknown[];
  nuevos: unknown[];
}

export class SimulacionLenta {
  private pulsados = new Set<string>();
  private tension: boolean[];
  private posiciones: boolean[];
  private giros: number[] = [];
  private faltas: boolean[];
  /** Primarios trifásicos (T50): alimentados y su falta en el último estado estable. */
  private alimentados: boolean[] = [];
  private faltasPrimario: boolean[];
  /** Por carga (T51): lo que le llegaba y no acepta en el último estado estable («continua», «alterna», «mixta»), o null. */
  private rechazos: (string | null)[];
  /** Relés de fases accionados (T46). */
  private fases: boolean[];
  /** Relés de fases: su estado en el último estado estable (T46). */
  private estadosFases: string[];
  /** Sensores (T52): componente, etiqueta, su carga y el borne del polo en ella. */
  private readonly listaSensores: { comp: string; etiqueta: string; carga: number; bn: string }[];
  /** Sensores que conducen (T52). */
  private sensores: boolean[];
  /** Sensores accionados sin conducir en el último estado estable (T52). */
  private sinAlimentar: boolean[];
  /** Bobinas (0…B−1), relés de fases (B…) y sensores (B + F…), por etiqueta en orden natural (T46, T52). */
  private orden: number[];
  /** Protecciones abiertas o disparadas (T44), por id. */
  private estados = new Map<string, string>();
  /** Polos fundidos (T44): «id|polo». */
  private fundidos = new Set<string>();
  private detenida: unknown = null;
  private avisos: unknown[] = [];
  private nuevos: unknown[] = [];
  /** El recorrido, frenado antes de mover una bobina (I1a); null si no espera ninguna. */
  private marcha: Generator<undefined, void> | null = null;
  private dados = new Set<string>();
  private ultimo: { conducen: boolean[]; encendidas: boolean[]; potencialDeRed: (number | null)[] };
  /** Tiempo (T56): ms desde que entró. */
  private ahora = 0;
  /** Relés temporizadores (T56): por el id de su bobina, con su tipo y su tiempo. */
  private readonly kts: { comp: string; bobina: number; conexion: boolean; ms: number }[];
  /** A la conexión (T56): venció su cuenta y la bobina no cayó desde entonces. */
  private vencido: boolean[];
  /** A la desconexión (T56): cayó la bobina y el 15-18 se sostiene hasta vencer. */
  private sostiene: boolean[];
  /** Cuándo arrancó la cuenta de cada KT (T56), o null sin cuenta. */
  private inicio: (number | null)[];
  /** Los KT que vencieron en la última operación (T56). */
  private ultimosVencidos: number[] = [];
  /** Cuándo arrancó la cuenta de la falta de cada motor (T60), o null sin cuenta. */
  private inicioFalta: (number | null)[];
  /** Los motores cuya falta venció en la última operación (T60). */
  private ultimasFaltas: number[] = [];

  constructor(
    private readonly n: Netlist,
    private readonly tope: number = 2 * (n.bobinas.length + n.relesFases.length + SimulacionLenta.sensoresDe(n).length) + 50,
    private pausada = false,
  ) {
    this.tension = n.bobinas.map(() => false);
    this.fases = n.relesFases.map(() => false);
    this.estadosFases = n.relesFases.map(() => "sin");
    this.listaSensores = SimulacionLenta.sensoresDe(n);
    this.sensores = this.listaSensores.map(() => false);
    this.sinAlimentar = this.listaSensores.map(() => false);
    const B = n.bobinas.length;
    const F = n.relesFases.length;
    this.orden = [...n.bobinas.map((_, g) => g), ...n.relesFases.map((_, k) => B + k), ...this.listaSensores.map((_, s) => B + F + s)].sort(
      (x, y) => compararEtiquetas(this.etiqueta(x), this.etiqueta(y)) || x - y,
    );
    this.posiciones = n.valvulas.map(() => false);
    this.faltas = n.motores.map(() => false);
    this.faltasPrimario = n.primarios.map(() => false);
    this.rechazos = n.cargas.map(() => null);
    this.ultimo = { conducen: [], encendidas: [], potencialDeRed: [] };
    this.kts = n.bobinas
      .flatMap((b, bobina) => (b.kt ? [{ comp: b.kt.comp, bobina, conexion: b.kt.conexion, ms: b.kt.ms }] : []))
      .sort((x, y) => compararEtiquetas(x.comp, y.comp) || x.bobina - y.bobina);
    this.vencido = this.kts.map(() => false);
    this.sostiene = this.kts.map(() => false);
    this.inicio = this.kts.map(() => null);
    this.inicioFalta = n.motores.map(() => null);
    this.correr();
  }

  /** Los sensores de una netlist (T52): un contacto a mano y una carga con un borne de su polo, del mismo componente. */
  static sensoresDe(n: Netlist): { comp: string; etiqueta: string; carga: number; bn: string }[] {
    const lista: { comp: string; etiqueta: string; carga: number; bn: string }[] = [];
    for (const c of n.contactos) {
      if (c.accionamiento !== "manual_momentaneo" && c.accionamiento !== "manual_enclavado") continue;
      if (lista.some((s) => s.comp === c.comp)) continue;
      const carga = n.cargas.findIndex((k) => k.comp === c.comp && k.bornes.some((b) => c.bornes.includes(b)));
      if (carga < 0) continue;
      const bn = n.cargas[carga]!.bornes.find((b) => c.bornes.includes(b))!;
      lista.push({ comp: c.comp, etiqueta: c.etiqueta, carga, bn });
    }
    return lista;
  }

  pulsar(...comps: string[]): void {
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.detenida) return void (this.nuevos = []);
    const manuales = new Set(this.n.contactos.filter((c) => c.accionamiento === "manual_momentaneo" || c.accionamiento === "manual_enclavado").map((c) => c.comp));
    const nuevos = comps.filter((c) => manuales.has(c) && !this.pulsados.has(c));
    if (nuevos.length === 0) return void (this.nuevos = []);
    for (const c of nuevos) this.pulsados.add(c);
    // T52: el sensor accionado arranca con su carga del último cálculo.
    this.listaSensores.forEach((s, i) => {
      if (nuevos.includes(s.comp)) this.sensores[i] = this.ultimo.encendidas[s.carga] === true;
    });
    this.correr();
  }

  soltar(...comps: string[]): void {
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.detenida) return void (this.nuevos = []);
    const sueltos = comps.filter((c) => this.pulsados.has(c));
    if (sueltos.length === 0) return void (this.nuevos = []);
    for (const c of sueltos) this.pulsados.delete(c);
    this.listaSensores.forEach((s, i) => {
      if (sueltos.includes(s.comp)) this.sensores[i] = false;
    });
    this.correr();
  }

  /** Un clic en una protección o en un contacto de su térmico (T44). */
  tocar(comp: string, toque: { disparo: boolean; polo: number }): void {
    this.nuevos = [];
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.detenida) return;
    const n = this.n;
    const p = n.protecciones.find((x) => x.comp === comp) ?? n.protecciones.find((x) => (x.clase === "termico" || x.clase === "sobrecorriente") && x.contactosTermico.includes(comp));
    if (!p) return;
    const e = this.estados.get(p.comp);
    const polo = Math.min(Math.max(0, Math.trunc(toque.polo)), Math.max(0, p.polos.length - 1));
    const previos: { tipo: string; [k: string]: unknown }[] = [];
    if (p.clase === "fusible") {
      const k = `${p.comp}|${polo}`;
      if (this.fundidos.has(k)) this.fundidos.delete(k);
      else {
        const i = p.polos[polo]!;
        const c = i >= 0 ? n.contactos[i]! : null;
        const pot = c ? (this.ultimo.potencialDeRed[c.a] ?? this.ultimo.potencialDeRed[c.b] ?? null) : null;
        const donde = pot !== null ? n.potenciales[pot]!.nombre : p.bornes[polo]!.join("-");
        this.fundidos.add(k);
        previos.push({ tipo: "fundido", comp: p.comp, etiqueta: p.etiqueta, polo, donde });
      }
    } else if (p.clase === "termico" || p.clase === "sobrecorriente" || ((p.clase === "diferencial" || p.clase === "guardamotor") && toque.disparo)) {
      if (e === "disparada" && (p.clase === "termico" || p.clase === "sobrecorriente")) this.estados.delete(p.comp);
      else if (e !== undefined) return;
      else {
        this.estados.set(p.comp, "disparada");
        previos.push({ tipo: "disparo", comp: p.comp, etiqueta: p.etiqueta, clase: p.clase });
      }
    } else if (e !== undefined) this.estados.delete(p.comp);
    else this.estados.set(p.comp, "abierta");
    this.correr(previos);
  }

  /** En Pausa hay una bobina esperando (I1a). */
  get espera(): boolean {
    return this.marcha !== null;
  }

  pausar(): void {
    this.nuevos = [];
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (!this.detenida) this.pausada = true;
  }

  reanudar(): void {
    this.nuevos = [];
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.detenida) return;
    this.pausada = false;
    this.seguir();
  }

  paso(): void {
    this.nuevos = [];
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.marcha) return this.seguir();
    // T56 (D-T56-2 B): en Pausa, sin bobina esperando y con cuenta, salta al próximo vencimiento y mira.
    const t = this.pausada ? this.proximo() : null;
    if (t !== null) this.vencerEn(t);
  }

  /** El próximo vencimiento (T56): inicio + tiempo, el menor; null sin cuentas o detenida. Con las faltas (T60). */
  proximo(): number | null {
    if (this.detenida) return null;
    const vs = this.kts.flatMap((k, i) => (this.inicio[i] === null ? [] : [this.inicio[i]! + k.ms]));
    const fs = this.inicioFalta.flatMap((x) => (x === null ? [] : [x + 10_000]));
    return vs.length + fs.length === 0 ? null : Math.min(...vs, ...fs);
  }

  /** Avanza hasta `hasta` (T56): de vencimiento en vencimiento, cada uno con su recorrido; en Pausa o detenida, nada. */
  avanzar(hasta: number): void {
    this.nuevos = [];
    this.ultimosVencidos = [];
    this.ultimasFaltas = [];
    if (this.detenida || this.pausada) return;
    const nuevos: unknown[] = [];
    const vencidos: number[] = [];
    const faltas: number[] = [];
    for (let t = this.proximo(); t !== null && t <= hasta; t = this.proximo()) {
      this.vencerEn(t);
      nuevos.push(...this.nuevos);
      vencidos.push(...this.ultimosVencidos);
      faltas.push(...this.ultimasFaltas);
    }
    if (!this.detenida) this.ahora = hasta;
    this.nuevos = nuevos;
    this.ultimosVencidos = vencidos;
    this.ultimasFaltas = faltas;
  }

  /** Vencen juntos los KT de `t` (T56) y las faltas de `t` (T60), y un recorrido. */
  private vencerEn(t: number): void {
    this.ahora = t;
    const n = this.n;
    // T60: las faltas, con las candidatas del estado de antes (los KT todavía sin vencer).
    const faltas = n.motores.flatMap((_, i) => (this.inicioFalta[i] !== null && this.inicioFalta[i]! + 10_000 === t ? [i] : []));
    const previos: AvisoLento[] = [];
    if (faltas.length > 0) {
      const r = this.recalcular();
      const deCada = new Map(faltas.map((i) => [i, this.candidatasFalta(i, r)]));
      const porNombre = [...faltas].sort((a, b) => compararEtiquetas(n.motores[a]!.etiqueta, n.motores[b]!.etiqueta) || compararEtiquetas(n.motores[a]!.comp, n.motores[b]!.comp));
      const quien = new Map<number, number>();
      for (const i of porNombre) for (const k of deCada.get(i)!) if (!quien.has(k)) quien.set(k, i);
      for (const k of [...quien.keys()].sort((a, b) => a - b)) {
        const p = n.protecciones[k]!;
        this.estados.set(p.comp, "disparada");
        previos.push({ tipo: "disparo_falta", comp: p.comp, etiqueta: p.etiqueta, clase: p.clase, motor: n.motores[quien.get(k)!]!.etiqueta });
      }
      for (const i of faltas) this.inicioFalta[i] = null;
    }
    const vencidos: number[] = [];
    this.kts.forEach((k, i) => {
      if (this.inicio[i] === null || this.inicio[i]! + k.ms !== t) return;
      if (k.conexion) this.vencido[i] = true;
      else this.sostiene[i] = false;
      this.inicio[i] = null;
      vencidos.push(i);
    });
    this.correr(previos);
    this.ultimosVencidos = vencidos;
    this.ultimasFaltas = faltas;
  }

  /**
   * Las protecciones que dispararía la falta del motor `m` (T60) con el
   * cálculo `r`: el térmico, el guardamotor y el 51 sin abrir ni disparar con
   * un polo en el camino, los de menor distancia al motor, por índice.
   */
  private candidatasFalta(m: number, r: ReturnType<SimulacionLenta["recalcular"]>): number[] {
    const n = this.n;
    const fuente = (red: number) => n.redes[red]!.potenciales.some((p) => n.potenciales[p]!.papel === "fase" && r.activo.has(n.sistemaDe[p]!));
    const relajar = (d: Map<number, number>, sigue: (red: number) => boolean) => {
      for (let cambio = true; cambio; ) {
        cambio = false;
        n.contactos.forEach((c, j) => {
          if (!r.conducen[j]) return;
          for (const [x, y] of [
            [c.a, c.b],
            [c.b, c.a],
          ] as const) {
            const dx = d.get(x);
            if (dx === undefined || !sigue(x)) continue;
            if ((d.get(y) ?? Infinity) > dx + 1) {
              d.set(y, dx + 1);
              cambio = true;
            }
          }
        });
      }
    };
    const dS = new Map<number, number>(n.redes.flatMap((_, red) => (fuente(red) ? [[red, 0] as [number, number]] : [])));
    relajar(dS, () => true);
    const dM = new Map<number, number>(n.motores[m]!.redes.filter((x) => x >= 0).map((x) => [x, 0] as [number, number]));
    relajar(dM, (red) => (dS.get(red) ?? 0) > 0);
    const conD: { k: number; d: number }[] = [];
    n.protecciones.forEach((p, k) => {
      if ((p.clase !== "termico" && p.clase !== "guardamotor" && p.clase !== "sobrecorriente") || this.estados.has(p.comp)) return;
      let d = Infinity;
      for (const c of p.polos) {
        if (c < 0 || !r.conducen[c]) continue;
        const x = n.contactos[c]!;
        for (const [a, b] of [
          [x.a, x.b],
          [x.b, x.a],
        ] as const) {
          const ma = dM.get(a);
          const mb = dM.get(b);
          const sa = dS.get(a);
          const sb = dS.get(b);
          if (ma === undefined || mb === undefined || sa === undefined || sb === undefined) continue;
          if (sa > 0 && mb > ma && sb < sa) d = Math.min(d, ma);
        }
      }
      if (d < Infinity) conD.push({ k, d });
    });
    const menor = Math.min(...conD.map((x) => x.d));
    return conD.filter((x) => x.d === menor).map((x) => x.k);
  }

  /** Lo que da el 15-18 del KT `i` (T56): a la conexión, tensión y vencido; a la desconexión, tensión o sostiene. */
  private salidaKT(i: number): boolean {
    const k = this.kts[i]!;
    const t = this.tension[k.bobina]!;
    return k.conexion ? t && this.vencido[i]! : t || this.sostiene[i]!;
  }

  /** El reloj (T56), para comparar con `tiempo`, `salidas`, `vencen` y `vencidos` del motor; desde T60, `vencenFalta` y `faltasVencidas`. */
  reloj(): { tiempo: number; salidas: boolean[]; vencen: number[]; vencidos: number[]; vencenFalta: number[]; faltasVencidas: number[] } {
    return {
      tiempo: this.ahora,
      salidas: this.kts.map((_, i) => this.salidaKT(i)),
      vencen: this.kts.map((k, i) => (this.inicio[i] === null ? -1 : this.inicio[i]! + k.ms)),
      vencidos: [...this.ultimosVencidos],
      vencenFalta: this.inicioFalta.map((x) => (x === null ? -1 : x + 10_000)),
      faltasVencidas: [...this.ultimasFaltas],
    };
  }

  foto(): FotoLenta {
    return {
      pulsados: [...this.pulsados].sort(),
      tension: [...this.tension],
      conducen: this.ultimo.conducen,
      encendidas: this.ultimo.encendidas,
      posiciones: [...this.posiciones],
      potencialDeRed: this.ultimo.potencialDeRed,
      giros: [...this.giros],
      fases: [...this.fases],
      sensores: [...this.sensores],
      alimentados: [...this.alimentados],
      protecciones: [...this.estados].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
      fundidos: [...this.fundidos].sort(),
      detenida: this.detenida,
      avisos: [...this.avisos],
      nuevos: [...this.nuevos],
    };
  }

  private avisar(a: { tipo: string; [k: string]: unknown }): void {
    const k =
      a.tipo === "carrera" ? `c:${JSON.stringify(a["etiquetas"])}` : a.tipo === "serie" ? `s:${JSON.stringify(a["cargas"])}` : a.tipo === "dos_bobinas" ? `d:${String(a["comp"])}` : a.tipo;
    if (this.dados.has(k)) return;
    this.dados.add(k);
    this.avisos.push(a);
    this.nuevos.push(a);
  }

  /** La etiqueta de un actor: bobina, relé de fases (T46) o sensor (T52). */
  private etiqueta(a: number): string {
    const B = this.n.bobinas.length;
    const F = this.n.relesFases.length;
    return a < B ? this.n.bobinas[a]!.etiqueta : a < B + F ? this.n.relesFases[a - B]!.etiqueta : this.listaSensores[a - B - F]!.etiqueta;
  }

  /** El estado de un actor: tensión de la bobina, relé de fases accionado o sensor que conduce. */
  private actual(a: number): boolean {
    const B = this.n.bobinas.length;
    const F = this.n.relesFases.length;
    return a < B ? this.tension[a]! : a < B + F ? this.fases[a - B]! : this.sensores[a - B - F]!;
  }

  private invertir(a: number): void {
    const B = this.n.bobinas.length;
    const F = this.n.relesFases.length;
    if (a < B) {
      this.tension[a] = !this.tension[a];
      // T56: al caer la bobina de un KT, el de conexión olvida que venció y el de desconexión sostiene.
      const i = this.kts.findIndex((k) => k.bobina === a);
      if (i >= 0 && !this.tension[a]) {
        if (this.kts[i]!.conexion) this.vencido[i] = false;
        else this.sostiene[i] = true;
      }
    } else if (a < B + F) this.fases[a - B] = !this.fases[a - B];
    else this.sensores[a - B - F] = !this.sensores[a - B - F];
  }

  /**
   * Secuencia de tres redes (U, V y W; L1, L2 y L3): «sin» fases, «falta» (1 o
   * 2 distintas), «directa» (una rotación del orden de menor a mayor) o
   * «invertida».
   */
  private secuencia(redes: readonly number[], r: ReturnType<SimulacionLenta["conTension"]>): string {
    const n = this.n;
    const fases = [0, 1, 2].map((b) => {
      const p = redes[b]! >= 0 ? r.unico(redes[b]!) : null;
      return p !== null && n.potenciales[p]!.papel === "fase" ? p : null;
    });
    if (fases.every((p) => p === null)) return "sin";
    const distintas = [...new Set(fases)].filter((p): p is number => p !== null).sort((a, b) => a - b);
    if (fases.includes(null) || distintas.length < 3) return "falta";
    const [a, b, c] = distintas as [number, number, number];
    // T49: las tres de su propio sistema (la unión no cuenta).
    if (n.sistemaDe[a] !== n.sistemaDe[b] || n.sistemaDe[a] !== n.sistemaDe[c]) return "falta";
    const rotaciones = [
      [a, b, c],
      [b, c, a],
      [c, a, b],
    ];
    // T50 (D-6c-7): con el signo −1 de su sistema, la directa es la invertida.
    const rota = rotaciones.some((x) => x.every((p, k) => p === fases[k]));
    return rota === (r.signo(n.sistemaDe[a]!) === 1) ? "directa" : "invertida";
  }

  /**
   * Sistemas (T49) de unos conjuntos de potenciales (grupos o redes): un nodo
   * por sistema (0 a S − 1) y otro por conjunto (S en adelante), y una arista
   * por potencial. `enCorto`: dos potenciales de un sistema, o en un ciclo.
   * `lazoDe`: el menor conjunto en corto de su lazo (en un ciclo común con él,
   * y lo que eso junta). `sistemaUnido`: por sistema, el menor de los que
   * alcanza.
   */
  private sistemas(conjuntos: readonly (readonly number[])[]): { enCorto: boolean[]; lazoDe: number[]; sistemaUnido: number[] } {
    const n = this.n;
    const S = n.sistemas.length;
    const vecinos: Set<number>[] = Array.from({ length: S + conjuntos.length }, () => new Set());
    conjuntos.forEach((ps, c) => {
      for (const p of ps) {
        vecinos[n.sistemaDe[p]!]!.add(S + c);
        vecinos[S + c]!.add(n.sistemaDe[p]!);
      }
    });
    /** Los nodos que alcanza `desde` sin pasar por `sin`. */
    const alcanza = (desde: number, sin: number): Set<number> => {
      const vistos = new Set([desde]);
      const cola = [desde];
      while (cola.length > 0) {
        for (const v of vecinos[cola.shift()!]!) {
          if (v === sin || vistos.has(v)) continue;
          vistos.add(v);
          cola.push(v);
        }
      }
      return vistos;
    };
    const enCorto = conjuntos.map((ps, c) => {
      const ss = ps.map((p) => n.sistemaDe[p]!);
      const distintos = [...new Set(ss)];
      if (distintos.length < ss.length) return true;
      return distintos.some((a, i) => {
        const desde = alcanza(a, S + c);
        return distintos.some((b, j) => j > i && desde.has(b));
      });
    });
    const sistemaUnido = Array.from({ length: S }, (_, s) => Math.min(...[...alcanza(s, -1)].filter((v) => v < S)));
    // En un ciclo común: unidos, y ningún otro nodo, quitado, los separa.
    const cicloComun = (c: number, d: number): boolean => {
      if (!alcanza(S + c, -1).has(S + d)) return false;
      for (let v = 0; v < vecinos.length; v++) if (v !== S + c && v !== S + d && !alcanza(S + c, v).has(S + d)) return false;
      return true;
    };
    const lazoDe = conjuntos.map((_, c) => c);
    const cortos = conjuntos.flatMap((_, c) => (enCorto[c] ? [c] : []));
    for (let cambio = true; cambio; ) {
      cambio = false;
      for (const c of cortos)
        for (const d of cortos) {
          if (d >= c || lazoDe[c] === lazoDe[d] || !cicloComun(c, d)) continue;
          const [viejo, nuevo] = [Math.max(lazoDe[c]!, lazoDe[d]!), Math.min(lazoDe[c]!, lazoDe[d]!)];
          for (let k = 0; k < lazoDe.length; k++) if (lazoDe[k] === viejo) lazoDe[k] = nuevo;
          cambio = true;
        }
    }
    return { enCorto, lazoDe, sistemaUnido };
  }

  /** Un recálculo con las bobinas quietas. */
  private recalcular() {
    const n = this.n;
    const conducen = n.contactos.map((c) => {
      let activo = false;
      if (c.accionamiento === "manual_momentaneo" || c.accionamiento === "manual_enclavado") {
        // T52: el sensor, accionado y conduciendo.
        const s = this.listaSensores.findIndex((x) => x.comp === c.comp);
        activo = this.pulsados.has(c.comp) && (s < 0 || this.sensores[s]!);
      }
      else if (c.accionamiento === null) {
        // Protección (T44): cerrada salvo abierta, disparada (menos el térmico y el 51, T46, que no abren sus polos) o fundida.
        const clase = n.protecciones.find((x) => x.comp === c.comp)?.clase;
        const termico = clase === "termico" || clase === "sobrecorriente";
        activo = !(this.estados.has(c.comp) && !termico) && !this.fundidos.has(`${c.comp}|${c.polo}`);
      } else if (c.accionamiento === "termico") {
        // 95-96 y 97-98 (T44): accionados con un térmico disparado de su etiqueta.
        activo = c.etiqueta !== "" && n.protecciones.some((x) => x.clase === "termico" && x.etiqueta === c.etiqueta && this.estados.get(x.comp) === "disparada");
      } else if (c.accionamiento === "rele" && c.etiqueta !== "") {
        // 11-14 y 11-12 (T46): con un 51 disparado de su etiqueta, o con su relé de fases accionado.
        const sobre = n.protecciones.find((x) => x.clase === "sobrecorriente" && x.etiqueta === c.etiqueta);
        const k = n.relesFases.findIndex((x) => x.etiqueta === c.etiqueta);
        activo = sobre ? this.estados.get(sobre.comp) === "disparada" : k >= 0 && this.fases[k]!;
      }
      else if (c.accionamiento === "bobina") {
        const g = n.bobinas.findIndex((b) => b.etiqueta === c.etiqueta);
        // T56: el de un KT, lo que da su 15-18.
        const k = this.kts.findIndex((x) => x.bobina === g);
        activo = g >= 0 && (k >= 0 ? this.salidaKT(k) : this.tension[g]!);
      }
      return c.na === activo;
    });
    // Grupos por BFS, en el orden de su red más chica.
    const grupoDe: number[] = n.redes.map(() => -1);
    const grupos: number[][] = [];
    for (let i = 0; i < n.redes.length; i++) {
      if (grupoDe[i] !== -1) continue;
      const g = grupos.length;
      const cola = [i];
      grupoDe[i] = g;
      const miembros: number[] = [];
      while (cola.length > 0) {
        const r = cola.shift()!;
        miembros.push(r);
        n.contactos.forEach((c, j) => {
          if (!conducen[j]) return;
          const otra = c.a === r ? c.b : c.b === r ? c.a : -1;
          if (otra >= 0 && grupoDe[otra] === -1) {
            grupoDe[otra] = g;
            cola.push(otra);
          }
        });
      }
      grupos.push(miembros.sort((a, b) => a - b));
    }
    // T50: pasadas desde la red, la continua y la variable; en cada una se enciende toda condicionada cuya
    // entrada enciende (de un sistema con dos, la primera), hasta que no se enciende ninguna.
    const activo = new Set(n.sistemas.map((_, s) => s).filter((s) => !n.condicionadas.some((c) => c.sistema === s)));
    const signos = new Map<number, number>();
    for (;;) {
      const r = this.conTension(conducen, grupoDe, grupos, activo, signos);
      let nuevas = 0;
      for (const c of n.condicionadas) {
        if (activo.has(c.sistema)) continue;
        const sg = this.entrada(c, r);
        if (sg === 0) continue;
        activo.add(c.sistema);
        signos.set(c.sistema, sg);
        nuevas++;
      }
      if (nuevas > 0) continue;
      // Relés de fases (T46): quieren accionar con la secuencia directa.
      for (const x of n.relesFases) r.deseado.push(this.secuencia(x.redes, r) === "directa");
      // Sensores (T52): quieren conducir accionados y con su carga encendida.
      for (const s of this.listaSensores) r.deseado.push(this.pulsados.has(s.comp) && r.encendidas[s.carga]!);
      return r;
    }
  }

  /** Si la entrada de una condicionada enciende (T50): 0 no; si sí, su signo (el trifásico, la secuencia de su primario). */
  private entrada(c: CondicionadaNetlist, r: ReturnType<SimulacionLenta["conTension"]>): number {
    if (c.primario >= 0) {
      const s = this.secuencia(this.n.primarios[c.primario]!.redes, r);
      return s === "directa" ? 1 : s === "invertida" ? -1 : 0;
    }
    return c.carga >= 0 && r.encendidas[c.carga]! ? 1 : 0;
  }

  /** Lo de un recálculo con los potenciales de los sistemas de `activo` (T50). */
  private conTension(conducen: boolean[], grupoDe: number[], grupos: number[][], activo: ReadonlySet<number>, signos: ReadonlyMap<number, number>) {
    const n = this.n;
    const conTension = (p: number) => activo.has(n.sistemaDe[p]!);
    const potsDe = grupos.map((m) => new Set(m.flatMap((r) => n.redes[r]!.potenciales.filter(conTension))));
    // T49: corto, lazos y sistemas unidos; los de los cables solos (una red por grupo), para el corto por cables.
    const { enCorto, lazoDe, sistemaUnido } = this.sistemas(potsDe.map((s) => [...s]));
    const cortoRed = this.sistemas(n.redes.map((x) => x.potenciales.filter(conTension))).enCorto;
    // El potencial del grupo: el menor (una fase, si tiene); null sin potencial o en corto.
    const unico = (r: number): number | null => {
      const g = grupoDe[r]!;
      const s = potsDe[g]!;
      return s.size === 0 || enCorto[g] ? null : Math.min(...s);
    };
    const mismoSistema = (p: number, q: number) => sistemaUnido[n.sistemaDe[p]!] === sistemaUnido[n.sistemaDe[q]!];
    // T51: lo que le llega a cada carga y no acepta («mixta» con las dos), o null.
    const nombre = (bits: number) => (bits === 1 ? "continua" : "alterna");
    const rechazos: (string | null)[] = n.cargas.map(() => null);
    const encendidas = n.cargas.map((k, i) => {
      const pa = unico(k.a);
      const pb = unico(k.b);
      const on = pa !== null && pb !== null && pa !== pb && (n.potenciales[pa]!.papel === "fase" || n.potenciales[pb]!.papel === "fase") && mismoSistema(pa, pb);
      if (!on) return false;
      const llegan = new Set([pa, pb].filter((p) => n.potenciales[p]!.papel === "fase").map((p) => nombre(n.corrienteSistema[n.sistemaDe[p]!]!)));
      const acepta = n.acepta[i] === 3 ? ["continua", "alterna"] : [nombre(n.acepta[i]!)];
      if ([...llegan].every((c) => acepta.includes(c))) {
        // T52: la carga de un sensor, con el borne de su polo en una fase y el otro en un neutro.
        const s = this.listaSensores.find((x) => x.carga === i);
        if (!s) return true;
        const [enBn, enOtro] = k.bornes[0] === s.bn ? [pa, pb] : [pb, pa];
        return n.potenciales[enBn]!.papel === "fase" && n.potenciales[enOtro]!.papel === "neutro";
      }
      rechazos[i] = llegan.size === 2 ? "mixta" : [...llegan][0]!;
      return false;
    });
    const deseado = n.bobinas.map((b) => b.cargas.some((k) => encendidas[k]));
    const signo = (s: number) => signos.get(s) ?? 1;
    return { conducen, grupoDe, grupos, potsDe, unico, encendidas, rechazos, deseado, enCorto, lazoDe, cortoRed, mismoSistema, activo, signo };
  }

  /** Nombres de unos potenciales, como en «Cortocircuito entre…». */
  private nombres(potenciales: number[]): string[] {
    const ps = potenciales.map((p) => this.n.potenciales[p]!);
    return ps.map((p) => (ps.some((q) => q !== p && q.nombre === p.nombre) ? `${p.papel === "fase" ? "Fase" : "Neutro"} ${p.nombre}` : p.nombre));
  }

  /**
   * Qué dispara un corto (T45): por grupo en corto, las protecciones que cortan
   * que, abiertas solas, lo cortan, y de esas las de mayor distancia a la
   * fuente. null si algún grupo no tiene ninguna.
   */
  private cortar(r: ReturnType<SimulacionLenta["recalcular"]>): { k: number; polos: number[]; lados: number[]; potenciales: number[] }[] | null {
    const n = this.n;
    const elegidas = new Map<number, { k: number; polos: number[]; lados: number[]; potenciales: number[] }>();
    // Por lazo (T49): sus grupos se cortan juntos.
    const lazos = new Map<number, number[]>();
    r.grupos.forEach((_, g) => {
      if (!r.enCorto[g]) return;
      const l = lazos.get(r.lazoDe[g]!) ?? [];
      l.push(g);
      lazos.set(r.lazoDe[g]!, l);
    });
    for (const delLazo of lazos.values()) {
      const enLazo = new Set(delLazo);
      const miembros = delLazo.flatMap((g) => r.grupos[g]!);
      if (miembros.some((red) => r.cortoRed[red])) return null;
      // Distancias: relajar hasta que nada cambie.
      // T50: solo los potenciales con tensión.
      const conTension = (red: number) => n.redes[red]!.potenciales.filter((p) => r.activo.has(n.sistemaDe[p]!));
      const dist = new Map<number, number>(miembros.filter((red) => conTension(red).length > 0).map((red) => [red, 0]));
      for (let cambio = true; cambio; ) {
        cambio = false;
        n.contactos.forEach((c, j) => {
          if (!r.conducen[j] || !enLazo.has(r.grupoDe[c.a]!)) return;
          for (const [x, y] of [
            [c.a, c.b],
            [c.b, c.a],
          ] as const) {
            const dx = dist.get(x);
            if (dx !== undefined && (dist.get(y) ?? Infinity) > dx + 1) {
              dist.set(y, dx + 1);
              cambio = true;
            }
          }
        });
      }
      const cortan: { k: number; d: number; polos: number[]; lados: number[] }[] = [];
      n.protecciones.forEach((p, k) => {
        if (buscarSimbolo(p.tipo)?.corta !== true) return;
        const enGrupo = p.polos.map((c, polo) => ({ c, polo })).filter(({ c }) => c >= 0 && r.conducen[c] && enLazo.has(r.grupoDe[n.contactos[c]!.a]!));
        if (enGrupo.length === 0) return;
        const d = Math.max(...enGrupo.map(({ c }) => Math.min(dist.get(n.contactos[c]!.a)!, dist.get(n.contactos[c]!.b)!)));
        const fusible = p.clase === "fusible";
        // Abrirla sola en el estado, recalcular y volver atrás.
        const antes = new Map(this.estados);
        const fundidosAntes = new Set(this.fundidos);
        if (fusible) for (const { polo } of enGrupo) this.fundidos.add(`${p.comp}|${polo}`);
        else this.estados.set(p.comp, "disparada");
        const prueba = this.recalcular();
        this.estados = antes;
        this.fundidos = fundidosAntes;
        if (miembros.some((red) => prueba.enCorto[prueba.grupoDe[red]!])) return;
        const lados = enGrupo.map(({ c }) => {
          const x = n.contactos[c]!;
          return dist.get(x.b)! < dist.get(x.a)! ? x.b : x.a;
        });
        cortan.push({ k, d, polos: fusible ? enGrupo.map(({ polo }) => polo) : [], lados: fusible ? lados : [] });
      });
      if (cortan.length === 0) return null;
      const lejos = Math.max(...cortan.map((c) => c.d));
      const potenciales = [...new Set(miembros.flatMap(conTension))];
      for (const c of cortan.filter((x) => x.d === lejos)) {
        const e = elegidas.get(c.k) ?? { k: c.k, polos: [], lados: [], potenciales: [] };
        c.polos.forEach((polo, j) => {
          if (e.polos.includes(polo)) return;
          e.polos.push(polo);
          e.lados.push(c.lados[j]!);
        });
        e.potenciales = [...new Set([...e.potenciales, ...potenciales])];
        elegidas.set(c.k, e);
      }
    }
    return [...elegidas.values()].sort((a, b) => a.k - b.k);
  }

  private correr(previos: AvisoLento[] = []): void {
    this.nuevos = [...previos];
    this.avisos.push(...previos);
    this.marcha = this.recorrer();
    this.seguir();
  }

  /** Sigue el recorrido: en Pausa, hasta la próxima bobina por mover; si no, hasta el final. */
  private seguir(): void {
    while (this.marcha) {
      if (this.marcha.next().done) this.marcha = null;
      else if (this.pausada) return;
    }
  }

  private *recorrer(): Generator<undefined, void> {
    const n = this.n;
    const vistos: string[] = [];
    const cambiadas: number[] = [];
    let antes: number[] = [];
    let ultima = -1;
    let hechos = 0;
    let r = this.recalcular();
    for (;;) {
      const quieren = this.orden.filter((g) => r.deseado[g] !== this.actual(g));
      for (const q of antes) if (q !== ultima && !quieren.includes(q)) this.avisar({ tipo: "carrera", etiquetas: [this.etiqueta(ultima), this.etiqueta(q)] });
      if (r.enCorto.some((x) => x)) {
        const disparos = this.cortar(r);
        if (disparos === null) {
          const redes = n.redes.map((_, i) => i).filter((i) => r.enCorto[r.grupoDe[i]!]);
          // T50: solo los potenciales con tensión.
          const potenciales = [...new Set(redes.flatMap((i) => n.redes[i]!.potenciales.filter((p) => r.activo.has(n.sistemaDe[p]!))))].sort((a, b) => a - b);
          this.detenida = { tipo: "corto", redes, potenciales, nombres: this.nombres(potenciales) };
          break;
        }
        // T45: dispara y sigue con otro circuito (sin ciclos ni carreras de antes).
        for (const d of disparos) {
          const p = n.protecciones[d.k]!;
          if (p.clase === "fusible") for (const polo of d.polos) this.fundidos.add(`${p.comp}|${polo}`);
          else this.estados.set(p.comp, "disparada");
        }
        r = this.recalcular();
        for (const d of disparos) {
          const p = n.protecciones[d.k]!;
          const fusible = p.clase === "fusible";
          const orden = d.polos.map((polo, j) => ({ polo, lado: d.lados[j]! })).sort((a, b) => a.polo - b.polo);
          const donde = orden.map(({ polo, lado }) => {
            const c = n.contactos[p.polos[polo]!]!;
            const pot = r.unico(lado) ?? r.unico(lado === c.a ? c.b : c.a);
            return pot !== null ? n.potenciales[pot]!.nombre : p.bornes[polo]!.join("-");
          });
          const a = {
            tipo: "disparo_corto",
            comp: p.comp,
            etiqueta: p.etiqueta,
            clase: p.clase,
            polos: fusible ? orden.map((x) => x.polo) : [],
            donde: fusible ? donde : [],
            nombres: this.nombres([...d.potenciales].sort((x, y) => x - y)),
          };
          this.avisos.push(a);
          this.nuevos.push(a);
        }
        vistos.length = 0;
        cambiadas.length = 0;
        antes = [];
        ultima = -1;
        continue;
      }
      if (quieren.length === 0) {
        r.grupos.forEach((miembros, g) => {
          if (r.potsDe[g]!.size !== 0) return;
          const bornes = miembros.flatMap((red) => n.redes[red]!.bornes.map((b) => ({ ...b, red })));
          const cargas = new Set<number>();
          let soloCargas = true;
          for (const b of bornes) {
            // Por el nombre del borne (T40): el BN del sensor es de su carga y de su polo.
            const ks = n.cargas.flatMap((x, i) => (x.comp === b.comp && x.bornes.includes(b.borne) ? [i] : []));
            const cs = n.contactos.flatMap((x, i) => (x.comp === b.comp && x.bornes.includes(b.borne) ? [i] : []));
            for (const k of ks) cargas.add(k);
            if (cs.some((c) => !r.conducen[c]) || (ks.length === 0 && cs.length === 0)) soloCargas = false;
          }
          if (!soloCargas || cargas.size < 2) return;
          const otros = new Set<number>();
          for (const k of cargas) {
            const c = n.cargas[k]!;
            if (r.grupoDe[c.a] === g) {
              const p = r.unico(c.b);
              if (p !== null) otros.add(p);
            }
            if (r.grupoDe[c.b] === g) {
              const p = r.unico(c.a);
              if (p !== null) otros.add(p);
            }
          }
          // T49: dos distintos de un mismo sistema (o de dos unidos).
          const lista = [...otros];
          if (!lista.some((p, i) => lista.some((q, j) => j > i && r.mismoSistema(p, q)))) return;
          const orden = [...cargas].sort((a, b) => a - b);
          this.avisar({ tipo: "serie", cargas: orden.map((k) => n.cargas[k]!.comp), etiquetas: orden.map((k) => n.cargas[k]!.etiqueta) });
        });
        break;
      }
      const clave = JSON.stringify([this.tension, this.fases, this.sensores, this.kts.map((_, i) => this.salidaKT(i))]);
      const i = vistos.indexOf(clave);
      if (i >= 0) {
        const ciclo = [...new Set(cambiadas.slice(i))].sort((a, b) => this.orden.indexOf(a) - this.orden.indexOf(b));
        this.detenida = { tipo: "oscila", etiquetas: ciclo.map((g) => this.etiqueta(g)) };
        break;
      }
      if (hechos >= this.tope) {
        this.detenida = { tipo: "tope", pasos: this.tope };
        break;
      }
      this.asentar(r, false);
      yield;
      vistos.push(clave);
      ultima = quieren[0]!;
      this.invertir(ultima);
      cambiadas.push(ultima);
      hechos++;
      antes = quieren;
      r = this.recalcular();
    }
    if (this.detenida) this.avisar(this.detenida as { tipo: string });
    this.asentar(r, !this.detenida);
  }

  /** Lo que se ve con este cálculo: `estable`, también los avisos y la biestable de un estado estable. */
  private asentar(r: ReturnType<SimulacionLenta["recalcular"]>, estable: boolean): void {
    const n = this.n;
    // Electroválvulas (T40): la monoestable sigue a su carga; la biestable cambia solo en un estado estable.
    n.valvulas.forEach((v, i) => {
      const a = v.a >= 0 && r.encendidas[v.a]!;
      if (!v.biestable) {
        this.posiciones[i] = a;
        return;
      }
      if (!estable) return;
      const b = v.b >= 0 && r.encendidas[v.b]!;
      if (a && b) this.avisar({ tipo: "dos_bobinas", comp: v.comp, etiqueta: v.etiqueta });
      else if (a) this.posiciones[i] = true;
      else if (b) this.posiciones[i] = false;
    });
    // Relés temporizadores (T56): la cuenta, solo en un estado estable. A la conexión hace falta con tensión y sin
    // vencer; a la desconexión, sin tensión y sosteniendo (con tensión deja de sostener: el 15-18 es la tensión).
    if (estable) {
      this.kts.forEach((k, i) => {
        const t = this.tension[k.bobina]!;
        if (!k.conexion && t) this.sostiene[i] = false;
        const falta = k.conexion ? t && !this.vencido[i] : !t && this.sostiene[i]!;
        if (!falta) this.inicio[i] = null;
        else if (this.inicio[i] === null) this.inicio[i] = this.ahora;
      });
    }
    // Motores trifásicos (T43): del último cálculo; la falta de fase, solo en un estado estable y al pasar a falta.
    const estados = n.motores.map((m) => {
      const unidos = (x: number, y: number) => m.redes[x]! >= 0 && m.redes[y]! >= 0 && r.grupoDe[m.redes[x]!] === r.grupoDe[m.redes[y]!];
      if (m.redes.length === 6) {
        const estrella = unidos(3, 4) && unidos(3, 5);
        const triangulo = unidos(0, 5) && unidos(1, 3) && unidos(2, 4);
        if (!estrella && !triangulo) return "quieto";
      }
      const sec = this.secuencia(m.redes, r);
      return sec === "sin" ? "quieto" : sec === "falta" ? "falta" : sec === "directa" ? "horario" : "antihorario";
    });
    this.giros = estados.map((e) => (e === "horario" ? 1 : e === "antihorario" ? -1 : 0));
    if (estable) {
      // T60: sin falta se borra la cuenta; en falta, sin cuenta y con candidata, arranca.
      estados.forEach((e, i) => {
        if (e !== "falta") this.inicioFalta[i] = null;
        else if (this.inicioFalta[i] === null && this.candidatasFalta(i, r).length > 0) this.inicioFalta[i] = this.ahora;
      });
      estados.forEach((e, i) => {
        if (e !== "falta" || this.faltas[i]) return;
        const m = n.motores[i]!;
        const a = this.inicioFalta[i] !== null ? { tipo: "falta_fase", comp: m.comp, etiqueta: m.etiqueta, dispara: true } : { tipo: "falta_fase", comp: m.comp, etiqueta: m.etiqueta };
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.faltas = estados.map((e) => e === "falta");
    }
    // Primarios trifásicos (T50): alimentados con la secuencia directa o invertida; la falta, como en el motor.
    const dePrimario = n.primarios.map((x) => this.secuencia(x.redes, r));
    this.alimentados = dePrimario.map((e) => e === "directa" || e === "invertida");
    if (estable) {
      dePrimario.forEach((e, i) => {
        if (e !== "falta" || this.faltasPrimario[i]) return;
        const x = n.primarios[i]!;
        const a = { tipo: "falta_fase", comp: x.comp, etiqueta: x.etiqueta, trafo: true };
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.faltasPrimario = dePrimario.map((e) => e === "falta");
      // Corriente (T51): avisa al pasar a rechazar.
      const rechazosAntes = this.rechazos;
      r.rechazos.forEach((x, i) => {
        if (x === null || this.rechazos[i] !== null) return;
        const k = n.cargas[i]!;
        const a = { tipo: "corriente", comp: k.comp, etiqueta: k.etiqueta, acepta: n.acepta[i] === 1 ? "continua" : "alterna", llega: x };
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.rechazos = r.rechazos;
      // Relés de fases (T46): avisan al pasar a falta o a invertida.
      const deFases = n.relesFases.map((x) => this.secuencia(x.redes, r));
      deFases.forEach((e, i) => {
        if (e === this.estadosFases[i] || (e !== "falta" && e !== "invertida")) return;
        const x = n.relesFases[i]!;
        const a = { tipo: "rele_fases", comp: x.comp, etiqueta: x.etiqueta, causa: e === "falta" ? "falta" : "secuencia" };
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.estadosFases = deFases;
      // Sensores (T52): accionado sin conducir avisa al pasar; si su carga rechaza la corriente, el de
      // corriente (si no salió recién, al pasar a rechazarla).
      const sin = this.listaSensores.map((s, i) => this.pulsados.has(s.comp) && !this.sensores[i]);
      sin.forEach((x, i) => {
        if (!x || this.sinAlimentar[i]) return;
        const s = this.listaSensores[i]!;
        const llega = r.rechazos[s.carga];
        let a: AvisoLento | null = { tipo: "sin_alimentacion", comp: s.comp, etiqueta: s.etiqueta };
        if (llega !== null) a = rechazosAntes[s.carga] === null ? null : { tipo: "corriente", comp: s.comp, etiqueta: s.etiqueta, acepta: n.acepta[s.carga] === 1 ? "continua" : "alterna", llega };
        if (!a) return;
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.sinAlimentar = sin;
    }
    this.ultimo = { conducen: r.conducen, encendidas: r.encendidas, potencialDeRed: n.redes.map((_, i) => r.unico(i)) };
  }
}
