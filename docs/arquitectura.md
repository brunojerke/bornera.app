# Plan: Bornera, simulador de automatismos eléctricos

Nov 6, 2026 · @Bruno · Última revisión: 2026-11-13

## Visión y objetivos

Un editor y simulador de automatismos eléctricos (estilo CADe\_SIMU) que funcione fluido en equipos de bajos recursos, guarde en un formato propio y exporte PDF vectorial. Nombre del programa: Bornera.

Objetivos medibles (metas propuestas, a validar en las pruebas):

- **Liviano:** menos de 150 MB de RAM con un circuito de 500 componentes.
- **Rápido:** arranque en menos de 3 s; zoom, desplazamiento y simulación sin trabas con 500 componentes.
- **Corre en todo:** Windows y Linux. Plataforma principal: Windows con WebView2; equipo de referencia: una netbook con Windows y pantalla de 1024×600. Linux con WebKitGTK sigue como plataforma secundaria. Meta: fluido con 4 GB de RAM.
- **Diseñar y simular en el mismo lugar:** se pasa de modo edición a modo simulación con una tecla.
- **Archivos propios y portables:** formato abierto, versionado y legible.
- **Salida profesional:** PDF vectorial con rótulo (cajetín), listo para entregar o imprimir.

## Alcance del MVP

La primera versión cubre circuitos de mando y potencia básicos: alcanza para marcha-parada con enclavamiento, inversión de giro y señalización. Símbolos según norma IEC 60617 (la que se usa en Argentina).

| Componente | Bornes | Comportamiento en simulación |
| --- | --- | --- |
| Fase (L) | L | Alimentación suelta; su etiqueta (L, L1, L2, L3) es el nombre de la red |
| Neutro (N) | N | Alimentación suelta; su etiqueta (N) es el nombre de la red |
| Fuente trifásica | L1, L2, L3 (variantes con N y con N y PE) | Tres fases con secuencia definida |
| Fuente de CC 24 V | +, − | Para mandos en baja tensión |
| Cable y unión | — | Conductor ideal; la unión (punto) se crea sola al empalmar |
| Pulsador NA | 13, 14 | Cierra mientras se mantiene apretado |
| Pulsador NC | 11, 12 | Abre mientras se mantiene apretado |
| Interruptor / selector | 1, 2 | Cambia de estado con un clic y queda |
| Bobina de contactor | A1, A2 | Al energizarse, cambia todos los contactos con su misma etiqueta (K1) |
| Contactos principales | 1-2, 3-4, 5-6 | NA, siguen a la bobina de su etiqueta |
| Contacto auxiliar NA | 13-14 | Sigue a la bobina de su etiqueta |
| Contacto auxiliar NC | 21-22 | Inverso a la bobina de su etiqueta |
| Relé térmico | 1-2, 3-4, 5-6 + 95-96 NC, 97-98 NA | Se dispara a mano en simulación; se rearma con clic |
| Fusible | 1, 2 | Conduce; se funde ante cortocircuito |
| Lámpara | X1, X2 | Se enciende si está energizada |
| Motor trifásico | U, V, W | Gira si recibe las 3 fases; el sentido depende de la secuencia |
| Motor monofásico | U1, U2 | Gira si recibe L y N |

> Nota (2026-11-25, fase 6, T35): la biblioteca tiene 24 símbolos. Potencia: termomagnéticas de 1 a 4 polos, diferenciales de 2 y 4 polos, guardamotor y seccionador (prefijo Q), fusible tripolar y relé térmico (F), motor trifásico y estrella-triángulo (M), más la trifásica con N y la tierra (PE) en Fuentes. El polo N va en 7-8 (3-4 en el diferencial bipolar) con una «N» dibujada. En 6a las protecciones no conducen hasta T36 y los motores no conducen ni son carga (6b). Plan en `docs/plan-T35.md`.
> Nota (2026-11-25, fase 6, T36): la biblioteca tiene 32 símbolos. Mando: selector NA y seta NC (enclavados: un clic acciona y otro libera), finales de carrera NA y NC (como el pulsador), contactos 95-96 y 97-98 del térmico (siguen al F de su etiqueta, sin prefijo), fusible de mando (F) y bocina (H, carga como la lámpara). Las protecciones y el seccionador conducen siempre: en la netlist cada polo es un contacto NA sin accionamiento (D17-A) y en Simular las de cuchilla se dibujan cerradas (D20-B). Abrir o disparar, en 6b. Plan en `docs/plan-T36.md`.
> Nota (2026-11-27, biblioteca 2, T39): la biblioteca tiene 38 símbolos. Mando › Alimentación suma la fuente de continua 12/24 V, la variable y la conmutada de riel (G); Potencia suma el subgrupo Transformación con el trafo monofásico, el trifásico y el variac (T). Salida y entrada en la nota de T39 de «Motor de simulación». Plan en `docs/plan-T39.md`.
> Nota (2026-11-27, biblioteca 2, T40): la biblioteca tiene 49 símbolos. Mando suma Sensores (sensores PNP inductivo, capacitivo y fotoeléctrico; presostato y termostato NA y NC, prefijo B) y Actuadores (electroválvulas monoestable y biestable 5/2, prefijo Y); Potencia suma el diferencial tripolar sin N (Q) y el motor de continua (M, carga A1-A2). Netlist y motor en la nota de T40 de «Motor de simulación». Plan en `docs/plan-T40.md`.
> Nota (2026-11-28, biblioteca 2, C1): **biblioteca 2 cerrada** con 49 símbolos. El circuito de la sección 0 del plan (T1 da 24 V a B1 PNP → B2 presostato NC → K1; un NA de K1 a Y1; G1 a M1 de continua por otro NA de K1) es la base `biblioteca2` (`src/core/circuitos/biblioteca2.ts`, archivo congelado `tests/circuitos/biblioteca2.brn`, `BORNERA_BASE=biblioteca2` en `npm run circuito`). ABBA final contra `5f8a529` (+ el arreglo de la copia de una vez): pasa (`docs/bench.md`). Lo que quedó afuera (regulador de continua, EV 3/2, «Herramientas», sistemas y secundario condicionado en 6b) y las notas de la `0.1.7` están en `docs/ideas.md`. Ajuste de dibujo, sin mover bornes: motor de continua (círculo r 1), EV biestable (B1 y B2 a la derecha con el campo `ladoNombre` de `Borne`, solo dibujo; cable de la bobina corrida en escuadra), conmutada (caja más baja) y trafo trifásico (círculos r 1,15). Sale con 6b en la `0.1.7`. Plan en `docs/plan-C1-biblioteca2.md`.

**Fuera del MVP** (fases posteriores): temporizadores, relés auxiliares, finales de carrera, sensores, múltiples hojas, estrella-triángulo automático, PLC/escalera e importador de archivos `.cad`.

## Stack tecnológico

Recomendación: **TypeScript + Canvas 2D**, empaquetado con **Tauri** para escritorio (prioridad de entrega) y más adelante como web instalable (PWA). Es liviano, multiplataforma y es el terreno donde Claude Code rinde mejor.

| Pieza | Elección | Por qué |
| --- | --- | --- |
| Lenguaje | TypeScript | Tipado estricto: menos errores en un proyecto grande |
| Dibujo | Canvas 2D nativo | Sin librerías pesadas; rápido incluso con GPU débil |
| Interfaz (paneles, menús) | Svelte 5 | Se compila a JS puro: nada cargado en memoria y transiciones incorporadas |
| App de escritorio | Tauri | Usa el navegador del sistema: instalador de pocos MB y bajo consumo de RAM |
| Web / offline | PWA | Se abre desde el navegador sin instalar y funciona sin internet |
| PDF | jsPDF | Dibuja líneas, arcos y texto vectoriales |
| Build | Vite | Arranque y recompilación casi instantáneos |
| Tests | Vitest | Prueba el núcleo sin abrir la interfaz |

**Descartados:** Electron (cada app lleva su propio Chrome: 150 MB o más solo en vacío), Python con PyQt (empaquetado pesado y lento en equipos viejos) y C++ con Qt (lo más rápido, pero mucho más lento de desarrollar).

**Riesgo a probar temprano:** en Linux, Tauri usa WebKitGTK, que en hardware viejo puede rendir menos que Chrome. Por eso la fase 2 incluye una prueba de rendimiento en la netbook; si falla, el plan B es usarla como PWA en Chromium.

> Nota (2026-11-12): riesgo mitigado. La fase 2 cerró con la 0.1.2 medida en la netbook (casi 0 cuadros de más de 16 ms). Desde la fase 3 la plataforma principal es Windows con WebView2, todavía sin medir en la netbook.

## Arquitectura general

Tres niveles con dependencias en un solo sentido: interfaz y editor arriba, un núcleo puro en el medio y el renderer abajo.

```text
interfaz (src/ui, Svelte)  ·  editor (src/editor)
              │  Comandos            │  lee
              ▼                      ▼
        núcleo (src/core: modelo, símbolos, io, sim)
              │  lee
              ▼
        renderer (src/render: Canvas 2D; luego SVG y PDF)
```

El editor solo cambia el modelo mediante comandos; el simulador y el renderer lo leen. Por eso pantalla, SVG y PDF salen del mismo código de dibujo, y el núcleo se prueba entero sin abrir la interfaz.

## Modelo de datos

Todo el programa gira alrededor de un único **Documento**: el editor lo modifica, el simulador lo lee y el formato de archivo lo guarda tal cual. Separar los datos del dibujo es lo que después permite exportar a PDF sin reescribir nada.

**Entidades principales:**

- **Documento:** formato y versión, metadatos (título, autor, fecha), `contadores` de ids (solo suben: un id borrado no se vuelve a dar) y la lista de hojas (cada una con su `nombre`). Desde I4a (2026-12-04) el editor trabaja en la hoja activa, que se elige con las pestañas; un archivo con varias hojas abre sin aviso, en la Hoja 1. La vista de cada hoja y cuál es la activa no se guardan en el `.brn`. En la app, `DocumentoAbierto` (`src/editor/documentoAbierto.ts`) tiene el documento, un solo historial y un `Editor` por hoja visitada (D13).
- **Redes entre hojas (I4b, `docs/plan-I4b.md`):** entre hojas une solo el nombre, como dentro de una hoja: la misma fuente (papel + etiqueta: L1–L3, N) es la misma red, la bobina K1 manda los contactos K1 de cualquier hoja y el térmico sus 95-96. Un cable no sale de su hoja. Sin etiqueta no se asocia con nada. Simular arma la netlist de las hojas unidas en orden (`hojasUnidas` de `documento.ts`; con una hoja, la misma hoja, así un archivo de una hoja simula igual que antes). R2, R4, R5 y R10 miran todo el documento: cada `AvisosHoja` recibe lo de las otras hojas de `EtiquetasDocumento` (`src/core/model/etiquetasDocumento.ts`, al día con cada cambio; la hoja que no se ve recalcula al volver a verse). Una sola sesión de Simular para el documento: la tiene el editor de la hoja a la vista y pasa al de la otra al cambiar de pestaña; la hoja que no se ve no dibuja. Lo disparado en otra hoja no parpadea: al verla queda con el contorno fijo. Referencias entre hojas (I4b2, D15 A): la lista bajo la bobina suma los contactos de las otras hojas con el número de su hoja, `NA 13-14 (2: 10, 11)`; salen de `ReferenciasDocumento` (`src/core/model/referenciasDocumento.ts`, que se arma recién con más de una hoja). El número es el lugar de la hoja: renombrarla no lo cambia, reordenarlas sí. Renombrar una bobina arrastra sus contactos de todas las hojas en un solo paso (las cuatro condiciones de T17 miran el documento); el editor de otra hoja se pone al día al volver a verse.
- **Definición de símbolo:** se escribe una sola vez por tipo. Contiene el dibujo en coordenadas locales (líneas, arcos, círculos, texto), la posición y el nombre de cada borne, el tipo de comportamiento (contacto NA, bobina, carga, fuente…) y su subgrupo en la paleta (desde T38; no va al `.brn`).
- **Instancia de componente:** id, tipo de símbolo, posición en la grilla, rotación (0/90/180/270), espejado, etiqueta (K1, S2, H1) y parámetros (tensión, color de lámpara).
- **Cable:** id, extremos `desde` y `hasta` y los codos intermedios (tramos horizontales o verticales, en enteros). Cada extremo está en un borne, sobre otro cable (una T) o libre.
- **Unión:** punto donde llegan 3 o más brazos de una misma conexión (extremos de cable, bornes con cable y el anfitrión de una T); se calcula sola y no se guarda.

