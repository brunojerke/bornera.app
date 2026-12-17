# Plan C2 de la fase Temporizadores: 0.1.10-alpha.1, hoja y netbook

Base `b9934a3` (C1). **Aprobado por Bruno (2026-12-16):** D-C2T-1 A (después B, ver §1), D-C2T-2 B y 3 ajustes (incluidos). Regla: solo banco; si hay que tocar código de la app, freno.

## 1. X y FF: solo en Node (D-C2T-1 B)
- A daba +162 B al JS de arranque (`nodes/2` +153, núcleo +9); importar el motor desde el trozo de «Probar» partía el núcleo. Freno (ajuste 3) y Bruno pasó a B. Sin cambios de código: arranque idéntico a `b9934a3` (`bench.md`).

## 2. Versión
- `package.json`, `Cargo.toml`, `tauri.conf.json` (WiX `0.1.10.1`) y los 2 lockfiles, como `96bfb36`. Commit «Versión 0.1.10-alpha.1».
- Menú dev: `version.ts` lee `package.json`; test con `0.1.10-alpha.1` y `npm run build` con la versión en el JS.

## 3. Hoja `docs/netbook-temporizadores.md` (≤ 8 KB)
- Pendrive: `.msi`, `t59-netbook.ps1`, `p2-arranque.ps1`, `temporizadores.brn`.
- Fila 0: `.msi` del borrador encima de la 0.1.9, sin desinstalar, nunca el NSIS; «una sola Bornera, dice 0.1.10-alpha.1».
- Fila 1: «Probar la fase Interfaz», 3 × fría + caliente (`netbook1-fria.txt`…); topes de `netbook-fase6c.md`; B10, S1, P2, Y1–W2 informan. X y FF no van (§1).
- Fila 2 (ajuste 2): `-T60` cubre R12-0 y `falta`, no `cuenta` ni `cien`: dos corridas. `t59-netbook.ps1 -Exe` la instalada (~35 min): R12-0 0/0, `cuenta` ≤ 10 cuadros/s, ≤ 11 turnos/s, CPU ≤ +100 ms/s; `cien` informa. `p2-arranque.ps1 -Caso reposo -T60` (~45 min): R12-0 y `falta` (cuenta 0/0, vence − mano ≤ 1) deciden.
- Fila 3, a mano (±0,3 s): pasos b1–b5 de C1: triángulo a los 5 s, H1 a 5 s de S0, F6 congela, F8 «venció KT1».
- Fila 4, falta con M1 de 6, sin L3 (ajuste 1): (i) KT1 20 s: F1 a 10 s, en estrella; (ii) KT1 5 s: triángulo a 5 s y F1 a 10 s desde S1, no 15; Q1 no. (ii) decide: ±0,3 s, 3 veces; anotar tiempos.
- Aviso: un `.brn` con KT cableado no abre en 0.1.9.
- PC el mismo día: mismo `.msi`, fila 0 desde el paso 4, fila 1 como `pc1-fria.txt`…

## 4. Orden
Versión → tests → commit → hoja → cierre (tests, check, cargo, humo a `bornera-exes\c2-temporizadores`) → commit de docs → freno. Push (A) y tag (B), con autorización; el borrador no se publica.

## 5. Decisiones
D-C2T-1 B (X y FF solo en Node; A, en «Probar», daba +162 B al arranque); D-C2T-2 B (Defender en «Arreglo arranque»; no ahora).

## 6. Avance
- **2026-12-16:** X y FF fuera (arranque idéntico); versión `aa0c025`; hoja. Tests, check, `cargo test` y humo: 3853 tests, check 0 errores, `cargo test` 7 y humo 2042/2042 (salidas en `bornera-exes\c2-temporizadores`). **Sigue:** push (A) y tag (B) con autorización, después la netbook y la PC con la hoja.
- **2026-12-16:** push de `main` (tests.yml en verde) y tag `v0.1.10-alpha.1` sobre `aa0c025`; borrador con el `.msi`, sin publicar.
- **2026-12-17, netbook y PC: pasa todo** (`bench.md`): S6 81,9, S8 34,4, S12 58,6; R12 `-T59` y `-T60` pasan; filas 3 y 4 en ±0,3 s (Bruno; fila 4: (i) 10,1 s, (ii) 10,0 / 9,9 / 10,2 s, anotados en C3); PC 34/34. **C2 cerrada; sigue C3.**
