# Plan C2, Dibujo: 0.1.11-alpha.1 y netbook

Base `0119525`. **Aprobado por Bruno (2026-12-26):** D1 A, D2 B, D3 A y 6 ajustes (aj.), incluidos. Topes: `plan-C1-dibujo.md` §2 y §3; no cambian. Si hay que tocar código de la app, freno.

## 1. Pasos
1. Versión: `package.json`, `Cargo.toml`, `tauri.conf.json` (WiX `0.1.11.1`), 2 lockfiles y el caso en `version.test.ts`, como `aa0c025`. Commit «Versión 0.1.11-alpha.1».
2. R12 en la PC desde una carpeta suelta, con el `node.exe` del pendrive: 1 apertura corta, los 6 estados quietos y los 2 controles (aj. 3). Si no corre, freno.
3. Completar `netbook-dibujo.md` (≤ 8 KB) y docs (§4). Cierre a `bornera-exes\c2-dibujo`. Commit. **Sigue la netbook.**

## 2. Hoja (netbook; primero lo que decide)
| Fila | Qué | Juicio | Min |
|---|---|---|---|
| 0 | `.msi` encima, sin desinstalar, nunca NSIS; 1.ª apertura con el script (aj. 2) | una sola Bornera, dice 0.1.11-alpha.1; la 1.ª apertura informa | 8 |
| 1 | «Probar la fase Interfaz» fría y caliente, después «Probar la escena G» × 2; 3 aperturas | abajo | 25 |
| 2 | `r12-quieto.mjs`: 6 estados quietos y 2 controles, 2 aperturas | 0/0; control > 0 cuadros | 12 |
| 3 | A mano, 1024×600, con `marcha-parada.brn` (aj. 5): texto, rótulo, marco, guardar con otro nombre y abrir | abre y simula igual; tirador al 31 % informa | 15 |
| 4 | P2, `-Caso abba`, 2 exes de `recorte-js` | informa, sin regla | 5 |
| 5 | «Prueba automática…» (soltar con todo) | informa | 4 |

- **Fila 1 decide:** S2–S14 (S12 300, máx. 330), P1, F, B sin B10 (calientes), B15 (frías, 0 lentos), G1–G9 (las 3 `g2`). **Informan:** S1, B10, P2, Y1–W2, el resto de las frías y `g1`.
- **Total:** ≈ 70 min, más 10 de preparar. Si algo no pasa, freno y dato; una repetición, con OK.

## 3. Pendrive `dibujo-netbook` (se copia a `C:\dibujo-netbook` y todo corre desde ahí, aj. 4)
- `.msi`, `node.exe` (el de la PC, 26.12.0: misma huella que el oficial), `p2-arranque.ps1`, `marcha-parada.brn`, los 2 exes y `textos\`.
- Con sus carpetas: `tests\bench\r12-quieto.mjs` y `webview2.mjs`, `tests\humo\cdp.mjs`, `tests\circuitos\formato-v2\marcha-parada-dibujada.brn.json`. Ese no tiene KT: los estados con KT los arma la app (`preparar`, `escenaX`), sin archivo.

## 4. Docs
- `ideas.md`: el orden y los «Cuándo»; sección «IA dibuja en Bornera», etapas propuestas, sin aprobar.
- `arquitectura.md`: nota nueva con el orden; las dos viejas, marcadas como reemplazadas (aj. 6).

## 5. Decisiones
D1 `.msi`: A push, tag y borrador (B en la PC). D2: B solo netbook (A repetir en la PC). D3: A medir la 1.ª apertura con versión nueva (B no).

## 6. Avance
- **2026-12-26:** versión `9a5a147`. R12 corto en la PC con el `node.exe` suelto: 6 quietos en 0/0 y 2 controles con cuadros. Tests 4566, check 0 errores, `cargo test` 7, humo 2369/2369 (`bornera-exes\c2-dibujo`). `pausa-azar.test.ts` pasó una vez su límite de 20 s (supuesto: carga de la PC); repetido, pasa.
- **2026-12-26, push de `d7847e9`: GitHub en rojo.** `tests/arranque.test.ts` falla sin un build previo en `.svelte-kit/output`, desde `1cb3a20` (2026-12-23; primer push desde entonces). Arreglo en `js-estable.mjs`, probado en una copia limpia y con build previo. **El tag va sobre el commit del arreglo**, no sobre `9a5a147`: el armado del `.msi` corre los mismos tests.
- **2026-12-26:** push de `4af7eb2` (tests en verde) y tag `v0.1.11-alpha.1` sobre ese commit; borrador con el `.msi`, sin publicar.
- **2026-12-26, netbook: pasa** (`bench.md`). G se corrió primero sola (indicación equivocada de Claude): G1 370 ms, no vale. Repetida en el orden de la hoja, 2 aperturas: 139,6 / 118,1 y 146,6 / 124,6; pasan las 16 filas en las dos.
- **Excepción (Bruno, 2026-12-26): G se cierra con 2 aperturas de 3.** La de menos margen, G8: 0,8 de 1 ms en las dos. La netbook tenía la 0.1.10, y el tirador al 31 % dio 4 de 5 (informa); anotados en C3. **C2 cerrada; sigue C3.**
