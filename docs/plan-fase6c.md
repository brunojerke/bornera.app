# Plan fase 6c — Sistemas, AC/DC, sensor alimentado y final conmutado

**Aprobado por Bruno el 2026-12-07:** D-6c-1 a D-6c-8 A y D-6c-9 B, con 6 ajustes (incluidos). Base `7656c80` (0.1.8). Sale en `0.1.9`. De `ideas.md` («6b…», «Finales de carrera», «Ruido del banco…», «P2…»), D-6b-12 y D-6b-17, y §3, D-B2, D-B9 y D-B11 de la biblioteca 2.

## 0. Alcance
- **Entra:** sistemas por fuente (arregla la nota (c) de 0.1.7) y su unión por un cable; secundario condicionado al primario y primario trifásico como carga; AC/DC; sensor que conmuta solo alimentado; final de carrera conmutado.
- **Fuera (D-6c-1 A, en `ideas.md`):** polo fundido dibujado, dos cortos sin protección, relé de fases con N; bobinas AC o DC.
- **Pasa cuando:** a mano, la red alimenta a T2 trifásico y su M gira con el sentido del primario; G2 conmutada da 24 V DC al PNP B1 (BU cableado) → K1; S1 conmutado (NA a K1, NC a H1); una lámpara entre G2 y N no enciende; B1 sin BU no conmuta; un M de continua en T1 no gira y avisa; T1 con 2U2 a N no es corto. `npm run circuito` con base nueva; `formato-v1/` abre igual.

## 1. Estado en `7656c80`
**Verificado:**
- Potencial = papel + nombre (`netlist.ts`). Red: «L1», «N»…; salidas de G y T: etiqueta + borne («T1.2U1»), siempre activas. Sin sistema ni AC/DC.
- `calcular` (`motor.ts`): carga encendida con dos potenciales distintos y uno fase; `potRed` fijo por red (`preparar`); corto = grupo con dos potenciales de cualquier fuente.
- M y relé de fases: paridad de índices de todos los potenciales juntos (D-6b-12).
- Sensor: contacto `manual_enclavado` (modo 0) + carga BN-BU; conmuta sin BU (test «límite»).
- Primario trifásico sin carga (D-B11); entrada de conmutada, mono y variac = carga, la salida no depende de ella.
- NA/NC es por símbolo (`elemento`), no por polo; cada borne en un solo polo (`validar.ts`).
- PE no da potencial: poner a tierra un secundario no es corto.
- Base `biblioteca2`: T1 (alterna) alimenta al PNP: con AC/DC, B1 deja de conmutar.
- Escena de S6–S8 (`bancoPotencia.ts`): solo L1–L3 y N, sin G ni T.

**Supuesto:** la escena de S6 se arma en Node como en `netlist-node`; el oráculo `prueba-motor.ts` admite cada cambio; el dibujo del sensor accionado sale de `pulsados`.

## 2. Modelo
- **Sistema:** la red (fase, neutro, trifásicas) es uno, alterna; cada G o T con etiqueta es otro (G continua, T alterna). Una Fase «T1.2U1» es del sistema de T1.
- **Unión (D-6c-9 B):** un cable (un grupo) con un potencial de cada uno de dos sistemas no es corto: los une como referencia y esos potenciales quedan iguales (un secundario de mando con un borne a N). Otro entre potenciales distintos del sistema unido sí es corto.
- **Carga:** enciende con dos potenciales del mismo sistema (o unido), activo y de la corriente que acepta (`corriente` en la definición): continua, el PNP y el M de continua; alterna, primarios, M trifásico y relé de fases; las dos, la entrada de la conmutada, bobinas, lámparas, bocina y EV.
- **M y relé de fases:** tres fases del mismo sistema; si no, «Falta de fase en M1». Sentido por paridad dentro del sistema × su signo (D-6c-7).
- **Salida condicionada:** continua y variable siempre; conmutada, mono y variac si su entrada enciende; trifásico con tres fases de un sistema. Punto fijo dentro de `calcular` (pasivo: no itera con las bobinas); sin salidas condicionadas, una pasada.
- **Sensor:** modo nuevo: conduce con clic y BN-BU encendida; su alimentación entra al estado de la iteración, como el relé de fases (T46).

