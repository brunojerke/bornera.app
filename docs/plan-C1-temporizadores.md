# Plan C1 de la fase Temporizadores: cierre

Base `f037522`. **Aprobado por Bruno (2026-12-16):** D-C1-1 A, D-C1-2 B, D-C1-3 A, D-C1-4 A y 5 ajustes (incluidos). [?] = no estaba en los docs.

## 1. Pendientes
- a. Base `temporizadores` (§0; pasa/no pasa): trifásica→Q1 (guardamotor)→KM1→F1→M1 de 6 bornes; KM2 triángulo, KM3 estrella. Mando: 95-96 de F1→S0→S1 con 13-14 de KM1; KT1 (conexión, 5 s) y KT2 (desconexión, 5 s) con KM1; 15-16 de KT1→21-22 de KM2→KM3; 15-18→21-22 de KM3→KM2; H1 del cable 96–S0 por el 15-18 de KT2. Test, `.brn`, `BASES`, humo `c1-temporizadores`, `CLAUDE.md`.
- a2. Falta con M1 de 6 (ajuste 5): en estrella (KT1 de 20 s) y al pasar a triángulo, F1 a los 10 s, Q1 no. **La cuenta se mantiene**: se toca solo en un estado estable (`motor.ts:1669`) y, en falta con cuenta, sigue (`motor.ts:1686-1704`); el paso a triángulo es un solo recorrido. H1 cuelga del 95-96: se apaga en el acto.
- b. A mano (Bruno, `tauri dev`, ±0,3 s; pasa/no pasa): 1 abrir, F5; 2 S1: KM1 y KM3; a los 5 s, KM2 y cae KM3; 3 S0: H1 se apaga a los 5 s; 4 S1, F6 a los 2 s: la cuenta se congela; F6: vence 3 s después; 5 S0, S1, F6, F8: «venció KT1»; 6 F5, borrar el cable de L3, F5, S1: «F1 disparó: falta de fase en M1» a los 10 s.
- c. Dibujo del KT contra IEC 60617: hecho (Bruno, 2026-12-15). Prueba a mano de T59: hecha antes de `b1ec589`.
- d. 0.1.9 instalada (T55; pasa/no pasa): cableado, «No se pudo abrir» con «no está en la biblioteca y tiene cables en sus bornes»; KT sueltos, «Se abrió con avisos» y «?».
- e. Notas 0.1.10: `ideas.md` (a y b); §5 de la fase la cita; §2 «Ver»: segundos a 1 Hz.
- f. JS (informa, D-C1-3 A): +19 410 B por tarea (T54 490, T55 3301, T56 2317, T57 3335, T58 3561, T59 3017, T60 3389); por módulo, en `bench.md`.

## 2. Banco (fijado antes de medir; si algo no pasa, freno sin repetir)
- B: worktree `f22a8cb`, junction. Sin KT: `simular-node` saltea X y FF en B (`conKT`); lo prueba una corrida corta antes del ABBA.
- `--brn` contra `f22a8cb` antes del `git add` (B no abre `temporizadores.brn`): lista de los que simulan distinto.
- Node, 3×15 ABBAAB: S6n–W2, mediana A ≤ B + máx(1 ms, 10 %). X y FF solo en A, informan.
- Puente (D-C1-2 B), B = `e3a3ac6`: X, A − B ≤ suma T57–T60 + 1 ms: X1 1,11, X2 1,07, X3 1,08, X4 0,95. FF informa.
- WebView2 `--interfaz --base-interfaz`, igualado, J-A, 3 bloques: B15 y S1–S4 control, A ≤ B + máx(1 ms, 10 %); el resto, tope en A (`plan-codosBanco.md`, `compararB.mjs`); P1 A/58 ≤ B/54 + 1 ms; informan B1 2.º, B4 2.º, B11 máx. y B2 2.º.
- R12 PC, `-T60`, B = `bornera-t54.exe` (D-C1-4 A): R12-0 0/0 en A y CPU A ≤ B + máx(1 ms/s, 10 %); `cuenta` y `falta`, reglas de T59 y T60.

## 3. Para C2 (netbook)
- «Probar»: S1, P2, Y1–W2 informan. Solo en Node: X1–X4, FF1–FF4 (C2 decide si van a «Probar»).
- `t59-netbook.ps1` con la alpha: R12-0, `cuenta` ≤ +100 ms/s y `falta` deciden; `cien` informa.

## 4. Pasos
1. Base, test, humo, docs. 2. Tests, check, cargo, humo (a `bornera-exes\c1-temporizadores`); `--brn`. 3. Freno: b y d. 4. Commit. 5. ABBA, puente y R12. 6. Junction, `git status`, worktree fuera; `bench.md`, commit.

## 5. Avance
- **Pasos 1 a 3 (2026-12-16):** hechos. Tests 3853, check, `cargo test` y humo 2042/2042. `--brn` contra `f22a8cb`: los 14 iguales. A mano (Bruno): b y d pasan.
- **Pasos 5 y 6 (2026-12-16):** Node 1.ª: S6n no pasa (6,57/5,42); desglose sin diferencia; repetición (una, OK de Bruno): pasan los 8, ruido con dato en `ideas.md`. Puente X contra `e3a3ac6`, WebView2 y R12 (`-T60` y `-T59`) pasan. Datos y JS por módulo en `bench.md`.
