# Plan fase Dibujo y documentación

**Aprobado por Bruno el 2026-12-19:** D-DD-1 a 6, 8 y 9 en A, D-DD-7 en C, con 6 ajustes (incluidos, «aj.»). Base `cd8d6b6`. Sale en `0.1.11`. Fuente: `ideas.md`.

## 0. Alcance
- **Entra:** líneas, rectángulos, texto, marco A4/A3 con rótulo y el tiempo del KT en el lienzo.
- **Fuera (`ideas.md`):** cotas, círculos y arcos, plantillas de rótulo, zonas del marco (columna y fila en las referencias), PDF.
- **Pasa cuando:** a mano, la marcha-parada lleva marco A4, rótulo, un recuadro y un texto; se guarda, abre igual y simula igual que sin dibujos.

## 1. Verificado en `cd8d6b6` (`src` igual a `v0.1.10`)
- **Abrir:** `deserializar` es estricto. Con el lector de `v0.1.10`: `version: 2` no abre («hecho con una versión más nueva de Bornera»); `version: 1` con una clave nueva tampoco («sobra: Bornera no conoce esta clave»).
- **Coordenadas:** solo enteras (4,5 se rechaza); 1 unidad = 2,5 mm.
- **Edición:** la selección es un conjunto de ids; `Mover`, `Borrar`, `recortar` y `Pegar` solo conocen componentes y cables, y `reflejar` sale si el cambio no los trae (`editor.ts:2245`). El clic elige cable y después componente; en Simular, solo componentes. No hay doble clic ni Ctrl+A.
- **Capas:** en mosaicos, grilla → cables → símbolos → bornes → avisos → uniones; encima, la dinámica (selección, previas, cuenta del KT).
- **Letra:** Helvetica/Arial (`textos.ts:27`); etiqueta 1 unidad, bornes 0,7. Al 31 % los textos se dibujan.
- **Netlist y ruteo** (`ConsultaTrazado`): solo bornes, cables y cuerpos de componentes.
- **Meta:** título, autor y fecha se guardan, pero no hay dónde editarlos ni Comando. La fecha sale en UTC: desde las 21 h da el día siguiente.

**Supuesto:** márgenes ISO 5457 (20 mm a la izquierda, 10 el resto) y rótulo ISO 7200 de 180 mm (72 unidades); normas no leídas. La interfaz no dice «según norma» (aj. 6).

## 2. Modelo
- `Hoja.dibujos`, ids `d1`…: `linea` (x1, y1, x2, y2), `rectangulo` (x, y, ancho, alto), `texto` (x, y, texto, tamaño `chico`/`medio`/`grande` = 1 / 1,4 / 2 unidades). Línea y rectángulo, con trazo `continuo` o `rayas`.
- **Texto:** hasta 10 líneas y 200 caracteres en total, validado al leer y en Propiedades; T66 lo ajusta si el caché lo pide (aj. 4).
- `Hoja.plano`: null o tamaño, orientación y esquina entera; ningún documento lo trae puesto, y al ponerlo se centra en lo dibujado. `Meta.revision`, `Meta.numero` (número de plano) y `Meta.cliente` (escuela o cliente), del documento (T61, aj. 2).
- **«Hoja N de M»:** se calcula al dibujar; ni `.brn` ni Comando (aj. 3).
- **No son obstáculo ni aviso:** ruteo, `problemasTrazado`, avisos, etiquetado y Renumerar los ignoran (aj. 1).
- **Dibujo:** debajo de los cables, con color propio legible en los dos temas (aj. 5). Recorte lineal, no el índice espacial (un rectángulo enorme ocuparía 1,5 millones de celdas). Se invalida por lados.
- **Elegir:** cable > símbolo > dibujo; un rectángulo, solo por el borde. El recuadro y Ctrl+A los incluyen (aj. 5).
- **KT:** «5 s» donde va la cuenta (`posicionCuenta`); mientras cuenta, solo la cuenta.

## 3. Tareas
Una por sesión; cierran con `bornera-cierre` y humo; detalle en `plan-TNN.md`.

