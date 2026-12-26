# Ideas para más adelante

Ideas anotadas por Bruno. No son tareas ni tienen plan: cuando una entra en una fase, se planea ahí (`docs/plan-...`). El orden de las fases está en `docs/arquitectura.md`, «Hoja de ruta por fases».

## Orden de la hoja de ruta
- **Orden vigente** (Bruno, 2026-12-26): 0.1.11 (publicada, 2026-12-26) → exportar PDF (fase 7), motor monofásico y fase 8 de distribución (fin del MVP) → IA dibuja en Bornera → Instrumentos y analógicos → Automatización industrial → Fluídica → ESP32 por USB.
- **Reemplazado el 2026-12-26.** Orden (Bruno, 2026-11-27): 6a (cerrada) → biblioteca 2 (cerrada, 2026-11-28) → 6b → temporizadores → Automatización industrial → instrumentos y analógicos. Desde el 2026-11-28 (Bruno), 6c va entre 6b y temporizadores (`docs/plan-fase6b.md`).
- **Reemplazado el 2026-12-26.** Orden (Bruno, 2026-11-28 y 2026-12-03): 6b (cerrada, C4 2026-12-03) → fase Interfaz → 6c → temporizadores → Fluídica → Automatización industrial → instrumentos y analógicos.
- **Suma** (Bruno, 2026-12-05): «Dibujo y documentación» va entre temporizadores y Fluídica.
- **6c** (Bruno, 2026-12-07): plan aprobado, `docs/plan-fase6c.md` (T48–T53, C1–C3); sale como `0.1.9` (D-6c-5 A). **Cerrada el 2026-12-14**; sigue la tarea P2 (abajo) y después temporizadores.
- **Temporizadores** (Bruno, 2026-12-15): plan aprobado, `docs/plan-fase-temporizadores.md` (T54–T60, C1–C3); sale como `0.1.10`. **Cerrada el 2026-12-17** (0.1.10 publicada); después, la tarea «Arreglo arranque» (abajo), **cerrada el 2026-12-19**. Sigue «Dibujo y documentación».
- **Dibujo y documentación** (Bruno, 2026-12-19): plan aprobado, `docs/plan-fase-dibujo.md` (T61–T69, C1–C3); sale como `0.1.11`. **Fase Dibujo y documentación cerrada, 0.1.11 publicada (2026-12-26); sigue exportar PDF (fase 7).**
- Las fases 7 (Exportación) y 8 (Distribución) van después de la 0.1.11, con el motor monofásico entre las dos: ahí termina el MVP (Bruno, 2026-12-26).
- Versiones (D12 de `docs/plan-fase6.md`, cambiada el 2026-11-27): `0.1.6` estable sale al cerrar 6a y 6b sale como `0.1.7`.

## Biblioteca 2 (cerrada, 2026-11-28)
- **Hecha:** T39, T40 y C1 (`docs/plan-biblioteca2.md`): 49 símbolos. Lo que quedó afuera va en las entradas de abajo y en 6b.

## Notas para la release 0.1.7
De la fila C1 de `docs/plan-biblioteca2.md`, tal como están:
- (a) «0.1.6 rechaza un .brn con G o T cableados; con los tipos de T40 se supone igual» (verificado en C1 de 6b, abajo)
- (b) «Arreglo: la copia de una vez podía colgarse sin fin (plazo de 1 s, 8ad3886); el bug está en la 0.1.6»

De `docs/plan-fase6b.md` (ajuste 5 de Bruno, 2026-11-28):
- (c) «con fases de fuentes distintas el motor puede girar; lo corrige la 6c» (resuelta en T49, 2026-12-07: abajo, en la limitación de T43)
- (d) «un .brn con el relé de fases, el de sobrecorriente o sus contactos cableados no abre en 0.1.6 ("no está en la biblioteca y tiene cables en sus bornes"); con solo símbolos de la 0.1.6 abre (el estado de Simular no va al .brn)» (verificado en C1 de 6b, abajo)

**Verificación de (d) y (a) (C1 de 6b, 2026-11-29):** `desempaquetar` + `deserializar` de `v0.1.6`, en un worktree temporal (test temporal, sin commit). `inversion-fases.brn`: no abre («el símbolo «rele.contacto_na» de «c3» no está en la biblioteca y tiene cables en sus bornes»; lo mismo para «rele.fases» de «c23»). `inversion-corto.brn` e `inversion-potencia.brn`: abren sin avisos. `biblioteca2.brn`: no abre (el mismo mensaje para transformador.monofasico, sensor.inductivo, sensor.presostato_nc, valvula.monoestable, fuente.continua y motor.continua): **(a) verificada**. Relé de sobrecorriente, sintético (F2 de `inversion-potencia` con `proteccion.sobrecorriente`): no abre, el mismo mensaje. Sin `.brn` real con él.

## Notas para la release 0.1.9
Lista única (C1 de la fase 6c, 2026-12-14): estas letras son las que valen; `docs/plan-fase6c.md` §5 las cita. De los 13 `.brn` del repo anteriores a C1, solo `biblioteca2` simula distinto que en 0.1.8.

- (a) Final conmutado (T53): «un .brn con el final conmutado cableado no abre en 0.1.8 ("no está en la biblioteca y tiene cables en sus bornes"); sin cables abre con "?"». Probado con el código de 0.1.8 (`7656c80`, C1) y con su `io/` (`src/core/io/finalConmutado-018.test.ts`); con la 0.1.8 instalada, verificado por Bruno (2026-12-14): cableado, «No se pudo abrir»; suelto, «Se abrió con avisos» y «?».
- (b) Sistemas y unión (T49): «cada fuente es un sistema aparte (la red es uno; cada G y cada trafo, otro): una carga entre dos fuentes distintas no enciende; antes encendía. Un cable entre dos fuentes ya no es corto: las une como referencia (un borne del secundario a N, por ejemplo); un segundo cable entre puntos distintos de las dos sí es corto». Un `.brn` con una carga entre fuentes o con dos fuentes unidas por un cable simula distinto que en 0.1.8.
- (c) Secundario y primario trifásico (T50): «el secundario de un trafo y la salida de la conmutada tienen tensión solo con su entrada conectada; la continua y la variable, siempre. El trafo trifásico pide las tres fases ("Falta de fase en T1") y su secundario sigue el sentido del primario». Un `.brn` con un trafo de primario suelto simula distinto que en 0.1.8.
- (d) AC/DC (T51): «el PNP y el motor de continua solo andan con continua: con alterna no encienden y avisan ("B1 es de continua: no anda con alterna"); un mono o variac alimentado desde una G deja de dar tensión». En `biblioteca2`, B1 en T1 no enciende y avisa.
- (e) Sensor alimentado (T52): «el sensor PNP conmuta solo alimentado: BN en el + y BU en el − de una fuente con tensión (de continua). Accionado sin alimentación queda abierto, con contorno a rayas, y avisa "B1 no conmuta: sin alimentación" (en alterna, el aviso de (d))». Revisada contra el código en C1. Un `.brn` con un PNP sin BU, al revés o en alterna simula distinto que en 0.1.8; en `biblioteca2`, el clic en B1 ya no enciende K1, Y1 ni M1.
- (f) Corrige la nota (c) de 0.1.7 (T49): «un motor o un relé de fases con fases de fuentes distintas ya no gira: avisa "Falta de fase"».