**Reglas clave:**

- Todas las coordenadas van en **unidades de grilla** (enteros), no en píxeles. Así el zoom y el PDF no cambian nada del modelo.
- Los contactos se vinculan a su bobina **por etiqueta**: todo lo que se llame K1 sigue a la bobina K1.
- Ningún cambio se aplica directo: todo pasa por un **comando** (colocar, mover, rotar, espejar, borrar, cablear, cambiar un extremo, pegar, cambiar una etiqueta o varias de una vez, cambiar un parámetro (desde T58, el tiempo del KT), agregar, renombrar, borrar y mover una hoja, y varios juntos en un grupo). Eso da deshacer/rehacer gratis y evita estados corruptos.
- El núcleo del modelo no depende del navegador: se puede probar entero con tests sin abrir la interfaz.

## Motor de simulación

Simulación **lógica por conectividad**, no analógica: alcanza para automatismos y es muchísimo más liviana que un SPICE. Solo recalcula cuando algo cambia (un clic, un timer), nunca en un bucle constante.

**Algoritmo de cada recálculo:**

1. **Armar la netlist:** se agrupan en "redes" todos los bornes unidos por cables (estructura union-find). Además, los bornes de alimentación con el mismo nombre de red (sin espacios a los lados y en mayúsculas) se unen aunque no haya cable, como etiquetas de red: en Fase y Neutro el nombre es la etiqueta del componente; en una fuente trifásica, el nombre de cada borne. Se hace una vez al entrar a simulación.
   > Nota (2026-11-12): las redes de este paso ya están en `src/core/model/redes.ts` (fase 3, T15), sin simular: `redes(hoja)` une por cables y, con `unirPorNombre`, por nombre. Falta el nombre por borne de la fuente trifásica, que se suma con los símbolos de potencia.
   > Nota (2026-11-24, T34): hecho. En `redes()` y en la netlist, cada borne de una fuente de varios bornes (la trifásica) nombra su red con su propio nombre (L1, L2, L3, N); su etiqueta es libre y no nombra (D1-A). Los contactos tienen `polos` (los principales: 1-2, 3-4 y 5-6) y la netlist da un contacto por polo; los polos de un componente se accionan juntos. Detalle en `docs/plan-T34.md`.
   > Nota (2026-11-27, T39): fuentes propias (continua, variable y conmutada, prefijo G) y trafos (mono, trifásico y variac, prefijo T). La definición suma `cargas` (pares de bornes) y `salida` (borne → papel) junto a `elemento` (D-B7 A). Cada borne de salida da un potencial propio, siempre activo (D-B2 A), de papel fase (+, 2U1, 2U…) o neutro (−, M, 2U2, 2N; D-B1 A, D-T39-3 A) y nombre etiqueta + borne («G1.L+», «T1.2U1»; D-B8, D-B10): dos fuentes no se unen entre sí ni con la red, y una Fase «T1.2U1» es la misma red que esa salida (D-T39-2 A). Sin etiqueta no da potencial y entra igual a Simular (R3 avisa). La entrada L-N de la conmutada y el primario del trafo mono y del variac son cargas; el primario trifásico no, hasta 6b (D-B11 A). Detalle en `docs/plan-T39.md`.
   > **Límite conocido (D-B9 B, hasta 6b):** no hay aislamiento entre fuentes. Una carga se enciende con potenciales distintos y al menos uno fase, así que cualquier borne con papel fase y cualquier neutro de otra fuente la encienden: por ejemplo, T1.2U1 con el N de la red, o G1.L+ con G2.M. Se resuelve en 6b, con la salida condicionada a la entrada; no hay test que fije este comportamiento.
   > Nota (2026-12-07, fase 6c, T49): **el límite de arriba se resolvió con sistemas por fuente** (D-6c-9 B, D-T49-1 B; `src/core/sim/sistemas.ts`, `docs/plan-T49.md`). La red es un sistema y cada G o T con etiqueta, otro (`Netlist.sistemas`, `sistemaDe`; numerados por primera aparición en los potenciales, solo se comparan por igualdad). Un grupo equipara sus potenciales (union-find): dos de sistemas no unidos los unen y no es corto (un secundario con un borne a N); dos distintos no equiparados del mismo sistema, o de dos ya unidos, son corto de todo el lazo (el grupo que lo cierra y los que unieron esos sistemas); ya equiparados, no. Una carga enciende solo entre potenciales de un sistema (o de uno unido): el secundario solo alimenta, y T1.2U1 con el N de la red, sin unión, no. El motor trifásico y el relé de fases piden las tres fases de su propio sistema; si no, «Falta de fase» (resuelve D-6b-12 y la nota (c) de la `0.1.7`; T50 ajusta la secuencia según el primario). `.brn` sin cambios.
   > Nota (2026-12-09, fase 6c, T50): **salidas condicionadas** (D-6c-7 A, D-T50-1 A; `docs/plan-T50.md`). La salida de la conmutada y el secundario de los trafos tienen tensión solo con su entrada encendida (`Netlist.condicionadas`): la carga de la entrada (dos potenciales distintos de un mismo sistema con tensión, o de dos unidos, uno fase) o, en el trifásico, tres fases de un sistema en 1U-1V-1W; la continua y la variable, siempre (antes, D-B2 A: todas siempre). El primario trifásico va en `Netlist.primarios`, como el motor: alimentado se rellena; con 1 o 2 fases, «Falta de fase en T2». Sin tensión, los potenciales de un sistema no existen (ni carga, ni corto, ni unión); se enciende desde apagado y solo se enciende. En el motor: base por cables en `preparar`, cola en cada cálculo y pasadas con un corto o una unión fase-fase (no monótonos). Signo por sistema: el secundario sigue la secuencia del primario; motor y relé de fases miden paridad × signo. `.brn` sin cambios.
   > Nota (2026-12-09, fase 6c, T51): **corriente** (D-6c-2 A, D-T51-1 A; `docs/plan-T51.md`). La definición dice la corriente que da su salida (`corrienteSalida`: continua en G continua, variable y conmutada; alterna en los trafos; la red es alterna) y la que aceptan sus cargas (`corriente`: continua en el PNP y el motor de continua; alterna en la entrada del mono y del variac; sin campo, las dos). La netlist las lleva aparte (`corrienteSistema`, `acepta`, por bits, y `rechazan`: las cargas que aceptan una sola, las únicas que el motor revisa). A una carga le llega la corriente del sistema de cada fase de sus bornes (el neutro no aporta): si no la acepta, no enciende y avisa «B1 es de continua: no anda con alterna» en cada paso a ese estado estable. `.brn` sin cambios.
   > Nota (2026-12-10, fase 6c, T53): **final de carrera conmutado** (`mando.final_conmutado`, D-6c-8 A, D-T53-1 A; `docs/plan-T53.md`). La definición suma `conmutados` (lista de `{ comun, nc, na }`; en T53 uno solo, en un contacto a mano de 3 bornes, sin `polos` ni `cargas`): `polosDe` da `[comun, nc]` y `[comun, na]`, con el común en los dos polos (la única excepción a «cada borne en un solo polo»), y la netlist toma NA o NC por polo (`esPoloNC`). Común 11 arriba, 12 (NC) y 14 (NA) abajo; se acciona como los otros finales y nunca conducen los dos polos ni ninguno. `.brn` sin cambio de formato (solo el tipo nuevo).
   > Nota (2026-12-15, Temporizadores, T55): **relés temporizadores** (D-T55-1 a 4 A; `docs/plan-T55.md`). Como el contactor, 4 símbolos ligados por la etiqueta: la bobina KT (A1-A2, prefijo KT) a la conexión y a la desconexión, y su contacto 15-16-18 (`conmutados` en un seguidor de bobina). La definición suma `temporizador` (`conexion` o `desconexion`; sin campo, contactor): un contacto sigue a la bobina de su etiqueta solo si es del mismo tipo; si no, o con dos 15-16-18 en una etiqueta, R2 es error y no entra a Simular. Tiene retardo: el motor lleva las cuentas (T56, `proximo` y `avanzar`) y la app hace correr el reloj (T57, `SesionSimulacion`: un solo turno al próximo vencimiento, sin intervalo; Pausa congela y Paso salta al vencimiento). La bobina se coloca con `params.tiempo` («5», segundos, texto); desde T58 (2026-12-16) se cambia en Propiedades (`CambiarParametro`, coma o punto, 0,1 a 3600 s, se guarda con punto). `.brn` sin cambio de formato. Desde T59 (2026-12-16), en Simular la bobina muestra la cuenta regresiva debajo de su etiqueta (`src/editor/cuentaKT.ts`, `src/render/cuentas.ts`): solo segundos enteros hacia arriba («9 s», «1:05»), un solo turno compartido a 1 Hz por cuenta y como mucho 10 cuadros/s; sin turno en Pausa, con la ventana oculta o sin KT contando en la hoja a la vista. Solo lee el reloj: no cambia el motor (`docs/plan-T59.md`).
   > Nota (2026-12-16, Temporizadores, T60): **falta de fase con retardo** (D-TM-4 A, D-T60-1 y 2 A; `docs/plan-T60.md`). Un motor trifásico en falta, en un estado estable, cuenta 10 s fijos (`Simulacion.vencenFalta`, por motor; vence con los KT por `proximo` y `avanzar`) si tiene en su camino un térmico, un guardamotor o un 51 cerrado; la TM y el fusible, nunca. Al vencer dispara el más cercano al motor (dos BFS por los contactos que conducen, desde el motor y desde las fases con tensión; empatados, todos) y avisa «F1 disparó: falta de fase en M1»; al empezar, «Falta de fase en M1: dispara en 10 s». Si el motor sigue en falta (un térmico cuyos polos conducen, sin su 95-96 en el mando), cuenta de cero para la siguiente. Sin candidata, ni cuenta ni turno. Pausa congela, Paso salta, salir borra; ni `.brn` ni historial. El primario trifásico en falta solo avisa.
   > Nota (2026-11-27, T40): un contacto puede llevar `cargas` (D-B3 A): el sensor PNP es el polo NA BN-BK, enclavado, más la carga BN-BU; BN es de los dos y cuenta una vez (`enPolo`). Polos y cargas llevan sus `bornes`. La electroválvula (`valvula` en la definición, D-T40-2 A) es una carga con dibujo accionado (la válvula corrida, D-B12 A): la monoestable sigue a su bobina; la biestable tiene dos (A1-A2 a 14, B1-B2 a 12) y su posición vive en la simulación (`posiciones`, no en el documento): queda en la última con tensión, con las dos no se mueve y avisa «Y1 con las dos bobinas», solo cambia en un estado estable (detenida queda la última estable) y cada entrada a Simular arranca en 12. No mueve contactos. Detalle en `docs/plan-T40.md`.
   > **Límite conocido (sección 3 de `plan-biblioteca2.md`, hasta 6b):** el sensor conmuta BN-BK con un clic aunque BU no esté cableado o BN-BU no tenga tensión; conmutar solo alimentado pide un modo nuevo en el motor.
