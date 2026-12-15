# T57: reloj en la app (Temporizadores)

Base `e3a3ac6`. **Aprobado por Bruno (2026-12-15):** D-T57-1 A, 5 ajustes. `src/core` sin cambios.

## 1. Verificado
- Entrar `editor.ts:816`, salir `:854` (también al cambiar de hoja, `documentoAbierto.ts:184`). Pausa F6, Paso F8 (`Ventana.svelte:716`, `:724`).
- No vencía: nadie llamaba `avanzar` fuera de tests y banco; Paso al vencimiento sin dibujo (`simulacion.ts:280`).

## 2. Hecho
- `SesionSimulacion` con `RelojSesion` (el del parpadeo): `tiempo = base + floor(ahora − inicio)`. Un turno al próximo vencimiento; al vencer, `avanzar` y un aviso (`alVencer`) al editor a la vista. Turno temprano: reprograma.
- Cada operación se pone al día antes (ajuste 3: el vencimiento del mismo ms va primero) y reprograma si cambió la simulación. Sin cuenta, ningún turno.
- Pausa congela; Reanudar sigue. Paso: botón y F8, activos con cuenta; «Paso 2: venció KT1 · Espera KT2 (entra)».
- Salir (F5, Abrir, Nuevo) corta el turno; cambiar de hoja lo pasa al editor nuevo (ajuste 2).
- Oculta (D-T57-1 A): atrasados en orden, ≤ 50 ms de trabajo por turno, resto en turnos de 0 ms, un aviso al final (ajuste 1); `visibilitychange` despierta.
- R12 `-Cuenta` (ajuste 4): X de 1 con KT1 de 60 s contando; informa.

## 3. Tests
`simulacion-reloj.test.ts` (13): 5 s, desconexión, cancelación, Pausa, Paso, cascada, atrasados, tope = todo junto (tope 0 y 50), mismo ms, turno temprano, 0/1 turnos, salir, hoja. Cambian: `editor/kt.test.ts` (por el editor), `medirReposo.test.ts`, `punteros.test.ts` (`document` falso), humo `t55-kt` y `t56-reloj` (vencen). Nuevo humo `t57-reloj`. Circuitos, oráculo y azar: igual.

## 4. Medición (fijada antes)
`simular-node --base`, 3×15, ABBAAB: S6n–W2 y X1–X4, mediana A ≤ B + máx(1 ms, 10 %). R12-0 en la PC. JS: aviso sobre +2 KB. Bruno: cronómetro ±0,3 s.

## 5. Resultado (PC, `bench.md`)
Pasan los 12 del ABBA. R12-0 pasa (108 ventanas, 0/0); con la cuenta de 60 s, 1 cuadro y 1 turno (ventana del vencimiento). Peor caso: 10 min, 1 turno de 14–26 ms; 1 h, 2–3 turnos de ≤ 50,1 ms; mismo estado. JS +3335 B: aviso de +2 KB superado por 1335. Falta: cronómetro (Bruno).
