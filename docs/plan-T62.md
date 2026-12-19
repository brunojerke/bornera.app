# T62: ver los dibujos y escena G

Base `4063111`. Aprobado con D-T62-1 A y 4 ajustes (aj.). **Cerrada (2026-12-19)**: pasa en la repetición (en la 1.ª, S6 21,0 contra límite 20,7). JS estable +3,2 KB (aviso). Números en `bench.md`.

## 1. Verificado
- Estática en mosaicos (`capas.ts:514`): fondo, grilla, origen, contenido. Orden (`escenaEditable.ts:1016`): cables, símbolos, bornes, avisos, uniones. Recorte por el área del mosaico (`capas.ts:569`).
- Se rehace solo por `invalidarRegion` (`capas.ts:269`), tema u hoja. `Hoja.dibujos` no llegaba al render.
- Los textos del caché se copian al final del mosaico (`capas.ts:574`): quedarían **encima** de los cables.
- Un texto de más de 512 px deja el caché `lleno` y cada mosaico lo vacía (probado).

## 2. Qué se hace
- `render/dibujos.ts`: lista con cajas, recorte lineal. `Editor` la pasa a la escena; entra en `caja` (encuadrar).
- Se pintan antes que los cables y se vuelcan ahí sus textos. Sin dibujos no se vuelca nada.
- Línea y rectángulo: `lineas`, un trazo, grosor de cable; rayas 1 + 1 u, solo las visibles.
- Texto: Arial, 1 / 1,4 / 2 u, renglón 1,25; oculto bajo 6 px/u.
- `textos.ts`: lo que no cabe en una página va con `fillText`, sin marcar `lleno`.
- `--dibujo`: oscuro `#5fa8a0`, claro `#115e59` (contraste 7,1 y 7,3; ΔE00 ≥ 21 con los demás).
- D-T62-1 A: (x, y) del texto es la izquierda y el centro de la 1.ª línea, como las etiquetas.

## 3. Escena G (trozo dev, al final de «Probar»)
2000 + 3030 + 500 dibujos; con y sin, intercalados. Topes del plan de fase. Lecturas aceptadas:
- **L1:** el marco se dibuja en T68. Acá va solo en los datos; G1 se repite en T68.
- **L2:** los dibujos se eligen desde T64. G2 es control; se juzga en T64 (aj. 4).
- **L3:** G4 mide `armarNetlist` y entrar sin dibujar: hasta nítido incluiría G1, que admite 25 %. La netlist con y sin se compara entera en la misma corrida: si difiere, falla (aj. 3).

## 4. Tests
- Sin dibujos, las órdenes de cada mosaico y del caché, iguales a las de `4063111`, con el volcado en su lugar (aj. 1).
- Caché: lo que cabe sale de él; un texto de más de 512 px no lo llena ni lo vacía (aj. 2).
- Orden, recorte (afuera no, borde sí), 10 líneas, rayas, texto largo, colores por tema, `caja`, quieto = 0 cuadros.
- Netlist, ruteo y avisos iguales (T61 y escena G).
- Humo `t62-dibujos.mjs`: v2 con los 3 tipos, 1024×600, dos temas, Simular; capturas.

## 5. Medición PC (fijada antes)
- Exes A y B (`4063111`, worktree), `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B15, S1–S4, S6, S11a, S11b y F3: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. El resto, solo tope en A; B1 2.º, B4 2.º y B11 máx. informan.
- `simular-node`: S6n–W2 y X1–X4, misma regla.
- G: medianas de las calientes de A.
- Ningún proceso ajeno > 10 % de un núcleo. Si algo falla, se repite todo una vez y decide esa. Si G1 falla otra vez, freno.
- JS estable: aviso > +1,5 KB.

## 6. Pendiente
G en la netbook: C1.