2. **Unir por contactos cerrados:** cada contacto, pulsador o fusible que conduce une sus dos redes. Las cargas (bobinas, lámparas, motores) nunca unen redes: son los "cortes" del circuito.
3. **Propagar potenciales:** cada red queda marcada con las fuentes que la alcanzan (L, N, L1, L2, L3, +, −).
4. **Detectar cortocircuito:** si una misma red recibe L y N, o dos fases distintas, se marca el cortocircuito, se funde el fusible aguas arriba (si hay) o se detiene la simulación con aviso.
5. **Evaluar cargas:** una bobina o lámpara se energiza si un borne está en fase y el otro en neutro (o + y −). Un motor trifásico gira si U, V y W reciben las tres fases; el sentido sale de la paridad de la secuencia (L1-L2-L3 vs L1-L3-L2).
6. **Actualizar contactos:** las bobinas energizadas cambian sus contactos asociados.
7. **Repetir hasta estabilizar:** se vuelve al paso 2 hasta que nada cambie. Si el estado de las bobinas se repite o se pasa el tope (en la implementación, 2 × bobinas + 50 cambios), es un circuito oscilante (un relé que se corta a sí mismo): se avisa en vez de colgar el programa.
   > Nota (2026-11-21, T30): el motor está en `src/core/sim/motor.ts` sobre la netlist de T28 (`netlist.ts`), con el criterio de `docs/plan-fase5.md` y `docs/plan-T30.md`. Difiere de este esquema: cambia una bobina por iteración (la de etiqueta menor, D2-B) y avisa carreras; un estado de bobinas repetido es oscilación; el tope es 2 × bobinas + 50 cambios («No se estabilizó en N pasos»); corto u oscilación detienen la simulación (D3-A), sin fusibles por ahora. Una carga se enciende con potenciales distintos y al menos uno fase. La app lo usa desde T32.
   > Nota (2026-12-03, I1a): el motor tiene Pausa y Paso. En Pausa, un clic se aplica y las bobinas esperan; un Paso mueve una sola bobina. Por pasos se llega al mismo estado y a los mismos avisos que en Play. Los botones y las teclas, en I1b (`docs/plan-I1a.md`).
   > Nota (2026-12-03, I1b): la barra tiene Play, Pausa, Paso y Detener; gris lo que no se puede usar. Se puede entrar en Pausa desde Editar. En Pausa, la bobina que espera el Paso lleva un contorno verde a rayas y la barra dice qué cambió y quién espera. El contorno solo se anota en Simular (`EscenaEditable.estadoComponente`): editar no lo paga (`docs/plan-I1b.md`).
   > Nota (2026-12-03, I2): lo disparado o fundido lleva un contorno propio, violeta y de trazo lleno (`--sim-disparo`); ya no usa el fucsia de «oscila». Se dibuja en la capa dinámica (`dibujarDisparos`). Al disparar parpadea 3 veces en 0,6 s: 6 redibujos y después ninguno. Usa un solo reloj (`src/editor/parpadeo.ts`), que el lienzo le da al editor; salir de Simular o cambiar de archivo lo corta (`Editor.desconectar`). Con las animaciones de Windows apagadas (`prefers-reduced-motion`) no parpadea (`docs/plan-I2.md`).

**Detalles importantes:**

- **Enclavamientos y realimentaciones** salen solos del punto fijo del paso 7.
- **Cargas en serie** (dos lámparas en serie): el modelo simplificado no las resuelve bien. En el MVP se detectan y se marca una advertencia.
- **Tensión incorrecta** (bobina de 24 V conectada a 220 V): se deja para una fase posterior, como advertencia.
- **Temporizadores** (fase posterior): se agregan como una cola de eventos con tiempo simulado; un timer que vence dispara un recálculo.
- **Interacción:** en modo simulación, mantener apretado un pulsador lo acciona; un clic en el térmico lo dispara o lo rearma.
  > Nota (2026-11-21, T32): en la app, F5 entra a Simular por `Editor.entrarSimulacion` (`src/editor/simulacion.ts`), que no es documento: sin Comandos, historial, «•» ni copia de recuperación. Solo R4 impide entrar (D4-A). Mantener el botón sobre un pulsador lo aprieta hasta soltarlo en cualquier lado o perder la ventana; Mayús+clic lo fija hasta otro clic (D5-B, M-A). En Simular no andan herramientas, panel, deshacer, Nuevo, Abrir, Guardar ni Guardar como, ni las escenas del banco; Exportar sí. Hasta T33 el estado no se dibuja: la barra muestra los avisos, la detención y los fijados. Plan en `docs/plan-T32.md`.
  > Nota (2026-11-21, T33): el estado se dibuja en la capa estática (D8-A, D9-B). `src/editor/dibujoSimulacion.ts` traduce la simulación a la escena: cada cable con la clase de su red (fase, neutro, en corto con la detención; sin potencial, el color de Editar), el contacto accionado con su dibujo accionado (`primitivasAccionado` de la biblioteca: NA cerrado, NC abierto), la lámpara encendida y la bobina con tensión rellenas, y las bobinas que oscilan con el contorno a rayas en `--conflicto`. Entrar y salir rehacen la escena entera; cada pulsar o soltar, solo las cajas que cambiaron. Los fijados ya no van en la barra (F-A). Plan en `docs/plan-T33.md`.
  > Nota (2026-11-25, T36): selector y seta no se mantienen: un clic, con Mayús o sin ella, los acciona y quedan; otro clic los libera. Protecciones, seccionador y térmico no responden al clic en 6a (D7-A, D18-A); dispararlos o abrirlos es de 6b. Los 95-96 y 97-98 se ven en reposo (F no dispara). Plan en `docs/plan-T36.md`.
- **Visual:** los conductores con tensión se pintan de un color por potencial (fase, neutro, CC); las lámparas se encienden y los motores muestran el giro con una flecha animada.
  > Nota (2026-11-28, fase 6b, T43): el motor trifásico (3 y 6 bornes) es carga en una lista aparte de la netlist (`motores`, por `BORNES_MOTOR`): no une redes y sus bornes siguen como «otros» para «cargas en serie». Gira con tres fases distintas en U, V y W (U1, V1 y W1); el sentido sale de la paridad del orden natural de los nombres de fase (par = horario, IEC 60034-8). El de 6 gira solo en estrella (U2, V2 y W2 unidos) o en triángulo (U1-W2, V1-U2, W1-V2), por grupos después de los contactos; si no, quieto y sin aviso. Con 1 o 2 fases, «Falta de fase en M1» en cada paso a falta. La flecha es **fija**, no animada (`primitivasGiro`, dentro del círculo; espejado, la otra): no hay bucle de dibujo. Solo Simular: ni `.brn` ni historial. Fuentes de sistemas distintos se ordenan por nombre y pueden girar mal hasta la 6c (D-6b-12). Plan en `docs/plan-T43.md`.
  > Nota (2026-11-28, fase 6b, T44): las protecciones responden al clic en Simular (deja atrás D18-A). El estado vive solo en la `Simulacion` (`protecciones`: abierta o disparada; `fundidos`: polos por fusible): no va al `.brn`, al historial ni a la netlist, y cada entrada arranca con todo cerrado (D-6b-11). La netlist suma solo lo fijo (`protecciones`, con la clase por tipo en `CLASE_PROTECCION`). TM y seccionador abren y cierran; diferencial (botón «T» dibujado) y guardamotor (bloque de disparo) se disparan por su `zonaDisparo` y la palanca abre, cierra o rearma; el fusible funde el polo tocado; el térmico (también por 95-96 y 97-98) se dispara sin abrir sus polos: acciona sus contactos y corta el mando. La zona se calcula en coordenadas del símbolo con `aLocal` (inversa de `transformarPunto`). Disparada o fundida: dibujo abierto + contorno en `--conflicto` + aviso; rearmar o reponer borra el aviso. Recálculo completo, como pulsar. Plan en `docs/plan-T44.md`.
  > Nota (2026-11-28, fase 6b, T45): un corto ya no detiene siempre. Donde se detendría (M2-A), con las mismas bobinas, por cada grupo en corto se buscan las protecciones que cortan (`corta` de su definición: TM, guardamotor y fusibles; seccionador, diferencial y térmico no), cerradas y con un polo que conduce en él. Gana la más lejana a la fuente (BFS por los contactos que conducen desde las redes con potencial; la de la protección, la de su polo más lejano) de las que, abiertas solas, lo cortan; empatadas, todas (D-T45-3 A). La TM y el guardamotor abren todos sus polos; el fusible funde los de las fases en corto (D-6b-8). Si un grupo no tiene ninguna, se detiene como antes, sin disparar (D-T45-2 A). Después se recalcula y la iteración sigue: el disparo vacía los estados vistos y la carrera, y el tope cuenta solo cambios de bobina; cada disparo abre un polo más, así que termina. El estado es el de T44 (`disparada`, `fundidos`): fuera del `.brn`, del historial y de la netlist (que solo suma el `tipo` de cada protección); tras disparar, la red ya no queda en `--conflicto`. Aviso en cada disparo: «Q1 disparó: cortocircuito entre L1 y L3», «F1 fundido en L1 y L3: cortocircuito entre L1 y L3». Rearmar, reponer o cerrar sobre el corto vuelve a disparar en esa llamada. Plan en `docs/plan-T45.md`.
  > Nota (2026-11-28, fase 6b, T46): relés (D-6b-3, D-6b-14 A). El **relé de control de fases** (`rele.fases`, L1 L2 L3, sin N) va en una lista aparte de la netlist (`relesFases`), como el motor: no une redes ni es carga. Está accionado con tres fases distintas en secuencia directa (la paridad de T43, con la limitación D-6b-12); su estado sale de cada cálculo, como el de una bobina, e itera con ellas en el mismo estado, en orden natural de etiquetas (el tope pasa a 2 × (bobinas + relés) + 50): un contacto suyo que corta su propia medición oscila y se detiene. Vive en `Simulacion.fases` (como `tension`): ni `.brn`, ni historial, ni netlist. Avisa «Falta de fase en F3» o «Secuencia invertida en F3» al pasar a ese estado, solo en el estado final estable. El **relé de sobrecorriente** (`proteccion.sobrecorriente`) es una protección de clase `sobrecorriente`, como el térmico: sus polos conducen siempre, un clic (también en sus contactos) lo dispara y lo rearma, y no corta un corto (`corta: false`). Los dos mueven los mismos contactos NA 11-14 y NC 11-12 (accionamiento `rele`) por la etiqueta; un 11-14 o 11-12 con la etiqueta de otra cosa (una K, un térmico), como un 95-96 o 97-98 con la de un relé, queda en reposo y da R2. Plan en `docs/plan-T46.md`.

## Editor e interfaz

La interfaz tiene que ser cómoda en una pantalla de 1024×600: lienzo grande, paneles que se pliegan y atajos de teclado para todo lo frecuente.

**Distribución de pantalla:**

