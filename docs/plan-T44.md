# Plan T44 — Protecciones a mano y térmico

**Aprobado por Bruno el 2026-11-28** con la opción 1 para el guardamotor y 6 ajustes (incluidos). Base `31a5949`. De `plan-fase6b.md` (fila T44; D-6b-8 a D-6b-11 A, ajustes 1 a 3 de la fase).

## 1. Qué responde al clic en Simular (ajuste 1)
| Tipo | Clase | Clic |
|---|---|---|
| `proteccion.termomagnetica_unipolar`, `_bipolar`, `_tripolar`, `_tetrapolar` | maniobra | abre y cierra |
| `maniobra.seccionador` | maniobra | abre y cierra |
| `proteccion.diferencial_bipolar`, `_tripolar`, `_tetrapolar` | diferencial | palanca: abre y cierra (disparado: rearma y cierra); botón «T»: dispara (D-6b-9) |
| `proteccion.guardamotor` | guardamotor | como el diferencial: el bloque de disparo (escalón e «I>») dispara; el resto abre y cierra (opción 1) |
| `proteccion.fusible`, `proteccion.fusible_tripolar` | fusible | funde el polo tocado; otro clic lo repone (D-6b-8) |
| `proteccion.termico` y sus contactos `termico.contacto_nc` (95-96) y `termico.contacto_na` (97-98) por la etiqueta | térmico | cualquier parte dispara; otro clic rearma (ajuste 2) |

## 2. Diseño
- **Estado solo en `Simulacion`:** `protecciones` (id → abierta | disparada; sin entrada, cerrada) y `fundidos` (id → polos). No va al `.brn`, al historial ni a la netlist; al entrar, todo cerrado (D-6b-11); al salir se descarta. Detenida, no responde (como los pulsadores).
- **Netlist:** suma solo lo fijo: `protecciones` (id, etiqueta, clase, sus polos y, en el térmico, sus contactos por la etiqueta).
- **Motor:** el modo 3 lee un `Uint8Array` por polo (1: abierto); 95-96 y 97-98 con su F pasan a modo 4 y siguen al térmico disparado. Los polos del térmico no se abren: corta el mando. El guardamotor no se dispara por falta de fase (solo el aviso de T43).
- **Zonas:** `aLocal` (inversa de `transformarPunto`) lleva el clic a coordenadas del símbolo; `zonaDisparo` (rect local) en la definición: el «T» nuevo del diferencial (cuadro 0,6 entre IΔ y el toroide, dentro de la caja de hoy) y el bloque del guardamotor. Polo: el de eje más cerca en x local. Solo si el id no es pulsable; en Editar no se llama. **Ajuste 6:** si el T no entra sin agrandar la caja o sin quedar a ≥ 0,1 de los textos, se frena y se consulta.
- **Recálculo completo**, como pulsar (M3-A), desde las bobinas de ahora.

## 3. Lo que se ve
- Abierta: dibujo abierto. Disparada o fundido: dibujo abierto + contorno a rayas en `--conflicto` + aviso (D-6b-10). Fusible y térmico no tienen dibujo abierto (T36): solo contorno.
- Avisos (abrir y cerrar no avisan; cada disparo sí): «F2 disparó (sobrecarga)» (térmico), «Q2 disparó (sobrecarga)» (guardamotor), «Q1 disparó (prueba)» (diferencial), «F1 fundido en L2» (potencial del borne de arriba del polo; si no, el de abajo; sin ninguno, «F1 fundido en 3-4»). Sin etiqueta: «Relé térmico sin etiqueta disparó (sobrecarga)», «Guardamotor…», «Diferencial…», «Fusible sin etiqueta fundido en L2».
- **Ajuste 3:** al rearmar o reponer se borra el aviso de Simular que siga en la barra.
- **Ajuste 4:** dibujar el polo fundido queda fuera (pendiente en `ideas.md`).

## 4. Tests
1. `aLocal` inversa de `transformarPunto` y zonas en las 8 orientaciones: polos del fusible 3P, T y palanca del diferencial, bloque del guardamotor.
2. Cada estado y paso por clase; detenida no responde.
3. Térmico disparado: sus polos conducen, 95-96 no, 97-98 sí, K cae; clic en el F, en 95-96 y en 97-98 (ajuste 2).
4. Guardamotor disparado: polos abiertos, M quieto sin aviso; cerrado con falta de fase: solo el aviso de T43.
5. Textos exactos; al rearmar o reponer se borra el aviso (ajuste 3).
6. Pulsadores, Mayús y enclavados igual; en Editar el clic selecciona.
7. `.brn` guardado en Simular con todo disparado: mismos bytes; historial igual; salir y entrar: todo cerrado.
8. `rotulos.test` con el T; `formato-v1/` y `npm run circuito` iguales.
- Humo `t44-protecciones.mjs` (1024×600).

## 5. Banco (fijado antes de medir)
- ABBA `probar-webview2.mjs --exe=T44,31a5949 --fase6 --base-fase6`, condiciones de banco de la PC, regla vigente (`plan-fase6b.md` §3). Lo corre Claude.
- **Repetición:** si fallan solo B1 2.º o B4 2.º, se repite una vez el ABBA completo y vale la repetición. Si falla otra fila, o vuelve a fallar en la repetición, no pasa y se frena. La regla no se cambia después de medir.
- **Ajuste 5:** una medición, sin tope, del clic en un Q en la escena de S6 (mediana y máximo de 20, sin dibujo), en `docs/bench.md`. S7 queda para T47. Estimación: 0,2–0,5 ms.

## 6. Cierre (2026-11-28)
- `npm test` (3056), `npm run check`, `cargo test` y `npm run humo` (1301 de 1301, con `t44-protecciones.mjs`): pasan. Lento y azar al día: la simulación lenta suma protecciones con su propia cuenta, y el lote al azar de T44 (semilla 44) mezcla clics en protecciones y en 95-96/97-98 con pulsar y soltar; los otros cinco lotes, igual.
- **Expectativas cambiadas, por el alcance aprobado:** `t36-mando.mjs` decía «un clic en Q1 o en F2 no hace nada» (D18-A); ahora comprueba que Q1 se abre (K2 sigue) y F2 se dispara (K2 cae), y que otro clic los cierra y rearma. La no regresión de T40 (dibujo del diferencial 2P y 4P) compara sin el botón «T» (`sinBotonT`): la instantánea de `5aeec6a` no se regenera.
- **Ajuste 6:** el «T» entra en la caja de hoy (a 0,2 del borde del cuerpo; la etiqueta queda afuera, a 0,5 o más), separado 0,1 o más del bloque IΔ y del toroide; caja de dibujo sin cambios. No hizo falta frenar.
- Contorno: el color `--conflicto` del tema (el de lo que oscila; en el oscuro se ve magenta).
- **ABBA contra `31a5949`: pasa a la primera** (S6 18,1 contra 18,6; P1 0,6). Clic en un Q en la escena de S6, sin dibujo: mediana 0,15–0,16 ms, máx. 0,29–0,66. Detalle en `docs/bench.md`.
- Pendiente en `ideas.md` (ajuste 4): dibujar el polo fundido.
- `plan-fase6b.md`: «Sigue T45». Sin push, tag ni publicar.
