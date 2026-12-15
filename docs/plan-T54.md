# T54: R12 reposo, medir antes de tocar nada

Base `bf33854`. Aprobado 2026-12-15: D-T54-1 A, D-T54-2 A, 5 ajustes. Sin cambio de comportamiento. **Alcance (Bruno, 2026-12-15): solo PC.** El AA de CPU en la netbook va en T59, en la misma sesión que su ABBA; el `.ps1` queda listo para correr ahí.

## 1. Hoy (Simular en Play, quieto)
**Verificado:** sin `setInterval`; cuadros a pedido (`vista.ts:130`). Solo tras un evento: zoom (`vista.ts:167`), parpadeo 0,6 s, R11 por tramos (`avisosHoja.ts:383`), autoguardado con cambios, F3 visible. Motor sin reloj. Sin `@keyframes`.

## 2. Medición
- Menú de desarrollo «Medir reposo (R12)» → trozo aparte (C2a): escena en la ventana real, Simular en Play como el botón; espera nítido, R11 y 5 s.
- Contadores: envuelve rAF, `setTimeout`, `setInterval`, `requestIdleCallback` desde el ítem. Cuadros = rAF; turnos = el resto. Estable: sin ítem ni trozo; JS de arranque ≤ +0,5 KB.
- `p2-arranque.ps1 -Caso reposo`: GC 2× + 1 s, heap, CPU de `bornera` y sus `msedgewebview2`, 10 s, ms CPU/s. CPU por ciclos (`QueryProcessCycleTime` / MHz nominal): `TotalProcessorTime` va de a 15,6 ms (1,56 ms/s en 10 s) y no alcanza para 1 ms/s; informa. **Ninguna llamada CDP en los 10 s** (cada llamada abre y cierra su conexión).
- **Válida** si al empezar y al terminar: sin GC (heap no baja), `visibilityState` «visible», ventana sin minimizar y en primer plano. Si no, se repite (2 veces máx.).
- Casos: X chica (1 celda), X grande (200), **tras un clic** (X chica: S1 entra K1, soltar, esperar lo diferido). 1 ventana de calentamiento + 3.
- R12 vale **sin nada disparado**; el parpadeo queda fuera.
- Exe con `0.1.9-t54.0` solo en el build.
- PC: enchufada, Mejor rendimiento, LegionSpace Performance; cerrados Administrador de tareas, Configuración y Edge; sin msedge ocultos. Sin mouse. (T59, netbook: enchufada, con calentamiento.)

## 3. AA y reglas (fijas)
- A y A' = mismo exe y día; 1 apertura de calentamiento y A A' A' A, 2 bloques.
- **R12-0 (decide):** cada ventana válida, 0 cuadros y 0 turnos. Si no, freno: A arreglar antes de T55, B medir contra eso.
- **AA de CPU:** medianas A y A' por equipo y caso; pasa si difieren ≤ máx(1 ms/s, 10 %). Piso = mayor diferencia. Si no pasa, la regla de CPU no decide ahí: freno.
- CPU absoluta y por proceso informan.

## 4. Escena X para T59
Celda S1 → K1 → 13-14 → K2 → H1 (`bancoTemporizadores.ts`). Faltan KT y 15-18 (T55), cuentas (T56), `RelojSim` (T57), `params.tiempo` (T58), dibujo (T59).

## 5. Netbook y pruebas
`p2-arranque.ps1 -Equipo netbook -Caso reposo -Exe RUTA` desde la carpeta del pendrive copiada a disco, PowerShell normal; deja `p2-netbook-reposo.txt` (T59). Tests: X, contadores, trozo; humo `t54-reposo.mjs`.

## 6. Resultado (2026-12-15, PC)
R12-0 pasa: 108 ventanas válidas, 0 cuadros y 0 turnos. AA pasa: chica 0,15/0,13, grande 0,38/0,37, clic 0,27/0,28 ms/s; piso 0,02. JS de arranque +490 bytes. Detalle y notas para T59 en `bench.md`.
