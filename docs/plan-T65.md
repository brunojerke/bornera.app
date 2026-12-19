# T65: herramientas Línea y Rectángulo

**Cerrada (2026-12-19).** D1 a D6 en A, 7 ajustes (aj.). Base `0103d08`.

## 1. Verificado
- **Cable:** W, botón o Insertar; W otra vez lo suelta. Sigue activo, como Colocar.
- **Esc** y botón derecho: cancelan el tramo; sin tramo, sueltan.
- Letras ocupadas: R, M, W y F.
- **Previa:** capa dinámica; la estática se reusa. Un cuadro por pedido, solo si cambia el punto.
- Ruteo, netlist y avisos no leen `dibujos`.

## 2. Qué se hace
- `herramientas/dibujo.ts`, una clase para las dos figuras. Botones, Insertar y letras L y E (D6); la T queda para Texto (aj. 4).
- Arrastrar (D2), también encima de un símbolo o un cable: no elige ni mueve (aj. 1). Grilla entera, en el paso de la cuadrícula.
- Rectángulo normalizado. Sin largo, ancho o alto, o un clic que tiembla menos de 4 px: nada, ni paso ni id.
- Soltar = un `colocarDibujo` = un paso. No queda elegido y la herramienta sigue (D4).
- Mayús: línea horizontal, vertical o a 45° (D3); en el rectángulo, nada (aj. 2).
- Esc, botón derecho, otra herramienta, perder el foco o soltar fuera del lienzo: no queda nada.
- Con el trazo a medias, Ctrl+Z, Supr y Ctrl+C no hacen nada (aj. 3).
- Con un cable a medias, L y E avisan y no lo pierden.
- Fuera de ±10 000: previa en `--conflicto`, no se coloca y avisa. Si no, en `--dibujo`.
- Trazo continuo; rayas, en T67 (D5). Estirar, en T65b (D1, aj. 6).
- **Barra:** entera a 1024 px, pero se cortaba a 800, 900 y 1100; ahí los grupos van más juntos.

## 3. Tests
4 sentidos, degenerados, Mayús, ±10 000, cada corte, teclas a medias, campo de texto y Simular, cuadros, colores; ruteo, netlist, avisos y etiquetas iguales. Humo `t65-herramientas.mjs` a 1024×600: botones enteros y con su letra (aj. 5), y la barra de 800 a 1160.

## 4. Medición PC (fijada antes)
- **G5** (dev): escena G al 31 %, cuadro con previa − sin previa, mediana ≤ 1 ms; el máximo informa.
- ABBA contra `0103d08`, `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. El resto, tope en A; B1 2.º, B4 2.º, B11 máx., G1 y G3 informan.
- `simular-node` S6n–X4, misma regla.
- **Turbo** cada 5 s: si la mediana de 30 s baja de 115 % de la base, no cuenta. En reposo da 103: «antes» se mira con una carga corta.
- Ningún proceso ajeno > 10 %. Si algo falla, se repite una vez y decide esa.
- JS: aviso > +1,5 KB.
- **Resultado: pasa a la 1.ª** (`bench.md`). G5: 0,2 y 0,1 ms. JS estable +5,6 KB (avisa; la fase, ≈ +25,2).

## 5. Pendiente
T65b y la netbook (C1).
