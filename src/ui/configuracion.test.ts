import { describe, expect, it } from "vitest";
import {
  CLAVE_CONFIG,
  CLAVE_REGLAS_VIEJA,
  CLAVE_TEMA_VIEJA,
  CONFIG_POR_DEFECTO,
  COPIAS,
  efectiva,
  esAtajoConfiguracion,
  guardarConfig,
  leerConfig,
  normalizarConfig,
  pasoAjuste,
  textoCopia,
  textoPaso,
  VERSION_CONFIG,
  type AlmacenConfig,
  type Configuracion,
} from "./configuracion";
import { relojDeVentana } from "./relojParpadeo";
import { SIN_COMANDOS_MS, MAXIMO_SIN_COPIA_MS } from "./autoguardado";

const almacen = (inicial: Record<string, string> = {}): AlmacenConfig & { datos: Map<string, string> } => {
  const datos = new Map(Object.entries(inicial));
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v) };
};

const roto: AlmacenConfig = {
  getItem: () => {
    throw new Error("bloqueado");
  },
  setItem: () => {
    throw new Error("lleno");
  },
};

describe("configuración (I5d1): valores por defecto = lo de antes", () => {
  it("por defecto: oscuro, Plex 100 %, cuadrícula y reglas, 2,5 mm con ajuste, parpadeo según Windows, copia 10 s / 60 s, sin liviano, con etiquetado (I5d2)", () => {
    expect(CONFIG_POR_DEFECTO).toEqual({
      tema: "oscuro",
      letra: "plex",
      tamanoLetra: 100,
      cuadricula: true,
      reglas: true,
      pasoCuadricula: 1,
      ajuste: true,
      parpadeo: "sistema",
      copia: "10-60",
      liviano: false,
      etiquetado: true,
    });
    // La copia por defecto es la de T23 (ajuste 1).
    expect(COPIAS["10-60"]).toEqual({ sinCambios: SIN_COMANDOS_MS, maximo: MAXIMO_SIN_COPIA_MS });
    expect(Object.isFrozen(CONFIG_POR_DEFECTO)).toBe(true);
  });

  it("sin nada guardado ni almacén: los valores por defecto", () => {
    expect(leerConfig(almacen())).toEqual(CONFIG_POR_DEFECTO);
    expect(leerConfig(null)).toEqual(CONFIG_POR_DEFECTO);
  });
});

describe("configuración: se guarda y se lee (sobrevive a cerrar y abrir)", () => {
  it("guarda con versión y vuelve igual", () => {
    const a = almacen();
    const c: Configuracion = { ...CONFIG_POR_DEFECTO, tema: "claro", tamanoLetra: 125, pasoCuadricula: 2, ajuste: false, parpadeo: "no", copia: "60-300", liviano: true, etiquetado: false };
    guardarConfig(a, c);
    const guardado = JSON.parse(a.datos.get(CLAVE_CONFIG)!);
    expect(guardado.version).toBe(VERSION_CONFIG);
    expect(leerConfig(a)).toEqual(c);
  });

  it("almacén que falla: no tira, por defecto al leer y en memoria al guardar", () => {
    expect(leerConfig(roto)).toEqual(CONFIG_POR_DEFECTO);
    expect(() => guardarConfig(roto, CONFIG_POR_DEFECTO)).not.toThrow();
  });
});

describe("configuración rota", () => {
  it.each(["{", "null", "[]", "42", '"texto"', "", "{}"])("JSON %j: todo por defecto, sin colgarse", (texto) => {
    expect(leerConfig(almacen({ [CLAVE_CONFIG]: texto }))).toEqual(CONFIG_POR_DEFECTO);
  });

  it("cada campo inválido o desconocido toma su defecto; los buenos se conservan", () => {
    const c = leerConfig(
      almacen({
        [CLAVE_CONFIG]: JSON.stringify({
          version: 99,
          tema: "claro",
          letra: "comic",
          tamanoLetra: 300,
          cuadricula: "no",
          reglas: false,
          pasoCuadricula: 3,
          ajuste: 0,
          parpadeo: "no",
          copia: "1-2",
          liviano: true,
          etiquetado: "no",
          otra: 1,
        }),
      }),
    );
    expect(c).toEqual({ ...CONFIG_POR_DEFECTO, tema: "claro", reglas: false, parpadeo: "no", liviano: true });
    expect("otra" in c).toBe(false);
  });

  it("normalizar siempre da todos los campos, con valores posibles", () => {
    for (const v of [undefined, null, 1, "x", [], { tema: 3 }]) expect(Object.keys(normalizarConfig(v)).sort()).toEqual(Object.keys(CONFIG_POR_DEFECTO).sort());
  });
});