- **Arriba:** barra de herramientas (nuevo, abrir, guardar, exportar PDF, deshacer/rehacer, zoom) y el botón grande **Editar / Simular**.
- **Izquierda:** paleta de componentes en dos grupos plegables, Mando (alimentación, entradas, contactos, bobinas, señalización) y Potencia (protección, maniobra, cargas, fuentes), cada uno con sus subgrupos también plegables (T38). Cada símbolo es una miniatura dibujada con el mismo Renderer del lienzo, con el nombre en el tooltip; buscador que despliega lo que encuentra. Plegable.
- **Centro:** lienzo con grilla. Debajo, siempre, la tira de pestañas de hojas (I4a, `src/ui/PestanasHojas.svelte`, 24 px): «+» agrega «Hoja N» (el menor N libre); doble clic o F2 renombra (vacío o repetido no entra); el menú de la pestaña mueve a izquierda o derecha y borra; también se reordena arrastrando. Borrar pregunta con un diálogo propio solo si la hoja tiene componentes, y se deshace. Con desborde aparecen ◀ ▶ y el menú ▾ con todas; la activa queda siempre a la vista. Ctrl+AvPág y Ctrl+RePág cambian de hoja, sin dar la vuelta. Cada hoja tiene su zoom y desplazamiento (se encuadra en su primera visita). Desde I4b, en Simular se cambia de hoja (pestañas, ▾ y Ctrl+AvPág) pero no hay comandos de hoja («+», renombrar, mover y borrar quedan quietos); la pestaña de una hoja con una protección disparada lleva una marca fija hasta que se rearma o hasta Detener.
- **Derecha:** propiedades del elemento seleccionado (etiqueta, tensión, rotación). Plegable; se abre solo al seleccionar. Sin selección muestra el botón "Etiquetar los vacíos" (T17). Desde I3 (2026-12-04): una bobina lista sus contactos (las filas de sus referencias, o «Sin contactos asociados»); en Simular el clic acciona y además selecciona, el panel no se abre solo y muestra el estado del componente en solo lectura (con tensión, accionado, cada polo, protección, motor). Desde I4b2 un contacto seguidor muestra dónde está su bobina, con la hoja si es otra (`(1: 0, 24)`), o «Sin bobina»; dos si está repetida. Ese estado se calcula solo con el panel desplegado y como máximo una vez por cuadro (`src/ui/estadoPanel.ts`); no se guarda en el `.brn`. Para los parámetros de la 6c queda una sección oculta (`docs/plan-I3.md`). Desde T58 (2026-12-16) la bobina KT tiene el campo «Tiempo (s)»: lo que no vale (fuera de 0,1 a 3600 s) no se aplica; su 15-16-18 muestra el mismo tiempo sin editarlo, y en Simular queda deshabilitado (`docs/plan-T58.md`).
- **Abajo:** barra de estado (coordenadas, zoom, avisos de simulación). Desde I4b (2026-12-04) se simulan todas las hojas juntas (sale «Simulando solo la hoja N» de I4a): ver «Redes entre hojas».

> Nota (2026-12-05, I5c): la letra de la interfaz es IBM Plex Sans 400 y 600, empaquetada en `static/fuentes/` (woff2 oficiales sin modificar, OFL 1.1; Latin1 y Greek, 61 KB) y sin pedidos de red; números con cifras tabulares, piso de 11 px y reglas a 10 px. El lienzo sigue en Helvetica/Arial. Plan en `docs/plan-I5c.md`.

**Funciones del editor:**

- Arrastrar desde la paleta y soltar con ajuste a la grilla.
- Seleccionar con clic, con rectángulo o toda la hoja (Ctrl+A, T64); mover, rotar (R), espejar (M) y borrar (Supr).
- Herramienta cable (W): clic en un borne, codos en ángulo recto automáticos, clic en el destino. Los bornes libres se resaltan al pasar el mouse.
- Al mover un componente, los cables conectados lo siguen.
- Copiar, cortar, pegar y duplicar (Ctrl+D; también Ctrl+Insert, Mayús+Insert y Mayús+Supr). Hecho en T16 (fase 3b), con portapapeles interno.
- Deshacer/rehacer ilimitado (Ctrl+Z / Ctrl+Y). Desde I4a, un historial por documento que cubre también las operaciones de hojas; si el paso es de otra hoja, deshacer o rehacer la pone a la vista.
- Zoom con la rueda centrado en el mouse; desplazamiento con botón del medio o espacio + arrastrar; "encuadrar todo" (F).
- Etiquetado automático: el segundo contactor que se coloca es K2, el tercer pulsador S3, etc. Hecho en T17 (fase 3b, 2026-11-14): se numera al colocar con el menor libre (K bobina, S pulsadores, H lámpara; `prefijoEtiqueta` en la definición); al pegar y duplicar se renumera solo lo que choca con la hoja (desde I4a, con el documento: la numeración mira todas las hojas), la bobina junto con sus contactos; "Etiquetar los vacíos" y el renombrado de bobina, que arrastra a sus contactos, son un paso de deshacer cada uno. Fase y Neutro quedan fuera. Lo escrito a mano se respeta y, si repite otra etiqueta, el panel lo avisa con una nota. Plan en `docs/archivo/plan-T17.md`. **Desde T27 (fase 4, 2026-11-18):**
  - El pulsador NC se numera desde S0 (`primerNumero: 0` en la definición) y el NA desde S1: parada S0, marcha S1.
  - Comparten los números de la S. Cada uno recibe el menor libre desde su primer número, así que un NC y un NA nunca reciben el mismo.
  - K y H siguen desde 1.
  - `primerNumero` vive en la biblioteca: el formato `.brn` no cambia.
  - **Desde I5d2 (fase Interfaz, 2026-12-06):** el etiquetado automático se puede apagar en la configuración de la PC (`bornera.config`, no en el `.brn`): colocar, pegar y duplicar dejan vacíos los titulares y sus contactos (Fase y Neutro conservan la suya) y R3 pide escribirla en Propiedades. **Herramientas › Renumerar todo** numera de nuevo todas las hojas en orden (hoja, x, y), cada prefijo desde su primer número y sin huecos; los contactos siguen a su titular; las etiquetas de texto libre, las de otro prefijo y las de contactos sin titular se conservan y reservan su número. Un solo paso de deshacer (`RenumerarTodo`); con una etiqueta repetida en error (R4) no renumera. Plan en `docs/plan-I5d.md` §5, §6 y §14.
- Referencias cruzadas: debajo de cada bobina, la lista de dónde están sus contactos. Hecho en T18 (fase 3b, 2026-11-14): un contacto sigue a la bobina de su misma etiqueta normalizada en la misma hoja (desde I4b2, en cualquier hoja: ver «Redes entre hojas»); cada fila dice NA o NC, sus bornes (hoy fijos, 13-14 y 21-22) y su ubicación en coordenadas de grilla, con la convención de la barra de estado (`NA 13-14 (10, 11)`). La lista va del lado opuesto a la etiqueta, es parte del dibujo de la bobina y se apaga con los demás textos. Se deriva: se recalcula en cada comando que toca una bobina o un contacto (no al mover el mouse ni durante un arrastre) y no se guarda en el `.brn`. Sin aviso ni clic: lo que está mal lo marca T19. Cuando haya marco (fase 7), la ubicación pasa a columna y fila cambiando solo `textoUbicacion`. Plan en `docs/archivo/plan-T18.md`.
- Validaciones en vivo: bornes sin conectar y cables sueltos marcados en naranja.
  - Hecho en T19 (fase 3b, 2026-11-16): son nueve reglas (R1 a R9), entre ellas contactos sin bobina, etiquetas vacías o repetidas, bornes sin conectar y cables sueltos. **Severidad:** *error* es lo que impedirá simular en la fase 5; *aviso*, lo que no (el circuito está incompleto o raro, pero se podrá simular). Hoy los errores son las bobinas y lámparas con etiqueta repetida (R4). El núcleo es `src/core/model/validaciones.ts`, puro; el caché `src/editor/avisosHoja.ts` se pone al día solo con cada comando y de forma incremental (nunca al mover el mouse). Se ve en un contador de la barra, en notas del panel y en un rojo aparte, `--conflicto`, para lo que no se puede hacer. Se deriva: no se guarda en el `.brn`.
  - Por el banco, los bornes sin conectar y los extremos sueltos van en la barra y en el panel, y en el lienzo solo se marcan con un anillo en el componente o cable seleccionado. Los avisos de etiqueta se marcan con un contorno a rayas.
  - Plan en `docs/archivo/plan-T19.md`.
  - Nota (2026-11-25, T35): R10 también cuenta los bornes L1–L3 de una fuente de varios bornes (la trifásica, con o sin N): una Fase «L» con una trifásica en la hoja avisa. R5 nombra lo que es cada prefijo con un nombre neutro por prefijo (K bobina, S pulsador, H lámpara, Q protección o maniobra, F protección, M motor), no con el primer símbolo de la biblioteca. (T36: S pasa a «aparato de mando», D19-A; R2 también avisa un 95-96 o 97-98 sin relé térmico de su etiqueta.) Las referencias escriben los polos: «NA 1-2, 3-4, 5-6».
  - Ampliado en T29 (fase 5, 2026-11-21): son once reglas. **R10**, una Fase «L» junto con alguna Fase L1, L2 o L3 (etiqueta normalizada), con contorno. **R11**, conexión aparente que ya está en la hoja (la misma regla que impide crearla al dibujar, `src/core/model/aparentes.ts`), marcada en los dos elementos del par, sin contorno (panel, barra y anillo de la selección); R11-A: no avisa un encimado entre cables de la misma red. Las dos son avisos. R11 va en vivo hasta 100 elementos en el cambio; arriba de eso, y al abrir, en reposo, en tramos de 2 ms que no bloquean el dibujo (D6-A). Plan en `docs/plan-T29.md`.

> Nota (2026-11-12; ubicación decidida por Bruno el 2026-11-13): copiar/pegar, etiquetado automático, referencias cruzadas y validaciones en vivo quedaron fuera del criterio de la fase 3. Forman la **fase 3b**, como T16–T19, después de la fase 3 y antes de la 4: ver `docs/plan-fase3b.md` (T16 en `docs/archivo/plan-T16.md`). T16 (copiar y pegar) está hecha desde el 2026-11-13 y T17 (etiquetado automático), T17b (contacto auxiliar NC) y T18 (referencias cruzadas) desde el 2026-11-14. T19 (validaciones en vivo) está hecha desde el 2026-11-16 (nota del 2026-11-16). La fase 3b quedó **cerrada el 2026-11-17**: inversión de giro a mano, banco y netbook con `0.1.4-alpha.1` pasan (`docs/plan-cierre-3b.md`, `docs/netbook-fase3b.md`). No hay release: `0.1.4` sale al cerrar la fase 4 (cambio de Bruno, 2026-11-17).

**Atajos principales:** F5 entra a Simular o detiene, F6 pausa o vuelve a Play (desde Editar entra en Pausa), F8 da un Paso, Ctrl+N nuevo, Ctrl+O abre, Ctrl+S guarda, Ctrl+Mayús+S guarda como, Ctrl+P exporta PDF (con la exportación, fase 7), Esc cancela la herramienta actual. Tema claro y oscuro.

## Renderizado y rendimiento

La diferencia con CADe\_SIMU se gana acá: **dibujar solo lo necesario, solo cuando algo cambia**. Estas reglas se fijan desde el día uno porque agregarlas después cuesta el triple.

- **Interfaz de dibujo única:** un `Renderer` con operaciones básicas (línea, arco, círculo, texto) y tres implementaciones: Canvas (pantalla), SVG y PDF. Cada símbolo se dibuja una sola vez en código y sale igual en los tres.
- **Sin bucle constante:** se redibuja con `requestAnimationFrame` solo cuando hubo un cambio. Con el programa quieto, el consumo de CPU es cero.
  > Nota (2026-12-15, T54): medido en la PC con Simular en Play y quieto: 0 cuadros y 0 turnos (R12), y 0,1–0,4 ms de CPU por segundo de Bornera y WebView2 (mediana), casi todo del propio WebView2. Detalle en `docs/bench.md`.
- **Capas:** la grilla y los componentes van en una capa estática cacheada en un canvas fuera de pantalla; la selección, el cable en curso y el estado de simulación van en una capa dinámica encima.
  > Nota (2026-11-21, T33, D8-A): el estado de simulación va en la capa estática, no en la dinámica: cada cambio rehace solo los mosaicos que tocan lo que cambió. En Simular el presupuesto para rehacer mosaicos baja a 4 ms por cuadro (P-B) y, al cambiar el estado, se descartan los mosaicos de otros niveles de zoom (y, durante un zoom, no se muestran los sucios): nunca se ve un estado viejo.
  > Nota (2026-12-19, T62): los dibujos de la hoja van en la capa estática, debajo de todo: grilla, dibujos, cables, símbolos, bornes, avisos y uniones (`src/render/dibujos.ts`). Color propio `--dibujo` (oscuro `#5fa8a0`, claro `#115e59`), igual en Simular. La (x, y) de un texto es la izquierda y el centro de su primera línea; letra de 1, 1,4 o 2 unidades, renglón 1,25. Sus textos se copian del caché antes de los cables (`volcarTextos`), y solo si hay. Plan en `docs/plan-T62.md`.
