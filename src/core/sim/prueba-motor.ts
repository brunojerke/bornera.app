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
// Solo lo importan los tests: el código de la app no lo usa.
import type { Netlist } from "./netlist";

export interface FotoLenta {
  pulsados: string[];
  tension: boolean[];
  conducen: boolean[];
  encendidas: boolean[];
  posiciones: boolean[];
  potencialDeRed: (number | null)[];
  giros: number[];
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
  /** Protecciones abiertas o disparadas (T44), por id. */
  private estados = new Map<string, string>();
  /** Polos fundidos (T44): «id|polo». */
  private fundidos = new Set<string>();
  private detenida: unknown = null;
  private avisos: unknown[] = [];
  private nuevos: unknown[] = [];
  private dados = new Set<string>();
  private ultimo: { conducen: boolean[]; encendidas: boolean[]; potencialDeRed: (number | null)[] };

  constructor(
    private readonly n: Netlist,
    private readonly tope: number = 2 * n.bobinas.length + 50,
  ) {
    this.tension = n.bobinas.map(() => false);
    this.posiciones = n.valvulas.map(() => false);
    this.faltas = n.motores.map(() => false);
    this.ultimo = { conducen: [], encendidas: [], potencialDeRed: [] };
    this.correr();
  }

  pulsar(...comps: string[]): void {
    if (this.detenida) return void (this.nuevos = []);
    const manuales = new Set(this.n.contactos.filter((c) => c.accionamiento === "manual_momentaneo" || c.accionamiento === "manual_enclavado").map((c) => c.comp));
    const nuevos = comps.filter((c) => manuales.has(c) && !this.pulsados.has(c));
    if (nuevos.length === 0) return void (this.nuevos = []);
    for (const c of nuevos) this.pulsados.add(c);
    this.correr();
  }

  soltar(...comps: string[]): void {
    if (this.detenida) return void (this.nuevos = []);
    const sueltos = comps.filter((c) => this.pulsados.has(c));
    if (sueltos.length === 0) return void (this.nuevos = []);
    for (const c of sueltos) this.pulsados.delete(c);
    this.correr();
  }

  /** Un clic en una protección o en un contacto de su térmico (T44). */
  tocar(comp: string, toque: { disparo: boolean; polo: number }): void {
    this.nuevos = [];
    if (this.detenida) return;
    const n = this.n;
    const p = n.protecciones.find((x) => x.comp === comp) ?? n.protecciones.find((x) => x.clase === "termico" && x.contactosTermico.includes(comp));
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
    } else if (p.clase === "termico" || ((p.clase === "diferencial" || p.clase === "guardamotor") && toque.disparo)) {
      if (e === "disparada" && p.clase === "termico") this.estados.delete(p.comp);
      else if (e !== undefined) return;
      else {
        this.estados.set(p.comp, "disparada");
        previos.push({ tipo: "disparo", comp: p.comp, etiqueta: p.etiqueta, clase: p.clase });
      }
    } else if (e !== undefined) this.estados.delete(p.comp);
    else this.estados.set(p.comp, "abierta");
    this.correr(previos);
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