describe("migración de las claves de I5b2", () => {
  it("la primera vez toma bornera.tema y bornera.reglas", () => {
    expect(leerConfig(almacen({ [CLAVE_TEMA_VIEJA]: "claro", [CLAVE_REGLAS_VIEJA]: "0" }))).toEqual({ ...CONFIG_POR_DEFECTO, tema: "claro", reglas: false });
    expect(leerConfig(almacen({ [CLAVE_TEMA_VIEJA]: "otro", [CLAVE_REGLAS_VIEJA]: "1" }))).toEqual(CONFIG_POR_DEFECTO);
  });

  it("con bornera.config, las viejas no cuentan", () => {
    const a = almacen({ [CLAVE_TEMA_VIEJA]: "claro", [CLAVE_REGLAS_VIEJA]: "0" });
    guardarConfig(a, CONFIG_POR_DEFECTO);
    expect(leerConfig(a)).toEqual(CONFIG_POR_DEFECTO);
  });
});

describe("modo liviano (ajuste 4): pisa sin borrar", () => {
  it("apaga cuadrícula, reglas y parpadeo; lo elegido queda y vuelve al apagarlo", () => {
    const elegida: Configuracion = { ...CONFIG_POR_DEFECTO, cuadricula: true, reglas: true, parpadeo: "si", tema: "claro" };
    const conLiviano = { ...elegida, liviano: true };
    expect(efectiva(conLiviano)).toEqual({ ...conLiviano, cuadricula: false, reglas: false, parpadeo: "no" });
    // Lo guardado no cambia: al apagarlo, vuelve lo de antes.
    const a = almacen();
    guardarConfig(a, conLiviano);
    expect(efectiva({ ...leerConfig(a), liviano: false })).toEqual(elegida);
  });

  it("sin liviano, la efectiva es la misma", () => {
    const c = { ...CONFIG_POR_DEFECTO };
    expect(efectiva(c)).toBe(c);
  });
});

describe("paso, ajuste y textos", () => {
  it("paso de ajuste: el de la cuadrícula con ajuste; 1 unidad (2,5 mm) sin él (D-4 A)", () => {
    expect(pasoAjuste({ ...CONFIG_POR_DEFECTO, pasoCuadricula: 4 })).toBe(4);
    expect(pasoAjuste({ ...CONFIG_POR_DEFECTO, pasoCuadricula: 4, ajuste: false })).toBe(1);
  });

  it("textos de paso y de copia", () => {
    expect([1, 2, 4].map(textoPaso)).toEqual(["2,5 mm", "5 mm", "10 mm"]);
    expect(textoCopia("10-60")).toBe("10 s / 1 min");
    expect(textoCopia("30-120")).toBe("30 s / 2 min");
    expect(textoCopia("60-300")).toBe("1 min / 5 min");
  });
});

describe("Ctrl+, (ajuste 7)", () => {
  const t = (key: string, code: string, extra: Partial<Record<"ctrlKey" | "shiftKey" | "altKey" | "metaKey", boolean>> = {}) => ({
    key,
    code,
    ctrlKey: true,
    shiftKey: false,
    altKey: false,
    metaKey: false,
    ...extra,
  });
  it("Ctrl+, sí; con Mayús, Alt o sin Ctrl, no", () => {
    expect(esAtajoConfiguracion(t(",", "Comma"))).toBe(true);
    // Teclado donde la coma está en otra tecla, o la tecla física da otro carácter.
    expect(esAtajoConfiguracion(t(",", "KeyM"))).toBe(true);
    expect(esAtajoConfiguracion(t(";", "Comma"))).toBe(true);
    expect(esAtajoConfiguracion(t(",", "Comma", { shiftKey: true }))).toBe(false);
    expect(esAtajoConfiguracion(t(",", "Comma", { altKey: true }))).toBe(false);
    expect(esAtajoConfiguracion(t(",", "Comma", { ctrlKey: false }))).toBe(false);
    expect(esAtajoConfiguracion(t(".", "Period"))).toBe(false);
  });
});

describe("parpadeo según la configuración", () => {
  const ventana = (reducido: boolean) => ({
    performance: { now: () => 0 },
    setTimeout: () => 0,
    clearTimeout: () => undefined,
    matchMedia: () => ({ matches: reducido }),
  });
  it("«según Windows» mira el sistema; «sí» y «no» lo fijan", () => {
    expect(relojDeVentana(ventana(true)).sinAnimaciones()).toBe(true);
    expect(relojDeVentana(ventana(false), () => "sistema").sinAnimaciones()).toBe(false);
    expect(relojDeVentana(ventana(true), () => "si").sinAnimaciones()).toBe(false);
    expect(relojDeVentana(ventana(false), () => "no").sinAnimaciones()).toBe(true);
  });
});

describe("configuración: etiquetado automático (I5d2)", () => {
  it("una configuración de I5d1 (sin el campo) lo deja encendido; guardado apagado, vuelve apagado", () => {
    const deI5d1 = { version: 1, ...CONFIG_POR_DEFECTO } as Record<string, unknown>;
    delete deI5d1.etiquetado;
    expect(leerConfig(almacen({ [CLAVE_CONFIG]: JSON.stringify(deI5d1) })).etiquetado).toBe(true);
    const a = almacen();
    guardarConfig(a, { ...CONFIG_POR_DEFECTO, etiquetado: false });
    expect(leerConfig(a).etiquetado).toBe(false);
  });

  it("el modo liviano no lo pisa", () => {
    expect(efectiva({ ...CONFIG_POR_DEFECTO, liviano: true, etiquetado: false }).etiquetado).toBe(false);
  });
});