- **Recorte por vista:** solo se dibuja lo que entra en pantalla. Los dibujos se recortan comparando cajas, sin el índice espacial.
- **Índice espacial:** grilla de hash para saber en tiempo constante qué hay bajo el mouse, sin recorrer todos los componentes.
- **Símbolos precompilados:** cada definición se convierte una vez en `Path2D`, que el navegador dibuja mucho más rápido.
- **Nivel de detalle:** con zoom muy alejado se omiten textos y bornes.
- **Simulación incremental:** la netlist se arma una vez; durante la simulación solo se recalculan los contactos que cambiaron.

**Banco de pruebas:** un script que genera circuitos de 100, 500 y 2000 componentes y mide fotogramas por segundo, tiempo de recálculo y RAM. Se corre en la netbook al final de cada fase.

> Nota (2026-11-22, fase 5): el banco tiene dos escenas oficiales nuevas. La escena con cables (2000 + 3030) se tiende entera como W (`codosBanco`): 0 conexiones aparentes, así que los avisos R10 y R11 se miden sobre un circuito sano. La **escena de mando** (`bancoMando.ts`: 2000 símbolos, 2200 cables y 300 bobinas) alimenta S1–S5 de «Probar la fase 5»: entrar a Simular (con la netlist dentro de S1), pulsar y soltar, el dibujo del estado y la salida. Topes de la netbook por la regla de la fase 4 (K1 = 3, K2 = 5,5, decisión D1-D); en C3 (2026-11-22) los cocientes netbook / PC salieron S1 4,6, S3 3,1, S4 2,4 / 2,6 y S5 2,4. Detalle en `docs/bench.md`.

> Nota (2026-11-25, fase 6, T37): tercera escena oficial, la **escena de potencia** (`bancoPotencia.ts`: 95 copias de la inversión de giro con potencia más una celda de lámpara, 2000 símbolos justos y 3519 cables, tendida por W y sin aparentes; L1, L2, L3 y N son una red cada una, 1526 redes). Alimenta S6 de «Probar la fase 6» (entrar a Simular hasta nítido al 31 %, como S1). El Lienzo deja una marca al primer cuadro nítido desde que abre la app (`arranque.ts`), base de P2. Plan en `docs/plan-T37.md`.

> Nota (2026-11-25, fase 6, T38): las miniaturas de la paleta son un canvas chico por símbolo, dibujado una sola vez después del primer cuadro nítido del lienzo, con el `Path2D` ya cacheado del símbolo. Solo un tema o un dpr nuevo las rehacen; la búsqueda y el plegado las ocultan sin redibujar. Rehacer las 32 (P1) cuesta 0,4 ms en la PC (tope 9,1). Plan en `docs/plan-T38.md`.

> Nota (2026-11-25, fase 6, C1): desde C1 los canvas de las miniaturas también se **montan** después del primer cuadro nítido (antes solo se dibujaban después); los botones de la paleta se montan desde el principio. Plan en `docs/plan-C1-fase6.md`.

> Nota (2026-11-29, fase 6b, T47): «Probar la fase 6b» suma a «Probar la fase 6» S7 (abrir y cerrar un Q con los 95 M girando) y S8 (rearmar un Q sobre un puente entre fases hasta que vuelve a disparar), solo el motor sobre la escena de potencia; topes de la netbook S7 5 / 16 ms y S8 50 ms (PC con K1 = 3). S8 es el peor caso del disparo por corto (191 candidatas). Plan en `docs/plan-T47.md`.

## Formato de archivo propio

Sí es posible y conviene: un **JSON versionado y comprimido**, con extensión propia (`.brn`). Es fácil de leer, de depurar y de mantener compatible a futuro.

**Estructura (versión 1):**

```json
{
  "formato": "bornera",
  "version": 1,
  "meta": { "titulo": "Marcha-parada", "autor": "", "fecha": "2026-11-12" },
  "contadores": { "c": 3, "w": 3 },
  "hojas": [{
    "nombre": "Hoja 1",
    "componentes": [
      { "id": "c1", "tipo": "pulsador.na", "x": 10, "y": 8, "rot": 90, "espejado": true, "etiqueta": "S1", "params": {} }
    ],
    "cables": [
      { "id": "w1", "desde": { "tipo": "borne", "comp": "c1", "borne": "13" }, "hasta": { "tipo": "cable", "cable": "w2", "x": 10, "y": 4 }, "codos": [[10, 5]] }
    ]
  }]
}
```

**Lo que suma el formato 2** (T61, `docs/plan-T61.md`; tipos y reglas en `src/core/model/dibujos.ts`): tres textos en `meta`, y en cada hoja el marco y los dibujos. En un archivo del 2 van siempre todas las claves, también vacías.

```json
{
  "meta": { "titulo": "…", "autor": "", "fecha": "2026-12-19", "cliente": "", "numero": "EL-01", "revision": "A" },
  "hojas": [{
    "nombre": "Hoja 1", "componentes": [], "cables": [],
    "plano": { "tamano": "a4", "orientacion": "horizontal", "x": -50, "y": -40 },
    "dibujos": [
      { "id": "d1", "tipo": "linea", "x1": 0, "y1": 0, "x2": 12, "y2": -7, "trazo": "continuo" },
      { "id": "d2", "tipo": "rectangulo", "x": -6, "y": -8, "ancho": 30, "alto": 40, "trazo": "rayas" },
      { "id": "d3", "tipo": "texto", "x": -5, "y": -10, "texto": "Mando", "tamano": "medio" }
    ]
  }]
}
```

- `plano`: null o papel (`a4`, `a3`), orientación (`horizontal`, `vertical`) y esquina. `trazo`: `continuo` o `rayas`. `tamano` del texto: `chico`, `medio` o `grande`.
- Toda coordenada, entera y dentro de ±10 000; ancho y alto, enteros mayores que 0; una línea tiene largo; un texto no está en blanco, no tiene `\r`, y llega hasta 10 líneas y 200 caracteres con los saltos. Lo que no cumple no abre. Los Comandos usan la misma regla (`problemasDibujo`, `problemasPlano`): si dejaran pasar algo inválido, el documento no se podría guardar.
- Los dibujos no son eléctricos: no unen redes, no son obstáculo, no dan avisos y el etiquetado no los toca.
- **Límite de la grilla para símbolos y cables** (`docs/plan-limite-grilla.md`, `src/core/model/limite.ts`): ningún Comando deja fuera de ±10 000 la posición o un borne de un símbolo, ni un codo, un extremo libre o una T de un cable; si algo se sale se rechaza la operación entera, sin gastar ids. El ruteo descarta el recorrido que se sale y prueba el siguiente. El lector sigue mirando solo lo que se guarda: un archivo de antes con un borne afuera abre, y ese símbolo se mueve mientras ningún borne quede más afuera que antes. Borrar o Cortar se rechaza si un cable quedara suelto afuera. Deshacer no revisa.
- **Comandos sobre dibujos** (T63, `docs/plan-T63.md`): mover, girar, espejar, borrar, copiar y pegar son los mismos de los símbolos y los cables, y aceptan todo mezclado en un solo paso de deshacer y con un solo centro de giro. Propios: colocar y cambiar campos (`comandosDibujo.ts`). Al girar o espejar, un texto se corre con su ancla y queda derecho. Si un dibujo quedaría inválido (fuera de ±10 000), se rechaza la operación entera, también lo eléctrico.
- **Dibujos en el editor** (T64, `docs/plan-T64.md`): se eligen solo en Editar, y en un clic ganan el cable y después el símbolo. Una línea se toca por el trazo; un rectángulo, por sus cuatro lados (adentro no); un texto, por su caja. Se recorren uno por uno, sin el índice espacial. Al cambiar uno se rehacen cajas a lo largo de su trazo, no la caja entera. Al entrar a Simular salen de la selección. Borrar una hoja pregunta si tiene componentes, cables o dibujos.
- **Herramientas Línea (L) y Rectángulo (E)** (T65, `docs/plan-T65.md`): se traza arrastrando, en la grilla, también encima de un símbolo o un cable. Cada figura es un paso de deshacer y la herramienta sigue activa. Mayús deja la línea horizontal, vertical o a 45°. Esc cancela el trazo; sin trazo, la suelta. Con el trazo a medias, Ctrl+Z, Supr y Ctrl+C no hacen nada. La previa va en la capa dinámica. La T queda reservada para Texto (T66).
- **Estirar** (T65b, `docs/plan-T65b.md`): con una sola línea o rectángulo elegido, en Editar, se ven sus tiradores: las dos puntas o las cuatro esquinas. Se agarran a 0,75 unidades (menos en una figura chica) y ganan a lo que haya debajo al arrastrar; un clic sin mover elige lo de abajo. Soltar es un `CambiarDibujo`, un paso, con el mismo id, trazo y orden. Ctrl+Z a medias cancela el estirón y no deshace nada más.
- **Herramienta Texto (T)** (T66, `docs/plan-T66.md`): un clic marca el lugar y el texto se escribe en Propiedades, que se abre solo; la previa va en la capa dinámica, un cuadro por tecla. Un texto existente se edita con doble clic, o con un clic si la herramienta está puesta; mientras tanto sale de la capa estática (`ocultos`). Enter salta de línea; Ctrl+Enter o salir confirman; Esc cancela. Es un `colocarDibujo` o un `CambiarDibujo` de un paso, con el tamaño incluido; sin cambio, sin paso. Pasado de 200 caracteres o 10 líneas no confirma, y salir o entrar a Simular lo revierte con un aviso. El borrador vive en `Editor` (`textoEnEdicion`), nunca en el documento.
- **Datos del documento y de la hoja** (T67, `docs/plan-T67.md`): se editan en Propiedades sin nada elegido. Cada campo es un `CambiarMeta` (`model/meta.ts`), un paso que no es de ninguna hoja y solo redibuja el rótulo, si hay (T68); el nombre de la hoja, un `RenombrarHoja`. Al escribir hay topes (`TOPES_META`) y un salto pasa a un espacio; el lector no pide nada de eso, y lo que trae un archivo viejo se conserva hasta editarlo. La fecha de un documento nuevo es la de la PC, no la de UTC.
- **Trazo** (T67): `continuo` o `rayas` para todas las líneas y los rectángulos elegidos, en un paso. El resaltado de lo elegido sigue las mismas rayas (T68).
- **Marco y rótulo** (T68, `docs/plan-T68.md`): `Hoja.plano` se pone, cambia, centra o saca con `CambiarPlano` (`model/plano.ts`, con las medidas: supuesto ISO, 1 u = 2,5 mm), desde Propiedades. `render/rotulo.ts` los arma como dibujos, debajo de los cables; no están en `Hoja.dibujos`, así que no se eligen y ni el ruteo, ni los avisos, ni la netlist los ven. «Hoja N de M» se calcula al dibujar y no se guarda. Los datos se comparan en cada mosaico, y un cambio rehace solo la caja del rótulo. El recorte se mide con una letra de tamaño fijo: es el mismo a cualquier zoom.
- **Tiempo del KT** (T69, `docs/plan-T69.md`): no es un dibujo ni va aparte en el `.brn`; es el parámetro `tiempo` de la bobina, escrito en segundos («2,5 s») en la capa estática, donde va la cuenta (`posicionCuenta`). Mientras el KT cuenta, el mosaico va sin él y la cuenta sale en la dinámica recién cuando ese mosaico está al día: nunca se ven los dos. Para eso, el mosaico que tapa una cuenta va primero y no espera el presupuesto: la cuenta tarda como mucho un cuadro, uno que los mosaicos pendientes ya pedían.

