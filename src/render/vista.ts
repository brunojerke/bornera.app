// Vista: une un <canvas> con la cámara y las capas de dibujo (capas.ts).
// - Ajusta la resolución al tamaño real en píxeles físicos (devicePixelRatio).
// - Redibuja solo cuando se pide con `invalidar()`, en el próximo
//   requestAnimationFrame; varios pedidos en el mismo cuadro se juntan en uno.
//   Sin cambios no hay ningún cuadro pendiente: CPU en cero.
// - Además, las capas pueden pedir más cuadros: enseguida, si quedan mosaicos
//   por rehacer (se rehacen de a poco), o tras una espera, cuando el zoom se
//   detiene y la imagen escalada tiene que quedar nítida. Es trabajo con fin:
//   cuando todo está al día, no se pide nada más.

import { Camara, type Caja } from "./camara";
import { Capas, type DibujarDinamico, type OpcionesCapas } from "./capas";
import type { Contenido } from "./escena";
import type { MedidaCuadro } from "./rendimiento";

/** Factor de los botones de acercar/alejar. */
export const PASO_ZOOM = 1.25;

export class Vista {
  readonly camara = new Camara();
  /** Tamaño en píxeles CSS. */
  ancho = 0;
  alto = 0;
  /** Se llama después de cada cuadro dibujado, con lo que tardó. */
  alDibujar: ((m: MedidaCuadro) => void) | null = null;
  private dpr = 1;
  /** Ya se centró el origen la primera vez que el lienzo tuvo tamaño. */
  private iniciada = false;
  private readonly capas: Capas;
  private cuadroPendiente = 0;
  /** Temporizador del redibujo nítido después del zoom. */
  private espera = 0;
  private readonly limpiezas: (() => void)[] = [];

  constructor(
    private readonly canvas: HTMLCanvasElement,
    contenido: Contenido | null = null,
  ) {
    // Opaco: el fondo lo pinta Capas con el color del tema.
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("El navegador no soporta Canvas 2D.");
    this.capas = new Capas(ctx);
    this.capas.contenido = contenido;
    this.leerColores();
    this.observarTamano();
    this.observarTema();
  }

  get contenido(): Contenido | null {
    return this.capas.contenido;
  }

  /** Cambia lo que se dibuja (rehace la capa estática). */
  set contenido(c: Contenido | null) {
    this.capas.contenido = c;
    this.invalidarContenido();
  }

  /** Lo que se dibuja en la capa dinámica, encima de la estática, en cada cuadro. */
  set dinamico(f: DibujarDinamico | null) {
    this.capas.dinamico = f;
    this.invalidar();
  }

  get opciones(): Readonly<OpcionesCapas> {
    return this.capas.opciones;
  }

  /** Prende o apaga optimizaciones (para compararlas desde el menú de desarrollo). */
  set opciones(o: OpcionesCapas) {
    this.capas.opciones = o;
    this.invalidar();
  }

  /** Aciertos y fallos acumulados del caché de textos en la capa dinámica (diagnóstico). */
  get textosDinamica(): Readonly<{ aciertos: number; fallos: number }> {
    return this.capas.textosDinamica;
  }

  /** Bytes del caché de la capa estática. */
  get memoriaCache(): number {
    return this.capas.memoriaCache;
  }

  /**
   * No hay nada por dibujar: ni un cuadro pedido, ni mosaicos pendientes (si
   * quedan, el cuadro pide otro), ni la espera del zoom. Para las pruebas de
   * humo: comparar la pantalla recién cuando terminó de rehacerse.
   */
  get enReposo(): boolean {
    return this.cuadroPendiente === 0 && this.espera === 0;
  }

  /** Cuadrícula de la configuración (I5d1): paso en unidades y si se ve; si cambió, se rehace la capa estática. */
  ponerGrilla(base: number, visible: boolean): void {
    if (this.capas.ponerGrilla(base, visible)) this.invalidarContenido();
  }

  /** El contenido cambió: rehacer la capa estática en el próximo cuadro. */
  invalidarContenido(): void {
    this.capas.invalidarEstatica();
    this.invalidar();
  }

  /**
   * Cambió lo que se dibuja dentro de `caja` (unidades de grilla): rehacer
   * solo esa parte de la capa estática.
   */
  invalidarRegion(caja: Caja): void {
    if (this.capas.invalidarRegion(caja)) this.invalidar();
  }

  /**
   * Cambió el estado de la simulación dentro de `cajas` (T33, D8-A): rehacer
   * solo esa parte y descartar los mosaicos de otros niveles de zoom, que lo
   * mostrarían viejo (ajuste 2).
   */
  invalidarEstado(cajas: readonly Caja[]): void {
    let cuadro = this.capas.descartarOtrosNiveles();
    for (const k of cajas) cuadro = this.capas.invalidarRegion(k) || cuadro;
    if (cuadro) this.invalidar();
  }

  /**
   * Pide un redibujo para el próximo cuadro (si no hay uno ya pedido). Si solo
   * se movió la cámara o cambió la capa dinámica, la estática se reusa.
   */
  invalidar(): void {
    if (this.cuadroPendiente) return;
    this.cuadroPendiente = requestAnimationFrame(() => {
      this.cuadroPendiente = 0;
      this.dibujar();
    });
  }

  /** Zoom centrado en la pantalla, para los botones. */
  zoomAlCentro(factor: number): boolean {
    return this.camara.zoomEn(this.camara.zoom * factor, this.ancho / 2, this.alto / 2);
  }