## 3. Tareas
Una por sesión; cierran con `bornera-cierre`, humo `tNN-*.mjs`, oráculo y azar al día. Detalle de cada una en su `plan-TNN.md`.

| Tarea | Qué | Opus | ABBA |
|---|---|---|---|
| T48 | (T0, D-6c-3) Banco: A y B llegan a B1–B16 con la misma carga previa y GC forzada o marcada | alto | AA |
| T49 | Sistemas: aislamiento entre fuentes, unión por un cable y corto con el segundo (tests de los dos, D-6c-9), M y relé de fases por sistema; `simular-node.mjs` antes y después | xhigh | sí |
| T50 | Salida condicionada; primario trifásico como carga («Falta de fase en T1»); signo de secuencia | xhigh | sí |
| T51 | AC/DC: `corriente`, aviso (D-6c-2); pruebas de `biblioteca2` al día (D-6c-6) | alto | sí |
| T52 | Sensor alimentado: modo nuevo, dibujo | xhigh | sí |
| T53 | Final conmutado: NA/NC por polo, borne común (D-6c-8), clic; test de bornes | alto | sí |
| C1 | Circuito a mano, base `sistemas`; ABBA final contra `7656c80`; 0.1.8 no abre el `.brn` | alto | sí |
| C2 | `0.1.9-alpha.1` sin publicar, hoja y netbook con calentamiento; diagnóstico de P2 (D-6c-4) | alto | no |
| C3 | `0.1.9` con notas y docs | alto | no |
| Cierre **2026-12-14** | **Fase 6c cerrada, sale en 0.1.9.** README al día, versión 0.1.9 (WiX 0.1.9.0); tag y publicación aparte, con autorización | — | — |

## 4. Banco (fijado antes de medir)
- ABBA contra el commit anterior, misma sesión; piso ≤ 1 ms (lentos ±1). J-A: B15 y S1–S4 son control; el resto, solo tope en A; A − B informa. En la PC, B1 2.º, B4 2.º y B11 máx. informan. Sin topes absolutos con GC. Netbook con calentamiento.
- **Riesgo S6/S8:** `simular-node` mide, en medianas, la escena de S6 (entrar a Simular y clic de S8) y otra con dos trafos encadenados y una G (salidas condicionadas e iteración), antes y después de T49, T50 y T52. Si alguna sube más de máx(1 ms, 10 %), se frena.

## 5. Formato y release
- `.brn` sin cambio de formato: sistema y corriente son de la definición; el estado del sensor no va al `.brn`. Solo suma el tipo `mando.final_conmutado`.
- **Notas 0.1.9:** lista única en `docs/ideas.md`, «Notas para la release 0.1.9» (C1, 2026-12-14): (a) final conmutado, no abre en 0.1.8; (b) sistemas y unión; (c) secundario y primario trifásico; (d) AC/DC; (e) sensor alimentado; (f) corrige la (c) de 0.1.7.

## 6. Decisiones (Bruno, 2026-12-07)
| # | Elegida | Descartada |
|---|---|---|
| D-6c-1 | A: pendientes de 6b afuera | adentro |
| D-6c-2 | A: no anda y avisa | B anda con aviso; C sin aviso |
| D-6c-3 | A: banco primero (T48) | después de 6c |
| D-6c-4 | A: P2, diagnóstico en C2 | B antes; C después |
| D-6c-5 | A: sale `0.1.9` | sin release hasta temporizadores |
| D-6c-6 | A: `biblioteca2` queda; su simulación espera «no conmuta + aviso» | corregirla (T1 → conmutada) |
| D-6c-7 | A: secundario con la secuencia del primario | siempre directa |
| D-6c-8 | A: común 11, NC 11-12, NA 11-14 | NA 13-14 y NC 21-22 |
| D-6c-9 | B: un cable une dos sistemas; el segundo, corto | A: corto como hoy |

