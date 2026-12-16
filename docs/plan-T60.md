# T60: falta de fase con retardo (Temporizadores)

Base `b1ec589`. **Aprobado por Bruno (2026-12-16):** D-T60-1 A, D-T60-2 A, «camino» propuesto y 5 ajustes.

## 1. Verificado
- Falta: `secuenciaDe` (`motor.ts:1317`): 1 o 2 fases, o de otro sistema; 0, quieto y mudo. Avisa en `cerrar` estable (`:1555`).
- Disparo: `tocar` (`:1962`), corto en `mirar` (`:1437`). `armarForzado` (`:1932`): térmico y 51 accionan contactos y sus polos conducen; el guardamotor abre.
- Reloj: `proximo`, `vencer`, `avanzar` (`:1801-1846`), KT por id (`:536`). App: `simulacion.ts:250`, `:486`.

## 2. Regla
- `cerrar` estable: falta, sin cuenta y con candidata → `vencenFalta = tiempo + 10 000`; sin falta → −1; si sigue, sigue. Pausa congela, Paso salta, salir borra; nada al `.brn`.
- Vence con los KT del mismo ms (un recálculo): candidatas del estado de antes; «F1 disparó: falta de fase en M1» (varios M: el 1.º por etiqueta, luego id). Si sigue en falta con otra candidata, cuenta de cero (ajuste 1: térmico con 95-96 sin cablear).
- Camino: dos BFS por contactos que conducen, desde el M y desde las fases con tensión; el polo se aleja del M y se acerca a la fuente. Térmico, guardamotor y 51 cerrados; gana el más cercano, empate todos.
- Aviso (D-T60-2 A): «Falta de fase en M1: dispara en 10 s». La cuenta junto al M, a `ideas.md`.

## 3. Tests
`faltaFase.test.ts` (20, contra el oráculo): 9 999/10 000; sale y vuelve; dos M; disparada o abierta; F y Q; caída por 95-96; ajuste 1; KT del mismo ms; rearme; Pausa y Paso; sin protección; otro sistema; relé de fases; continua y una fase; motor de 6; `.brn`. Oráculo y azar (semilla 60). App: un turno, Paso «disparó F1», parpadeo. Humo `t60-falta.mjs`.

## 4. Medición (fijada antes)
- `simular-node --base` 3×15: S6n–W2 y X1–X4, A ≤ B + máx(1 ms, 10 %). FF1–FF4 (200 en falta) informan.
- R12 PC (`-T60`): sin falta, R12-0 y CPU A ≤ B + máx(1 ms/s, 10 %); `falta` (FF de 1): 0/0 contando y turnos de vence − a mano ≤ 1.
- `--brn` con 30 s de `avanzar` en A y B. JS estable: aviso > +1,5 KB. Netbook: C2.

## 5. Fuera
51 por corriente, relé con N, tiempo editable, trafo en falta, TM y fusible.

## 6. Estado (2026-12-16)
Tests 3842, check, cargo y humo 2026/2026. ABBA: pasan los 12; FF 5,7 / 11,1 / 10,7 / 0,3 ms. `--brn`: los 14 iguales. JS estable +3389 B (aviso, aceptado por Bruno; la fase ≈ +18,9 KB, a C1). R12: CPU y `falta` pasan (0/0 contando; vence − a mano = 1). R12-0: la 1.ª, 2 ventanas con cuadros solo en B (causa supuesta externa, no probada); la repetición (`-SinFalta`) pasa, A y B en 0/0. A mano (Bruno, `tauri dev`): pasa, 9,9 / 10,0 / 9,9 s; Pausa congela; el rearme vuelve a contar. **Cerrada.** Netbook: C2.