## Notas para la release 0.1.10
Lista única (C1 de la fase Temporizadores, 2026-12-16): estas letras son las que valen; `docs/plan-fase-temporizadores.md` §5 las cita.

- (a) Relés temporizadores (T55–T59): «relés temporizadores KT a la conexión y a la desconexión (bobina A1-A2 y contacto conmutado 15-16-18; el de desconexión, sin alimentación auxiliar). El tiempo se cambia en Propiedades, de 0,1 a 3600 s. En Simular, la cuenta regresiva se ve junto al KT, en segundos; Pausa la congela y Paso salta al vencimiento ("Paso 1: venció KT1"). Un .brn con KT o sus contactos cableados no abre en 0.1.9 ("no está en la biblioteca y tiene cables en sus bornes"); sin cables abre con "?"». Lo de 0.1.9, verificado con la instalada (Bruno, C1, paso d).
- (b) Falta de fase con retardo (T60): «un motor en falta de fase dispara a los 10 s la protección de su camino más cercana al motor (el térmico antes que el guardamotor) y avisa "F1 disparó: falta de fase en M1"; en 0.1.9 solo avisaba. Pausa congela la cuenta». Ningún `.brn` del repo simula distinto que en 0.1.9 (`--brn` contra `f22a8cb` en C1: los 14 iguales); uno con un motor en falta y un térmico o guardamotor en su camino, sí.

## Notas para la release 0.1.11
Lista única (C1 de la fase Dibujo y documentación, 2026-12-26): estas letras son las que valen.

- (a) Dibujar (T62–T66): líneas (L), rectángulos (E) y textos (T), debajo de los cables. Mayús, al trazar una línea, la deja horizontal, vertical o a 45°. Un texto lleva hasta 10 líneas y 200 caracteres, en 3 tamaños; doble clic para editarlo. Se eligen (un rectángulo, por el borde), se mueven, giran, copian y borran como los símbolos; una línea se estira por la punta y un rectángulo por la esquina. El trazo, continuo o a rayas, en Propiedades (T67, T68). En Simular no se eligen.
- (b) Marco y rótulo (T68): A4 o A3, horizontal o vertical, en Propiedades › Hoja, con «Centrar». El rótulo es fijo, abajo a la derecha, con los datos y «Hoja N de M» al día; lo que no entra se corta con «…». Avisa si lo dibujado no entra en el marco.
- (c) Datos (T67): sin nada elegido, Propiedades muestra título, autor, fecha, cliente, plano n.º, revisión y nombre de la hoja. Arreglo: la fecha de un documento nuevo es la local; antes, desde las 21 h salía la del día siguiente.
- (d) Tiempo del KT (T69): se ve junto a la bobina («5 s»), en segundos; mientras cuenta, en su lugar va la cuenta.
- (e) Ctrl+A y Editar › «Seleccionar todo» (T64).
- (f) Borrar una hoja que solo tiene cables o dibujos ahora pregunta (T64).
- (g) Límite de la grilla: un símbolo, un cable o un dibujo no puede quedar fuera de ±10 000; la operación se rechaza con un aviso. Antes se podía, y Guardar lo frenaba después (T63, `plan-limite-grilla.md`).
- (h) **Volver a la 0.1.10:** un archivo no abre en la 0.1.10 o anterior si tiene **dibujos, marco, cliente, número de plano o revisión** («No se pudo abrir»: «El archivo está hecho con una versión más nueva de Bornera (formato 2; esta lee hasta el 1)»). **Título, autor y fecha solos no lo cambian**, y sacando todo lo anterior vuelve a abrir. Al guardar por primera vez uno así, avisa: «Este archivo ya no abre en Bornera 0.1.10 o anterior». Con la 0.1.10 instalada: [x] Bruno, 2026-12-26 (con marco, cliente y número no abre; con título y autor solos, sí).
- (i) Los circuitos de antes abren y simulan igual. `--brn` contra `cd8d6b6`: [x] C1, 15 de 15 iguales.
- **Límites:** el tamaño del marco y del rótulo no sigue una norma leída (la interfaz no lo dice); sin cotas, círculos, plantillas de rótulo ni PDF.

## Ocios cortos de la copia por partes en WebView2
- **Qué:** en T40, en WebView2, las copias por partes tardaron unos 5 s cada una: los ratos de ocio eran cortos (de 0 a 7 ms, pantalla de 144 Hz). Averiguar la causa y si la copia por partes necesita un plazo propio (la de una vez ya tiene el de 1 s, `8ad3886`).
- **Cuándo:** antes de la `0.1.7` (Bruno, 2026-11-28).
- **Dato pendiente (H2 de T42, no se mide):** ¿pasa también con la pantalla a 60 Hz? No cambia el arreglo; se mide solo si vuelve a hacer falta (`docs/plan-T42.md`).
- **Dato pendiente (T42):** ~1 de cada 15 procesos de WebView2 casi no da ocio, causa desconocida (2 de 30: 89 de 103 pasos por timeout; arreglado con el timeout de 100 ms).

## Ruido del banco en B1 2.º y aperturas largas
- **Qué:** «Banco: B1 2.º varía más de 10 % con el mismo exe (AA del 28-nov), y hay aperturas de ~230 s en 2 de 3 corridas. Revisarlo antes de T47». El AA (`c516f44` contra `c516f44`) y las dos corridas de T41 están en `docs/bench.md` (T41).
- **Cuándo:** antes de T47 (Bruno, 2026-11-28); en T47 no se resolvió la causa: sigue aparte, sin fecha.
- **Dato (T47, 2026-11-29):** AA `7d2e7bd` contra sí mismo, todo «igual» (B1 2.º 57,7 → 55,4, rangos 53,7–69,9 | 53,6–59,0); la repetición del ABBA de T46 falló en otra fila (B5 2.º, máx. del paso). La fila que falla cambia entre corridas: ruido en los máximos (Bruno, `docs/bench.md`, T46).
- **Dato (T47, 2026-11-29; dato, no causa):** en la repetición del ABBA de T46 (`ac518eb` contra `7d2e7bd`), las cuatro aperturas de 64–67 s (la 1, 4, 9 y 12) salieron solo con el exe de `ac518eb`; las de `7d2e7bd`, 41–42 s. En el AA de `7d2e7bd` contra sí mismo, ninguna larga (40–42 s).

- **Pendiente del banco (C1 de la fase Interfaz, 2026-12-06; tarea aparte, no ahora):** «Probar: que A y B lleguen a B1–B16 con la misma carga previa y GC forzadas o marcadas (como `r11-tramos-node`)». En el ABBA contra 0.1.7, B1 2.º y B16 por gesto subieron solo en WebView2; Node y Chrome headless dan igual (`docs/bench.md`, C1). Causa supuesta, no probada: la carga previa de S9–S14 y la GC, no el código (como en I2 e I5c). Fuera de las notas de la 0.1.8. **Entra en 6c como T48** (D-6c-3 A, `docs/plan-fase6c.md`).
- **T48 cerrada (2026-12-07): causa supuesta con indicio (AA T48).** AA con el mismo exe (`f34b39b`). Sin igualar (M1), B1 2.º sube (50,9 → 59,2) y B16 no (9,1 → 9,0). Igualada (M2: fría común y GC forzada), todo igual (B1 2.º 54,3 → 52,9). Para B16 no hay indicio. Desde T48 el banco va igualado por defecto (`docs/bench.md`, T48). Queda abierto el ruido de B1 2.º en sí: con la carga igualada, el rango sigue en 46,8–62,0 en los dos exes.

