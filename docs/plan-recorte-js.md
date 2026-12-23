# Plan: recortar el JS estable

Base `56122c4`; B = `a8af81e` (mismo `src` que `v0.1.10`). **Aprobado por Bruno (2026-12-22)** con D1 A, D2 cambiada (abajo), D3 A y 5 ajustes. Tablas: `bornera-exes\recorte-js\`.

## 1. Medido (mapas de fuente)
- **Arranque: 655 934 → 708 310 B (+52 376; gzip +16 405).** Núcleo +35 714, `nodes/2` +16 666. Aparte (desarrollo): 39 454 → 53 307.
- **Clases:** (a) editar dibujos 22 631 (supuesto: todo `editor.ts`) · (b) desarrollo 348 · (c) nada muerto ni repetido de peso · (d) Svelte sin archivo 3461 · (e) abrir, dibujar y ficha 25 936.
- **Hallazgo:** el arranque lleva ≈ 84 KB de medición, casi todo anterior a la fase; «Probar» solo, 49,1. En una versión final su menú ni sale.
- **Primera carga de un trozo** (exe de T69, WebView2, 6 aperturas): 3,5 a 25 KB, mediana ≈ 3 ms, máx. 5,1. Netbook, supuesto: 10–45 ms. Sin red, igual: va dentro del exe.

## 2. Opciones (ahorro supuesto)
- **A. «Probar» (3b a Interfaz) a un trozo:** ≈ −47 KB (gzip ≈ −15); queda en ≈ 661. No toca editor ni dibujo.
- **B. A + «Prueba automática» y «Medir la copia»:** ≈ −65 KB. Toca `Lienzo.svelte`.
- **C. Línea, Rectángulo, Texto, `CampoTexto` y estirar:** ≈ −5 KB. El primer uso espera, y el editor pasa a asíncrono en medio de un gesto.
- **D. No recortar y documentar:** 0.

Marco, rótulo y lector no se mueven: se usan al abrir. **Recomiendo A.**

## 3. Decisiones
- **D1: A.** La B queda en `ideas.md`, sin fecha.
- **D2: el banco (`escenarios.ts`) en el mismo trozo que «Probar».** Reemplaza a la A aprobada (pasar lo compartido por argumento), decidido por Bruno al ver el dato: con «Probar» y el banco en dos trozos, el arranque pasa a 12 archivos; en uno solo queda en 10, sin tocar el código que mide. Descartado: grupos en vite.
- **D3: A.** «JS estable» es lo que baja al abrir. La cuenta de T61–T69 (total menos la escena G, ≈ 747 800) no vería este recorte.

## 4. Pasos
1. `src/ui/probar.ts`, única entrada, con `import()` dentro del `try` de `probarFase`: si falla, sale «La prueba falló».
2. Ventana no importa `faseInterfaz` (los cuadros y punteros de S13/S14 los da la prueba) ni Paleta `medirMiniaturas` y `fase6` (el enganche de P1 pasa a `miniaturas.ts`).
3. `tests/arranque.test.ts`, sobre el build (`js-estable.mjs`): ni `probar*` ni el banco en el arranque, y 10 archivos. Humo `recorte-js.mjs`.
4. **Freno:** si el arranque pasa de 10 archivos `.js` o baja menos de 40 KB.

## 5. Medición (escrita antes de medir)
- Tamaño: arranque, aparte y total, bytes y gzip.
- ABBA WebView2 contra `56122c4`, `--interfaz --base-interfaz`, misma sesión, 3 bloques, igualado, J-A. B1–B16: ≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón. F, P1, S1–S14 y G1–G9: su tope y mediana A ≤ B + máx(1 ms, 10 %). Informan P2, B1 2.º, B4 2.º y B11 máx. Si falla, se repite todo una vez y decide esa.
- No aplican `simular-node` ni R12: motor y reposo no cambian.
- Iguales: `.brn` byte a byte, netlist, avisos, tests y humo.

## 6. Cierre (2026-12-23). **Cerrada**
- **JS estable:** 708 306 → **659 900 bytes** (gzip 228 919 → 212 986), 10 archivos. La fase, +3978 contra `a8af81e`.
- **ABBA:** pasa todo a la primera (`bench.md`). P2 en la PC no mejora (informa).
- **Humo:** 2344 de 2344. En la 1.ª tanda, `i4a-hojas` no pasó: la página tardó más de 5 s en cortarse y el corredor quedó colgado, con la compilación release a la vez. Repetida entera su parte, pasa; causa supuesta, la carga.
- **Expectativa cambiada:** `fase3b.test.ts` ya no exige el `import()` propio del banco; lo cuida `tests/arranque.test.ts` sobre el build (con un import fijo a propósito, falla).
- **Pendiente:** P2 en la netbook con los dos exes, en C1.
