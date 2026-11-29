# Plan T47 — Banco: S7, S8 y `--fase6b`

**Aprobado por Bruno el 2026-11-29:** A en D-T47-1 a 3, 6 ajustes (§5). Base `ac518eb`.

## 1. Qué se programa
- «Probar la fase 6b» = «Probar la fase 6» + S7 + S8 al final. Humo `t47-probar-fase6b.mjs`.
- Solo motor, sin dibujo (como S2/S3), escena de S6 aparte; no toca la hoja.
- **S7:** S1 de las 95 apretados (M girando); 1 + 20 vueltas: abrir y cerrar el Q de la 1.ª (`tocar`). Netbook 5 / 16; PC 1,7 / 5,3 (K1).
- **S8:** escena de S6 + puente L1–L2 en 2 y 4 del Q de la 1.ª (entra disparado), S1 apretados; 1 + 20 clics que lo rearman y vuelve a disparar. Máx. Netbook 50; PC 16,7 (K1). Informa candidatas (contador de diagnóstico en el motor).
- `compararB.mjs`: `TOPES_S7S8_PC`; `--fase6b` (A 6b, B 6), `--base-fase6b`.

## 2. Juicio de S7 y S8 (fijo)
Regla de S6: decide la mediana de las calientes ≤ tope; el máx. ≤ tope + máx(1 ms, 10 %) aparte (S7 6,3; S8 18,4): un pico aislado → repetir una vez; dos → no pasa. Sin no regresión.

## 3. Orden
1. Condiciones: CA, energía y procesos (leídos); LegionSpace y overlay (Bruno).
2. **AA** `7d2e7bd` contra sí mismo (D-T47-1 A). Si no repite las fallas de T46: FRENAR.
3. **S8 y S7 exploratorias** (exe de T47): S8 no pasa → FRENAR; pasa → filtro a `ideas.md`.
4. Repetición del ABBA en §4, antes de medir.
5. **ABBA** `--exe=T47,ac518eb --fase6b`: regla vigente para B, F, P1, S1–S6, P2; S7/S8 con §2.
6. Cierre: bench.md, `ideas.md`, plan-fase6b «Sigue C1», Obsidian; commit; push (§5).

## 4. Resultados y repetición
- **AA (15:09–15:18): nada sube** (B1 2.º 57,7 → 55,4; S4 máx. 2,5 en las 24). No repite: frenado.
- **Repetición del ABBA de T46** (Bruno, fuera de su regla): falla B5 2.º (2,5 → 4,4); diff en deshacer ≤ 0,1 ms. Bruno: «causa supuesta: ruido en los máximos», aceptado (bench.md).
- **S8 exploratoria (15:52, WebView2): pasa.** Caliente 9,6 / 8,8 ms (fría 9,4 / 8,7), 191 candidatas y 191 recálculos; S7 0,2 / 0,4. Filtro de puentes: no se hace.
- **Repetición del ABBA de T47** (fijada antes de medir, D-T47-2 A sin S4: el AA no lo mostró): si fallan solo B1 2.º y/o B4 2.º, o S6, P1, S7 o S8 dan «repetir» (pico aislado), un ABBA completo más con el mismo orden y vale ese. Otra fila, o falla en la repetición: no pasa, FRENAR.

## 5. Ajustes de Bruno
1. Modo nuevo sin cambiar S1–S6 ni B1–B5. 2. S8 con ≥ 191 candidatas (da 191). 3–5. S8 exploratoria; AA sin repetir → frenar; repetición fijada antes.
6. Push solo tras el commit de cierre: status limpio; `git log --oneline origin/main..main` (frenar si algo sobra); `git push origin main` sin `--tags` ni `--force`; «up to date».

## 6. Cierre (2026-11-29)
- `npm test` (3177), `npm run check`, `cargo test` y `npm run humo` (1358, con `t47-probar-fase6b.mjs`): pasan. Sin `npm run bench`: T47 no toca el dibujo.
- **ABBA contra `ac518eb` (15:53–16:01): pasa a la primera.** S7 0,2 / 0,4 ms; S8 9,8 (máx. 11,5); S6 18,1 contra 18,4. Detalle en `docs/bench.md`.