## Cómo juzgar B15 con el banco igualado
- **Cerrada (tarea del banco, 2026-12-23, `docs/plan-banco.md`; medición en `docs/bench.md`):** G1–G9 van en «Probar la escena G», después de la última caliente; B15 la deciden las frías; las filas de 100 informan y `bench-abba.mjs` junta 8 corridas por árbol. Por qué las calientes de B15 caen en dos grupos sigue sin saberse.
- **Qué:** revisar cómo se juzga B15 máx. (encuadrar con F, 500) con el banco igualado: cae en dos grupos, cerca de 6 y de 9 ms, en los dos exes, y la mediana de 6 calientes salta de uno al otro. En C1 de la 6c no pasó (7,4 contra 6,1, tope 7,1): «ruido con dato». En T48, igualado, dio ~9 con el mismo exe en los dos lados; las frías siguen en ~6. Datos en `docs/bench.md` (C1 de la 6c y T48).
- **Causa conocida en T69 (2026-12-22): la carga previa de G9**, como B1 2.º en C1. Con G9 en A, B15 en caliente da 9,5 y 9,6 ms contra 6,4 y 6,3 de la base; el mismo T69 sin las filas G9 (diagnóstico) da 6,3 contra 6,5. En frío, antes de que corra G9, no sube. La escena de B15 no tiene ningún KT. Por qué G9 lleva al grupo alto no se investigó.
- **Propuesta (tarea del banco, fuera de T69):** que G9 no corra antes de B15: pasarla a un trozo o botón aparte, o a una apertura propia después de B15. Hasta entonces, B15 no sirve de control en un ABBA donde solo un exe trae G9.
- **En la misma tarea, las filas de 100 símbolos del banco:** las filas de 100 símbolos al 31 % cayeron en «ruido con dato» en T65b (Arrastre), T68 (Seleccionar) y T69 (Arrastre, Seleccionar, Mover 1 y Mover todo). Revisar si se miden con muy pocas vueltas o si conviene que solo informen. También cayeron ahí una de 500 en T65b (Seleccionar al 31 %) y una en T69 (Arrastrar 40 en contornos al 58 %).
- **Cuándo:** tarea del banco, antes de C1 de la fase Dibujo y documentación (Bruno, 2026-12-22).

## Cómo juzgar «chica» en el AA de CPU de la netbook
- **Qué:** las ventanas de «chica» (reposo, T59 y T60) caen en tres grupos, ≈ 0,3, 3,5 y 10 ms/s, según cuánto quede de la cola del arranque de WebView2, y la mediana puede caer en el hueco: en T59, corregida, el AA da 4,03 contra 2,01 (admitida 1,00) y no pasa; en C2 da 2,21 contra 1,57 y pasa. Ver si se espera más antes de medir, si se saca la primera ventana o si se juzga por proceso (`bornera` ≤ 0,1).
- **Cuándo:** antes de volver a medir reposo en la netbook. T59 no se repite (Bruno, 2026-12-23).

## S1: el dibujo del cuadro subió en la 6c
- **Qué:** en el ABBA de C1 de la 6c, S1 pasó por 0,06 ms (18,05 → 19,80, límite 19,86) y lo que sube es el dibujo del cuadro, 13,5 → 14,6 ms, con `src/render` igual; netlist e iniciar no suben. Investigar si viene de la biblioteca (54 símbolos, campos nuevos en las definiciones).
- **Causa:** sin investigar; puede ser ruido (los rangos se pisan: B 17,5–20,3, A 18,1–21,6). También cambió `src/editor/dibujoSimulacion.ts`.
- **Cuándo:** sin fecha (Bruno, 2026-12-14).

## S6n en C1 de Temporizadores: ruido con dato
- **Qué** (C1, 2026-12-16): en el ABBA de `simular-node` contra `f22a8cb`, la 1.ª corrida dio S6n A 6,57 contra B 5,42 (tope 6,42; +1,15 ms, los 3 procesos de A sobre los 3 de B). La suma de A − B de T55 a T60 era +1,23.
- **Desglose** (Bruno, B acotado; `bornera-exes/c1-temporizadores/desglose-s6n*.txt`): `entrarSimulacion` con la escena de S6, 3×15 ABBAAB, en partes (R2/R4, netlist, preparar, iteración, cerrar). A − B del total: −0,13 (sola), −0,53 (intercalada con Y, Z y W, B 6,51) y −0,07 (sin marcas). La netlist, la parte más grande, da 0,3 a 0,4 ms menos en A; R2/R4, −0,01 a +0,13. Causa no hallada; sin recorte barato.
- **Repetición** (una, autorizada por Bruno): pasan los 8; S6n A 6,30 contra B 6,97 (tope 7,97). El 3.º proceso de B, lento en todo (S6n 9,44, Y2 13,29). Queda como ruido con dato.
- **Corre aunque no haya KT ni motor en falta:** `validaciones.ts:329-340` y `:375` (`claseDe`, `conmutadosKT`, `r2Bobina`); `netlist.ts:546` (`ktDeCarga`); `motor.ts:564-570` (`kts`, `ktDe` en `preparar`), `:1834` y `:1859` (`vencenFalta` por motor); `motor.ts:1689-1704` (la vuelta por los motores en cada estado estable). Medido, menos de 0,15 ms en total.

## S8: un pico aislado en la netbook (C2 de la 6c)
- **Qué:** en la caliente 2, S8 dio un máx. de 71,8 ms (tope 50, admitido 55). Las otras dos, 32,4 y 32,0, y las frías, 33,0 / 34,3 / 34,2. Las medianas de 20 clics son iguales en las tres (28,3 / 28,7 / 29,4): un solo clic lento. Datos en `docs/bench.md` (C2 de la 6c).
- **Causa:** sin investigar. Uno aislado se informa; si vuelve a aparecer en otra medición, investigarlo.
- **Cuándo:** sin fecha (Bruno, 2026-12-14).

## P2 más lento en la netbook con la 0.1.7-alpha.1
- **Qué:** la app tarda más en abrir (P2): 1226 ms contra 851,8 de 6a (+44 %). Aperturas: 1226 / 1248 / 877. En la PC bajó a 137,6 (6a: 159,4). Datos en `docs/bench.md` (fase 6b, C3).
- **Causa:** sin investigar.
- **Cuándo:** después de la fase Interfaz (Bruno, 2026-12-03); en Interfaz, P2 de la netbook se mide al principio y al final, solo informa, para separar su efecto del de la 6b.
- **Estado (2026-12-06):** la fase Interfaz cerró (sale en 0.1.8). Queda la investigación de P2 en la netbook, como tarea aparte; fuera de las notas de la 0.1.8.
- **6c (2026-12-07, D-6c-4 A):** solo el diagnóstico, dentro de C2 de `docs/plan-fase6c.md`; el arreglo, si hace falta, es tarea propia.
- **Diagnóstico (2026-12-14, `docs/bench.md`):** 78 % de la diferencia con la PC está en «Página a JS bajado» (569 ms contra 52). No es el primer arranque, ni el perfil, ni el dibujo. Falta partir esa etapa por archivo; sospecha sin medir: los dos trozos grandes no se precargan.
- **Tarea P2 (Bruno, 2026-12-14; sigue a la 6c):** bajar el JS al abrir tarda ~11 veces más en la netbook que en la PC (569,2 contra 52,5 ms), cuando el resto escala ~3. Medirlo archivo por archivo antes de tocar nada. Sospechas, todas sin medir: la precarga (`nodes/2` y el núcleo no están en los `modulepreload`), la descompresión de los archivos que Tauri lleva dentro del exe, el disco y Defender (la 3c se salteó). Base: el `.msi` de la 0.1.9-alpha.1, en su borrador. Fuera de las notas de la 0.1.9. **Diagnóstico hecho (2026-12-15, `docs/netbook-p2.md`):** «repartido»; compresión, disco y Defender, descartados; el exceso está en la página hasta el HTML y en el hueco tras la 1.ª ola. Propuesta A/B allí; elige Bruno.
- **Tarea P2b (2026-12-15, `docs/netbook-p2b.md`):** «pocos núcleos» confirmado en la PC (2 núcleos: T1+T4 3,50×). Causa, en el límite de la regla: SvelteKit lee `sessionStorage` al cargar `start.js` y espera a que WebView2 abra su almacenamiento (49,5 % y 52 % de T1+T4 en la netbook); T1 espera al servicio de red de WebView2 (~42 %). E1 (precarga) y E2 (un solo JS) empeoran (+105 y +59 ms). Opciones A (sacar el almacenamiento DOM del arranque; antes medir E4) / B (que el HTML no espere a la red); elige Bruno, otra tarea.