| Tarea | Qué | Opus | ABBA |
|---|---|---|---|
| T61 | Formato 2: modelo, migración, lectura estricta, corpus v2. Tests: §5; netlist, ruteo y avisos iguales con y sin dibujos. **Cerrada (2026-12-19)**, JS estable +6,3 KB | xhigh | sí |
| T62 | Dibujar líneas, rectángulos y textos en la capa estática; color en los dos temas; escena G. **Cerrada (2026-12-19)**, JS estable +3,2 KB | alto | sí |
| T63 | Comandos del núcleo: colocar, mover, girar, espejar, cambiar, borrar, copiar y pegar, también mezclados con símbolos. Test: un símbolo o cable encima no avisa; etiquetar y Renumerar no los tocan. **Cerrada (2026-12-19)**, JS estable +3,5 KB | xhigh | sí |
| T64 | Editor: elegir, recuadro, Ctrl+A (nuevo), arrastrar, copiar y borrar; nada en Simular. Borrar una hoja con solo dibujos tiene que preguntar (hoy `Ventana.svelte:197` mira solo los componentes). Al guardar por primera vez un archivo que pasa a v2, avisar «Este archivo ya no abre en Bornera 0.1.10 o anterior», una vez por archivo y sin bloquear el guardado (usa `versionParaGuardar`, de T61). **G2 se juzga acá:** en T62 solo fue control, porque los dibujos todavía no se elegían. **Cerrada (2026-12-19)**, JS +6,6 KB | alto | sí |
| T65 | Herramientas Línea y Rectángulo: trazar con el mouse. **Cerrada (2026-12-19)**, JS estable +5,6 KB | alto | sí |
| T65b | Estirar una línea por la punta y un rectángulo por la esquina (usa `CambiarDibujo`, de T63). Antes de C1 (separada de T65 por Bruno, 2026-12-19). **Cerrada (2026-12-21)**, JS estable +5,2 KB | alto | sí |
| T66 | Herramienta Texto: varias líneas, tamaño, tope, Propiedades y doble clic. **Cerrada (2026-12-21)**, JS estable +10,1 KB | alto | sí |
| T67 | Datos del documento y de la hoja en Propiedades, por Comando (la edición del texto ya está en T66, L1); fecha local; trazo a rayas de una línea o un rectángulo (D-T65-5 A); un texto con `\r` se normaliza a `\n` (el lector lo rechaza, T61); en un campo de una línea, a un espacio (L1). **Cerrada (2026-12-22)**, JS estable +5,0 KB | alto | no |
| T68 | Marco y rótulo A4/A3; «hoja N de M» al día al agregar, mover o borrar hojas. El rótulo recorta lo que no entra: los archivos viejos no tienen tope y el 0,7 por letra es supuesto (T67, aj. 4). **Cerrada (2026-12-22)**, JS estable +6,9 KB (la fase, ≈ +52 KB) | alto | sí |
| T69 | Tiempo del KT en el lienzo. **Cerrada (2026-12-22)**, JS estable +1,3 KB (la fase, ≈ +53 KB) | alto | sí |
| C1 | Antes, tarea corta: un símbolo o cable puede salir de ±10 000 (**cerrada 2026-12-23**, `plan-limite-grilla.md`; JS estable +3,2 KB; en la netbook, mirar «Soltar con todo seleccionado»). También antes: «Recortar el JS estable», sí o sí (**cerrada 2026-12-23**, `plan-recorte-js.md`: JS estable final 659 900 bytes, gzip 212 986; la fase, +3978 contra `a8af81e`; P2 en la netbook, en C2), medir S12 sola (**cerrada sin medir 2026-12-23**, `plan-S12.md`: sin evidencia de regresión; la frecuencia de los picos, sin probar) y la tarea del banco (**cerrada 2026-12-23**, `plan-banco.md`: la escena G es un ítem aparte, B15 la deciden las frías y el banco va con `bench-abba.mjs`). En el banco, «Soltar con todo seleccionado» (2000 + cables) se mira **también por cuadro**, que ya no decide: en la tarea del límite de la grilla quedó en 8,0 con límite 8,0. Netbook: `netbook-dibujo.md`. **Ojo:** antes de medir en la PC, una apertura de prueba, con el turbo anotado (% Processor Performance; con la PC rápida, ≈ 120 a 130 %); si B1 1.º caliente da 56 ms o más, revisar energía, modo Performance y procesos antes de empezar. **Plan: `plan-C1-dibujo.md`, aprobado 2026-12-26** (D1 a D4 A, 8 ajustes): S12 contra B con la mediana de las 5 vueltas; 2 aperturas de prueba y decide la 2.ª. Circuito a mano, ABBA contra `cd8d6b6`, `.brn` nuevo en la 0.1.10 instalada, R12 en WebView2 con marco y con KT, notas. El tirador (T65b) y P2 pasan a C2 (D3). **Cerrada 2026-12-26:** pasa todo a la 1.ª (`bench.md`) y las pruebas a mano de Bruno | alto | sí |
| C2 | `0.1.11-alpha.1` sin publicar; netbook con calentamiento, todo en una sesión (lista en `plan-C1-dibujo.md` §3): banco normal con sus topes, G1–G9, S12, R12 quieto con marco y con KT; informan P2 con los dos exes de `bornera-exes\recorte-js`, «Soltar con todo seleccionado» y agarrar un tirador (T65b) al 31 % con el touchpad, que son 4,7 px; a ojo, texto y rótulo a 1024×600. **Plan aprobado 2026-12-26** (`plan-C2-dibujo.md`, D1 A, D2 B, D3 A). **Cerrada (2026-12-26):** la netbook pasa; G, con 2 aperturas de 3 por decisión de Bruno (`bench.md`). La netbook tenía la 0.1.10; tirador al 31 % con el touchpad, 4 de 5 (informa) | alto | sí |
| C3 | `0.1.11` con notas y docs. **2026-12-26:** README al día, versión 0.1.11 (WiX 0.1.11.0) y pendientes en `ideas.md`; el borrador `v0.1.11-alpha.1` queda (Bruno, A). Antes del push, `npm ci` y `npm test` en una copia limpia. Push, tag y publicación aparte, con autorización | alto | no |
| Publicada **2026-12-26** | **Fase Dibujo y documentación cerrada, 0.1.11 publicada; sigue exportar PDF (fase 7).** Los comandos los corrió Bruno a mano: A, push de main (`4af7eb2..c8e49b1`, `tests.yml` en verde); B, tag anotado `v0.1.11` sobre `c8e49b1` (`release.yml` en verde; `.msi`, `.deb` y `.AppImage`; no es prerelease); C, el `.msi` encima de la alpha.1 en la PC: una sola Bornera, 0.1.11.0, y pasa la lista entera (Bruno); D, publicada como Latest con el texto aprobado (copia en `bornera-exes/release-0.1.11.md`); el borrador `v0.1.11-alpha.1` queda | — | — |

