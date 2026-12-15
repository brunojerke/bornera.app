# Tarea P2: por qué bajar el JS tarda ~11× en la netbook

Solo diagnóstico. Base: C2 de la fase 6c (`bench.md`). Pasos: `netbook-p2-pasos.txt`. Script: `tests/bench/p2-arranque.ps1` (`archivos`, `abba`, `exclusiones`, detalle en `reinicio`).

## Reglas (2026-12-15, antes de medir)
- **J** = «Página a JS bajado» (fin del último `.js` antes de la configuración). **K = 3,3** fijo: promedio de los cocientes de las otras etapas de C2 (3,2; 3,4; 3,2). **E** = J netbook − 3,3 × J PC (`archivos` base). Cada hipótesis: exceso X = X netbook − 3,3 × X PC; **se confirma si > E/2**; si ninguna, «repartido».
- (a) cascada = inicio de `nodes/2` − primer `.js`. (e) CPU = huecos sin archivo en vuelo entre HTML y J + (configuración − J); la resta literal «JS bajado − último archivo» da 0. (b) J con − sin compresión (ABBA 6 + 6, exes `0.1.9-p2` de `a9bb05c`). (c) J fría − seguidas, 2 reinicios. (d) J sin exclusión (2 tandas) − con exclusión.
- Enchufadas, «Mejor rendimiento» (el **modo**; el plan es «Equilibrado»), 1 de calentamiento.

## Verificado antes de medir
- Tauri 2.12.5 guarda los archivos en el exe con brotli 9 (`compression`, por defecto) y los descomprime en cada pedido (`tauri-utils` `assets.rs`). Resource Timing sirve con `tauri.localhost`.
- El HTML pide 9 archivos; `nodes/1`, `nodes/2` (255 KB), el núcleo (282 KB) y el CSS, después.
- Caché V8 del perfil: el núcleo y `nodes/2` solo tienen la marca de 265 B (sin código), aun tras 5 aperturas. Supuesto: se compilan en cada apertura.

## Resultados (2026-12-15; netbook 0.1.9-alpha.1, PC 0.1.9; medianas, ms)
**E = 604,1 − 3,3 × 50,8 = 436,5; E/2 = 218,2.**

| Hipótesis | X netbook | X PC | Exceso | % de E | Veredicto |
|---|---:|---:|---:|---:|---|
| (a) cascada | 244,3 | 22,5 | 170,0 | 39 % | no |
| (e) CPU (huecos + JS a config.) | 308,1 | 42,8 | 166,9 | 38 % | no |
| (b) con − sin compresión | −0,3 | 0,3 | −1,3 | 0 % | descartada |
| (c) fría − seguidas (2 reinicios) | −48,5 | −1,7 | −43,0 | — | descartada |
| (d) sin − con exclusión | −36,4 | −0,1 | −36,1 | — | descartada |

**Causa según la regla: «repartido».** Defender quedó como estaba en las dos («IGUAL QUE ANTES»).

**Por tramo (informa; no era hipótesis).** J se parte en 5 tramos:

| Tramo | Netbook | PC | N/PC | Exceso base | Exceso, 20 + 20 |
|---|---:|---:|---:|---:|---:|
| T1 página → HTML terminado | 319,4 | 16,3 | 19,6 | 266 (61 %) | 127 (31 %) |
| T2 HTML → 1.er pedido | 18,4 | 5,1 | 3,6 | 2 | 2 |
| T3 ola 1 (9 archivos) | 51,1 | 8,5 | 6,0 | 23 (5 %) | 19 (5 %) |
| **T4 hueco tras la ola 1** | 203,6 | 13,8 | 14,8 | 158 (36 %) | **197 (48 %)** |
| T5 ola 2 (`nodes/2`, núcleo) | 27,5 | 7,2 | 3,8 | 4 | 6 |

- **T1 y T4 son el ~80–95 % del exceso** y los que varían (T1 126–371, T4 125–387). T4 es donde se solapan (a) y (e): el hilo de la página corre la ola 1 (~85 KB) y arranca SvelteKit antes de pedir `nodes/2`; va 15× en vez de 3,3×.
- **Lo que escala normal:** compilar y correr los 537 KB grandes (JS a config.: 92,9 / 25,5 = 3,6×) y bajarlos (T5, 3,8×). Sin caché V8, igual escalan como la CPU.
- **Espera por archivo:** pareja por tamaño en las dos (netbook 44 / 27 ms chico / grande; PC 8 / 7): costo por pedido, no por KB. Los archivos llegan de a uno (fin cada 1–3 ms), no en paralelo.
- LoAF: 0 cuadros largos antes de la configuración en las dos (no ve el arranque o no hay).
- **Sospecha, sin medir:** al arrancar, la netbook reparte pocos núcleos entre Rust, WebView2 (navegador, GPU, red) y la página; T1 y T4 caen en ese momento y lo que viene después escala normal.

## Propuesta (elige Bruno; se programa en otra tarea)
- **A. Un solo archivo de JS** (`kit.output.bundleStrategy: 'single'`, SvelteKit 2.70): saca la ola 2 y 12 pedidos, y quizá parte de T4. Pro: 1 línea de configuración, medible con ABBA. Contra: «Probar» entraría al JS de arranque (supuesto, según la doc de SvelteKit: un solo bundle); lo medido apunta a ~25–50 ms de los ~414 de exceso, salvo que T4 sea por módulo.
- **B. P2b, diagnóstico corto antes de programar:** en la PC, el mismo `archivos` con la app limitada a 2 núcleos (`start /affinity 3`); si T1 y T4 se disparan como en la netbook, la causa es reparto de CPU al arrancar. Además, los núcleos de la netbook y una traza de rendimiento (WPR) de una apertura. Pro: barato y decide entre arreglos. Contra: no arregla nada todavía.
- **Recomendación: B**, y si confirma, A se mide en la misma tarea como un exe de prueba más.