## Regulador de continua
- **Qué:** el regulador de la lista original de la biblioteca 2 (fuentes y transformación); quedó afuera.
- **Cuándo:** sin fecha (`docs/plan-biblioteca2.md`, sección 0).

## Electroválvula 3/2 como símbolo aparte
- **Qué:** la EV de la biblioteca 2 es 5/2 sin vías numeradas (D-T40-5 A). La 3/2 va como símbolo propio, no como variante de la 5/2.
- **Cuándo:** sin fecha (T40, ajuste 4).

## Bobinas AC o DC
- **Qué:** bobinas AC o DC como en la realidad, más adelante (Bruno, 2026-12-07). En 6c, bobinas, lámparas, bocina, EV y la entrada de la conmutada aceptan las dos corrientes (`docs/plan-fase6c.md`, §2).
- **Cuándo:** sin fecha.

## Finales de carrera
- **Hoy:** NA, NC y conmutado (T53), accionados con clic.
- **Fases** (Bruno, 2026-12-04):
  - **6c:** símbolo conmutado, NA y NC en uno, accionado con clic. Es T53 de `docs/plan-fase6c.md`: común 11, NC 11-12 y NA 11-14 (D-6c-8 A). **Hecho en T53** (2026-12-10, `docs/plan-T53.md`): campo `conmutados` (D-T53-1 A). Dibujo en reposo y accionado: revisado por Bruno a mano en C1 (2026-12-14).
  - **Fluídica:** accionado por la posición del vástago del cilindro (ver «Fluídica»).
  - **Automatización industrial:** accionado por una máquina (carro, puerta, cinta).

## Herramientas: instrumentos en la paleta
- **Qué:** voltímetro, amperímetro, multímetro, vatímetro, frecuencímetro, osciloscopio y telurímetro, en un apartado «Herramientas» de la paleta, aparte de los componentes. Ver «Instrumentos y analógicos».
- **Cuándo:** en la fase de instrumentos (`docs/plan-biblioteca2.md`, sección 0).

## 6b: simular la potencia
Se suma a lo ya anotado en `docs/plan-fase6.md`, sección 6. **Plan aprobado** (2026-11-28): `docs/plan-fase6b.md`. Variador y arrancador pasan a Automatización; sistemas, secundario condicionado, AC/DC (sensor PNP en continua), sensor alimentado y motor de continua, a 6c (D-6b-17 A).
- **6c (plan aprobado 2026-12-07, `docs/plan-fase6c.md`):** sistemas en T49, secundario condicionado y primario trifásico en T50, AC/DC en T51 y sensor alimentado en T52. **Quedan afuera** (D-6c-1 A), acá y sin fecha: los pendientes de T44 (polo fundido), T45 (dos cortos) y T46 (relé de fases con N).
- El motor como carga muestra si gira y en qué sentido (secuencia U-V-W). **Hecho en T43** (2026-11-28).
- **Limitación conocida de T43, hasta la 6c (D-6b-12 A):** el sentido sale del orden natural de los nombres de fase de todas las fuentes juntas. Con fases de sistemas distintos (L1 de la red y la salida «T1.2V1» de un trafo, por ejemplo), el motor gira si las tres son distintas y el sentido puede no ser el real. No se arregla en 6b: lo corrigen los sistemas por fuente de la 6c (nota (c) de la release 0.1.7). **Resuelta en T49** (2026-12-07, `docs/plan-T49.md`): el motor y el relé de fases piden las tres fases de su propio sistema; L1 de la red con «T2.2V» y «T2.2W» da «Falta de fase». La secuencia según el primario: **hecha en T50** (2026-12-09, D-6c-7 A).
- Un clic en el térmico de potencia lo dispara (abre 95-96, cierra 97-98 y corta el mando), con rearme. **Hecho en T44** (2026-11-28), también con el clic en 95-96 o 97-98.
- Abrir y cerrar a mano las termomagnéticas y los diferenciales (todos los polos). **Hecho en T44**, con el guardamotor, el seccionador, los fusibles (un polo por clic) y el botón «T» del diferencial (`docs/plan-T44.md`).
- **Pendiente de T44 (ajuste 4 de Bruno):** dibujar el polo fundido del fusible (hoy el fundido se ve solo por el contorno y el aviso: el fusible no tiene dibujo abierto y el estado se dibuja por componente, no por polo).
- Un corto dispara la protección de aguas arriba que lo corta sola (TM, guardamotor, fusible por fases) y la simulación sigue. **Hecho en T45** (2026-11-28, `docs/plan-T45.md`).
- **Pendiente de T45 (D-T45-2 B, ajuste 1 de Bruno):** con dos cortos a la vez y uno sin protección que lo corte, disparar las que sí lo cortan y detenerse con el resto. Hoy se detiene sin disparar nada (D-T45-2 A).
- **Costo del disparo en escenas grandes (T45, antes de T47):** como las redes con el mismo potencial se unen, en la escena de S6 las 95 barras L1–L3 son una red y el grupo en corto tiene 191 candidatas a distancia 0: el disparo cuesta un recálculo por cada una (~9,5 ms de mediana en Node, contra 0,08 ms de un clic sin corto). Un filtro exacto (puentes del grafo, Tarjan: descarta de una pasada las que solo desconectan un tramo sin fuente) lo bajaría a unas pocas. Pesa para S8 (T47). **Decisión de Bruno (2026-11-28, sobre T45):** en T47 se mide S8 primero; el filtro se hace solo si S8 no pasa. **T47 (2026-11-29): S8 pasa** (WebView2, mediana de las calientes 9,8 ms, máx. 11,5, tope 16,7; 191 candidatas): el filtro **no se hace**; queda acá, sin fecha, por si una escena más grande o la netbook (C3: S8 ≤ 50 ms) lo piden.
- Relé de control de fases y relé de sobrecorriente. **Hecho en T46** (2026-11-28, `docs/plan-T46.md`): el de fases, al instante, por falta y secuencia; el de sobrecorriente, a mano como el térmico. Los dos con NA 11-14 y NC 11-12 por la etiqueta.
- **Pendiente de T46:** el relé de fases con N (falta de neutro, asimetría) y el 51 que se dispara solo por corriente (el motor no mide corriente; con temporizadores, el retardo).
- Variador y arrancador como símbolo.
- **Sistemas y secundario condicionado (biblioteca 2, D-B2 y D-B9 B):** hoy la salida de una G o de un trafo es una fuente propia siempre activa, y una carga entre L+ de una G (o un secundario) y el N de la red enciende: no hay aislamiento entre fuentes. En 6b, cada fuente con su sistema y la salida condicionada a la entrada; también el primario trifásico como carga (D-B11). **Sistemas por fuente, hechos en T49** (2026-12-07): aislamiento, unión por un cable y corto con el segundo. Salida condicionada y primario trifásico: **hechos en T50** (2026-12-09, `docs/plan-T50.md`).
- ~~**El sensor conmuta solo alimentado** (sección 3 de `docs/plan-biblioteca2.md`)~~: hecho en T52 (`docs/plan-T52.md`), modo 6 del motor.
- **Texto del sensor en Pausa** (T52, Bruno 2026-12-09, sin fecha): la barra dice «Paso 1: cayó B1» / «Espera B1 (entra)» también para el PNP, con el texto de bobinas y relés de fases. Para un sensor quedaría mejor «B1 abre / cierra» o «B1 conmuta».
- **Sensor PNP en continua:** un sensor PNP real es de continua; hoy funciona con alterna porque el motor no distingue AC de DC (Bruno, 2026-11-28).