  /** Un recálculo con las bobinas quietas. */
  private recalcular() {
    const n = this.n;
    const conducen = n.contactos.map((c) => {
      let activo = false;
      if (c.accionamiento === "manual_momentaneo" || c.accionamiento === "manual_enclavado") activo = this.pulsados.has(c.comp);
      else if (c.accionamiento === null) {
        // Protección (T44): cerrada salvo abierta, disparada (menos el térmico, que no abre sus polos) o fundida.
        const termico = n.protecciones.find((x) => x.comp === c.comp)?.clase === "termico";
        activo = !(this.estados.has(c.comp) && !termico) && !this.fundidos.has(`${c.comp}|${c.polo}`);
      } else if (c.accionamiento === "termico") {
        // 95-96 y 97-98 (T44): accionados con un térmico disparado de su etiqueta.
        activo = c.etiqueta !== "" && n.protecciones.some((x) => x.clase === "termico" && x.etiqueta === c.etiqueta && this.estados.get(x.comp) === "disparada");
      }
      else if (c.accionamiento === "bobina") {
        const g = n.bobinas.findIndex((b) => b.etiqueta === c.etiqueta);
        activo = g >= 0 && this.tension[g]!;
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
    const potsDe = grupos.map((m) => new Set(m.flatMap((r) => n.redes[r]!.potenciales)));
    const unico = (r: number): number | null => {
      const s = potsDe[grupoDe[r]!]!;
      return s.size === 1 ? [...s][0]! : null;
    };
    const encendidas = n.cargas.map((k) => {
      const pa = unico(k.a);
      const pb = unico(k.b);
      return pa !== null && pb !== null && pa !== pb && (n.potenciales[pa]!.papel === "fase" || n.potenciales[pb]!.papel === "fase");
    });
    const deseado = n.bobinas.map((b) => b.cargas.some((k) => encendidas[k]));
    const enCorto = potsDe.map((s) => s.size >= 2);
    return { conducen, grupoDe, grupos, potsDe, unico, encendidas, deseado, enCorto };
  }

  private correr(previos: { tipo: string; [k: string]: unknown }[] = []): void {
    const n = this.n;
    this.nuevos = [...previos];
    this.avisos.push(...previos);
    const vistos: string[] = [];
    const cambiadas: number[] = [];
    let antes: number[] = [];
    let ultima = -1;
    let r = this.recalcular();
    for (let paso = 0; ; paso++) {
      const quieren = n.bobinas.map((_, g) => g).filter((g) => r.deseado[g] !== this.tension[g]);
      for (const q of antes) if (q !== ultima && !quieren.includes(q)) this.avisar({ tipo: "carrera", etiquetas: [n.bobinas[ultima]!.etiqueta, n.bobinas[q]!.etiqueta] });
      if (r.enCorto.some((x) => x)) {
        const redes = n.redes.map((_, i) => i).filter((i) => r.enCorto[r.grupoDe[i]!]);
        const potenciales = [...new Set(redes.flatMap((i) => n.redes[i]!.potenciales))].sort((a, b) => a - b);
        const ps = potenciales.map((p) => n.potenciales[p]!);
        const nombres = ps.map((p) => (ps.some((q) => q !== p && q.nombre === p.nombre) ? `${p.papel === "fase" ? "Fase" : "Neutro"} ${p.nombre}` : p.nombre));
        this.detenida = { tipo: "corto", redes, potenciales, nombres };
        break;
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
          if (otros.size < 2) return;
          const orden = [...cargas].sort((a, b) => a - b);
          this.avisar({ tipo: "serie", cargas: orden.map((k) => n.cargas[k]!.comp), etiquetas: orden.map((k) => n.cargas[k]!.etiqueta) });
        });
        break;
      }
      const clave = JSON.stringify(this.tension);
      const i = vistos.indexOf(clave);
      if (i >= 0) {
        const ciclo = [...new Set(cambiadas.slice(i))].sort((a, b) => a - b);
        this.detenida = { tipo: "oscila", etiquetas: ciclo.map((g) => n.bobinas[g]!.etiqueta) };
        break;
      }
      if (paso >= this.tope) {
        this.detenida = { tipo: "tope", pasos: this.tope };
        break;
      }
      vistos.push(clave);
      ultima = quieren[0]!;
      this.tension[ultima] = !this.tension[ultima];
      cambiadas.push(ultima);
      antes = quieren;
      r = this.recalcular();
    }
    if (this.detenida) this.avisar(this.detenida as { tipo: string });
    // Electroválvulas (T40): la monoestable sigue a su carga; la biestable cambia solo en un estado estable.
    n.valvulas.forEach((v, i) => {
      const a = v.a >= 0 && r.encendidas[v.a]!;
      if (!v.biestable) {
        this.posiciones[i] = a;
        return;
      }
      if (this.detenida) return;
      const b = v.b >= 0 && r.encendidas[v.b]!;
      if (a && b) this.avisar({ tipo: "dos_bobinas", comp: v.comp, etiqueta: v.etiqueta });
      else if (a) this.posiciones[i] = true;
      else if (b) this.posiciones[i] = false;
    });
    // Motores trifásicos (T43): del último cálculo; la falta de fase, solo en un estado estable y al pasar a falta.
    const estados = n.motores.map((m) => {
      const unidos = (x: number, y: number) => m.redes[x]! >= 0 && m.redes[y]! >= 0 && r.grupoDe[m.redes[x]!] === r.grupoDe[m.redes[y]!];
      if (m.redes.length === 6) {
        const estrella = unidos(3, 4) && unidos(3, 5);
        const triangulo = unidos(0, 5) && unidos(1, 3) && unidos(2, 4);
        if (!estrella && !triangulo) return "quieto";
      }
      const fases = [0, 1, 2].map((b) => {
        const p = m.redes[b]! >= 0 ? r.unico(m.redes[b]!) : null;
        return p !== null && n.potenciales[p]!.papel === "fase" ? p : null;
      });
      if (fases.every((p) => p === null)) return "quieto";
      const distintas = [...new Set(fases)].filter((p): p is number => p !== null).sort((a, b) => a - b);
      if (fases.includes(null) || distintas.length < 3) return "falta";
      const [a, b, c] = distintas as [number, number, number];
      const rotaciones = [
        [a, b, c],
        [b, c, a],
        [c, a, b],
      ];
      return rotaciones.some((x) => x.every((p, k) => p === fases[k])) ? "horario" : "antihorario";
    });
    this.giros = estados.map((e) => (e === "horario" ? 1 : e === "antihorario" ? -1 : 0));
    if (!this.detenida) {
      estados.forEach((e, i) => {
        if (e !== "falta" || this.faltas[i]) return;
        const m = n.motores[i]!;
        const a = { tipo: "falta_fase", comp: m.comp, etiqueta: m.etiqueta };
        this.avisos.push(a);
        this.nuevos.push(a);
      });
      this.faltas = estados.map((e) => e === "falta");
    }
    this.ultimo = { conducen: r.conducen, encendidas: r.encendidas, potencialDeRed: n.redes.map((_, i) => r.unico(i)) };
  }
}