## 4. Banco (fijado antes de medir)
- ABBA contra el commit anterior, misma sesión; piso ≤ 1 ms (lentos ±1). J-A: B15 y S1–S4 control; el resto, solo tope en A. En la PC, B1 2.º, B4 2.º y B11 máx. informan. Sin topes absolutos con GC.
- **C1 (D4 A, 2026-12-26):** contra B deciden B1, B2 y B4 (1.º), B5, B7, B10, B12, B13, B15 (frías), B16, S1–S4 y S12 (mediana de 5); el resto, solo tope en A. Las escenas son las mismas que en `cd8d6b6`. Detalle en `plan-C1-dibujo.md` §2.
- **Node:** S6n–W2 y X1–X4 sin regresión (mediana A ≤ B + máx(1 ms, 10 %)); en T61, también `abrir-node`.
- **Escena G:** 2000 símbolos + 3030 cables + 500 dibujos (250 líneas, 150 rectángulos, 100 textos) con marco y rótulo, y 3 hojas más con rótulo. Cada fila, con y sin dibujos, mismo exe y sesión; deciden las medianas:

| Fila | Con − sin dibujos | Además, netbook / PC |
|---|---|---|
| G1 cuadro hasta nítido, 31 % | ≤ máx(1 ms, 25 %) | ≤ 300 / 54,5 ms (como S1) |
| G2 elegir por clic | ≤ 1 ms | ≤ 5 / 1,7 ms (como S2) |
| G3 guardar y abrir | ≤ máx(1 ms, 15 %) | ≤ 1000 y 3000 / 1000 ms (F2, F3) |
| G4 netlist y entrar a Simular | ≤ 1 ms; netlist idéntica (test) | — |

- **R12:** quieto, con marco y dibujos, 0 cuadros y 0 turnos. JS estable: informa por tarea.

## 5. Formato (D-DD-7 C)
- Sube a 2 una sola vez, en T61. Se guarda con la versión más baja que alcanza: sin dibujos, con `plano` null y revisión vacía (cuentan como ausentes, aj. 2) sale en 1, como hoy, y abre en 0.1.10. Si no, sale en 2 y 0.1.10 se niega con aviso claro. Un archivo viejo abre sin diálogo.
- **Tests (aj. 2):** todo el corpus v1 se guarda byte por byte igual (el `.brn` en gzip, por su texto); un v2 sin dibujos, marco ni revisión vuelve a 1; el lector de 0.1.10 con los dos.

## 6. Decisiones (Bruno, 2026-12-19)
| # | Elegida | Descartada |
|---|---|---|
| D-DD-1 | A líneas, rectángulos, texto, rótulo | B cotas; C círculos y arcos |
| D-DD-2 | A rótulo fijo abajo a la derecha | B libre; C plantillas |
| D-DD-3 | A marco A4/A3 ahora | B fase 7 |
| D-DD-4 | A grilla entera | B medias |
| D-DD-5 | A debajo; en Simular no se eligen | B encima |
| D-DD-6 | A 3 tamaños; el doble clic lleva a Propiedades | B tamaño libre; C sin doble clic |
| D-DD-7 | C la versión más baja que alcanza | A todo a 2; B campo opcional |
| D-DD-8 | A tiempo del KT en la fase | B aparte |
| D-DD-9 | A `0.1.11` | B sin release |

## 7. Riesgos
Textos grandes que llenan el caché (G1); el rótulo de las hojas que no se ven; selección mezclada en un paso de deshacer (T63). 13 sesiones (con T65b). Push y publicar, con autorización.