## Fase interfaz
- **Animación al disparar** (Bruno, 2026-11-28, T45): que el disparo de una protección (por un clic o por un corto) se note con una animación corta, sin dejar un bucle de dibujo (CLAUDE.md: redibujar solo ante cambios).
- **Contorno de lo disparado distinto del de «oscila»** (Bruno, 2026-11-28, T45): hoy la protección disparada o fundida y las bobinas que oscilan llevan el mismo contorno en `--conflicto` (en el tema oscuro, magenta). Darle a lo disparado un color o un trazo propio.
- **Orden aprobado** (Bruno, 2026-12-03): 1) barra de íconos y botones de simular (play, pausa, paso); 2) panel de Propiedades; 3) varias hojas a la vez (pestañas; formato de archivo y redes entre hojas). Los puntos naranjas de los bornes quedan como están.
- **Cuándo:** después de 6b, antes de 6c.
- **Configuración** (Bruno, 2026-12-16, sin fecha): opción para quitar la descripción paramétrica de las bobinas en el lienzo; quedan textos muy largos y molestos. Es la lista de referencias cruzadas de T18 bajo cada bobina, una fila por contacto: «NA 1-2, 3-4, 5-6 (10, 11)», «NC/NA 15-16-18 (2: 10, 11)» (la arma `textoFilaDesde`, `src/core/model/referencias.ts:203`; la dibuja `src/render/simbolo.ts`).

## Temporizadores (fase propia)
- **Qué:** temporizadores en la simulación. El motor de simulación necesita un reloj (`docs/plan-fase6.md` §8: el motor no lee reloj; antes se citaba «D3-A», que es otra decisión).
- **Plan aprobado** (Bruno, 2026-12-15): `docs/plan-fase-temporizadores.md` (T54–T60, C1–C3; D-TM-1 a D-TM-6 A, 6 ajustes); sale como `0.1.10`. **Cerrada; 0.1.10 publicada (2026-12-17).**
- **Tamaño de la fase:** el JS estable suma ≈ +19 KB (19 410 B del build, T54–T60, `docs/bench.md` C1); aceptado por Bruno en C3 (2026-12-17).
- **Fuera de la fase** (ajuste 6, Bruno 2026-12-15, sin fecha): KT a la desconexión con alimentación auxiliar y contacto de mando. En la fase, el de desconexión es solo A1-A2, sin alimentación auxiliar.
- **Suma (Bruno, 2026-11-28):** disparo por falta de fase con retardo. En 6b el guardamotor y el térmico no se disparan solos por falta de fase (necesitan corriente y tiempo). **Hecho en T60** (2026-12-16, `docs/plan-T60.md`): 10 s fijos; dispara el térmico, guardamotor o 51 más cercano al motor.
- **Cuándo:** después de 6c (desde el 2026-11-28; antes, después de 6b).
- **Suma (Bruno, 2026-12-10, T53):** contactos conmutados movidos por bobina (15-16-18): ampliar `conmutados` (en T53, uno solo y solo en contactos a mano). **Hecho en T55** (2026-12-15, `docs/plan-T55.md`): el 15-16-18 del KT.
- **Fuera de T55, sin fecha:** contacto conmutado instantáneo 11-12-14 movido por bobina (de K o del KT), el segundo conmutado 25-26-28 del KT y el temporizador multifunción.
- **Para T57** (T56, 2026-12-15, `docs/plan-T56.md`): el motor ya avanza el reloj (`avanzar`, `proximo`, Paso al vencimiento). Un salto grande cuesta un recálculo por vencimiento: volver de 1 h de suspensión con un intermitente de 0,1 s serían 36 000. Conviene que la app limite el salto. `vencidos` (los KT que vencieron en la operación) sirve para la barra. **Hecho en T57** (`docs/plan-T57.md`): los atrasados vencen en orden con tope de 50 ms de trabajo por turno; la barra dice «Paso N: venció KT1».
- **Ítems de desarrollo a un trozo aparte** (Bruno, 2026-12-15, T56): los ítems de desarrollo (escena X de «Medir reposo (R12)», 242 B) a un trozo aparte del JS estable.
- **Cuenta de la falta junto al motor** (Bruno, 2026-12-16, D-T60-2 B descartada en T60): mostrar los 10 s de la falta de fase junto al motor, como la del KT (T59: `posicionCuenta`, el mismo refresco de 1 Hz). En T60 solo va el aviso fijo «Falta de fase en M1: dispara en 10 s» (D-T60-2 A).
- **Fuera de T60, sin fecha:** el tiempo de la falta editable (hoy 10 s fijos), el 51 por corriente y el relé de fases con N (pendientes de T46), y que el trafo trifásico en falta dispare (hoy solo avisa).

## Arreglo arranque (cerrada, 2026-12-19, opción C)
- **Qué** (Bruno, 2026-12-15): arreglar la causa de P2b (`docs/netbook-p2b.md`): la página espera a que WebView2 abra el almacenamiento (`sessionStorage` de SvelteKit; después, `localStorage` de la app) y, en T1, al servicio de red. Opciones A / B / C allí.
- **Primer paso:** medir E4 = E3 + `localStorage` en memoria (solo para medir) en la netbook, con la regla de P2b: sirve si baja **página a configuración** ≥ 87 ms contra E0 (medianas, 3 bloques de ida y vuelta, `p2b-netbook.ps1`).
- **Cuándo:** después de Temporizadores. Hecha entre el 2026-12-17 y el 2026-12-19.
- **Cerrada con la opción C, solo documentar** (Bruno, 2026-12-19, `docs/netbook-arranque.md`). E4 no sirve: página a configuración baja 111 ms, pero P2 solo 62 (99 y 49 con la mediana del script; mismo veredicto), porque WebView2 arranca su almacenamiento igual. Defender: sin efecto visible, poco firme (los 2 reinicios con exclusión difieren 157 ms, más que el umbral). La 1.ª apertura lenta no se repitió.
- **Quedan anotadas, sin medir:**
  - **B:** que el HTML no espere al servicio de red de WebView2 (T1, lo más grande que queda en P2).
  - **D:** postergar el arranque del almacenamiento desde WebView2 o Tauri (¿se puede?).
  - **~0,9 s antes de que exista la página (Rust + WebView2)**, de ~1,6 s de lanzar a nítido en la netbook: falta separar qué parte es de cada uno. Ni A1, ni B ni D los tocan.
