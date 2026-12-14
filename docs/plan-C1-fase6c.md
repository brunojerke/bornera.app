# Plan C1 de la fase 6c: cierre

Base `bfb24de`. **Aprobado por Bruno el 2026-12-14:** B en D-C1-1, 2 y 3, y 6 ajustes (incluidos). [?] = no estaba en los docs.

## 1. Pendientes de C1
- a. Base `sistemas` (D-C1-1 B, limpia; pasa/no pasa): trifásica→Q1→T2→K1→M1; G2→B1 y S1 (14 a K1, 12 a H1). `npm run circuito`: misma partición. Fallas a mano: H2 entre +V y N; B1 sin BU; T1 (2U2 a N)→M2 de continua.
- b. Dibujo de S1 (T53; lo juzga Bruno): reposo, cuchilla en 12 y H1; apretado, en 14 y K1; rotado y espejado.
- c. ABBA contra 0.1.8: §3.
- d. 0.1.8 instalada (T53; pasa/no pasa): cableado, «No se pudo abrir» con «no está en la biblioteca y tiene cables en sus bornes»; suelto, «Se abrió con avisos» y «?».
- e. P1 (T53): §3.
- f. Nota del sensor (T52): revisada, correcta.
- g. Notas 0.1.9, lista única en `ideas.md` (a–f); §5 de la fase la cita.
- h. [?] Relleno de T2 en Tauri (T50; pasa/no pasa): con Q1 cerrada; sin el cable de 1W, vacío y «Falta de fase en T2».

## 2. Para C2 (netbook, `0.1.9-alpha.1`)
- Informan: Z2 (T50), W2, Y1/Y2 y Z1 [?], netlist en WebView2 [?] (desglose de S12), P2 (D-6c-4).
- **Decisión para C2:** Y, Z y W no están en «Probar» (solo en `simular-node.mjs`, con Node y repo). Cómo medirlas, o no.

## 3. ABBA (fijado antes de medir; si algo no pasa, freno sin repetir)
- **Node**, `simular-node --base`, 3×15. S6n y S8n: A ≤ B + máx(1 ms, 10 %). Las otras, A − B ≤ suma de T49–T53 (última corrida de cada una, `bench.md`) + 1 ms: Y1 1,22 → **2,22**; Y2 0,44 → **1,44**; Z1 0,29 → **1,29**; W1 −0,24 → **0,76**. Z2 y W2 informan.
- **WebView2**, `--interfaz --base-interfaz`, igualado, 3 bloques. B15 y S1–S4: A ≤ B + máx(1 ms, 10 %) (S1 y S4, a mano). El resto, solo tope en A: B y F, tabla de `plan-codosBanco.md`; S5–S14, `compararB.mjs`. A − B informa.
- Informan B1 2.º, B4 2.º, B11 máx., B9, B16 por gesto, P2 y **B2 2.º** (ruidosa: dos grupos en los dos exes, T32; sube en T35, T40 y C1 de la biblioteca 2).
- **P1 por miniatura:** A/54 ≤ B/53 + 1 ms.
- A: commit de C1. B: worktree `v0.1.8`, junction, `svelte-kit sync`. Versiones `0.1.8-c1c*.0` solo en el build, sin commit; `git status` del worktree antes de borrarlo.

## 4. Pasos
1. Base, `.brn`, test, `BASES`, humo `c1-fase6c`, notas, `CLAUDE.md`.
2. Tests, check, humo (salida a archivo); `simular-node --brn` contra 0.1.8 antes del `git add` (después, B no abre los que traen el final): solo cambia `biblioteca2`.
3. Freno: Bruno hace a, b, d, h.
4. Commit. 5. ABBA. 6. Borrar junction y worktree; `bench.md`, commit.

## 5. Avance
- **Pasos 1 a 3 (2026-12-14):** hechos. Tests 3642, check, `cargo test` y humo 1919/1919. `--brn` contra 0.1.8: solo `biblioteca2`. A mano (Bruno), a, b, d y h pasan; su `sistemas-mano.brn`, misma partición (19 redes, 42 bornes).
- **ABBA (2026-12-14, `bench.md`):** Node pasa. WebView2 pasa salvo B15 máx. (7,4 contra 6,1, tope 7,1): ruido con dato (Bruno, opción A, sin repetir). S1 pasó por 0,06 ms. Los dos, en `ideas.md`.
- **C1 cerrada.** Sigue C2.
