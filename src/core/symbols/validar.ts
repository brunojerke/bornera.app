// Chequeos de una definición de símbolo que el sistema de tipos no puede hacer.
// Cada símbolo nuevo debe pasar `validarDefinicion` en su test de bornes.

import { SUBGRUPOS, esFuente, esSeguidor, tienePolos, type DefinicionSimbolo, type Direccion, type Primitiva } from "./tipos";

/** Prefijo de etiqueta válido: solo letras mayúsculas. */
const PREFIJO_VALIDO = /^[A-Z]+$/;

/** La primitiva (sin textos) cabe en la caja de `ancho` × `alto` centrada en el origen. */
function primitivaEnCaja(p: Exclude<Primitiva, { forma: "texto" }>, ancho: number, alto: number): boolean {
  const e = 1e-9;
  const adentro = (x: number, y: number) => Math.abs(x) <= ancho / 2 + e && Math.abs(y) <= alto / 2 + e;
  switch (p.forma) {
    case "linea":
      return adentro(p.x1, p.y1) && adentro(p.x2, p.y2);
    case "arco":
    case "circulo":
      return adentro(p.cx - p.r, p.cy - p.r) && adentro(p.cx + p.r, p.cy + p.r);
    case "rectangulo":
      return adentro(p.x, p.y) && adentro(p.x + p.ancho, p.y + p.alto);
  }
}

/** Dos textos iguales: posición, texto, alto y alineación. */
function mismoTexto(a: Extract<Primitiva, { forma: "texto" }>, b: Extract<Primitiva, { forma: "texto" }>): boolean {
  return a.x === b.x && a.y === b.y && a.texto === b.texto && a.alto === b.alto && (a.alineacion ?? "izquierda") === (b.alineacion ?? "izquierda");
}

/**
 * Hacia dónde queda afuera desde un punto del borde de una caja de
 * `ancho` × `alto` centrada en el origen: una dirección en un lado, dos en una
 * esquina, ninguna si el punto está adentro.
 */
export function direccionesAfuera(x: number, y: number, ancho: number, alto: number): Direccion[] {
  const d: Direccion[] = [];
  if (y === -alto / 2) d.push("arriba");
  if (y === alto / 2) d.push("abajo");
  if (x === -ancho / 2) d.push("izquierda");
  if (x === ancho / 2) d.push("derecha");
  return d;
}