- **Para el próximo C2, los 2223,8 ms sin explicar:** correr `p2-arranque.ps1 -Caso reinicio` justo después de instalar la alpha **nueva** (versión distinta de la instalada). El 2026-12-19 se reinstaló el mismo `.msi`. Tampoco se repitió el **encendido**: en C2 Windows venía de apagado y acá fueron reinicios; conviene medir los dos por separado.
- **Cerrada (2026-12-23, `docs/plan-banco.md`): arreglada y recalculada.** P2, P2b, E4 y C2 no cambian; el AA de «chica» de T59 en la netbook no pasa (nota en `docs/bench.md`). Falta el texto de la PC del C2 de la 6c. La misma cuenta está en `tests/bench/webview2.mjs` (`mediana`) y `src/ui/diagnostico.ts` (`mediana`, la usan las filas S y G): no se tocaron, porque cambiarían valores ya juzgados.
- **Tarea de banco, mediana con n par:** `Mediana` de `p2-arranque.ps1` (la usa `arranque-netbook.ps1`) toma el valor central de arriba en vez de promediar los dos del medio. Arreglarla y recalcular P2b, que usó la misma función con 6 + 6 aperturas; revisar también P2 y los C2. No se tocó al cerrar.
- **Suma (C2 de Temporizadores, 2026-12-17, `docs/bench.md`):** P2 en la netbook con la 0.1.10-alpha.1: la 1.ª apertura, justo después de instalar y de encender Windows, dio **2223,8 ms** (las otras, 782,5 y 628,2); causa sin medir. Defender también va acá (D-C2T-2 B): no se midió con la 0.1.10-alpha.1 (estaba activo).
- **Medido (C2 de Dibujo, 2026-12-26):** 1.ª apertura con versión nueva y Windows encendido hacía 10 min, **1403,3 ms** (las seguidas, 1216,4): la versión nueva sola no repitió los 2223,8. Queda sin medir «Windows recién encendido».

## Dibujo y documentación (fase propia)
- **Qué** (Bruno, 2026-12-05): elementos de dibujo en la hoja: líneas, rectángulos, texto libre, rótulo o cajetín (ver «Rótulo o cajetín del plano») y quizás cotas.
- **No son eléctricos:** no tienen bornes, no unen redes ni entran en la netlist ni en la simulación.
- **Formato:** cambia el `.brn` (elementos nuevos en la hoja); se planea la versión del formato y qué hace una versión vieja al abrirlo.
- **Cuándo:** después de Temporizadores y antes de Fluídica.
- **Suma (Bruno, 2026-12-16, T58, D-T58-3 A):** mostrar el tiempo junto al KT en el lienzo («5 s»). En T58 el tiempo se ve y se cambia solo en Propiedades. Entra en la fase (T69). **Hecho (T69, 2026-12-22)**, `docs/plan-T69.md`.
- **Plan aprobado** (Bruno, 2026-12-19): `docs/plan-fase-dibujo.md` (T61–T69, C1–C3; D-DD-1 a 6, 8 y 9 en A, D-DD-7 en C, 6 ajustes); sale como `0.1.11`. **Cerrada; 0.1.11 publicada (2026-12-26).**
- **Fuera de la fase, sin fecha** (Bruno, 2026-12-19):
  - Cotas (D-DD-1 B): piden flechas y un texto atado a la medida.
  - Círculos y arcos (D-DD-1 C).
  - Plantillas de rótulo editables (D-DD-2 C).
  - Zonas del marco (columnas 1, 2, 3… y filas A, B, C…) y, con ellas, la ubicación de las referencias cruzadas por columna y fila en lugar de coordenadas (`textoUbicacion`; `arquitectura.md` lo prevé para cuando haya marco).
  - El PDF «con rótulo y marco» sigue en la fase 7 (Exportación).
- **Pendiente de T61 (Bruno, 2026-12-19):** `tests/circuitos/avisos-fase5.brn` es texto plano con un salto de línea final, que se pierde al volver a guardarlo (ya pasaba en 0.1.10). No se arregla en T61: «byte a byte» es contra lo que escribe `a8af81e`, no contra el archivo del disco.
- **Queda abierto al cerrar la fase (C3, 2026-12-26), sin fecha:**
  - Tirador al 31 % con el touchpad de la netbook (4,7 px): 4 de 5. Informa; agrandar la zona de agarre, solo si molesta.
  - Las medidas del marco y del rótulo son supuestas: leer ISO 5457 y 7200 antes de decir que siguen una norma; a más tardar, con el PDF (fase 7).
  - «Exportar sin comprimir» no avisa que la copia no abre en la 0.1.10 o anterior; Guardar y la pregunta de cambios sin guardar, sí.
  - El marco no sigue a lo dibujado: solo avisa que algo no entra al elegirlo o al apretar «Centrar».
- **Publicada la 0.1.11 (2026-12-26), el formato 2 queda fijo:** sus archivos de prueba (`tests/circuitos/formato-v2/`) no se regeneran y tienen que seguir abriendo. Un dato nuevo en el `.brn` pide el formato 3.

## IA dibuja en Bornera (fase propia)
- **Qué** (Bruno, 2026-12-26): un servidor MCP local para que cualquier usuario use la IA que ya paga (Codex, ChatGPT de escritorio, Claude, Gemini CLI). La IA da los componentes y las conexiones; Bornera ubica, cablea, valida, simula y guarda el `.brn`.
- **Etapas propuestas, sin aprobar:** 1) motor de lista a circuito, con 10 pedidos de prueba; 2) MCP instalable sin tener Node; 3) ver el dibujo en vivo.
- **Lo más difícil:** ubicar los símbolos prolijos.
- **Cuándo:** después de la fase 8 (fin del MVP) y antes de Instrumentos y analógicos.

## Fluídica (fase propia)
- **Qué** (Bruno, 2026-12-03): neumática y electroneumática. Tubos como dominio aparte de los cables (aire sí o no por vía). Símbolos ISO 1219: cilindro de simple y doble efecto, válvulas 3/2 y 5/2, fuente de aire, escape, regulador. El vástago tarda en moverse, así que necesita el reloj de Temporizadores. Acople con lo que ya existe: la bobina de la EV mueve la válvula y el vástago acciona el final de carrera (ver «Finales de carrera»).
- **Etiquetado en grupo** (Bruno, 2026-12-04): al poner un cilindro y sus finales de carrera, acción rápida para etiquetarlos juntos (1A, 1S1 adentro, 1S2 afuera, 1V1; estilo ISO 1219). Requiere saber qué final pertenece a qué cilindro y en qué posición.
- **Más adelante:** hidráulica con caudal y presión reales.
- **Cuándo:** después de Automatización industrial y antes del ESP32 (Bruno, 2026-12-26).

## Automatización industrial
- **Qué:** PLC, módulos DI/DO, ciclo de scan y ladder; las rampas del variador y del arrancador.
- **Cuándo:** después de Instrumentos y analógicos y antes de Fluídica (Bruno, 2026-12-26). Ver las dos entradas de PLC, más abajo.