## 7. Riesgos
`potRed` deja de ser fijo; un corto en un secundario apagado no cuenta; disparo dentro del punto fijo; unión de sistemas en un orden fijo; «cargas en serie» con el borne común. Sesiones: 9. Push, tags y publicar, con autorización.

## 8. Avance
- **T48 cerrada (2026-12-07, `docs/plan-T48.md`):** el banco iguala la carga previa por defecto (fría común con el ítem de B, GC forzada por CDP antes de cada corrida, heap informado); `--sin-igualar` repite lo de antes. AA con `f34b39b` contra sí mismo: sin igualar, B1 2.º sube (50,9 → 59,2); igualada, todo igual. Causa supuesta con indicio (AA T48); B16 sin indicio. Filas igualadas no se comparan con las anteriores (`docs/bench.md`, T48). La app no cambió.
- **T49 cerrada (2026-12-07, `docs/plan-T49.md`):** sistemas por fuente (`sistemas.ts`): corto por potenciales equiparados, con todo el lazo (D-T49-1 B); un cable entre dos sistemas los une; cargas solo dentro de un sistema (o de uno unido); M y relé de fases con las tres de su propio sistema (resuelve la nota (c) de 0.1.7). Oráculo y azar con la misma regla; 5 de los 150 circuitos de `no-regresion-T40` cambian (uniones que eran corto y cargas entre un secundario y la red). `simular-node.mjs` nuevo: el 1.er ABBA no pasó en Y1 (ordenar 600 etiquetas de sistema); con la numeración por primera aparición (opción A de Bruno), el 2.º pasa los cuatro (`docs/bench.md`, T49). Los 13 `.brn` dan lo mismo; formato sin cambios.
- **T50 cerrada (2026-12-09, `docs/plan-T50.md`):** el secundario de un trafo y la salida de la conmutada tienen tensión solo con su entrada encendida (D-T50-1 A); el primario trifásico es carga como el motor (relleno, «Falta de fase en T2»); el secundario sigue la secuencia del primario (D-6c-7 A, signo por sistema). Base por cables en `preparar`, cola en cada cálculo, pasadas con un corto o una unión fase-fase; oráculo por pasadas y lote al azar de T50. 83 de los 150 circuitos de `no-regresion-T40` cambian (todos con T o G conmutada). ABBA: Z2 no pasa (+5,8 ms, cola de 400 T en 201 cálculos): causa conocida, opción C de Bruno; los otros cinco pasan (`docs/bench.md`, T50). **C1: Z2 en la netbook solo informa** (Bruno). Los 13 `.brn` dan lo mismo; formato sin cambios. Corto en un secundario (D-T50-2 A) y protecciones cerradas en la base, a `docs/ideas.md`.
- **T51 cerrada (2026-12-09, `docs/plan-T51.md`):** corriente por definición (`corrienteSalida` en G y T, `corriente` en las cargas que aceptan una sola) y por fase de los bornes de cada carga (D-T51-1 A): con una que no acepta, no enciende y avisa «B1 es de continua: no anda con alterna» al pasar a ese estado estable. PNP y motor de continua solo con continua; entrada de mono y variac solo con alterna. Oráculo y lote al azar de T51 (Play y Pausa); `no-regresion-T40` sin cambios (ajuste 2); `biblioteca2` y sus tests esperan B1 apagado con aviso. ABBA: la 3.ª corrida pasa los seis, tras arreglar la netlist (Y1) y sumar la lista `rechazan` (Y2) (`docs/bench.md`, T51). Contra de A (unión fase-fase) a `docs/ideas.md`. Formato sin cambios.
- **T52 cerrada (2026-12-09, `docs/plan-T52.md`):** el PNP conmuta solo alimentado (modo 6: un elemento de la iteración por sensor, tras bobinas y relés): accionado y con BN-BU encendida, BN en el + (fase) y BU en el − (neutro). El clic toma la alimentación del último cálculo y conmuta ahí (D-T52-2 A). Accionado sin conducir: contacto abierto y contorno de `marcado` (D-T52-1 B), aviso «B1 no conmuta: sin alimentación»; en alterna, solo el de T51 (D-T52-3 A). Oráculo y lote al azar de T52 (Play y Pausa); `no-regresion-T40` sin cambios; `biblioteca2` y sus pruebas esperan B1 sin conmutar. ABBA (escena W nueva): siete pasan; W2 +1,02 ms (≈ 5,1 µs por cálculo, 201 cálculos) queda como causa conocida, solo informa (Bruno), tras recorrer por `porRango` (opción A) (`docs/bench.md`, T52). Texto «cayó B1» del sensor en Pausa, a `docs/ideas.md`. Formato sin cambios.
- **T53 cerrada (2026-12-10, `docs/plan-T53.md`):** `mando.final_conmutado` (común 11 arriba, NC 11-12 y NA 11-14 abajo, D-6c-8 A), en Sensores con prefijo S; se acciona como los otros finales. Campo `conmutados` (D-T53-1 A en lista; en T53 uno solo, en un contacto a mano de 3 bornes): el común en los dos polos y NA/NC por polo en la netlist; sin el campo, `validar` no cambia. Oráculo y lote al azar de T53 (Play y Pausa); `no-regresion-T40` sin cambios. Nota (a) probada con el `io/` de 0.1.8 y el tipo fuera de la biblioteca; con 0.1.8 real, C1. ABBA: pasan los ocho en la 1.ª (`docs/bench.md`, T53). **C1: Bruno revisa a mano el dibujo en reposo y accionado.** Formato sin cambios.
- **C1 cerrada (2026-12-14, `docs/plan-C1-fase6c.md`):** base `sistemas` (`sistemas.brn`) y humo `c1-fase6c.mjs`; a mano (Bruno) pasan el circuito y sus fallas, el dibujo del final conmutado, el relleno de T2 en Tauri y la nota (a) con la 0.1.8 instalada. Notas 0.1.9 en una sola lista. ABBA contra 0.1.8: pasa Node y WebView2 salvo B15 máx., «ruido con dato» (Bruno) (`docs/bench.md`, C1). **Para C2:** cómo medir Y, Z y W en la netbook (no están en «Probar»).
- **C2 cerrada** (2026-12-14, `docs/plan-C2-fase6c.md`): `0.1.9-alpha.1` con Y, Z y W en «Probar la fase Interfaz» (solo informan), hoja `docs/netbook-fase6c.md` y script de P2 por etapas. Borrador armado, sin publicar. **Medido el mismo día en las dos** (`docs/bench.md`): la fila 1 pasa, con un máx. aislado de S8; P2 en la netbook se va en bajar el JS al abrir (78 % de la diferencia con la PC). A mano (Bruno) pasan la instalación (fila 0), `sistemas.brn` (fila 2) y el perfil real intacto (3b). Defender, sin medir. **Sigue C3:** `0.1.9` con notas y docs.
- **C3 (2026-12-14): fase 6c cerrada, sale en 0.1.9.** README al día con la lista de circuitos de 0.1.8 que simulan distinto, sacada de correr 21 circuitos sintéticos y los `.brn` de `tests/circuitos` con el motor de `v0.1.8` y el de ahora (de esos `.brn`, solo cambia `biblioteca2`; `sistemas` no abre en 0.1.8). El borrador de la alpha.1 queda sin publicar (A de Bruno): guarda el `.msi` medido, con «Probar», para P2. El tag y la publicación, aparte, con autorización.
- **0.1.9 publicada (2026-12-15)** como Latest, con autorización de Bruno en cada paso: A, push de main (`f9cbc77..015bce0`, `tests.yml` en verde); B, tag anotado `v0.1.9` sobre `015bce0` (`release.yml` en verde, borrador con `.msi`, `.deb` y `.AppImage`, `isPrerelease` false); C, el `.msi` encima de la alpha.1 en la PC (Bruno): pasa; D, publicada con el texto revisado por Bruno (copia en `bornera-exes/release-0.1.9.md`). El menú de desarrollo no sale en la 0.1.9 compilada y sí en la alpha.1 (los dos builds, abiertos en Edge sin ventana). El borrador de la alpha.1 queda sin publicar (A). **Sigue la tarea P2** (`docs/ideas.md`).
