# T66: herramienta Texto

**Aprobado (2026-12-21)** con L1, D1–D4 en A y 8 ajustes (§7). Base `82681e8`.

## 1. Verificado
- Texto: `x, y, texto, tamano` (`dibujos.ts:61`); tamaños chico/medio/grande = 1 / 1,4 / 2 u (`:21`, `render/dibujos.ts:20`); ≤ 10 líneas y 200 de `length` con saltos, no en blanco, sin `\r` (`:113`).
- Dibujo: Arial, renglón 1,25 (`render/dibujos.ts:22`); `ocultos` (`:183`).
- `colocarDibujo` y `CambiarDibujo` (`comandosDibujo.ts:69`, `:80`).
- Propiedades: con un dibujo, solo la cuenta (`PanelPropiedades.svelte:478`). `EdicionCampo` (`edicionEtiqueta.ts:49`): Enter/salir confirman, Esc cancela, igual a base = sin paso.
- En un `TEXTAREA` no hay atajos (`navegacion.ts:25`, `punteros.ts:20`). T reservada (`atajos.ts:14`).
- Doble clic: hoy son dos clics.
- **Supuesto:** el `textarea` siempre da `\n`.

## 2. Lectura (frena)
**L1:** D-DD-6 A («el doble clic lleva a Propiedades») y la fila de T66 ponen el texto en Propiedades ya; T67, solo los datos del documento, de la hoja y el trazo.

## 3. Qué se hace (con L1 y lo recomendado)
- Botón «Texto» junto a Rectángulo, Insertar y T. Clic: ancla en el punto de grilla, marca en la capa dinámica y `textarea` en Propiedades, enfocado. Clic en un texto que gana: lo edita. Sigue la herramienta.
- Previa en la dinámica, un cuadro por tecla; uno existente va a `ocultos`. Sin cursor.
- Tamaño: 3 botones en el panel; uno nuevo usa el último elegido (al abrir, chico). Cambiar el de uno existente: un `CambiarDibujo`.
- Doble clic (Seleccionar): el clic elige cable > símbolo > dibujo; si gana un texto, panel y `textarea` con todo elegido. Si gana un cable o símbolo, nada nuevo (recuadro y panel).
- Nuevo: `colocarDibujo`; texto: `CambiarDibujo`. Igual: sin paso. Fuera de ±10 000: avisa, no coloca.
- Esc: nada queda; 2.º Esc suelta la herramienta. Simular: sin botón ni letra; entrar confirma.

## 4. Decisiones
- **D1** A panel (D-DD-6, `EdicionCampo`, menos JS) / B en el lugar (se ve en su lugar; zoom y paneo; cambia D-DD-6). **A.**
- **D2** A Enter salta, Ctrl+Enter y salir confirman / B Enter confirma, Mayús+Enter salta. **A.**
- **D3** Tope: A no corta, cuenta «37/200 · 3/10» y error, no confirma (salir revierte) / B corta al escribir (un pegado se corta). **A.** Cuenta = lector: `á` 1, emoji 2+.
- **D4** Uno existente vaciado: A vuelve / B se borra. **A.**

## 5. Tests
Los 10 del pedido; avisos y etiquetas iguales. Humo `t66-texto.mjs` a 1024×600 y la barra de 800 a 1160.

## 6. Medición PC (fijada antes)
- **G7** (dev): escena G al 31 %, cuadro con previa de 200 car./10 líneas − sin; mediana ≤ 1 ms, máx. informa.
- ABBA contra `82681e8` (worktree), `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4, G1 y G2: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. Resto, tope en A; G3 informa.
- `npm run bench` (Seleccionar, Arrastrar, Soltar) y `simular-node` S6n–X4, misma regla.
- Turbo antes y cada 5 s (< 115 % no cuenta); ajeno > 10 %, tampoco. Si falla, se repite una vez.
- JS: aviso > +1,5 KB (≈ +3 KB). Netbook, C1.

## 7. Ajustes de Bruno
1. Empezar o editar abre Propiedades; a 1024×600, `textarea` y cuenta enteros sin scroll (humo al 100 y 31 %).
2. Ayuda: «Enter: nueva línea · Ctrl+Enter: listo · Esc: cancelar».
3. Salir o entrar a Simular pasado del tope: revierte y la barra dice «Texto no guardado: pasa el límite». Test.
4. Ctrl+Z/Y en el `textarea` no tocan el historial. Test.
5. Texto y tamaño en una edición: un solo paso (nuevo o existente).
6. Supr borra un texto elegido; Esc lo saca de `ocultos`. Tests.
7. Clic con Texto donde gana un cable, un símbolo, una línea o un rectángulo: coloca un texto nuevo ahí (los dibujos van debajo); solo un texto que gana se edita. El doble clic sobre un cable o símbolo no edita.
8. L1 en la fila de T67 del plan de fase.

## 8. Cierre (2026-12-21)
- **Hecho:** herramienta, edición en Propiedades, previa, doble clic, D1–D4 en A y los 8 ajustes. 35 tests en `texto.test.ts`; humo `t66-texto.mjs` 30/30; fila G7 en «Probar la fase Interfaz».
- **Fuera del plan, 1 (barra):** debajo de 1024 px, los botones de ícono pasan de 30 a 27 px de ancho (el ícono, igual). Con el botón Texto, Detener quedaba cortado a 900 y a 960 px.
- **Fuera del plan, 2 (`\r`):** al escribir o pegar en el campo, `\r\n` y `\r` pasan a `\n`, porque el lector rechaza `\r`. Adelanta en parte lo de T67.
- **Medición PC:** pasan el ABBA en WebView2, `simular-node`, G1, G2 y G7 (0,6 / 0,5 ms). El banco no pasa en 1 fila («Arrastre al 31 %, 100»: 34,6 contra 34,2 ms): ruido con dato, aceptado por Bruno (`docs/bench.md`).
- **JS estable:** +10 149 bytes (estimado 3 KB; pasa el aviso de +1,5 KB, que es solo aviso).