Acá va con sangría para leerlo. En el archivo, `serializar` lo escribe en forma canónica: JSON compacto en una línea, todos los campos explícitos y las claves en orden fijo (ver `docs/archivo/plan-T15a.md`, §1).

**Reglas:**

- **Compresión:** Guardar escribe gzip con `CompressionStream` del navegador (sin librerías); si el sistema no lo tiene, guarda sin comprimir y lo avisa. Abrir acepta los dos (los distingue por los bytes `1f 8b`). Tope: 16 MB. Un circuito escolar pesa pocos KB.
- **Versión y migraciones** (fase 4, D3-A de `docs/plan-fase4.md`, T22): desde T61 el formato es el 2 (dibujos, plano y rótulo), con una migración de 1 a 2 que agrega vacías las claves nuevas. Un archivo de una versión más nueva se rechaza ("hecho con una versión más nueva de Bornera"). Los archivos viejos siempre abren.
  - Cada cambio de estructura sube `VERSION_FORMATO` y agrega en `src/core/io/migraciones.ts` la función que pasa de la versión anterior a la nueva.
  - Una migración es pura: recibe el JSON leído (solo están revisados `formato` y `version`) y devuelve uno nuevo, con la versión siguiente. No valida: lo que no tiene la forma que espera lo deja, y lo informa la estructura.
  - `deserializar` las corre en cadena entre la versión y la estructura. Lo migrado pasa la misma lectura estricta. Si una migración tira o devuelve otra cosa, el archivo no abre ("No se pudo pasar del formato N al N+1: …") y el programa sigue.
  - **Se guarda con la versión más baja que alcanza** (D-DD-7 C, T61; `versionParaGuardar` en `documento.ts`): sin dibujos, plano ni datos nuevos del rótulo sale en el 1, byte por byte como en la 0.1.10, que lo abre; con algo de eso, en el 2, que la 0.1.10 rechaza con aviso. Vacío cuenta como ausente. En memoria, `version` es siempre la actual y los escritores no la usan.
  - Guardar avisa la primera vez que el archivo pasa al 2, una vez por documento abierto y sin frenar (T64): «Este archivo ya no abre en Bornera 0.1.10 o anterior». Abrir uno que ya es del 2 cuenta como avisado. Con cambios sin guardar, lo dice también ese diálogo.
  - Si al guardarlo fuera a cambiar de formato, un archivo viejo abre con el aviso "El archivo es del formato N: al guardarlo pasa al formato M", primero en la lista y sin la marca «•». Uno del 1 se guarda en el 1: abre sin aviso.
  - Los tests inyectan migraciones de prueba con `deserializarCon`, que no sale por `index.ts`.
- **Corpus congelado** (`tests/circuitos/formato-v1/`, T22): diez `.brn.json` generados una sola vez por `formato-v1.mjs`, y un `.brn` real guardado por la 0.1.4-alpha.1 en la netbook. `formato-v1.test.ts` fija el largo y el sha256 de cada uno: cada archivo abre, es igual a su JSON y se guarda igual. No se regenera sin el OK de Bruno. Cuando el formato suba, tiene que seguir abriendo con sus migraciones. El del formato 2 es `formato-v2/` (T61), con las mismas reglas.
- **Validación al abrir:** un archivo dañado se rechaza con la lista de problemas, sin cerrar el programa: claves desconocidas, cables rotos, contadores atrasados, ciclos de apoyos o una T sobre el extremo de su anfitrión. Un símbolo desconocido sin cables abre con "?" y un aviso.
- **Autoguardado** (fase 4, D2 de `docs/plan-fase4.md`):
  - La copia de recuperación va en IndexedDB del webview, una por instancia abierta.
  - Sale a los 10 s sin comandos o a los 60 s del primer cambio sin copia, nunca durante un gesto.
  - Se escribe por partes, en ocio: trozos de hasta 2 ms, cada uno con su `put`, y al final un registro de copia completa (`src/ui/autoguardado.ts`, `src/ui/respaldo.ts`). Cada ocio se pide con un timeout de 100 ms (T42, 2026-11-28; era 1 s: en ~1 de cada 15 procesos de WebView2 el ocio casi no llega y la copia tardaba ~4 s). Si el documento cambia en el medio, la copia vuelve a empezar; después de 5 reinicios sale de una vez, en una sola tarea, en un ocio de al menos 40 ms o, pasado 1 s sin uno, en el ocio siguiente (`copiaPorPartes.ts`; el plazo es de 2026-11-27, antes podía esperar sin fin). Cada instancia retiene su copia con un candado de Web Locks.
  - Al arrancar después de un corte, Bornera ofrece Recuperar o Descartar («Bornera no se cerró bien»), una fila por copia si hay varias.
  - La copia se borra al guardar, al cerrar bien (también con «No guardar») y al reemplazar el documento con Nuevo o Abrir. Nunca sola al arrancar.
