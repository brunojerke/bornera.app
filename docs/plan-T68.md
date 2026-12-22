# T68: marco, rótulo y resaltado a rayas

**Aprobado (2026-12-22)** con L1–L3, D1–D3 en A y 8 ajustes (§7). Base `93949b2`.

## 1. Verificado
- `Hoja.plano` (`documento.ts:87`): `a4`/`a3`, orientación y esquina entera en ±10 000 (`dibujos.ts:235`; la opuesta no se revisa). Nada lo crea ni lo dibuja.
- Datos: `Meta` y `Hoja.nombre`; hoy cambiar `Meta` no redibuja (`documentoAbierto.ts:243`).
- Rayas: el lienzo sí cambia al instante; lo tapa el resaltado, continuo y 3 veces más grueso (`resaltado.ts:93`). `resalte` no pasa el trazo.
- El marco del banco G queda fuera de la vista de G1.
- **Supuesto:** medidas ISO.

## 2. Lecturas (frenan)
- **L1:** 297 mm son 118,8 u. Margen izquierdo 8 u, los demás 4 u, y ese lado 4,8 (12 mm): marco entero. No se dibuja el borde del papel.
- **L2:** «centrado» es en la zona libre sobre el rótulo; al cambiar tamaño u orientación, otra vez. Si lo dibujado es más alto que esa zona, va al costado del rótulo si entra, o centrado en el marco entero.
- **L3:** una hoja con solo marco se borra sin preguntar; deshacer la trae.

## 3. Qué se hace
- `CambiarPlano`: poner, cambiar, centrar y quitar; un paso, igual no da paso. Deshacer desde otra hoja va a la suya.
- `render/rotulo.ts`, bajo los cables, color `--dibujo`. Rótulo 72 × 16 u, letra 1,4 y nombres 1 («chico»; se arma como los dibujos): Título / Cliente, Fecha, Hoja N de M / Autor, Plano n.º / Nombre, Revisión.
- **Recorte:** `medirTexto` de `render/textos.ts` (`measureText`); lo que no entra termina en «…», sin partir un emoji. Se mide una vez por texto. Propiedades lo muestra entero.
- **N de M:** al dibujar, desde el documento.
- **Se rehace** solo la caja del rótulo de la hoja a la vista (dato, nombre, hojas); las otras, al verse. Sin marco, nada.
- No entra en `dibujos`: ruteo, avisos, etiquetas, Renumerar y netlist no lo ven. Encuadrar, sí.
- **Resaltado:** mismas rayas y lados que el dibujo, acortadas para que quede el hueco; también al arrastrar y estirar.
- Simular: se ve; control deshabilitado.

## 4. Decisiones
- **D1** A lista en Propiedades › Hoja (sin marco, A4/A3 × 2): junto a los datos; alarga el panel / B menú: no lo alarga; escondido. **A.**
- **D2** No entra: A se pone y avisa / B se rechaza: nada afuera, pero traba. **A.**
- **D3** Ratón: A no se elige ni mueve, con botón «Centrar»: sin toques accidentales / B se arrastra: libre; estorba y suma JS. **A.**

## 5. Tests
Los del pedido (10); título de 300 letras y de «W»; cada caso de N de M; rayas del resaltado iguales a las del dibujo. Humo `t68-marco.mjs`.

## 6. Medición (antes de medir)
- ABBA contra `93949b2`, igualado, 3 bloques, J-A: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. `bench` y `simular-node`, igual.
- G en A: el marco se corre para que el rótulo caiga en la vista. G1 con − sin ≤ máx(1 ms, 25 %) y ≤ 54,5; G2–G4, plan de fase.
- **G8, nueva:** cuadro con los 500 elegidos, con rayas − todo continuo ≤ 1 ms.
- R12: 0 y 0. Si algo falla, se repite todo una vez y decide esa. Netbook: C1.
- JS: estimo +4 a +5,5 KB; **pasa el aviso**. Se achica con la ficha de T67 y `anotarLado`.

