# Banco de dibujado

Resultados de `npm run bench`: tiempo de dibujado de las escenas de prueba con 100, 500 y 2000 símbolos al azar (siempre la misma semilla, así las corridas se pueden comparar). Se corre al final de cada fase, en esta PC y en la netbook.

## Cómo se mide

- Lienzo de 1366×768 (pantalla típica de netbook), dpr 1.
- El navegador es un Chrome, Chromium o Edge headless, que dibuja con el mismo código de la app (`src/render/capas.ts`). Sin GPU (`--disable-gpu`): rasterizado por software, más parecido a una netbook.
- Cada escenario es un **gesto** que se repite (más una repetición de calentamiento): los cuadros del gesto, uno cada 16,7 ms, y después la **cola**, los cuadros que la app sigue pidiendo sola hasta quedar nítida (mosaicos pendientes, o la espera de 150 ms después del zoom). El reloj es simulado: las esperas se saltan, no se duermen.
- Cada cuadro fuerza el rasterizado de la pantalla (`getImageData` de un píxel), así se mide el dibujo real y no solo el registro de las órdenes. Los mosaicos los rasteriza `Capas` al terminar cada uno (ver abajo).
- Columnas: mediana, p95 y máximo por cuadro; **Lentos** = cuadros de más de 16 ms (⚠ si hay alguno); **Por gesto** = suma de todos los cuadros del gesto, hasta quedar nítido.
- Escenarios:
  - *Rehacer al 100 %* y *Rehacer al 31 %*: con la vista quieta, se invalida la capa estática (contenido o colores nuevos). Al 31 % se dibujan textos y bornes (6,2 px por unidad): es el peor caso medido en la netbook.
  - *Encuadrar (F)*: salto del 100 % al encuadre de toda la escena.
  - *Zoom con la rueda*: ocho pasos de rueda seguidos, del 100 % al 30 %.
  - *Desplazar al 100 %*: ida y vuelta de a 6 px, sin salir de lo dibujado.
  - *Arrastre al 31 %*: 100 cuadros de 16 px (960 px/s), saliendo una y otra vez de lo dibujado.
- `npm run bench -- --comparar` mide además sin caché de textos y sin ninguna optimización.
- `npm run bench -- --escena-012` arma las escenas de 100, 500 y 2000 con los 5 símbolos de 0.1.2 (ver T15 en `docs/archivo/bench-historial.md`). Las comparaciones contra 0.1.2 usan esta opción.
- Al final, el banco mide la copia de recuperación con 2000 + 3030 cables (F1 de T23), con la misma medición que «Medir la copia (F1)». En Chrome es informativa: F1 se juzga en WebView2 (`tests/bench/f1-webview2.mjs`).
- **Escena oficial nueva desde `codosBanco` (2026-11-22).** La escena con cables (2000 + 3030) se tiende entera como W: 0 conexiones aparentes (antes 10 250) y ningún cable entra por el cuerpo (antes 1670). La usan B1–B14, B16, F1–F3 y S5, `npm run bench` (escenarios con cables), F1 de T23 y los `*-node.mjs`. **Un ABBA de un commit desde este contra uno anterior no compara la misma escena: se juzga con el criterio J-A** (`docs/plan-codosBanco.md`): B15 y S1–S4 con la regla de siempre (son el control); las filas con la escena, solo por su tope en A, y A − B informa.
- **Desde T48 (2026-12-07), la carga previa va igualada por defecto en `probar-webview2.mjs`.** La 1.ª corrida (la fría) corre el ítem de B en los dos exes, y antes de cada corrida se fuerza la GC (2× `HeapProfiler.collectGarbage` y 1 s de espera). Se informa el heap usado antes de cada corrida. Un ABBA igualado no se compara con las filas de antes de T48: para eso hace falta `--sin-igualar`, que repite lo de antes. Con el mismo ítem en A y en B solo agrega la GC. Las filas mantienen nombre y sentido (`docs/plan-T48.md`).
- **«Probar la escena G» solo vale después de la fría y la caliente de «Probar la fase Interfaz», en la misma apertura** (2026-12-26). Sola, o después de la fría nada más, cada cuadro sale mucho más caro, con y sin dibujos (C2 de Dibujo, abajo).
- **JS estable (desde el recorte, 2026-12-23): lo que baja al abrir la app**, sin comprimir, con `node tests/bench/js-estable.mjs`. Son 10 archivos: `entry/start`, `entry/app`, `nodes/0`, `nodes/1`, `nodes/2` (la ventana), el núcleo y editor, Svelte, el cliente de SvelteKit, `preload-helper` y `disclose-version`. Lo que baja con `import()` al usarlo («Probar», R12) no cuenta. **Las filas viejas dicen otra cosa:** «JS estable» de T61 a T69 es el build menos la escena G (o las diferencias), con otros trozos de desarrollo adentro; «JS de arranque ≈ 86 KB» (T55 a T59) son solo los 8 archivos chicos, sin `nodes/2` ni el núcleo; «JS de arranque 663 993» (T54) es lo mismo que acá se llama JS estable.

## C2 de Dibujo y documentación, netbook: 0.1.11-alpha.1 — 2026-12-26

**Criterio escrito antes de medir** (`docs/netbook-dibujo.md`, `docs/plan-C1-dibujo.md` §2 y §3): mediana de las 3 calientes ≤ tope, con el máx. admitido aparte (uno aislado se informa; dos, no pasa); B15, con las 3 frías; G, mediana de las 3 `g2`; R12 quieto en 0/0 y su control en más de 0. Informan S1, B10, P2, Y1–W2, el resto de las frías, «Soltar con todo seleccionado» y el tirador.

**Resultado: pasa, con una excepción decidida por Bruno: G se juzga con 2 aperturas, no con 3.** Solo la netbook (D2 B). El `.msi` del borrador `v0.1.11-alpha.1` (tag sobre `4af7eb2`); enchufada, «Mejor rendimiento», Defender activo, Edge 159. Textos en `bornera-exes\c2-dibujo\netbook` (fila 1 y la G que no vale) y `netbook-2` (lo demás y la G que vale).

Fila 1, en ms; por corrida, el valor que juzga el texto:

| # | Calientes 1 / 2 / 3 | Mediana | Tope (máx.) | Temporizadores |
|---|---|---:|---|---:|
| S6 | 85,2 / 96,8 / 79,7 | **85,2** | 300 (330) | 81,9 |
| S12 | 62,9 / 58,9 / 62,5 | **62,5** | 300 (330) | 58,6 |
| P1 | 1,7 / 1,7 / 1,5 | **1,7** | 50 (55) | 1,6 |
| S7 mediana / máx. | 0,5/0,8 · 0,6/0,7 · 0,5/0,8 | **0,5 / 0,8** | 5 / 16 | 0,5 / 0,7 |
| S8 | 31,1 / 35,2 / 32,4 | **32,4** | 50 (55) | 34,4 |
| S9 cuadro / gesto | 7,1/20,9 · 7,1/20,0 · 6,7/17,8 | **7,1 / 20,0** | 33 / 100 | 7,0 / 20,4 |
| S10 | 4,2 / 3,4 / 3,4 | **3,4** | 33 (36,3) | 3,4 |
| S11a / S11b | 191,7/114,4 · 207,6/113,6 · 183,0/116,2 | **191,7 / 114,4** | 1000 / 300 | 208,1 / 115,7 |
| S13 mediana (máx. informa) | 0,30 (1,5) / 0,30 (1,1) / 0,20 (1,0) | **0,30** | 5,5 | 0,20 |
| S14 | 1 / 1 / 1 | **1** | ≤ 1 | 1 |
| S1 (informa) | 100,7 / 108,2 / 99,3 | 100,7 | 300 | 98,0 |

- **S2–S5, F y B (menos B10) pasan.** B3 de la caliente 3 dio 2 cuadros lentos (máx. 30,2; las otras dos, 0): aislado, informa. B15, 0 lentos en las 3 frías. De las demás frías, B11 de la 2 no pasa (2 de 141 cuadros > 16,7 ms) e informa.
- **B10 informa:** calientes 112,9 / 114,7 / 112,2 (Temporizadores, 116,8 / 119,8 / 116,2); frías 134,0 / 115,2 / 116,1.
- **Y1–W2 informan:** 16,7 · 29,3 · 20,1 · 49,7 · 6,6 · 20,3; como en Temporizadores.

**Escena G, 2 aperturas (con / sin): pasan las 16 filas en las dos.** Un texto por apertura: `netbook-2\n1-g1.txt` y `n1-g2.txt`, que acá son la 1.ª y la 2.ª (Bruno), no las dos corridas de una. No consta si cada texto es de la 1.ª o la 2.ª G de su apertura.

| Fila | Apertura 1 | Apertura 2 | Diferencia ≤ |
|---|---|---|---|
| **G1** (tope 300) | 139,6 / 118,1 | 146,6 / 124,6 | 21,5 y 22,0 de 29,5 y 31,1 |
| G2 | 0,02 / 0,02 | 0,02 / 0,02 | 1 |
| G3a / G3b con dibujos | 88,4 / 143,0 | 97,3 / 150,6 | pasan; topes 1000 / 3000 |
| G4a · G4b | 8,8 / 9,1 · 19,0 / 19,3 | 10,3 / 10,5 · 21,6 / 22,3 | 1 |
| G5 · G6 · G7 | 3,4 / 3,2 · 3,5 / 3,3 · 3,5 / 3,1 | 3,3 / 3,1 · 3,5 / 3,3 · 3,5 / 3,0 | 1 |
| **G8** (la de menos margen) | 6,2 / 5,4 | 6,5 / 5,7 | 0,8 y 0,8 de 1 |
| G9a · G9b | 156,1 / 154,7 · 202,4 / 192,4 | 159,0 / 158,5 · 196,1 / 193,8 | 25 % |

Netlist idéntica en las dos.

- **La 1.ª medición de G no vale: mal protocolo, no la app.** Se corrió G sola, en 3 aperturas nuevas (indicación equivocada de Claude; la hoja pide la fría y la caliente antes). G1 dio 370,4 / 327,4 y no pasó en las 6; cada cuadro sumaba ~26 ms, con o sin dibujos.
- **Comprobado en la PC** con el exe de C1 (`g-sola-pc.txt`, `g-tras-caliente-pc.txt`): G1 40,3 y 56,9 sin nada antes, 42,1 y 37,9 después de la fría sola, y **24,7 después de la fría y la caliente** (C1: 25,3); G5, 9,3–9,6, 8,5–9,2 y 1,4. Supuesto: `getImageData` con el lienzo en GPU, como en las frías de la 3b.
- **La repetición, en el orden de la hoja,** es la única que permite el plan. Se hicieron 2 aperturas de 3; Bruno cerró con esas.

**R12 (`r12-netbook.json`): pasa.** 2 aperturas × 3 ventanas de 10 s: marco y dibujos (Editar y Simular), KT «5 s» (Editar, Simular y Pausa) y KT contando en Pausa, **0/0 en las 36**; los controles, 10 cuadros en cada una de las 12.

**A mano (Bruno):** pasa. El archivo guardado tiene marco, rótulo, recuadro y texto, y sus 7 componentes y 8 cables son iguales a los de `marcha-parada.brn`. Pasados en C3: antes de instalar estaba la 0.1.10, y el tirador al 31 % con el touchpad se agarró 4 de 5 veces (informa).

**Informan:**
- **1.ª apertura con versión nueva** (Windows encendido hacía 10 min): P2 **1403,3**; las 3 seguidas, mediana 1216,4. No se repitieron los 2223,8 de Temporizadores.
- **P2 del recorte del JS** (`abba`, 3 bloques): con el recorte 711,7, sin él 697,2; página a configuración, 600,4 y 574,3. **En la netbook no se ve mejora.**
- **«Soltar con todo seleccionado»:** 87,2 (comando 74,4 + primer cuadro 12,8; ≤ 200).

## C1 de Dibujo y documentación, PC: la fase entera contra la 0.1.10 — 2026-12-26

**Pasa todo a la 1.ª, sin repetir** (`docs/plan-C1-dibujo.md` §2, reglas fijadas antes). A `847d059`, B `cd8d6b6` (`src` de la 0.1.10); exes `0.1.10-c1a.0` y `0.1.10-c1b.0`, solo en el build. Edge 159, PC enchufada, plan Equilibrado. Textos en `bornera-exes\c1-dibujo`.

- **Apertura de prueba (D2 A):** B1 1.º caliente 49,5 y 47,7 ms; decide la 2.ª (< 56). Turbo en la medición: mediana 131 %.
- **`.brn` del repo en A y en B:** 15 de 15 iguales.
- **WebView2** (`juzgar-abba.mjs`, 6 calientes por exe): 21 números contra B y 47 por tope, todos pasan.

| Contra B (ms) | B | A | Límite | | Contra B (ms) | B | A | Límite |
|---|---:|---:|---:|---|---|---:|---:|---:|
| B1 1.º | 51,9 | 50,7 | 57,0 | | B15 frías | 6,6 | 6,0 | 7,6 |
| B2 1.º | 9,7 | 9,7 | 10,7 | | B16 | 9,5 | 9,1 | 10,5 |
| B4 1.º | 6,1 | 5,7 | 7,1 | | S1 | 20,4 | 20,3 | 22,4 |
| B5 1.º / 2.º | 1,8 / 2,5 | 1,7 / 2,4 | 2,8 / 3,5 | | S2 | 0,2 / 0,3 | 0,2 / 0,4 | 1,2 / 1,3 |
| B7 | 0,9 | 0,9 | 1,9 | | **S3** | **3,1** | **2,8** | 4,1 |
| B10 | 22,5 | 22,5 | 24,8 | | S4 cuadro / gesto | 2,1 / 2,4 | 2,0 / 2,2 | 3,1 / 3,4 |
| B12 | 1,4 | 1,2 | 2,4 | | **S12, mediana de 5** | **12,9** | **12,7** | 14,1 |

- **Por tope, en A:** S5 46,7 · S6 25,9 · S8 9,4 · S9 3,4 / 3,6 · S10 1,6 · S11a 56,0 · S11b 25,0 · S12 13,2 (máx. 14,5; tope 54,5) y ≤ 1,5 × S6 · F1 2,9. P2 informa: 132,3 (B 128,0).
- **S3:** la suba de T62 (0,7 y 0,9) no sigue.
- **B15 caliente sin G antes:** decide, las 6 aperturas de A con B1 < 56. Mediana 6,8 ≤ 7,5; 2 de las 6 dieron 9,9.
- **Una apertura lenta:** la 1.ª de B dio B1 71,6 (las otras, 45,9 a 52,9). Favorece a A; sin ella el juicio también pasa (B1 51,0 · S12 12,8 · S3 2,9).
- **Escena G (con / sin):** G1 25,3 / 22,2 · G3a 29,3 / 31,7 · G3b 51,6 / 52,6 · G4a 3,7 / 3,6 · G4b 6,4 / 6,7 · G5 1,3 / 1,2 · G6 0,4 / 0,4 · G7 0,4 / 0,3 · G8 1,4 / 1,1 · **G9a 25,8 / 25,4 · G9b 31,6 / 31,5**; G2, 0,01. Netlist idéntica.
- **Node (B / A):** S6n 5,9 / 5,7 · S8n 8,2 / 8,2 · Y1 8,6 / 9,2 · Y2 8,8 / 8,9 · Z1 11,7 / 11,7 · Z2 15,5 / 16,0 · W1 3,3 / 3,5 · W2 6,1 / 6,1 · X1 5,5 / 5,6 · X2 10,0 / 10,0 · X3 3,0 / 3,0 · X4 12,5 / 12,5. Pasan.
- **Banco (`bench-abba.mjs`, 8 + 8):** las 34 filas pasan, sin lentos. «Soltar con todo seleccionado»: por gesto 35,4 → 33,3; por cuadro informa, 8,2 → 7,5.
- **R12 en WebView2 (`r12-quieto.mjs`, 2 aperturas × 3 ventanas de 10 s):** con marco y dibujos (Editar y Simular), KT «5 s» (Editar, Simular y Pausa) y KT contando en Pausa: **0 cuadros y 0 turnos en las 36 ventanas**. El control, KT contando: 10 cuadros en cada una de las 12.
- **JS estable** contra `a8af81e` (informa): 655 922 → 663 434 bytes (+7512; gzip +1636).

**Queda para C2:** la netbook entera.

## S12 en T68: cerrada sin medir — 2026-12-23

**Sin evidencia de regresión: la vuelta típica y las frías dan igual; la frecuencia de los picos queda sin probar** (`docs/plan-S12.md`; decisión de Bruno, con lo guardado en `bornera-exes`). En la tanda 2 de T68, S12 **no pasa** la no regresión (B 13,2 · A 16,8, límite 14,5) y se cierra como **«no pasa, ruido con dato»**. Ningún resultado juzgado cambia.

**Dato principal:** el control de 8 del banco, con el código posterior a T68 y la PC rápida, da 12,9 y 13,0, como la base en T68 (12,9 y 13,2).

| Tanda (ms) | Exe | Mediana de las calientes | Calientes | Típica (mediana de 5) | Fría |
|---|---|---:|---|---:|---:|
| **Banco, control de 8** | `7d24638` | **12,9** | 12,9 · 12,9 · 12,9 · 15,7 | 12,7 | 13,6 |
| | banco | **13,0** | 13,0 · 12,6 · 13,0 · 13,5 | 12,5 | 13,8 |
| T68, 1 | base `93949b2` | 12,9 | 16,5 · 12,8 · 12,9 · 15,9 · 12,8 · 13,0 | 12,7 | 13,6 |
| | T68 | 12,8 | 12,8 · 12,7 · 16,4 · 12,7 · 12,7 · 12,8 | 12,5 | 13,6 |
| T68, 2 | base `93949b2` | 13,2 | 18,5 · 13,2 · 13,2 · 13,0 · 12,7 · 19,2 | 12,7 | 20,2 |
| | T68 | 16,8 | 18,4 · 20,1 · 15,6 · 17,7 · 15,9 · 13,2 | 12,8 | 20,0 |

- **Picos (> 15 ms):** la comparación directa es solo la de las dos tandas de T68: 4 de 12 en la base y 6 de 12 en T68, que no alcanza para distinguirlos. El 15 de 30 de T68 suma tres tandas de T69 (9 de 18) donde la base no corrió: no se compara con 4 de 12.
- **Ruido:** el exe del banco contra sí mismo se separó 3,4 y 4,6 ms en S12 (PC lenta). Sorteando las calientes de T68 y T69, la regla de no regresión falla con el mismo código cerca de 1 de cada 4 veces (estimación).
- **Sin correr:** nada nuevo; tampoco tests ni humo, porque solo cambian documentos.

## Tarea del banco: que un «no pasa» signifique algo — 2026-12-23

**Qué cambió** (`docs/plan-banco.md`, reglas escritas antes de medir):
- **G1–G9** ya no van en «Probar la fase Interfaz»: son «Probar la escena G», que `probar-webview2.mjs` corre dos veces después de la última caliente de A (decide la 2.ª).
- **B15** la deciden las 6 frías (máx. de A ≤ B + máx(1 ms, 10 %), lentos ±1); las calientes informan.
- **`npm run bench`** se juzga con `bench-abba.mjs`: 8 corridas por árbol, por gesto, 34 filas con 500 y 2000. Las 7 de 100 informan, y «Soltar con todo» sale también por cuadro, que informa.
- **`Mediana` de `p2-arranque.ps1`** promedia los dos del medio con n par.

**Desde acá no se comparan con lo anterior:** las calientes de los exes con G adentro (T62 a la tarea del límite de la grilla), G1–G9 y los veredictos del banco con 4 corridas. Las frías de B, F y S sí. Ningún resultado juzgado cambia. En C1, `cd8d6b6` no trae G: A y B corren lo mismo hasta la última caliente, y G va solo en A.

**Prueba** (PC enchufada, «Equilibrado»; textos y crudos en `bornera-exes\banco`):

| Parte | Resultado |
|---|---|
| AA del ABBA, un exe contra sí mismo | **pasa**, 66 números, 2 de 2 veces |
| AA del banco, 8 + 8 | **pasa**, 34 filas |
| Demora de 2 ms por cuadro de F | **la ve**: B15 (frías) B 8,25 · A 10,20 · límite 9,25; no falla nada más |
| Demora de 4 ms al empezar a arrastrar en contornos | **la ve**: 500, B 17,42 · A 21,52 · límite 19,16; 2000, B 17,43 · A 21,95 · límite 19,18; no falla nada más |
| B15 caliente ya sin G9 antes (≤ 7,5 ms, solo aperturas con B1 1.º < 56 ms) | **sin dato**, las dos veces: contó 1 apertura de 12 |

- **Por qué «sin dato»:** la PC anduvo lenta (turbo, mediana 99 % en los dos AA; en T69, 133 %), con B1 en 66–72 ms salvo en la 1.ª apertura. Esas dos primeras dieron B15 caliente 6,6 y 6,2; las lentas, 8,8 a 12,3. Los mismos exes en Edge headless (banco) corrieron a 134 %: por qué WebView2 baja el turbo no se investigó.
- **¿B1 lento es de la PC o del cambio?** El AA no lo ve, porque compara el exe contra sí mismo. Dos controles contra `7d24638`, B1 1.º caliente, límite viejo + 10 %:

| Control | Orden (V viejo, N nuevo) | B1 1.º caliente, ms | V | N | Límite | |
|---|---|---|---:|---:|---:|---|
| 1, promedio de 2 | V N N V | 50,6 · 75,4 · 72,4 · 56,5 | 53,6 | 73,9 | 58,9 | **no pasa** |
| 2, mediana de 4, con 60 s de pausa | V N N V N V V N | 48,5 · 47,1 · 52,7 · 46,5 · 47,7 · 48,0 · 49,6 · 48,3 | 48,3 | 48,0 | 53,1 | **pasa** |

  Decide el 2, con la regla escrita antes: **el cambio no es la causa**. Ninguna de las 8 fue lenta (≥ 56 ms); turbo 122 a 131 % en la corrida caliente. En el 1, las dos del nuevo quedaron juntas en el medio y la PC cambió de ritmo dentro de la 2.ª apertura (B1 en frío 50,7, en caliente 75,4). Qué frena a la PC no se sabe. Lo mismo pasó esa mañana en la tarea del límite de la grilla: B1 en 69 a 72 ms con los dos exes. En el 2, B15 caliente (informa): nuevo 6,3 a 7,1; viejo, con G9 adentro, 6,4 a 9,1.
- **Lo que sí está comprobado de G9:** ya no corre antes de ninguna fila (test del orden, y los textos de las dos corridas). Que B15 en caliente quede en ≈ 6 ms con la PC rápida se apoya en esas 2 aperturas y en el diagnóstico de T69 sin G9 (6,3), no en la prueba.
- **Lo guardado, con el juicio nuevo:** B15 en 17 ABBA, de 2 «no pasa» a 0. Banco, uniendo las dos tandas de T65b, T66, T68 y T69 en 8 corridas: 0 de 4 fallan. Con 4 corridas fallaban 12 filas en 12 tandas, repartidas en 11 escenarios; solo se repite «Arrastrar 40 en contornos» con 500 (T66 y T69), y 5 son de una misma tanda de T66.
- **P2, P2b, E4 y C2 recalculados:** ninguna conclusión cambia (P2b: 3,50 → 3,29 veces con pocos núcleos; E1 −104,8 → −90,2 ms; E2 −59,4 → −55,1 ms; E4 111,4 y 62,4). T59 en la netbook, ver su nota.
- **JS estable:** 663 155 → 663 434 bytes (+279; gzip +27), 10 archivos.

## Límite de la grilla para símbolos y cables — 2026-12-23

**Criterio escrito antes de medir** (`docs/plan-limite-grilla.md` §5): ABBA en WebView2 contra `1cb3a20`, `--interfaz --base-interfaz`, igualado, 3 bloques; deciden B1, B2, B4, B5, B7, B10, B12, B13, B15, B16 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %), lentos ±1; el resto, tope en A. `npm run bench`, abbaabba, misma regla: deciden arrastrar, soltar, girar, reconectar, cable en curso y previa de pegar con 500 y 2000; las de 100 informan. Si falla, se repite todo una vez.

**Resultado: pasa todo a la primera** (08:04–08:28), una fila justo en el borde. Solo PC (enchufada, «Equilibrado»; turbo, mediana 99 %, así que los ms no se comparan con los del recorte). Exes `0.1.10-lima.0` y `0.1.10-limb.0` (solo en el build), textos y crudos en `bornera-exes\limite-grilla`.

| Mediana, ms | B (`1cb3a20`) | A (límite) | Límite |
|---|---:|---:|---:|
| B1 1.º | 69,0 | 71,7 | 75,9 |
| B10 | 33,3 | 33,3 | 36,6 |
| B15 máx. | 8,9 | 9,0 | 9,9 |
| B16 por gesto | 12,1 | 11,9 | 13,3 |
| S1 | 28,3 | 28,3 | 31,1 |
| S4 cuadro / gesto | 2,3 / 2,6 | 2,2 / 2,5 | 3,3 / 3,6 |
| S6 | 34,5 | 36,7 | 38,0 |
| Banco: arrastrar todo, con cables | 2,60 | 2,60 | 3,60 |
| Banco: arrastrar 40 cableados | 1,30 | 1,30 | 2,30 |
| Banco: girar todo | 10,35 | 10,40 | 11,39 |
| Banco: soltar con todo | 7,00 | 8,00 | 8,00 |

- **«Soltar con todo seleccionado» pasa sin margen.** Las corridas se pisan (A 6,5 a 10,1; B 6,5 a 10,0), pero una parte puede ser real: armar la caja del grupo con 2000 símbolos y 3000 cables lleva ≈ 1 ms (Vitest, ya caliente), y se hace una vez al empezar a arrastrar y otra al soltar. En el medio, cada cuadro cuesta 0,004 ms. En la netbook, sin medir: mirarlo en C1.
- **JS estable: 663 193 bytes, +3293** (gzip 214 155, +1169), sobre el aviso de 1,5 KB. Más de la mitad es `limite.ts` (2,7 KB solo); el resto, los rechazos en los comandos, el ruteo y el editor. La fase queda en +7271 contra `a8af81e`. «Aparte» no cambia de cantidad de archivos.
- **No corrido, según el plan:** `simular-node` (el motor no se toca).

## Recorte del JS estable: «Probar» a un trozo aparte — 2026-12-23

**Criterio escrito antes de medir** (`docs/plan-recorte-js.md` §4 y §5): frenos, más de 10 archivos en el arranque o menos de 40 KB de ahorro. ABBA en WebView2 contra `56122c4`, `--interfaz --base-interfaz`, igualado, 3 bloques: B1–B16 ≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón; F, P1, S1–S14 y G1–G9, su tope y mediana A ≤ B + máx(1 ms, 10 %); informan P2, B1 2.º, B4 2.º y B11 máx. Si falla, se repite todo una vez y decide esa.

**Resultado: pasa todo a la primera** (07:05–07:22). Solo PC (enchufada, «Equilibrado», ningún proceso ajeno sobre el 10 % de un núcleo al empezar; turbo, mediana 131 %). Exes `0.1.10-reca.0` y `0.1.10-recb.0` (solo en el build), textos y crudos en `bornera-exes\recorte-js`; los dos exes quedan ahí para medir P2 en la netbook en C1.

| Bytes (gzip) | `a8af81e` | `56122c4` | Recorte |
|---|---:|---:|---:|
| Núcleo y editor | 309 171 | 344 885 | 393 365 |
| `nodes/2` (ventana) | 260 065 | 276 731 | 179 849 |
| Los otros 8 | 86 686 | 86 690 | 86 686 |
| **JS estable, 10 archivos** | **655 922** (212 513) | **708 306** (228 919) | **659 900** (212 986) |
| Aparte, 6 archivos | 39 450 (13 791) | 53 301 (19 413) | 102 657 (35 111) |

- **Ahorro: 48 406 bytes** (gzip 15 933). **La fase Dibujo y documentación queda en +3978 bytes** (gzip +473) contra `a8af81e`.
- **El núcleo crece y la ventana baja más que el ahorro** porque lo que «Probar» comparte con la ventana (lector, archivos, configuración, miniaturas, copias; 18 módulos) pasa de `nodes/2` al archivo del núcleo. Solo cambia de archivo; el único con código tocado es `miniaturas.ts` (el enganche de P1).
- **El trozo de «Probar»:** 74 528 bytes, con el banco adentro. Baja entero antes del calentamiento (humo `recorte-js.mjs`). Con el banco en su propio trozo, el arranque pasaba a 12 archivos.
- **`modulepreload` de `index.html`:** los mismos 7, en el mismo orden; cambian los nombres.
- **Textos de «Copiar»:** en las 24 corridas, las mismas filas en el mismo orden, con igual escenario, medida y tope; las notas, iguales salvo los números.

| Mediana, ms | B (`56122c4`) | A (recorte) | Límite |
|---|---:|---:|---:|
| B1 1.º | 50,5 | 50,5 | 55,6 |
| B10 | 22,3 | 22,6 | 24,5 |
| B15 máx. | 9,2 | 8,9 | 10,2 |
| B16 por gesto | 9,6 | 9,3 | 10,6 |
| S1 | 19,6 | 19,7 | 21,6 |
| S6 | 26,1 | 25,2 | 28,7 |
| S9 cuadro | 3,4 | 3,8 | 4,4 |
| S11a / S11b | 57,3 / 24,8 | 57,9 / 25,3 | 63,1 / 27,2 |
| S12 | 16,6 | 13,3 | 18,3 |

- **Escena G en A:** pasan G1 a G9; netlist idéntica.
- **P2 (informa): en la PC no se ve mejora.** A 144,5, B 134,3. La diferencia sale de las primeras aperturas (A abrió primero: 198,6); en las 3 últimas, A 131,8–133,1 y B 132,4–133,5. La netbook, en C1.
- **No corridos, según el plan:** `simular-node` y R12 en WebView2 (motor y reposo no cambian). Tampoco `npm run bench`: el dibujo no cambia.

## Tiempo del KT en el lienzo (Dibujo y documentación, T69) — 2026-12-22

**Criterio escrito antes de medir** (`docs/plan-T69.md` §4): ABBA en WebView2 contra `2e60f9a` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques, J-A: deciden B15 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. B1 2.º, B4 2.º y B11 máx. solo informan. G9, nueva: la escena X (200 KT) al 31 % hasta nítido, con − sin tiempo ≤ máx(1 ms, 25 %), al rehacer la vista (G9a) y en la primera visita (G9b). `npm run bench` y `simular-node`, misma regla. Si algo falla, se repite todo una vez y decide esa.

**Resultado: pasa, salvo B15 máx. (causa conocida: la carga previa de G9) y 5 filas del banco (no pasa, ruido con dato)**; las dos cosas, aceptadas así por Bruno (2026-12-22). Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t69a.0` y `0.1.10-t69b.0` (solo en el build), textos y crudos en `bornera-exes\t69`. Decide la corrida 2: 15:27–15:48; la 1, 15:04–15:25.

- **Turbo de la corrida 2:** 146 % con la carga corta; en WebView2, mediana 132 % y peor mediana de 30 s 129 %; en el banco, 140 % y 133 %. Ninguna ventana con carga bajo 115 %. Ningún proceso ajeno llegó al 4 % de un núcleo.

| Mediana, ms (corrida 2) | B (`2e60f9a`) | A (T69) | Límite |
|---|---:|---:|---:|
| B1 1.º | 49,4 | 49,8 | 54,3 |
| B2 1.º / 2.º | 12,2 / 12,9 | 11,8 / 12,9 | 13,4 / 14,2 |
| B4 1.º | 6,0 | 6,2 | 7,0 |
| B5 1.º / 2.º | 1,7 / 2,5 | 1,8 / 2,4 | 2,7 / 3,5 |
| B7 | 1,0 | 0,9 | 2,0 |
| B10 | 22,4 | 22,6 | 24,6 |
| B12 | 1,2 | 1,2 | 2,2 |
| **B15 máx.** | 6,3 | **9,6** | 7,3 |
| B16 por gesto | 9,1 | 9,2 | 10,1 |
| S1 | 20,4 | 20,5 | 22,5 |
| S2 mediana / máx. | 0,3 / 0,5 | 0,2 / 0,4 | 1,3 / 1,5 |
| S3 | 4,5 | 3,2 | 5,5 |
| S4 cuadro / gesto | 2,2 / 2,5 | 1,9 / 2,3 | 3,2 / 3,5 |

- **G9, con / sin tiempo (corridas 1 y 2): pasa.** G9a 26,5 / 26,0 y 26,7 / 25,7 (+1,0, límite 6,4); G9b 32,3 / 31,7 y 31,9 / 31,9 (+0,1, límite 8,0). A la vista de X la tocan 48 de los 200 KT. Con los 200 a la vista y sin cables (informa, corrida 2): 10,2 / 9,7 y 12,3 / 11,9.
- **Los 200 KT de X empiezan a contar juntos (informa):** cuadro más largo, 5,9 ms; es el que puede pasar del presupuesto, porque el mosaico que tapa una cuenta no espera.
- **B15 máx. (encuadrar con F, 500): no pasa, causa conocida, la carga previa de G9**, como B1 2.º en C1. G9 solo existe en A y corre antes de la corrida caliente. Con un tercer exe, T69 sin las filas G9 (`bornera-t69-c-sin-g9.exe`, solo diagnóstico, no decide), da como la base. La escena de B15 tiene 0 KT. Por qué G9 lo lleva al grupo de ≈ 9 ms no se investigó (`docs/ideas.md`).

| B15 máx., ms | B frías / calientes | A frías / calientes | Límite |
|---|---:|---:|---:|
| Corrida 1 | 6,3 / 6,4 | 5,8 / **9,5** | 7,4 |
| Corrida 2 (decide) | 6,4 / 6,3 | 6,1 / **9,6** | 7,3 |
| T69 sin G9 (diagnóstico) | 5,7 / 6,6 | 6,0 / 6,3 | 7,6 |

- **`npm run bench`** (a b b a a b b a, mediana de 4 por exe): **5 filas no pasan en la corrida 2, ruido con dato** (Bruno). En la corrida 1 pasan todas. El exe sin G9 no corrió el banco.

| Por gesto, ms (B / A / límite) | Corrida 1 | Corrida 2 (decide) | Con 2000, corrida 1 | Con 2000, corrida 2 |
|---|---:|---:|---:|---:|
| Arrastre al 31 %, 100 | 31,07 / 32,88 / 34,18 | 31,50 / **38,00** / 34,65 | 34,50 / 33,85 / 37,95 | 35,45 / 34,55 / 38,99 |
| Seleccionar al 31 %, 100 | 9,55 / 8,73 / 10,55 | 9,02 / **10,12** / 10,02 | 13,12 / 12,63 / 14,43 | 12,67 / 12,92 / 13,93 |
| Mover 1 al 31 %, 100 | 12,82 / 12,57 / 14,10 | 13,25 / **14,95** / 14,57 | 9,67 / 9,07 / 10,67 | 9,20 / 9,40 / 10,20 |
| Mover todo al 31 %, 100 | 25,48 / 23,90 / 28,03 | 26,35 / **32,68** / 28,98 | 71,03 / 70,85 / 78,14 | 71,73 / 71,08 / 78,91 |
| Arrastrar 40 en contornos al 58 %, 500 | 17,68 / 17,92 / 19,45 | 17,12 / **19,58** / 18,83 | 17,55 / 17,68 / 19,30 | 18,75 / 18,27 / 20,63 |

  Por qué se toma como ruido: con 2000, donde un costo por símbolo se vería más, las cinco pasan en las dos corridas. El control (base contra base, 16:03) no marca ninguna fila, pero con el mismo código «Mover 1» con 100 va de 10,2 a 21,0 ms y «Mover todo», de 24,0 a 32,9. En contra: las cinco suben del lado de A y cuatro son con 100. No está probado.
- **S12** (informa su no regresión): corrida 1, B 16,0 · A 18,0, límite 17,6, no da; corrida 2, B 16,8 · A 15,5, da. Pasa por tope. Sigue pendiente medirla sola antes de C1 (cerrada sin medir el 2026-12-23, arriba).
- **`simular-node`: pasan los 16** en las dos corridas. Escena G1–G8 en A: pasa; netlist idéntica.
- **R12 con KT:** 0 cuadros y sin turno en 1 s, en Editar, en reposo y en Pausa contando (humo `t69-tiempo.mjs`, Edge headless; en WebView2 no se midió).
- **JS:** 761 614 bytes contra 757 854 (+3760; gzip +1414). Estable +1286; las filas G9, 2474 más en el trozo de la escena G, que solo baja al medir. Bajo el aviso de +1,5 KB; se habían estimado 0,7 a 1,1.

## Marco, rótulo y resaltado a rayas (Dibujo y documentación, T68) — 2026-12-22

**Criterio escrito antes de medir** (`docs/plan-T68.md` §6): ABBA en WebView2 contra `93949b2` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques, J-A: deciden B15 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. B1 2.º, B4 2.º y B11 máx. solo informan. G1 (repetida, L1 de T62; el rótulo cae ahora en la vista): con − sin ≤ máx(1 ms, 25 %) y ≤ 54,5 ms. G8, nueva: un cuadro con los 500 dibujos elegidos, con rayas − todo continuo ≤ 1 ms. `npm run bench` y `simular-node`, misma regla. Si algo falla, se repite todo una vez y decide esa.

**Resultado: pasa, salvo 1 fila del banco: «Seleccionar al 31 %, 100» no pasa, ruido con dato** (aceptado así por Bruno, 2026-12-22; ver abajo). Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t68a.0` y `0.1.10-t68b.0` (solo en el build), textos y crudos en `bornera-exes\t68`. Decide la corrida 2: 11:51–12:10.

- **Corrida 1** (11:32–11:51): pasan el ABBA y `simular-node`; del banco no pasan 2 filas, «Mover 1 al 31 %» por gesto con 100 (13,97, límite 13,40 ms) y con 2000 (10,58, límite 10,10). Por la regla, se repitió todo.
- **Turbo de la corrida 2:** 145 % con la carga corta; en WebView2, mediana 132 % y peor mediana de 30 s 128 %; en el banco, 140 % y 134 %. Ninguna ventana con carga bajo 115 %. Ningún proceso ajeno llegó al 4 % de un núcleo.

| Mediana, ms | B (`93949b2`) | A (T68) | Límite |
|---|---:|---:|---:|
| B1 1.º | 48,2 | 50,5 | 53,0 |
| B2 1.º / 2.º | 11,3 / 12,7 | 11,4 / 13,2 | 12,4 / 14,0 |
| B4 1.º | 6,3 | 6,3 | 7,3 |
| B5 1.º / 2.º | 1,8 / 2,6 | 1,7 / 2,4 | 2,8 / 3,6 |
| B7 | 0,9 | 1,0 | 1,9 |
| B10 | 22,9 | 22,1 | 25,2 |
| B12 | 1,2 | 1,2 | 2,2 |
| B15 máx. | 7,0 | 6,2 | 8,0 |
| B16 por gesto | 9,1 | 9,3 | 10,1 |
| S1 | 20,6 | 21,2 | 22,6 |
| S2 mediana / máx. | 0,3 / 0,5 | 0,3 / 0,4 | 1,3 / 1,5 |
| S3 | 4,8 | 4,8 | 5,8 |
| S4 cuadro / gesto | 2,1 / 2,4 | 2,2 / 2,5 | 3,1 / 3,4 |

Las filas B que no deciden por J-A también quedan dentro del límite.

- **Escena G en A (con / sin dibujos ni marco):** **G1 25,6 / 22,6, diferencia 3,1 ≤ 5,6: pasa** · G2 0,0 / 0,0 · G3a 30,9 / 30,3 · G3b 51,7 / 52,1 · G4a 3,9 / 3,6 · G4b 6,2 / 6,8 · **G8 1,4 / 1,1: pasa**; netlist idéntica. El marco y el rótulo solos (informa): entre −0,4 y +0,9 ms sobre ≈ 22.
- **S12** pasa por tope (16,8 ≤ 54,5), que es lo que decide por J-A. **Su no regresión, que informa, no dio en la corrida 2: B 13,2 · A 16,8 (+3,6 ms), límite 14,5; causa sin encontrar**, a medir sola antes de C1 (cerrada sin medir el 2026-12-23: «no pasa, ruido con dato», arriba). En la corrida 1, B 12,9 · A 12,8. Lo que se sabe, sin medir de nuevo:
  - Cada valor es la vuelta más larga de 5. Con la mediana de las 5 no hay diferencia: B 12,7 · A 12,8 (corrida 1: 12,7 / 12,5). En la corrida 2 pasaron de 15 ms 5 de las 6 calientes de A y 2 de las 6 de B; las frías, B 20,2 · A 20,0.
  - Partes en las 5 largas de A: el cuadro sube de ≈ 8,1 a 9,2–10,6 ms en todas, y en 3 también la netlist (de ≈ 3,4 a 5,7–6,2) y el inicio (de ≈ 1,1 a 2,0–2,6), que son de `src/core/sim`, sin cambios en T68. Las 2 largas de B tienen el mismo reparto (cuadro 9,6 y 10,2; netlist 6,0 y 5,1).
  - Leído el diff: de T68, al entrar corre una pregunta por mosaico (`escenaEditable.ts:1196`, que sin marco vuelve en `:763`). `reflejarPlano` corre al armar el editor, antes de medir.
  - S6 (máx.), B / A: 17,2 / 18,7 y 25,5 / 25,6. S11a: 50,8 / 49,8 y 58,7 / 57,3. S11b: 24,8 / 24,4 y 26,0 / 25,8.
- **`simular-node`: pasan los 16.**
- **`npm run bench`** (a b b a a b b a, mediana de 4 por exe): **«Seleccionar al 31 %, 100» por gesto: no pasa, ruido con dato** (decisión de Bruno, 2026-12-22). El resto de las que deciden pasa; las 2 de «Mover 1» que fallaron en la corrida 1, también.

| «Seleccionar al 31 %», por gesto, ms (B / A / límite) | 100 | 500 | 2000 |
|---|---:|---:|---:|
| Corrida 1 | 8,67 / 9,15 / 9,67 | 12,28 / 11,95 / 13,51 | 12,83 / 12,85 / 14,12 |
| Corrida 2 (decide) | 8,12 / **9,77** / 9,12 | 12,35 / 11,95 / 13,59 | 12,88 / 12,85 / 14,17 |
| Control, base contra base | 9,23 / 9,87 / 10,23 | 12,43 / 13,12 / 13,68 | 12,92 / 12,87 / 14,21 |

  Por qué es ruido: con 500 y 2000 no sube en ninguna corrida, y en el control (mismo código, 12:10) la fila de 100 va de 8,5 a 11,2 ms entre corridas; las de A en la corrida 2, de 8,2 a 10,6. El control no marca ninguna fila.
- **R12 con marco:** 0 cuadros y 0 turnos en 3 s (humo `t68-marco.mjs`, Edge headless; en WebView2 no se midió).
- **JS:** 757 850 bytes contra 749 941 (+7909; gzip +2906). Estable +6852; la escena G, 1057 más en su trozo, que solo baja al medir. Pasa los 5,5 KB aceptados; reparto en `docs/ideas.md`.

## Herramienta Texto (Dibujo y documentación, T66) — 2026-12-21

**Criterio escrito antes de medir** (`docs/plan-T66.md` §6): G7, la previa al escribir, mediana con − sin ≤ 1 ms. ABBA en WebView2 contra `82681e8` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4, G1 y G2 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. `npm run bench` (Seleccionar, Arrastrar, Soltar) y `simular-node` (S6n–X4), misma regla. Si algo falla, se repite una vez y decide esa.

**Resultado: pasa, salvo 1 fila del banco que Bruno aceptó como ruido con dato** (ver abajo). Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t66a.0` y `0.1.10-t66b.0` (solo en el build), textos y crudos en `bornera-exes\t66`. Decide la corrida 3: 20:51–21:09.

- **Corrida 1:** cortada al empezar, sin medir (el banco estaba ocupado).
- **Corrida 2, no cuenta el ABBA:** la app de Claude llegó a 10,8 % de un núcleo en una muestra de 30 s, y la regla corta en 10 %. Daba todo «pasa». Su banco cuenta como la 1.ª vez.
- **Turbo de la corrida 3** (`% Processor Performance`, cada 5 s): 135 % con la carga corta de antes; en WebView2, mediana 128 % y peor mediana de 30 s 125 %; en Node y el banco, 133 % y 129 %. Ninguna ventana con carga bajo 115 %.
- **Procesos ajenos:** durante la medición, ninguno sobre el 10 % de un núcleo (Claude, hasta 8,2 %; tuvo 14,6 % en la carga corta de antes, que no se mide). Las aperturas tardaron 64–66 s.

| Mediana, ms | B (`82681e8`) | A (T66) | Límite |
|---|---:|---:|---:|
| B1 1.º | 47,1 | 47,2 | 51,8 |
| B2 1.º / 2.º | 10,9 / 12,1 | 10,7 / 11,2 | 12,0 / 13,3 |
| B4 1.º | 6,0 | 6,2 | 7,0 |
| B5 1.º / 2.º | 1,8 / 2,0 | 1,8 / 2,0 | 2,8 / 3,0 |
| B7 | 0,9 | 0,9 | 1,9 |
| B10 | 21,8 | 22,1 | 24,0 |
| B12 | 1,2 | 1,2 | 2,2 |
| B15 máx. | 6,3 | 6,3 | 7,3 |
| B16 por gesto | 9,3 | 9,3 | 10,3 |
| S1 | 17,9 | 17,9 | 19,6 |
| S2 mediana / máx. | 0,3 / 0,4 | 0,2 / 0,4 | 1,3 / 1,4 |
| S3 | 3,8 | 3,5 | 4,8 |
| S4 cuadro / gesto | 2,0 / 2,3 | 2,2 / 2,4 | 3,0 / 3,3 |
| G1 con dibujos | 24,6 | 24,3 | 27,0 |
| G2a / G2b / G2c | 0,01 | 0,01 | 1,0 |

- **G7, nueva** (escena G al 31 %, una tecla y su cuadro, con un texto de 200 caracteres y 10 líneas en edición y sin él): 0,6 / 0,5 ms. Pasa.
- Resto en A: S5–S14, P1 y P2 pasan por tope y sin regresión; escena G (con / sin): G1 24,3 / 22,0 · G3a 27,7 / 26,6 · G3b 52,1 / 49,8 · G4a 3,8 / 3,5 · G4b 5,8 / 5,9 · G5 0,9 / 0,8 y 0,8 / 0,8 · G6 0,5 / 0,5; netlist idéntica.
- **`simular-node`: pasan los 16** (A/B, ms): S6n 6,20/6,05 · S8n 8,24/8,32 · Y1 9,39/9,30 · Y2 8,99/8,75 · Z1 11,72/11,65 · Z2 15,59/15,79 · W1 3,38/3,46 · W2 6,10/6,03 · X1 5,68/5,84 · X2 9,93/10,09 · X3 3,07/3,06 · X4 12,49/12,59 · FF1–FF4 pasan.
- **`npm run bench`** (a b b a a b b a, mediana de 4 por exe; 60 filas deciden). En la 1.ª (corrida 2) fallaron 6. En la que decide pasan todas menos una: **«Arrastre al 31 %, 100» por gesto, B 31,1 · A 34,6 · límite 34,2 ms: no pasa, ruido con dato** (decisión de Bruno, 2026-12-21, igual que en T65b). También había fallado en la 1.ª (41,8 / 51,7).
  Por qué es ruido: no pasa por código de T66; el gesto solo mueve la cámara, sin capa dinámica ni editor, y `src/render` y `src/core` son iguales en A y en B. **Control B contra B** (mismo código, mismo orden, 21:09): marca 2 filas que deciden fuera de la regla («Arrastrar 40 en contornos, 100» y «Mover 1, 500»), y la fila en cuestión va de 29,3 a 42,6 ms entre corridas.
- **JS:** 744 961 bytes contra 733 923 (+11 038; gzip +3089). Estable +10 149 (el trozo del editor +5687, el de la ventana +4459; reparto por archivo en `docs/ideas.md`, «Recortar el JS estable»); G7, 889 más en el trozo de la escena G, que solo baja al medir. Pasa el aviso de +1,5 KB, que es solo aviso; se habían estimado 3 KB.

## Estirar líneas y rectángulos (Dibujo y documentación, T65b) — 2026-12-20

**Criterio escrito antes de medir** (`docs/plan-T65b.md` §6): G6, la previa del estirón, mediana con − sin ≤ 1 ms. ABBA en WebView2 contra `12197b9` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4 y G2 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. `npm run bench` (Seleccionar, Arrastrar, Soltar) y `simular-node` (S6n–X4), misma regla. Si algo falla, se repite una vez y decide esa.

**Resultado: pasa, salvo 3 filas del banco que Bruno aceptó como ruido con dato** (ver abajo). Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t65ba.0` y `0.1.10-t65bb.0` (solo en el build), textos y crudos en `bornera-exes\t65b`. Corrida válida: 18:28–18:46.

- **1.ª medición descartada:** los dos exes salieron sin el menú de desarrollo, porque la versión prerelease se puso solo en el `tauri.conf` del build y no en `package.json`, que es de donde la lee el menú (`src/ui/version.ts`). El ABBA cortó a los 40 s sin medir. Se puso la versión en el `package.json` de los dos worktrees y se recompiló; el banco y `simular-node` de esa corrida sí valen (no usan los exes) y su banco cuenta como la 1.ª.
- **Turbo** (`% Processor Performance`, cada 5 s): 145 % con la carga corta de antes; en WebView2, mediana 129 % y peor mediana de 30 s 127 %; en Node, mediana 136 % y peor 134 %. Ninguna ventana con carga bajo 115 %.
- **Procesos ajenos:** ninguno sobre el 10 % de un núcleo; lo que aparece en la carga son los `msedgewebview2` del ABBA. Las aperturas tardaron 65–68 s.

| Mediana, ms | B (`12197b9`) | A (T65b) | Límite |
|---|---:|---:|---:|
| B1 1.º | 46,6 | 45,3 | 51,3 |
| B2 1.º / 2.º | 10,4 / 11,2 | 10,6 / 10,8 | 11,4 / 12,3 |
| B4 1.º | 5,7 | 5,9 | 6,7 |
| B5 1.º / 2.º | 1,7 / 2,0 | 1,7 / 1,9 | 2,7 / 3,0 |
| B7 | 0,9 | 0,9 | 1,9 |
| B10 | 21,3 | 21,7 | 23,4 |
| B12 | 1,1 | 1,1 | 2,1 |
| B15 máx. | 6,3 | 6,3 | 7,3 |
| B16 por gesto | 9,1 | 8,9 | 10,1 |
| S1 | 17,6 | 17,8 | 19,4 |
| S2 mediana / máx. | 0,3 / 0,4 | 0,2 / 0,3 | 1,3 / 1,4 |
| S3 | 3,7 | 3,7 | 4,7 |
| S4 cuadro / gesto | 2,0 / 2,3 | 2,2 / 2,5 | 3,0 / 3,3 |
| G2a / G2b / G2c | 0,01 | 0,01 | 1,0 |

- **G6, nueva** (escena G al 31 %, un movimiento del estirón y su cuadro, con la previa y sin ella): línea 0,5 / 0,5 ms; rectángulo 0,5 / 0,5. Pasa.
- Resto en A: S5–S14, P1 y P2 pasan por tope y sin regresión; escena G (con / sin): G1 24,5 / 22,2 · G3a 27,9 / 25,5 · G3b 50,1 / 48,8 · G4a 3,7 / 3,6 · G4b 5,8 / 5,7 · G5 1,4 / 1,3 y 1,3 / 1,3; netlist idéntica.
- **`simular-node`: pasan los 16** (A/B, ms): S6n 5,92/6,12 · S8n 8,29/8,28 · Y1 9,07/9,14 · Y2 8,76/8,71 · Z1 11,70/11,52 · Z2 15,45/15,43 · W1 3,26/3,37 · W2 6,13/5,98 · X1 5,48/5,58 · X2 10,76/10,01 · X3 3,18/3,05 · X4 12,87/12,45 · FF1–FF4 pasan.
- **`npm run bench`** (a b b a a b b a, mediana de 4 por exe; 60 filas deciden). Pasan todas menos estas 3, **no pasa, ruido con dato** (decisión de Bruno, 2026-12-21):

| Corrida | Gesto, por gesto | B | A | Límite |
|---|---|---:|---:|---:|
| 1.ª | Arrastre al 31 %, 500 | 23,1 | 25,8 | 25,4 |
| 2.ª (la que decide) | Arrastre al 31 %, 100 | 29,6 | 32,8 | 32,5 |
| 2.ª (la que decide) | Seleccionar al 31 %, 500 | 11,5 | 13,0 | 12,7 |

  Por qué es ruido: los gestos no usan código de T65b. «Seleccionar» usa `idsEnCaja`, `idEnPunto` y `dibujarSeleccion`, sin cambios; «Arrastre» solo mueve la cámara; en `src/render` T65b solo suma funciones (`obtener`, `obtenerDibujo`, `dibujarTiradores`). El exceso es de 0,3–0,4 ms y cae en una fila distinta en cada corrida: la que falló en la 1.ª pasa en la 2.ª (A 22,8 contra B 25,3).
- **JS:** 733 920 bytes contra 727 539 (+6381; gzip +1883). Estable +5160 (editor +5175, ventana −15); G6, 1221 más en el trozo de la escena G, que solo baja al medir. Pasa el aviso de +1,5 KB, que es solo aviso; se habían estimado 3 KB.

## Herramientas Línea y Rectángulo (Dibujo y documentación, T65) — 2026-12-19

**Criterio escrito antes de medir** (`docs/plan-T65.md` §4): G5, la previa del trazo, mediana con − sin ≤ 1 ms por figura. ABBA en WebView2 contra `0103d08` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. `simular-node` (S6n–X4), misma regla. Una corrida no cuenta si la mediana de 30 s del turbo baja de 115 %.

**Resultado: pasa a la primera** (20:08–20:21). Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t65a.0` y `0.1.10-t65b.0` (solo en el build), textos y crudos en `bornera-exes\t65`.

- **Turbo** (`% Processor Performance`, cada 5 s): 140 % con la carga corta de antes; en WebView2, mediana 129 % y peor mediana de 30 s 126 %; en Node, 127–131 %. En reposo el contador da 103 % sin que haya caída: solo sirve con carga. Las aperturas tardaron 63–66 s, como en T63.
- **Procesos ajenos:** ninguno sobre el 10 % de un núcleo (la app de Claude, hasta 8 %). Los `msedgewebview2` no se separaron entre los de Bornera y los de otros programas.
- Un primer intento no llegó a abrir los exes: faltaban comillas en las rutas del script.

| Mediana, ms | B (`0103d08`) | A (T65) | Límite |
|---|---:|---:|---:|
| B1 1.º | 45,4 | 45,9 | 49,9 |
| B2 1.º / 2.º | 10,8 / 11,3 | 11,0 / 11,4 | 11,9 / 12,4 |
| B4 1.º | 6,1 | 6,0 | 7,1 |
| B5 1.º / 2.º | 1,7 / 2,0 | 1,7 / 2,0 | 2,7 / 3,0 |
| B7 | 0,9 | 0,9 | 1,9 |
| B10 | 21,6 | 21,4 | 23,8 |
| B12 | 1,1 | 1,1 | 2,1 |
| B15 máx. | 6,5 | 6,3 | 7,5 |
| B16 por gesto | 8,9 | 9,1 | 9,9 |
| S1 | 17,6 | 17,3 | 19,3 |
| S2 mediana / máx. | 0,2 / 0,3 | 0,3 / 0,3 | 1,2 / 1,4 |
| S3 | 3,7 | 3,5 | 4,7 |
| S4 cuadro / gesto | 2,2 / 2,5 | 2,0 / 2,3 | 3,2 / 3,5 |

- **G5, nueva** (escena G al 31 %, un movimiento del mouse y su cuadro, con la previa y sin ella): línea 1,1 / 0,9 ms; rectángulo 1,2 / 1,1. El cuadro más largo de todas las corridas, 2,0 con previa y 1,9 sin (informa).
- Escena G en A (con / sin): G1 24,4 / 22,1 · G2 0,0 · G3a 27,4 / 26,6 · G3b 51,1 / 48,8 · G4a 3,8 / 3,5 · G4b 5,9 / 5,7; netlist idéntica.
- **`simular-node`: pasan los 12** (A/B, ms): S6n 5,69/5,51 · S8n 8,21/8,28 · Y1 9,70/9,03 · Y2 8,99/8,83 · Z1 11,81/11,14 · Z2 16,06/16,08 · W1 3,54/3,48 · W2 6,09/6,12 · X1 5,57/5,54 · X2 10,39/10,66 · X3 3,06/3,14 · X4 12,27/12,60.
- **JS:** 727 542 bytes contra 720 936 (+6606; gzip +1953). Estable +5557 (editor +3855, ventana +1702); G5, 1049 más en el trozo de la escena G, que solo baja al medir. Pasa el aviso de +1,5 KB, que es solo aviso.

## Elegir, arrastrar, copiar y borrar dibujos (Dibujo y documentación, T64) — 2026-12-19

**Criterio escrito antes de medir** (`docs/plan-T64.md` §4): ABBA en WebView2 contra `08d6ab0` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, tope en A. G2: cada clic, mediana con − sin ≤ 1 ms y con ≤ 1,7 ms. `npm run bench` («Seleccionar», «Arrastrar», «Soltar») y `simular-node` (S6n–X4), misma regla. Si algo falla, se repite todo una vez y decide esa.

**Resultado: pasa en la repetición.** Solo PC (enchufada, «Equilibrado»); la netbook va en C1. Exes `0.1.10-t64a.0` y `0.1.10-t64b.0` (solo en el build), textos y crudos en `bornera-exes\t64`.

- **1.ª (17:05): S11b no pasa su tope** por el máximo: 66,5 contra 60,0 (mediana 39,5). S8 pedía repetir por un pico (19,6) y S11a quedaba 4 ms sobre su no regresión, que no decide. Las filas que deciden pasan todas.
- **Repetición (17:26, decide): pasa todo.** S11b 37,6, máximo 39,5.
- **La PC estaba más lenta que en T63, igual para los dos exes.** Salvo la 1.ª apertura (de A), cada una tardó 85–94 s contra 63 en T63. En la repetición, el procesador bajó del 127 % al 102 % de su frecuencia base al minuto y medio y así siguió hasta el final de WebView2; no se sabe por qué. Por eso estas filas no se comparan con las de T63.
- **Procesos ajenos:** ninguno sobre el 10 % de un núcleo, salvo la app de Claude, 12 % a las 17:23, entre el WebView2 y el `simular-node` de la 1.ª vuelta. En la repetición, ninguno.

| Mediana, ms (repetición) | B (`08d6ab0`) | A (T64) | Límite |
|---|---:|---:|---:|
| B1 1.º | 72,7 | 72,4 | 80,0 |
| B2 1.º / 2.º | 15,1 / 17,4 | 14,2 / 14,7 | 16,6 / 19,1 |
| B4 1.º | 8,6 | 8,7 | 9,6 |
| B5 1.º / 2.º | 2,5 / 3,5 | 2,5 / 3,5 | 3,5 / 4,5 |
| B7 | 1,3 | 1,3 | 2,3 |
| B10 | 34,6 | 33,3 | 38,1 |
| B12 | 1,8 | 1,8 | 2,8 |
| B15 máx. | 9,2 | 9,4 | 10,2 |
| B16 por gesto | 12,6 | 12,9 | 13,9 |
| S1 | 29,4 | 29,6 | 32,3 |
| S2 mediana / máx. | 0,3 / 0,4 | 0,2 / 0,4 | 1,3 / 1,4 |
| S3 | 7,8 | 7,7 | 8,8 |
| S4 cuadro / gesto | 2,5 / 2,8 | 2,3 / 2,6 | 3,5 / 3,8 |

- **G2, desde T64 con tres clics** (símbolo, dibujo y vacío; los mismos puntos con y sin dibujos): G2a, G2b y G2c dan 0,01 ms o menos por clic, con y sin. El clic más largo de toda la repetición, 0,4 ms (informa). Alcanza con recorrer los dibujos uno por uno: no hace falta índice espacial.
- Escena G en A (con / sin): G1 37,0 / 32,9 · G3a 43,3 / 42,8 · G3b 67,5 / 67,8 · G4a 4,7 / 4,7 · G4b 8,9 / 9,3; netlist idéntica.
- **`npm run bench`, el mismo script en los dos árboles** (no en los exes: compila el `src` de su árbol). Repetición, 4 corridas por árbol: pasan todas, por mediana y por gesto, sin cuadros lentos. 2000 + cables, por gesto, A/B: seleccionar todo 11,1/11,6 · arrastrar todo 58,6/58,3 · soltar todo 33,4/33,9. En la 1.ª (2 por árbol) pasaban por mediana, y por gesto se pasaban dos: 40 en contornos con 100 (24,5, límite 24,4) y arrastre con todo seleccionado con 500 (75,9, límite 73,8); en la repetición, 22,7 y 65,4, dentro del límite.
- **`simular-node`: pasan los 12** (A/B, ms): S6n 6,36/6,08 · S8n 8,44/8,37 · Y1 9,49/8,99 · Y2 8,82/8,72 · Z1 12,01/11,81 · Z2 15,44/15,65 · W1 3,52/3,44 · W2 6,04/6,01 · X1 5,61/5,67 · X2 10,66/10,32 · X3 3,08/3,08 · X4 12,65/12,68. Fuera del criterio, FF1 dio 6,77/5,67 (límite 6,67) en la repetición y 5,80/6,83 en la 1.ª: cambia de signo, y `src/core` no cambió.
- **JS:** 720 936 bytes contra 714 344 (+6592; gzip +2175). Pasa el aviso de +1,5 KB, que es solo aviso.

## Comandos del núcleo para dibujos (Dibujo y documentación, T63) — 2026-12-19

**Criterio escrito antes de medir** (`docs/plan-T63.md` §4): ABBA en WebView2 contra `3b2538e` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B16, B15 y S1–S4 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1, B9 mismo escalón); el resto, solo tope en A. B1 2.º, B4 2.º, B11 máx., G1 y G3 informan. `simular-node` (S6n–W2, X1–X4), misma regla.

**Resultado: pasa todo en la 1.ª medición.** Un archivo sin dibujos no cuesta más. Solo PC (enchufada, «Equilibrado», ningún proceso ajeno con más del 10 % de un núcleo en 20 s, antes y al empezar). Exes `0.1.10-t63a.0` y `0.1.10-t63b.0` (solo en el build), textos y crudos en `bornera-exes\t63`.

| Mediana, ms | B (`3b2538e`) | A (T63) | Límite |
|---|---:|---:|---:|
| B1 1.º | 45,8 | 45,5 | 50,4 |
| B2 1.º / 2.º | 10,4 / 10,6 | 10,6 / 10,7 | 11,4 / 11,7 |
| B4 1.º | 5,8 | 6,0 | 6,8 |
| B5 1.º / 2.º | 1,7 / 1,9 | 1,7 / 1,9 | 2,7 / 2,9 |
| B7 | 0,8 | 0,9 | 1,8 |
| B10 | 21,3 | 21,3 | 23,4 |
| B12 | 1,1 | 1,1 | 2,1 |
| B15 máx. | 6,2 | 6,3 | 7,2 |
| B16 por gesto | 8,9 | 8,9 | 9,9 |
| S1 | 18,3 | 18,6 | 20,1 |
| S2 mediana / máx. | 0,2 / 0,3 | 0,3 / 0,4 | 1,2 / 1,4 |
| S3 | 3,5 | 3,8 | 4,5 |
| S4 cuadro / gesto | 2,0 / 2,3 | 2,1 / 2,5 | 3,0 / 3,3 |

- B9, 500 en los dos, y ningún cuadro lento. Los topes de A pasan todos (S6 17,6; S11a 50,4; S11b 24,4; S12 12,6; P2 122,7).
- **S3 de T62:** con los dos exes pasando por la escena G, la diferencia baja de 0,7–0,9 a 0,3 ms. Es lo que daría la causa supuesta ahí (carga previa despareja), aunque no la prueba.
- Escena G en A (con / sin): G1 24,1 / 21,9 · G3a 26,8 / 25,6 · G3b 51,3 / 49,0 · G4a 3,5 / 3,5 · G4b 5,8 / 5,8; netlist idéntica. G2 sigue en 0,0 como control, hasta T64.
- **`simular-node`: pasan los 12** (A/B, ms): S6n 6,74/6,63 · S8n 8,55/8,39 · Y1 9,12/8,96 · Y2 8,71/8,79 · Z1 12,17/11,65 · Z2 15,70/15,64 · W1 3,46/3,31 · W2 6,14/6,15 · X1 5,60/5,64 · X2 10,23/9,88 · X3 3,08/3,01 · X4 12,52/12,39.
- **JS estable:** 714 336 bytes contra 710 812 (+3524; gzip +1128). Pasa el aviso de +1,5 KB, que es solo aviso.
- Un primer intento en WebView2 no llegó a medir: la versión de prueba estaba solo en `--config`, y el menú de desarrollo sale de la de `package.json`. Se recompilaron los dos exes.

## Ver los dibujos y escena G (Dibujo y documentación, T62) — 2026-12-19

**Criterio escrito antes de medir** (`docs/plan-T62.md` §5): ABBA en WebView2 contra `4063111` (worktree), `--interfaz --base-interfaz`, carga igualada, 3 bloques. Deciden B15, S1–S4, S6, S11a, S11b y F3 con mediana A ≤ B + máx(1 ms, 10 %) (lentos ±1); el resto, solo tope en A. `simular-node` (S6n–W2, X1–X4), misma regla. G: medianas de las calientes de A, con − sin dibujos. Si algo falla, se repite todo una vez y decide esa.

**Resultado: pasa en la repetición.** Un archivo sin dibujos no cuesta más, y G1–G4 pasan las dos veces. Solo PC (enchufada, «Equilibrado», ningún proceso ajeno con más del 10 % de un núcleo en 20 s); G en la netbook va en C1. Exes `0.1.10-t62a.0` y `0.1.10-t62b.0` (solo en el build), textos y crudos en `bornera-exes\t62`.

- **1.ª (14:15): S6 no pasa** la no regresión: A 21,0, B 18,8, límite 20,7. El máximo de cada corrida salta entre ~17 y ~21 ms en los dos exes; con la mediana de cada corrida en vez del máximo, A 16,4 y B 16,1. El resto pasa.
- **Repetición (14:28, decide): pasa todo.**

| Mediana A/B, ms | 1.ª | Repetición (decide) | Límite |
|---|---|---|---:|
| B15 máx. | 6,0 / 6,3 | 6,2 / 6,2 | 7,2 |
| S1 | 17,4 / 17,4 | 17,6 / 17,4 | 19,1 |
| S2 mediana / máx. | 0,3 / 0,2 · 0,3 / 0,3 | 0,2 / 0,2 · 0,4 / 0,3 | 1,2 · 1,3 |
| S3 | 3,7 / 2,8 | 3,7 / 3,0 | 4,0 |
| S4 cuadro / gesto | 1,9 / 2,0 · 2,2 / 2,3 | 2,0 / 1,9 · 2,3 / 2,2 | 2,9 · 3,2 |
| S6 | **21,0 / 18,8** | 17,6 / 19,9 | 21,9 |
| S11a / S11b | 50,3 / 50,9 · 24,2 / 24,2 | 49,3 / 50,0 · 24,0 / 24,6 | 54,9 · 27,1 |
| F3 (mediana) | 50,7 / 51,0 | 50,7 / 50,0 | 55,1 |

- **S3 sube 0,9 y 0,7 ms, dentro del límite, solo en las calientes.** Mide el motor, sin dibujo, y `src/core/sim` no cambió. Las frías dan igual (A 3,6–5,5, B 3,8–4,6). Causa probable, sin probar: la 1.ª corrida de A pasa además por la escena G y B no la trae, así que la carga previa no queda del todo igualada. Desde T63 los dos exes la traen y tendría que desaparecer.
- Los topes de A pasan todos, B2 1.º igual (10,3 / 9,8 en la 1.ª) y P2 121,2 / 119,4.

**Escena G** (2000 componentes + 3030 cables + 500 dibujos, 113 en la vista de G1; marco y rótulo solo en los datos, se dibujan en T68; con y sin intercalados en el mismo exe):

| Fila | Con / sin, 1.ª | Con / sin, repetición (decide) | Con − sin | Tope PC |
|---|---|---|---|---:|
| G1 cuadro hasta nítido, 31 % | 23,9 / 21,9 | 24,2 / 21,8 | 2,5 ≤ 5,4 | 54,5 |
| G2 elegir por clic (control hasta T64) | 0,0 / 0,0 | 0,0 / 0,0 | 0,0 ≤ 1,0 | 1,7 |
| G3a guardar | 27,3 / 25,9 | 26,8 / 25,9 | 0,9 ≤ 3,9 | 1000 |
| G3b abrir hasta el primer cuadro | 49,7 / 48,4 | 51,0 / 49,2 | 1,8 ≤ 7,4 | 1000 |
| G4a armar la netlist | 3,8 / 3,7 | 3,6 / 3,5 | 0,1 ≤ 1,0 | — |
| G4b entrar a Simular, sin dibujar | 5,7 / 5,8 | 5,8 / 5,7 | 0,1 ≤ 1,0 | — |

- **G4:** la netlist con y sin dibujos es idéntica en todas las corridas.
- **G1 desde cero** (sin mosaicos ni caché de textos, informa): 40,6–41,7 con y 26,5–28,2 sin. La 1.ª vez que se ven los textos nuevos cuesta unos 14 ms más.
- **`simular-node`: pasan los 12, las dos veces.** Repetición (A/B, ms): S6n 6,23/6,04 · S8n 8,37/8,38 · Y1 9,09/9,32 · Y2 8,77/8,71 · Z1 11,47/11,48 · Z2 15,63/15,57 · W1 3,51/3,45 · W2 6,15/6,05 · X1 5,53/5,41 · X2 10,12/9,95 · X3 3,07/3,00 · X4 12,53/12,29.
- **`npm run bench` (informa, sin regla fijada antes; 3 corridas por lado, A y B alternadas):** 50 de las 51 sumas por gesto quedan dentro de máx(1 ms, 10 %) y ningún cuadro mediano ni lento sube. Queda afuera «Rehacer al 31 %» con 100 símbolos: A 9,5, 9,8 y 12,4 contra B 8,0, 8,5 y 9,2 ms. Con 500 y 2000 no aparece; se lee como ruido, sin probar.
- **Tamaño:** JS del build 701 637 → 710 812 bytes (+9175; gzip +4063). Estable +3211 (compartido +2790, editor +421; gzip +1120); la escena G, 5964 en un trozo aparte que solo baja al medir. **Aviso: pasa el +1,5 KB por 1711 B.**

## Formato 2 de los dibujos (Dibujo y documentación, T61) — 2026-12-19

**Criterio escrito antes de medir** (`docs/plan-T61.md` §4): worktree de `a8af81e`, ABBAAB, 1 proceso por turno. `abrir-node` (4 pasos), `netlist-node` (`redes`, `armarNetlist`) y `simular-node` (S6n–W2, X1–X4): mediana A ≤ B + máx(1 ms, 10 %); máximos y el tope de 5 ms informan. Si una fila falla, se repite todo una vez y decide esa.

**Resultado: pasa en la repetición.** Un archivo sin dibujos no cuesta más. Solo PC (Node 26.12.0, enchufada, «Equilibrado» con modo Mejor rendimiento); la netbook no va en T61. Textos en `bornera-exes\t61`.

| A/B, ms | 1.ª (con SolidWorks abierto) | Repetición (decide) | Tope |
|---|---|---|---:|
| serializar | 8,64 / 8,65 | 7,78 / 7,94 | 8,94 |
| porPartes | 8,49 / 9,14 | 8,04 / 8,13 | 9,13 |
| deserializar | 15,84 / 14,41 | 13,94 / 13,75 | 15,12 |
| abrir (gzip + deserializar) | 18,00 / 17,52 | 15,51 / 15,53 | 17,08 |
| `redes` | 2,71 / 2,94 | 1,87 / 1,95 | 2,95 |
| `armarNetlist` | 6,41 / 6,11 | 4,39 / 4,48 | 5,48 |

- **1.ª: Y1 no pasa** (13,39 / 10,80, tope 11,88); el resto pasa. SolidWorks usaba el 64 % de un núcleo, fuera de las condiciones de banco, y `src/core/sim` no cambió. La repetición se corrió sin él, con la condición fijada antes: ningún proceso ajeno con más del 10 % de un núcleo en 20 s.
- **Repetición de `simular-node`: pasan los 12** (A/B, ms): S6n 6,40/5,91 · S8n 8,47/8,39 · Y1 8,88/8,78 · Y2 8,74/8,79 · Z1 11,30/11,27 · Z2 16,01/15,85 · W1 3,39/3,33 · W2 6,08/6,02 · X1 5,67/5,70 · X2 10,15/10,02 · X3 3,07/3,05 · X4 12,57/12,46. FF1–FF4 informan: 6,47/6,23 · 11,28/11,66 · 11,07/11,08 · 0,30/0,29.
- **Mismo archivo:** 655 938 caracteres y 78 777 bytes en gzip, en A y en B. Los 25 `.brn` y `.brn.json` del repo salen iguales de los tres escritores de A y de B (`escritor-a-b.txt`). El lector de B rechaza los tres v2 del corpus («versión más nueva») y, vaciados, los abre y los guarda igual.
- **`--brn` (`brn-simular-node.txt`):** los 15 `.brn` simulan igual en A y en B.
- **Tamaño:** JS del build 695 372 → 701 630 bytes (+6258; gzip nivel 9 por archivo, 226 303 → 228 094, +1791). Todo estable: el trozo del editor +6027 (lector, reglas de validez, escritores y migración) y el compartido +231; los de desarrollo no cambian. **Aviso: pasa el +1,5 KB por 4758 B.**

## Netbook de la fase Temporizadores (C2): 0.1.10-alpha.1 — 2026-12-17

**Criterio escrito antes de medir** (`docs/netbook-temporizadores.md`): fila 1, mediana de las 3 calientes ≤ tope y el máx. ≤ admitido aparte (uno aislado se informa; dos, no pasa); B10, S1, P2 e Y1–W2 informan, y las frías también. Fila 2: R12-0 (0/0), CPU (AA), `cuenta` y `falta` deciden; `cien` informa. Filas 3 y 4, a mano, ±0,3 s.

**Cómo se midió (Bruno):** el `.msi` del borrador `v0.1.10-alpha.1`, encima de la 0.1.9, en las dos máquinas. «Probar»: netbook 7:14–7:26, PC 7:11–7:18 (Edge 159, «con disco»). R12 en la netbook: `-T59` desde 7:35 y `-T60` desde 8:11; enchufada, «Mejor rendimiento», Defender activo. Textos en `bornera-exes/c2-temporizadores/netbook` y `/pc` (nombres `frioN`/`calienteN`, no los de la hoja).

**Resultado: pasa todo.** Las filas 0 a 4 pasan; ningún máx. pasa el admitido. Las filas 3 y 4 (cronómetro, incluida la falta de fase al pasar a triángulo): pasan dentro de ±0,3 s según Bruno. Fila 4 (pasados en C3): (i) F1 a 10,1 s; (ii) F1 desde S1 a 10,0 / 9,9 / 10,2 s. La fila 3 no tiene tiempos anotados.

Fila 1, en ms; por corrida, el valor que juzga el texto (el máx. donde el tope es «máx.»):

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope (máx.) | PC, mediana | N/PC |
|---|---|---|---|---|---|
| S6 | 81,9 / 79,4 / 82,9 | **81,9** | 300 (330) | 17,2 | 4,8 |
| P1 | 1,4 / 1,6 / 1,7 | **1,6** | 50 (55) | 0,5 | |
| S7 mediana / máx. | 0,5/0,7 · 0,5/1,0 · 0,6/0,7 | **0,5 / 0,7** | 5 / 16 | 0,3 / 0,3 | |
| S8 | 35,8 / 33,9 / 34,4 | **34,4** | 50 (55) | 8,8 | 3,9 |
| S9 cuadro / gesto | 7,0/20,4 · 6,9/20,1 · 7,5/22,7 | **7,0 / 20,4** | 33 / 100 | 3,3 / 3,5 | |
| S10 | 3,4 / 3,2 / 3,5 | **3,4** | 33 (36,3) | 1,6 | |
| S11a | 265,6 / 192,7 / 208,1 | **208,1** | 1000 (1100) | 52,2 | 4,0 |
| S11b | 114,9 / 115,7 / 124,1 | **115,7** | 300 (330) | 25,5 | 4,5 |
| S12 | 58,6 / 58,0 / 59,3 | **58,6** | 300 (330) | 12,7 | 4,6 |
| S13 mediana (máx. informa) | 0,20 (1,3) / 0,20 (1,3) / 0,20 (2,4) | **0,20** | 5,5 | 0,10 | |
| S14 | 1 / 1 / 1 | **1** | ≤ 1 | 1 | |
| S1 (informa) | 96,2 / 104,9 / 98,0 | 98,0 | 300 | 18,2 | 5,4 |

- **S2–S5, F y B (menos B10) pasan** en las 3 calientes; las frías, todo menos **B11 de la fría 1** (máx. 32,4; 3 de 157 cuadros > 16,7 ms), que informa. **B10 informa:** calientes 116,8 / 119,8 / 116,2; frías 133,8 / 111,6 / 113,5 (PC 21,6–23,4).
- **La PC pasa todo:** 34 de 34 en las seis corridas.
- **P2 (informa):** netbook 2223,8 / 782,5 / 628,2; PC 130,2 / 114,6 / 105,6. La 1.ª de la netbook fue la primera apertura después de instalar y de encender Windows; causa sin medir (va a «Arreglo arranque», con Defender, D-C2T-2 B).

**Y, Z y W (informan; mediana de las medianas de las 3 calientes, ms):**

| Fila | Netbook | PC | N/PC | Netbook 6c |
|---|---:|---:|---:|---:|
| Y1 | 17,0 | 6,0 | 2,8 | 18,0 |
| Y2 | 29,2 | 8,2 | 3,6 | 31,7 |
| Z1 | 19,9 | 6,4 | 3,1 | 21,8 |
| Z2 | 49,9 | 14,1 | 3,5 | 52,9 |
| W1 | 6,7 | 2,2 | 3,0 | 7,0 |
| W2 | 20,5 | 5,4 | 3,8 | 21,6 |

Ninguna sube contra la netbook de 6c (0.1.9-alpha.1): el motor con temporizadores no cuesta en las escenas sin KT. X y FF no se midieron en la netbook (D-C2T-1 B).

**Fila 2, R12 en la netbook:**
- **`-T59` (`p2-netbook-reposo-t59.txt`): pasa.** R12-0 sin cuenta: 108 ventanas válidas, 0/0. CPU (A/A' ms/s): chica 2,23/2,36 · grande 0,24/0,21 · clic 0,21/0,27; piso 0,13. `cuenta`: 1,00 cuadros/s y 1,00 turnos/s, CPU 7,50 ms/s (sobre chica 5,26; tope 100). `cien` informa: 4,00/4,00, 27,80 ms/s (GPU 15,7, página 11,7). PC en C1: `cuenta` 5,58 y `cien` 9,58.
- **`-T60` (`p2-netbook-reposo-t60.txt`): pasa.** R12-0 sin falta: 108 válidas, 0/0 (A 60, A' 48). CPU: chica 2,18/2,39 · grande 0,23/0,68 · clic 0,28/0,28. `falta`, las 4 aperturas igual que en la PC: contando 0/0, vence 7/8, a mano 7/7, diferencia 1 turno; después del disparo, 12 ventanas en 0/0 y 0,24 ms/s.
- La chica gasta ~2 ms/s en la netbook (PC 0,16): `browser` y `crashpad-handler` de WebView2, igual en A y A'; no es Bornera (`bornera` ≤ 0,07).

## C2 de la fase Temporizadores: X y FF fuera de la netbook — 2026-12-16

- **X1–X4 y FF1–FF4 quedan solo en Node (`simular-node`), D-C2T-1 B:** sumarlos a «Probar» agregaba **+162 B al JS de arranque** (`nodes/2` 260 064 → 260 217 y el trozo del núcleo 309 171 → 309 180, que pasa a exportar `avanzar`, `soltar` y `tocar` para `probarInterfaz.ts`); importar el motor desde el trozo de «Probar» (estático o con `import()`) partía el núcleo en dos. El ajuste 3 de C2 pide el arranque idéntico. Sin esos cambios, el build da los mismos bytes que `b9934a3` en los 14 archivos (4 cambian de nombre en cada build: uno lleva la hora del build).

## Cierre de la fase Temporizadores (C1): ABBA contra f22a8cb — 2026-12-16

**Criterio escrito antes de medir** (`docs/plan-C1-temporizadores.md` §2). A = `804a056`; B = `f22a8cb` (0.1.9 + docs) en un worktree con junction. Node: S6n–W2 con A ≤ B + máx(1 ms, 10 %); X y FF se saltean en B (no conoce los KT). Puente X contra `e3a3ac6` (D-C1-2 B): A − B ≤ suma de T57–T60 + 1 ms. WebView2 `--interfaz --base-interfaz`, igualado. R12 contra `bornera-t54.exe` (D-C1-4 A). PC enchufada. Salida completa en `bornera-exes/c1-temporizadores/`.

**Resultado: pasa.** S6n no pasó en la 1.ª corrida de Node; desglose sin diferencia y repetición (una, autorizada por Bruno) que pasa: ruido con dato (`docs/ideas.md`).

- **Node, 1.ª (`abba-simular-node.txt`): S6n NO PASA** (A/B, ms): S6n 6,57/5,42 (tope 6,42) · pasan S8n 8,40/8,44 · Y1 9,09/9,13 · Y2 8,77/8,86 · Z1 11,87/11,39 · Z2 15,63/16,14 · W1 3,29/3,16 · W2 6,20/6,02.
- **Desglose de S6n** (`desglose-s6n*.txt`, `entrarSimulacion` en partes, 3×15): A − B del total −0,13 / −0,53 / −0,07 ms; netlist −0,3 a −0,4; R2/R4 −0,01 a +0,13; el resto ~0. Sin recorte barato.
- **Node, repetición (`abba-simular-node-2.txt`): pasan los 8**: S6n 6,30/6,97 · S8n 8,66/8,85 · Y1 10,12/10,26 · Y2 9,29/9,18 · Z1 12,53/12,38 · Z2 16,77/17,51 · W1 4,04/3,51 · W2 6,46/6,58. El 3.º proceso de B, lento en todo. X1–X4 (solo A) 6,17 · 10,76 · 3,23 · 12,98; FF1–FF4 7,12 · 12,13 · 11,50 · 0,33.
- **Puente contra `e3a3ac6` (`puente-e3a3ac6.txt`): pasa.** A − B: X1 −0,14 (tope 1,11) · X2 +0,21 (1,07) · X3 −0,01 (1,08) · X4 −0,10 (0,95). FF1 6,76/6,03 y FF2 11,29/11,60 informan. S6n–W2 también pasan.
- **WebView2 (`abba-webview2.txt`, exes `bornera-c1-a-804a056.exe` y `bornera-c1-b-f22a8cb.exe`, `0.1.9-c1a.0` y `0.1.9-c1b.0` solo en el build): pasa, ningún «no pasa».** B «calientes: pasa (nada sube)»; B15 máx. baja 7,5 → 6,4. S1 17,5 (B 17,4) · S6 17,6 (B 17,4, tope 54,5) · S8 9,4 · S9 3,1/3,3 · S11a 50,7 · S11b 24,5 · S12 12,6 · S13 0,1 · S14 1 · P1 0,4 · P2 126,4 (B 125,0). El 1.er intento no midió: la versión solo en `--config` no muestra el menú de desarrollo; hace falta en `package.json` durante el build.
- **R12 en la PC, `-T60` (`p2-pc-reposo-t60.txt`): pasa.** R12-0 sin falta: 108 ventanas válidas, 0/0 (A 60, B 48). CPU (A/B ms/s): chica 0,16/0,11 · grande 0,42/0,25 · clic 0,37/0,28. `falta`, las 4 aperturas: contando 0/0, vence 7/8, a mano 7/7, diferencia 1 turno.
- **R12 en la PC, `-T59` (`p2-pc-reposo-t59.txt`): pasa.** R12-0 sin cuenta: 108 válidas, 0/0. CPU: chica 0,16/0,13 · grande 0,40/0,35 · clic 0,31/0,28. `cuenta`: 1,00 cuadros/s, 1,00 turnos/s, CPU 5,58 ms/s (sobre chica 5,42, tope 30). `cien` informa: 2/2, 9,58 ms/s.
- **JS por módulo, A contra B (informa, D-C1-3 A; `renderedLength` de Rolldown sin minificar, cliente y servidor juntos):** `motor.ts` +8057 · `simulacion.ts` +4719 · `PanelPropiedades.svelte` +4502 · `editor.ts` +2786 · `biblioteca.ts` +2702 · `validaciones.ts` +1850 · `cuentaKT.ts` +1683 (nuevo) · `cuentas.ts` +775 (nuevo) · `comandos.ts` +664 · `netlist.ts` +502 · el resto, menos de 550 cada uno. Desarrollo, aparte: `bancoTemporizadores.ts` +4409 y `medirReposo.ts` +4143 y `contadoresReposo.ts` +1226 (nuevos), `MenuDesarrollo.svelte` +278. Los −58 de módulos de `node_modules` son la ruta del worktree en los comentarios. Por tarea (bytes del build, lo estable): T54 490 · T55 3301 · T56 2317 · T57 3335 · T58 3561 · T59 3017 · T60 3389 = +19 410 B.

## Falta de fase con retardo (Temporizadores, T60) — 2026-12-16

**Criterio escrito antes de medir** (`docs/plan-T60.md` §4): `simular-node --base=<worktree de b1ec589>`, ABBAAB 3×15 (+5), S6n–W2 y X1–X4 con mediana A ≤ B + máx(1 ms, 10 %); FF1–FF4 informan. R12 en WebView2 (`p2-arranque.ps1 -Caso reposo -T60`): sin falta, R12-0 (0/0 en cada ventana válida) y CPU A ≤ B + máx(1 ms/s, 10 %); `falta` (FF de 1 celda), por apertura de A, 0/0 mientras cuenta y turnos del vencimiento − los de un disparo a mano del mismo F1 ≤ 1. `--brn` con 30 s de `avanzar` en A y B. JS estable: aviso sobre +1,5 KB. Salida completa en `bornera-exes/t60/`.

**Resultado: pasa.** El ABBA, la CPU sin falta y `falta` pasan. R12-0 no pasó la primera vez por 2 ventanas de B (la base); en la repetición que pidió Bruno (una sola, solo sin falta, `-SinFalta`), pasa en A y en B.

- **ABBA (`abba-simular-node.txt`, enchufada): pasan los 12** (A/B, ms): S6n 6,26/5,96 · S8n 8,35/8,39 · Y1 9,50/9,20 · Y2 8,91/8,70 · Z1 11,74/11,32 · Z2 15,92/15,61 · W1 3,41/3,30 · W2 5,94/6,06 · X1 5,49/5,54 · X2 10,10/10,08 · X3 3,00/3,01 · X4 12,36/12,56.
- **FF (informa; 200 celdas, 2000 + 3000):** FF1 entrar 5,67 (B 5,87) · FF2 los 200 S1, 200 cuentan 11,07 (B 11,88, sin cuenta) · FF3 vencer, disparan los 200 F y caen los K 10,65 · FF4 rearmar un F 0,29 ms.
- **`--brn` (`brn-simular-node.txt`):** los 14 `.brn` del repo simulan igual en A y B, también 30 s después de entrar y de cada pulsar. Para la nota (b) de 0.1.10: ninguno cambia.
- **Tamaño:** JS del build 690 027 → 695 371 bytes (+5344; gzip nivel 9 por archivo, 224 709 → 226 300, +1591). Estable: el trozo del editor +3389 (motor: cuenta, camino y disparo; sesión y parpadeo). El trozo de R12 (desarrollo, aparte) +1959, de 4014 a 5973 (escena FF y el caso `falta`). **Aviso: lo estable pasa el +1,5 KB por 1889 B; Bruno lo acepta (2026-12-16).** La fase suma ~+18,9 KB desde T55: se revisa en C1.
- **R12 en la PC** (`p2-pc-reposo-t60.txt`, 13:09–13:52, enchufada, «Equilibrado» con modo Mejor rendimiento, `SystemSettings` abierto). A = `bornera-t60.exe` (`0.1.9-t60.0` solo en el build), B = `bornera-b-b1ec589.exe` (`0.1.9-b1ec589`). Aperturas: cal, A B B A × 2.
  - **R12-0 sin falta, 1.ª: NO PASA**, 108 ventanas válidas: B 2 clic 3 con 23 cuadros/27 turnos (GPU 16,1 ms/s) y B 3 grande 3 con 10/7 (el proceso `bornera` 0,40 ms/s). Las dos de B; las 60 de A (con la apertura cal), 0/0. **R12-0 de A pasa; cuadros solo en B, causa supuesta externa, no probada.**
  - **Repetición de R12-0 (Bruno: una vez, decide A 0/0 en todas sus ventanas; `p2-pc-reposo-t60-sinfalta.txt`, 13:52–14:30, mismas condiciones, sin tocar la PC): pasa.** A: 60 ventanas válidas, 0/0. B: 46 válidas, 0/0; 2 sin validar tras 3 intentos (B 7 chica, «no al frente», también 0/0). CPU sin falta (A/B ms/s): chica 0,17/0,24, grande 0,40/0,39, clic 0,32/0,32; pasa.
  - **CPU sin falta: pasa** (A/B ms/s): chica 0,22/1,74, grande 0,44/0,41, clic 0,30/0,34.
  - **`falta`: pasa** en las 4 aperturas, siempre igual: contando 0/0; vencimiento 7 cuadros/8 turnos; a mano 7/7 (el parpadeo, 6 y 6; el aviso, 1 turno; el redibujo, 1 cuadro). Diferencia 1 turno: el del vencimiento. Después del disparo, 12 ventanas válidas en 0/0, CPU 0,25 ms/s.

## Cuenta regresiva del KT (Temporizadores, T59) — 2026-12-16

**Criterio escrito antes de medir** (`docs/plan-T59.md` §4): `simular-node --base=<worktree de 87fc520>`, ABBAAB 3×15 (+5), S6n–W2 y X1–X4 con mediana A ≤ B + máx(1 ms, 10 %). R12 en WebView2 (`p2-arranque.ps1 -Caso reposo -T59`): sin cuenta, R12-0 y CPU A ≤ B + máx(1 ms/s, 10 %); `cuenta` ≤ 10 cuadros/s, ≤ 11 turnos/s y CPU sobre chica ≤ 30 ms/s (PC) o 100 (netbook); `cien` informa (hasta D-T59-3 B también `decimas`, que decidía, y `decimas200`). JS estable: aviso sobre +1,5 KB. Salida completa en `bornera-exes/t59/`.

**Resultado: pasa en la PC y en la netbook con la cuenta en segundos (D-T59-3 B).** ABBA enchufada, los 12; R12-0, CPU sin cuenta y `cuenta` pasan. Con décimas (D-T59-3 A), `decimas` no pasaba: +44,4 ms/s (abajo, primera medición).

**ABBA (`abba-simular-node.txt`): X2 no pasa por 0,11 ms; los otros 11 pasan.** `src/core` no cambió y X1–X4 llaman directo al motor: A y B corren el mismo código en X2. El proceso 2 de A dio 15,20 (los otros 9,88 y 11,22; B 10,02 a 10,26): ruido.

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 6,06 (6,32 \| 5,84 \| 6,10) | 6,06 (6,13 \| 5,86 \| 5,85) | 7,06 | pasa |
| S8n | 8,42 (8,37 \| 8,25 \| 8,54) | 8,38 (8,05 \| 8,07 \| 8,50) | 9,38 | pasa |
| Y1 | 8,95 (9,12 \| 8,95 \| 8,92) | 8,78 (8,58 \| 8,78 \| 9,01) | 9,78 | pasa |
| Y2 | 8,88 (8,71 \| 8,89 \| 9,06) | 8,81 (9,19 \| 8,60 \| 8,98) | 9,81 | pasa |
| Z1 | 11,75 (11,50 \| 11,74 \| 12,02) | 11,63 (11,36 \| 11,92 \| 12,26) | 12,79 | pasa |
| Z2 | 16,30 (16,05 \| 17,36 \| 15,19) | 15,70 (15,72 \| 15,70 \| 15,49) | 17,27 | pasa |
| W1 | 3,43 (3,32 \| 3,58 \| 3,41) | 3,35 (3,52 \| 3,28 \| 3,30) | 4,35 | pasa |
| W2 | 6,20 (6,20 \| 6,28 \| 6,19) | 6,06 (6,11 \| 6,05 \| 5,96) | 7,06 | pasa |
| X1 entrar | 5,80 (5,56 \| 6,26 \| 5,80) | 5,41 (5,39 \| 5,34 \| 5,48) | 6,41 | pasa |
| X2 apretar los 200 S1 | 11,34 (9,88 \| 15,20 \| 11,22) | 10,21 (10,02 \| 10,26 \| 10,21) | 11,23 | **no pasa** |
| X3 vencer 100 a la vez | 3,02 (3,02 \| 3,11 \| 2,99) | 3,01 (2,97 \| 3,05 \| 3,01) | 4,01 | pasa |
| X4 soltar y vencer los otros 100 | 12,78 (12,26 \| 19,51 \| 12,59) | 12,39 (12,27 \| 12,42 \| 12,41) | 13,63 | pasa |

- **Repetición (informa, `abba-simular-node-2.txt`): pasan los 12**, X2 A 16,85 contra B 16,75. Todo ~60 % más lento: la PC estaba a batería, fuera de las condiciones de banco.
- **Enchufada (Bruno lo pidió, `abba-simular-node-3.txt`): pasan los 12.** S6n 6,01/5,86 · S8n 8,42/8,45 · Y1 9,38/9,12 · Y2 8,59/8,91 · Z1 11,44/11,71 · Z2 15,75/15,56 · W1 3,43/3,42 · W2 5,99/6,14 · X1 5,52/5,38 · X2 10,06/10,03 · X3 3,00/3,01 · X4 12,51/12,54 (A/B, ms).
- **Tamaño (en segundos, D-T59-3 B):** JS del build 686 804 → 690 033 bytes (+3229; gzip nivel 9 por archivo, 223 265 → 224 192, +927). Estable: el trozo del editor +3017 (cuenta, refresco y dibujo). El trozo de R12 (desarrollo, aparte) +209, de 3805 a 4014. El JS de arranque no cambia (86 108 → 86 112, la versión). **Aviso: lo estable pasa el +1,5 KB por 1517 B.** La fase suma ~+15,5 KB desde T55: se revisa en C1. (Con décimas era +4077, estable +3154.)
- **R12 en la PC, en segundos** (`p2-pc-reposo-t59.txt`, 10:23–11:00, enchufada, «Equilibrado» con modo Mejor rendimiento, `SystemSettings` abierto; A recompilado). Aperturas: cal, A B B A × 2. La ventana abre sin tocar nada.
  - **R12-0 sin cuenta: pasa**, 108 ventanas válidas, 0/0. **CPU sin cuenta: pasa** (A/B ms/s): chica 0,24/0,15, grande 0,43/0,41, clic 0,32/0,30.
  - **`cuenta`: pasa**, 1,00 cuadros/s, 1,00 turnos/s, 5,43 ms/s, **+5,20 sobre chica** (tope 30). `cien` (informa): 2,00 cuadros/s y turnos/s, 9,43 ms/s, +9,00 sobre grande (las 100 cuentas caen en 2 ranuras de 100 ms). Casi todo en el proceso GPU y el renderer (cuenta 3,25 + 1,96).
- **R12 en la PC con décimas, D-T59-3 A** (`p2-pc-reposo-t59-decimas.txt`, 09:17–10:05, enchufada, «Equilibrado» con modo Mejor rendimiento, `SystemSettings` abierto). A = `bornera-t59.exe` (`0.1.9-t59.0` solo en el build), B = `bornera-b-87fc520.exe`. Aperturas: cal, A B B A × 2.
  - **R12-0 sin cuenta: pasa**, 108 ventanas válidas, 0/0. **CPU sin cuenta: pasa** (A/B ms/s): chica 0,19/0,16, grande 0,41/0,42, clic 0,30/0,31.
  - Con cuentas (solo A, n = 12; cuadros/s, turnos/s, CPU ms/s y sobre su escena sin cuenta):

| Caso | Cuadros/s | Turnos/s | CPU | Sobre | Juicio |
|---|---:|---:|---:|---:|---|
| cuenta (1 Hz) | 1,00 | 1,00 | 5,52 | +5,33 (chica) | pasa |
| decimas (10 Hz) | 10,12 | 9,99 | 44,64 | +44,44 (chica) | **no pasa** |
| cien | 2,00 | 2,00 | 9,80 | +9,39 (grande) | informa |
| decimas200 | 10,36 | 9,99 | 48,03 | +47,62 (grande) | informa |

  - **decimas: CPU +44,4 sobre el tope de +30 ms/s**, casi todo en el proceso GPU (26,8) y el renderer (17,8): ~4,4 ms por cuadro, porque cada cuadro recompone el lienzo entero (la estimación de 33 por S10 se quedó corta). Los 10,12 cuadros/s son 81 en 8 s: 80 del refresco más el de Play, que cae dentro de la ventana (fallo del diseño de la medición, no del refresco: 9,99 turnos/s).
- **Netbook (Celeron N4020): pasa** (`p2-netbook-reposo-t59.txt`, 11:06–11:39, enchufada, «Equilibrado» con modo Mejor rendimiento; **msedge abierto, 7 procesos**). AA: cal A A' A' A A A' A' A, 3 ventanas de 10 s por caso. `t59-netbook.ps1` con `-Exe` a mano: con `-File`, la raíz del script llegaba vacía al `param` (arreglado).
  - **R12-0 sin cuenta: pasa**, 108 ventanas válidas, 0/0. **CPU sin cuenta: pasa** (A/A' ms/s): chica 4,40/3,46, grande 0,21/0,30, clic 0,19/0,25; piso 0,95 ms/s. Chica, la primera tras abrir, carga la cola del arranque (browser 1,50, crashpad 0,40).
  - **`cuenta`: pasa**, 1,00 cuadros/s, 1,00 turnos/s, 7,60 ms/s, **+3,19 sobre chica** (tope 100); contra grande o clic, ≈ +7,4. Casi todo GPU 4,13 + renderer 3,15. `cien` (informa): 4,00 cuadros/s y turnos/s, 31,38 ms/s, **+31,17 sobre grande** (las 100 cuentas caen en 4 ranuras: los 200 S1 se fijan más despacio).
  - **Nota (2026-12-23, tarea del banco): con la mediana corregida, el AA de «chica» no pasa:** 4,03 contra 2,01 ms/s, diferencia 2,02, admitida 1,00 (`Mediana` del script tomaba el valor central de arriba con n par). Las 12 ventanas de cada lado caen en tres grupos (≈ 0,3, 3,5 y 10 ms/s) y la mediana, en el hueco. C2 lo repitió al día siguiente y pasa (diferencia 0,64). El resultado queda como se juzgó (Bruno): la conclusión se mantiene porque `cuenta` suma 3,55 ms/s, también corregida, con tope de 100.

## Tiempo del KT en Propiedades (Temporizadores, T58) — 2026-12-16

**Criterio escrito antes de medir** (`docs/plan-T58.md`, §6; el mismo de T57): `node tests/bench/simular-node.mjs --base=<worktree de 1e5e5d1>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem (S6n–W2 y X1–X4), mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, frena. JS estable: freno +1,5 KB. PC. Salida completa en `bornera-exes/t58/`.

**Resultado: pasan los 12.** `src/core` suma solo `CambiarParametro` y `textoTiempo`: el motor no cambió. El script juzga S6n–W2; X1–X4 los informa y la regla se aplica a mano, como en T57.

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 5,93 (5,93 \| 5,93 \| 5,78) | 6,27 (6,34 \| 7,01 \| 5,91) | 7,27 | pasa |
| S8n | 8,39 (8,56 \| 8,18 \| 8,72) | 8,40 (8,24 \| 8,50 \| 8,40) | 9,40 | pasa |
| Y1 | 8,90 (9,08 \| 8,90 \| 8,83) | 8,51 (8,43 \| 8,51 \| 9,16) | 9,51 | pasa |
| Y2 | 8,99 (9,08 \| 8,54 \| 8,89) | 8,65 (8,80 \| 8,68 \| 8,58) | 9,65 | pasa |
| Z1 | 11,16 (11,53 \| 11,11 \| 11,16) | 11,38 (11,22 \| 11,65 \| 11,38) | 12,52 | pasa |
| Z2 | 15,81 (16,12 \| 15,40 \| 16,03) | 15,34 (15,52 \| 14,67 \| 15,34) | 16,87 | pasa |
| W1 | 3,60 (3,82 \| 3,38 \| 3,60) | 3,23 (3,18 \| 3,23 \| 3,28) | 4,23 | pasa |
| W2 | 6,08 (6,08 \| 5,93 \| 6,08) | 6,04 (6,02 \| 6,14 \| 6,04) | 7,04 | pasa |
| X1 entrar | 5,40 (5,53 \| 5,50 \| 5,24) | 5,82 (5,89 \| 5,97 \| 5,47) | 6,82 | pasa |
| X2 apretar los 200 S1 | 10,07 (10,17 \| 9,98 \| 9,89) | 10,07 (10,08 \| 9,86 \| 10,07) | 11,07 | pasa |
| X3 vencer 100 a la vez | 3,09 (3,65 \| 3,01 \| 2,99) | 3,00 (3,00 \| 2,98 \| 3,00) | 4,00 | pasa |
| X4 soltar y vencer los otros 100 | 12,50 (13,14 \| 12,42 \| 12,43) | 12,43 (12,62 \| 12,42 \| 12,38) | 13,67 | pasa |

- **Tamaño (estable):** JS del build 683 236 → 686 797 bytes (+3561; gzip por archivo, nivel 9: 222 873 → 223 792, +919). `nodes/2` (Ventana, con el panel) +2373 y el trozo del editor +1192. El JS de arranque no cambia (86 112 → 86 108). **Freno +1,5 KB superado por 2061 B, aceptado por Bruno (2026-12-16, opción A).** La fase suma ~+12,5 KB desde T55 (+3301, +2317, +3335, +3561): revisar en C1.
- **Cronómetro a mano** (Bruno, `tauri dev`, KT de 2 s): 2,2 / 2,1 / 2,04 s, dentro de ±0,3 s.

## Reloj en la app (Temporizadores, T57) — 2026-12-15

**Criterio escrito antes de medir** (`docs/plan-T57.md`, §4): `node tests/bench/simular-node.mjs --base=<worktree de e3a3ac6>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem (S6n–W2 y, desde T57, X1–X4), mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, frena. R12-0 en la PC decide; el caso con una cuenta informa. PC. Salida completa en `bornera-exes/t57/`.

**Resultado: pasan los 12.** `src/core` no cambió: el ABBA mide el motor y confirma que no cuesta más.

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 6,63 (6,63 \| 6,75 \| 5,62) | 5,75 (7,14 \| 5,38 \| 5,50) | 6,75 | pasa |
| S8n | 8,30 (8,49 \| 8,20 \| 8,16) | 8,63 (8,76 \| 8,47 \| 9,08) | 9,63 | pasa |
| Y1 | 9,05 (9,43 \| 9,33 \| 9,01) | 9,32 (9,47 \| 9,32 \| 9,29) | 10,32 | pasa |
| Y2 | 8,76 (8,75 \| 8,76 \| 8,85) | 8,81 (8,91 \| 9,09 \| 8,53) | 9,81 | pasa |
| Z1 | 11,63 (12,11 \| 11,91 \| 11,08) | 11,57 (12,20 \| 11,46 \| 11,49) | 12,73 | pasa |
| Z2 | 15,62 (15,43 \| 15,57 \| 15,74) | 15,87 (15,49 \| 16,74 \| 15,90) | 17,46 | pasa |
| W1 | 3,31 (3,32 \| 3,31 \| 3,38) | 3,43 (3,31 \| 3,63 \| 3,48) | 4,43 | pasa |
| W2 | 6,11 (6,06 \| 6,17 \| 5,99) | 6,06 (5,97 \| 6,15 \| 6,06) | 7,06 | pasa |
| X1 entrar | 6,04 (6,27 \| 6,05 \| 5,61) | 5,60 (5,62 \| 5,64 \| 5,28) | 6,60 | pasa |
| X2 apretar los 200 S1 | 10,04 (10,04 \| 9,95 \| 10,20) | 10,02 (10,27 \| 10,17 \| 9,70) | 11,02 | pasa |
| X3 vencer 100 a la vez | 3,03 (2,99 \| 3,01 \| 3,07) | 3,02 (2,95 \| 3,12 \| 3,00) | 4,02 | pasa |
| X4 soltar y vencer los otros 100 | 12,56 (12,59 \| 12,39 \| 12,56) | 12,45 (12,16 \| 12,50 \| 12,45) | 13,70 | pasa |

- **R12 en la PC** (`p2-arranque.ps1 -Caso reposo`, exe del árbol con `0.1.9-t57.0` solo en el build, `bornera-exes/t57/bornera-t57.exe`): **R12-0 pasa**, 108 ventanas válidas, 0 cuadros y 0 turnos. AA pasa: chica 0,22/0,16, grande 0,38/0,38, clic 0,29/0,43 ms/s; piso 0,14.
- **R12 con una cuenta** (`-Cuenta -Ventanas 6`, ajuste 4, informa): X de 1 con KT1 de 60 s y S1 fijado. 7 ventanas de 10 s: **1 cuadro y 1 turno**, los dos en la ventana 4 (la del vencimiento; 8,02 ms/s); el resto 0/0.
- **Peor caso de ponerse al día** (ajuste 1, Node, PC, reloj real con un salto): intermitente de 2 KT a 0,1 s. Con 10 min de atraso (6000 vencimientos): 1 turno de 14–26 ms (todo junto con `avanzar`, 12–21 ms), mismo estado, un aviso. Con 1 h (36 000): 2–3 turnos, máx. 50,1 ms, 80–109 ms en total (todo junto 73–79). Netbook ~5,5× (K de C4, sin medir): 10 min ≈ 2 turnos.
- **Humos del reloj, tolerancia de la cuenta** (Bruno, 2026-12-16): `t55-kt` y `t57-reloj`, exacta (`vencen = tiempo + T`): la cuenta empieza al apretar y el estado se lee antes de otra operación (en `t57`, entre el apretar y el soltar). `t56-reloj`, ±2 ms: la cuenta empieza al soltar y el aviso de soltar de la captura del puntero (`lostpointercapture`), que es otra operación, corre el tiempo después (1 ms en las corridas). El estado y el contacto dibujado se leen en una sola llamada: con dos, un vencimiento podía caer en el medio (falló así en una vuelta en frío). 5 vueltas seguidas de los tres: 51 de 51.
- **Tamaño (estable):** JS del build 679 897 → 683 232 bytes (+3335; gzip por archivo, nivel 9: 221 955 → 222 870, +915). Trozo del editor y el motor +2938, `nodes/2` (Ventana) +176 y «Medir reposo (R12)» +221 (caso cuenta). **Aviso de +2 KB superado por 1335 B; aceptado por Bruno (2026-12-16).**

## Reloj en el motor, en Node (Temporizadores, T56) — 2026-12-15

**Criterio escrito antes de medir** (`docs/plan-T56.md`, §6): `node tests/bench/simular-node.mjs --base=<worktree de 7625a73>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, frena y decide Bruno. PC, Node. Escena X (con KT desde T56): informa, en su propio bucle después del resto.

**Resultado: pasa los ocho en la 1.ª corrida.**

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 6,35 (6,14 \| 6,01 \| 6,48) | 6,12 (5,46 \| 6,12 \| 6,24) | 7,12 | pasa |
| S8n | 8,54 (8,40 \| 8,33 \| 8,75) | 8,42 (8,39 \| 8,47 \| 8,35) | 9,42 | pasa |
| Y1 | 9,45 (9,17 \| 9,31 \| 9,84) | 9,27 (9,40 \| 9,25 \| 9,27) | 10,27 | pasa |
| Y2 | 8,91 (8,76 \| 8,65 \| 9,05) | 8,78 (8,81 \| 8,78 \| 8,70) | 9,78 | pasa |
| Z1 | 12,25 (12,25 \| 11,48 \| 12,62) | 11,55 (11,62 \| 11,55 \| 11,24) | 12,70 | pasa |
| Z2 | 16,03 (16,10 \| 15,92 \| 16,03) | 15,51 (15,51 \| 15,51 \| 15,49) | 17,06 | pasa |
| W1 | 3,40 (3,17 \| 3,40 \| 3,42) | 3,26 (3,33 \| 3,22 \| 3,26) | 4,26 | pasa |
| W2 | 6,16 (6,11 \| 6,18 \| 6,16) | 6,22 (6,19 \| 6,23 \| 6,22) | 7,22 | pasa |

Escena X (2800 símbolos + 2200 cables; 200 celdas S1 → KT de 5 s → 15-18 → K → H, mitad de cada tipo), informa. B no tiene reloj: sus 15-18 conmutan en el acto y no tiene X3 ni X4.

| Ítem | A (por proceso) | B (por proceso) |
|---|---:|---:|
| X1 entrar | 5,94 (6,12 \| 5,55 \| 6,08) | 5,77 (5,42 \| 6,05 \| 5,52) |
| X2 apretar los 200 S1 | 10,11 (10,12 \| 9,86 \| 10,11) | 12,75 (12,98 \| 13,06 \| 12,65) |
| X3 vencer 100 a la vez | 3,05 (3,03 \| 3,06 \| 3,07) | — |
| X4 soltar los 200 y vencer los otros 100 | 12,55 (12,59 \| 12,32 \| 12,54) | — |

- `--brn`: los 14 `.brn` dan igual en A y en B.
- **Tamaño (estable):** JS del build 677 580 → 679 897 bytes (+2317; gzip por archivo, nivel 9: 221 111 → 221 953, +842). El trozo del motor sube 2079 B y el de «Medir reposo (R12)», del menú de desarrollo, 242 B (escena X con KT). El JS de arranque no cambia (86 112 → 86 108 bytes, por el nombre de un trozo). **Aviso de +2 KB superado por 269 B.**

## Relés temporizadores en Node (Temporizadores, T55) — 2026-12-15

**Criterio escrito antes de medir** (`docs/plan-T55.md`, §5): `node tests/bench/simular-node.mjs --base=<worktree de ee216a8>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Sin escena nueva (B no conoce los tipos; la escena X con KT es de T56).

**Resultado: pasa los ocho en la 1.ª corrida.**

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 5,96 (5,86 \| 5,97 \| 5,96) | 5,95 (6,11 \| 5,95 \| 5,94) | 6,95 | pasa |
| S8n | 8,46 (8,48 \| 8,18 \| 8,70) | 8,76 (8,36 \| 8,57 \| 10,46) | 9,76 | pasa |
| Y1 | 9,11 (8,75 \| 9,21 \| 9,11) | 8,85 (8,79 \| 9,09 \| 8,81) | 9,85 | pasa |
| Y2 | 8,88 (8,93 \| 8,93 \| 8,58) | 8,96 (9,10 \| 9,17 \| 8,62) | 9,96 | pasa |
| Z1 | 11,65 (11,79 \| 11,65 \| 11,07) | 11,25 (11,09 \| 11,30 \| 11,38) | 12,38 | pasa |
| Z2 | 15,48 (15,56 \| 15,11 \| 15,79) | 15,53 (15,47 \| 15,35 \| 15,87) | 17,08 | pasa |
| W1 | 3,28 (3,28 \| 3,35 \| 3,18) | 3,39 (3,09 \| 3,58 \| 3,33) | 4,39 | pasa |
| W2 | 6,06 (5,98 \| 6,50 \| 5,99) | 6,06 (6,06 \| 6,03 \| 6,28) | 7,06 | pasa |

- `--brn`: los 14 `.brn` dan igual en A y en B.
- **Tamaño (estable):** JS del build 674 279 → 677 580 bytes (+3301; con gzip 219 831 → 220 534, +703). Todo estable (4 símbolos, R2, carpetas, referencias); nada de desarrollo. El JS de arranque no cambia (86 112 bytes). **Freno +3 KB superado por 301 B, aceptado por Bruno: todo estable y en trozos diferidos.**

## R12 en reposo en la PC, AA (Temporizadores, T54) — 2026-12-15

**Criterio escrito antes de medir** (`docs/plan-T54.md` §3): **R12-0 decide**: en cada ventana válida, 0 cuadros y 0 turnos. **AA de CPU** por caso: la mediana de A y la de A' difieren ≤ máx(1 ms/s, 10 %); piso = la mayor diferencia. La CPU absoluta y por proceso informan.

**Cómo se midió:** `p2-arranque.ps1 -Equipo pc -Caso reposo`, 12:46–13:17. Exe del árbol de T54 con `0.1.9-t54.0` solo durante el build (menú de desarrollo); copia en `bornera-exes/t54/bornera-t54.exe` y el resultado completo en `bornera-exes/t54/p2-pc-reposo.txt`. 1 apertura de calentamiento y A A' A' A × 2 con el mismo exe. Casos: chica (X de 1 celda, 12 símbolos), grande (X de 200, 2400) y clic (chica, después de S1 y soltar). Por caso y apertura, 1 ventana de calentamiento y 3 de 10 s; antes de cada una, GC 2× y 1 s; durante la ventana, ninguna llamada por el puerto de depuración. CPU de Bornera y sus `msedgewebview2` por ciclos (`QueryProcessCycleTime` / 3201 MHz): `TotalProcessorTime` va de a 15,6 ms, 1,56 ms/s en 10 s. PC enchufada, «Mejor rendimiento», LegionSpace Performance; sin Edge ni Administrador de tareas; `SystemSettings` suspendido (57 de 57 hilos, 0 ms de CPU).

**Resultado: pasa.** R12-0: 108 ventanas válidas, 0 cuadros y 0 turnos; ninguna se repitió.

| Caso | A (ms/s) | A' (ms/s) | Diferencia | Admitida | AA |
|---|---:|---:|---:|---:|---|
| chica | 0,15 | 0,13 | 0,02 | 1,00 | pasa |
| grande | 0,38 | 0,37 | 0,01 | 1,00 | pasa |
| clic | 0,27 | 0,28 | 0,01 | 1,00 | pasa |

- **Piso de ruido de CPU en la PC: 0,02 ms/s** (n = 12 por rótulo y caso).
- **Por proceso (mediana, ms/s):** casi todo es el proceso principal de WebView2 (0,12–0,19); renderer 0,00–0,11; Bornera (Rust) 0,00.
- **Tamaño (estable):** JS de arranque 663 503 → 663 993 bytes (+490; tope +512). El trozo de R12 (3342 bytes) va aparte y solo se baja al tocar el ítem.

**Para T59 (informan; no cambian el juicio):**
- **Pico fijo de WebView2:** en cada apertura, la 1.ª ventana medida de «chica» da ~6 ms/s (5,8–6,3: renderer 3,2, crashpad-handler 1,3, browser 1,3) con 0 cuadros y 0 turnos. Cae a la misma hora después de abrir: es de WebView2, no de la app.
- **Calentamiento de «grande»:** 6,4–12,9 ms/s, casi todo del renderer, después de cargar la escena.
- **T59 juzga por mediana con ventana de calentamiento, igual que acá.** El AA de CPU de la netbook va en T59, en la misma sesión que su ABBA (`p2-arranque.ps1 -Equipo netbook -Caso reposo`).

## Netbook de la fase 6c (C2): 0.1.9-alpha.1 y P2 por etapas — 2026-12-14

**Criterio escrito antes de medir** (`docs/netbook-fase6c.md`): mediana de las 3 calientes ≤ tope; el máx. ≤ máx. admitido va aparte (uno aislado se informa; dos, no pasa). Y, Z y W informan, con «revisar» sobre 16,7 ms. P2: la causa es la etapa con más de la mitad de la diferencia; si ninguna, «repartido».

**Cómo se midió (Bruno):** el mismo `.msi` del borrador en las dos máquinas. Netbook 15:38–15:53, sin reiniciar desde hacía 8 días; PC 17:06–17:18. Edge 158 en las dos, «con disco».

**Resultado de la fila 1: pasa.** Las medianas pasan todas; **S8 tiene un máx. aislado** en la caliente 2 (71,8; admitido 55). Todo en ms.

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope (máx.) | Interfaz C1 | PC, mediana |
|---|---|---|---|---|---|
| S6 | 85,9 / 90,3 / 93,0 | **90,3** | 300 (330) | 94,6 | 17,5 |
| P1 | 1,8 / 1,9 / 9,1 | **1,9** | 50 (55) | 1,7 | 0,6 |
| S7 mediana / máx. | 0,6/0,7 · 0,7/1,2 · 0,6/1,2 | **0,6 / 1,2** | 5 / 16 | 0,6 / 1,2 | 0,3 / 0,4 |
| S8 | 32,4 / **71,8** / 32,0 | **32,4** | 50 (55) | 34,5 | 8,6 |
| S9 cuadro / gesto | 7,1/20,7 · 7,7/22,9 · 7,3/26,9 | **7,3 / 22,9** | 33 / 100 | 6,9 / 21,6 | 3,1 / 3,4 |
| S10 | 3,5 / 3,9 / 3,7 | **3,7** | 33 (36,3) | 3,3 | 1,5 |
| S11a | 211,9 / 214,2 / 221,5 | **214,2** | 1000 (1100) | 200,1 | 51,6 |
| S11b | 119,8 / 133,1 / 130,0 | **130,0** | 300 (330) | 117,0 | 24,8 |
| S12 | 101,6 / 67,7 / 71,7 | **71,7** | 300 (330) | 65,2 | 13,1 |
| S13 mediana (máx. informa) | 0,30 (1,6) / 0,30 (1,5) / 0,30 (1,7) | **0,30** | 5,5 | 0,30 | 0,10 |
| S14 | 1 / 1 / 1 | **1** | ≤ 1 | 1 | 1 |
| S1 (informa) | 104,3 / 120,2 / 116,9 | 116,9 | 300 | 112,1 | 18,9 |

- **S8:** las medianas de 20 clics son iguales en las tres (28,3 / 28,7 / 29,4): un solo clic lento, y sin repetirse en las frías (33,0 / 34,3 / 34,2).
- **S2–S5 y F pasan** en las seis corridas. **B pasa por la mediana**; B12 4,0 / 3,6 / 4,4 (mediana 4,0; tope 4,5) y falla en las tres frías (5,4 / 4,6 / 5,0), que informan. **B10 informa:** 120,2 / 135,9 / 134,6 (tope viejo 62,5; Interfaz C1 116,3).
- **Netlist de S12 (informa, máx.):** netbook 16,6 / 8,5 / 9,5; PC 3,5 / 5,4 / 3,4.
- **La PC pasa todo:** 34 de 34 en las seis corridas, y los topes de la PC.

**Y, Z y W (informan; mediana de las medianas de las 3 calientes):**

| Fila | Netbook | PC | N/PC | > 16,7 |
|---|---:|---:|---:|---|
| Y1 | 18,0 | 6,0 | 3,0 | revisar |
| Y2 | 31,7 | 8,5 | 3,7 | revisar |
| Z1 | 21,8 | 6,8 | 3,2 | revisar |
| Z2 | 52,9 | 14,4 | 3,7 | revisar |
| W1 | 7,0 | 2,3 | 3,0 | — |
| W2 | 21,6 | 5,7 | 3,8 | revisar |

Y2, Z2 y W2 son **200 clics seguidos**: por clic, 0,16 / 0,26 / 0,11 ms en la netbook. Y1 y Z1 son una entrada a Simular (1–2 cuadros, una vez). El cociente es el de siempre entre las dos máquinas (S6 5,2; S8 3,8).

### P2 por etapas
`p2-arranque.ps1`; medianas en ms. «Seguidas» y «fría», de 3 reinicios (3 + 9 aperturas por máquina).

| Etapa | Netbook fría | Netbook seguidas | PC seguidas | N/PC | Parte de la diferencia de P2 |
|---|---:|---:|---:|---:|---:|
| Proceso a página (antes de P2) | 1125,8 | 987,6 | 312,8 | 3,2 | — |
| **Página a JS bajado** | 618,7 | **569,2** | 52,5 | **10,8** | **78 %** |
| JS a configuración | 84,7 | 88,6 | 25,9 | 3,4 | 9 % |
| Configuración a nítido | 134,4 | 132,2 | 41,5 | 3,2 | 14 % |
| **P2** | 836,1 | 785,4 | 120,0 | 6,5 | |
| Total desde lanzar | 1973,6 | 1776,1 | 433,2 | 4,1 | |

- **Causa según el criterio: «Página a JS bajado».** Es 10,8 veces más lenta que en la PC, cuando las otras etapas van 3,2–3,4, lo mismo que el motor. También es la que varía (491–852 en las seguidas): explica los saltos de P2 entre aperturas.
- **No es el primer arranque tras reiniciar:** fría − seguidas = 51 ms, dentro de la variación (752–1075).
- **No es el perfil:** vacío 894,0 contra 1033,3 con el real, en la misma tanda.
- **No es el dibujo** ni la lectura de la configuración: las dos últimas etapas escalan como la CPU.
- **Puerto de depuración:** netbook 1033,3 con él contra 956,5 sin él (1025,5 / 613,1 / 956,5), **+8,0 %**: pasa de 5 %, pero la variación entre aperturas es mucho mayor y no se puede atribuir al puerto. PC 125,9 contra 120,2 (+4,7 %).
- **Sin saber:** qué parte de esa etapa es el HTML, la espera o la lectura de cada archivo; el script lee el HTML pero no lo muestra. **Sospecha, sin medir:** los dos trozos grandes (`nodes/2`, 262 KB, y el núcleo, 289 KB) no están entre los `modulepreload` de `index.html`, así que se piden recién cuando corre `app.js`.
- **Otras:** Defender no se midió (Bruno salteó la 3c). Antes de la página hay ~1 s en la netbook que P2 no cuenta. El intento de las 16:40 falló sin leer la página («En 60 s…»); causa sin confirmar (¿PowerShell como administrador?). No hay datos de esa corrida.

## «Probar» con Y, Z y W: tamaño del JS y escenas (fase 6c, C2a) — 2026-12-14

**Criterio escrito antes de medir** (`docs/plan-C2-fase6c.md`, ajustes 1 y 2 de Bruno): el JS principal no crece con C2a y `simular-node` da el mismo JSON y los mismos conteos de Y, Z y W. Si no, freno.

**Resultado: pasa.** Build de `35f80e1` (antes) y del árbol de C2a (después), los dos con la versión 0.1.8, bytes sin comprimir:

| Archivo de arranque | Antes | Después |
|---|---:|---:|
| `nodes/2` (la página: interfaz y banco) | 262 451 | 261 532 |
| `chunks/TPI43Iq4` (núcleo y motor) | 288 747 | 288 747 |
| los otros 8 | 86 690 | 86 690 |
| Trozo nuevo, solo al correr «Probar» | — | 6 940 |

- **Cómo no crece:** el primer intento sumaba ~600 bytes (el empaquetador partía el trozo del motor para compartirlo) y el segundo, 250 (el `import()` y sumar las filas). El trozo recibe el motor como argumento y se llevó las filas de S13 y S14 (`filasS13.ts`, mismo texto): el principal baja 919 bytes. Un test cuida que el trozo no importe nada compartido.
- **En el exe (WebView2 158, perfil temporal):** al abrir bajan los 10 archivos de siempre; el trozo, recién con «Probar».
- **Escenas:** JSON idéntico byte a byte (SHA-256 en `bancoSistemas.test.ts`) y los mismos conteos: Y 2000 + 2800, cargas 600 → 1000; Z 1800 + 4000, giros 0 → 200; W 1000 + 1400, cargas 200 → 600.
- **`simular-node` carga las escenas con Vite, no con un `import` de Node:** cargar un `.ts` con Node sube S8n, Y2, Z2 y W2 cerca de 10 % en todo el proceso (3 rondas intercaladas). Con Vite, igual que antes (Y2 8,9–9,0 contra 8,9–9,1; Z2 16,1–16,4 contra 16,3–16,8).
- **«Probar» en la PC (una apertura, informa; mediana fría / caliente, ms):** Y1 6,20 / 6,50; Y2 8,70 / 8,50; Z1 7,00 / 6,80; Z2 15,30 / 15,20; W1 2,40 / 2,30; W2 5,80 / 5,60. No son los de Node (otro motor de JS y otra versión).

## Cierre de la fase 6c (C1): ABBA final contra 0.1.8 — 2026-12-14

**Criterio escrito antes de medir** (`docs/plan-C1-fase6c.md`, §3; B en D-C1-2 y D-C1-3, con los ajustes de Bruno). A = `c3d85f0`; B = `v0.1.8` (`7656c80`) en un worktree. Exes `bornera-c1-a-c3d85f0.exe` y `bornera-c1-b-v0.1.8.exe`, con `0.1.8-c1ca.0` y `0.1.8-c1cb.0` solo durante el build. Misma sesión, Node 12:11 y WebView2 (158) 12:12–12:22. PC preparada por Bruno; el modo de energía no se verificó por comando.

**Resultado: B15 máx. no pasa (7,4 vs 6,1, tope 7,1): ruido con dato** (Bruno, opción A, sin repetir). Todo lo demás pasa.

**Node** (`simular-node --base`, 3 procesos por lado, 15 vueltas + 5 sin medir). S6n y S8n: A ≤ B + máx(1 ms, 10 %). Y1, Y2, Z1 y W1: A − B ≤ suma de T49–T53 + 1 ms. Z2 y W2 informan (causa conocida).

| Ítem | A (por proceso) | B (por proceso) | A − B | Tope de A − B | |
|---|---:|---:|---:|---:|---|
| S6n | 5,57 (5,19 \| 5,36 \| 5,95) | 6,76 (7,02 \| 6,81 \| 5,78) | −1,19 | 1,00 | pasa |
| S8n | 8,51 (8,42 \| 8,51 \| 8,59) | 8,52 (8,65 \| 8,45 \| 8,52) | −0,01 | 1,00 | pasa |
| Y1 | 8,91 (9,09 \| 8,67 \| 9,50) | 7,58 (7,46 \| 6,79 \| 8,93) | +1,33 | 2,22 | pasa |
| Y2 | 8,79 (8,79 \| 8,82 \| 8,74) | 8,18 (7,95 \| 8,43 \| 8,02) | +0,61 | 1,44 | pasa |
| Z1 | 11,01 (10,92 \| 10,62 \| 12,07) | 10,57 (11,11 \| 10,36 \| 10,39) | +0,44 | 1,29 | pasa |
| W1 | 3,26 (3,26 \| 3,72 \| 3,10) | 3,06 (2,87 \| 2,79 \| 3,61) | +0,20 | 0,76 | pasa |
| Z2 | 15,90 (15,90 \| 15,99 \| 15,46) | 11,15 (10,99 \| 11,13 \| 11,24) | +4,75 | — | informa |
| W2 | 6,01 (6,05 \| 5,94 \| 6,01) | 5,10 (4,95 \| 5,37 \| 5,04) | +0,91 | — | informa |

El script marca Y1 y Z2 «NO PASA» con su regla general (B + máx(1 ms, 10 %)); deciden los topes de arriba.

**WebView2** (`--interfaz --base-interfaz`, igualado, 3 bloques). Controles B15 y S1–S4: A ≤ B + máx(1 ms, 10 %); el resto, solo tope en A.

| Fila | B (0.1.8) | A (C1) | Límite o tope | |
|---|---:|---:|---:|---|
| **B15 máx.** (control) | 6,1 | 7,4 | 7,1 | **no pasa: ruido con dato** |
| B15 lentos (control) | 0 | 0 | ±1 | pasa |
| S1 (control) | 18,05 | 19,80 | 19,86 | pasa, por 0,06 ms |
| S2 mediana / máx. (control) | 0,2 / 0,3 | 0,2 / 0,3 | 1,2 / 1,4 | pasa |
| S3 (control) | 3,2 | 3,2 | 4,2 | pasa |
| S4 cuadro / gesto (control) | 2,1 / 2,4 | 2,0 / 2,3 | 3,1 / 3,4 | pasa |
| B1 1.º / 2.º (2.º informa) | 50,7 / 51,3 | 50,2 / 53,0 | 150 / 300 | pasa |
| B2 1.º / 2.º (2.º informa) | 9,5 / 9,9 | 9,6 / 9,9 | 40 / 80 | pasa |
| B10 | 21,5 | 21,4 | 25 | pasa |
| S5 | 48,9 | 46,9 | 100,0 | pasa |
| S6 | 17,4 | 17,3 | 54,5 | pasa |
| S8 | 9,2 | 9,1 | 16,7 | pasa (191 candidatas) |
| S11a / S11b | 52,3 / 25,2 | 51,4 / 25,0 | 181,8 / 54,5 | pasa |
| S12 | 13,9 | 14,8 | 54,5 y 1,5 × S6 (26,0) | pasa |
| P1, todas | 0,5 (53) | 0,5 (54) | — | 54 / 53 miniaturas |
| P1 por miniatura | 0,009 | 0,009 | B + 1 ms | pasa |
| P2 | 146,3 | 140,9 | — | informa |

- El resto también pasa: B3–B9, B11–B14 y B16 bajo su tope (0 lentos); S7 0,3 / 0,4, S9 3,3 / 3,5, S10 1,6, S13 0,1, S14 1; F1 ≤ 3,2, F2 ≤ 67,8, F3 ≤ 82,7 ms. A − B de las demás B: «igual» con D6b-C.
- **B15 máx. (encuadrar con F, 500), las 12 calientes y las 12 frías, por apertura:**

| | Frías | Mediana | Calientes | Mediana |
|---|---|---:|---|---:|
| B (0.1.8; aperturas 2, 3, 6, 7, 10, 11) | 5,9 · 6,0 · 5,9 · 5,9 · 5,9 · 5,9 | 5,9 | 6,1 · 6,1 · 6,1 · 6,1 · 8,2 · 8,8 | 6,1 |
| A (C1; aperturas 1, 4, 5, 8, 9, 12) | 5,8 · 5,8 · 6,1 · 6,0 · 5,9 · 6,1 | 5,95 | 5,7 · 8,8 · 6,0 · 8,9 · 6,0 · 9,2 | 7,4 |

- **Por qué «ruido con dato»:** el máximo cae en dos grupos en los dos exes, cerca de 6 y de 9 ms (en el alto, 3 de 6 en A y 2 de 6 en B), y la mediana queda entre los dos. Las frías son iguales. Entre `v0.1.8` y `c3d85f0` no cambió código de `src/render` ni de `src/ui` (solo tests). **Antecedente (T48, AA con el mismo exe):** sin igualar, B15 máx. 5,9 / 5,7; igualado, 8,9 / 9,1, en A y en B, con las frías en 5,6–6,6. La causa de los dos grupos no se conoce. Pendiente en `docs/ideas.md`: cómo se juzga B15 con el banco igualado.
- **S1, desglose (mediana por parte, B → A):** R4 0,70 → 0,75; netlist 3,00 → 3,05; iniciar 1,35 → 1,30; cuadro 13,50 → 14,55. Calientes: B 17,6 · 17,5 · 18,1 · 18,0 · 20,3 · 19,5; A 20,2 · 18,7 · 18,1 · 21,6 · 20,8 · 19,4. Sube el dibujo del cuadro, con `src/render` igual: sin causa, pendiente en `docs/ideas.md`.
- Heap tras la GC: 3,4 MB antes de la fría en los dos; 8,4 (A) y 8,3 (B) antes de la caliente. Aperturas de 51–52 s, salvo la 1.ª (A, 75 s).
- `--brn` contra 0.1.8 (antes de sumar `sistemas.brn`): de los 13, solo `biblioteca2` da distinto.

## Final de carrera conmutado en Node (fase 6c, T53) — 2026-12-10

**Criterio escrito antes de medir** (`docs/plan-T53.md`, §5): `node tests/bench/simular-node.mjs --base=<worktree de e06924a>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Sin escena nueva (D-T53-2 A: B no conoce el tipo y el cálculo no cambia; solo la netlist toma NA/NC por polo).

**Resultado: pasa los ocho en la 1.ª corrida.**

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n | 5,57 (5,51 \| 5,20 \| 6,66) | 5,45 (5,46 \| 5,19 \| 5,74) | 6,45 | pasa |
| S8n | 8,58 (8,68 \| 8,28 \| 8,68) | 8,62 (8,71 \| 8,75 \| 8,46) | 9,62 | pasa |
| Y1 | 9,34 (9,45 \| 9,34 \| 9,06) | 8,93 (9,21 \| 9,01 \| 8,87) | 9,93 | pasa |
| Y2 | 8,89 (8,99 \| 8,76 \| 8,65) | 8,65 (8,62 \| 8,65 \| 8,94) | 9,65 | pasa |
| Z1 | 10,93 (11,42 \| 11,31 \| 10,74) | 11,41 (11,41 \| 11,71 \| 11,17) | 12,55 | pasa |
| Z2 | 15,57 (15,25 \| 17,17 \| 15,49) | 15,67 (15,43 \| 15,89 \| 15,72) | 17,24 | pasa |
| W1 | 3,07 (3,07 \| 3,21 \| 3,05) | 3,27 (3,16 \| 3,68 \| 3,25) | 4,27 | pasa |
| W2 | 6,04 (6,04 \| 6,13 \| 6,00) | 6,09 (6,05 \| 6,09 \| 6,17) | 7,09 | pasa |

- `--brn`: los 13 `.brn` dan igual en A y en B.
- La miniatura nueva suma una a P1 (54 en vez de 53) en «Probar la fase 6»: se ve en C1/C2, no se midió acá.

## Sensor alimentado en Node (fase 6c, T52) — 2026-12-09

**Criterio escrito antes de medir** (`docs/plan-T52.md`, §4): `node tests/bench/simular-node.mjs --base=<worktree de d7923da>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Escena nueva W («sensores», `escenaSensores`): 200 celdas G → PNP (BN a L+, BU a M) → K1, con un NA de K1 a H1; 1000 + 1400 cables, 400 potenciales; cargas 200 → 600 al apretar los 200 B (igual en A y en B). W1 entrar, W2 apretar los 200 B.

**Resultado: la 1.ª corrida no pasó en W2; con la opción A de Bruno (un solo intento), la 2.ª pasa siete y W2 queda como causa conocida: solo informa (Bruno), como Z2 en T50.**

| Ítem | 1.ª A / B | 2.ª A (por proceso) | 2.ª B (por proceso) | Tope | 2.ª |
|---|---:|---:|---:|---:|---|
| S6n | 5,92 / 6,26 | 5,35 (5,39 | 4,85 | 5,28) | 5,32 (5,32 | 5,86 | 5,30) | 6,32 | pasa |
| S8n | 8,79 / 8,75 | 8,55 (8,77 | 8,29 | 8,55) | 8,91 (9,23 | 9,17 | 8,21) | 9,91 | pasa |
| Y1 | 8,95 / 9,70 | 8,93 (9,22 | 8,39 | 7,68) | 9,36 (9,86 | 9,35 | 8,54) | 10,36 | pasa |
| Y2 | 9,08 / 9,12 | 8,81 (8,81 | 8,73 | 8,81) | 8,99 (8,99 | 8,76 | 9,26) | 9,99 | pasa |
| Z1 | 11,14 / 12,24 | 11,12 (11,73 | 10,99 | 11,12) | 11,28 (11,76 | 12,04 | 10,63) | 12,41 | pasa |
| Z2 | 15,76 / 16,67 | 15,79 (16,52 | 15,96 | 15,48) | 16,11 (17,27 | 16,22 | 15,50) | 17,72 | pasa |
| W1 | 3,14 / 3,42 | 3,17 (3,37 | 3,26 | 3,15) | 3,21 (3,33 | 3,08 | 3,02) | 4,21 | pasa |
| W2 | **6,44** / 5,25 | 6,13 (6,18 | 6,11 | 5,97) | 5,11 (5,11 | 5,02 | 5,23) | 6,11 | **causa conocida** |

- **Causa de W2 (conocida):** el clic acciona los 200 B a la vez; en Play se mueve una bobina por cálculo, así que son 201 cálculos (200 K y el estable). En A el estado de la iteración tiene 400 elementos (200 K + 200 sensores, modo 6) en vez de 200, y cada cálculo revisa los 200 sensores (alimentación, polaridad y `pulsados`). A − B = 1,02 ms / 201 ≈ **5,1 µs por cálculo** (unos 25 ns por sensor y cálculo). Es el costo del modelo (el sensor entra en la iteración, D-T52-2 A), no un error.
- **Opción A (1.ª → 2.ª):** `mirar` ordenaba en cada cálculo la lista de lo que quiere cambiar por el orden natural de etiquetas; ahora la recorre ya en ese orden (`porRango`, la inversa de `rango`, en `preparar`). A − B en W2 bajó de 1,19 ms (5,9 µs por cálculo) a 1,02 ms. Oráculo y lotes al azar (Play y Pausa) siguen coincidiendo.
- `--brn`: de los 13 `.brn`, solo `biblioteca2` da distinto (el clic en B1 ya no enciende K1, Y1 ni M1 y repite el aviso de T51).

## Corriente (AC/DC) en Node (fase 6c, T51) — 2026-12-09

**Criterio escrito antes de medir** (`docs/plan-T51.md`, §4): `node tests/bench/simular-node.mjs --base=<worktree de 15242f1>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Escenas y control iguales a T50.

**Resultado: la 1.ª corrida no pasó en Y1 y la 2.ª en Y2; con los arreglos (decisiones de Bruno), la 3.ª pasa los seis.**

| Ítem | 1.ª A / B | 2.ª A / B | 3.ª A (por proceso) | 3.ª B (por proceso) | Tope | 3.ª |
|---|---:|---:|---:|---:|---:|---|
| S6n | 6,85 / 6,61 | 6,66 / 6,29 | 6,07 (6,85 \| 6,63 \| 5,98) | 6,27 (6,07 \| 6,48 \| 6,27) | 7,27 | pasa |
| S8n | 8,65 / 8,47 | 8,78 / 8,80 | 8,71 (8,77 \| 8,71 \| 8,54) | 8,50 (8,74 \| 8,57 \| 8,43) | 9,50 | pasa |
| Y1 | **9,68** / 8,39 | 9,34 / 9,37 | 9,58 (9,06 \| 9,58 \| 10,10) | 8,79 (8,55 \| 9,00 \| 9,08) | 9,79 | pasa |
| Y2 | 9,34 / 8,48 | **9,54** / 8,35 | 9,04 (9,04 \| 9,04 \| 8,97) | 8,53 (8,53 \| 8,47 \| 8,53) | 9,53 | pasa |
| Z1 | 11,85 / 12,00 | 11,83 / 11,91 | 12,35 (12,26 \| 11,83 \| 12,57) | 11,73 (11,43 \| 11,73 \| 11,74) | 12,90 | pasa |
| Z2 | 16,23 / 15,82 | 16,00 / 15,72 | 16,09 (16,22 \| 16,33 \| 15,89) | 16,13 (16,00 \| 16,53 \| 15,92) | 17,74 | pasa |

- **Diagnóstico de Y1 (no juicio):** A y B intercalados en un proceso, escena Y, mediana A − B: validar +0,01 / +0,02, `armarNetlist` +0,70 / +0,31, entrar (iniciar) +0,14 / +0,13 (100 / 300 vueltas). Arreglo (opción A de Bruno): `corriente` y `corrienteSalida` en todas las definiciones (undefined por defecto, en el mismo objeto) y la corriente por sistema en un arreglo, sin un Map por etiqueta. Después: `armarNetlist` +0,08 / 0,00; iniciar +0,18 / +0,15.
- **Diagnóstico de Y2 (no juicio):** B, A sin y A con la lista propia de cargas que rechazan (`netlist.rechazan`, decisión de Bruno), intercalados, 200 vueltas: Y2 A − B +0,48 sin la lista y +0,59 con ella; Y1 +0,16 / +0,15. En un proceso la lista no mejora Y2 (en la escena Y la revisan 400 de 1000 cargas, las entradas de los mono). La 3.ª corrida pasa con la regla fijada; la medida más fina de lo que suma T51 en Y2 es ~+0,5 ms en un proceso, bajo el piso de 1 ms.
- `--brn`: de los 13 `.brn`, solo `biblioteca2` da distinto (B1 en T1 no enciende y avisa «B1 es de continua: no anda con alterna»; con el clic, K1, Y1 y M1 encienden igual hasta T52), con y sin la lista.

## Salidas condicionadas en Node (fase 6c, T50) — 2026-12-09

**Criterio escrito antes de medir** (`docs/plan-T50.md`, §5): `node tests/bench/simular-node.mjs --base=<worktree de f54853f>`, 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir), misma sesión. Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Escena nueva Z («trifásica», `escenaTrifasica`): 200 celdas trifásica → Q → T 3F → T 3F → KM → M, con S1 y autorretención en el 2.º T; 1800 + 4000 cables, 1603 potenciales; motores 0 → 200 en horario al apretar los S1 (igual en A y en B). Z1 entrar, Z2 apretar los 200 S1.

**Resultado: Z2 no pasa; los otros cinco pasan. Decisión de Bruno: opción C, causa conocida, sin código nuevo.**

| Ítem | A (por proceso) | B (por proceso) | Tope | |
|---|---:|---:|---:|---|
| S6n entrar (S6) | 7,46 (6,07 \| 5,86 \| 9,55) | 6,68 (6,16 \| 5,84 \| 8,18) | 7,68 | pasa |
| S8n clic (S8) | 9,23 (8,82 \| 9,06 \| 9,96) | 9,27 (8,92 \| 8,99 \| 9,62) | 10,27 | pasa |
| Y1 entrar («sistemas») | 10,09 (9,19 \| 9,15 \| 13,28) | 9,77 (9,77 \| 8,98 \| 12,41) | 10,77 | pasa |
| Y2 apretar 200 S1 | 8,98 (8,51 \| 8,30 \| 9,45) | 9,87 (9,41 \| 7,94 \| 11,25) | 10,87 | pasa |
| Z1 entrar («trifásica») | 12,98 (12,86 \| 12,09 \| 14,75) | 12,67 (11,81 \| 10,72 \| 15,05) | 13,93 | pasa |
| Z2 apretar 200 S1 | 17,69 (17,69 \| 16,08 \| 19,22) | 11,87 (11,50 \| 11,00 \| 14,24) | 13,06 | **no pasa** |

- **Causa de Z2 (causa conocida, opción C de Bruno):** +5,8 ms en 201 cálculos, ≈ 29 µs por cálculo con 400 T. Cada T está detrás de una Q (TX) o de otro T (TY): ninguno entra en la base de `preparar` (solo entradas por cables), y la cola vuelve a encender los 400 en cada cálculo. La cola es lineal, ~72 ns por encolado: 400 encolados al entrar y 80 400 con los 200 S1, sin pasadas (diagnóstico en Vitest y humo `t50`). B no calcula primarios. Optimización posible en `docs/ideas.md` (protecciones cerradas en la base).
- **C1:** Z2 en la netbook solo informa (Bruno, 2026-12-09).
- El 1.er intento no llegó a medir: el worktree de B no tenía `.svelte-kit/tsconfig.json` (`svelte-kit sync`). No cuenta como corrida.
- `--brn`: los 13 `.brn` dan lo mismo en A y en B (entrar y cada pulsador solo).
- Cadena de 50 T (`condicionadas.test.ts`, informa): entrar por cables 1,43 ms, sin encolados; con S1 en la entrada, pulsar 0,21 ms, 50 encolados.

## Sistemas por fuente en Node (fase 6c, T49) — 2026-12-07

**Criterio escrito antes de medir** (`docs/plan-T49.md`, §4): `node tests/bench/simular-node.mjs --base=<worktree de 213af9d>`, el mismo archivo para A y B (cada lado carga el código de su raíz), 3 procesos por lado en orden ABBAAB, 15 vueltas medidas (+5 sin medir). Por ítem, mediana de A ≤ B + máx(1 ms, 10 %); si uno no pasa, decide Bruno. PC, Node. Escenas: S6 2000 + 3519 cables; S8 191 candidatas; «sistemas» 2000 + 2800 cables, 1202 potenciales, 601 sistemas, encendidas 600 → 1000 al apretar los S1.

**Resultado: la 1.ª corrida no pasó en Y1; con el arreglo (opción A de Bruno), la 2.ª pasa los cuatro.**

| Ítem | 1.ª A | 1.ª B | Tope | 1.ª | 2.ª A (por proceso) | 2.ª B (por proceso) | Tope | 2.ª |
|---|---:|---:|---:|---|---:|---:|---:|---|
| S6n entrar (S6) | 6,83 | 7,73 | 8,73 | pasa | 6,71 (5,99 \| 6,36 \| 8,04) | 6,50 (5,90 \| 7,84 \| 6,50) | 7,50 | pasa |
| S8n clic (S8) | 8,48 | 8,47 | 9,47 | pasa | 8,93 (8,63 \| 9,28 \| 8,85) | 8,35 (8,43 \| 8,27 \| 8,29) | 9,35 | pasa |
| Y1 entrar («sistemas») | 9,54 (8,96 \| 8,55 \| 10,69) | 8,09 | 9,09 | **no pasa** | 9,45 (9,77 \| 11,05 \| 8,08) | 9,32 (10,21 \| 8,16 \| 10,28) | 10,32 | pasa |
| Y2 apretar 200 S1 | 9,64 | 8,86 | 9,86 | pasa | 10,08 (10,23 \| 10,63 \| 9,44) | 9,32 (9,77 \| 8,45 \| 9,69) | 10,32 | pasa |

- **Antes de tocar el núcleo**, una corrida con el mismo código en los dos lados dio S6n 8,04 / 7,64, S8n 8,37 / 8,59, Y1 8,33 / 9,04 e Y2 8,83 / 8,99 (A / B): pasa.
- **Causa de Y1 (diagnóstico, no juicio):** A y B intercalados en un mismo proceso, 100 vueltas. `armarNetlist` de «sistemas»: A 8,06, B 6,17 (+1,9 ms); el de S6: 3,60 y 3,57; iniciar el motor: 0,59 y 0,52. La suba era ordenar las 600 etiquetas de sistema con `compararEtiquetas` (y un segundo Map). Numerados por primera aparición en los potenciales, ya ordenados, `armarNetlist` de «sistemas» da A 6,93, B 6,59 (+0,34 ms). El orden queda determinista (test con los cables y los componentes en otro orden) y ningún uso dependía del orden por etiqueta.
- **Ruido:** entre procesos, Y1 va de 8,1 a 11,1 ms en los dos lados, y la mediana de B subió de 8,09 a 9,32 entre corridas. La 2.ª pasa por la regla fijada; la medida más fina de lo que suma T49 es el +0,34 ms del diagnóstico en un proceso.
- `--brn`: los 13 `.brn` dan lo mismo en A y en B (entrar y cada pulsador solo).

## Banco con la misma carga previa y GC (fase 6c, T48) — 2026-12-07

**Criterio escrito antes de medir** (`docs/plan-T48.md`, §4): AA en WebView2 con el mismo exe en A y en B, `probar-webview2.mjs --exe=X,X --interfaz` (A corre «Probar la fase Interfaz», B «Probar la fase 6b»), 3 bloques, fría + caliente. X = `bornera-t48.exe`, compilado de `f34b39b` en un worktree temporal con la versión `0.1.8-t48.0` solo para el build (menú de desarrollo); la app no cambia. M1 y M2 en la misma sesión, M1 primero (07:42–07:51 y 07:51–08:00). PC enchufada, «Mejor rendimiento», LegionSpace Performance; sin Edge, Administrador de tareas ni Configuración; 0 `msedge`.
- **M1** (`--sin-igualar`, como antes de T48, informa): ¿B1 2.º o B16 por gesto «sube»?
- **M2** (igualada, decide): pasa si ninguna fila de B1–B16 sube con la regla D6b-C. Si M1 sube y M2 pasa: «causa supuesta con indicio»; si M1 no sube: «supuesta, no confirmada».

**Resultado: M2 pasa (nada sube) y M1 reprodujo la suba de B1 2.º → causa supuesta con indicio (AA T48).** B16 no subió en M1, así que para B16 no hay indicio.

| Fila | M1 B | M1 A | Rango M1 B \| A | M1 | M2 B | M2 A | Rango M2 B \| A | M2 |
|---|---:|---:|---|---|---:|---:|---|---|
| B1 1.º | 49,6 | 53,7 | 47,7–50,9 \| 51,5–56,8 | igual (+8 %) | 51,9 | 50,9 | 46,1–53,8 \| 47,3–53,4 | igual |
| B1 2.º | 50,9 | 59,2 | 48,3–52,4 \| 54,5–67,3 | **sube (+16 %)** | 54,3 | 52,9 | 46,8–62,0 \| 47,7–62,0 | igual |
| B16 por gesto | 9,1 | 9,0 | 8,7–9,1 \| 8,7–9,4 | igual | 10,3 | 10,2 | 10,1–10,7 \| 9,7–11,3 | igual |
| B15 máx. | 5,9 | 5,7 | 5,6–8,3 \| 5,5–5,9 | igual | 8,9 | 9,1 | 8,8–9,3 \| 8,8–9,5 | igual |

Heap usado antes de cada corrida (MB, mediana y rango de 6 aperturas por exe):

| | Fría A | Fría B | Caliente A | Caliente B |
|---|---|---|---|---|
| M1, sin GC | 4,0 | 4,0 | 22,1 (20,8–24,6) | 18,3 (16,3–47,6) |
| M2, tras la GC | 3,4 | 3,4 | 7,8 (7,8–7,8) | 7,8 (7,8–7,9) |

- En M1, A tiene la misma firma que en C1 contra 0.1.7: la fría de A da B1 2.º mediana 52,4 (cerca de B, 50,9) y la caliente, 59,2. Con la carga igualada (M2) la diferencia desaparece.
- **La carga previa también cambia los niveles absolutos.** En M2, con la 6b antes en los dos, B15 máx. pasa de ~5,8 a ~9,0, B16 de 9,0 a 10,2 y B1 2.º se abre (46,8–62,0), igual en A y en B. Las frías de B15 (solo el calentamiento) siguen en 5,6–6,6. El heap tras la GC queda igual (7,8 MB) y aun así suben: no es solo memoria viva. Por eso un ABBA igualado no se compara con filas anteriores a T48.
- El resto pasa en M1 y en M2: S1–S5, S6 17,1 / 17,6, P1 0,5, P2 143,3 / 139,1 (B 140,6 / 139,4), S7, S8 9,3, S9 3,1–3,3, S10 1,6, S11a 51,7 / 54,2, S11b 24,6 / 26,9, S12 14,1 / 13,7, S13 0,1, S14 1, F1–F3. En M2, las frías de A no traen S9–S14 (corren la 6b): esas filas quedan sin frías (`friasCon`).
- Aperturas: A 47–50 s y B 39–47 s; ninguna larga.

## Cierre de la fase Interfaz (C1): netbook y PC el mismo día — 2026-12-06

**Criterio escrito antes de medir:** `docs/plan-C1.md` y `docs/netbook-interfaz.md`. Mediana de las 3 calientes ≤ tope; máx. ≤ tope + máx(1 ms, 10 %) aparte. S13 ≤ 5,5 (D-2), S14 ≤ 1. B por la mediana contra los topes de la netbook. Informan S1, P2, las frías, B10 (criterio de la C3 de 6a), el desglose de S12, el modo liviano y la memoria.

**Cómo se midió (Bruno):** exe suelto `bornera-i5d2-final.exe` (`a492d4c`, `0.1.8-alpha.1`) en las dos máquinas, sin instalar (D-1). Configuración restablecida antes (fila 0b). Netbook 13:18–13:50, PC 16:02–16:08; Edge 158 en las dos; «con disco». Netbook 1024×600, lienzo de S13 1118 × 599 px. Filas 0, 0b, 1b, 2, 3, 4 y 6: pasan (Bruno). En la PC, `pc3-caliente.txt` quedó vacío: la PC tiene 2 calientes.

**Resultado: pasa.** Ninguna fila juzgada falla. Todo en ms.

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope (máx.) | 6b C3 | PC cal. 1 / 2 |
|---|---|---|---|---|---|
| S6 | 90,6 / 94,6 / 108,7 | **94,6** | 300 (330) | 104,5 | 17,6 / 20,2 |
| P1 | 1,6 / 1,9 / 1,7 | **1,7** | 50 (55) | 3,8 | 0,5 / 0,5 |
| S7 mediana / máx. | 0,6/0,8 · 0,7/1,5 · 0,6/1,2 | **0,6 / 1,2** | 5 / 16 | 0,6 / 0,9 | 0,2/0,4 · 0,2/0,3 |
| S8 | 37,2 / 30,7 / 34,5 | **34,5** | 50 (55) | 44,0 | 9,9 / 10,2 |
| S9 cuadro / gesto | 6,9/20,9 · 6,7/26,3 · 6,9/21,6 | **6,9 / 21,6** | 33 / 100 | — | 3,1/3,3 · 3,4/3,6 |
| S10 | 3,3 / 3,5 / 3,3 | **3,3** | 33 (36,3) | — | 1,9 / 1,5 |
| S11a | 200,1 / 218,6 / 199,0 | **200,1** | 1000 (1100) | — | 52,5 / 51,7 |
| S11b | 116,5 / 132,4 / 117,0 | **117,0** | 300 (330) | — | 24,4 / 24,5 |
| S12 | 65,2 / 70,6 / 61,4 | **65,2** | 300 (330) | — | 13,3 / 13,4 |
| S13 mediana (máx. informa) | 0,30 (1,5) / 0,30 (13,5) / 0,30 (15,7) | **0,30** | 5,5 | — | 0,20 / 0,20 |
| S14 | 1 / 1 / 1 | **1** | ≤ 1 | — | 1 / 1 |
| S2 máx. | 0,5 / 0,5 / 0,5 | 0,5 | 16 | 0,7 | 0,3 / 0,3 |
| S3 | 8,6 / 9,3 / 11,5 | 9,3 | 50 | 8,8 | 3,1 / 3,2 |
| S4 cuadro / gesto | 5,2/9,6 · 5,4/5,9 · 5,1/5,8 | 5,2 / 5,9 | 33 / 100 | 5,7 / 6,1 | 1,9/2,2 · 2,2/2,5 |
| S5 | 125,4 / 124,2 / 115,8 | 124,2 | 300 | 125,2 | 55,3 / 47,8 |
| F1 / F2 / F3 máx. | 3,7/185,2/161,1 · 6,2/110,5/166,4 · 4,0/170,0/156,5 | 4,0 / 170,0 / 161,1 | 50 / 1000 / 3000 | 3,9 / 146,0 / 178,6 | ≤ 2,9 / 66,4 / 56,3 |
| S1 (informa) | 94,6 / 114,9 / 112,1 | 112,1 | 300 | 108,5 | 17,9 / 17,8 |
| P2 (informa, por apertura) | 651,0 / 1045,7 / 948,5 | 948,5 | — | 1226,2 | 130,5 / 124,1 / 128,1 → 128,1 (6b: 137,6) |

- **B10 informa** (criterio de la C3 de 6a): netbook 113,8 / 136,4 / 116,3, mediana 116,3 (6b 129,5; 6a 118,6). Pasa de 62,5 en todas.
- **B12 en el borde en la netbook:** calientes 4,0 / 4,5 / 4,1 (mediana 4,1; tope 4,5); fría 3 4,6 (las frías informan). Otras B: pasan por la mediana; B6 1 lento en las frías 1 y 2 (informa).
- **Desglose de S12 (informa):** netlist máx. netbook 14,5 / 9,8 / 10,7 (mediana 10,7); PC 3,6 / 3,4. El +0,45 ms de I4b en la PC no se distingue a esta escala.
- **S8 bajó a 34,5** (69 % del tope; 6b 44,0, 88 %). 191 candidatas por clic.
- **P2:** netbook 948,5 contra 1226,2 en la 6b; PC 128,1 contra 137,6. El acumulado de la fase (≈ +10 ms en la PC, I5a–I5c) no se ve; exe suelto contra `.msi` de la 6b: no comparables. No se investiga (`plan-C1.md`).
- **Modo liviano (informa, no comparable):** apertura 4, S6 77,1, S10 3,3, S13 0,30 (máx. 0,80). El lienzo de S13 medía 930 contra 1118 px: otra disposición de paneles.
- **Marca de configuración:** no sale en «Probar»; queda la de la PC (0,7 ms, I5d1).

**Memoria en la netbook (informa; 8 GB, Administrador de tareas › Detalles, 10 s después de abrir).** Suma de `bornera-i5d2-final.exe` y sus `msedgewebview2.exe` (los de `--webview-exe-name=bornera-i5d2-final.exe`; los de `SearchHost.exe` aparte):

| Archivo | Procesos | Privado activo | Confirmación |
|---|---|---|---|
| `memoria-una.brn` (2000 + cables, 1 hoja) | 7 | 148,8 MB | 194,0 MB |
| `memoria-hojas.brn` (4 hojas de 500, visitadas) | 6 | 119,8 MB | 188,0 MB |

- En «una» apareció el crashpad de Bornera (2,0 / 3,3 MB); en «hojas» no estaba en la lista. La GPU varía entre aperturas (38 / 56 MB privado): el 4 / 1 no es comparable con D13.
- En la PC (`memoria-hojas.mjs`, privada de WebView2 y JS tras GC, mediana de 3): 221,1 / 219,6 MB y 12,1 / 12,6 MB, 4 / 1 = 0,99 / 1,04 (tope 1,50): pasa.
- **Con 4 GB (msconfig):** abre, simula y guarda sin error; después volvió a 8 GB (comprobado). Sin cifrado (`manage-bde`). La lectura de memoria con 4 GB (1,2 MB, solo `bornera.exe`) no vale; queda como prueba de funcionamiento.

## Cierre de la fase Interfaz (C1): ABBA final contra 0.1.7 — 2026-12-06

**Criterio escrito antes de medir** (`docs/plan-C1.md`, D-3): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz` (A corre «Probar la fase Interfaz», B «Probar la fase 6b»), 3 bloques, fría + caliente. A = `bornera-i5d2-final.exe` (`a492d4c`); B = `bornera-b-v0.1.7-alpha.1.exe`, compilado en un worktree limpio en el tag `v0.1.7-alpha.1` (`622d66b`). **P2 solo informa** (la fase sumó ≈ +10 ms, conocido); el resto con la regla vigente (B1–B16 D6b-C, B2 por mediana a mano; S, P1 y F por tope y no regresión donde B la tiene; S9–S14 por tope). Perfil sin `bornera.config`, `bornera.tema` ni `bornera.reglas`; 0 `msedge`.

**Resultado: no pasa por B1 2.º y B16 por gesto; causa supuesta: carga previa de S9–S14 en A (GC), no es del código.** Todo lo demás pasa.

| Fila | B (0.1.7) | A (final) | Rango B | Rango A | Juicio |
|---|---:|---:|---|---|---|
| B1 2.º (máx. del paso de duplicar) | 51,9 | 59,3 | 47,6–57,5 | 54,8–63,5 | sube (+14 %) |
| B16 por gesto | 8,8 | 10,3 | 8,5–11,7 | 9,1–14,9 | sube (+17 %); 0 lentos |
| B2 2.º | 12,4 | 13,6 | | | sube; informa (B2 por mediana: B2 1.º 12,0 → 12,6, igual) |
| B10 | 22,6 | 22,1 | | | igual |
| S6 | 18,3 | 17,3 (máx. 19,1) | | | pasa (54,5; no regresión 20,1) |
| P1 | 0,6 | 0,5 | | | pasa |
| P2 (informa) | 148,1 | 145,3 | | | no sube |
| S1 (informa, R-A) | 17,7 | 19,2 | | | por tope pasa (54,5) |

- Pasan además S2–S5, S7 0,3 / 0,4, S8 9,6 (191 candidatas), S9 3,5 / 3,8, S10 1,5, S11a 54,1, S11b 25,9, S12 13,6 (≤ 1,5 × S6 = 26,0; desglose R4 0,8 · netlist 3,8 · iniciar 1,0 · cuadro 8,5), S13 0,1, S14 1; F1 ≤ 3,3, F2 ≤ 66,5, F3 ≤ 84,4 ms.
- **Investigación (Bruno, opción A, sin ABBA nuevo).** En el ABBA, «B1 1.º / 2.º» son la mediana y el máximo del paso de duplicar (pocos pasos por corrida: el máximo depende de un solo valor).
  - **Node** (`Editor` de la app, `documentoBancoCables(2000)`, sin dibujo; 5 tandas intercaladas de 40 vueltas): duplicar mediana 68,9 (v0.1.7) / 68,3 (HEAD), máx. ~100 en los dos; borrar uno 1,17 / 1,10. **Igual.** Una 1.ª tanda de 3 × 20 dio HEAD más alto en 2 de 3 (78 y 83 contra 71); con las 5 siguientes se fue: ruido.
  - **Chrome headless** (`npm run bench`, mismo `escenarios.ts`, con dibujo; 5 rondas intercaladas): B16 por gesto 8,4 / 8,4; duplicar paso mediana / máx. 51,8 / 59,5 contra 51,9 / 56,4. **Igual.**
  - **Código:** en Editar, `dibujarDinamico` solo suma una comparación (`_disparados.length`, I2); `src/render` no agrega trabajo por cuadro. «Probar» usa el editor propio del banco: Propiedades, barra de estado, pestañas y Componentes no lo siguen.
  - **Causa supuesta (no verificada):** el estado de la página en WebView2 (memoria y GC). En cada apertura, la caliente de A viene después de una fría que corrió S9–S14 (documentos de 2000 en varias hojas); B no los tiene. La fría de A (tras el calentamiento, solo B1–B16) dio B1 2.º 54,8, cerca de B; la caliente, 59,3. En B16 la pista no se ve (fría de A 10,8).
- **En la netbook no se nota:** B1 150–167 ms contra 375 / 750; B16 0 lentos.
- **Las mismas filas fallaron en I2 e I5c** y se dieron por ruido.
- Pendiente del banco en `docs/ideas.md`: que A y B lleguen a B1–B16 con la misma carga previa y GC forzadas o marcadas (tarea aparte).

## Tipografía IBM Plex Sans (fase Interfaz, I5c) — 2026-12-05

**Criterio escrito antes de medir** (`docs/plan-I5c.md` §4 y §7): ABBA `--interfaz --base-interfaz` (3 bloques) contra `32ab1bb`, regla vigente (piso ≤ 1 ms, lentos ±1). **P2: mediana A − mediana B ≤ 5 ms en ambas tandas** (excepción explícita al piso de 1 ms; si falla, frenar). Lienzo de A igual al de B (±1 px). Más `npm run bench` y memoria D13 con A y con B (informa).

**Cómo se midió:** B `460ab27b…` (`32ab1bb`, worktree sin editar); A `0f4b33d9…` (tandas 1 y 2) y `5402b5ad…` (tanda 3: suma la regla CSS del buscador). `tauri build --no-bundle` con `0.1.8-alpha.1`, Edge 158. **Lienzo A y B 776 × 478** (dpr 1,25), ventana normal en los dos. Sin `msedge` headless ni otra Bornera.

**Tanda 1 pasa completa; tanda 2 no pasa B1 2.º** (53,1 → 60,0; rangos B 48,8–56,0, A 52,5–67,4; «Duplicar todo» no usa la letra de la interfaz); **tanda 3, con el exe final, pasa completa**: ruido supuesto.

| Fila | T1 B / A | T2 B / A | T3 B / A | Juicio |
|---|---|---|---|---|
| P2 | 146,9 / 144,3 | 145,4 / 137,8 | 144,3 / 139,9 | A − B ≤ 5 ms: pasa en las tres |
| P1 | 0,5 / 0,5 | 0,5 / 0,5 | 0,5 / 0,5 | pasa |
| S6 | 17,1 / 16,9 | 16,9 / 16,7 | 17,4 / 16,7 | pasa |
| S12 | 13,4 / 13,5 | 13,3 / 13,2 | 13,4 / 13,4 | pasa |
| S13 | 0,1 / 0,1 | 0,1 / 0,1 | 0,1 / 0,1 | pasa |
| S14 | 1 / 1 | 1 / 1 | 1 / 1 | pasa |
| S1 (informa, R-A) | 18,0 / 17,6 | 18,0 / 17,8 | 19,6 / 18,8 | por tope pasa (54,5) |

**`npm run bench`** (1366×768, Edge 158, software): 0 cuadros lentos; F1 3,0 ms (tope 9). I5c no toca `render/`.

**Memoria D13** (mediana de 3 aperturas, 1 / 4 hojas): A JS 12,1 / 12,5 MB, privada 210,2 / 211,6 MB; B JS 12,0 / 12,5 MB, privada 210,2 / 211,6 MB. Las woff2 suman 61 504 B.

## Reglas, barra de estado y tema oscuro (fase Interfaz, I5b2) — 2026-12-05

**Criterio escrito antes de medir** (`docs/plan-I5b.md` §16): ABBA `--interfaz --base-interfaz` (3 bloques) contra `f3f62e9`, con las reglas a la vista en A. Lo de siempre más **S13** (redibujar las dos reglas por cuadro, pan y zoom de la escena 2000 + cables en la ventana real: mediana ≤ 1 ms en la PC, el máx. informa; B sin reglas = 0) y **S14** (actualizaciones de la barra de estado por cuadro con 3 pointermove: máx. ≤ 1). Lienzo de A igual al de B (±1 px) para P2. Windows en oscuro.

**Cómo se midió:** A `ee305ebf…` (árbol de I5b2, `--config` de ventana 1040×616 solo para medir); B `784b37f9…` (`f3f62e9`, worktree sin editar, ventana normal). Los dos `tauri build --no-bundle` con `0.1.8-alpha.1`, Edge 158. **Lienzo A 792 × 494, B 792 × 494** (dpr 1,25), medido en los dos exes. Windows ya en oscuro. Sin `msedge` ni otra Bornera.

**Pasa a la primera (12:20–12:30):** calientes «nada sube», ningún «repetir».

| Fila | B / A | Juicio |
|---|---|---|
| P1 | 0,5 / 0,5 | pasa |
| P2 | 142,6 / 146,7 | pasa (límite 156,9) |
| S6 | 17,4 / 17,4 | pasa |
| S12 | 13,9 / 14,2 | pasa |
| S13 | — / 0,1 (máx. 0,4) | pasa (tope 1 ms de mediana) |
| S14 | — / 1 | pasa (máx. ≤ 1) |
| S1 (informa, R-A) | 18,7 / 18,4 | por tope pasa (54,5) |

**`npm run bench`** (1366×768, Edge 158, software): 0 cuadros lentos en las 4 escenas; F1 2,8 ms (tope 9). I5b2 toca `render/vista.ts` solo para escuchar el tema por `data-tema`.

## Menú y barra de íconos (fase Interfaz, I5b1) — 2026-12-05

**Criterio escrito antes de medir** (`docs/plan-I5b.md` §10 y ajuste 3): ABBA `--interfaz --base-interfaz` (3 bloques) contra `5f4f192`. B1–B16, S1–S12, P1 (A ≤ B + 1 ms) y P2 (A ≤ B + máx(1 ms, 10 %)) con la regla vigente. Repetición como I5a. Antes: lienzo de A igual al de B (±1 px) o frenar; Windows en oscuro; sin `msedge`. Más `npm run bench`.

**Cómo se midió:** A `8027d813…` (árbol de I5b1, `--config` de ventana 1024×617 solo para medir: con 618 daba lienzo 513,2); B `eec334ac…` (`5f4f192`, worktree sin editar con `node_modules` enlazado y el `target` del repo). Los dos `tauri build --no-bundle` con `0.1.8-alpha.1`, Edge 158. **Lienzo A 792 × 511,6, B 792 × 512** (dpr 1,25). Windows ya en oscuro (apps y sistema). Sin `msedge`, otra Bornera ni servidor (6 `msedgewebview2` de otras apps). B1–B16 y las S usan lienzos fuera de pantalla de tamaño fijo: no dependen de la ventana; sí P2.

**1.ª (11:25–11:34): no pasa B5 2.º** (2,5 → 4,0; rango A 2,2–7,5). Todo lo demás pasa. **Repetición (11:35–11:44): pasa completa** (B5 2.º 2,9 → 2,3; B2 2.º 10,3 → 11,4 «sube», informa: decide B2 1.º, 9,9 → 10,3 igual): «ruido supuesto».

| Fila | 1.ª B / A | Repetición B / A | Juicio |
|---|---|---|---|
| P1 | 0,5 / 0,6 | 0,5 / 0,5 | A ≤ B + 1 ms: pasa |
| P2 | 143,3 / 146,3 | 140,3 / 145,0 | pasa (límites 157,7 y 154,3) |
| S6 | 18,9 / 17,1 | 18,6 / 17,1 | pasa |
| S12 | 13,2 / 13,2 | 13,6 / 13,2 | pasa |
| S1 (informa, R-A) | 19,9 / 20,4 | 20,5 / 18,6 | por tope pasa (54,5) |

**`npm run bench`** (1366×768, Edge 158, software): 0 cuadros lentos en las 4 escenas (100, 500, 2000 y 2000 + 3000 cables); F1 2,7 ms (tope 9). I5b1 no toca `render/`.

## Panel Componentes (fase Interfaz, I5a) — 2026-12-05

**Criterio escrito antes de medir** (`docs/plan-I5a.md` §10, con los ajustes de Bruno): ABBA `--interfaz --base-interfaz` (3 bloques) contra `4413133`. B1–B16, S1–S12 y P2 con la regla vigente (controles B15, S1–S4). **P1: A ≤ B + 1 ms** (mediana de las calientes); el tope 9,1 informa. Una repetición: si pasa, «ruido supuesto»; si falla la misma fila, frenar; si falla otra, revisar el diff sin medir y avisar. Antes: el ancho del lienzo en A y en B con la ventana del banco; si difiere, frenar.

**Cómo se midió:** A `983ee2a0…` (árbol de I5a); B `d3448b4f…` (`4413133`, worktree sin editar con `node_modules` enlazado, `svelte-kit sync` y el `target` del repo). Los dos `tauri build --no-bundle` con `0.1.8-alpha.1`. Lienzo 792 × 512 en los dos (ventana 1024 × 600, dpr 1,25). Sin `msedge`, otra Bornera ni servidor (6 `msedgewebview2` de otras apps). Sin `npm run bench` (no toca `render/`).

**1.ª: no pasa B5 2.º** (calientes 2,3 → 3,4; rango A 2,0–4,3). Todo lo demás pasa. **Repetición: pasa completa** (B5 2.º 2,3 → 2,2): «ruido supuesto».

| Fila | 1.ª B / A | Repetición B / A | Juicio |
|---|---|---|---|
| P1 (las 53) | 0,6 / 0,6 | 0,5 / 0,5 | A ≤ B + 1 ms: pasa |
| P2 | 142,2 / 144,2 | 142,3 / 142,6 | pasa (límites 156,4 y 156,5) |
| S6 | 16,9 / 16,9 | — | pasa |
| S12 | 13,7 / 12,8 | — | pasa |
| S1 (informa, R-A) | 18,4 / 20,3 | 17,9 / 20,3 | por tope pasa (54,5); para mirar en C1 |

## Referencias entre hojas (fase Interfaz, I4b2) — 2026-12-04

**Criterio escrito antes de medir** (Bruno, al pedir I4b2): ABBA contra `dca7323` con la misma regla que I4b1 (`--interfaz --base-interfaz`, 3 bloques; B1–B16, S1–S12 y P2). Una sola repetición: si pasa, «causa supuesta: ruido»; si falla la misma fila, frenar.

**Cómo se midió:** A `d6f936ea…` (árbol de I4b2); B `2773b53c…` (`dca7323`, worktree sin editar con `npm ci`, `svelte-kit sync` y el `target` del repo, ya borrado). Los dos `tauri build --no-bundle` con `0.1.8-alpha.1`. Edge 158, sin `msedge`, otra Bornera ni el servidor de desarrollo (6 `msedgewebview2` de otras apps). No se tocó `render/` (sin `npm run bench`).

**1.ª (20:29–20:38): no pasa B11 máx.** (9,0 → 10,2; rango A 8,8–17,5). Todo lo demás pasa. **Repetición (20:38–20:48): B1–B16 pasan** (B11 9,2 → 9,0); **no pasa la no regresión de S12** (13,4 → 14,8; límite 14,8). Otra fila: se frenó y se avisó.

**Diagnóstico (pedido por Bruno):** el camino de la netlist no cambió contra `dca7323`. En Node, la escena de S12: netlist B 4,24 / 7,89 ms, A 4,38 / 7,70 (mediana / máx., 40 corridas cada uno, intercalados). `ReferenciasDocumento` al cargar las 4 hojas: 0,57 ms, ~390 KB generados y ~260 KB retenidos. Entrar a Simular con y sin GC forzado antes: sin GC, A 5,3–5,9 y B 5,4–5,8 ms; con GC suben los dos igual. **Cierre por la regla de Bruno: «causa supuesta: ruido (medianas iguales, netlist Node igual)».**

| Fila | 1.ª | Repetición | Límite |
|---|---|---|---|
| S12 (A) | 14,3 (máx. 15,8) | 14,8 (máx. 16,5) | tope 54,5 (máx. 60,0) |
| S12 ≤ 1,5 × S6 de A | 14,3 ≤ 27,4 | 14,8 ≤ 26,6 | — |
| S12 no regresión (B → A) | 13,6 → 14,3 | 13,4 → 14,8 | B + máx(1, 10 %) |
| S12 desglose B → A (mediana) | netlist 3,70 → 4,10 · cuadro 8,35 → 8,60 | netlist 3,55 → 4,05 · cuadro 8,35 → 8,75 | informa (pendiente C1) |
| B11 máx. (B → A) | 9,0 → 10,2 | 9,2 → 9,0 | regla D6b-C |
| S6 máx. (B → A) | 17,1 → 18,3 | 17,4 → 17,8 | B + máx(1, 10 %) |
| P2 (B → A) | 153,4 → 148,1 | 146,3 → 147,7 | B + máx(1, 10 %) |

## Redes entre hojas, motor y sesión (fase Interfaz, I4b1) — 2026-12-04

**Criterio escrito antes de medir** (`docs/plan-I4b.md` §8): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz --base-interfaz`, 3 bloques, fría + caliente, A = I4b1, B = `c1cbacc`. B1–B16, S1–S11 y P2 con la regla de I4a (pico aislado: una repetición; si no pasa, frenar y avisar). Fila nueva **S12** (entrar a Simular con la escena de S6 en 4 hojas, hasta nítido) con la regla de S6: mediana ≤ 54,5, máx. ≤ 60,0 aparte; y S12 ≤ 1,5 × S6 de A. `netlist-node`: máx. de A ≤ B + máx(1 ms, 10 %); el tope de 5 ms informa.

**Cómo se midió:** A `e5c1f6a7…` (árbol de I4b1); B `8bb4fdeb…` (`c1cbacc`, worktree sin editar con `npm ci`, `svelte-kit sync` y el `target` del repo). Los dos `tauri build --no-bundle` con `0.1.8-alpha.1`. Edge 158, sin `msedge`, otra Bornera ni el servidor de desarrollo (6 `msedgewebview2` de otras apps). S12: la escena de S6 en 4 hojas con celdas enteras (504, 504, 504 y 488), desde la Hoja 1.

**1.ª (14:05–14:15): no pasa la no regresión de S6** (B 17,4 → A 19,9; límite 19,2). B2 2.º 10,3 → 11,3 «sube»: por la regla de T37 decide B2 1.º (10,0 → 10,3, igual). Lo demás pasa. En S6, la mediana de las 5 entradas de cada corrida caliente da lo mismo (A ~16,0, B ~15,6); suben los máximos, con picos sueltos en partes distintas (un cuadro de 15,0, una netlist de 8,6). Con una hoja, el camino de S6 es el mismo trabajo que en `c1cbacc`.

**Repetición (14:16–14:26): no pasa B5 2.º** (2,3 → 3,5; rango B 2,0–6,9, A 2,0–3,8). En la 1.ª, la misma fila dio 3,5 → 2,5 «igual» (B 2,2–4,4, A 2,0–3,9). Es el máximo de 3 deshacer de «Pegar 500», ruidoso también en I4a. Pasan S6 (17,6 → 18,3; límite 19,3) y todo lo demás.

**Juicio de Bruno:** «ABBA vs c1cbacc: ninguna tanda pasa completa (1.ª S6 máx, repetición B5 2.º); medianas iguales, B5 2.º fila ruidosa conocida (I4a), diff sin I4b en el camino de deshacer → causa supuesta: ruido (criterio I2)».

| Fila | 1.ª | Repetición | Límite |
|---|---|---|---|
| S12 máx. | 13,4 (máx. 14,7) | 13,5 (máx. 14,0) | tope 54,5 (máx. 60,0) |
| S12 ≤ 1,5 × S6 de A | 13,4 ≤ 29,8 | 13,5 ≤ 27,4 | — |
| S12 desglose (mediana) | R4 0,7 · netlist 3,6 · iniciar 1,0 · cuadro 8,4 | R4 0,8 · netlist 3,5 · iniciar 1,0 · cuadro 8,3 | informa |
| S6 máx. (B → A) | 17,4 → 19,9 | 17,6 → 18,3 | B + máx(1, 10 %) |
| S11a / S11b (A) | 53,5 / 25,9 | 52,4 / 25,3 | 181,8 / 54,5 |
| B5 2.º (B → A) | 3,5 → 2,5 | 2,3 → 3,5 | regla D6b-C |
| P2 (B → A) | 154,4 → 147,8 | 144,6 → 146,6 | B + máx(1, 10 %) |

**`netlist-node` (Node, 3 procesos × 5, intercalados B, A, B, A):** máx. de `armarNetlist` A 5,58 y 5,75 ms contra B 7,93 y 6,79 (pasa); medianas 4,48–4,51 contra 4,51–4,54. El tope de 5 ms sigue sin entrar, igual que en B: I4b no lo empeora. Unir 4 hojas de 500 (`hojasUnidas`, fila nueva que informa): mediana 0,05 ms, máx. 0,07 ms (supuesto del plan: < 0,5 ms).

## Pestañas de hojas (fase Interfaz, I4a) — 2026-12-04

**Criterio escrito antes de medir** (`docs/plan-I4a.md` §2.7): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz --base-interfaz`, 3 bloques, fría + caliente. B1–B16, S1–S10 y P2 con la regla de I3. Filas nuevas: **S11a** (primera visita a una hoja de 2000 + cables, hasta nítido) con la regla de S6, tope 181,8 (máx. 200,0 aparte); **S11b** (volver a esa hoja) con la regla de S1: mediana de las calientes ≤ 54,5 y máx. ≤ 59,95, deciden las dos; contra S1 de B, informa. Memoria D13 con `memoria-hojas.mjs`: si una sube más de 50 %, frenar. Pico aislado: una repetición.

**Cómo se midió:** A `a39afd31…` (árbol de I4a); B `3f85bf0b…` (`01e1b38`, worktree sin editar con el `target` del repo, ya borrado), los dos `tauri build --no-bundle` con `0.1.8-alpha.1` (el Rust no cambia entre los dos). Edge 158, enchufada, «Mejor rendimiento» (`ded574b5…`), sin `msedge`, otra Bornera ni el servidor de desarrollo.

**1.ª (12:36–12:45): no pasa B5 2.º (2,2 → 5,5) ni B6 máx. (7,5 → 9,0).** Todo lo demás pasa. B5 2.º es el máximo de 3 deshacer de «Pegar 500»: en las 24 corridas salta entre ~2, ~4 y ~7–8 ms en los dos exes (A: 3 de 12 en ~7–8; B: 2 de 12, las dos frías) y B5 1.º da 1,9 → 1,9. B6 máx. en las frías: A 8,4, B 8,7. Antecedentes del mismo ruido: T46 y `e904417` (más abajo).

**Repetición (12:46–12:55), por la regla: pasa entera.** B1–B16: nada sube (B5 2.º 2,5 → 3,0; B6 máx. 7,0 → 7,3). S, P1, P2, S6–S11 y F1–F3 pasan.

| Fila (repetición) | B | A | Límite |
|---|---|---|---|
| S11a máx. | — | 52,8 (máx. 53,1) | tope 181,8 (máx. 200,0) |
| S11b máx. | — | 24,9 (máx. 26,3) | tope 54,5 (máx. 59,95) |
| S1 máx. | 17,8 | 18,4 | tope 54,5 (no regresión informa, R-A) |
| S6 máx. | 17,5 | 17,4 | 19,3 |
| S9 cuadro / gesto | 3,3 / 3,6 | 3,3 / 3,5 | 4,3 / 4,6 |
| S10 cuadro máx. | 1,7 | 1,6 | 2,7 |
| P2 | 145,5 | 149,9 | 160,1 |

S11b de A contra S1 de B (informa): 24,9 contra 17,8. En la 1.ª, S11a 52,8 y S11b 25,3: las dos corridas dan lo mismo.

**Memoria D13 (12:55–12:58): pasa.** `memoria-hojas.mjs --exe=A`: 2000 + 2943 cables (sin los 87 entre franjas), mediana de 3 aperturas. JS tras GC 11,6 → 12,0 MB (×1,03); privada de los `msedgewebview2` 224,0 → 223,9 MB (×1,00); tope ×1,50.

`npm run bench` no se corrió: I4a no cambia `render/` y B1–B16 dan igual en la repetición.

## Propiedades: contactos y estado en Simular (fase Interfaz, I3) — 2026-12-04

**Criterio escrito antes de medir** (`docs/plan-I3.md` §5): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz --base-interfaz`, 3 bloques, fría + caliente, regla vigente. B1–B16: calientes ≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón. S1–S10 por tope con la regla de S6 y no regresión (mediana de A ≤ la de B + máx(1 ms, 10 %)). Sin filas nuevas; se miran S4, S9, S1 y S10.

**Cómo se midió:** A `5e668b42…` (árbol de I3); B `b2b699c7…` (`600a211`, worktree sin editar, ya borrado), los dos `tauri build --no-bundle` con `0.1.8-alpha.1`. Edge 158, enchufada, «Mejor rendimiento» (`ded574b5…`), sin `msedge` ni otra Bornera. 10:56–11:04.

**Resultado: pasa a la primera.** B1–B16: nada sube. S, P1, P2, S6–S10 y F1–F3 pasan.

| Fila | B | A | Límite |
|---|---|---|---|
| S1 máx. | 18,1 | 18,0 | tope 54,5 |
| S4 cuadro / gesto | 2,3 / 2,6 | 2,1 / 2,3 | tope 6,0 / 18,2 |
| S6 máx. | 17,1 | 17,3 | 18,9 |
| S9 cuadro / gesto | 3,3 / 3,5 | 3,1 / 3,3 | 4,3 / 4,5 |
| S10 cuadro máx. | 1,6 | 1,6 | 2,6 |
| P2 | 140,7 | 143,5 | 154,8 |

## Contorno de lo disparado (fase Interfaz, I2) — 2026-12-03 y 2026-12-04

**Criterio escrito antes de medir** (`docs/plan-I2.md` §7): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz --base-interfaz`, 3 bloques, fría + caliente, regla vigente. S9 con no regresión; S10 (parpadeo de un disparo, escena de potencia 2000 al 31 %) solo por tope: mediana de las calientes ≤ 6,0 ms y máx. ≤ 7,0 aparte (netbook 33, en C1).

**Cómo se midió:** B = `5cd8845` de un worktree sin editar (`e99b2b86…`), el mismo exe en las tres tandas. Edge 158, enchufada, «Mejor rendimiento», 0 `msedge`, sin otra Bornera.

**Resultado: ABBA no pasa en 3 tandas, cada vez en una fila distinta, en frío igual; causa supuesta: ruido de la PC.** Es el mismo criterio que T46. Lo decidió Bruno después de revisar el diff: en Editar, I2 solo suma una comparación por cuadro (`editor.ts:1814`, `_disparados.length > 0`, falsa en Editar). No busca disparados, no recorre componentes ni pide capas (`plan-I2.md` §15). En las frías nada sube (en la 1.ª, B2 2.º, que solo informa).

Antes: La 3.ª es una **medición cambiada después del fallo: S10 dejaba estado vivo** (hipótesis). S10 ahora suelta mosaicos, escena y lienzo al terminar (`01c7afc`). Al final de S10 no quedaba ningún reloj ni cuadro pendiente, y el heap JS después del GC era igual que en B (`plan-I2.md` §13).

| Fila (calientes) | 1.ª (21:48–21:56): B → A | 2.ª (07:33–07:41): B → A | 3.ª, con `soltar()` (09:48–09:57): B → A |
|---|---|---|---|
| B11 máx. | 8,9 → **10,4** (sube) | 8,8 → 9,3 | 10,3 → 8,9 |
| B11 cuadros (informa) | 36 → 37 | 36 → 37 | 36,5 → 36 |
| B16 por gesto | 9,75 → 9,75 | 8,7 → **9,9** (sube) | 8,7 → 9,3 |
| B1 2.º | igual | igual | 51,9 → **57,1** (sube) |
| B8 máx. | igual | igual | 3,5 → **4,7** (sube) |
| B2 2.º (informa) | igual | igual | 10,5 → 11,7 |
| S10 mediana / máx. (A) | 0,8 / 0,9 | 1,6 / 1,7 | 1,6 / 1,7 |
| S9 cuadro / gesto (A) | 3,5 / 3,7 | 3,5 / 3,8 | 3,4 / 3,6 |
| S6, S7, S8, P1, P2, F, S1–S5 | pasan | pasan | pasan |

`npm run bench` completo al cerrar (2026-12-04, Edge 158, PC): 0 cuadros lentos en todas las escenas; F1 3,3 ms (≤ 9); 0 `msedge` después.

## Botones de Play, Pausa, Paso y Detener (fase Interfaz, I1b) — 2026-12-03

**Criterio escrito antes de medir** (`docs/plan-I1b.md` §4): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --interfaz`, 3 bloques, fría + caliente, regla vigente. S9 solo por tope.

**Cómo se midió:** A = árbol de I1b sobre `aa30070` (`0.1.8-alpha.1`); B = `07fc1bf` de un worktree sin editar, el mismo exe las dos veces. Edge 158, enchufada, «Mejor rendimiento», 0 `msedge`, sin otra Bornera; Configuración suspendida.

**Resultado: no pasó en la 1.ª (B2 1.º 10,25 → 11,3), se sacó la comparación en Editar y pasó en la repetición.** La causa de la suba no está probada: en Node, el deshacer de B2 da lo mismo antes y después (`plan-I1b.md` §8). La repetición la decidió Bruno, con las reglas fijadas antes.

| Fila | 1.ª (18:32–18:40): B → A | Repetición (18:53–19:00): B → A | Juicio |
|---|---|---|---|
| B2 1.º | 10,25 → **11,3** (sube) | 10,5 → 10,4 | igual |
| B2 2.º (informa) | 10,3 → 11,8 | 11,9 → 10,9 | igual |
| Otras B | igual | igual | igual |
| S9 cuadro / gesto (A) | 3,3 / 3,6 | 3,2 / 3,4 | pasa (6,0 / 18,2) |
| S7 mediana / máx. | 0,3 / 0,4 → 0,3 / 0,4 | 0,2 / 0,4 → 0,3 / 0,5 | pasa |
| S8 máx. | 9,6 → 9,3 | 9,4 → 9,7 | pasa |
| S6 máx. | 18,1 → 18,1 | 17,8 → 17,6 | pasa |
| P1 / P2 | 0,6 / 147,8 → 0,6 / 148,4 | 0,6 / 145,8 → 0,6 / 149,6 | pasa |
| F1 / F2 / F3 (A) | ≤ 3,1 / 67,6 / 66,3 | ≤ 5,2 / 66,4 / 65,6 | pasa |

`npm run bench` no se corrió: no anda con este Edge (`plan-I1b.md` §10).

## Pausa y Paso en el motor (fase Interfaz, I1a) — 2026-12-03

**Criterio escrito antes de medir** (`docs/plan-I1a.md` §3 y §4): ABBA en WebView2, `probar-webview2.mjs --exe=A,B --base-fase6b`, 3 bloques, fría + caliente, regla vigente. «Sube» en S7 o S8 → netbook antes de I1b.

**Cómo se midió:** A = árbol de I1a sobre `85a2cf5` (`0.1.8-alpha.1`, sin cambios temporales); B = `v0.1.7-alpha.1` de un worktree sin editar (`src`, `src-tauri/src` y `tests` iguales a `85a2cf5`; `node_modules` enlazado, mismo directorio de Rust; ya borrado). `tauri build --no-bundle`. Edge 158. Enchufada, «Mejor rendimiento», sin otra Bornera ni ventanas de Edge; Configuración suspendida. En la 1.ª quedaba un Edge de humo sin ventana (0 ms de procesador), cerrado antes de la repetición.

**Resultado: no pasó en la 1.ª (B11 máx. 9,0 → 10,2), pasó en la repetición; causa supuesta: ruido en los máximos.** La repetición la decidió Bruno, fuera de la regla de I1a, con las reglas fijadas antes (`plan-I1a.md` §8). El camino de B11 (rehacer en Editar) no usa lo que cambió I1a.

| Fila | 1.ª (16:33–16:41): B → A | Repetición (16:57–17:05): B → A | Juicio |
|---|---|---|---|
| B11 máx. | 9,0 → **10,2** (sube) | 9,0 → 9,3 | igual |
| Otras B | igual | igual; B2 1.º baja (11,6 → 10,1) | igual |
| S7 mediana / máx. | 0,3 / 0,5 → 0,2 / 0,3 | 0,2 / 0,4 → 0,2 / 0,3 | pasa, no sube |
| S8 máx. | 9,4 → 9,5 | 9,5 → 9,3 | pasa, no sube |
| S6 máx. | 18,0 → 17,7 | 17,6 → 17,8 | pasa |
| P1 / P2 | 0,6 / 147,1 → 0,6 / 145,8 | 0,5 / 145,6 → 0,6 / 144,2 | pasa |
| F1 / F2 / F3 (A) | ≤ 3,1 / 73,4 / 82,8 | ≤ 3,2 / 68,4 / 65,0 | pasa |

S8: 191 candidatas y 191 recálculos por clic en las dos.

## Netbook y PC el mismo día (fase 6b, C3) — 2026-12-03

**Criterio escrito antes de medir:** `docs/netbook-fase6b.md` y `plan-fase6.md` §4. Mediana de las 3 calientes ≤ tope; máx. ≤ tope + máx(1 ms, 10 %) aparte. B por la mediana contra los topes de la netbook. Informan S1, P2, las frías y B10 (criterio de la C3 de 6a).

**Cómo se midió (Bruno):** `.msi` de `v0.1.7-alpha.1` (tag sobre `622d66b`) en las dos máquinas; netbook 12:46–12:57, PC 13:33–13:38. Las 12 corridas, «con disco» y `0.1.7-alpha.1`. Edge 157 en la netbook, 158 en la PC. Condiciones según Bruno: las dos enchufadas y en «Mejor rendimiento»; netbook con apps cerradas; PC con LegionSpace en Performance y Administrador de tareas, Configuración y Edge cerrados (en su lista, esta línea tenía la casilla sin tildar). Filas 2, 3a y 3b: pasan. Fila 0 de la netbook: una sola Bornera. Fila 0 de la PC: el renglón quedó vacío; Bruno confirmó en general que todo pasó.

**Resultado: pasa.** Ninguna fila juzgada falla. Todo en ms.

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope (máx.) | PC cal. 1 / 2 / 3 | Mediana | Tope (máx.) |
|---|---|---|---|---|---|---|
| S6 | 104,5 / 111,5 / 92,9 | **104,5** | 300 (330) | 19,6 / 17,5 / 17,4 | **17,5** | 54,5 (60,0) |
| P1 | 4,9 / 3,8 / 3,6 | **3,8** | 50 (55) | 0,7 / 0,9 / 0,5 | **0,7** | 9,1 (10,1) |
| S7 mediana | 0,6 / 0,7 / 0,5 | **0,6** | 5 (6) | 0,3 / 0,3 / 0,3 | **0,3** | 1,7 (2,7) |
| S7 máx. | 0,9 / 0,9 / 0,9 | **0,9** | 16 (17,6) | 0,4 / 0,4 / 0,3 | **0,4** | 5,3 (6,3) |
| S8 | 44,0 / 46,8 / 35,6 | **44,0** | 50 (55) | 9,9 / 9,9 / 10,0 | **9,9** | 16,7 (18,4) |
| S2 máx. | 0,6 / 0,7 / 0,7 | 0,7 | 16 | 0,4 / 0,4 / 0,3 | 0,4 | 5,3 |
| S3 | 8,8 / 8,8 / 9,2 | 8,8 | 50 | 3,1 / 2,8 / 3,1 | 3,1 | 16,7 |
| S4 cuadro / gesto | 5,3/5,8 · 5,7/6,1 · 5,8/6,2 | 5,7 / 6,1 | 33 / 100 | 1,9/2,2 · 2,2/2,5 · 1,9/2,2 | 1,9 / 2,2 | 6,0 / 18,2 |
| S5 | 125,2 / 115,7 / 128,9 | 125,2 | 300 | 47,7 / 51,1 / 47,0 | 47,7 | 100 |
| F1 máx. | 3,9 / 3,5 / 3,9 | 3,9 | 50 | 3,1 / 2,9 / 3,0 | 3,0 | 9 |
| F2 máx. | 296,1 / 142,9 / 146,0 | 146,0 | 1000 | 57,6 / 49,6 / 61,1 | 57,6 | 1000 |
| F3 máx. | 178,6 / 190,2 / 170,2 | 178,6 | 3000 | 63,1 / 68,7 / 64,0 | 64,0 | 1000 |
| S1 (informa) | 108,5 / 96,7 / 181,5 | 108,5 | 300 | 17,6 / 17,5 / 19,9 | 17,6 | 54,5 |
| P2 (informa) | 1226,2 / 1247,9 / 876,6 | 1226,2 | — | 137,6 / 143,3 / 135,8 | 137,6 | — |

- **S8 es la fila más justa en la netbook:** 44,0 es el 88 % del tope. 191 candidatas por clic en las 12 corridas.
- **B10 informa** (Bruno; regla de las C3 de las fases 5 y 6): netbook 129,5 / 114,6 / 139,0, mediana 129,5 (6a: 118,6). Pasa de 62,5 en las 6 corridas.
- **Otras B:** la PC pasa todo; la netbook, por mediana. Fallas sueltas que informan: B11 caliente 3 (1,2 % de cuadros lentos) y, en la fría 1, B11 y B12 (5,0 ms).
- **Contra 6a en la netbook (informan):** S6 104,5 (110,2); P1 3,8 con 53 miniaturas (3,4 con 32); S1 108,5 (105,6). S1 sueltas altas: 181,5 (caliente 3) y 200,3 (fría 1).
- **P2 subió en la netbook:** 1226,2 contra 851,8 (+44 %). En la PC bajó: 137,6 contra 159,4. Causa sin investigar (`docs/ideas.md`).

## ABBA final de la fase 6b contra `c516f44` (fase 6b, C1) — 2026-11-29

**Criterio escrito antes de medir** (`docs/plan-C1-fase6b.md` §e): ABBA en WebView2, `probar-webview2.mjs --exe=C1,c516f44 --fase6b` (A corre «Probar la fase 6b», B «Probar la fase 6»), 3 bloques, fría + caliente. Regla vigente (`plan-fase6.md` §4): B1–B16 D6b-C; F y P1 por tope; S por tope y no regresión (S1, S4 solo tope); P2 A ≤ B + máx(1 ms, 10 %). S7 (1,7 / 5,3) y S8 (16,7) solo por tope en A, regla de S6. Repetición: solo B1 2.º y/o B4 2.º, o «repetir» en S6, P1, S7 o S8: un ABBA más y vale ese; otra fila o un 2.º fallo, no pasa y decide Bruno.

**Cómo se midió:** A = `fbf3a9e` (checkpoint de C1; la app igual a `726f2de`); B = `c516f44` (base de la 6b, sin T41–T47), de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust; quitado después con `rmdir` del enlace, `git worktree remove` y `prune`). Versiones `0.1.6-c1fa.0` y `0.1.6-c1fb.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`), sin Edge, Administrador de tareas, Configuración (suspendida desde las 16:32, se cerró antes de medir) ni otra Bornera; LegionSpace en Performance (Bruno). 17:05–17:16; aperturas de 39–41 s, salvo la 7.ª (B) de 238 s (como en el AA de T41 sobre `c516f44`; sin el plazo de T42).

**Resultado: pasa a la primera** («nada sube»; sin repetición). B1 1.º 53,1 → 51,2, B1 2.º 56,5 → 52,5, B4 2.º 8,9 → 8,1, B5 2.º 2,4 → 2,3, B10 22,1 → 22,6: igual. F1 2,9–5,5 ms (≤ 9); F2 y F3 ≤ 72,8 ms. S1–S5 pasan (S1 18,0 contra B 17,3, informa, R-A; S5 48,8 contra 49,0). **S6** mediana 18,5 (máx. 19,4; no regresión 18,5 ≤ 20,9 contra B 19,0); desglose R4 0,8 · netlist 4,7 · iniciar 1,8 · cuadro 12,8. P1 0,6 (máx. 1,0; B 0,6); P2 145,9 contra 144,7 (≤ 159,1).

| Fila | Medida | Tope PC | Calientes de A | Mediana | Máx. | Juicio |
|---|---|---|---|---|---|---|
| S7 | mediana | 1,7 (máx. 2,7) | 0,2 · 0,2 · 0,2 · 0,2 · 0,2 · 0,4 | 0,2 | 0,4 | pasa |
| S7 | máx. | 5,3 (máx. 6,3) | 0,3 · 0,4 · 0,4 · 0,4 · 0,5 · 0,5 | 0,4 | 0,5 | pasa |
| S8 | máx. | 16,7 (máx. 18,4) | 9,3 · 10,0 · 10,4 · 9,9 · 9,9 · 9,9 | 9,9 | 10,4 | pasa |

S8: 191 candidatas y 191 recálculos por clic. Netbook de S7 y S8: en C3.

## «Probar la fase 6b»: S7 y S8 (fase 6b, T47) — 2026-11-29

**Criterio escrito antes de medir** (`docs/plan-T47.md` §2 y §4): ABBA en WebView2, `probar-webview2.mjs --exe=T47,ac518eb --fase6b` (A corre «Probar la fase 6b», B «Probar la fase 6»), 3 bloques, fría + caliente. B1–B16, F, P1, S1–S6 y P2 con la regla vigente (`plan-fase6.md` §4; con `--fase6b` también la no regresión de S6 y P2, como `--base-fase6`). **S7** (abrir y cerrar el Q de la 1.ª inversión con los 95 M girando; mediana / máx. de 20) y **S8** (rearmar ese Q sobre un puente L1–L2 hasta que vuelve a disparar; máx. de 20), solo el motor, sin dibujo, por tope en A con la regla de S6: decide la mediana de las calientes ≤ tope (S7 1,7 / 5,3; S8 16,7, netbook / K1); el máx. ≤ tope + máx(1 ms, 10 %) aparte, un pico aislado pide repetir. Sin no regresión (B no las tiene). Repetición (D-T47-2 A, sin S4: el AA no lo mostró como ruido): solo B1 2.º y/o B4 2.º, o «repetir» en S6, P1, S7 o S8: un ABBA más y vale ese; otra fila o un 2.º fallo, no pasa.

**Cómo se midió:** A = árbol de T47 sobre `ac518eb`; B = `ac518eb`, de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust). Versiones `0.1.6-t47a.0` y `0.1.6-t47b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`), sin Edge, Administrador de tareas, Configuración (se cerró antes de cada medición) ni otra Bornera; LegionSpace en Performance y overlay de NVIDIA (Bruno). Antes: el AA de `7d2e7bd` y la repetición del ABBA de T46 (sección de T46).

**S8 exploratoria (15:52, una apertura de A, no es el veredicto):** caliente 9,6 / 8,8 ms (máx. / mediana; fría 9,4 / 8,7), 191 candidatas y 191 recálculos por clic (el peor caso de T45). S7 0,2 / 0,4. Pasa: el filtro de puentes no se hace (`ideas.md`).

**Resultado del ABBA (15:53–16:01): pasa a la primera** («nada sube»; aperturas de 39–42 s). B1 1.º 53,5 → 52,4, B1 2.º 54,8 → 53,6, B4 2.º 8,9 → 8,1, B5 2.º 2,5 → 2,4: igual; B2 2.º 12,3 → 10,8: baja. F1 2,9–3,2 ms (≤ 9); F2 y F3 ≤ 71,2 ms. S1–S5 pasan (S1 18,4 contra B 19,0, informa, R-A). **S6** mediana 18,1 (máx. 21,7; no regresión 18,1 ≤ 20,2 contra B 18,4); desglose R4 0,7 · netlist 4,4 · iniciar 1,6 · cuadro 12,1. P1 0,6 (B 0,6); P2 146,7 contra 147,9 (≤ 162,7).

| Fila | Medida | Tope PC | Calientes de A | Mediana | Máx. | Juicio |
|---|---|---|---|---|---|---|
| S7 | mediana | 1,7 (máx. 2,7) | 0,3 · 0,3 · 0,2 · 0,2 · 0,2 · 0,2 | 0,2 | 0,3 | pasa |
| S7 | máx. | 5,3 (máx. 6,3) | 0,8 · 0,4 · 0,4 · 0,4 · 0,5 · 0,3 | 0,4 | 0,8 | pasa |
| S8 | máx. | 16,7 (máx. 18,4) | 9,6 · 10,0 · 9,7 · 11,5 · 10,5 · 9,3 | 9,8 | 11,5 | pasa |

Frías de S8: 9,6–10,7. Disparo de S8 en las 6 calientes: 191 candidatas y 191 recálculos por clic (escena de S6 + el puente: 2000 componentes, 3520 cables). Netbook (S7 ≤ 5 / 16, S8 ≤ 50): en C3 (D-T47-3 A).

## Relés de fases y de sobrecorriente (fase 6b, T46) — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-T46.md` §3): ABBA en WebView2, `probar-webview2.mjs --exe=T46,7d2e7bd --fase6 --base-fase6`, 3 bloques, fría + caliente, regla vigente (`plan-fase6.md` §4), banco de la PC. Repetición (Bruno): si fallan solo B1 2.º y/o B4 2.º, una repetición completa y vale esa; otra fila o un segundo fallo: no pasa y se informa la causa. La regla no se cambia después de medir.

**Cómo se midió:** A = árbol de T46 sobre `7d2e7bd`; B = `7d2e7bd`, de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust). Versiones `0.1.6-t46a.0` y `0.1.6-t46b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas (un primer build de B salió con `0.1.6`, sin menú de desarrollo, y se rehízo antes de medir). Edge 158. Enchufada (CA), «Mejor rendimiento» (`ded574b5…`), Configuración cerrada antes de medir; sin otra Bornera ni Edge abiertos (los `msedgewebview2` de otras apps, como antes); LegionSpace sin verificar. 20:14–20:22; aperturas de 39–41 s.

**Resultado: no pasa, sin repetición** (fallan dos filas: la regla no la permite; veredicto final, abajo). **B1 2.º** (Duplicar todo, máx. del paso) 52,7 → 60,4: sube; las calientes de A van de 50,5 a 67,1 (las altas, en las aperturas 1, 4 y 12; en la 8 y la 9, 50,5 y 55,4, debajo de la mediana de B): el ruido conocido de B1 2.º (AA `c516f44` contra sí mismo da «sube», T41; pendiente en `ideas.md`). **S4 cuadro** (máx.): mediana 2,1 ≤ 6,0, pero un máximo de 7,1 > 7,0 en **una sola corrida** (apertura 8, caliente: cuadro y gesto 7,1 a la vez); las otras 11 de A, 2,1–2,6, y B 2,1 (máx. 2,4). Causa: un tropiezo aislado, no de T46: la tarea no toca el dibujo ni la escena de mando de S4 (ningún relé en ella), y Duplicar no pasa por el motor. Todo lo demás, «igual» o «baja» (B2 2.º baja). F1 2,9–3,3 ms (≤ 9); F2 y F3 ≤ 67,2 ms. **S6** mediana 18,0 (máx. 18,4; no regresión 18,0 ≤ 21,2 contra B 19,3); desglose R4 0,8 · netlist 4,3 · iniciar 1,8 · cuadro 11,9. S1 20,9 (B 19,9, informa, R-A), S2, S3 y S5 pasan. P1 0,5 (B 0,5); P2 149,8 contra 146,1 (≤ 160,7).

**Costo del relé de fases en la escena de S6 (plan §3, sin tope, informa).** En Node, sin dibujo: escena de S6 y la misma con un relé de fases en la línea de la primera inversión (L1–L3 de su trifásica) y su 11-14 entre F1 y el 95-96; 10 de calentamiento y 20 entradas, con 2 pulsar+soltar de S1 en cada una; 4 procesos. Entrar (R4 + netlist + iniciar): mediana 4,4–7,3 ms con el relé y 4,5–6,8 sin él. Pulsar+soltar: mediana 0,19–0,22 ms con el relé y 0,18–0,22 sin él. La diferencia queda dentro del ruido (estimado < 0,1 ms). Medido con un test temporal, borrado.

**AA de control (T47, 2026-11-29; `docs/plan-T47.md` §4):** `7d2e7bd` contra `7d2e7bd`, el mismo exe como A y B, `--fase6 --base-fase6`, mismo orden y reglas. Regla fijada antes (D-T47-1 A): B1 2.º «sube» en el AA → ruido; S4 → ruido solo si alguna de las 24 corridas pasa 7,0; si no repite, se frena. Enchufada, «Mejor rendimiento» (`ded574b5…`), sin Edge, Administrador de tareas, Configuración ni otra Bornera; LegionSpace en Performance y overlay de NVIDIA (Bruno). 15:09–15:18; aperturas de 40–42 s. **Resultado: nada sube.** B1 2.º 57,7 → 55,4, igual (rangos 53,7–69,9 | 53,6–59,0); S4 cuadro máx. 2,5 en las 24 corridas (frías incluidas). No repite ninguna de las dos fallas: se frenó.

**Repetición del ABBA de T46 (fuera de la regla de T46, decidida por Bruno el 29-nov).** `--exe=ac518eb,7d2e7bd --fase6 --base-fase6`, mismo orden, mismas condiciones. Reglas fijadas antes: pasa todo → «no pasa en la 1.ª, pasa en la repetición; causa supuesta: ruido»; falla solo B1 2.º → «causa conocida: ruido de B1 2.º»; S4 máx. > 7,0 otra vez u otra fila → se frena y se toma como costo real de T46. 15:21–15:30; aperturas de B 41–42 s, de A 40–41 s y cuatro de 64–67 s (la 1, 4, 9 y 12, todas A). **Resultado: no pasa, falla otra fila: B5 2.º** (deshacer Pegar 500, máx. del paso) 2,5 → 4,4, «sube» (calientes B 2,6 · 8,2 · 4,0 · 2,3 · 2,4 · 2,5 | A 2,3 · 4,8 · 7,9 · 4,7 · 4,1 · 2,5; rangos 2,3–8,2 | 2,3–7,9). B1 2.º 56,1 → 54,5, igual; S4 cuadro máx. 2,4 (≤ 7,0), gesto 2,7; B5 1.º 2,0 → 2,0. F1 2,9–3,1 ms; F2 y F3 ≤ 69,4 ms. S6 mediana 18,1 (máx. 26,8, una caliente; no regresión 18,1 ≤ 21,6 contra B 19,6). P1 0,6 (máx. 1,8); P2 150,7 contra 144,3 (≤ 158,8). Con la regla 3, T46 queda con un costo a decidir por Bruno; T47 frenada. Dato, sin juicio: en el AA de T41 (`c516f44` contra sí mismo) B5 2.º dio «baja» (3,7 → 2,3).

**Revisión del diff sin medir (T47):** en el camino de deshacer «Pegar 500» (`Editor.deshacer` → `avisos.reflejar` → `validar`), T46 suma solo en `validar` (R2) un `Set.has` por componente con etiqueta que no es bobina ni térmico, una comparación en R2 y un campo en `mismoAviso`; historial, índices, R10/R11, netlist y motor no cambian en ese camino. Costo estimado ≤ 0,1 ms.

**Veredicto de T46: ABBA no pasa (1.ª: B1 2.º y S4 máx; repetición: B5 2.º). AA 7d2e7bd todo igual. Causa supuesta: ruido en los máximos (la fila que falla cambia en cada corrida; costo estimado de T46 en deshacer ≤0,1 ms frente a +1,9 ms; B5 1.º sin cambio). Aceptado por Bruno el 29-nov.**

## Corto con disparo (fase 6b, T45) — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-T45.md` §3): ABBA en WebView2, `probar-webview2.mjs --exe=T45,eb46c21 --fase6 --base-fase6`, 3 bloques, fría + caliente, regla vigente (`plan-fase6.md` §4), banco de la PC. Repetición: si fallan solo B1 2.º y/o B4 2.º, una repetición completa con el mismo orden, y vale esa; si falla otra fila, o vuelve a fallar en la repetición, no pasa y se frena. La regla no se cambia después de medir.

**Cómo se midió:** A = árbol de T45 sobre `eb46c21`; B = `eb46c21`, de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust). Versiones `0.1.6-t45a.0` y `0.1.6-t45b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`); sin otra Bornera ni Edge abiertos; LegionSpace sin verificar. 18:31–18:40; aperturas de 38–40 s (la 5, 7 y 8, 63–66 s).

**Resultado: pasa a la primera** («nada sube»; no hizo falta repetir). B1 1.º 54,1 → 52,8, B1 2.º 55,8 → 54,1: igual; B4 2.º 9,1 → 10,1: igual (≤ 1 ms). F1 2,9–3,2 ms (≤ 9); F2 y F3 ≤ 68,2 ms. **S6** mediana 18,6 (máx. 21,4; no regresión 18,6 ≤ 20,4 contra B 18,5); desglose R4 0,9 · netlist 5,1 · iniciar 1,8 · cuadro 12,8. S1–S5 pasan por tope (S1 19,4 contra B 20,6: informa, R-A). P1 0,6 (B 0,5); P2 151,3 contra 147,0 (≤ 161,7).

**Disparo en la escena de S6 (plan §3, sin tope, informa).** En Node, sin dibujo: escena de S6 + un cable entre los bornes 2 y 4 del Q de la primera inversión (L1–L2 tras Q1, que entra disparado), con los S1 de las 95 inversiones apretados; 10 de calentamiento y 20 clics que rearman Q1 y lo vuelven a disparar, 4 procesos: `tocar` mediana **9,2–9,9 ms**, máx. 9,7–12,1; con `dibujoDe` además, mediana 9,3–9,7, máx. 10,4–11,2. El clic en otro Q sin corto, en la misma escena: mediana 0,08–0,11 ms. **Muy por encima de la estimación del plan (0,3–0,8 ms):** las redes con el mismo potencial se unen, así que las 95 barras L1–L3 son una red y el grupo en corto tiene 191 candidatas (95 Q y 95 F1 de mando, todas a distancia 0), con un recálculo por cada una (193 `calcular` por clic, contados con un contador temporal). El resultado es el correcto (solo Q1 lo corta). Filtro exacto posible (puentes del grafo) anotado en `ideas.md`; pesa para S8 (T47). Medido con tests temporales, borrados.

## Protecciones a mano y térmico (fase 6b, T44) — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-T44.md` §5): ABBA en WebView2, `probar-webview2.mjs --exe=T44,31a5949 --fase6 --base-fase6`, 3 bloques, fría + caliente, regla vigente (`plan-fase6b.md` §3), condiciones de banco de la PC. Repetición: si fallan solo B1 2.º o B4 2.º, se repite una vez el ABBA completo y vale la repetición; si falla otra fila, o vuelve a fallar en la repetición, no pasa y se frena. La regla no se cambia después de medir.

**Cómo se midió:** A = árbol de T44 sobre `31a5949`; B = `31a5949`, de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust). Versiones `0.1.6-t44a.0` y `0.1.6-t44b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Condiciones de banco de la PC (Bruno); sin otra Bornera ni Edge abiertos. 16:44–16:52; aperturas de 39–41 s (la 5, A, 65 s).

**Resultado: pasa a la primera** («nada sube»; no hizo falta repetir). B1 1.º 53,0 → 54,1, B1 2.º 54,8 → 55,5, B4 2.º 8,8 → 8,3: igual; B2 2.º 12,3 → 11,0: baja. F1 2,9–3,4 ms (≤ 9); F2 y F3 ≤ 87,1 ms. **S6** mediana 18,1 (máx. 21,5; no regresión 18,1 ≤ 20,5 contra B 18,6); desglose R4 0,8 · netlist 4,5 · iniciar 1,6 · cuadro 12,6. S1–S5 pasan por tope (S1 18,0 contra B 18,6: informa, R-A). P1 0,6 (B 0,5); P2 145,5 contra 146,0 (≤ 160,6).

**Clic en un Q en la escena de S6 (ajuste 5, sin tope, informa; lo controla S7 en T47).** En Node, sin dibujo, con los 95 M girando (S1 de las 95 inversiones), 10 de calentamiento y 20 clics que abren y cierran el Q de la primera (1997 polos, 95 M), 4 procesos: `tocar` mediana 0,15–0,16 ms, máx. 0,29–0,66; con `dibujoDe` además, mediana 0,35–0,37, máx. 4,1–5,8 (un pico por proceso). Dentro de la estimación del plan (0,2–0,5 ms) y lejos de S7 (PC ≤ 1,7 / 5,3). Medido con un test temporal, borrado.

## Motor trifásico como carga (fase 6b, T43) — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-T43.md` §4): ABBA en WebView2, `probar-webview2.mjs --exe=T43,bc1aa2d --fase6 --base-fase6`, 3 bloques, fría + caliente, regla vigente (`plan-fase6b.md` §3). S6 con sus topes de siempre: mediana de las calientes ≤ 54,5 ms, máx. ≤ 60,0 aparte, no regresión A ≤ B + máx(1 ms, 10 %); estimación +0,2–0,5 ms (al entrar, los 95 M de la escena están quietos: K1 y K2 abiertos). Repetición: si fallan solo B1 2.º o B4 2.º, un ABBA completo más y vale la 2.ª; otra fila, «no pasa».

**Cómo se midió:** A = árbol de T43 sobre `bc1aa2d`; B = `bc1aa2d`, de un worktree temporal (`node_modules` enlazado, mismo directorio de Rust). Versiones `0.1.6-t43a.0` y `0.1.6-t43b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`), LegionSpace en Performance (Bruno); Edge y Administrador de tareas cerrados; Configuración, cerrada antes de medir. Aperturas de 39–42 s.

**Resultado: pasa a la primera** («nada sube»; no hizo falta repetir). B1 1.º 55,4 → 53,9, B1 2.º 56,3 → 56,6, B4 2.º 8,4 → 8,3: igual. F1 2,9–3,1 ms (≤ 9); F2 y F3 ≤ 71,4 ms. **S6** mediana 18,4 (máx. 21,6; no regresión 18,4 ≤ 21,0 contra B 19,1); desglose R4 0,9 · netlist 4,8 · iniciar 1,6 · cuadro 12,8. S1–S5 pasan por tope (S1 19,2 contra B 17,2: informa, R-A). P1 0,5; P2 146,6 contra 145,8 (≤ 160,4).

**Los 95 M girando (ajuste 3, sin tope, informa; lo controla S7 en T47).** En Node, sin dibujo, 3 procesos × 20 vueltas, escena de S6 (`bancoPotencia`: 2000 componentes, 1526 redes, 95 motores, 1997 polos): arrancar los 95 a la vez (S1 de todas, 95 K1 que cambian) mediana 4,42 ms, máx. 7,55; un recálculo con los 95 girando (pulsar el de la lámpara) mediana 0,07, máx. 0,17; el mismo con los 95 quietos, 0,08 / 0,15; `dibujoDe` con los 95 girando 0,12 / 0,24. El giro no pesa en el recálculo.

## Ocio que no llega en WebView2: timeout de 100 ms (fase 6b, T42) — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-T42.md`): ABBA en WebView2, `probar-webview2.mjs --exe=T42,8d21b77 --fase6 --base-fase6`, 3 bloques, fría + caliente, con la regla vigente (como en T41). Para la repetición (Bruno, antes de repetir): un solo ABBA más con los mismos exes; si falla solo B4 2.º, «no pasa, causa conocida: ruido del banco en B4 2.º (igual que en T41)»; si falla otra fila, se frena. Control aparte: 30 procesos de «Medir la copia (F1)» con E; los procesos sin timeouts, con una mediana de duración ≤ 120 ms; los que tengan pasos por timeout, ≤ 700 ms.

**Cómo se midió:** A = árbol de T42 sobre `8d21b77` (`TIMEOUT_OCIO_MS` = 100); B = `8d21b77`, de un worktree temporal con `npm ci`. Versiones `0.1.6-t42a.0` y `0.1.6-t42b.0` solo en `package.json` durante el build (`tauri build --no-bundle`), revertidas. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`), sin Administrador de tareas, Configuración (se cerró dos veces antes de medir) ni Edge; LegionSpace en Performance (Bruno) y overlay de NVIDIA abiertos.

**Diagnóstico previo (no es ABBA, 12:38–12:42):** registro temporal en 30 procesos (10 copias por proceso). 2 lentos, con medianas de 4062 y 4070 ms por copia (los normales, 20–118 ms): 89 de 103 pasos por timeout, con un intervalo mediano de 1008 ms; los normales, 0 de 1252 y un máximo de 66,8 ms. Piezas por paso, ~900: no eran ocios cortos (H1 descartada).

**1.ª corrida (12:52–13:00): no pasa.** B4 2.º 8,6 → 10,3, «sube» (rangos 7,9–9,0 | 7,8–13,3). El resto pasa: B igual; F1 2,9–3,1; S1–S6, P1 y P2 (146,7 contra 146,6).

**2.ª corrida (13:09–13:18): pasa** («nada sube»). B4 2.º 9,3 → 8,7 (rangos 7,5–16,7 | 8,2–9,3); B1 2.º 55,7 → 59,9 (igual); B2 1.º 11,1 → 11,1. F1 3,0–3,1 ms (≤ 9); F2 y F3 ≤ 83,5 ms. S6 mediana 18,5 (no regresión 18,5 ≤ 21,0); P1 0,6; P2 148,3 contra 147,8 (≤ 162,5). Apertura 12 (A), 66 s; las demás, 39–41 s.

**Control con E (13:00–13:04):** pasa. 30 procesos, 0 con ocios por timeout (no salió ninguno lento: lo cubre el test); peor mediana 72,4 ms (≤ 120); F1 máx. 4,7 ms; la copia de una vez, máx. 10,8 ms y 0 por plazo.

## Rótulos de los 6 de la 0.1.6 (fase 6b, T41) — 2026-11-28

**Criterio escrito antes de medir** (regla vigente, `plan-fase6.md` §4, sin cambios): ABBA en WebView2, `probar-webview2.mjs --exe=T41,c516f44 --fase6 --base-fase6`, 3 bloques, fría + caliente. B1–B16 con D6b-C (calientes ≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón); F y P1 por tope; S por tope y no regresión (S1, S4 solo tope); P2 A ≤ B + máx(1 ms, 10 %). Si no pasa, se frena y se informa.

**Cómo se midió:** A = árbol de T41 sobre `82357a9`; B = `c516f44`, de un worktree temporal (`node_modules` enlazado: sin cambios de dependencias entre los dos). Los dos con `0.1.6-t41.0` solo en `package.json` durante el build (`tauri build --no-bundle`; con `0.1.6` no hay menú de desarrollo), revertida. Edge 158. Enchufada, «Mejor rendimiento» (`ded574b5…`), sin Administrador de tareas, Configuración, Edge, Opera ni otra Bornera; LegionSpace (Performance; verificado por Bruno desde la 2.ª corrida, en la 1.ª no se leyó) y el overlay de NVIDIA abiertos. Una corrida previa se cortó a mano (Opera abierto) y otra con exes `0.1.6` sin menú: no cuentan.

**1.ª corrida: no pasa.** B1 2.º 55,5 → 63,3 (sube; rangos 48,9–66,5 | 49,8–67,5). El resto, igual o mejor; S, F, P1 y P2 pasan.

**2.ª corrida (Bruno: una repetición, mismas reglas): no pasa.** B1 2.º 53,4 → 54,8 (igual); suben B2 1.º 10,9 → 12,4, B2 2.º 11,5 → 13,2 y B4 2.º 9,4 → 11,8 (rangos 10,1–13,3 | 11,3–13,4; 10,3–13,6 | 11,8–13,9; 8,7–15,9 | 8,1–17,0), que en la 1.ª dieron igual. S, F, P1 y P2 pasan; no regresión de S6 justo en el límite (20,4 ≤ 20,4).

**Qué miran B1, B2 y B4:** duplicar todo, deshacerlo y pegar 500, en la escena de 2000 + cables (`TIPOS_ESCENA_013`: ninguno de los 6 de T41). El paso mide el comando, sin dibujar el cuadro. Sí pasa por `posicionNombreBorne`: `escenaEditable` → `cajaDibujo` → `posicionReferencias` → `cajasNombresBornes`, una vez por borne de los componentes con referencias.

**Supuesto, sin medir:** T41 suma en cada una de esas llamadas una lectura de `b.nombreAdentro` (`undefined` en los 7 tipos de la escena) y un argumento más; la cuenta es la misma (`x − vx·0,5`) y los bornes no cambian de forma. Unos pocos miles de llamadas por paso, a nanosegundos cada una: **microsegundos**, lejos de las subidas de 1,5–2,4 ms. Se deja como está (Bruno).

**AA** (regla fijada por Bruno antes de medir): `c516f44` contra `c516f44`, el mismo exe como A y B, mismas reglas y orden. Si da «sube» en alguna B, el ruido del banco supera la regla y T41 cierra «no pasa, causa conocida: ruido del banco (AA)», sin cambiar reglas; si da todo «igual», la diferencia es de T41 y se frena. Mismas condiciones (CA, `ded574b5…`, nada de la lista abierto; LegionSpace verificado por Bruno). 12 aperturas, una de 236 s (la 7.ª, B), el resto 38–40 s.

**Resultado del AA: B1 2.º «sube» con el mismo exe** (52,5 → 61,8; rangos 49,0–66,8 | 51,9–66,4) y B5 2.º «baja» (3,7 → 2,3). B1 1.º 52,0 → 57,0 (igual, +9,6 %). B2 1.º 10,9 → 10,3, B2 2.º 11,3 → 10,7, B4 2.º 8,1 → 8,7: igual. S1–S6, F, P1 y P2 pasan (S6 no regresión 19,0 ≤ 20,2; P2 143,0 vs 143,1).

**Veredicto de T41: «ABBA no pasa, causa conocida: ruido del banco (AA c516f44 contra c516f44 da sube en B1 2.º)».** Con la regla vigente, una B de la escena de 2000 + cables sube o baja entre dos aperturas del mismo exe; las subidas de T41 (B1 2.º en la 1.ª corrida; B2 y B4 2.º en la 2.ª) caen dentro de esa variación. Reglas sin cambiar.

## Cierre de la biblioteca 2 (C1): ABBA final contra 0.1.6 — 2026-11-28

**Criterio escrito antes de medir** (`docs/plan-C1-biblioteca2.md`, «Medición»; las reglas de `docs/plan-T40.md`, sin cambios): ABBA en WebView2 (`probar-webview2.mjs --fase6 --base-fase6`, 3 bloques, fría + caliente). B1–B16 con D6b-C (B2: decide 1.º); F por tope; S1–S6 por tope y no regresión (S1 y S4 solo tope); **P1 solo por tope** (mediana ≤ 9,1, máx. ≤ 10,1; B dibuja 32); P2 y `netlist-node`: A ≤ B + máx(1 ms, 10 %), el tope de 5 ms solo informa. Frías informan. Timeout o fila que falla: «no pasa» y se consulta, sin repetir.

**Cómo se midió:** A = `a4400f9` (biblioteca 2 completa: T39 + T40 + el plazo de la copia de una vez), `0.1.6-c1a.1` solo en `package.json` durante el build (`tauri build --no-bundle`), revertida y árbol limpio verificado antes de seguir; se midió antes de programar la base de C1 (D-C1-2 A). B = `5f8a529` (la 0.1.6 publicada) + cherry-pick de `8ad3886` (`6fe5600`, entró limpio), `0.1.6-c1b.1`, en un worktree temporal con `npm ci` (borrado después de medir). Así se mide la biblioteca 2 entera contra la 0.1.6, con el arreglo en los dos. Edge 158, de 07:14 a 07:23 (hora local). Condiciones confirmadas por Bruno antes de medir (enchufada, «Mejor rendimiento», LegionSpace en Performance; cerrados Administrador de tareas, Configuración y Edge; LegionSpace y el overlay de NVIDIA abiertos); antes de medir se leyó CA, el modo `ded574b5…` (Mejor rendimiento) y ninguna Bornera abierta. Las 12 aperturas terminaron (39–43 s), sin timeout ni repetición.

**Resultado: pasa.** B1–B16 «igual», salvo B2 2.º, que sube e informa (regla de B2: decide B2 1.º, igual); F, S1–S6, P1 y P2 pasan; `netlist-node` pasa la no regresión.

**El exe medido no incluye el ajuste de dibujo de C1**, hecho después de medir (Bruno, sin ABBA nuevo): motor de continua, EV biestable y monoestable (cables de la bobina corrida), conmutada y trafo trifásico, más el campo `ladoNombre` de un borne (`docs/plan-C1-biblioteca2.md`, «Ajuste de dibujo»). Toca primitivas y el lado de dos nombres; no la netlist ni el motor.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| P1 | máx. (49 miniaturas; B 32) | 9,1 (máx. 10,1) | **0,5** | 0,6 | 0,4 | solo tope (D-B13) |
| P2 | una por apertura | no regresión | **143,6** | 160,6 | 145,8 | pasa (≤ 160,3) |
| S6 | máx. | 54,5 (máx. 60,0) | 18,4 | 22,3 | 17,4 | pasa (≤ 19,2) |
| S1 | máx. | 54,5 | 17,3 | 18,9 | 17,3 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,3 | 0,3 / 0,4 | 0,3 / 0,4 | pasa |
| S3 | máx. | 16,7 | 3,2 | 3,4 | 3,0 | pasa (≤ 4,0) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 2,0 / 2,3 | 2,1 / 2,4 | 2,2 / 2,5 | informa (R-A) |
| S5 | máx. | 100,0 | 48,3 | 50,5 | 48,0 | pasa (≤ 52,9) |

- **P1:** calientes 0,6 · 0,5 · 0,4 · 0,5 · 0,6 · 0,5 ms; frías 0,5–0,7.
- **P2:** A 160,6 · 143,7 · 144,8 · 142,4 · 143,5 · 142,2 ms (la primera apertura, la más alta).
- S1, desglose (mediana): R4 0,7 · netlist 2,8 · iniciar 1,1 · cuadro 13,3. S6: R4 0,8 · netlist 3,9 · iniciar 1,6 · cuadro 13,1. S5, pared 166,9 ms (informa).
- **B2 1.º (decide): 10,3 → 11,0, igual (+0,7 ms). B2 2.º (informa): 10,7 → 12,9, sube.** B1 53,0 → 54,0; B10 21,9 → 22,0. Frías fuera de rango: 6 en B, 3 en A (informan).
- F1 2,9–3,2 ms (≤ 9); F2 y F3 ≤ 95,1 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 43,3 · F3 53,4.
- **Copia de una vez (salida de emergencia de F1, informa):** 0 por plazo en las 24 corridas (A y B); máx. 8,9–13,2 ms. Las corridas tardaron 24–27 s (fría) y 8–9 s (caliente): no apareció la demora de T40.
- **`netlist-node`** (PC, Node v26.12.0, 3 procesos × 5 vueltas, orden A B B A; A en `a4400f9`, B en `6fe5600`): máx. de `armarNetlist` A 5,25 y 6,07 ms, B 5,44 y 5,55 ms; A 6,07 ≤ B 5,55 + 1 = 6,55: **pasa**. Medianas A 4,41 / 4,08, B 4,24 / 4,24; `redes()` máx. A 4,17 / 4,90, B 2,65 / 2,62. El tope de 5 ms (informa) no se cumple, tampoco en B.

## Sensores, presostato, termostato, EV, motor DC y diferencial 3P (biblioteca 2, T40) — 2026-11-27

**Criterio escrito antes de medir** (`docs/plan-T40.md`, «Medición»): ABBA en WebView2 (`probar-webview2.mjs --fase6 --base-fase6`, 3 bloques, fría + caliente). B1–B16 con D6b-C (B2 a mano: decide 1.º, `docs/plan-T37.md`); F por tope; S1–S6 por tope y no regresión (S1 y S4 solo tope); **P1 con 49 miniaturas solo por tope (D-B13):** mediana ≤ 9,1, máx. ≤ 10,1; P2 y `netlist-node`: A ≤ B + máx(1 ms, 10 %), el tope de 5 ms solo informa. Frías informan.

**Cómo se midió:** A = `8ad3886` (T40 + el plazo de la copia de una vez), `0.1.6-t40a.1` solo en `package.json` durante el build (`tauri build --no-bundle`), revertida. B = `5aeec6a` (T39) + cherry-pick de `8ad3886` (`c66ea57`, HEAD separado), `0.1.6-t40b.1`, en un worktree temporal con `npm ci` (borrado al cerrar). Así el arreglo está en los dos y se mide solo T40. Edge 158, de 21:16 a 21:34 (hora local). Condiciones confirmadas por Bruno antes de medir (enchufada, «Mejor rendimiento», LegionSpace en Performance, sin otras apps, ventana visible); al cerrar se leyó CA y el modo `ded574b5…` (Mejor rendimiento). Las 12 aperturas terminaron, sin repetición. Los dos intentos anteriores (checkpoint `34b5bf2`) se cortaron por el cuelgue de la copia de una vez, sin filas juzgadas.

**Resultado: pasa.** B1–B16 «igual», salvo B2 2.º, que sube e informa (regla de B2); F, S1–S6, P1 y P2 pasan; `netlist-node` pasa la no regresión.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| P1 | máx. (49 miniaturas) | 9,1 (máx. 10,1) | **0,5** | 0,7 | 0,4 | solo tope (D-B13) |
| P2 | una por apertura | no regresión | **143,4** | 155,5 | 141,4 | pasa (≤ 155,6) |
| S6 | máx. | 54,5 (máx. 60,0) | 18,1 | 18,5 | 17,5 | pasa (≤ 19,3) |
| S1 | máx. | 54,5 | 20,2 | 22,0 | 18,4 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,3 | 0,3 / 0,4 | 0,3 / 0,4 | pasa |
| S3 | máx. | 16,7 | 2,8 | 3,8 | 2,9 | pasa (≤ 3,9) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 2,0 / 2,3 | 2,1 / 2,4 | 2,2 / 2,5 | informa (R-A) |
| S5 | máx. | 100,0 | 47,5 | 50,7 | 47,3 | pasa (≤ 52,0) |

- **P1:** calientes 0,7 · 0,5 · 0,6 · 0,5 · 0,4 · 0,4 ms; las 49 miniaturas siguen lejos del tope de la netbook (50 ms).
- **P2:** A 155,5 · 145,5 · 141,8 · 142,5 · 143,6 · 143,2 ms.
- S1, desglose (mediana): R4 0,9 · netlist 3,8 · iniciar 1,2 · cuadro 13,8. S6: R4 0,8 · netlist 4,6 · iniciar 1,6 · cuadro 12,3. S5, pared 162,4 ms (informa).
- **B2 1.º (decide): 10,2 → 11,1, igual (+0,9 ms). B2 2.º (informa): 10,6 → 11,9, sube.** B1 52,0 → 53,1; B10 22,1 → 22,0. Frías fuera de rango: 4 en B, 5 en A (informan).
- F1 3,0–3,2 ms (≤ 9); F2 y F3 ≤ 67,5 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 41,0 · F3 51,4.
- **Copia de una vez (salida de emergencia de F1, informa):** 0 por plazo en las 12 corridas de A; en B, 3 de 3 por plazo en las aperturas 2, 7 y 10, cuyas corridas tardaron 121–128 s y 95–101 s (las otras, 24 y 9 s). El plazo evitó el cuelgue; el resto de la demora no se explicó (anotado como pendiente).
- **`netlist-node`** (PC, Node v26.12.0 en los dos, 3 procesos × 5 vueltas, A en `8ad3886` y después B en `c66ea57`): máx. de `armarNetlist` A 6,31 ms, B 5,76 ms; A 6,31 ≤ B 5,76 + 1 = 6,76: **pasa**. Medianas A 4,48, B 4,60; `redes()` máx. A 2,72, B 3,23. El tope de 5 ms (informa) no se cumple, tampoco en B.

## Fuentes propias y trafos (biblioteca 2, T39) — 2026-11-27

**Criterio escrito antes de medir** (`docs/plan-T39.md`, «Medición»): ABBA en WebView2 (`probar-webview2.mjs --fase6 --base-fase6`, 3 bloques, fría + caliente) contra `8a1a695` (mismo código que `5f8a529`, solo docs encima), en una sesión. B1–B16 con D6b-C; F por tope; S1–S6 por tope y no regresión (S1 y S4 solo tope); **P1 solo por tope (D-B13):** mediana ≤ 9,1, máx. ≤ 10,1; P2: A ≤ B + máx(1 ms, 10 %). **`netlist-node` (ajuste 2):** no regresión del máximo, A ≤ B + máx(1 ms, 10 %); el tope de 5 ms solo informa. Si una fila falla, se frena sin volver a medir.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera (verificado antes de medir). A `0.1.6-t39.0` (T39 sin commit, `tauri build --no-bundle`, versión solo en `package.json`, revertida); B `0.1.6-t39b.0`, de un worktree temporal en `8a1a695` con `npm ci` y `svelte-kit sync` (borrado al cerrar). Edge 158. **Primer intento cortado:** en la apertura 6 (B) una corrida pasó los 240 s y el script se detuvo («no terminó a tiempo»), sin ninguna fila juzgada; no quedó ninguna Bornera abierta. Se repitió el ABBA entero una vez: las 12 aperturas terminaron (38–41 s).

**Resultado: pasa.** B1–B16 «nada sube» (B5 2.º baja), F, S1–S6, P1 y P2 pasan; `netlist-node` pasa la no regresión.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| P1 | máx. (38 miniaturas) | 9,1 (máx. 10,1) | **0,5** | 0,6 | 0,4 | solo tope (D-B13) |
| P2 | una por apertura | no regresión | **143,3** | 155,0 | 141,6 | pasa (≤ 155,8) |
| S6 | máx. | 54,5 (máx. 60,0) | 18,3 | 20,2 | 18,0 | pasa (≤ 19,7) |
| S1 | máx. | 54,5 | 18,0 | 21,4 | 19,5 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,4 | 0,3 / 0,5 | 0,2 / 0,3 | pasa |
| S3 | máx. | 16,7 | 3,0 | 3,2 | 2,9 | pasa (≤ 3,9) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 2,0 / 2,3 | 2,2 / 2,5 | 2,1 / 2,4 | informa (R-A) |
| S5 | máx. | 100,0 | 47,3 | 48,3 | 47,0 | pasa (≤ 51,8) |

- **P1:** calientes 0,5 · 0,5 · 0,4 · 0,4 · 0,4 · 0,6 ms; las 38 miniaturas siguen lejos del tope de la netbook (50 ms).
- **P2:** A 155,0 · 145,0 · 142,0 · 140,0 · 144,5 · 138,6 ms; los 6 canvas nuevos se montan después del primer cuadro.
- S1, desglose (mediana): R4 0,8 · netlist 3,2 · iniciar 1,3 · cuadro 14,2. S6: R4 0,8 · netlist 4,4 · iniciar 1,7 · cuadro 12,5.
- **B2 1.º (decide): 10,6 → 9,9, igual. B2 2.º (informa): 10,9 → 10,3, igual.** B10 22,4 → 22,3.
- F1 2,9–3,2 ms (≤ 9); F2 y F3 ≤ 66,9 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 41,6 · F3 52,1.
- **`netlist-node`** (PC, 3 procesos × 5 vueltas, orden A B B A): máx. de `armarNetlist` A 7,6 y 5,4 ms, B 7,1 y 5,3 ms; A 7,6 ≤ B 7,1 + 1 = 8,1: **pasa**. Medianas A 4,1 / 4,5, B 4,8 / 4,3. El tope de 5 ms (informa) no se cumple, tampoco en B.

## Netbook y PC el mismo día (fase 6, C3) — 2026-11-27

**Criterio escrito antes de medir** (`docs/plan-fase6.md` §4 y §5; hoja `docs/netbook-fase6.md`): `.msi` de `v0.1.6-alpha.1` (tag sobre `f2e1e28`) en las dos máquinas, «Probar la fase 6», 3 aperturas × (fría + caliente). S2–S6 y P1: mediana de las 3 calientes ≤ tope y máx. ≤ tope + máx(1 ms, 10 %); netbook con sus topes, PC con los de C1. S1 informa (contra 300 / 54,5). F1–F3 por su tope. B1–B16 contra los topes de la 3b: por fila, la mediana de las calientes; las corridas sueltas que fallan informan; B10 informa (regla de C3 de la fase 5). P2 informa. Las frías informan (rango de las calientes + 1 ms). K no se recalcula (K1 = 3, K2 = 5,5).

**Cómo se midió:** Bruno, las dos el 27/11 por la mañana (netbook 7:57–8:15, PC 8:42–8:51), las 12 corridas «con disco» y `0.1.6-alpha.1`. **WebView2 distinto: netbook Edge 157, PC Edge 158** (el runtime es del sistema; la hoja no lo fijaba). Fila 0: una sola «Bornera» `0.1.6-alpha.1` en las dos (Bruno). Filas 2, 3 y 4 de la netbook: pasan (Bruno). Condiciones del banco de la PC ese día: enchufada, LegionSpace en Quiet (lo normal es Performance), causa probable de la PC más lenta y del timeout de `bancoPotencia.test.ts`. Textos con el nombre de la hoja (`netbook1-fria.txt` … `pc3-caliente.txt`).

**Resultado: pasa.** Ninguna fila juzgada falla, ni en la netbook ni en la PC.

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope netbook (máx. adm.) | PC cal. 1 / 2 / 3 | Mediana | Tope PC | Netbook / PC |
|---|---|---|---|---|---|---|---|
| S6 máx. | 116,2 / 103,5 / 110,2 | **110,2** | 300 (330) | 30,3 / 23,8 / 27,9 | **27,9** | 54,5 (60,0) | 3,9 (K2 5,5) |
| P1 máx. | 5,9 / 3,4 / 1,3 | **3,4** | 50 (55) | 0,6 / 0,6 / 0,6 | **0,6** | 9,1 (10,1) | resolución |
| S1 máx. (informa) | 117,2 / 105,6 / 104,6 | 105,6 | 300 | 28,2 / 23,0 / 24,9 | 24,9 | 54,5 | 4,2 (K2) |
| S2 med. / máx. | 0,6/0,7 · 0,5/0,6 · 0,5/0,6 | 0,5 / 0,6 | 5 / 16 | 0,4/0,6 · 0,4/0,6 · 0,4/0,6 | 0,4 / 0,6 | 1,7 / 5,3 | resolución |
| S3 máx. | 8,5 / 7,7 / 7,7 | 7,7 | 50 (55) | 5,9 / 4,2 / 4,1 | 4,2 | 16,7 | 1,8 (K1 3) |
| S4 cuadro / gesto | 6,1/6,6 · 5,6/6,1 · 5,1/5,6 | 5,6 / 6,1 | 33 / 100 | 2,7/2,9 · 2,3/2,9 · 2,3/2,8 | 2,3 / 2,9 | 6,0 / 18,2 | 2,4 / 2,1 (K2) |
| S5 máx. | 128,4 / 109,8 / 133,8 | 128,4 | 300 (330) | 56,1 / 74,4 / 76,1 | 74,4 | 100 | 1,7 (K1) |
| P2 (una por apertura) | 851,8 / 745,9 / 896,3 | **851,8** | informa | 159,4 / 150,4 / 160,4 | **159,4** | informa | 5,3 |
| F1 máx. | 3,9 / 3,7 / 4,0 | | 50 | 3,1 / 2,9 / 4,6 | | 9 | |
| F2 máx. | 152,9 / 98,1 / 110,0 | | 1000 | 76,0 / 72,5 / 71,3 | | 1000 | |
| F3 máx. | 215,0 / 168,3 / 168,6 | | 3000 | 84,7 / 76,9 / 78,3 | | 1000 | |

- **B en la netbook:** pasan todas por la mediana. Informan: B10 151,0 / 118,6 / 114,9 ms por gesto (mediana 118,6; fase 5: 121–128); corridas sueltas que fallan: caliente 1 con B12 4,8 ms (mediana 3,3 ≤ 4,5) y B16 1 lento (52,7 ms por gesto; mediana 0 lentos), caliente 3 con B15 1 lento (máx. 18,9 ms; mediana 0). B1 142,8–170,9 ms (mediana), B2 24,2–32,5, B6 1 lento en las calientes 1 y 3 (máx. 28,4; tope ≤ 1 por gesto), B16 por gesto 42,9–52,7. B9 N = 500 en las 6.
- **B en la PC:** las 6 corridas pasan todo; B10 29,1–35,6, B9 N = 500.
- **S6, desglose en la netbook (máx.):** netlist 10,5–34,5 ms (el 34,5 es la caliente 3; en las otras 5 corridas 8,7–12,5), cuadro 71–103 ms en 11–13 cuadros. PC: netlist 6,0–6,9, cuadro 16,8–20,9 en 4–5 cuadros.
- **S1, desglose en la netbook (máx.):** netlist 8,1–9,7 ms (T28: ≤ 27,5), cuadro 94–107 ms en 15–17 cuadros. S5 de pared (informa): 446–483 ms (fase 5: 391–436). Cadena de 100 de S4: gesto 72–95 ms.
- **P2 y el cambio de C1** (los canvas de la paleta, montados después del primer cuadro nítido): **la netbook no muestra nada, ni a favor ni en contra.** No hay P2 de la netbook sin el cambio (la marca nació en T37, después de la `0.1.5`), así que no hay base. Lo que se movió es chico frente a P2: dibujar las 32 miniaturas cuesta en la netbook 1,1–1,4 ms de mediana (máx. 5,9), menos del 1 % de 852 ms, y P2 varía 150 ms entre aperturas (746–896). El cociente netbook / PC de P2 (5,3) queda en la escala de K2 (5,5): nada indica que la paleta retrase el primer cuadro de la netbook más que el de la PC. P1 no mide montar los 32 canvas (solo el dibujo); ese costo no está medido aparte.
- **La PC salió más lenta que en C1** (mismas reglas, por tope: pasa igual). Mediana de las calientes contra C1 (exe `--no-bundle`, 2026-11-25): S6 27,9 / 17,9, S1 24,9 / 19,3, S5 74,4 / 46,4 (la caliente 1 dio 56,1), S3 4,2 / 3,0, P2 159,4 / 153,2. Por eso los cocientes de hoy quedan por debajo de los de la fase 5 (S1 4,2 / 4,6, S3 1,8 / 3,1, S5 1,7 / 2,4). No se volvió a medir; informa.
- **Frías fuera de su rango (informan):** netbook B1 (frías 1 y 2; máx. 259,9 en la 2), B3 fría 1 (máx. 23,9 ms, 1 lento), B4 máx. (frías 1 y 3), B8 fría 2 (37,5), B11 (frías 1 y 2), F1 fría 2 (5,3), F2 (fría 1 188,5; fría 2 mediana), S1 (frías 1 y 3: 121,3 y 143,4), S3 fría 1 (mediana 9,5), S5 fría 1 (141,2 / 134,9); PC S1 fría 1 (29,4), S3 fría 3 (mediana 4,7), S5 fría 1 (mediana 74,1).
- **Fila 3, `npm run circuito`** (`BORNERA_BASE=inversion-potencia`, `inversion-a-mano.brn` fuera del repo): **pasa a la tercera versión del archivo**, «misma partición que la base (20 redes, 58 bornes)». La 1.ª no tenía H1 ni H2, tenía F1 y F2 cambiados y la fase de mando en L0; la 2.ª tenía el fusible y el 95-96 con los bornes al revés (L1 → F1·2, F1·1 → F2·96, F2·95 → S0·11: equivale eléctricamente, pero la comparación es por borne). Bruno corrigió las dos; el criterio no cambió.
- **Timeout de `npm test` (informa; no se tocó el test ni su límite):** `src/editor/bancoPotencia.test.ts:64` («está tendida como W») tardó 22,1 s contra el límite de 20 s en dos corridas completas de `npm test` con la PC cargada (112 workers); solo, 10,8 s. Pasaba en C1 y no cambió código; `tests.yml` en verde (última corrida, 2026-11-25, `v0.1.6-alpha.1`). Pendiente.

## «Probar la fase 6» en la PC, contra `954f011` (fase 6, C1) — 2026-11-25

**Criterio escrito antes de medir** (`docs/plan-C1-fase6.md`, aprobado con 4 ajustes): ABBA en WebView2 (`probar-webview2.mjs --fase6`: A corre «Probar la fase 6» y B «Probar la fase 5», 3 bloques, fría + caliente) contra `954f011` (cierre de la fase 5), misma escena de B (sin J-A). B1–B16 con D6b-C (B2 por mediana de la 1.ª, a mano); F por tope; S1–S5 por tope, con no regresión en S2, S3 y S5 (S1 y S4 informan). **S6 y P1 solo por tope** (B no los tiene): mediana ≤ 54,5 / 9,1, máx. ≤ 60,0 / 10,1 aparte. **P2 informa** (B no tiene la marca) y se compara con 139,3 (`24090e0`) y 148,9 (`f9d3b10`). Una sola repetición, solo por un control (B13, B15, S4, o máx. de S6/P1 sobre el tope con la mediana dentro).

**Cómo se midió:** enchufada, «Mejor rendimiento», apps cerradas (Bruno), sin otra Bornera. A `0.1.5-c1.0` (`81a1c4b`, con los canvas de la paleta montados después del primer cuadro nítido); B `0.1.5-c1b.0`, de un worktree temporal en `954f011` (`npm ci`, `svelte-kit sync`), borrado con `git worktree remove` y `prune`. Los dos con `tauri build --no-bundle`, versión solo en `package.json` (revertida). Edge 158. Las 12 aperturas terminaron (39–43 s).

**Resultado: pasa en el primer ABBA.** Nada sube; no hizo falta repetir.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S6 | máx. | 54,5 (máx. 60,0) | **17,9** | 20,5 | — | sin base |
| P1 | máx. | 9,1 (máx. 10,1) | **0,4** | 0,4 | — | sin base |
| P2 | una por apertura | informa | **153,2** | 186,5 | — | informa |
| S1 | máx. | 54,5 | 19,3 | 22,5 | 20,3 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,4 | 0,3 / 0,5 | 0,2 / 0,3 | pasa |
| S3 | máx. | 16,7 | 3,0 | 3,3 | 3,0 | pasa (≤ 4,0) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 1,9 / 2,2 | 2,3 / 2,5 | 2,0 / 2,3 | informa (R-A) |
| S5 | máx. | 100,0 | 46,4 | 49,1 | 47,7 | pasa (≤ 52,4) |

- **P2 no bajó:** A 186,5 · 158,8 · 158,4 · 146,2 · 136,4 · 148,0 ms, mediana 153,2, contra 148,9 (`f9d3b10`, T38) y 139,3 (`24090e0`). Montar los canvas después del primer cuadro no se nota en P2 (la 1.ª apertura, fría del sistema, es la más alta, como en T37 y T38). Son sesiones distintas y aquí no hay B que lo mida en el mismo ABBA: se informa tal cual y el cambio no se agranda (ajuste 3). Se mira en C3.
- **S1, desglose (mediana de las calientes, ms):** A R4 0,8 · netlist 3,6 · iniciar 1,3 · cuadro 14,1; B R4 0,7 · netlist 3,3 · iniciar 1,4 · cuadro 14,6. Contra `954f011`, A queda 1,0 ms **por debajo** (19,3 / 20,3) y ninguna parte cambia más de 0,5 ms. La suba de T38 (17,8 → 20,5) no se ve contra la base de la fase 5: no está en ninguna parte del desglose; el 17,8 de `24090e0` fue el bajo de esa sesión (S1 varía ~2 ms entre sesiones).
- S6, desglose (mediana): R4 0,9 · netlist 4,3 · iniciar 1,5 · cuadro 12,2. Calientes 19,0 · 18,4 · 17,5 · 17,3 · 20,5 · 17,4; frías 16,6–19,1.
- P1: calientes 0,3–0,4; frías 0,3–0,6.
- **B2 1.º (decide): 10,3 → 10,3, igual. B2 2.º (informa): 10,7 → 11,7, igual (+1,0 ms).** B10 22,9 → 22,5. B13 y B15 (control) iguales. B9 500 / 500.
- F1 2,9–3,7 ms (≤ 9); F2 ≤ 68,3 y F3 ≤ 87,7 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 40,9 · F3 53,8.
- Frías fuera del rango de sus calientes (+1 ms, informan): B 8, A 2 (B6 máx. 10,5 y 11,0).
- S5 de pared (informa): 156,9 ms. Cadena de 100 de S4 (informa): 5,0 / 12,9 ms.

## Paleta con miniaturas: P1 y el juicio de P2 (fase 6, T38) — 2026-11-25

**Criterio escrito antes de medir** (`docs/plan-T38.md`): ABBA en WebView2 (`probar-webview2.mjs --fase6 --base-fase6`: A y B corren «Probar la fase 6», 3 bloques, fría + caliente) contra `24090e0`, misma escena de B (`TIPOS_ESCENA_013`; la paleta sigue en 200 px, sin J-A). **P1 (ajuste 4), la regla de S6:** decide la mediana de las calientes ≤ 9,1 ms; el máx. ≤ 10,1 aparte (un pico aislado: se repite el ABBA una vez); no regresión «sin base» (B no tiene P1). **P2 (D30-A):** mediana de las aperturas de A ≤ la de B del mismo ABBA + máx(1 ms, 10 %); 134,3 ms de T37 es referencia. **S6:** mediana ≤ 54,5, máx. ≤ 60,0 aparte, una sola repetición, y no regresión contra B. S1–S5, B1–B16 y F con las reglas de T35–T37 (B2 por mediana de la 1.ª, a mano).

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera (los WebView2 abiertos eran del buscador de Windows). A `0.1.5-t38.0` (`d6b0c07`, `tauri build --no-bundle`, versión solo en `package.json`, revertida); B `0.1.5-t37.0`, el exe de release de T37 (`29ffb86`, mismo `src/` que `24090e0`); la versión de cada uno, confirmada en el encabezado de sus 12 corridas. Edge 158. Las 12 aperturas terminaron (39–42 s cada una).

**Resultado: pasa.** P1, P2 y S6 pasan; S1–S5, B1–B16 y F pasan; nada sube. No hizo falta repetir.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| P1 | máx. | 9,1 (máx. 10,1) | **0,4** | 0,4 | — | sin base |
| P2 | una por apertura | no regresión | **148,9** | 173,6 | 139,3 | pasa (≤ 153,2) |
| S6 | máx. | 54,5 (máx. 60,0) | 19,5 | 23,5 | 20,1 | pasa (≤ 22,2) |
| S1 | máx. | 54,5 | 20,5 | 21,8 | 17,8 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,4 | 0,3 / 0,4 | 0,2 / 0,4 | pasa |
| S3 | máx. | 16,7 | 3,0 | 3,2 | 3,1 | pasa (≤ 4,2) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 2,1 / 2,4 | 2,7 / 2,9 | 2,2 / 2,4 | informa (R-A) |
| S5 | máx. | 100,0 | 47,8 | 48,6 | 48,4 | pasa (≤ 53,2) |

- **P1:** calientes 0,4 · 0,3 · 0,4 · 0,4 · 0,4 · 0,4 ms; frías 0,3–0,6. Las 32 miniaturas de cero (solo el dibujo en los canvas, sin pintar la pantalla) cuestan menos de medio milisegundo: el tope de la netbook (50 ms) queda lejos.
- **P2:** A 159,6 · 151,8 · 145,9 · 141,3 · 173,6 · 143,6 ms (mediana 148,9); B mediana 139,3; límite 153,2. Sube 9,6 ms (7 %): montar la paleta con 32 canvas, grupos y subgrupos antes del primer cuadro (las miniaturas se dibujan después y no entran). En T37, B daba 134,3.
- **S1 (informa, R-A):** 17,8 → 20,5 de mediana, sobre el límite de la no regresión (19,5), pero S1 se juzga solo por tope (54,5) y pasa. El desglose (R4 0,9 · netlist 4,1 · iniciar 1,4 · cuadro 13,9) es como el de T37 (1,0 · 3,5 · 1,3 · 14,1): T38 no toca ese camino. Se mira en C3.
- **B2 1.º (decide): 10,6 → 10,6, igual. B2 2.º (informa): 10,9 → 11,1, igual.** B10 23,1 → 23,1. B13 y B15 (control) iguales.
- S6, desglose (mediana): R4 0,8 · netlist 4,8 · iniciar 1,8 · cuadro 12,4. S5 de pared (informa): 162,4 ms. Cadena de 100 de S4 (informa): 5,0 / 12,3 ms.
- F1 2,9–4,9 ms (≤ 9); F2 y F3 ≤ 84,3 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 43,0 · F3 52,8.

## Escena de potencia y «Probar la fase 6» (fase 6, T37) — 2026-11-25

**Criterio escrito antes de medir** (`docs/plan-T37.md`): ABBA en WebView2 (`probar-webview2.mjs --fase6`: A corre «Probar la fase 6» y B «Probar la fase 5», 3 bloques, fría + caliente) contra `0322b14`, misma escena de B (`TIPOS_ESCENA_013`, sin J-A). **S6 (ajuste 1):** decide la mediana de las calientes ≤ 54,5 ms; el máx. ≤ 60,0 aparte (un pico aislado: se repite el ABBA una vez; si vuelve, no pasa); sin no regresión (la base no tiene S6). **P2** informa (la base no tiene la marca). S1–S5, B1–B16 y F con las reglas de T35/T36: S1 ≤ 54,5 (máx. 60,0); S2 1,7 / 5,3, S3 16,7, S5 100,0 con tope y no regresión; S4 6,0 / 18,2 por tope; B con D6b-C, **B10 se juzga** y **B2 por mediana, a mano** (B2 1.º decide, B2 2.º informa); F1 ≤ 9 ms, F2 y F3 ≤ 1 s. Control: S4, B13, B15.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera (verificado antes de medir; los WebView2 abiertos eran del buscador de Windows). Dos exes `tauri build --no-bundle` con la versión solo en `package.json` (local, revertida): A `0.1.5-t37.0` (`29ffb86`); B `0.1.5-t37b.0`, de un worktree temporal en `0322b14` con `npm ci` y `svelte-kit sync` (ya borrado). Edge 158. Las 12 aperturas terminaron (38–41 s cada una). Escena de potencia: 2000 componentes, 3519 cables, 95 trifásicas, 1526 redes.

**Resultado: pasa.** S6 pasa por tope; S1–S5, B1–B16 y F pasan; nada sube.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S6 | máx. | 54,5 (máx. 60,0) | **17,4** | 18,0 | — | no aplica |
| S1 | máx. | 54,5 | 19,1 | 21,8 | 18,9 | informa (R-A) |
| S2 | mediana / máx. | 1,7 / 5,3 | 0,2 / 0,3 | 0,3 / 0,4 | 0,2 / 0,3 | pasa |
| S3 | máx. | 16,7 | 3,0 | 3,5 | 2,8 | pasa (≤ 3,8) |
| S4 | cuadro / gesto | 6,0 / 18,2 | 2,0 / 2,3 | 2,3 / 2,6 | 2,0 / 2,3 | informa (control) |
| S5 | máx. | 100,0 | 47,6 | 50,5 | 47,5 | pasa (≤ 52,3) |

- **S6:** calientes 17,4 · 16,8 · 18,0 · 16,6 · 17,8 · 17,3; frías (informan) 17,2–20,7. Desglose (mediana): R4 0,8 · netlist 4,4 · iniciar 1,6 · cuadro 11,6. El supuesto del plan (25–35 ms) era alto: la netlist pesa poco más que en S1 (4,4 contra 3,5) y el cuadro al 31 % pesa menos (11,6 contra 14,1).
- **P2 (informa, base de T38):** 171,4 · 134,0 · 134,5 · 134,4 · 133,3 · 134,2 ms; mediana 134,3. La 1.ª apertura, fría del sistema, tardó más.
- **B2 1.º (decide): 10,1 → 10,7, igual. B2 2.º (informa): 10,3 → 11,1, igual para el script también**: la regla a mano no hizo falta.
- **B10 (juzgada): 21,8 → 21,9, igual.** B13 y B15 (control) iguales.
- S1, desglose (mediana): R4 1,0 · netlist 3,5 · iniciar 1,3 · cuadro 14,1. S5 de pared (informa): 167,8 ms. Cadena de 100 de S4 (informa): 5,0 / 12,3 ms.
- F1 2,9–3,0 ms (≤ 9); F2 y F3 ≤ 68,4 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 42,1 · F3 52,2.
- Frías fuera del rango de sus calientes (+1 ms, informan): 7 en A (B1, B5 2.º, B6) y 4 en B (B1 2.º, B3, B4 2.º, B11).
- Chrome headless (humo, informa): S6 28,4 / 20,4 ms (máx. / mediana); P2 324,0 ms.
- `npm run bench` no se corrió: el dibujo de Editar no cambia (el Lienzo solo suma un `if` por cuadro hasta la marca); decide el ABBA.

## Mando y protecciones que conducen (fase 6, T36) — 2026-11-25

**Criterio escrito antes de medir** (`docs/plan-T36.md`): ABBA en WebView2 (`probar-webview2.mjs --fase5 --base-fase5`, 3 bloques, fría + caliente) contra `80c82f9`, misma escena (`TIPOS_ESCENA_013`, sin J-A). S1 ≤ 54,5 (máx. 60,0) y no regresión; S2 1,7 / 5,3, S3 16,7, S5 100,0: tope y no regresión; S4 6,0 / 18,2 por tope. B1–B16 con D6b-C (**B2 por mediana**: B2 1.º decide y B2 2.º informa). **B10 se juzga.** F1 ≤ 9 ms, F2 y F3 ≤ 1 s. Control: S4, B13, B15.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera (verificado antes de medir). Dos exes `tauri build --no-bundle` con la versión solo en `package.json` (local, revertida): A `0.1.5-t36.0` (`2d5ff12`); B `0.1.5-t36b.0`, de un worktree temporal en `80c82f9` con `npm ci` y `svelte-kit sync` (ya borrado). Edge 158. Las 12 aperturas terminaron (40–42 s cada una).

**Resultado: pasa.** S, B y F pasan; nada sube.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 22,7 | 24,8 | 22,5 | pasa (≤ 24,8) |
| S2 | mediana | 1,7 | 0,2 | 0,2 | 0,2 | pasa (≤ 1,2) |
| S2 | máx. | 5,3 | 0,3 | 0,3 | 0,3 | pasa (≤ 1,3) |
| S3 | máx. | 16,7 | 3,0 | 3,3 | 2,8 | pasa (≤ 3,8) |
| S4 | cuadro | 6,0 | 1,8 | 3,1 | 1,8 | informa (control) |
| S4 | gesto | 18,2 | 2,0 | 3,3 | 2,0 | informa (control) |
| S5 | máx. | 100,0 | 46,1 | 49,4 | 45,8 | pasa (≤ 50,4) |

- **B10 (juzgada): 23,4 → 23,9 ms, igual** (calientes A 22,9–24,8 · B 22,4–24,2).
- **B2 1.º (decide): 10,6 → 10,6, igual. B2 2.º (informa): 11,8 → 11,1.**
- B13 y B15 (control) iguales; B1, B4 2.º, B8 y B16 suben menos de 1 ms o del 10 %: iguales.
- S1, desglose (mediana): R4 0,9 · netlist 4,8 · iniciar 1,6 · cuadro 15,5 (el desglose de B no se imprime: S1 de A y B son iguales, 22,7 y 22,5). S5 de pared (informa): 154,6 ms. Cadena de 100 de S4 (informa): 5,2 / 13,8 ms.
- F1 3,0–4,8 ms (≤ 9); F2 y F3 ≤ 68,0 ms (≤ 1 s). Medianas de las calientes: F1 2,8 · F2 40,4 · F3 52,5.
- Frías fuera del rango de sus calientes (+1 ms, informan): 8 en A (B1, B2 2.º, B3) y 5 en B (B1, B8, B10).
- `npm run bench` no se corrió: la escena del banco no tiene símbolos de T36 y el dibujo de los de T35 no cambia en Editar; decide el ABBA.

## Símbolos de potencia (fase 6, T35) — 2026-11-25

**Criterio escrito antes de medir** (`docs/plan-T35.md`): ABBA en WebView2 (`probar-webview2.mjs --fase5 --base-fase5`, 3 bloques, 6 aperturas por exe, fría + caliente) contra `446115a`, misma escena (`TIPOS_ESCENA_013`, sin J-A). S1 ≤ 54,5 (máx. 60,0) y no regresión; S2 1,7 / 5,3, S3 16,7, S5 100,0: tope y no regresión; S4 6,0 / 18,2 por tope. B1–B16 con D6b-C (**B2 por mediana**: B2 1.º decide y B2 2.º informa, regla vigente de `plan-fase6.md` §4). **B10 se juzga** (las referencias por polos tocan ese camino). F1 ≤ 9 ms, F2 y F3 ≤ 1 s. Control: S4, B13, B15 (si falla solo una, se repite una vez); si falla una juzgada, se frena y se consulta.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera (verificado antes de medir). Dos exes `tauri build --no-bundle` con la versión solo en `package.json` (local, revertida): A `0.1.5-t35.0` (`b060cfb`); B `0.1.5-t35b.0`, de un worktree temporal en `446115a` con `npm ci` y `svelte-kit sync` (ya borrado). Edge 158. Las 12 aperturas terminaron (38–41 s cada una).

**Resultado: pasa.** S pasa (cierre «pasa»), F pasa, B1–B16 iguales salvo B2 2.º, que informa.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 20,1 | 21,9 | 19,9 | pasa (≤ 21,9) |
| S2 | mediana | 1,7 | 0,2 | 0,2 | 0,2 | pasa (≤ 1,2) |
| S2 | máx. | 5,3 | 0,3 | 0,4 | 0,3 | pasa (≤ 1,3) |
| S3 | máx. | 16,7 | 3,0 | 3,3 | 3,0 | pasa (≤ 4,0) |
| S4 | cuadro | 6,0 | 2,0 | 2,7 | 2,2 | informa (control) |
| S4 | gesto | 18,2 | 2,3 | 3,2 | 2,4 | informa (control) |
| S5 | máx. | 100,0 | 47,9 | 50,4 | 48,0 | pasa (≤ 52,9) |

- **B10 (juzgada): 22,5 → 21,9 ms, igual** (calientes A 21,5–23,2 · B 21,8–23,0).
- **B2 1.º (decide): 10,1 → 10,6, igual. B2 2.º (máx. de deshacer «Duplicar todo», informa): 10,2 → 12,3 ms**; el script lo marca «NO pasa» porque aplica D6b-C sin la excepción B-A. Calientes A 10,3–13,5 · B 9,8–13,8: los rangos se pisan, como el máximo bimodal de T32. T35 no suma trabajo en ese camino salvo un `for…of` sobre un arreglo vacío fijo por componente (R10 en `avisosHoja`).
- B13 y B15 (control) iguales; B5 2.º 3,8 → 3,0; B1 1.º y 2.º, B4, B6, B11, B16 iguales.
- S1, desglose (mediana): R4 0,9 · netlist 2,8 · iniciar 1,3 · cuadro 14,1. S5 de pared (informa): 160,4 ms. Cadena de 100 de S4 (informa): 4,9 / 11,8 ms.
- F1 2,9–3,1 ms (≤ 9); F2 y F3 ≤ 63,8 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 38,2 · F3 51,7.
- Frías fuera del rango de sus calientes (+1 ms, informan): 10 en A (B1, B4 2.º, B5 2.º) y 7 en B (B1, B5 2.º, B6, B16).
- `npm run bench` no se corrió: la escena del banco no tiene símbolos de T35 y su texto de referencias no cambia (contactos de un polo); decide el ABBA.

## Polos y netlist multipolo (fase 6, T34) — 2026-11-24

**Criterio escrito antes de medir** (`docs/plan-T34.md`, aprobado con 4 ajustes): ABBA en WebView2 (`probar-webview2.mjs --fase5 --base-fase5`, 3 bloques, 6 aperturas por exe, fría + caliente) contra `954f011`, misma escena (sin J-A). S1 (arma la netlist): tope 54,5 (máx. 60,0) **y no regresión (ajuste 1)**. S2 1,7 / 5,3 (máx. 2,7 / 6,3), S3 16,7 (18,4), S5 100,0 (110,0): tope y no regresión (mediana A ≤ B + máx(1 ms, 10 %)). S4 6,0 / 18,2 (7,0 / 20,0): control, por tope. B1–B16 con D6b-C (B2 por mediana); F1–F3 por tope. **Ajuste 4:** si falla solo una fila de control (B13, B15, S4), se repite el ABBA una vez; si falla una que se juzga, se frena y se consulta sin volver a medir.

**Cómo se midió:** enchufada, «Mejor rendimiento» y apps cerradas (Bruno). Dos exes `tauri build --no-bundle` con la versión solo en `package.json` (local, revertida): A `0.1.5-t34.0` (`e904417`) y después `0.1.5-t34.1` (`3fa36a3`); B `0.1.5-t34b.0`, de un worktree temporal en `954f011` con `npm ci` y `svelte-kit sync`. Edge 158.

**Primer intento: cortado, sin juicio.** La apertura 1 (A) terminó en 44 s; en la 2, **el exe de B tardó más de 4 min en «Probar la fase 5»** (límite de `probar-webview2.mjs`) y la corrida se cortó sin tabla. Abierto solo después, el mismo exe la terminó en 24 s (primera apertura de un exe recién compilado; causa no confirmada). Se relanzó el ABBA entero.

**ABBA 1 (A = `e904417`): no pasa B5 2.º.** S1–S5 pasan (S1 20,6 / 25,6, sin regresión: B 21,5, límite 23,6); F pasa; B13 y B15 iguales; todo «igual» salvo **B5 2.º (máximo de deshacer «Pegar 500»): B 2,2 → A 3,9 ms** (calientes A 4,6 · 6,8 · 2,1 · 4,1 · 3,8 · 2,6; B 2,6 · 2,0 · 2,3 · 2,0 · 2,2 · 2,1). B5 1.º igual (1,9). Se frenó y consultó (ajuste 4).

**Diagnóstico (Bruno, opción A acotada, reglas fijadas antes de medir):**
1. *Asignaciones por llamada que sumó T34:* `polosDe` armaba `[[a, b]]` en cada llamada para un contacto de 2 bornes; `armarNetlist` creaba una clausura por contacto (`forEach`) y otra por armado (`sumarFuente`); `redes()` y la netlist normalizaban el nombre de cada borne de una fuente de varios bornes. `nombraRed`, R9 y R6 incremental no crean nada. **Ninguna está en el camino de deshacer «Pegar 500»** (se llaman al entrar a Simular o con una trifásica en la hoja).
2. *Node* (`deshacer` de «Pegar 500» con la escena 2000 + 3030 y el recorte de 500 del banco, 4 procesos por lado A B B A A B B A, 60 medidos + 10 de calentamiento): mediana de medianas A 2,13 · B 2,04 ms; mediana de máximos A 4,41 · B 3,90 ms. **A ≈ B** (dentro de máx(1 ms, 10 %)); el pico más alto fue de B (12,2).
3. *Una traza de A en WebView2* (corrida caliente, B5 1,9 / 3,7 ms): el escenario entero (preparar, 3 pegar, 3 deshacer y cuadros) es **una sola tarea de 471 ms** con 6 `MinorGC` de 0,9–2,0 ms; el exceso del máximo (1,8 ms) mide como un `MinorGC`, pero la traza no tiene marcas por paso: **no se puede atribuir** un GC a un deshacer.

**Salida (regla de Bruno):** había asignaciones evitables → se quitaron (`3fa36a3`: `polosDe` memorizado por definición, `for` en vez de `forEach`, `sumarFuente` fuera, nombres de borne tal cual), tests en verde, y **ABBA nuevo completo** con las mismas reglas.

**ABBA 2 (A = `3fa36a3`): pasa todo.** B1–B16 nada sube (**B5 2.º 2,4 → 2,2**); B13 y B15 iguales; F pasa; cierre de S: pasa.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 17,3 | 20,9 | 19,4 | **pasa (≤ 21,3, ajuste 1)** |
| S2 | mediana | 1,7 | 0,2 | 0,2 | 0,2 | pasa (≤ 1,2) |
| S2 | máx. | 5,3 | 0,3 | 0,4 | 0,3 | pasa (≤ 1,3) |
| S3 | máx. | 16,7 | 2,9 | 3,8 | 2,9 | pasa (≤ 3,9) |
| S4 | cuadro | 6,0 | 2,0 | 2,4 | 2,0 | informa (control) |
| S4 | gesto | 18,2 | 2,3 | 2,7 | 2,3 | informa (control) |
| S5 | máx. | 100,0 | 48,3 | 53,5 | 47,8 | pasa (≤ 52,6) |

- S1, desglose (mediana): R4 0,8 · netlist 3,0 · iniciar 1,1 · cuadro 13,1 (ABBA 1: netlist 4,5). S5 de pared (informa): 164,4 ms. Cadena de 100 de S4 (informa): 5,0 / 12,1 ms.
- F1 2,9–3,2 ms (≤ 9); F2 y F3 ≤ 63,1 ms (≤ 1 s). Medianas de las calientes: F1 2,7 · F2 37,4 · F3 51,3.
- Frías fuera del rango de sus calientes (+1 ms, informan): 10 en A (B5 2.º 4,0 y 7,8 entre ellas) y 4 en B (B5 2.º 7,0).
- Lectura: el código del camino de B5 no cambió entre los dos ABBA y B5 2.º pasó de 3,9 a 2,2; junto con Node (A ≈ B), el pico de ABBA 1 es compatible con GC o ruido del máximo de 3 pasos, sin probarlo.
- `npm run bench` no se corrió: T34 no toca dibujo, arrastre ni mosaicos; decide el ABBA.

## Netbook y PC el mismo día (fase 5, C3) — 2026-11-22

**Criterio escrito antes de medir** (`docs/plan-fase5.md`, secciones 3 y 4; hoja `docs/netbook-fase5.md`): `.msi` de `v0.1.5-alpha.1` (tag sobre `845fe69`, del borrador de `release.yml`) en las dos máquinas, «Probar la fase 5», 3 aperturas × (fría + caliente). S1–S5: mediana de las 3 calientes ≤ tope y máx. ≤ tope + máx(1 ms, 10 %); netbook con sus topes, PC con los de C1. F1–F3 por su tope. B1–B16 contra los topes de la 3b: por fila, la mediana de las corridas; las corridas sueltas que fallan informan; B10 informa. Las frías informan (rango de las calientes + 1 ms). K no se recalcula.

**Cómo se midió:** Bruno, las dos el 22/11 por la tarde (PC 15:02–15:05, netbook 15:28–15:37), Edge 157, «con disco». Filas 0, 2, 2b, 3, 4 y 5 de la netbook: pasan (Bruno). Sin informar: la fila 0 de la PC y las condiciones del banco. Los textos se llaman `n1-…`–`n3-…` (PC) y `frio1`–`caliente3` (netbook), al revés de la hoja.

**Resultado: pasa.**

| # | Netbook cal. 1 / 2 / 3 | Mediana | Tope netbook (máx. adm.) | PC cal. 1 / 2 / 3 | Tope PC | Netbook / PC |
|---|---|---|---|---|---|---|
| S1 máx. | 97,3 / 100,3 / 122,4 | 100,3 | 300 (330) | 21,2 / 22,5 / 21,9 | 54,5 | 4,6 (K2 5,5) |
| S2 med. / máx. | 0,4/0,4 · 0,4/0,5 · 0,4/0,6 | 0,4 / 0,5 | 5 / 16 | 0,2/0,3 · 0,2/0,3 · 0,2/0,3 | 1,7 / 5,3 | resolución |
| S3 máx. | 7,8 / 8,0 / 8,3 | 8,0 | 50 (55) | 2,5 / 2,6 / 2,8 | 16,7 | 3,1 (K1 3) |
| S4 cuadro / gesto | 5,3/5,8 · 5,3/6,0 · 6,0/6,5 | 5,3 / 6,0 | 33 / 100 | 2,2/2,3 · 2,3/2,5 · 2,0/2,3 | 6,0 / 18,2 | 2,4 / 2,6 (K2) |
| S5 máx. | 122,5 / 119,0 / 121,2 | 121,2 | 300 (330) | 51,3 / 46,7 / 52,4 | 100 | 2,4 (K1) |
| F1 máx. | 3,7 / 3,5 / 5,5 | | 50 | 3,2 / 3,0 / 3,1 | 9 | |
| F2 máx. | 100,9 / 96,1 / 134,4 | | 1000 | 57,8 / 52,9 / 56,6 | 1000 | |
| F3 máx. | 249,0 / 175,5 / 191,1 | | 3000 | 61,9 / 62,9 / 64,9 | 1000 | |

- **B en la netbook:** pasan todas por la mediana. Informan: B10 121–128 ms por gesto (3b: 124,5); caliente 1 con B6 2 lentos en un gesto (máx. 22,6 ms) y B11 1,3 % (2 de 152); B12 4,9 ms en las frías 1 y 3 (calientes 3,3–3,9). B1 143–152 ms, B2 24,5–26,4, B16 por gesto 43–45. B9 N = 500.
- **S1, desglose en la netbook (máx.):** netlist 7,0–7,3 ms (T28: ≤ 27,5), cuadro 88–113 ms en 14–18 cuadros. S5 de pared (informa): 391–436 ms. Cadena de 100 de S4: gesto 72–86 ms (PC 11,5–12,2).
- **Frías fuera de su rango (informan):** netbook S3 en las 3 (9,4–10,7 contra 9,3), S5 fría 1 (134,9) y 3 (123,6), F2 fría 1 (138,8), F3 fría 1 (312,0); PC F2 fría 1 (69,8).
- **Arrastres de `npm run bench` (pendiente de C1):** las escenas de 100, 500 y 2000 sin cables no cambian en `845fe69` (`crearEscenaBanco`, sin diferencias contra `48c6048`), así que se midió A = `845fe69` contra B = `946589a`, Edge headless, 3 corridas por lado intercaladas (informa; Edge del usuario abierto). Con todo seleccionado, por gesto: de 100, A 58,4 / 28,6 / 28,4, B 28,6 / 30,8 / 31,6 (los dos grupos de C1 no aparecen); de 500, A 66,9 / 71,2 / 66,2, B 60,4 / 58,4 / 63,2 (mediana +6,5 ms, +11 %, rangos que no se pisan). «Mover todo» de 2000 máx.: A 9,8–9,9, B 9,7–10,1. Ningún cuadro > 10,4 ms ni lento en las 6. Las filas con cables cambian de escena (J-A): informan.

## Escena oficial con la regla de W (fase 5, `codosBanco`) — 2026-11-22

**Criterio escrito antes de medir** (Bruno, J-A y ajustes del plan): ABBA `probar-webview2.mjs --fase5 --base-fase5`, 3 bloques, 6 aperturas por exe (fría + caliente). A = esta tarea; B = `48c6048`. Controles (B15, S1–S4) con la regla de siempre; B1–B14, B16, F1–F3 y S5 solo por su tope en la PC (tabla en `docs/plan-codosBanco.md`; B9, B2 2.º y B16 por gesto informan). El ABBA se repite una vez solo si falla un control; si falla una fila con la escena, se frena sin repetir.

**Cómo se midió:** enchufada, «Mejor rendimiento» (Bruno), sin Opera ni otra Bornera. Dos exes `tauri build --no-bundle` con `0.1.5-alpha.1` (tiene menú de desarrollo): B compilado de `48c6048` antes de tocar el código; A del árbol de la tarea. Edge 157.

**Resultado: pasa.** Controles: B15 igual; S1 18,0 / 21,5, S2 0,2 / 0,3 y 0,3 / 0,3, S3 2,8 / 3,2, S4 2,3 / 2,6 y 2,5 / 2,8 (mediana / máx. de las calientes; todo bajo tope y sin regresión). Con la escena, todo bajo su tope:

| Fila | Tope PC | Mediana A | Máx. A | B (informa) |
|---|---|---|---|---|
| S5 máx. | 100 | **48,5** | 49,4 | 93,3 |
| B1 1.º / 2.º | 150 / 300 | 51,4 / 53,5 | 61,2 / 66,3 | 47,0 / 48,5 |
| B2 1.º (2.º informa) | 40 | 10,8 (12,5) | 12,4 (16,9) | 9,3 (9,3) |
| B4 1.º / 2.º | 40 / 80 | 5,8 / 7,9 | 6,1 / 8,3 | 5,2 / 8,6 |
| B5 1.º / 2.º | 40 / 80 | 1,8 / 2,2 | 1,9 / 3,7 | 1,5 / 1,9 |
| B7 | 5 | 0,9 | 1,5 | 0,9 |
| B10 | 25 | 21,2 | 24,3 | 20,9 |
| B12 | 1,8 | 1,6 | 2,2 (≤ 2,8) | 1,1 |
| B13 p95 / máx. | 3 / 8 | 0,0 / 0,1 | 0,1 / 0,1 | 0,0 / 0,0 |

- Cuadros: B3 y B6 sin lentos (máx. 9,9 y 12,4 ms); B8, B11 y B14 sin cuadros > 16,7 ms (máx. 4,3, 11,0 y 1,0); B16 sin lentos, por gesto 9,1 (B 9,5). B9 N = 500 en las dos.
- F1 2,8–3,1 ms (≤ 9); F2 y F3 ≤ 73,3 ms (≤ 1 s). S5 de pared (informa): 164,4 ms (C1: 285,9). Cadena de 100 de S4: 5,1 / 12,5 ms.
- A − B que sube (informa, no juzga en J-A): B1 47,0 → 51,4 y 48,5 → 53,5, B2 9,3 → 10,8, B12 1,1 → 1,6. La escena nueva tiene más codos (4702 contra 4430) y otras redes (579 contra 714, 51 en corto contra 31).
- **Node (informa, antes → después):** `.brn` 653 364 → 655 938 caracteres; abrir (mediana) 23,6 → 23,6 ms; netlist mediana / máx. 4,19 / 5,99 → 5,58 / 11,37 ms (un proceso suelto; 2.ª corrida 4,88 / 6,63); R11 en reposo al abrir 167–176 → 97–189 ms en total, tramo más largo 7,76 → 6,97 ms, todos los de > 4 ms con GC.

## Cierre de la fase 5 en la PC (C1) — 2026-11-21

**Criterio escrito antes de medir** (Bruno, plan de C1): ABBA en WebView2 (`probar-webview2.mjs --fase5`: A corre «Probar la fase 5» y B «Probar la fase 4», 3 bloques, 6 aperturas por exe, una fría y una caliente) contra `7ed51e4` (cierre de la fase 4). B1–B16 con D6b-C, salvo **B2, que se juzga por la mediana (B-A, Bruno, antes de medir)**: B2 1.º decide y B2 2.º informa. F1–F3 con los topes de la PC. S1–S5 solo por tope (la base no tiene «Probar la fase 5»): mediana de las calientes ≤ tope y máx. ≤ tope + máx(1 ms, 10 %). Si una fila falla, se frena y se consulta, sin volver a medir. `codosBanco` va después de C1 (W-A): cambiaría la escena de B2, B16, F y S5.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera. Dos exes `tauri build --no-bundle` con `0.1.4-c1.0` solo en `package.json` (local, revertida; sin el guion, la base no tiene menú de desarrollo): A = `4e3632e` (HEAD con `--conflicto` en fucsia); B = `7ed51e4`, de un worktree temporal con `npm ci` y `svelte-kit sync` (ya borrado). Edge 157.

**Resultado: no pasa por B1 2.º, causa conocida: GC.** S, F y B2 pasan; B1–B16 iguales salvo **B1 2.º 50,0 → 55,3** (tope 55,0).

| Fila | Número | Tope PC | Mediana A | Máx. A | Juicio |
|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 18,9 | 19,6 | pasa |
| S2 | mediana | 1,7 | 0,1 | 0,1 | pasa |
| S2 | máx. | 5,3 | 0,3 | 0,3 | pasa |
| S3 | máx. | 16,7 | 2,9 | 3,0 | pasa |
| S4 | cuadro | 6,0 | 2,1 | 2,2 | pasa |
| S4 | gesto | 18,2 | 2,4 | 2,6 | pasa |
| S5 | máx. | 100,0 | 86,0 | 100,0 | pasa (máx. ≤ 110) |

- S1, desglose (mediana): R4 0,4 · netlist 4,0 · iniciar 1,1 · cuadro 13,7. S5 de pared (informa): 285,9 ms. Cadena de 100 de S4 (informa): 5,1 / 12,6 ms.
- F1 2,8–3,1 ms (≤ 9); F2 y F3 ≤ 80,4 ms (≤ 1 s).
- B1 (Duplicar todo 2000, paso): 1.º 45,7 → 48,5 (igual), **2.º 50,0 → 55,3 (sube)**; rangos de las calientes 45,5–56,5 (B) y 47,3–62,3 (A). B2 1.º 9,1 → 9,4 y 2.º 9,3 → 9,9: pasa con B-A y con la regla vieja.
- Frías fuera del rango de sus calientes (+1 ms, informan): 6 en A y 4 en B.

**Diagnóstico de B1 2.º (R2, reglas de Bruno antes de diagnosticar: ≤ 3 trazas por exe, sin repetir el ABBA ni volver a juzgar).** Trazas de CDP en WebView2 de «Probar la fase 4» (GC y muestras de CPU cada ~0,5 ms, mapeadas con los sourcemaps del mismo código), 2 por exe: una fría y una caliente. Los pasos de duplicar se separan por las muestras con `duplicarYDeshacer` en la pila.
- En la caliente de A, los 4 pasos medidos tardan 53,4, 49,7, 51,0 y 52,5 ms, con MinorGC de 5,1, 1,6, 5,2 y 4,6 ms: el más largo es el de más GC, y lo que va del más corto al más largo (3,7 ms) es lo que va de la GC (3,6). En B pasa lo mismo (más una MajorGC de 5,1 ms en un paso de calentamiento).
- Las dos versiones recorren las mismas funciones con el mismo reparto (uniones, cables, índice espacial, mosaicos); A no suma trabajo nuevo en el paso (los avisos, R11 incluida, ~1 ms en las dos).
- **Veredicto: el máximo de B1 lo pone la GC que cae dentro del paso.** C1 cierra «no pasa, causa conocida: GC», sin tarea nueva (regla de Bruno).

**`npm run bench`, arrastres (Edge headless, 3 corridas por lado intercaladas, `d16e96a` contra `946589a`): sin resultado claro, pendiente para C3** (medido en C3: ver arriba). Ningún número sube en las 3 corridas. Arrastre con todo seleccionado de 100, por gesto: A 54,6 / 98,8 / 108,2 ms, B 65,3 / 49,0 / 65,3 ms (dos grupos, cerca de 50–65 y de 100, en los dos). De 500: A 71,4 / 93,9 / 117,0, B 85,8 / 75,7 / 116,0. «Mover todo» de 2000, máx.: A 9,6 / 10,1 / 10,0, B 11,0 / 10,4 / 10,0. Los máximos por cuadro no cambian (≤ 3 ms en 100). Decide el ABBA, que no ve nada en B3, B6 ni B16.

## Dibujo del estado (fase 5, T33) — 2026-11-21

**Criterio escrito antes de medir** (`docs/plan-T33.md`): ABBA en WebView2 (`probar-webview2.mjs --fase5 --base-fase5`: A y B corren «Probar la fase 5», 3 bloques, 6 aperturas por exe, una fría y una caliente) contra `946589a`. B1–B16 con D6b-C; F1–F3 con sus topes de la PC. Tope de S1–S5: mediana de las calientes ≤ tope y máx. ≤ tope + máx(1 ms, 10 %); S1 54,5 ms, S4 6,0 / 18,2 ms (cuadro / gesto; máx. 7,0 / 20,0). No regresión de S2, S3 y S5 como en T32 (S5 sobre el tope y sin regresión: «no pasa, causa conocida»). **R-A:** S1 y S4 solo por tope; su no regresión informa (S1 cambia de definición: la base mide el sustituto sin estado; S4 no tiene base). La cadena de 100 de S4 informa y no frena (S4-B). `npm run bench` informa. Si una fila falla en la PC (S4 incluida), se frena y se consulta, sin volver a medir; S1 > 48 ms se avisa; B2 2.º con la regla vigente.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera. Dos exes `tauri build --no-bundle` con `0.1.4-t33.0` solo en `package.json` (local, revertida); la base, de un worktree temporal en `946589a` con `npm ci` y `svelte-kit sync` (ya borrado). Edge 157.

**Resultado: pasa todo.** B1–B16 nada sube (B2 2.º 11,6 → 9,5, baja); F pasa; cierre de S: **pasa**.

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | No regresión |
|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 19,2 | 21,8 | 19,4 | informa (R-A) |
| S2 | mediana | 1,7 | 0,1 | 0,2 | 0,2 | pasa (≤ 1,2) |
| S2 | máx. | 5,3 | 0,3 | 0,3 | 0,3 | pasa (≤ 1,3) |
| S3 | máx. | 16,7 | 2,9 | 3,4 | 3,3 | pasa (≤ 4,3) |
| S4 | cuadro | 6,0 | 2,1 | 2,4 | — | informa (R-A, sin base) |
| S4 | gesto | 18,2 | 2,3 | 2,8 | — | informa (R-A, sin base) |
| S5 | máx. | 100,0 | 95,3 | 98,1 | 94,7 | pasa (≤ 104,1) |

- S1, desglose (mediana): R4 0,4 · netlist 2,2 · iniciar 1,1 (con el dibujo del estado) · cuadro 14,0. S1 completa queda igual que el sustituto de T32 (19,4 en B). S5 de pared (informa): 323,9 ms.
- S4 cadena de 100 (informa, no frena): cuadro máx. 5,2 · gesto máx. 12,8 ms (medianas de las calientes).
- F1 2,8–3,9 ms (≤ 9); F2 y F3 ≤ 79,9 ms (≤ 1 s).
- Frías fuera del rango de sus calientes (+1 ms, informan): 3 en A y 9 en B.
- **`npm run bench` (Edge headless, una corrida de HEAD y una de la base, informa):** ningún cuadro lento en ninguna de las dos. Contra la base, 25 de 225 números suben más de máx(1 ms, 10 %), casi todos en el gesto de los arrastres de 100 y 500 símbolos (p. ej. arrastre con todo seleccionado de 100: 33,6 → 76,6 ms por gesto) y «Mover todo» de 2000 máx. 10,3 → 12,7. El ABBA en WebView2, que decide, no ve ninguna subida en B1–B16.

## Modo Simular (fase 5, T32) — 2026-11-21

**Criterio escrito antes de medir** (`docs/plan-T32.md`): ABBA en WebView2 (`probar-webview2.mjs --base-fase5`: A y B corren «Probar la fase 5», 3 bloques, 6 aperturas por exe, una fría y una caliente) contra `93eb13e`. B1–B16 con D6b-C; F1–F3 con sus topes de la PC. S1, S2, S3 y S5: tope (ajuste 1 de T31) y no regresión (mediana de A ≤ la de B + máx(1 ms, 10 %)). **Ajuste 1 de T32:** S5 solo sobre el tope y sin regresión cierra como «no pasa, causa conocida»; cualquier otra falla frena y se consulta, sin volver a medir.

**Cómo se midió:** enchufada (CA), «Mejor rendimiento» (`ded574b5…`), sin Opera, Perplexity ni otra Bornera. Dos exes `tauri build --no-bundle` con `0.1.4-t32.0` solo en `package.json` (local, revertida); la base, de un worktree temporal en `93eb13e` con `npm ci` (ya borrado). Edge 157.

**Resultado:** S, F y 15 de las 16 B pasan. **B2 2.º (máx. de deshacer): no pasa, causa conocida** (Bruno, 2026-11-21).

| Fila | Número | Tope PC | Mediana A | Máx. A | Mediana B | Límite (B + máx(1, 10 %)) | Juicio |
|---|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 18,8 | 19,7 | 17,9 | 19,6 | pasa |
| S2 | mediana | 1,7 | 0,1 | 0,2 | 0,2 | 1,2 | pasa |
| S2 | máx. | 5,3 | 0,3 | 0,4 | 0,3 | 1,3 | pasa |
| S3 | máx. | 16,7 | 3,0 | 3,4 | 3,2 | 4,2 | pasa |
| S5 | máx. | 100,0 | 95,5 | 99,0 | 92,2 | 101,4 | pasa |

- Cierre de S (ajuste 1): **pasa**. S1, desglose (mediana): R4 0,4 · netlist 4,0 · iniciar 0,6 · cuadro 14,8; ahora por `Editor.entrarSimulacion`, la entrada de F5 (S-A). S5 de pared (informa): 319,9 ms. Frías de S5 de A hasta 103,5 (informan).
- F1 2,8–3,0 ms (≤ 9); F2 y F3 ≤ 72,7 ms (≤ 1 s).
- **B2 2.º: 9,6 → 10,8 ms (+1,2 ms, +12,5 %), sube por D6b-C.** Calientes de B: 9,7 · 9,2 · 11,9 · 9,6 · 9,5 · 10,2; de A: 9,1 · 11,7 · 9,3 · 9,9 · 11,8 · 11,6. En los dos exes el máximo cae en dos grupos (cerca de 9 y de 11,7 ms): A tuvo 3 de 6 en el alto y B 1. Los rangos se pisan (B 9,2–11,9 · A 9,1–11,8) y la mediana de B2 (1.º) no sube (9,3 → 9,1). El mismo síntoma apareció en T29 (B2 máx. 9,3 → 11,1). El camino de deshacer no pasa por el código de T32 (lectura del diff). **Decisión de Bruno: «no pasa, causa conocida»; no es un cambio de regla y no se volvió a medir.** Pendiente para C1: decidir, antes de medir, si B2 se juzga por la mediana.
- Frías fuera del rango de sus calientes (+1 ms, informan): 12 en A y 12 en B.

## Banco de mando, «Probar la fase 5» (fase 5, T31) — 2026-11-21

**Criterio escrito antes de medir** (`docs/plan-T31.md`): ABBA en WebView2 (`probar-webview2.mjs --fase5`, 3 bloques, 6 aperturas por exe, una fría y una caliente) contra `6a4a7dd` (AB-A). B1–B16 con D6b-C; F1–F3 con sus topes de la PC. **S (ajuste 1, cambio de regla autorizado por Bruno):** mediana de las calientes ≤ tope y máximo ≤ tope + máx(1 ms, 10 %); las frías informan.

**Cómo se midió:** enchufada, «Mejor rendimiento» (`ded574b5…`), Opera y Perplexity cerrados, sin otra Bornera. Dos exes `tauri build --no-bundle` con `0.1.4-t31.0` solo en `package.json` (local, revertida); la base, de un worktree temporal en `6a4a7dd` con `npm ci` (ya borrado). Edge 157. Escena de mando 2000: 2000 componentes + 2200 cables, 300 bobinas (E-A). S5: escena de F1–F3 (2000 + 3030), 44 tramos y 13 394 avisos R11 por vuelta.

**Resultado: pasa todo.** B1–B16, nada sube; F1 2,8–3,1 ms (≤ 9), F2 y F3 ≤ 77,4 ms (≤ 1 s).

| Fila | Número | Tope PC | Máx. permitido | Mediana calientes | Máx. calientes | Calientes | Juicio |
|---|---|---|---|---|---|---|---|
| S1 | máx. | 54,5 | 60,0 | 18,4 | 19,6 | 18,3 · 16,7 · 17,4 · 18,7 · 19,6 · 18,4 | pasa |
| S2 | mediana | 1,7 | 2,7 | 0,2 | 0,2 | 0,2 (las 6) | pasa |
| S2 | máx. | 5,3 | 6,3 | 0,3 | 0,3 | 0,3 (las 6) | pasa |
| S3 | máx. | 16,7 | 18,4 | 3,1 | 5,9 | 3,2 · 3,1 · 5,9 · 3,1 · 2,9 · 3,1 | pasa |
| S4 | — | 6,0 / 18,2 | | | | se mide en T33 (S4-A) | |
| S5 | máx. | 100,0 | 110,0 | 93,4 | **99,8** | 88,4 · 95,4 · 91,7 · 99,8 · 95,1 · 91,3 | pasa |

- **S1, desglose** (mediana de las calientes, ms): R4 0,4 · netlist 1,8 · iniciar 0,5 · cuadro 15,3. La netlist sola (N-A, informa): 1,7–4,3 ms. S1 queda lejos del aviso de 48 ms.
- **S5 está en el borde:** máx. 99,8 contra 100 (frías hasta 101,8). Es R11 de la escena con 10 250 aparentes (resuelto en `codosBanco`: S5 48,5 / 49,4).
- **S5 de pared** (informa): 292–335 ms desde abrir hasta los avisos: cada `setTimeout(0)` encadenado espera ≥ 4 ms en Chromium (44 tramos).
- Frías fuera del rango de sus calientes (+1 ms, informan): 12 en A (B1, B10, B11) y 10 en B.
- Chrome headless (humo, informa): S1 36,3, S2 0,6, S3 4,0, S5 112,6 ms de máximo.

## Avisos R10 y R11 (fase 5, T29) — 2026-11-21

**Criterio escrito antes de medir** (`docs/plan-T29.md`, T-A): ABBA en WebView2 (`probar-webview2.mjs --exe=A,B`, 3 bloques, 6 aperturas por exe, una fría y una caliente por apertura) contra `b6dbeee`, en la misma sesión. En las calientes, A − B ≤ máx(1 ms, 10 %) en mediana y máximo de B1, B2, B4, B5, B10, B12, B13 y B16; cuadros (B3, B6, B11, B14), lentos ±1; B9, mismo escalón. B7, B8, B9 y B15 son de control: si una sale de la regla, se repite el ABBA entero una sola vez.

**Cómo se midió:**
- Enchufada, en «Mejor rendimiento» (`ded574b5…`), sin otra Bornera. Administrador de tareas cerrado; Configuración, suspendida (sin CPU). LegionSpace y el overlay de NVIDIA no se pueden cerrar y estuvieron en todos los ABBA: son parte de la base.
- Los dos exes salen de `tauri build --no-bundle` con la versión `0.1.4-t29.0` solo en `package.json` (local, revertida, sin tag): con `0.1.4` no hay menú de desarrollo. La base, de un worktree temporal en `b6dbeee` con `npm ci` y `svelte-kit sync`, ya borrado. Edge 157.

**Primer ABBA oficial (`14da3c9`): no pasa B2 máx. ni B4 máx.** (calientes, ms):

| Fila | B (`b6dbeee`) | A (`14da3c9`) | Juicio |
|---|---|---|---|
| B2 máx. | 9,3 | 11,1 | sube |
| B4 máx. | 7,0 | 8,6 | sube |

El diagnóstico (traza de CDP en WebView2) descartó tramos de R11 dentro de los pasos: el banco corre cada escenario sin ceder el hilo, así que el reposo no corre en el medio. La suba venía del trabajo síncrono por comando (juntar lo pendiente, poner al día los vecinos de R11-A) y de una GC mayor en un pegado. Arreglos F1–F4 en `a6519f6`.

**ABBA oficial de `a6519f6` contra `b6dbeee`: pasa, nada sube.** Medianas de las calientes, en ms:

| Fila | Métrica | B (`b6dbeee`) | A (`a6519f6`) | Rango de A | Juicio |
|---|---|---|---|---|---|
| B1 | mediana / máx. | 45,0 / 51,5 | 43,8 / 47,7 | 41,7–45,1 / 44,2–48,5 | igual |
| B2 | mediana / máx. | 8,9 / 11,3 | 9,2 / 10,8 | 8,9–9,6 / 9,1–**17,4** | igual |
| B3 | lentos / máx. | 0 / 9,6 | 0 / 9,8 | | igual |
| B4 | mediana / máx. | 5,0 / 6,7 | 5,0 / 7,0 | 4,9–5,1 / 6,8–7,5 | igual |
| B5 | mediana / máx. | 1,4 / 1,6 | 1,5 / 2,3 | 1,5 / 1,5–3,2 | igual |
| B6 | lentos / máx. | 0 / 8,1 | 0 / 8,1 | | igual |
| B10 | valor | 20,9 | 20,1 | | igual |
| B11 | máx. / lentos | 9,7 / 0 | 9,1 / 0 | | igual |
| B12 | valor | 1,0 | 1,0 | | igual |
| B13 | mediana / máx. | 0,0 / 0,1 | 0,0 / 0,0 | | igual |
| B14 | máx. / lentos | 0,5 / 0 | 0,5 / 0 | | igual |
| B16 | lentos / por gesto | 0 / 8,4 | 0 / 8,2 | | igual |
| B7, B8, B9, B15 | control | | | | iguales |

- **Picos sueltos de A:** B2 máx. 17,4 ms (una vez en 6 calientes), B5 máx. 3,2 ms. No mueven la mediana.
- Frías fuera del rango de sus calientes (+1 ms, informan): 13 en A y 8 en B (B1, B3, B10 y B11 en A).
- **Node (informa, `tests/bench/r11-tramos-node.mjs`):** la escena oficial tiene 10 250 conexiones aparentes (13 394 avisos R11, cables de `codosBanco` que entran por el cuerpo). Con reloj real, el tramo más largo fue de 5,57 ms, y los 6 de más de 4 ms tuvieron una GC adentro. En `npm test`, el corte a 2 ms se prueba con un reloj falso (cambio de regla de Bruno).

## Netbook y PC el mismo día, K1 y K2 (fase 4, C4) — 2026-11-18

**Cómo se midió:**
- Las dos máquinas con el `.msi` del borrador de `v0.1.4-alpha.2` (`33680e5`). Se usó «Probar la fase 4» (menú de desarrollo), con 3 aperturas × (1 fría con calentamiento + 1 caliente) y «Copiar» cada vez. Edge 157 (WebView2).
- Netbook de 2:57 a 3:15 p. m. PC de 3:50 a 3:53 p. m., en las condiciones del banco.
- Los 12 textos quedaron fuera del repo (`frio1–3`, `caliente1–3`, `pcfrio1–3` y `pccaliente1–3`), igual que en la 3b. Acá va solo la tabla.
- **Excluidas: `c1.txt` y `c2.txt`** (netbook, 2:41 y 2:45 p. m.). Son dos frías anteriores a la serie de 3 aperturas, que no forman parte del protocolo. Se usaron las seis de la serie.

**F en la netbook (máximos en ms): pasan las tres en las 6 corridas.**

| # | Tope netbook | Calientes | Frías |
|---|---|---|---|
| F1 | ≤ 50 (calientes) | 12,0 / 3,5 / 3,6 | 3,4 / 4,1 / 3,8 (informan) |
| F2 | ≤ 1000 (todas) | 127,8 / 115,5 / 133,3 | 125,3 / 105,0 / 123,6 |
| F3 | ≤ 3000 (todas) | 162,7 / 154,6 / 153,7 | 166,3 / 157,8 / 157,0 |

- F1 = 12,0 en la caliente 1. En esa misma corrida, B5 2.º (20,3), B6 (1 lento) y B11 también se van. Es una corrida ruidosa; las otras dos dan 3,5 y 3,6.

**B1–B16 en la netbook: pasan con la regla vigente de la 3b.**
- **B10** (rehacer por gesto, informativa desde la 3b): 118,2–138,8 ms en las 6, contra los 62,5 del tope. En la 3b la mediana había dado 124,5. No es una regresión.
- **B11** (cuadros del rehacer): decide la mediana de las corridas (3b). Máx. 18,3 ms y 0,6 % > 16,7 ms, así que **pasa**. Corrida suelta que falla, informada: caliente 1, máx. 27,2 ms y 1,9 % (3 de 162).
- B9: N = 500 en las 6. Las demás filas, dentro del tope en todas las corridas.

**PC el mismo día (máximos en ms; topes de PC de C1):** F1 3,4 / 2,7 / 2,8 en las calientes (≤ 9). F2 31,6–39,7 y F3 50,7–64,1 en las 6 (≤ 1000). B1–B16 dentro del tope en las 6.

**Frías (regla de C4: dentro del rango de las calientes del mismo exe, más 1 ms; informan).** Salen de `friasFuera`.
- **Netbook:**
  - **B1** 1.º: 138,3 y 133,3, debajo de 141,2–156,8. 2.º: 144,2 (debajo) y 223,6 (arriba de 157,1–214,1).
  - **B3 máx.**: 21,7, arriba de 12,4–12,6, con 1 lento en la fría 3.
  - **B2** 1.º: 22,1, debajo de 24,2–25,6. 2.º: 37,0, arriba de 26,8–34,0, y 23,4, debajo.
- **PC:**
  - B1 1.º: 56,9 y 50,4. B1 2.º: 79,7, 53,0 y 52,6.
  - B10: 28,1. B16 por gesto: 11,7.
  - Todas arriba del rango.
- **B1 y B3 máx. siguen en seguimiento** (T26, T27, C1 y ahora la netbook). B1 se repite en todas las mediciones. En la netbook, varias frías quedan **por debajo** de las calientes: la fría no es siempre la más lenta.

**K1 y K2** (`calcular-factores.mjs`, mediana de las 3 calientes de cada máquina; grupos fijados en C1, con B13 incluido):

| # | K | PC | Netbook | Netbook / PC |
|---|---|---|---|---|
| B1 | K1 | 45,5 | 151,4 | 3,33 |
| B2 | K1 | 9,6 | 25,5 | 2,66 |
| B4 | K1 | 5,3 | 16,1 | 3,04 |
| B5 | K1 | 1,6 | 3,8 | 2,37 |
| B7 | K1 | 0,9 | 2,8 | 3,11 |
| B10 | K1 | 22,2 | 137,6 | 6,20 |
| B12 | K1 | 1,1 | 3,3 | 3,00 |
| B13 | K1 | 0,1 | 0,1 | 1,00 |
| F1 | K1 | 2,6 | 3,0 | 1,15 |
| F2 | K1 | 24,0 | 69,3 | 2,89 |
| B3 | K2 | 9,8 | 12,5 | 1,28 |
| B6 | K2 | 8,4 | 11,8 | 1,40 |
| B11 | K2 | 9,2 | 23,9 | 2,60 |
| B14 | K2 | 0,6 | 5,2 | 8,67 |
| B16 | K2 | 9,4 | 46,7 | 4,97 |
| F3 | K2 | 45,9 | 128,5 | 2,80 |

- **K1 = 2,94** (2,94375, entre F2 y B12). **K2 = 2,70** (2,6987, entre B11 y F3). Ninguno pasa K1 > 3 ni K2 > 5,5, así que A–D no se activan.
- El «3,0 sin B13» no se usa: sacar B13 cambiaría el grupo después de medir.
- **Notas para la fase 5:**
  - **B10 ×6,2:** el rehacer al 31 % con referencias es mucho más caro en la netbook que en la PC. El tope de B10 salía de ×2,5 y ya era informativo desde la 3b.
  - **B14 ×8,7:** el valor de la PC (0,6 ms) está cerca de la resolución de 0,1 ms. El cociente no es confiable.
  - B12 y B13 también están cerca de la resolución.
  - La elección de K para los topes de la fase 5 (A o D) queda para el plan de la fase 5.

## «Probar la fase 4» en la PC (fase 4, C1) — 2026-11-18

**Criterio escrito antes de medir** (`docs/plan-fase4.md`, sección 6, C1; commit `7c40c8a`):
- B1–B16: D6b-C sobre las medianas calientes. Si una fila no pasa y el diff de C1 no pasa por su ruta, queda «no pasa, causa conocida», sin volver a medir.
- F1 ≤ 9 ms de máximo en cada caliente. F2 y F3 ≤ 1 s, sobre el máximo de 5 vueltas, en todas las corridas.
- Las frías se informan con la regla de C4. K se anota.

**Cómo se midió:**
- `probar-webview2.mjs --fase4 --bloques=3`: A es el exe de C1 (`bbf650b`), que corre «Probar la fase 4»; B es `6d3ac66`, que corre «Probar la fase 3b».
- 6 aperturas por exe, cada una con una fría y una caliente.
- Enchufada, en «Mejor rendimiento» (modo `ded574b5…`), sin otra Bornera abierta. Edge 157 (WebView2).
- Los dos exes salen de `tauri build --no-bundle`. La base, de un worktree temporal con `npx svelte-kit sync`, ya borrado.
- El exe de C1 es `0.1.4-alpha.1` de release y muestra «Probar la fase 4» en el menú de desarrollo: es el mismo exe que empaqueta el `.msi`.

**F en la PC (A; máximos en ms): pasan las tres.**

| # | Tope PC | Calientes | Frías | Mediana de las calientes |
|---|---|---|---|---|
| F1 | ≤ 9 (calientes) | 2,9–3,1 | 2,8–3,0 (informan) | 2,6 |
| F2 | ≤ 1000 (todas) | 31,4–34,7 en las 12 | | 23,7 |
| F3 | ≤ 1000 (todas) | 45,5–57,5 en las 12 | | 46,0 |

- F2 y F3 corrieron «con disco»: un `.brn` de 73 448 bytes en la carpeta temporal. Al terminar no queda ningún `bornera-medicion-*` en `%TEMP%`.
- Las capacidades no cambiaron.
- De F3, la parte hasta el documento (leer, desempaquetar y deserializar) da como máximo 17,9 ms.
- Lo abierto es igual al documento, y la copia de F1, releída, es igual a `serializar`.
- La salida de emergencia de F1 da como máximo 7,8 ms; no decide.

**B1–B16 (calientes, mediana de 6): todas iguales o bajan, salvo B5 2.º.**
- **B5 2.º** (el máximo de deshacer «Pegar 500») va de 1,9 a 3,0: **no pasa, causa conocida**.
  - La ruta de B5 (pegar y deshacer en el editor y el dibujo, medidos dentro de `medir()` del banco) no tiene cambios en C1.
  - El diff de C1 en el camino de «Probar» es `medirConCalentamiento`: mueve las mismas llamadas a `medirFase3b` a una función, fuera de lo que se cronometra.
  - El valor tiene dos niveles por apertura en los dos exes: ~1,6–1,9 o ~2,8–3,4. A cayó 4 veces en el alto y B, 1. Los rangos se superponen: base 1,8–2,9, C1 1,6–3,2.
  - En T27, el mismo código de `6d3ac66` había dado 3,0 de mediana. Hoy da 1,9.
- Bajan: B2 2.º (11,1 → 9,6), B6 máx. (8,1 → 7,0) y B11 máx. (10,6 → 8,9). B9 = 500 en las 12 aperturas.

**Frías (regla de C4, informan): seguimiento de B1 y B3 máx.**
- **B1 sigue fuera en los dos exes:** 1.º y 2.º, 3 + 3 valores en la base y 2 + 2 en C1. Ya no es solo en el exe nuevo: pasa también en `6d3ac66`.
- **B3 máx. frío queda en rango** en los dos (C1: 9,7 de mediana fría). Esta vez no se repite.
- Además, en C1: B2 1.º (1 valor), B2 2.º (3) y B10 (1, 26,1 ms).
- La prueba real de las frías es la netbook en C4.

**Valores K de la PC** (mediana de las calientes de A; el factor sale en C4):
- K1: B1 45,5 · B2 9,3 · B4 5,0 · B5 1,4 · B7 0,9 · B10 20,6 · B12 1,0 · B13 0,0 · F1 2,6 · F2 23,7.
- K2: B3 9,7 · B6 7,0 · B11 8,9 · B14 0,6 · B16 9,3 · F3 46,0.
- B13 da 0,0 en la PC: no da cociente (`factores.mjs` lo deja fuera).

## Pulsadores desde S0 (fase 4, T27) — 2026-11-18

**Criterio escrito antes de medir** (`docs/plan-fase4.md`, T27): headless (`npm run bench -- --json`) en ABBA ×3 contra `5cf70f2`. Deciden todas las filas con la regla D6b-C, sobre la mediana de las 6 corridas de cada lado:
- «Por gesto» y la mediana del paso: ±10 % o ≤ 1 ms.
- Lentos: ±1.

WebView2 (`probar-webview2.mjs`) se corre solo si alguna fila no pasa.

**Cómo se midió:**
- Enchufada, en «Mejor rendimiento» (modo `ded574b5…`), sin otra Bornera abierta.
- La base sale de un worktree temporal en `5cf70f2`, ya borrado. Hizo falta `svelte-kit sync`: sin `.svelte-kit/`, Vite no transforma la página del banco y cada corrida espera los 10 min del límite.
- Los dos exes de WebView2 salen de `tauri build --no-bundle`. Edge 157.

**Headless: 14 de 75 filas no pasan** (corregido el 2026-11-18, en C1; antes decía 11, con 5 que bajan y 6 que suben). Ninguna pasa por el `Numerador`, y van para los dos lados: 4 bajan y 10 suben. Las tres que pasan por el `Numerador` dan igual (ms, mediana de 6):

| Escenario (2000 + 3000 cables + 30 T, al 31 %) | Por gesto: base | Por gesto: T27 | Paso: base | Paso: T27 | Lentos | Juicio |
|---|---|---|---|---|---|---|
| Pegar 500 y deshacer | 63,9 | 64,8 | 5,55 | 5,55 | 0 / 0 | igual |
| Duplicar todo (2000) y deshacer | 43,9 | 43,9 | 50,05 | 49,85 | 0 / 0 | igual |
| Etiquetar los vacíos (2000) y deshacer | 42,4 | 42,6 | 4,45 | 4,55 | 0 / 0 | igual |

**Las 14 que no pasan** (revisión en C1, sin volver a medir: los mismos 12 JSON del ABBA y el mismo `comparar.mjs` de la sesión de T27). **El 11 no se reproduce con esos JSON**, y no se sabe de dónde salió. Por gesto, en ms, mediana de 6 (Δ de T27 contra la base):

| Escena | Escenario | T27 | Base | Δ |
|---|---|---|---|---|
| 100 | Rehacer al 100 % | 15,4 | 12,4 | +25 % |
| 100 | Seleccionar al 31 % | 10,3 | 8,4 | +22 % |
| 100 | Mover 1 al 31 % | 12,9 | 18,6 | −31 % |
| 100 | Mover todo al 31 % | 43,8 | 53,3 | −18 % |
| 100 | Arrastrar 40 completos al 58 % | 49,2 | 40,7 | +21 % |
| 500 | Editar al 100 % | 8,3 | 10,3 | −20 % |
| 500 | Arrastrar 40 en contornos al 58 % | 20,85 | 18,95 | +10,03 % |
| 2000 | Editar al 31 % | 13,3 | 11,2 | +18 % |
| 2000 | Mover 1 al 31 % | 10,0 | 11,2 | −11 % |
| cables | Soltar con todo seleccionado al 31 % | paso 17,3 | paso 15,7 | +10,2 % (por gesto, igual) |
| cables | Arrastrar todo seleccionado al 31 % | 78,3 | 70,1 | +12 % |
| cables | Cable en curso al 58 % | 22,9 | 20,3 | +13 % |
| cables | Reconectar un extremo libre al 58 % | 25,8 | 22,4 | +16 % |
| cables | Previa de pegar 320 al 31 % | 61,3 | 52,2 | +17 % |

**Causa de cada fila: no se sabe.** Lo verificado:
- **No es código de T27.** El diff contra `5cf70f2` solo toca el `Numerador` (`menorLibre`, `etiquetarLote`, `etiquetarVacios`) y una propiedad de la biblioteca. Ninguna de las 14 pasa por ahí: las etiquetas de la escena salen de la generación del banco y el dibujo no cambió.
- **La corrida `12-A` vino lenta en todo:** +17 % de mediana sobre las 75 filas, y la más lenta en 38 de ellas. La `01-A` es la más lenta en 14. En ABBA ×3, la 1.ª y la 12.ª caen las dos en T27. Por qué vino lenta la 12, no se sabe.
- **El conjunto no es estable:** sin la `12-A` quedan 12, y sin la `01-A` ni la `12-A` también 12, pero entran y salen filas distintas. Con 6 corridas, ±10 % queda por debajo del ruido del headless en estas filas. Algunas tienen dos niveles en los dos lados (Rehacer al 100 %: ~12 y ~16 en T27 y en la base).

**WebView2: `probar-webview2.mjs --bloques=3`.** Son 6 aperturas por exe, cada una con una fría y una caliente. Tabla caliente (mediana de 6, ms):

| # | Métrica | Base | T27 | Juicio |
|---|---|---|---|---|
| B1 | 1.º / 2.º | 44,5 / 51,6 | 44,9 / 48,4 | igual / igual |
| B2 | 1.º / 2.º | 8,9 / 10,4 | 9,3 / 10,4 | igual / igual |
| B3 | lentos por gesto / en total / máx. | 0 / 0 / 9,7 | 0 / 0 / 10,2 | igual |
| B4 | 1.º / 2.º | 5,0 / 6,8 | 5,0 / 6,9 | igual / igual |
| B5 | 1.º / 2.º | 1,4 / 1,6 | 1,5 / **3,0** | igual / **sube** |
| B6 | lentos por gesto / en total / máx. | 0 / 0 / 7,5 | 0 / 0 / 8,1 | igual |
| B7 | valor | 1,0 | 0,9 | igual |
| B8 | máx. / lentos | 4,7 / 0 | 4,5 / 0 | igual |
| B9 | N | 500 | 500 | igual |
| B10 | valor | 20,5 | 20,9 | igual |
| B11 | máx. / lentos | 9,1 / 0 | **10,2** / 0 | **sube** / igual |
| B12 | valor | 1,0 | 1,1 | igual |
| B13 | 1.º / 2.º | 0,1 / 0,1 | 0,1 / 0,1 | igual |
| B14 | máx. / lentos | 0,5 / 0 | 0,8 / 0 | igual |
| B15 | lentos / máx. | 0 / 6,1 | 0 / 5,8 | igual |
| B16 | lentos / por gesto | 0 / 8,4 | 0 / 8,4 | igual |

**Rangos de las calientes en las dos filas que suben:**
- B5 2.º (máximo de deshacer «Pegar 500»): base 1,6–2,3, T27 1,7–3,2. Se superponen.
- B11 máx. (cuadros de rehacer con referencias): base 8,8–10,3, T27 8,8–12,6. Se superponen.

**Frías** (regla de C4: cada una dentro del rango de las calientes del mismo exe, más 1 ms; informan):
- **T27, 4 fuera:** B1 1.º (51,6), B3 máx. (13,4), B8 máx. (7,9) y B16 por gesto (10,3).
- **Base, 9 fuera:**
  - B1 1.º, 3 valores (49,1, 55,2 y 61,4).
  - B1 2.º, 1 valor (65,5).
  - B2 1.º, 1 valor (11).
  - B2 2.º, 2 valores (13,1 y 19,5).
  - B4 2.º, 1 valor (8,4).
  - B10, 1 valor (25,8).
- **B1 y B3 máx. se repiten de T26** (B1 ×3, B3 máx. ×2, B5 2.º ×2, B15 máx. ×1). Quedan en seguimiento para la medición de cierre de la fase 4.

**Veredicto:**
- D6b-C no pasa en B5 2.º y B11 máx.
- Causa conocida: máximos sueltos en filas que no pasan por el `Numerador`. Deshacer un pegado solo saca componentes, y B11 es dibujo.
- B1 y B4, las que sí pasan por el `Numerador`, dan igual.
- Por la regla, no se vuelve a medir para que pase.

## Borrar con T colgando (fase 4, T26) — 2026-11-18

**Criterio escrito antes de medir** (`docs/plan-fase4.md`, T26): decide B16 en caliente, con la regla D6b-C contra la base (±10 % o ≤ 1 ms; lentos ±1) y además el tope absoluto (≤ 11,10 ms por gesto; 0 lentos). B1–B15 se informan. Las frías se informan con la regla de C4 (dentro del rango de las calientes del mismo exe, más 1 ms).

**Cómo se midió:** `probar-webview2.mjs --exe=<T26>,<67e9c4c> --bloques=3`, con 6 aperturas por exe y una corrida fría y una caliente en cada una. Los dos exes salen de `tauri build --no-bundle`; la base, de un worktree temporal en `67e9c4c`, ya borrado. Edge 157 (WebView2).

**1.ª corrida, no vale.** La PC estaba enchufada, pero no se comprobó que estuviera en «Mejor rendimiento»: solo se miró el plan base («Equilibrado»).
- B16 da 10,9 en la base y 11,6 en T26: +0,7 ms, igual por el piso, pero por encima del tope de 11,10.
- Se ve que la sesión vino lenta y dispersa:
  - La base misma va de 8,9 a 17,1 en B16.
  - B1 1.º da 58,5 contra 45,8 en T23.
- Se repitió con el OK de Bruno.

**2.ª corrida (la que vale):** enchufada, en «Mejor rendimiento» (modo `ded574b5…`), sin otra Bornera abierta.

| # | Métrica | Base | T26 | Juicio |
|---|---|---|---|---|
| B16 | por gesto | 8,3 | 8,3 | igual |
| B16 | lentos | 0 | 0 | igual |

- **B16 pasa:** igual a la base y dentro del tope (8,3 ≤ 11,10; 0 lentos). Era lo esperado: B16 borra un componente, y por ese camino la cascada no arma el mapa de las T.
- **B1–B15 (informan):** nada sube; B9 = 500 en las 12 aperturas.
- **Frías (C4, informan):**
  - En la base, 0 valores fuera del rango.
  - En T26, 8 valores fuera, todos máximos sueltos de filas que no pasan por `Borrar`: B1 (3), B3 máx. (2), B5 2.º (2) y B15 máx. (1). Es lo mismo que se vio en T20, donde esos máximos varían igual entre corridas calientes.
  - Las frías de B16 quedan en rango en los dos exes.

## Autoguardado y costo de editar (fase 4, T23 etapa 5, D1) — 2026-11-17

En Node, escena 2000 + 3030 cables, `Editor` real. Cada vuelta hace Mover 1, deshacer, rehacer y Mover de vuelta, con el autoguardado conectado (relojes reales, almacén en memoria) o sin él, alternando. Son 3 procesos y 300 vueltas por modo (más 40 de calentamiento). Script temporal, no commiteado. En ms:

| Proceso | Comando | Mediana sin | Mediana con | Extra (mediana) | Máx. sin | Máx. con | Extra (máx.) |
|---|---|---|---|---|---|---|---|
| 1 | mover | 13,363 | 13,699 | 0,336 | 45,499 | 34,766 | −10,733 |
| 1 | deshacer | 0,416 | 0,429 | 0,012 | 3,208 | 2,452 | −0,756 |
| 1 | rehacer | 0,462 | 0,475 | 0,013 | 3,263 | 2,462 | −0,801 |
| 1 | volver | 10,920 | 10,941 | 0,021 | 34,945 | 25,001 | −9,944 |
| 2 | mover | 12,952 | 12,998 | 0,047 | 31,562 | 32,442 | 0,881 |
| 2 | deshacer | 0,431 | 0,437 | 0,006 | 3,707 | 2,947 | −0,759 |
| 2 | rehacer | 0,469 | 0,475 | 0,006 | 25,339 | 2,102 | −23,236 |
| 2 | volver | 10,412 | 10,469 | 0,057 | 55,657 | 51,702 | −3,956 |
| 3 | mover | 12,304 | 12,368 | 0,065 | 28,733 | 38,415 | 9,682 |
| 3 | deshacer | 0,435 | 0,443 | 0,008 | 5,518 | 2,764 | −2,754 |
| 3 | rehacer | 0,479 | 0,485 | 0,005 | 2,771 | 3,258 | 0,487 |
| 3 | volver | 9,972 | 10,047 | 0,075 | 28,673 | 27,308 | −1,365 |

- **`alCambiar` sola** (20 000 llamadas, rearma el reloj cada vez): mediana 0,001 ms, p99 0,002–0,003 ms y máx. 0,16–0,19 ms en los 3 procesos. Es lo único que el autoguardado suma a cada comando.
- **La resta con − sin no resuelve:** los máximos de Mover saltan de 25 a 55 ms en los dos modos, y la resta da de −23 a +9,7 ms.
- **Juicio (opción A de Bruno):** D1 se juzga con `alCambiar` sola, contra los topes fijados de 0,1 ms (mediana) y 1 ms (máx.): **pasa**. Detalle en `docs/plan-T23.md`, etapa 5.
- **Banco en Chrome** (`npm run bench`, informativo): F1 = 2,8 ms, mediana 2,5 ms, 10 pasos por copia; salida de emergencia (3 de una vez), máx. 16,9 ms.

## Copia de recuperación y ABBA en WebView2 (fase 4, T23 etapa 5) — 2026-11-18

PC enchufada, en «Mejor rendimiento», sin otras apps abiertas. WebView2 Edg/157, exes de release en la misma sesión: HEAD `fb11f65`, la 1b `85cd377` y la base `32c32b4` (antes de T23).

**F1 final** (`f1-webview2.mjs --exe=<1b>,<HEAD> --procesos=3`, intercalados, 20 copias por proceso con 2000 + 3030 cables). F1 es el paso síncrono más largo de la copia:

| Exe | Proceso | Mediana | Máx. | Primera | De una vez (aparte) |
|---|---|---|---|---|---|
| 1b | 1 | 2,8 | 3,0 | 2,8 | — |
| HEAD | 2 | 2,6 | 2,8 | 2,6 | 3 veces, máx. 8,3 |
| 1b | 3 | 2,6 | 3,1 | 2,8 | — |
| HEAD | 4 | 2,7 | 3,1 | 2,8 | 3 veces, máx. 8,1 |
| 1b | 5 | 2,6 | 2,9 | 2,7 | — |
| HEAD | 6 | 2,6 | 2,9 | 2,6 | 3 veces, máx. 8,4 |

- **F1 = 3,1 ms (el mayor de 60) en los dos exes, mediana 2,6 ms. Pasa (≤ 9 ms; objetivo ~3 ms).**
- Se informa, no decide: 5 pasos por copia, duración total con mediana de 20,4 ms y máximo de 130 ms, 0 reinicios.
- Salida de emergencia (D3-A, 3 copias forzadas de una vez por proceso, solo en HEAD): 9 veces, máx. 8,4 ms. Aparte; no decide. La 1b no las tiene.

**ABBA de «Probar la fase 3b»** (`probar-webview2.mjs --exe=<HEAD>,<base>`, 3 bloques, 6 aperturas por exe, una fría y una caliente por apertura). Juicio con la regla D6b-C, sobre la mediana de las 6 calientes. En ms, salvo B9:

| # | Métrica | Base | HEAD | Juicio |
|---|---|---|---|---|
| B1 | 1.º / 2.º | 45,8 / 50,2 | 44,5 / 48,3 | igual |
| B2 | 1.º / 2.º | 9,0 / 10,2 | 8,9 / 10,1 | igual |
| B3 | máx. | 9,7 | 9,8 | igual |
| B4 | 1.º / 2.º | 4,8 / 6,8 | 4,8 / 6,9 | igual |
| B5 | 1.º / 2.º | 1,5 / 2,4 | 1,4 / 1,7 | igual |
| B6 | máx. | 8,3 | 7,2 | baja |
| B7 | valor | 1,1 | 1,0 | igual |
| B8 | máx. | 4,4 | 4,4 | igual |
| B9 | N | 500 | 500 | igual (las 12 aperturas) |
| B10 | valor | 20,4 | 20,4 | igual |
| B11 | máx. | 9,0 | 9,1 | igual |
| B12 | valor | 1,0 | 1,0 | igual |
| B13 | 1.º / 2.º | 0,0 / 0,1 | 0,0 / 0,1 | igual |
| B14 | máx. | 0,6 | 0,5 | igual |
| B15 | máx. | 5,7 | 5,8 | igual |
| B16 | por gesto | 8,8 | 8,6 | igual |

- Los lentos dan 0 en todas las filas y en los dos exes. Los % y los cuadros de B8, B11 y B14 se informan: son iguales.
- **Calientes: pasa, nada sube.** No hizo falta el desglose en Node.
- La prueba corta previa (1 bloque, 2 calientes por exe) había marcado B2 1.º (+1,0 ms) y B6 máx. (+1,3 ms). Con las 6 calientes del ABBA ×3, ninguna de las dos sube: era ruido de pocas muestras.

## Línea base PC de «Probar la fase 3b» (fase 4, T20) — 2026-11-17

**Regla escrita y commiteada antes de medir** (`ac3fded`, `docs/plan-fase4.md`, regla de D6b-C): piso de 1 ms, lentos ±1, B9 en el mismo escalón.

**Cómo se midió:**
- PC enchufada, en «Mejor rendimiento», con las apps cerradas. Edge 157 (WebView2), lienzo 1366×768 fuera de pantalla.
- Todo en la misma sesión (8:05 a 8:26), sin reiniciar la PC.
- Cada variante es un exe de `tauri build --no-bundle` desde `ac3fded`, con su cambio.
- En cada variante, 2 aperturas de la app: la 1.ª corrida de cada apertura es fría (F) y la 2.ª caliente (C).
- **Base de la fase:** las calientes de la pasada entera.

**Variantes:**
- **antes:** `ac3fded`, sin cambios.
- **wRF:** `willReadFrequently: true` en `contexto()`.
- **corta:** calentamiento de 1 repetición por escenario.
- **entera:** calentamiento con las repeticiones normales (queda). Tiene una 3.ª caliente (C3).

Valores en ms (en B8, % de cuadros > 16,7 ms; en B15, lentos). Cada celda tiene el formato «F1 · F2 | C1 · C2».

| # | Medida | antes | wRF | corta | entera (C3) |
|---|---|---|---|---|---|
| B1 | paso: máx. | 43,6 · 48,0 \| 53,9 · 46,8 | 46,6 · 48,5 \| 47,0 · 44,9 | 55,8 · 55,2 \| 47,0 · 46,2 | 48,5 · 56,2 \| 50,7 · 46,0 (57,3) |
| B1 | paso: mediana | 42,9 · 46,6 \| 45,2 · 45,2 | 42,4 · 45,8 \| 45,9 · 44,5 | 46,2 · 46,4 \| 45,7 · 44,9 | 46,0 · 47,6 \| 44,4 · 44,8 (45,3) |
| B2 | deshacer: máx. | 11,9 · 9,9 \| 9,6 · 9,9 | 9,9 · 10,4 \| 9,9 · 9,7 | 8,9 · 12,1 \| 9,5 · 10,3 | 9,6 · 9,4 \| 9,5 · 9,4 (9,2) |
| B3 | cuadros: máx. | 9,9 · 9,8 \| 9,7 · 9,6 | 15,3 · 16,3 \| 23,6 · 15,3 | 12,6 · 9,8 \| 9,7 · 9,7 | 11,3 · 9,6 \| 9,7 · 9,6 (13,1) |
| B4 | paso: máx. | 6,6 · 6,4 \| 7,0 · 6,2 | 7,5 · 13,2 \| 7,1 · 6,6 | 6,8 · 6,9 \| 6,7 · 6,4 | 7,1 · 8,6 \| 6,7 · 6,7 (7,1) |
| B6 | cuadros: máx. | 8,5 · 6,9 \| 6,7 · 7,9 | 10,2 · 11,1 \| 9,8 · 10,9 | 9,0 · 8,2 \| 8,3 · 7,9 | 8,3 · 7,2 \| 6,9 · 8,4 (6,8) |
| B8 | cuadros: máx.; % | 68,3; 15,8 · 74,2; 15,8 \| 4,4 · 4,1 | 6,6 · 6,8 \| 5,9 · 5,8 | 4,3 · 4,4 \| 4,2 · 4,1 | 4,2 · 4,3 \| 4,3 · 4,2 (4,3) |
| B10 | por gesto | 22,5 · 22,5 \| 22,6 · 24,3 | 24,0 · 25,4 \| 24,0 · 25,2 | 21,8 · 22,0 \| 22,7 · 23,2 | 21,6 · 22,0 \| 22,0 · 23,3 (21,3) |
| B11 | cuadros: máx. | 9,0 · 9,0 \| 9,1 · 10,8 | 15,4 · 16,2 \| 15,3 · 15,6 | 9,3 · 9,0 \| 9,0 · 9,1 | 8,9 · 9,1 \| 9,0 · 11,2 (8,8) |
| B15 | lentos; máx. | 2; 17,6 · 0; 15,9 \| 0; 6,1 · 0; 7,2 | 0; 7,9 · 0; 7,6 \| 0; 7,2 · 0; 7,9 | 0; 5,9 · 0; 6,0 \| 0; 6,9 · 0; 6,3 | 0; 6,3 · 0; 5,7 \| 0; 6,5 · 0; 6,3 (0; 6,0) |
| B16 | por gesto | 98,0 · 96,1 \| 10,0 · 9,0 | 15,7 · 16,8 \| 14,8 · 15,1 | 9,1 · 8,7 \| 10,0 · 9,5 | 9,1 · 8,8 \| 8,8 · 8,8 (8,1) |

- **B5, B7, B9, B12, B13 y B14** quedan igual en todas las variantes, dentro del piso. B9 da N = 500 en todas.
- **Calentamiento:** 13 y 14 s con la corta, 14 y 13 s con la entera. El tiempo se va en armar las escenas, no en las repeticiones. En la netbook, con ×3 a ×5,5, serían unos 40 a 75 s más en la primera corrida.

**Resultado:**
- **wRF no se queda: falla (b).**
  - En caliente, B3, B6, B8, B11 y B16 suben entre 38 y 100 % contra «antes».
  - El lienzo pasa a la CPU y todos los cuadros se rasterizan más lento.
  - Saca el frío (B8 de 68–74 a 6,7 ms; B16 de 96–98 a 16 ms) a costa de alejarse de la app, que dibuja en GPU.
- **El calentamiento entero queda.** B8, B15 y B16 en frío ya dan como en caliente.
  - Según la regla tal como estaba escrita, (a) no pasa ni con la corta ni con la entera: fallan máximos sueltos de B1, B3 y B4 (+16 a +30 %).
  - La causa es conocida: esos máximos varían lo mismo sin frío de por medio.
- **Ruido de referencia:** el máx. de B1 en las 7 corridas calientes del día con el lienzo en GPU (antes, corta y entera; sin wRF) da 53,9, 46,8, 47,0, 46,2, 50,7, 46,0 y 57,3 ms. Va de 46 a 57 ms, un ±11 % alrededor de 51. Un máx. suelto no alcanza para decidir; por eso C4 juzga las frías por el rango de las calientes (`docs/plan-fase4.md`).

## Cierre de la fase 3b, contra `v0.1.3` — 2026-11-16

**Criterios escritos antes de la primera corrida (15:29)**: plan de cierre, sección 6, con los ajustes de Bruno al aprobar la etapa 3. No se cambian después de ver los números.

- **Versiones:** HEAD es `ef28cfd`. La base es `v0.1.3` (`c29886d`), en el worktree `..\bornera-base-v0.1.3` con su propio `npm ci` y **su propio** `tests/bench/pagina.ts`. Se comparan las 62 celdas con el mismo nombre en las dos; los 13 escenarios nuevos se corren solo en HEAD.
- **Corridas:** ABBA ×3 en dos tandas (A = HEAD), o sea 12 corridas por tanda, 6 por versión.
- **Agregado por tanda:** cada tanda tiene sus propias 6 corridas de cada versión, sin juntar las dos tandas. Para cada celda:
  - mediana, p95 y por gesto: la mediana de las 6, sin redondear;
  - lentos: la suma de las 6, con el número de corrida de cada uno;
  - «máx.» de los topes: el máximo de las 6;
  - R6: p95 y máximo de las 180 pasadas juntas (como en T19).
  - Se compara con una tolerancia de 0,000001 ms, solo por cómo se guardan los decimales del reloj.
- **Freno duro:** antes de cada corrida, el script anota en el JSON de esa corrida estos valores:
  - enchufada o no;
  - batería;
  - modo de energía, leído del registro;
  - procesos con ventana;
  - Opera o Gemini abiertos.
  
  Si la PC no está enchufada o el modo no es «Mejor rendimiento», no mide y la tanda se corta.
- **Celdas comunes, regla de siempre** (como en T15–T19):
  - No pasa si el **por gesto** de HEAD supera al de la base en más de 10 % en las dos tandas.
  - No pasa si aparece un **lento nuevo** en las dos tandas: HEAD con lentos y la base con 0 en esa misma tanda. Si aparece en una sola, se informa con la celda y la corrida.
  - La mediana y el p95 por cuadro se informan; no juzgan.
- **Celdas con tope absoluto** (sección 6.1): se juzgan por estos topes.
  - Una fila no pasa si supera su tope en las dos tandas. Si lo supera en una sola, se informa.
  - Para estas filas, los lentos se juzgan por el tope y no por la regla de siempre. El por gesto sigue la regla de siempre, salvo en *500 · Encuadrar (F)*, que tiene tope de por gesto.

| Celda | Tope (mediana / p95 por cuadro, en ms) | Lentos |
|---|---|---|
| 100 · Seleccionar al 31 % (T16, ruido) | ≤ 0,70 / ≤ 1,16 | 0 |
| 100 · Mover 1 al 31 % (T16, ruido) | ≤ 0,45 / ≤ 1,16 | 0 |
| 100 · Mover todo al 31 % (T17) | ≤ 0,90 / ≤ 2,15 | 0 |
| 100 · Arrastrar 40 completos al 58 % (T17) | ≤ 1,65 / ≤ 4,07 | 0 |
| 500 · Arrastrar 40 en contornos al 58 % (T17) | ≤ 0,70 / ≤ 2,97 | 0 |
| 500 · Mover todo al 31 % (T18, ruido de p95) | ≤ 1,71 / ≤ 4,24 | 0 |
| 2000 · Editar al 100 % (T18, ruido) | ≤ 0,55 / ≤ 0,95 | 0 |
| 500 · Encuadrar (F) (T17 y T19) | ≤ 6,66 / ≤ 10,23; por gesto ≤ 8,74 | 0 |
| 2000 · Editar al 31 % (T19) | p95 ≤ 1,21 | 0 |
| 2000 con cables · Desplazar al 100 % (T19) | p95 ≤ 0,45 | 0 |
| 2000 con cables · Arrastrar 40 cableados al 58 % (T19) | – | como mucho 1 corrida con lentos por tanda; ninguno de más de 50 ms |
| 2000 con cables · Girar todo al 31 % (T19) | – | ídem |

- **Escenarios nuevos** (sección 6.2, solo HEAD, escena con cables al 31 %): no pasan si superan el tope en las dos tandas.

| Escenario | Tope (ms) |
|---|---|
| Pegar 500 y deshacer | paso y deshacer: mediana ≤ 40, máx. ≤ 80; 0 lentos |
| Duplicar todo (2000) y deshacer | paso: mediana ≤ 150, máx. ≤ 300; deshacer: mediana ≤ 40, máx. ≤ 80; 0 lentos |
| Previa de pegar 40, 80, 160, 320 y 500 | cuadro: mediana ≤ 4, p95 ≤ 8; 0 lentos; revisión por punto: p95 ≤ 5 (40, 80 y 160) |
| Copiar 2000 | se informa |
| Etiquetar los vacíos (2000) y deshacer | paso y deshacer: mediana ≤ 40, máx. ≤ 80; 0 lentos |
| Rehacer al 31 % con referencias | por gesto ≤ 25,01; 0 lentos |
| Mover 1 contacto con referencias | paso: mediana ≤ 1,80; 0 lentos |
| Rehacer al 31 % con avisos | por gesto ≤ 26,11; 0 lentos |
| Dibujar 1 cable con 2000 y un par NC+bobina | R6: p95 ≤ 3, máx. ≤ 8; 0 lentos |

- **Si algo no pasa:** se frena, se dan opciones y el worktree base no se borra hasta que Bruno elija. Una de las opciones es el diagnóstico ×10: ABBA ×5 contra la misma base, solo en las filas que no pasaron, con estas reglas:
  - **Celda común:** la suba es real si HEAD supera a la base en más de 10 % en esa métrica en al menos **7 de los 10 pares**. Los pares son, en cada bloque ABBA, (1.ª A, 1.ª B) y (2.ª B, 2.ª A).
  - **Fila con tope:** el exceso es real si HEAD supera el tope en al menos 7 de sus 10 corridas.
  - **Lento:** es real si HEAD tiene lentos en 2 o más de sus 10 corridas y la base en ninguna (la regla de T19).
- **Antes de fijar los criterios** se corrió un par de prueba, una corrida de cada versión, para ver el formato del JSON. Se descartó: HEAD corrió primero, justo después del `npm ci` de la base, y con Bornera y el Administrador de tareas abiertos.

### Resultado: pasa, con un costo aceptado (opción A de Bruno)

**Corridas:**
- ABBA ×3 en dos tandas, de 15:29:56 a 15:37:33, unos 15 a 26 s por corrida. Ninguna frenó.
- Edge 157 headless. PC enchufada (79 %), modo «Mejor rendimiento» en las 24.
- Con ventana, solo Claude y Configuración (más el NVIDIA Overlay y la entrada de texto de Windows).
- En las corridas 6 a 9 de T1 había una ventana de `fontview` (el visor de fuentes de Windows). T1 salió más ruidosa que T2 en casi todas las celdas.

**Veredicto con los criterios de arriba:**
- Las 12 filas con tope pasan: ninguna lo supera en las dos tandas.
- Los 13 escenarios nuevos pasan, lejos de sus topes. Por ejemplo, *Duplicar todo* da un paso de 54,95 / 49,55 ms contra 150, y R6 da p95 0 contra 3.
- Ningún lento nuevo, ni en una tanda ni en las dos.
- **No pasaba una celda común:** *2000 con cables · Borrar y deshacer uno con cables al 31 %*. Por gesto, de 8,87 a 10,08 ms en T1 (+13,7 %) y de 6,80 a 7,88 ms en T2 (+15,9 %).

**Informado** (no juzga):
- Topes superados en una sola tanda, todos en T1:
  - 100 · Mover 1: mediana y p95;
  - 100 · Mover todo: mediana;
  - 500 · Mover todo: mediana y p95;
  - 500 · Arrastrar 40 en contornos: mediana y p95;
  - 2000 · Editar al 31 %: p95;
  - 2000 con cables · Desplazar al 100 %: p95;
  - *Rehacer al 31 % con referencias*: 26,40 contra 25,01 (en T2, 22,66).
- *2000 · Mover 1 al 31 %* sube la mediana por cuadro en las dos tandas: de 0,45 a 0,50 y de 0,40 a 0,50.
- Lentos: solo uno de la base, en *Girar todo al 31 %* (T1, corrida 3, 17,9 ms).

**Diagnóstico ×10 de *Borrar y deshacer uno con cables*** (reglas de arriba):
- ABBA ×5, de 15:39 a 15:47, en las mismas condiciones.
- La corrida 7 se cortó porque se abrió el Administrador de tareas, y se repitió. El script repite cualquier corrida con una ventana de más antes o después de medir.
- Resultado: **HEAD supera a la base en más de 10 % en 8 de los 10 pares: es real.** Por gesto, mediana de 10: base 7,10 ms y HEAD 8,25 ms (+1,15 ms). 0 lentos en las dos.

**Desglose en Node** (HEAD contra `v0.1.3`, ×10 alternado, 40 gestos de 10 pasos por proceso, el mismo componente `c916`; un test temporal, borrado):
- Los dos repintan los mismos 10 mosaicos por gesto, con 110 invalidaciones. HEAD da **+1480 órdenes de dibujo por gesto (+30 %)**: una poligonal de 72 rayas más por mosaico repintado. Sin contornos ni listas, HEAD da las mismas órdenes que la base: todas son del contorno de aviso de T19, ninguna de las listas.
- La poligonal de cada mosaico es **solo la de los componentes que lo tocan**:
  - toda la hoja tiene 277 componentes con contorno y 4432 rayas;
  - por mosaico de 41,3 unidades al 31 %, hay como mucho 192;
  - en los mosaicos sin avisos propios, hay 0 o hasta 32 (un vecino cuyo dibujo toca el borde).

| Suba del por gesto (1,15 ms en el navegador) | ms | % |
|---|---:|---:|
| Comando, Uniones, referencias y validaciones | 0 (son del paso, fuera del cuadro) | 0 |
| Dibujo en JS: contornos de aviso | +0,14 | 12 |
| Dibujo en JS: el resto | +0,11 | 9 |
| Rasterizado (navegador menos Node, estimado: Node no rasteriza) | ≈ +0,91 | ≈ 79 |

| Suba del paso (se informa; 3,92 ms por gesto, 0,39 por paso) | ms por gesto | % |
|---|---:|---:|
| Referencias (`ReferenciasHoja.reflejar`) | +3,43 | 87 |
| Validaciones (`AvisosHoja.reflejar`) | +0,21 | 5 |
| Comando | +0,05 | 1 |
| Uniones | +0,02 | 0 |
| Resto de reflejar | +0,23 | 6 |

**Decisión de Bruno (opción A):**
- Se acepta como costo de los contornos de aviso, con tope absoluto: el valor más alto de HEAD (10,08, en T1) más 10 %, o sea **por gesto ≤ 11,10 ms; 0 lentos**.
- Se suma a la lista 6.1 del plan de cierre y a la checklist de la netbook (B16).
- `referencias.reflejar` queda en `docs/ideas.md`.
- La escena del banco es el peor caso, porque casi todos los mosaicos tienen contornos. Un circuito «Sin avisos» no paga nada de esto.

## Validaciones en vivo (fase 3b, T19 etapa 3b) — 2026-11-16

**Resultado: pasa** contra `926915d` (sin validaciones), medido en la misma sesión con los criterios de `docs/archivo/plan-T19.md`, sección 5, fijados antes de medir.
- **R6 dentro del paso** (*Dibujar 1 cable con 2000 y un par NC+bobina*): p95 0,0 y 0,1 ms, máximo 0,1 ms, en 180 pasadas por tanda. Tope: p95 3 ms y ninguna de más de 8 ms. En la etapa 3a, con `redes()` sobre la hoja entera, había dado p95 3,20 ms y frenado la tarea.
- ***Pegar 500*, *Duplicar todo* y *Rehacer al 31 % con avisos*: pasan.** *Duplicar todo* pasa sin usar la tolerancia de 2 ms (abajo).
- ***Etiquetar los vacíos*** sube más de 10 % en las dos tandas, pero queda muy debajo de su tope de lote de T17 (40/80 ms): pasa por el ajuste (a) de Bruno.
- **Celdas comunes:** 2 de 71 suben de p95 en las dos tandas. Hubo 2 lentos de HEAD, los dos en la misma corrida. El diagnóstico, con sus reglas fijadas antes de medir, dio **las cuatro filas como ruido** (abajo).
- **Para la netbook**, al cierre de la fase 3b (`docs/plan-fase3b.md`): los cuadros que siguen a *Pegar 500* y a *Duplicar todo* (abajo) y *Dibujar 1 cable*.

**Cómo se midió:**
- **Versiones:**
  - HEAD es la etapa 3b sobre `c676f69` (`5f4e1d1` más un cambio solo en el README), sin commit al medir. Después, commit `edd2c03`.
  - La base es `926915d`, en un worktree con su propio `npm ci` y el `tests/bench/pagina.ts` de HEAD copiado sin commit. El `pagina.ts` era idéntico en los dos árboles (mismo sha256).
- **Corridas:** ABBA ×3 en dos tandas, 6 corridas por versión en cada tanda; por celda, la mediana de las 6. Fue de 12:11:02 a 12:19:05 (hora de Argentina), unos 20 s por corrida.
- **Condiciones**, anotadas por el script antes de cada una de las 24 corridas:
  - Edge 157 headless.
  - PC enchufada y cargando (del 69 al 76 %), modo "Mejor rendimiento".
  - Con ventana, solo Claude y Configuración (más el NVIDIA Overlay y la entrada de texto de Windows). Abiertos sin ventana: SpotifyLauncher, OneDrive Sync y el servicio sandbox de Codex.
- **Un ABBA anterior se descartó:** el del 2026-11-15 se cortó en 15 de 24 corridas, al terminar la sesión, y se descartó sin analizarlo.
- La primera medición de T19 (etapa 3a, frenada) y el desglose en Node de cada arreglo de la 3b están en `docs/archivo/plan-T19.md`, etapas 3a y 3b.

### Escenarios con criterio propio (escena con cables, al 31 %)

T1 / T2: mediana de las 6 corridas de cada tanda, en ms.

| Escenario | Medida | Base | HEAD | Criterio | Resultado |
|---|---|---:|---:|---|---|
| Dibujar 1 cable con 2000 y un par NC+bobina | R6: p95 / máx. | – | 0,0 / 0,1 · 0,1 / 0,1 | p95 ≤ 3, máx. ≤ 8; 0 lentos | pasa |
| ″ | paso / deshacer | 0,30 / 0,10 | 0,30 / 0,10 | se informa | – |
| Rehacer al 31 % con avisos | por gesto | 22,71 / 22,03 | 22,74 / 22,47 | ≤ base × 1,15: 26,11 / 25,33; 0 lentos | pasa |
| Pegar 500 | paso | 5,00 / 4,90 | 5,75 / 5,60 | ≤ base + max(10 %, 1 ms): 6,00 / 5,90 | pasa |
| ″ | deshacer | 1,20 / 1,20 | 1,70 / 1,70 | se informa (máx. 3,2) | – |
| Duplicar todo (2000) | paso | 48,55 / 47,50 | 49,05 / 50,45 | ≤ base × 1,10: 53,40 / 52,25; máx. ≤ 300 (91,2) | pasa |
| ″ | deshacer | 8,45 / 8,35 | 10,20 / 9,70 | ≤ 40, máx. ≤ 80 (17,3) | pasa |
| Etiquetar los vacíos (2000) | paso | 3,00 / 2,80 | 4,55 / 4,40 | > 10 %, pero debajo del tope de lote 40/80 (máx. 7,1) | pasa (ajuste (a)) |
| ″ | deshacer | 1,65 / 1,60 | 2,70 / 2,70 | ídem (máx. 5,6) | pasa (ajuste (a)) |

- **Dibujar 1 cable:** el NC del par se coloca fuera de lo medido y queda sin cablear. Por eso hay 0 avisos R6. Cada cable y cada deshacer recorren solo las redes que tocan: el borne del NC, el cable y el otro borne del NC. Avisos en la escena: R2 277, R7 529 y R8 30.
- **Tolerancia de *Duplicar todo*** (Bruno, anotada antes de abrir el análisis): si era lo único que no pasaba y quedaba a menos de 2 ms sobre su tope, se aceptaba. No hizo falta.
- **Los pasos que en la etapa 3a subían más de 10 % en las dos tandas** ya no suben así en las dos:
  - *Girar todo*: de 21,15 a 23,50 y de 22,25 a 22,30 ms.
  - *Soltar con todo seleccionado*: de 16,85 a 14,25 y de 14,90 a 16,65 ms.
  - *Borrar y deshacer uno con cables*: de 0,70 a 0,80 y de 0,70 a 0,75 ms.
  - Queda *Etiquetar los vacíos* (arriba).

### Cuadros después de Pegar 500 y Duplicar todo: a la netbook

En esos dos escenarios, los cuadros que siguen al paso cuestan más en HEAD:

| Escenario | Cuadro: mediana / p95, base | HEAD | Por gesto, base | HEAD | Lentos |
|---|---:|---:|---:|---:|---|
| Pegar 500 | 0,70 / 0,95 · 0,65 / 0,90 | 6,45 / 7,30 · 6,40 / 7,05 | 6,68 / 6,33 | 64,87 / 64,57 | 0 y 0 |
| Duplicar todo (2000) | 1,50 / 1,65 · 1,50 / 1,80 | 8,70 / 9,90 · 8,65 / 9,65 | 4,95 / 4,90 | 44,55 / 44,23 | 0 y 0 |

- **Por qué:** es «sin restos» de la etapa 2. Al pegar o duplicar, los titulares nuevos ocupan números que tenían contactos sin bobina (R2). Esos contactos pierden el contorno sin que el comando los nombre, y el editor repinta su caja: 77 al pegar 500 y 277 al duplicar todo.
- **No viene de la 3b:** se comprobó en Node que `5f4e1d1` y la 3b repintan los mismos componentes y las mismas 2278 y 11 692 regiones.
- **Antes no estaba a la vista:** la etapa 3a juzgaba esos escenarios solo por el paso.
- **Criterio en la netbook** (Bruno, 2026-11-16): pasa si hay como máximo 1 cuadro lento después del gesto y ninguno de más de 100 ms.

### Celdas comunes y lentos: diagnóstico, ruido

- **En las dos tandas** (mediana / p95 por cuadro en ms, mediana de las 6 corridas):
  - *2000 · Editar al 31 %*: p95 de 0,85 a 0,95 y de 0,85 a 1,10.
  - *2000 con cables · Desplazar al 100 %*: p95 de 0,30 a 0,35 en las dos.
- **Lentos de HEAD, en la misma corrida** (la 11.ª de T1, que tuvo también *Desplazar* alto):
  - *Arrastrar 40 cableados al 58 %*: un cuadro de 39,1 ms.
  - *Girar todo al 31 %*: un cuadro de 16,4 ms.
  - La base no tuvo ninguno.
- **Por qué podía ser ruido:** la 3b no toca el dibujo, y arrastrar y desplazar no ejecutan comandos.
- **Diagnóstico** (opción 1 de Bruno): ABBA ×5 contra la misma base, con 10 veces más repeticiones en esas cuatro filas. Son 10 pares; en cada bloque ABBA, (1.ª A, 1.ª B) y (2.ª B, 2.ª A).
  - **Reglas, fijadas antes de medir (12:57):**
    - una celda de p95 es real si HEAD supera a la base en más de 0,05 ms de mediana o en más de 10 % de p95 en al menos 7 de los 10 pares;
    - un lento es real si HEAD tiene lentos en 2 o más de sus 10 corridas y la base en ninguna.
  - **Corrida:** de 12:59:07 a 13:02:29, 20 corridas de unos 10 s, enchufada (79 %), con las mismas ventanas. La opción `--diag-t19b` fue un parche temporal en los dos árboles y no quedó en el repo.

| Fila | Base | HEAD | Resultado del diagnóstico | Veredicto |
|---|---:|---:|---|---|
| 2000 · Editar al 31 % (mediana / p95) | 0,70 / 1,10 | 0,70 / 1,10 | HEAD arriba en 2 de 10 pares | ruido |
| 2000 con cables · Desplazar al 100 % | 0,20 / 0,40 | 0,20 / 0,40 | 2 de 10 | ruido |
| Arrastrar 40 cableados al 58 % (1800 cuadros por corrida) | 0 corridas con lentos | 0 | máx. 10,1 / 9,8 ms | ruido |
| Girar todo al 31 % (114 cuadros por corrida) | 2 de 10 corridas con lentos | 1 de 10 | máx. 19,3 / 17,9 ms; la base también los tiene | ruido |

### Encuadrar (F) con 500

Corridas con un cuadro de 8,5 ms o más: base 1 de 6 en T1 (máx. 8,90) y 1 de 6 en T2 (máx. 10,30); HEAD 0 de 6 en las dos (máx. 8,00 y 6,90). Como en la etapa 3a, aparece también en la base. Costo aceptado (cambio 9); sigue en la lista de la netbook.


---
Mediciones anteriores (T18, T17, T16, fase 3 y banco anterior del 2026-11-07): `docs/archivo/bench-historial.md`.