- **Alcance de archivos y Abrir reciente** (fase 4, D8-A de `docs/plan-fase4.md`, T24):
  - La capability deja usar sin el diálogo todo `.brn` y `.brn.json`, y sus `.tmp`, con `fs:allow-exists` además de los de T15a. El alcance de Tauri distingue mayúsculas también en Windows, así que los globs van con clases: `**/*.[bB][rR][nN]` y sus variantes. Así entran `X.BRN` y su temporal `X.BRN.tmp`.
  - La flecha junto a Abrir despliega las últimas 8 rutas abiertas o guardadas (`src/ui/recientes.ts`, `MenuRecientes.svelte`). Entran Abrir, Guardar y Guardar como; Exportar y Recuperar no. Solo en el escritorio: en el navegador no hay rutas y el menú no aparece.
  - Un repetido sube arriba. En Windows, dos rutas son la misma sin mirar mayúsculas y con `/` igual a `\`; en Linux, solo si son iguales letra por letra.
  - Abrir reciente mira primero `exists`: si el archivo ya no está, avisa y lo quita de la lista sin preguntar por los cambios. Otro error (permiso, archivo dañado) se muestra y la ruta queda. Después siguen los mismos pasos de Abrir.
  - La lista va en `localStorage`, con `try` en cada acceso. Es por origen: `tauri dev` (el servidor de Vite, http://127.0.0.1:1420) y la app compilada tienen listas separadas.
- **Asociación de `.brn` en Windows** (fase 4, T25 de `docs/plan-fase4.md`):
  - El `.msi` registra la extensión `.brn` con el tipo «Circuito de Bornera» (`bundle.fileAssociations`, `ProgId Bornera.brn`). El doble clic llama a `bornera.exe "%1"`. Desinstalar la quita. `.brn.json` no se asocia, porque Windows mira solo la última extensión y se quedaría con todos los `.json`.
  - `src-tauri/src/lib.rs` lee los argumentos con `args_os` (`args` hace panic con uno que no es Unicode). Toma el primero que termine en `.brn` o `.brn.json`, sin mirar mayúsculas, y completa una ruta relativa con la carpeta actual (`elegir_archivo`, probada con `cargo test`). El comando `archivo_inicial` la entrega una sola vez, así que recargar la página no la vuelve a abrir.
  - Al arrancar, primero se resuelve la recuperación (se leen las copias y, si hay, se espera a que se cierre el diálogo). Después se abre el archivo con los pasos de Abrir reciente: si no existe, «No se pudo abrir» y la lista no se toca. Si abre, sube en recientes. Si se recuperó una copia, antes pregunta por sus cambios.
  - Sin single-instance: con Bornera abierta, el doble clic abre otra ventana.
- **Biblioteca separada:** los símbolos no se guardan dentro de cada archivo; solo se referencia su tipo (`contactor.bobina`).
- **Exportación de respaldo:** «Exportar sin comprimir (.brn.json)…» (botón de la barra, sin atajo), para revisarlo o versionarlo con Git. Escribe una copia y no cambia el archivo actual, la marca «•» ni el historial. El formato lo da la extensión: Ctrl+S sobre un `.brn.json` abierto lo vuelve a escribir sin comprimir, y en Guardar como se puede escribir `.brn.json` a mano. El `.brn` normal no cambia ni un byte: lo fijan los sha256 del banco en `src/editor/banco-brn.test.ts` (fase 4, D4-C de `docs/plan-fase4.md`, T21).
- **Forma por líneas del `.brn.json`** (`serializarPorLineas`, `src/core/io/porLineas.ts`): UTF-8 sin BOM, cada línea termina en `\n` (también la última). Cada componente y cada cable es una línea con su JSON compacto canónico; una lista vacía va en la misma línea que su clave. En el formato 2, también el plano y cada dibujo. Quitando todos los `\n` queda exactamente el texto de `serializar`. Al abrir se aceptan CRLF y BOM; al volver a guardar sale con `\n`. En Git, `*.brn.json -text` (`.gitattributes`). El ejemplo de arriba:

  ```
  {"formato":"bornera","version":1,
  "meta":{"titulo":"Marcha-parada","autor":"","fecha":"2026-11-12"},
  "contadores":{"c":3,"w":3},
  "hojas":[
  {"nombre":"Hoja 1",
  "componentes":[
  {"id":"c1","tipo":"pulsador.na","x":10,"y":8,"rot":90,"espejado":true,"etiqueta":"S1","params":{}}
  ],
  "cables":[
  {"id":"w1","desde":{"tipo":"borne","comp":"c1","borne":"13"},"hasta":{"tipo":"cable","cable":"w2","x":10,"y":4},"codos":[[10,5]]}
  ]}
  ]}
  ```

  Con más hojas, cada una cierra con `]},` salvo la última. Una hoja vacía queda en tres líneas: `{"nombre":…,`, `"componentes":[],` y `"cables":[]}`.

## Exportación a PDF vectorial

El PDF sale del mismo `Renderer` que dibuja la pantalla, con una implementación sobre jsPDF: líneas y arcos reales, no una captura. Se puede ampliar sin pixelarse e imprimir en cualquier tamaño.

- **Formatos de hoja:** A4 y A3, horizontal o vertical.
- **Escala:** "ajustar a la hoja" o escala fija.
- **Rótulo (cajetín):** título, autor, escuela o cliente, fecha, número de hoja y revisión, tomados de los metadatos del documento.
- **Marco y zonas:** marco con referencias de columnas (1, 2, 3…) y filas (A, B, C…), como en los planos industriales.
- **Impresión en blanco y negro:** sin colores de simulación; el PDF siempre muestra el esquema en reposo.
- **Fuentes:** Helvetica, incluida en todo lector de PDF, así no hay que embeber archivos.
- **Extras de bajo costo:** exportar SVG (sale del mismo renderer) y PNG (captura del canvas).

## Estructura del repositorio y CLAUDE.md

Carpetas separadas por responsabilidad, para que Claude Code trabaje en un módulo sin romper otro.

```text
/
├── CLAUDE.md              reglas del proyecto para Claude Code
├── docs/
│   ├── arquitectura.md    este plan, resumido
│   ├── plan-*.md          plan de cada fase y de las tareas grandes
│   ├── netbook-*.md       checklist para imprimir de la prueba en la netbook
│   ├── ideas.md           ideas para más adelante, sin plan
│   └── bench.md           resultados del banco de dibujado
├── src/
│   ├── core/              sin dependencias del navegador
│   │   ├── model/         tipos, documento, comandos, deshacer
│   │   ├── symbols/       definiciones de símbolos IEC
│   │   ├── sim/           netlist (`netlist.ts`) y motor de simulación (`motor.ts`); eventos y temporizadores, en una fase posterior
│   │   ├── io/            formato .brn, migraciones, validación
│   │   └── circuitos/     circuitos de referencia armados con comandos y su comparación por redes (solo los usan los tests)
│   ├── render/            Renderer: canvas, svg, pdf
│   ├── editor/            herramientas, selección, índice espacial; modo Simular (`simulacion.ts`) y su dibujo (`dibujoSimulacion.ts`); escenas del banco (`banco.ts`, `bancoMando.ts`, `bancoPotencia.ts`, `bancoSistemas.ts`)
│   ├── ui/                paneles, barras, diálogos (Svelte)
│   └── routes/            punto de entrada de SvelteKit (+page.svelte)
├── static/fuentes/       letra de la interfaz (IBM Plex Sans, woff2 sin modificar, OFL.txt)
├── tests/
│   ├── circuitos/         .brn de referencia con resultado esperado
│   ├── bench/             pruebas de rendimiento
│   └── humo/              pruebas de humo de la app real (Chrome/Edge headless)
└── src-tauri/             empaquetado de escritorio
```

**Contenido del CLAUDE.md:** ver CLAUDE.md en la raíz (es la versión vigente).

**Cómo trabajar con Claude Code:** una tarea chica por sesión ("agregar el contacto NC", no "hacer el simulador"), pedirle primero el plan y después el código, y no avanzar de fase sin que pasen los tests.

## Hoja de ruta por fases

Ocho fases en orden; cada una termina con algo que funciona y un criterio concreto para pasar a la siguiente. Lo más riesgoso (rendimiento en la netbook) se prueba en la fase 2.

1. **Base del proyecto:** repositorio, Vite, TypeScript estricto, Vitest y CLAUDE.md.
   - Pasa cuando: `npm run dev` y `npm test` funcionan.
2. **Dibujo y navegación:** Renderer Canvas, grilla, 5 símbolos dibujados, zoom y desplazamiento.
   - Pasa cuando: 2000 símbolos de prueba se mueven fluido en la netbook.
3. **Editor:** paleta, colocar, mover, rotar, borrar, cables con codos, selección, deshacer/rehacer.
   - Pasa cuando: se puede dibujar a mano una marcha-parada completa.
   - **3b. Editor, segunda parte** (decisión de Bruno, 2026-11-13; plan en `docs/plan-fase3b.md`): copiar, cortar, pegar y duplicar (T16), etiquetado automático (T17), referencias cruzadas (T18) y validaciones en vivo (T19). Va después de la fase 3, cerrada con la 0.1.3, y antes de la 4. **Cerrada el 2026-11-17.**
     - Pasa cuando (confirmado por Bruno el 2026-11-13): se arma a mano una inversión de giro con enclavamiento entre K1 y K2, duplicando la rama de K1 con Ctrl+D, sin bobinas repetidas, con las referencias cruzadas correctas y nada en naranja. El `.brn` dibujado se compara por redes con el archivo congelado `tests/circuitos/inversion.brn` (`npm run circuito`), como en T15. Criterio completo en el plan.
4. **Guardar y abrir:** formato `.brn`, validación, autoguardado.
   - Nota (2026-11-13): lo básico (formato `.brn` y validación) se adelantó en la fase 3 (T15a), con la fase 3 ya cerrada. En esta fase quedan el autoguardado, las migraciones y los circuitos de referencia (`tests/circuitos/marcha-parada.brn` es el primero). Nota (2026-11-16): el segundo es `tests/circuitos/inversion.brn`, del cierre de la fase 3b; `npm run circuito` elige la base con `BORNERA_BASE`. Después vinieron `inversion-potencia.brn` (fase 6, T36) y `biblioteca2.brn` (C1 de la biblioteca 2, 2026-11-28). Nota (2026-11-29, C1 de 6b): la base `inversion-fases` (`inversion-fases.brn`, T46). Nota (2026-12-14, C1 de 6c): la base `sistemas` (`sistemas.brn`: trafo trifásico, G conmutada, PNP y final conmutado; no abre en 0.1.8).
   - Plan aprobado el 2026-11-17: `docs/plan-fase4.md` (T20 a T27).
   - **Fase 4 cerrada el 2026-11-20** con `0.1.4` publicada (WiX `0.1.4.0`, instalada encima de la `0.1.4-alpha.2` sin desinstalar). Qué trae y dónde vive cada parte:
     - T20, banco listo para la netbook: `tests/bench/` y «Probar la fase 4» en el menú de desarrollo (`docs/bench.md`).
     - T21, exportar `.brn.json`: sección «Formato de archivo propio» (exportación de respaldo).
     - T22, migraciones y corpus congelado: `tests/circuitos/formato-v1/` (sección «Formato de archivo propio»).
     - T23, autoguardado y recuperación: sección «Formato de archivo propio» (autoguardado); humo `t23-autoguardado.mjs`.
     - T24, alcance de archivos y Abrir reciente; T25, asociación de `.brn` en Windows: sección «Formato de archivo propio».
     - T26, borrar en cascada los cables en T; T27, pulsadores NC desde S0 y NA desde S1: sección «Editor e interfaz» (etiquetado, T17 y nota de T27).
     - **Factores medidos (C4, 2026-11-18):** K1 = 2,94 (pasos sin dibujo) y K2 = 2,70 (gestos con dibujo), netbook / PC, con el grupo fijado en C1. Notas: B10 ×6,2 real (Rehacer con referencias, caro en la netbook) y B14 ×8,7 por resolución (PC 0,6 ms). Son datos para la fase 5: **elegir A (el medido) o D (el mayor, 3 y 5,5) para los topes queda como decisión de Bruno en el plan de la fase 5**.
     - **Alcance (D1-C):** autoguardado y recuperación, migraciones con corpus congelado, exportar `.brn.json`, abrir recientes, asociar `.brn` en Windows y borrar en cascada los cables en T.
     - **Para la fase 5, antes de simular:** conexiones aparentes, etiquetas de red en la netlist y aviso de L con L1, L2 o L3. (Nota 2026-11-21: etiquetas de red en T28; R10 y R11 en T29.)
   - ~~Pasa cuando: guardar → cerrar → abrir deja el circuito idéntico (test automático).~~ Ya lo cumplía T15a.
   - **Pasa cuando** (D5-A, 2026-11-17): con un circuito cambiado y sin guardar, se corta Bornera sin cerrarla (Finalizar tarea).
     - Al abrirla, ofrece recuperarlo, y lo recuperado es idéntico a la última copia.
     - Con 10 s sin comandos antes del corte, no se pierde nada.
     - Lo prueba el humo `t23-autoguardado.mjs`, y en la netbook, a mano.
     - La copia con 2000 símbolos y sus cables bloquea ≤ 50 ms en la netbook.
       - Nota (2026-11-18, T23): desde la 1b, lo que se mide es el paso síncrono más largo de la copia por partes. En la PC con WebView2 dio 3,1 ms. La netbook queda para el cierre de la fase.
     - Al cierre, `0.1.4` se instala encima de `0.1.4-alpha.N` sin desinstalar.
5. **Simulación de mando:** fuentes, pulsadores, contactor, contactos auxiliares, lámpara, modo simular.
   - Pasa cuando: la marcha-parada con enclavamiento funciona y su test pasa.
   - **Fase 5 cerrada el 2026-11-22** con `0.1.5` publicada (WiX `0.1.5.0`, instalada encima de la `0.1.5-alpha.1` sin desinstalar). Plan en `docs/plan-fase5.md`. Qué trae y dónde vive cada parte:
     - T28, netlist con etiquetas de red; T30, motor (carreras, oscilación, corto, cargas en serie): sección «Motor de simulación» (notas de T30).
     - T29, avisos R10 y R11: sección «Editor e interfaz» (validaciones en vivo).
     - T31, banco de mando y «Probar la fase 5»: sección «Renderizado y rendimiento» (nota de la fase 5) y `docs/bench.md`.
     - T32, modo Simular (F5, mantener y Mayús+clic, bloqueos); T33, dibujo del estado en la capa estática: «Motor de simulación» y «Renderizado y rendimiento» (notas de T32 y T33).
     - Netbook y PC pasan todo con el `.msi` de la alpha.1 (`docs/netbook-fase5.md`, C3). Sin fusible, térmico, trifásica ni motores: son de la fase 6.
6. **Potencia:** fuente trifásica, contactos principales, térmico, fusible, motores, cortocircuito.
   - Pasa cuando: la inversión de giro con enclavamiento eléctrico simula bien ambos sentidos.
   - Nota (2026-11-27, C4): **6a cerrada** (plan en `docs/plan-fase6.md`; netbook y PC pasan con el `.msi` de `0.1.6-alpha.1`, `docs/netbook-fase6.md`). El criterio de arriba queda para el cierre de 6b. Versiones (D12, cambiada por Bruno el 2026-11-27): `0.1.6` estable sale al cerrar 6a, porque profes y compañeros quieren probarla (todavía sin publicar), y 6b sale como `0.1.7`.
     - **Simula 6a:** la trifásica (con N) da potencial por borne; los contactos principales siguen a su bobina; selector y seta alternan con un clic y el final de carrera va como el pulsador; la bocina se enciende como la lámpara; termomagnéticas, diferenciales, guardamotor, seccionador, fusibles y el térmico conducen siempre (95-96 y 97-98 en reposo); un corto entre fases detiene la simulación.
     - **Queda para 6b:** el motor como carga (hoy no conduce ni es carga), abrir y disparar protecciones y térmico, y que un corto dispare la protección. El diferencial y PE, en 6b o después. Lo anotado para 6b está en `docs/ideas.md`.
     - Nota (2026-11-28, T43): el motor como carga, hecho (nota de T43 en «Motor de simulación»).
     - Nota (2026-11-28, T44): abrir, cerrar y disparar a mano las protecciones y el térmico, hecho (nota de T44 en «Motor de simulación»). El disparo por corto es T45.
     - Nota (2026-11-28, T45): el corto que dispara la protección, hecho (nota de T45 en «Motor de simulación»).
     - Nota (2026-11-28, T46): relé de control de fases y relé de sobrecorriente, hechos (nota de T46 en «Motor de simulación»).
     - Nota (2026-11-29, T47): banco de 6b, «Probar la fase 6b» con S7 y S8 (nota de T47 en «Renderizado y rendimiento»). Sigue C1.
     - Nota (2026-11-29, C1): el «Pasa cuando» de 6b, cumplido en la PC: prueba a mano de Bruno, `npm run circuito` con la base nueva `inversion-fases` (`inversionFases()`, archivo congelado `tests/circuitos/inversion-fases.brn`) y `formato-v1/` igual; ABBA final contra `c516f44`: pasa (`docs/bench.md`). Un `.brn` con símbolos de 6b cableados no abre en 0.1.6 (verificado; nota (d) en `docs/ideas.md`). Sigue C2 (`0.1.7-alpha.1`), C3 (netbook).
   - Nota (2026-12-03, C4): **6b cerrada** (plan en `docs/plan-fase6b.md`; netbook y PC pasan con el `.msi` de `0.1.7-alpha.1`, `docs/netbook-fase6b.md`). La biblioteca tiene 53 símbolos.
     - **Simula 6b:** el motor trifásico gira con tres fases distintas y muestra el sentido (estrella y triángulo en el de 6 bornes; falta de fase avisa); las protecciones se abren, cierran, disparan y rearman a mano, y el térmico corta por el mando; un corto dispara la protección que lo corta (TM, guardamotor o fusible) y la simulación sigue; relé de control de fases y relé de sobrecorriente con sus contactos 11-14 y 11-12.
     - **C1:** circuito a mano y base `inversion-fases`; ABBA final contra `c516f44`, pasa. **C2:** `0.1.7-alpha.1`, borrador sin publicar. **C3:** netbook y PC el mismo día, pasa; B10 informa, P2 de la netbook (+44 %) queda pendiente en `docs/ideas.md`. Sigue C5 (`0.1.7`).
7. **Exportación:** PDF vectorial con rótulo y marco, SVG y PNG.
   - Pasa cuando: el PDF de un circuito de prueba se imprime correcto en A4.
8. **Distribución:** instalador Tauri (Windows y Linux) y versión PWA.
   - Pasa cuando: se instala y corre en la netbook y en una PC con Windows.

**Después del MVP:** temporizadores, relés auxiliares, finales de carrera, varias hojas, más símbolos, advertencias de tensión, importador `.cad` y, a largo plazo, PLC en escalera.

> Nota (2026-11-16): Bruno eligió el PLC simulado con ladder básico como fase propia, después de la fase 5. El PLC genérico como símbolo iría después de la fase 4. Esas ideas, el rótulo del plano y el hardware real por USB están en `docs/ideas.md`. La hoja de ruta se actualiza cuando se planeen.

> Nota (2026-11-27; **orden reemplazado el 2026-12-26**, ver la nota de esa fecha): orden elegido por Bruno desde acá: 6a → biblioteca 2 → 6b → temporizadores → Automatización industrial (PLC y ladder) → instrumentos y analógicos. Las fases 7 (Exportación) y 8 (Distribución) quedan **sin ubicar**. El detalle de cada una está en `docs/ideas.md`. Nota (2026-11-28): biblioteca 2 cerrada (C1); sigue 6b.

> Nota (2026-12-03, C4 de 6b; **orden reemplazado el 2026-12-26**, ver la nota de esa fecha): orden nuevo de Bruno: 6b (cerrada) → Interfaz → 6c → temporizadores → Fluídica → Automatización industrial → instrumentos y analógicos. Las fases 7 y 8 siguen **sin ubicar**. Detalle en `docs/ideas.md`.

> Nota (2026-12-26): **orden vigente**, de Bruno: 0.1.11 → exportar PDF (fase 7), motor monofásico y fase 8 de distribución (fin del MVP) → IA dibuja en Bornera → Instrumentos y analógicos → Automatización industrial → Fluídica → ESP32 por USB. Reemplaza los de las notas del 2026-11-27 y del 2026-12-03. Detalle en `docs/ideas.md`.

## Prompts de arranque: fase 1

> Nota (2026-11-12): fase 1 cerrada; esta sección es registro histórico. Las reglas y los comandos vigentes están en CLAUDE.md.

Cinco prompts en orden, uno por sesión de trabajo. Al terminar cada uno: probar, revisar los cambios y hacer commit antes de pasar al siguiente.

**Antes de empezar (una sola vez):**

- Instalar Node.js LTS, Rust (con rustup), Git y Claude Code.
- Instalar los requisitos de Tauri para tu sistema: en Windows, Microsoft C++ Build Tools y WebView2; en Linux Mint, los paquetes de desarrollo de WebKitGTK. La guía oficial de Tauri los lista.
- Exportar este plan a Markdown y guardarlo como `docs/arquitectura.md` dentro de la carpeta del proyecto.

**Prompt 1: crear el proyecto**

```text
Vamos a crear Bornera, un editor y simulador de automatismos eléctricos liviano. Leé docs/arquitectura.md antes de empezar.