  /** Encuadra la caja; sin caja (documento vacío), vuelve al origen al 100 %. */
  encuadrar(caja: Caja | null): void {
    if (caja) {
      this.camara.encuadrar(caja, this.ancho, this.alto);
    } else {
      this.camara.zoom = 1;
      this.camara.centrar(0, 0, this.ancho, this.alto);
    }
  }

  destruir(): void {
    this.cancelarPendiente();
    clearTimeout(this.espera);
    this.espera = 0;
    for (const limpiar of this.limpiezas) limpiar();
    this.capas.liberarCache();
  }

  private dibujar(): void {
    const medida = this.capas.dibujar(this.camara, this.ancho, this.alto, this.dpr, performance.now());
    this.alDibujar?.(medida);
    if (medida.pendiente) {
      this.invalidar();
    } else if (medida.esperar > 0) {
      // Cada paso del zoom reinicia la espera: se rehace nítido al detenerse.
      clearTimeout(this.espera);
      this.espera = window.setTimeout(() => {
        this.espera = 0;
        this.invalidar();
      }, Math.ceil(medida.esperar));
    }
  }

  private ajustar(anchoFisico: number, altoFisico: number, ancho: number, alto: number): void {
    if (ancho > 0 && alto > 0) {
      if (this.ancho > 0 && this.alto > 0) {
        this.camara.redimensionar(this.ancho, this.alto, ancho, alto);
      } else if (!this.iniciada) {
        this.camara.centrar(0, 0, ancho, alto);
        this.iniciada = true;
      }
    }
    this.ancho = ancho;
    this.alto = alto;
    this.dpr = window.devicePixelRatio || 1;
    if (this.canvas.width !== anchoFisico) this.canvas.width = anchoFisico;
    if (this.canvas.height !== altoFisico) this.canvas.height = altoFisico;
    // Cambiar el tamaño del canvas lo borra: hay que redibujar en el mismo cuadro.
    this.cancelarPendiente();
    this.dibujar();
  }

  private cancelarPendiente(): void {
    if (this.cuadroPendiente) cancelAnimationFrame(this.cuadroPendiente);
    this.cuadroPendiente = 0;
  }

  private observarTamano(): void {
    const observador = new ResizeObserver(([entrada]) => {
      if (!entrada) return;
      const { width, height } = entrada.contentRect;
      // Tamaño exacto en píxeles físicos si el navegador lo informa (evita
      // errores de redondeo con escalas como 125 %); si no, se calcula.
      const fisico = entrada.devicePixelContentBoxSize?.[0];
      const dpr = window.devicePixelRatio || 1;
      this.ajustar(
        fisico ? fisico.inlineSize : Math.round(width * dpr),
        fisico ? fisico.blockSize : Math.round(height * dpr),
        width,
        height,
      );
    });
    try {
      observador.observe(this.canvas, { box: "device-pixel-content-box" });
    } catch {
      observador.observe(this.canvas);
    }
    this.limpiezas.push(() => observador.disconnect());

    // Al pasar la ventana a otro monitor (u otro zoom del sistema) cambia el
    // devicePixelRatio sin que cambie el tamaño CSS: se vuelve a ajustar.
    let consulta: MediaQueryList | null = null;
    const alCambiarDpr = () => {
      consulta?.removeEventListener("change", alCambiarDpr);
      const dpr = window.devicePixelRatio || 1;
      if (this.ancho > 0) {
        this.ajustar(Math.round(this.ancho * dpr), Math.round(this.alto * dpr), this.ancho, this.alto);
      }
      consulta = matchMedia(`(resolution: ${dpr}dppx)`);
      consulta.addEventListener("change", alCambiarDpr);
    };
    consulta = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    consulta.addEventListener("change", alCambiarDpr);
    this.limpiezas.push(() => consulta?.removeEventListener("change", alCambiarDpr));
  }

  /** El tema lo cambia el atributo `data-tema` de <html> (I5b2, src/ui/tema.ts), no el sistema. */
  private observarTema(): void {
    const observador = new MutationObserver(() => {
      this.leerColores();
      this.invalidarContenido();
    });
    observador.observe(document.documentElement, { attributes: true, attributeFilter: ["data-tema"] });
    this.limpiezas.push(() => observador.disconnect());
  }

  /** Los colores salen de las variables del tema (tema.css). */
  private leerColores(): void {
    const css = getComputedStyle(this.canvas);
    const leer = (nombre: string, otro: string) => css.getPropertyValue(nombre).trim() || otro;
    const antes = this.capas.colores;
    this.capas.colores = {
      fondo: leer("--lienzo", antes.fondo),
      punto: leer("--grilla", antes.punto),
      mayor: leer("--grilla-mayor", antes.mayor),
      origen: leer("--grilla-origen", antes.origen),
      simbolo: leer("--simbolo", antes.simbolo),
      borne: leer("--borne", antes.borne),
      acento: leer("--acento", antes.acento),
      aviso: leer("--aviso", antes.aviso ?? antes.borne),
      conflicto: leer("--conflicto", antes.conflicto ?? antes.borne),
      fase: leer("--sim-fase", antes.fase ?? antes.simbolo),
      neutro: leer("--sim-neutro", antes.neutro ?? antes.simbolo),
      encendida: leer("--sim-encendida", antes.encendida ?? antes.borne),
      espera: leer("--sim-espera", antes.espera ?? antes.borne),
      disparo: leer("--sim-disparo", antes.disparo ?? antes.borne),
      dibujo: leer("--dibujo", antes.dibujo ?? antes.simbolo),
    };
  }
}