/** Devuelve la lista de errores de la definición; vacía si está bien. */
export function validarDefinicion(def: DefinicionSimbolo): string[] {
  const errores: string[] = [];
  const { ancho, alto } = def.tamano;

  if (def.tipo.trim() === "") errores.push("El tipo está vacío.");
  if (def.nombre.trim() === "") errores.push("El nombre está vacío.");
  if (!(SUBGRUPOS as readonly string[]).includes(def.subgrupo)) errores.push(`Falta el subgrupo de la paleta (es "${String(def.subgrupo)}").`);

  if (!Number.isInteger(ancho) || !Number.isInteger(alto) || ancho <= 0 || alto <= 0) {
    errores.push(`El tamaño debe ser entero y positivo (es ${ancho}×${alto}).`);
  }

  // Etiquetado (T17): cada símbolo es fuente, seguidor o tiene prefijo.
  const prefijo = def.prefijoEtiqueta;
  if (esFuente(def) || esSeguidor(def)) {
    if (prefijo !== undefined) {
      const quien = esFuente(def) ? "Una fuente" : "Un contacto que sigue a otro";
      errores.push(`${quien} no lleva prefijo de etiqueta (tiene "${prefijo}").`);
    }
  } else if (prefijo === undefined) {
    errores.push("Falta el prefijo de etiqueta: el símbolo se numera al colocarlo.");
  } else if (!PREFIJO_VALIDO.test(prefijo)) {
    errores.push(`El prefijo de etiqueta tiene que ser solo letras mayúsculas (es "${prefijo}").`);
  }
  // Relé temporizador (T55): el tipo, solo en una bobina o en un contacto que sigue a bobina.
  if (def.temporizador !== undefined && def.elemento !== "bobina" && def.accionamiento !== "bobina") {
    errores.push("Solo una bobina o un contacto que sigue a bobina es de temporizador.");
  }
  const primero = def.primerNumero;
  if (primero !== undefined) {
    if (prefijo === undefined) errores.push(`El primer número va solo con prefijo de etiqueta (es ${primero}).`);
    else if (!Number.isSafeInteger(primero) || primero < 0) {
      errores.push(`El primer número tiene que ser un entero ≥ 0 (es ${primero}).`);
    }
  }

  // Dibujo accionado (T33): solo contactos, protecciones (T36, D20-B) y
  // electroválvulas (T40, D-B12 A), dentro de la caja. Un texto solo si el
  // reposo tiene uno igual (la «N» del neutro, «IΔ»): así la caja de dibujo es
  // la misma en los dos estados.
  const accionado = def.primitivasAccionado;
  if (accionado !== undefined) {
    if (!tienePolos(def) && def.valvula === undefined) errores.push("Solo un contacto, una protección o una electroválvula lleva dibujo accionado.");
    for (const p of accionado) {
      if (p.forma === "texto") {
        if (!def.primitivas.some((q) => q.forma === "texto" && mismoTexto(p, q))) errores.push("El dibujo accionado solo lleva los textos del reposo.");
      } else if (!primitivaEnCaja(p, ancho, alto)) errores.push(`El dibujo accionado sale de la caja del símbolo (${p.forma}).`);
    }
  }

  // Flecha de giro (T43): solo en una carga (los motores trifásicos), sin
  // textos y dentro de la caja, así la caja de dibujo es la misma girando.
  const giro = def.primitivasGiro;
  if (giro !== undefined) {
    if (def.elemento !== "carga") errores.push("Solo una carga lleva flecha de giro.");
    for (const p of [...giro.horario, ...giro.antihorario]) {
      if (p.forma === "texto") errores.push("La flecha de giro no lleva textos.");
      else if (!primitivaEnCaja(p, ancho, alto)) errores.push(`La flecha de giro sale de la caja del símbolo (${p.forma}).`);
    }
  }

  // Zona de disparo (T44): solo en una protección, dentro de la caja.
  const z = def.zonaDisparo;
  if (z !== undefined) {
    if (def.elemento !== "proteccion") errores.push("Solo una protección lleva zona de disparo.");
    if (!(z.ancho > 0 && z.alto > 0) || z.x < -ancho / 2 || z.y < -alto / 2 || z.x + z.ancho > ancho / 2 || z.y + z.alto > alto / 2) {
      errores.push("La zona de disparo sale de la caja del símbolo.");
    }
  }
  // Corta un corto (T45): solo una protección lo dice.
  if (def.corta !== undefined && def.elemento !== "proteccion") errores.push("Solo una protección dice si corta un corto.");

  if (def.bornes.length === 0) errores.push("El símbolo no tiene bornes.");

  const nombres = new Set<string>();
  const posiciones = new Map<string, string>();
  for (const b of def.bornes) {
    if (b.nombre.trim() === "") errores.push("Hay un borne sin nombre.");

    if (nombres.has(b.nombre)) errores.push(`Borne "${b.nombre}" repetido.`);
    nombres.add(b.nombre);

    if (!Number.isInteger(b.x) || !Number.isInteger(b.y)) {
      errores.push(`Borne "${b.nombre}" fuera de la grilla: (${b.x}, ${b.y}).`);
    }

    if (Math.abs(b.x) > ancho / 2 || Math.abs(b.y) > alto / 2) {
      errores.push(`Borne "${b.nombre}" fuera de la caja del símbolo: (${b.x}, ${b.y}).`);
    } else {
      // En el borde y apuntando hacia afuera de ese borde: un cable no puede
      // atravesar el cuerpo (T13), así que un borne adentro sería inalcanzable.
      // En una esquina vale cualquiera de los dos bordes.
      const afuera = direccionesAfuera(b.x, b.y, ancho, alto);
      if (afuera.length === 0) {
        errores.push(`Borne "${b.nombre}" adentro de la caja del símbolo: (${b.x}, ${b.y}); tiene que estar en el borde.`);
      } else if (!afuera.includes(b.direccion)) {
        errores.push(`Borne "${b.nombre}" apunta hacia ${b.direccion}: tiene que apuntar hacia afuera (${afuera.join(" o ")}).`);
      }
    }

    const clave = `${b.x},${b.y}`;
    const otro = posiciones.get(clave);
    if (otro !== undefined) {
      errores.push(`Bornes "${otro}" y "${b.nombre}" en la misma posición (${b.x}, ${b.y}).`);
    } else {
      posiciones.set(clave, b.nombre);
    }
  }

  // Polos (T34; protecciones, T35 D13-A): solo contactos y protecciones; cada
  // polo, dos bornes distintos que existen; cada borne en un solo polo; uno
  // que no tiene 2 bornes, todos en polos.
  const esContacto = tienePolos(def);
  if (def.polos !== undefined) {
    if (!esContacto) errores.push("Solo un contacto o una protección lleva polos.");
    if (def.conmutados !== undefined) errores.push("Un conmutado no lleva polos: salen de `conmutados`.");
    if (def.polos.length === 0) errores.push("La lista de polos está vacía.");
    const enPolo = new Set<string>();
    for (const polo of def.polos) {
      const [a, b] = polo;
      if (polo.length !== 2 || a === b) errores.push(`El polo ${polo.join("-")} tiene que unir dos bornes distintos.`);
      for (const n of polo) {
        if (!nombres.has(n)) errores.push(`El polo ${polo.join("-")} nombra un borne que no existe: "${n}".`);
        else if (enPolo.has(n)) errores.push(`Borne "${n}" en dos polos.`);
        enPolo.add(n);
      }
    }
    // Un borne que no está en un polo tiene que estar en una carga (T40: el BU del sensor).
    const enCargas = new Set(def.cargas?.flat() ?? []);
    if (esContacto) for (const b of def.bornes) if (!enPolo.has(b.nombre) && !enCargas.has(b.nombre)) errores.push(`Borne "${b.nombre}" sin polo.`);
  } else if (def.conmutados !== undefined) {
    // Conmutados (T53, D-T53-1 A): uno solo, en un contacto de 3 bornes a mano
    // (T53) o de un KT (T55: sigue a bobina, con `temporizador`), sin polos ni
    // cargas: común, NC y NA, distintos y que existen. Es la única forma de
    // que un borne (el común) esté en dos polos.
    const aMano = def.accionamiento === "manual_momentaneo" || def.accionamiento === "manual_enclavado";
    const deKT = def.accionamiento === "bobina" && def.temporizador !== undefined;
    if ((def.elemento !== "contacto_na" && def.elemento !== "contacto_nc") || !(aMano || deKT)) errores.push("Solo un contacto a mano o de temporizador lleva conmutados.");
    if (def.conmutados.length !== 1) errores.push(`Un contacto lleva un solo conmutado (tiene ${def.conmutados.length}).`);
    if (def.bornes.length !== 3) errores.push(`Un conmutado tiene 3 bornes (tiene ${def.bornes.length}).`);
    if (def.cargas !== undefined) errores.push("Un conmutado no lleva cargas.");
    for (const { comun, nc, na } of def.conmutados) {
      if (comun === nc || comun === na || nc === na) errores.push(`El conmutado ${comun}-${nc}-${na} tiene que tener tres bornes distintos.`);
      for (const n of [comun, nc, na]) if (!nombres.has(n)) errores.push(`El conmutado ${comun}-${nc}-${na} nombra un borne que no existe: "${n}".`);
    }
  } else if (esContacto && def.bornes.length > 0 && def.bornes.length !== 2) {
    const quien = def.elemento === "proteccion" ? "Una protección" : "Un contacto";
    errores.push(`${quien} de ${def.bornes.length} bornes necesita polos.`);
  }

  // Cargas y salida (T39, D-B7 A): pares de bornes distintos que existen, cada
  // borne en una sola carga; la salida, bornes que existen, fuera de cargas y
  // polos, y solo en un titular (con prefijo): una fuente o un seguidor no.
  const enCarga = new Set<string>();
  if (def.cargas !== undefined) {
    for (const par of def.cargas) {
      const [a, b] = par;
      if (par.length !== 2 || a === b) errores.push(`La carga ${par.join("-")} tiene que unir dos bornes distintos.`);
      for (const n of par) {
        if (!nombres.has(n)) errores.push(`La carga ${par.join("-")} nombra un borne que no existe: "${n}".`);
        else if (enCarga.has(n)) errores.push(`Borne "${n}" en dos cargas.`);
        enCarga.add(n);
      }
    }
  }
  if (def.salida !== undefined) {
    if (esFuente(def) || esSeguidor(def)) errores.push("Solo un titular (con prefijo) lleva salida.");
    const claves = Object.keys(def.salida);
    if (claves.length === 0) errores.push("La salida está vacía.");
    const enPolo = new Set(def.polos?.flat() ?? []);
    for (const n of claves) {
      const papel = def.salida[n];
      if (!nombres.has(n)) errores.push(`La salida nombra un borne que no existe: "${n}".`);
      if (enCarga.has(n) || enPolo.has(n)) errores.push(`Borne "${n}" de salida en una carga o un polo.`);
      if (papel !== "fase" && papel !== "neutro") errores.push(`Borne "${n}" de salida con papel "${String(papel)}": fase o neutro.`);
    }
  }

  // Corriente (T51, D-6c-2 A): la de la salida va con la salida; la que se
  // acepta, solo en lo que puede ser carga.
  const corrientes = ["continua", "alterna"];
  if ((def.salida !== undefined) !== (def.corrienteSalida !== undefined)) errores.push("La corriente de salida va con la salida, y la salida con su corriente.");
  if (def.corrienteSalida !== undefined && !corrientes.includes(def.corrienteSalida)) errores.push(`Corriente de salida "${String(def.corrienteSalida)}": continua o alterna.`);
  if (def.corriente !== undefined) {
    if (!corrientes.includes(def.corriente)) errores.push(`Corriente "${String(def.corriente)}": continua o alterna.`);
    if (def.elemento !== "carga" && def.elemento !== "bobina" && def.cargas === undefined) errores.push("Solo una carga, una bobina o un símbolo con cargas acepta una corriente.");
  }

  // Electroválvula (T40, D-T40-2 A): una carga con `cargas`, una en la
  // monoestable y dos en la biestable, y con dibujo accionado.
  const valvula = def.valvula;
  if (valvula !== undefined) {
    if (valvula !== "monoestable" && valvula !== "biestable") errores.push(`Electroválvula "${String(valvula)}": monoestable o biestable.`);
    if (def.elemento !== "carga") errores.push("Solo una carga es electroválvula.");
    const cuantas = valvula === "biestable" ? 2 : 1;
    if (def.cargas?.length !== cuantas) errores.push(`Una electroválvula ${valvula} lleva ${cuantas === 1 ? "una carga" : "dos cargas"}.`);
    if (def.primitivasAccionado === undefined) errores.push("Una electroválvula lleva dibujo accionado.");
  }

  return errores;
}