## 7. Ajustes de Bruno
1. Panel: lista y «Centrar» en una sola fila. Humo a 1024×600, dos temas: los 7 campos y esa fila se ven o se alcanzan desplazando, sin cortes.
2. El aviso de D2 sale solo si algo queda de verdad fuera del marco o pisa la caja del rótulo; lo que entra al costado, no. Test de los tres casos.
3. Hoja vacía: la zona libre queda centrada en el origen (0, 0). Esquina redondeada a entero y en ±10 000: el archivo siempre abre. «Centrar» sin cambio, sin paso.
4. Hojas 1 y 2 visitadas: agregar, mover, borrar o cambiar el título, y al volver a la otra el rótulo está al día; también con deshacer y rehacer.
5. El recorte se mide a un tamaño de letra fijo: el mismo texto con cualquier zoom. Test al 31, 100 y 400 %.
6. Fecha ISO: dd/mm/aaaa; otra, tal cual y con recorte. Campo vacío: solo su nombre.
7. Con la figura elegida, continuo → rayas → continuo cambia el resaltado en el cuadro siguiente, sin ratón. Humo al 31 y 100 %: elegida se distingue de no elegida.
8. Poner el marco: v2, con el aviso de T64. Quitarlo, sin dibujos ni datos nuevos: v1 byte a byte.

Medición: en G1, «sin» es sin dibujos y sin marco; el costo del marco solo se informa aparte. B1 2.º, B4 2.º y B11 máx. solo informan. JS: hasta +5,5 KB; si pasa, qué lo sumó, a `ideas.md`.

## 8. Cierre (2026-12-22)
- **Hecho:** §3, L1–L3, D1–D3 en A y los 8 ajustes. Tests nuevos en `plano`, `rotulo`, `marco`, `dibujosEditor` y `archivo`; humo `t68-marco.mjs` 38/38.
- **Panel (aj. 1):** para que entre el nombre en la fila, la lista dice «A4 horiz.» y «A4 vert.», y ahí «Marco» va más angosto. También entra con la letra al 125 %.
- **Expectativas cambiadas:** el resaltado de un rectángulo a rayas son 50 tramos y no 4 (`dibujosEditor.test.ts`); la lista de G suma G8 (`i1b`); `t62` y `t64` sacan el marco del archivo de prueba, porque encuadrar lo incluye y a ese zoom los textos se ocultan.
- **Medición PC** (`docs/bench.md`; decide la 2.ª): pasan el ABBA en WebView2, `simular-node`, G1 (25,6 / 22,6) y G8 (1,4 / 1,1). En el banco, **«Seleccionar al 31 %, 100» no pasa, ruido con dato** (Bruno): 9,15 contra 9,67 en la 1.ª y 9,77 contra 9,12 ms en la 2.ª; la base contra sí misma va de 8,5 a 11,2. Con 500 (11,95 y 11,95; límites 13,51 y 13,59) y 2000 (12,85 y 12,85; 14,12 y 14,17), pasa.
- **G2 y G3 (con / sin, corridas 1 y 2):** G2a, b y c, 0,01 / 0,01 ms en las dos; G3a 27,4 / 27,2 y 30,9 / 30,3; G3b 49,2 / 49,1 y 51,7 / 52,1. Pasan.
- **S12:** +3,6 ms sobre la base en la 2.ª (en la 1.ª, igual), causa sin encontrar. Pasa por tope; va a `docs/ideas.md`.
- **R12 con marco:** 0 y 0, en el humo (Edge headless), no en WebView2.
- **JS estable:** +6852 bytes; pasa los 5,5 KB, aceptado por Bruno. Reparto en `docs/ideas.md`.
- **Pendiente:** medir S12 sola, antes de C1; en C1, la netbook y R12 con marco en WebView2.