Tarea: crear el proyecto base en esta carpeta con Tauri 2 + Svelte 5 + TypeScript + Vite, usando create-tauri-app con la plantilla svelte-ts.
- TypeScript en modo estricto.
- Nombre de la app: Bornera. Identificador: com.bornera.app
- No agregues otras dependencias.

Primero mostrame el plan; después ejecutalo y decime cómo verificar que `npm run tauri dev` abre la ventana.
```

**Prompt 2: estructura y tests**

```text
Creá la estructura de carpetas de la sección "Estructura del repositorio" de docs/arquitectura.md: src/core/{model,symbols,sim,io}, src/render, src/editor, src/ui, tests/circuitos y tests/bench.
- Configurá Vitest con el script `npm test`.
- Agregá un test de ejemplo en src/core/model que pase.
- Hacé que src/core no pueda usar el DOM: un tsconfig propio para src/core sin la librería "DOM", y una regla que impida importar desde src/ui o desde Svelte.

Verificá que `npm test` pase y que el chequeo de tipos falle si alguien usa `document` dentro de src/core.
```

**Prompt 3: CLAUDE.md**

```text
Creá CLAUDE.md en la raíz copiando el bloque de la sección "Estructura del repositorio y CLAUDE.md" de docs/arquitectura.md. Agregá los comandos reales que quedaron configurados en package.json.
```

**Prompt 4: licencia, README y Git**

```text
Prepará el repositorio para publicarlo:
- LICENSE con el texto completo de la GPL-3.0.
- README.md corto: qué es Bornera, estado (en desarrollo), cómo correrlo y licencia.
- .gitignore para Node, Rust y Tauri.
- Un workflow de GitHub Actions que corra `npm test` en cada push.
- Inicializá git y hacé el primer commit: "Base del proyecto".
```

**Prompt 5: esqueleto de la interfaz**

```text
Armá el esqueleto visual de la ventana en Svelte, todavía sin funcionalidad, según la sección "Editor e interfaz" de docs/arquitectura.md:
- Barra superior, paleta izquierda plegable, lienzo central (un <canvas> que ocupe todo el espacio libre), panel derecho plegable y barra de estado.
- Tiene que verse bien en 1024×600.
- CSS propio con variables de color; tema claro u oscuro según el sistema. Íconos Lucide. Sin librerías de componentes.

Cuando termines, decime cómo probarlo.
```

**Consejos para trabajar con Claude Code:**

- En tareas grandes, activá el modo plan (Shift+Tab) para que proponga antes de tocar archivos.
- Leé siempre los cambios antes de aceptarlos; si no entendés algo, preguntale por qué lo hizo así.
- Si algo falla, pegale el error completo, no un resumen.
- Al cerrar la fase, empezá una sesión nueva (/clear) para la siguiente: el contexto limpio rinde más.

## Testing y validación

La simulación tiene que dar resultados que coincidan con lo que pasaría en el tablero real. Para eso, cada circuito clásico es un test automático con su resultado esperado.

| Circuito de referencia | Qué verifica |
| --- | --- |
| Lámpara con interruptor | Conducción básica fase-neutro |
| Marcha-parada con enclavamiento | Realimentación por contacto auxiliar; parada con NC |
| Inversión de giro con enclavamiento eléctrico | Contactos NC cruzados; sentido de giro por secuencia |
| Disparo del térmico | El 95-96 corta el mando y el motor se detiene |
| Fase con neutro sin carga | Detección de cortocircuito y fundido de fusible |
| Relé que se corta a sí mismo | Detección de oscilación sin colgar el programa |
| Dos lámparas en serie | Advertencia de carga en serie |

**Otros tests:**

- **Formato:** guardar y abrir cada circuito de referencia devuelve exactamente el mismo documento.
- **Migraciones:** archivos de versiones viejas abren bien.
- **Comandos:** cada comando, deshecho, deja el documento igual que antes.
- **Rendimiento:** el banco de pruebas no puede empeorar más de un 10 % entre fases.
  > Nota (2026-11-12): excepción aceptada en T14b. *Soltar con todo* subió 7 ms en la PC y se mide con un criterio absoluto: ≤ 200 ms en la netbook. La línea base 0.1.2 se midió en Mint con WebKitGTK; hay que rehacerla en la netbook con Windows.
  > Nota (2026-11-14, decisión de Bruno en T17): los topes de los escenarios que la versión anterior no tiene se fijan contra el commit anterior a la tarea, medido en la misma sesión con ABBA, no contra números de otro día. La netbook, al cierre de cada fase, sigue decidiendo (`docs/plan-fase3b.md`, Reglas).
  > Nota (2026-11-16, ajuste de Bruno al cierre de la fase 3b): en la comparación entre fases, los costos ya aceptados en las tareas de la fase (con su tope y su commit) se juzgan por su tope absoluto, no por el 10 %. Frena solo una suba que no esté en esa lista (`docs/plan-cierre-3b.md`, sección 6).
  > Nota (2026-11-13): en el cierre de la fase 3 (T15, etapa 4), *Encuadrar (F)* con 2000 no pasa contra 0.1.2: +20 % de trabajo por gesto, por T14n más lo acumulado desde T2. Queda anotado como "no pasa"; optimizarlo es una tarea aparte, después de T15, y la netbook decide la urgencia. Las comparaciones contra 0.1.2 se hacen con `npm run bench -- --escena-012`, para que las dos versiones dibujen la misma escena (`docs/bench.md`).
- **Prueba humana:** armar en el programa los circuitos de los trabajos de la escuela y comparar con lo que da CADe\_SIMU y con el funcionamiento real.

## Distribución y monetización

GitHub es la base: código, instaladores y actualizaciones automáticas desde un solo lugar y gratis. El resto de los canales suma alcance.

| Canal | Para qué | Costo |
| --- | --- | --- |
| GitHub (repositorio + Releases) | Código GPL e instaladores para Windows (.msi) y Linux (.AppImage, .deb), generados solos con GitHub Actions | Gratis |
| Actualizador de Tauri | Actualizaciones automáticas leídas desde los Releases, firmadas con clave propia | Gratis |
| Página web (GitHub Pages) | Presentación, capturas, descarga y manual | Gratis |
| Flathub | Aparece en el gestor de software de Linux Mint: ideal para netbooks | Gratis |
| winget | Instalación en Windows con un comando | Gratis |
| Microsoft Store | Llega al usuario común y evita el aviso de "editor desconocido" | Verificar costo de la cuenta de desarrollador |
| Redes propias y comunidades | Escuelas técnicas, docentes y grupos de electricistas | Gratis |

- **Aviso de Windows:** un instalador sin firma digital muestra la advertencia SmartScreen. La firma cuesta dinero; la Microsoft Store lo resuelve.
  > Nota (2026-11-12): opciones pendientes de decidir: SignPath (gratis para código abierto) o un certificado Certum (unos 25-70 €).
- **macOS:** queda para después, porque requiere cuenta paga de Apple.
- **Reportes de errores:** GitHub Issues, más un formulario simple en la web para quien no tenga cuenta.

**Monetización (compatible con GPL):**

- Capacitaciones para escuelas técnicas, institutos y docentes.
- Desarrollos a medida: bibliotecas de símbolos, máquinas específicas, integraciones.
- Doble licencia para empresas que quieran integrarlo en un producto cerrado (requiere el CLA).
- Patrocinio de marcas de material eléctrico con sus productos en la biblioteca.
- Donaciones (Cafecito, Mercado Pago, GitHub Sponsors).

## Riesgos y decisiones abiertas

El mayor riesgo no es técnico: es querer agregar todo antes de tener el MVP andando.

| Riesgo | Mitigación |
| --- | --- |
| Crecer el alcance antes de terminar el MVP | No se agrega nada fuera de la lista hasta cerrar la fase 8 |
| WebKitGTK lento en la netbook | Prueba de rendimiento en la fase 2; plan B: PWA en Chromium. Mitigado (2026-11-12): 0.1.2 medida en la netbook, casi 0 cuadros de más de 16 ms |
| WebView2 lento en la netbook con Windows (sin medir) | Banco de control en la netbook con Windows, con la próxima prerelease (línea base nueva) |
| Claude Code pierde el hilo en un código grande | CLAUDE.md, módulos separados, tareas chicas y tests obligatorios |
| Simulación que no coincide con la realidad | Circuitos de referencia como tests, revisados contra la práctica |
| Derechos sobre los símbolos | Dibujarlos propios según IEC 60617; si se reutilizan de otro proyecto, revisar su licencia |
| La interfaz queda incómoda en pantallas chicas | Diseñar desde el principio para 1024×600 y probar ahí |

**Decisiones:**

- [x] Nombre: Bornera; extensión de archivo: .brn.
- [x] Licencia: código abierto GPL, con acuerdo de contribución (CLA) para conservar la opción de doble licencia.
- [x] Prioridad de entrega: escritorio con Tauri primero; PWA más adelante.
- [x] Interfaz: Svelte 5, CSS propio con variables (tema claro y oscuro) e íconos Lucide.
- [x] Distribución: GitHub como base (ver sección Distribución y monetización).