## Instrumentos y analógicos
- **Instrumentos:** voltímetro, amperímetro, multímetro, vatímetro, frecuencímetro y osciloscopio. Necesitan un motor de simulación con valores.
- **Paso intermedio posible:** un «voltímetro lógico» que muestre la tensión nominal de la red.
- **Analógicos:** AI/AO, PT100, termopar, presión, humedad y encoder.
- **Cuándo:** después de «IA dibuja en Bornera» y antes de Automatización industrial (Bruno, 2026-12-26).

## Rótulo o cajetín del plano
- **Qué:** el cuadro de datos del plano dibujado en la hoja, con título, autor, fecha, revisión y hoja.
- **Relación:** la fase 7 (Exportación) ya pide el PDF «con rótulo y marco». El `.brn` ya guarda título, autor y fecha.
- **Cuándo:** en la fase «Dibujo y documentación» (Bruno, 2026-12-05); a más tardar, con la fase 7. **Hecho** (2026-12-22): datos en Propiedades (T67) y marco con rótulo fijo (T68), `docs/plan-fase-dibujo.md`. Falta el PDF (fase 7).

## PLC genérico como símbolo
- **Qué:** un PLC como componente de la hoja, con sus bornes de entradas y salidas, que se dibuja y se cablea como cualquier símbolo. Sin programa ni simulación.
- **Cuándo:** después de la fase 4.

## PLC simulado con ladder básico (fase propia)
- **Qué:** programar el PLC en escalera y simularlo junto con el circuito. Contactos NA y NC, bobina, set/reset, temporizador TON, contador y ciclo de scan.
- **Cuándo:** una fase propia después de la fase 5 (simulación de mando). Lo eligió Bruno el 2026-11-16. Desde el 2026-11-27 es parte de «Automatización industrial»; su lugar, en «Orden de la hoja de ruta».
- **Relación:** `docs/arquitectura.md` lo tiene en «Después del MVP» («a largo plazo, PLC en escalera»). La hoja de ruta se actualiza cuando se planee la fase.

## Abaratar `ReferenciasHoja.reflejar` al borrar y deshacer
- **Qué:** en *Borrar y deshacer uno con cables al 31 %* (escena con cables de 2000), `referencias.reflejar` suma unos 0,34 ms a cada paso. Es el 87 % de lo que sube el paso contra `v0.1.3`: de 0,5 a 0,8 ms de mediana en el banco.
- **Relación:** salió del desglose del cierre de la fase 3b, etapa 3 (`docs/bench.md`). El paso se informa y no juzga: lo que juzga es el por gesto, que sube por los contornos de aviso.
- **Cuándo:** sin fecha. Si en la netbook un paso de borrar o deshacer se nota, antes.

## Optimizar B10 (Rehacer con referencias) para la netbook
- **Qué:** B10 da 118–139 ms en la netbook, ×6,2 contra la PC (C4, fase 4). Es informativa, no juzga. Va junto con la entrada de arriba: las dos son el costo de `referencias.reflejar`.
- **Cuándo:** sin fecha; antes si en la fase 5 se nota al rehacer.

## Recortar el cuadro a la zona que cambia (`capas.ts`)
- **Qué** (Bruno, 2026-12-16, T59): recortar el cuadro a la zona que cambia. Hoy cada cuadro recompone todo: ~4,4 ms en la PC, así que a 10 Hz son +44 ms/s (R12 de T59, casi todo en el proceso GPU y el renderer). Por eso la cuenta del KT quedó en segundos (D-T59-3 B).
- **Cuándo:** hace falta antes de las animaciones (neumática, décimas del KT).

## `tests/bench/correr.mjs` espera 10 min si Vite falla
- **Qué:** cuando Vite falla al transformar la página del banco, `correr.mjs` espera el límite de 10 min en vez de cortar con el primer error. En un worktree nuevo hace falta `npx svelte-kit sync` antes de medir (T27).
- **Cuándo:** tarea chica, sin fecha.

## `problemasTrazado` no marca el punto de T existente
- **Qué:** un tramo nuevo que pasa por el punto de una T que ya está (su extremo sobre otro cable) no lo marca ahí; la T, vista desde ella, sí («cruce»). El par sale igual en otro punto, encimado con la T o con su anfitrión, así que W lo rechaza igual y la previa de pegar marca el par; falta solo la marca en ese punto.
- **Relación:** apareció en `codosBanco` (2026-11-22), en el pegado al azar de `tests/portapapeles-banco.test.ts` con la escena nueva. El control de pegar tiene la excepción `cruceEnTExistente` (`src/core/model/prueba-portapapeles.ts`) y `trazado.test.ts` un `it.fails` que se pone rojo cuando se arregle: entonces se saca la excepción.
- **Cuándo:** tarea aparte, con su ABBA (toca W, la previa de pegar y R11 en vivo).

## Un símbolo o cable puede salir de ±10 000
- **Qué:** un símbolo o cable puede salir de ±10 000 y el archivo guardado no abre. Hoy Guardar lo frena antes de escribir: revisa el texto con el lector (D22-B) y muestra el problema, así que no queda un archivo roto, pero tampoco se puede guardar hasta volverlo a meter.
- **Dato (plan de T63, 2026-12-19):** un pulsador en x = 9999 movido 50 queda en 10 049; `Mover` lo acepta y `deserializar` lo rechaza. Los dibujos ya se rechazan en el comando (D-T63-2 A); falta lo mismo para componentes y cables (mover, girar, espejar, colocar, cablear y pegar).
- **Cerrada (2026-12-23)**, `docs/plan-limite-grilla.md`: los comandos rechazan la operación entera. Un archivo de antes con un borne afuera sigue abriendo.
- **Aviso acortado (Bruno, 2026-12-23):** «No se puede borrar: un cable quedaría fuera de la grilla. Elegí también el cable.» Para Cortar, igual con «No se puede cortar: ». Entra entero a 1024 px; lo cuida el humo `limite-grilla`.

## Recortar el JS estable (fase Dibujo y documentación)
- **Qué:** con T66 (+10,1 KB), T67 (+5,0 KB) y T68 (+6,9 KB) la fase va en ≈ +52 KB de JS estable. Ver qué se puede achicar o pasar a un trozo aparte.
- **De dónde salen los 10 149 bytes de T66** (mapas de fuente, contra `82681e8`): `editor.ts` 4149 (el borrador, confirmar y revertir, la previa, el doble clic) · `CampoTexto.svelte` 1858, más parte de los 1428 de código que genera Svelte sin archivo asignado · `herramientas/texto.ts` 1492 · el resto, 1222: barra 249, punteros 219, Propiedades 209, ícono 200, ventana 181, lienzo 123, menú y atajos 63.
- **De dónde salen los 6852 de T68** (mapas de fuente, contra `93949b2`; pasó los 5,5 KB aceptados): `escenaEditable.ts` 1538 (el rótulo en caché y qué no entra en el marco) · `core/model/plano.ts` 1293 (medidas, centrado y comando) · `render/rotulo.ts` 1180 (celdas y recorte) · `editor.ts` 544 · código de Svelte sin archivo 476 · `FichaDocumento.svelte` 443 · `ficha.ts` 379 · `resaltado.ts` 232 · el resto, unos 760. Lo que más se fue de lo estimado es medir lo que ocupa de verdad cada cosa, para que el aviso no salga por lo que está al costado del rótulo (aj. 2).
- **Cerrada (2026-12-23, `docs/plan-recorte-js.md`):** lo que más pesaba no era de la fase, sino «Probar», importado fijo por la ventana. Con el banco, va en un trozo que baja al usarlo: JS estable 708 306 → 659 900 bytes. La fase queda en +3978 contra `a8af81e`.
- **Antes de un push, correr los tests en una copia limpia** (worktree sin `.svelte-kit/output` ni `build`): GitHub arranca de cero, y `tests/arranque.test.ts` pasaba solo con un build previo (2026-12-26, `docs/plan-C2-dibujo.md`).
- **En la netbook no se ve mejora de P2** (C2, 2026-12-26): 711,7 ms con el recorte y 697,2 sin él (`docs/bench.md`).

