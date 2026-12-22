# T69: tiempo del KT en el lienzo

Base `2e60f9a`. **Aprobado** (Bruno, 2026-12-22): D1 A, D2 B, D3 A, las tres lecturas y 4 ajustes (§3). D-T58-3 A.

## 1. Verificado
- Dato: `params.tiempo` de la bobina (`tipos.ts:407`). Sin él o inválido simula con 5 s (`netlist.ts:613`; R2 avisa).
- `CambiarParametro` ya rehace solo los mosaicos de la caja del KT, también al deshacer.
- Desde 60 s la cuenta va en minutos, «1:30» (`cuentaKT.ts`, `textoCuenta`; `cuentaKT.test.ts:60`): coincide con D1 (aj. 3).
- Ruteo, avisos y clic usan cuerpo y etiqueta, no la caja de dibujo (`consultaEscena.ts:61`). B, S y G1–G8 no llevan KT.

## 2. Qué se hace
1. Texto siempre en segundos, con coma: «5 s», «2,5 s», «90 s», hasta «3599,999 s». Inválido: «5 s».
2. Va en el mosaico, donde va la cuenta: a 0° y 180°, a la izquierda bajo la etiqueta; a 90° y 270°, arriba. Espejar no lo mueve; las referencias quedan del otro lado. Lugar fijo, sin mirar vecinos (D2 B).
3. Contando, también en Pausa, el mosaico va sin tiempo; al vencer, cortar, detenerse o salir, vuelve.
4. La cuenta espera a su mosaico: nunca se ven los dos.
5. Marco: no cuenta para «no entra» ni para centrar.

## 3. Ajustes
1. Espera de la cuenta: 0 cuadros si el mosaico entró en el presupuesto; si no, 1 como máximo (el que tapa una cuenta va primero y saltea el presupuesto). Usa el cuadro que los pendientes ya pedían. Quieto en Editar, reposo y Pausa: 0 cuadros y 0 turnos.
2. G9 mide también la primera visita.
3. Formato de la cuenta: §1.
4. `.brn` byte a byte (v1 sigue v1), netlist, avisos, Renumerar y clic iguales con y sin tiempo: `tests/circuitos/tiempo-lienzo.test.ts`.

## 4. Medición (escrita antes de medir)
- ABBA WebView2 contra `2e60f9a`, igualado, 3 bloques, J-A: B15 y S1–S4, mediana A ≤ B + máx(1 ms, 10 %), lentos ±1; el resto, tope en A. B1 2.º, B4 2.º y B11 máx. informan. `bench` y `simular-node`, igual. Son control: sin KT o sin dibujo.
- **G9, nueva**, escena X (200 KT) al 31 % hasta nítido, con − sin tiempo ≤ máx(1 ms, 25 %): **G9a** rehacer la vista, **G9b** primera visita (mosaicos y textos de cero). Deciden las medianas de las calientes. Informan: lo mismo con los 200 a la vista, y el cuadro más largo si los 200 arrancan juntos.
- Si algo falla, se repite todo una vez y decide esa.

## 5. JS estable
Estimado: +0,7 a +1,1 KB. Sobre +1,5, aviso.

## 6. Cierre (2026-12-22)
- **Hecho:** §2 y los 4 ajustes. Tests nuevos: `tiempoLienzo.test.ts` (17) y `tests/circuitos/tiempo-lienzo.test.ts` (28); humo `t69-tiempo.mjs`, 16/16.
- **Expectativas cambiadas:** la lista de G suma G9a y G9b (`filasG`, `compararG`, `i1b`); los tests que dibujan la capa dinámica pasan `cuadro` y `alDia`.
- **Medición PC** (`docs/bench.md`; decide la 2.ª): pasan S1–S4, `simular-node` y G9 (a +1,0, b +0,1 ms). **B15 máx. no pasa (9,6 contra 6,3), causa conocida:** la carga previa de G9; sin G9 da 6,3. **5 filas del banco no pasan, ruido con dato.** Las dos cosas, aceptadas por Bruno.
- **JS estable:** +1286 bytes.
- **Pendiente:** la netbook, en C1; R12 con KT en WebView2; la tarea del banco y S12 sola, antes de C1 (`docs/ideas.md`).
