# Plan C1, Dibujo y documentación

Base `bcf79b5`. **Cerrada 2026-12-26.** Aprobado por Bruno (2026-12-26): D1 A, D2 A, D3 A, D4 A y 8 ajustes (aj., incluidos antes de programar y de medir). [?] = no estaba en los docs. P = pasa/no pasa.

## 1. Pendientes
- a (fase, P, Bruno, `tauri dev`): marcha-parada, `sin.brn`; marco A4, título, **cliente y número (aj. 7)**, un recuadro y un texto, `con.brn` con el aviso; abre y simula igual. `npm run circuito` con los dos: la base `marcha-parada` alcanza, no mira dibujos.
- b (T61, T64, P, Bruno): 0.1.10 ya instalada; no se instala nada. `con.brn`: «No se pudo abrir», «El archivo está hecho con una versión más nueva de Bornera (formato 2; esta lee hasta el 1)». `sin.brn` abre.
- c (T65, T66; a ojo [?], P): barra a 800, 900 y 1100 px, nada cortado; dibujos y rótulo legibles en los 2 temas.
- d (T68, T69, P): R12 en WebView2, `r12-quieto.mjs`, sin tocar la app. `con.brn` en Editar y Simular; KT «5 s» en Editar, Simular y Pausa; KT contando en Pausa. 2 aperturas, 3 ventanas de 10 s: 0 cuadros y 0 turnos. **Control (aj. 1):** KT contando sin Pausa, al empezar y al terminar cada apertura, más de 0 cuadros en cada ventana; si da 0, los 0/0 no valen.
- e (banco): lo «sin dato» es B15 caliente sin G9 antes, no G9. **(aj. 5)** Las 12 aperturas de la tarea del banco eran A y B juntas; acá cuentan solo las 6 de A: con B1 1.º < 56 en 4 o más decide, mediana ≤ 7,5; si no, informa.
- f (P): notas 0.1.11 en `ideas.md`, lista única. **(aj. 7)** Un archivo no abre en 0.1.10 o anterior si tiene dibujos, marco, cliente, número de plano o revisión (`versionParaGuardar`). Título, autor y fecha solos no lo cambian.
- g (informa): JS contra `a8af81e`: 655 922 → 663 434 (+7512; gzip +1636).

**Resultado de Bruno (2026-12-26):** a, b y c pasan. `sin.brn` (v1, con título y autor) y `con.brn` (v2: marco A4, cliente y número) dan «misma partición que la base». La 1.ª `con.brn` no tenía dibujos; Bruno sumó un recuadro y un texto el mismo día: quedan en el archivo, misma partición que la base, y se ven bien en los 2 temas. Anchos de 800, 900 y 1100 px, vistos.

**Medición (2026-12-26): pasa todo a la 1.ª**, sin repetir (`bench.md`). Prueba: B1 49,5 y 47,7. S3 no sigue subida (B 3,1 · A 2,8). R12 fue con `formato-v2/marcha-parada-dibujada.brn.json`, que sí tiene dibujos, en vez de `con.brn`.

## 2. Medición (fijada antes)
B = `cd8d6b6`, worktree y junction. No tiene dibujos, G, trozo «Probar» ni `bench-abba`; sí la misma fase Interfaz, las mismas escenas y el mismo banco. Carga igualada: G va al final y solo en A.
- **Prueba (D2):** dos aperturas; la 2.ª, B1 1.º caliente < 56. Si no: energía, Performance y procesos, y no se mide.
- **Node:** S6n–W2 y X1–X4, A ≤ B + máx(1 ms, 10 %). `--brn`: iguales.
- **WebView2 (D4, aj. 4),** 3 bloques. Decide `juzgar-abba.mjs`, no los «NO pasa» sueltos de `probar-webview2.mjs`: ahí S1 y S4 informan y S6–S11 se comparan contra B; acá, al revés.
  - **Contra B,** A ≤ B + máx(1 ms, 10 %), lentos ±1: B1, B2 y B4 (1.º), B5, B7, B10, B12, B13, B15 (frías), B16, S1, S2, S3, S4 y S12.
  - **Solo tope, en A:** B3, B6, B8, B9, B11, B14, F1–F3, P1, S5–S11b, S13, S14 y G; también S1–S4 y S12, además de lo de arriba. Un pico aislado no pasa.
  - **Informan:** P2, B1, B2 y B4 (2.º), B15 caliente (si aj. 5 no la hace decidir), Y1–W2.
- **S3 (aj. 2):** la mediana de B y la de A salen siempre, aunque pase (T62: +0,7 y +0,9).
- **S12 (D1, aj. 3):** de cada caliente, la mediana de sus 5 vueltas; la mediana de esas corridas, A ≤ B + máx(1 ms, 10 %). El tope de 54,5 y S12 ≤ 1,5 × S6 siguen con el máximo. **En 20 tandas guardadas (T62 a la del banco, y C1 de Temporizadores):** 0 falsas alarmas (la regla vieja, 3). Una suba de 2 ms se ve en 19 de 20 (la vieja, 14); la que falta es T64-2, con la PC lenta y A 0,6 bajo B. Se ve: no frena. Supuesto: ninguna de esas tandas tiene una suba real.
- **G (la 2.ª de cada apertura),** con − sin: G1 y G9 ≤ máx(1 ms, 25 %); G3 ≤ máx(1 ms, 15 %); el resto ≤ 1 ms. Tope: G1 54,5; G2 1,7; G3 1000. Netlist idéntica.
- **`bench` 8 + 8 (aj. 6):** `bench-abba.mjs` corre desde A y lanza en cada raíz su propio `tests/bench/correr.mjs --json`, que en B es igual byte a byte: no se le agrega ni cambia nada. Deciden 34 filas por gesto. «Soltar con todo seleccionado», por cuadro, informa (la del 8,0 con límite 8,0); por gesto es una de las 34, como quedó en `plan-banco.md`.
- **Si algo no pasa:** freno y el dato. Una sola repetición, con OK.
- **Tiempo:** verificación 15 min; exes 6, prueba 3, Node 1, WebView2 18, bench 6, R12 10: 44.

## 3. C2 (netbook, `0.1.11-alpha.1`; aj. 8 y D3)
- **Con tope:** el banco normal («Probar la fase Interfaz»: 3 calientes, B15 con las frías) con los topes de `netbook-temporizadores.md`; S12 300 (máx. 330); G1 300, G2 5, G3 1000 / 3000 y con − sin de §2; R12 quieto con marco y con KT, 0/0 y su control. [?] `r12-quieto.mjs` pide Node y la netbook no lo tiene: C2 lo pasa a `p2-arranque.ps1` o lleva Node en el pendrive.
- **Informan:** P2 con los 2 exes de `bornera-exes\recorte-js`, «Soltar con todo seleccionado», tirador de 4,7 px al 31 % con el touchpad. **A ojo:** texto y rótulo a 1024×600.

## 4. Decisiones
D1 S12: A mediana de 5 (B máximo). D2 prueba: A dos, decide la 2.ª (B una). D3 netbook: A todo en C2 (B tirador y P2 en C1). D4 WebView2: A las filas de §2 (B solo B15 y S1–S4).

## 5. Pasos
1. Notas, S12 y su test, `juzgarAbba.mjs` y su comando, `r12-quieto.mjs`. 2. Tests, check, cargo, humo, `--brn`. 3. **Freno:** a, b, c. 4. Commit. 5. Exes; **freno**; medición. 6. Junction, `git status`, worktree fuera; `bench.md`, commit.
