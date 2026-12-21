# T65b: estirar una línea y un rectángulo

**Aprobado (2026-12-20)** con D1 B, D2 A, L1–L3 y los 5 ajustes del §7. Base `12197b9`.

## 1. Verificado
- Clic: cable > símbolo > dibujo (`escenaEditable.ts:1040`). Arrastrar: `seleccionar.ts:238`.
- No hay tiradores. Se imita el extremo libre de un cable (gesto `extremo`, `seleccionar.ts:98`).
- `CambiarDibujo` alcanza (`comandosDibujo.ts:80`): valida antes de cambiar.
- En un gesto, Ctrl+Z hoy no hace nada (`editor.ts:1401`).
- Simular saca los dibujos de la selección (`editor.ts:923`).
- **Supuesto:** JS +3 KB; la previa cuesta como G5.

## 2. Qué se hace
- Gesto `estirar` en Seleccionar, con un solo dibujo elegido y en Editar. Línea, 2 tiradores; rectángulo, 4 (D1); texto, ninguno.
- **Agarre:** 0,75 unidades (15 px al 100 %, 4,7 al 31 %), hasta ¼ del lado menor o del largo: queda borde para mover. Gana el más cercano.
- Grilla entera, en el paso de la cuadrícula. El rectángulo se normaliza al cruzar. Conserva id, trazo y orden.
- Mayús endereza la línea desde la otra punta, también con el mouse quieto.
- Soltar = un `CambiarDibujo` = un paso. Igual, degenerado o fuera de ±10 000: sin paso; fuera, además, avisa.
- Esc, botón derecho, perder el foco u otro cambio del documento: vuelve y sigue elegido.
- **Previa** en la capa dinámica: un cuadro por cambio de punto; la estática, solo al empezar y terminar. Degenerada, muestra la original; fuera, en `--conflicto`.
- Tirador: `--lienzo` con borde `--acento`. Cursor: flecha diagonal en esquinas, cruz en puntas.

## 3. Lecturas propuestas
- **L1:** Ctrl+Z a medias cancela y no deshace el paso anterior.
- **L2:** apretar ya con Mayús también estira; sin mover, suma o quita, como hoy.
- **L3:** el tope de 1 ms es con − sin previa, como G5.

## 4. Decisiones
- **D1 B:** sin tiradores en el medio de los lados.
- **D2 A:** gana el tirador al arrastrar, también a un extremo libre; un clic elige lo de abajo, como hoy.

## 5. Tests
Los del pedido, más chicas, texto, cortes, cuadros, por partes = completo, colores y cursor; avisos y etiquetas iguales. Humo `t65b-estirar.mjs`.

## 6. Medición PC (fijada antes)
- **G6** (trozo dev): línea y rectángulo, escena G al 31 %, mediana con − sin ≤ 1 ms; el máximo informa.
- ABBA contra `12197b9` (worktree), `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4 y G2: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. El resto, tope en A; B1 2.º, B4 2.º, B11 máx., G1 y G3 informan.
- `npm run bench` (Seleccionar, Arrastrar, Soltar) y `simular-node` S6n–X4, misma regla.
- Turbo antes y cada 5 s: mediana de 30 s < 115 % no cuenta. Proceso ajeno > 10 %, tampoco. Si falla, se repite una vez y decide esa.
- JS: aviso > +1,5 KB. Netbook, en C1.

## 7. Ajustes de Bruno
1. Humo a 1024×600: se ve y se agarra al 100 % y al 31 %.
2. Test de colores del tirador y la previa, dos temas.
3. Test: segundo Ctrl+Z tras L1, y rehacer idéntico.
4. Test del clic de D2 A.
5. Agarre de 4,7 px: a mano en la netbook, en C1.

## 8. Cierre (2026-12-21)
- **Hecho:** tiradores, estirón con previa, cursor, L1–L3, D1 B y D2 A. 37 tests en `estirar.test.ts`; humo `t65b-estirar.mjs` 45/45; fila G6 en «Probar la fase Interfaz».
- **Medición PC:** pasan el ABBA en WebView2, `simular-node`, G2 (0,01 / 0,01 ms) y G6 (0,5 / 0,5 ms con y sin previa). El banco no pasa en 3 filas, por ruido aceptado por Bruno (`docs/bench.md`).
- **JS estable:** +5160 bytes (estimado 3 KB; pasa el aviso de +1,5 KB, que es solo aviso).
- **Pendiente:** agarre de 4,7 px al 31 % con el touchpad, en la netbook (C1).