## «Prueba automática» y «Medir la copia» a un trozo aparte
- **Qué:** la opción B de `docs/plan-recorte-js.md`: sacar también del JS estable «Prueba automática» y «Medir la copia (F1)» (`diagnostico.ts`, `diagnosticoArrastre.ts`, `medicionTope.ts`, `medicionReconectar.ts`, `medirCopia.ts`), ≈ 18 KB más (supuesto).
- **Ojo:** toca `Lienzo.svelte`, que las corre en el lienzo real, y `motor()` lo usa también «Copias».
- **Cuándo:** sin fecha (Bruno, 2026-12-22).

## «Probar la escena G» sola da valores que no valen
- **Qué:** sin la fría y la caliente antes, en la misma apertura, cada cuadro sale mucho más caro (G1 en la netbook, 370 contra 147 ms) y el texto igual dice «no pasa». Opciones: que caliente sola, o que avise en el encabezado (`docs/bench.md`, C2 de Dibujo).
- **Cuándo:** sin fecha; antes del próximo C2 que mida G.

## S12 en T68
- **Cerrada sin medir (Bruno, 2026-12-23, `docs/plan-S12.md`):** sin evidencia de regresión: la vuelta típica y las frías dan igual; la frecuencia de los picos queda sin probar. La tanda 2 de T68 (B 13,2 · A 16,8, límite 14,5) queda como «no pasa, ruido con dato».
- **Resuelto en C1 (D1 A y D2 A, Bruno, 2026-12-26, `docs/plan-C1-dibujo.md`):** contra la base, S12 va con la mediana de las 5 vueltas de cada corrida; en la PC, 2 aperturas de prueba y decide la 2.ª.

## Quitar el paso vacío cuando nada cambia, para todo
- **Qué:** quitar el paso vacío cuando nada cambia, para todo. Girar un texto solo, espejar un rectángulo solo o un cable libre vertical deja la hoja igual y suma un paso de deshacer que no hace nada.
- **De dónde sale:** D-T63-3 B (Bruno, 2026-12-19): en T63 los dibujos quedan como hoy los cables, para cambiarlo de una vez en todos.
- **Cuándo:** sin fecha.

## Ícono propio de la app
- **Qué:** un ícono propio para Bornera (el instalador y la ventana).
- **Cuándo:** tarea aparte, sin fecha (pedido de Bruno, 2026-11-20).

## Seguimiento de las frías B1 y B3
- **Qué:** B1 frío queda fuera del rango en todas las mediciones de la fase 4. B3 máx. frío vuelve en la netbook (21,7 ms en C4). Informan; no juzgan (regla de las frías de C4).
- **Cuándo:** se vuelve a mirar en las mediciones de la fase 5.

## Hoja 2 de la inversión: aclarar el paso 7
- **Qué:** en el paso 7 de la hoja 2 (`docs/netbook-fase3b.md`), la primera selección tomó la N (el neutro) en vez de lo que se quería. Aclarar ese paso.
- **Cuándo:** si se vuelve a usar la hoja 2. La checklist más simple, el banco con `willReadFrequently`, el factor real de la netbook y `0.1.4` encima de la alpha pasaron a `docs/plan-fase4.md` (T20, D6 y cierre).

## ESP32 o hardware real por USB
- **Qué:** conectar un ESP32 u otro hardware por USB para leer entradas y mover salidas reales desde la simulación.
- **Cuándo:** al final, después de Fluídica (Bruno, 2026-12-26).

## Menú de configuración de la app
- **Qué:** un menú de configuración de la app (no del `.brn`): prender o apagar el etiquetado, y elegir los prefijos y el número inicial.
- **Cuándo:** después de la fase 5 (Bruno, 2026-11-17).

## El banco limpia sus copias viejas al arrancar
- **Qué:** las copias `medicion-…` (de «Medir la copia» y F1) que quedan en la base `bornera` del webview cuando una medición se corta (cuelgue, cierre a la fuerza) no se borran nunca. La recuperación ya las ignora, pero ocupan lugar. Que la app, al arrancar, borre las `medicion-…` viejas (registro y trozos), sin tocar las copias de recuperación.
- **Cuándo:** sin fecha (Bruno, 2026-11-27, en la tarea aparte del cuelgue de la copia de una vez).

## Corto en un secundario: disparar la protección del primario (D-T50-2 A)
- **Qué:** en la realidad, un corto en el secundario de un trafo con tensión hace disparar la protección del primario. Desde T50 se detiene como corto sin protección (salvo una del lado del secundario, que dispara por T45). La conmutada no: limita la corriente. Hacerlo es extender el disparo de T45 a través del trafo (candidatas y distancia), y eso toca S8.
- **Cuándo:** sin fecha (Bruno, 2026-12-09, D-T50-2 A en `docs/plan-T50.md`).

## Corriente con una unión fase-fase (contra de D-T51-1 A)
- **Qué:** la corriente que le llega a una carga sale de las fases de sus bornes, y un grupo con dos fases unidas toma la menor. Ejemplo: G1 (continua) con L+ unido a L1 por un cable o un pulsador. El grupo de L1 toma «G1.L+» (va antes que «L1»): un PNP entre L1 y N enciende como con continua, y T1 con la entrada en L1-N se apaga con «T1 es de alterna: no anda con continua». En la realidad entre L1 y N sigue habiendo alterna (y entre L+ y M de G1, continua). Arreglo posible: que el grupo lleve todas sus corrientes (mixta) o la del camino de la unión.
- **Cuándo:** sin fecha (Bruno, 2026-12-09; test «límite» en `src/core/sim/corriente.test.ts`). Con M de G1 a N (unión por los neutros) da bien.
- **Pendiente de simulación (Bruno, 2026-12-15):** salió como limitación conocida en la 0.1.9 («Continua unida a una fase de la red»): el + de una continua unido a una fase puede apagar lo que es de alterna. Se arregla en la simulación (grupo mixto o la corriente del camino de la unión), con su test «límite» dado vuelta.

## Simular: protecciones cerradas en la base de las salidas condicionadas
- **Qué:** en T50, Z2 de `simular-node` no pasó (+5,8 ms en 201 cálculos, ≈ 29 µs por cálculo con 400 T; la cola es lineal, ~72 ns por encolado): el trafo detrás de una Q no entra en la base de `preparar`, que solo enciende las entradas por cables, y cada cálculo vuelve a encender los 400 por la cola. Optimización posible (opción A de T50): armar la base por cables y por los polos de las protecciones cerradas, una base por estado de protecciones (se rehace con un clic o un disparo). Un trafo detrás de un KM o de un pulsador seguiría por la cola.
- **Cuándo:** si hace falta (Bruno, 2026-12-09: Z2 queda como causa conocida, opción C; `docs/bench.md`, T50).
