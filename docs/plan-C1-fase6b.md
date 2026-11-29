# Plan C1 de la fase 6b — cierre
Base `726f2de`. Aprobado 29-nov: A en D-C1-1 a 4, 7 ajustes (orden d, humo, a mano, commit, ABBA).

## a) Circuito a mano (§0)
**Ya cubierto:** dos sentidos en `inversion-potencia.brn` (humo t43); F2 lo para (humo t44); K1+K2 sin enclavamiento disparan Q1 y sigue (`inversion-corto.test.ts`, humo t45); estrella → triángulo con K1 K2 K3, mismo sentido (`motorTrifasico.test.ts`; humo t43, con cables).
**Bruno, en `npm run tauri dev`:**
1. `tests/circuitos/inversion-potencia.brn`, F5: S1 horario, S0 para, S2 antihorario. Clic en F2: «F2 disparó (sobrecarga)», M1 quieto.
2. `inversion-corto.brn`: S1 y luego S2: «Q1 disparó: cortocircuito entre L1 y L3», M1 quieto; S0 sigue respondiendo.
3. Estrella-triángulo dibujado: trifásica, Q1, K1 línea, K2 estrella, K3 triángulo, M de 6 bornes, un pulsador por bobina. K1+K2: gira; soltar K2, K3: mismo sentido.
4. Tu `.brn` de la inversión con potencia + F3 (relé de fases) y su 11-14: guardar `mano-fases.brn` (para b).

## b) `npm run circuito`, base nueva (D-C1-2)
`inversion-fases`: la única con símbolos de 6b, con armado y `.brn` congelado; una línea en `BASES` (`a-mano.test.ts`). Pasa: misma partición en `mano-fases.brn`.

## c) `formato-v1/`
Sin cambios desde `c516f44` (diff vacío); `formato-v1.test.ts` en `npm test`.

## d) Nota (d) en 0.1.6 (D-C1-3)
Leído en `v0.1.6` (`revisarSimbolos`): un tipo desconocido con cables se rechaza. `rele.fases` y `rele.contacto_na` no están en 0.1.6.
Cómo: worktree en `v0.1.6` (deps iguales, `node_modules` enlazado), test temporal con su `desempaquetar` + `deserializar` en `inversion-fases.brn`, `inversion-corto.brn` y `biblioteca2.brn` (de paso, la (a)). Quitar: el enlace primero (`rmdir`), después `git worktree remove` y `git worktree prune`.
- Rechaza fases y abre corto: (d) «un .brn con el relé de fases o de sobrecorriente cableados no abre en 0.1.6; con solo símbolos de la 0.1.6 abre (el estado de Simular no va al .brn)», verificado. Si rechaza biblioteca2, la (a) pasa a verificada.
- Otro resultado: freno y consulto.

## e) ABBA final (D-C1-1), reglas fijadas antes de medir
`probar-webview2.mjs --exe=C1,c516f44 --fase6b`, 3 bloques, fría + caliente. A = árbol de C1 (app igual a `726f2de`); B = `c516f44` en worktree. `0.1.6-c1fa.0` / `0.1.6-c1fb.0` solo en `package.json` durante el build, revertidas.
- Regla vigente (`plan-fase6.md` §4): B1–B16 D6b-C; F y P1 por tope; S por tope y no regresión (S1, S4 solo tope); P2 A ≤ B + máx(1 ms, 10 %). S7 (1,7 / 5,3) y S8 (16,7) solo por tope en A, regla de S6.
- **Repetición:** si fallan solo B1 2.º y/o B4 2.º, o S6, P1, S7 o S8 dan «repetir», un ABBA completo más con el mismo orden y vale ese. Otra fila o 2.º fallo: no pasa, se frena. No se cambia después.
- Banco: enchufada, Mejor rendimiento, LegionSpace en Performance; sin Administrador de tareas, Configuración, Edge ni otra Bornera. **Aviso antes de medir.**

## f) Al cerrar
`plan-fase6b` «Sigue C2»; `bench.md` con el ABBA; `ideas.md` con (d) resuelta; humo `c1-fase6b.mjs` (D-C1-4); cierre.
