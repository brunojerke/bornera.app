# T59: cuenta regresiva del KT (Temporizadores)

Base `87fc520`. **Aprobado (Bruno, 2026-12-16):** D-T59-1 y 2 A, 4 ajustes; tras R12, D-T59-3 B y 4 ajustes más. `src/core` sin cambios.

## 1. Verificado
- Restante = `sim.vencen[i]` (`motor.ts:272`) − tiempo de la hora (`tiempoReloj`, `simulacion.ts:227`). Pausa y detenida congelan (`:296`).
- Cuadros a pedido: `invalidar` → un rAF (`vista.ts:129`). Vencer: `alVencer` → `actualizarDibujoSim` (`editor.ts:850`).
- Cada cuadro compone la pantalla entera: mosaicos + `dibujarDinamico` (`capas.ts:322`, `:362`). Sin recorte a una zona.

## 2. Pasos
1. `SesionSimulacion.cuentas()`: bobina y restante (ms); solo lee.
2. `RefrescoCuenta`: **un** turno para todas, al próximo cambio de texto, uno por ranura de 100 ms como mucho. Sin turno: sin cuentas, Pausa, detenida, oculta, Editar o **sin KT que cuenta en la hoja a la vista** (ajuste 1).
3. `dibujarDinamico`: debajo de la etiqueta (acostada, arriba); no tapa etiqueta, bornes ni referencias y escala como las etiquetas (ajuste 3).
4. Formato: segundos enteros hacia arriba hasta 59 («9 s», nunca «0 s»); desde 60 s, «1:05». Siempre 1 Hz.
5. R12: `cuenta` (KT 3600 s) y `cien` (X de 200, los 200 S1). La ventana abre sin tocar nada.
6. `tests/bench/t59-netbook.ps1`: desde el pendrive, AA sin cuenta, R12-0, `cuenta` y `cien`; deja `p2-netbook-reposo-t59.txt`.

## 3. Tests
Reloj inyectado: KT 2 s «2 s» → «1 s» → nada; borde «10 s» → «9 s» sin cambio de ritmo; Pausa congela; Paso salta; salir borra; 3 KT, 1 turno; 100 desfasadas ≤ 10/s; oculta, 0; otra hoja, 0; cortar borra en el mismo turno; motor igual con y sin refresco. Posición en 16 orientaciones. Humo `t59-cuenta.mjs`.

## 4. Medición (fijada antes)
- PC, WebView2, A (T59) y B (`87fc520`), calentamiento, mediana. Sin cuenta: R12-0 0/0 y CPU A ≤ B + máx(1 ms/s, 10 %). `cuenta`: ≤ 10 cuadros/s, ≤ 11 turnos/s y CPU − chica ≤ 30 ms/s (decide). `cien` informa.
- `simular-node --base` ABBAAB 3×15: S6n–W2 y X1–X4, A ≤ B + máx(1 ms, 10 %).
- Netbook, una sesión: AA sin cuenta (piso, regla de T54), R12-0 y `cuenta` ≤ +100 ms/s; `cien` informa. Si no pasa, freno.
- JS estable: aviso sobre +1,5 KB. A mano: KT 10 s, cronómetro ±0,3 s; Pausa congela.

## 5. Decisiones
- **D-T59-1 A:** junto a la bobina en el lienzo. **D-T59-2 A:** solo la bobina.
- **D-T59-3 B** (Bruno, tras R12): solo segundos, 1 Hz. Descartada A (décimas a 10 Hz): +44,4 ms/s en la PC, tope 30. El recorte a la zona que cambia, en `ideas.md`.

## 6. Estado (2026-12-16)
Tests, check, humo 2010/2010. ABBA enchufada: pasan los 12. JS estable +3017 B (aviso). R12 PC: `cuenta` +5,2 ms/s. Netbook: pasa, `cuenta` +3,2 ms/s sobre chica (≈ +7,4 contra grande), `cien` +31 (informa). Prueba a mano (Bruno): hecha antes del commit `b1ec589`.
