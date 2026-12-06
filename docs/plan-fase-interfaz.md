# Plan fase Interfaz

**Aprobado por Bruno el 2026-12-03:** A en D4 a D15, salvo **D5 B**, y 6 ajustes (§5). Base `6732720` (el código de la 0.1.7). Sale en 0.1.8.

## 0. Decidido por Bruno
- **D1 A:** Play resuelve hasta estable. En Pausa los clics se aplican y las bobinas esperan. Paso avanza una iteración y muestra qué cambió. Detener vuelve a Editar.
- **D2 A:** Propiedades muestra más; el `.brn` no cambia.
- **D3 B:** hojas en pestañas; misma etiqueta = misma red; una sola simulación.
- **Fuera:** flechas de continuación, PLC, puntos naranjas de los bornes.

## 1. Qué hay hoy (leído en el código)
- **Motor: se puede ir de a un paso sin duplicar.** Cada vuelta del bucle de `resolver` (`motor.ts`) cambia **una** bobina (o relé de fases): la de etiqueta menor. Se saca la vuelta a una función: Play la repite y Paso la llama una vez. Entre pasos se guardan 5 datos (`visitados`, `cambios`, `hechos`, `anteriores`, `cambiada`); sin ellos no hay avisos de carrera ni de oscilación. No hacen falta alternativas.
- **`hojas[0]`:** 39 usos fuera de los tests. En la app, uno (un diagnóstico de `Lienzo.svelte`); el resto, bancos y circuitos de prueba. El Editor ya recibe la hoja (siempre 0).
- **Ya es de todo el documento:** ids, contadores, guardar, copia de recuperación. Copiar y pegar ya pasa entre Editores.
- **Todavía es por hoja:** netlist, R1–R11, referencias, numeración y renombrar bobina. `Cambio` no dice qué hoja tocó, y el historial nace dentro del Editor.
- **En Simular el clic no selecciona:** solo acciona (D8).
- **La 0.1.7 estable no muestra el menú de medición.** Afecta a I0 y a los ABBA (D4).

**Formato: alcanza con la versión 1.** `hojas` ya es una lista con nombre. No se guardan la hoja activa ni la vista.

**Un archivo de varias hojas en la 0.1.7:** abre, avisa «solo se ve la primera» y al guardar conserva todas (hay test). Problemas: simula solo la primera (un contacto con su bobina en otra hoja queda en reposo, con aviso R2), puede repetir etiquetas de otra hoja y, al renombrar una bobina, no cambia sus contactos de otra hoja. Va en las notas de la 0.1.8.

**Cambio visible:** un archivo con K1 (bobina) en dos hojas hoy simula; con D3 no entra (R4) hasta cambiar una.

## 2. Tareas
Una por sesión. Todas menos I0: humo `iN-*.mjs`, `npm test`, check y ABBA contra el commit anterior. **SIM** = toca `sim/`: además, los circuitos de referencia. I1 va en dos (motor y barra).

| Tarea | Qué toca | Riesgo | Tests y humo | Filas nuevas |
|---|---|---|---|---|
| I0 (Bruno) **hecha** | P2 en la netbook, 3 aperturas, exe de D4: son las de la C3 de la 6b con `v0.1.7-alpha.1`, **1226,2 / 1247,9 / 876,6** (mediana 1226,2; `docs/bench.md`). No se repite | variación entre aperturas | — | P2 informa |
| I1a **SIM** (xhigh) **cerrada el 2026-12-03** (`plan-I1a.md`) | `motor.ts` y `simulacion.ts`: pausa y paso, sin botones. Versión `0.1.8-alpha.1`, sin tag. ABBA: no pasó en la 1.ª (B11 máx.), pasó en la repetición; S7 y S8 no suben | cambiar un resultado; S8 está al 88 % de su tope en la netbook | circuitos al azar: dar pasos hasta que nada cambie termina igual que Play (estado y avisos); carrera, oscila, corto | — |
| I1b (alto) **cerrada el 2026-12-03** (`plan-I1b.md`) | Barra por grupos, Play / Pausa / Paso / Detener, texto de qué cambió, «Probar la fase Interfaz» y `--interfaz`. ABBA: no pasó en la 1.ª (B2 1.º), se sacó una comparación en Editar y pasó en la repetición; S9 3,2 / 3,4 | que no entre a 1024 | humo: 4 botones, teclas, `oscilante.brn` paso a paso | S9 |
| I2 (alto) **cerrada el 2026-12-04** (`plan-I2.md`) | Contorno de lo disparado (violeta, trazo lleno, capa dinámica) y parpadeo de 6 redibujos con un solo reloj; S10 en «Probar la fase Interfaz». ABBA: no pasó en 3 tandas, cada vez en otra fila y en frío igual; causa supuesta: ruido de la PC (criterio de T46); S10 1,6 / 1,7 | dejar un bucle de dibujo | 0 cuadros al terminar; cancelar al salir; «oscila» igual que hoy | S10 |
| I3 (alto) **cerrada el 2026-12-04** (`plan-I3.md`) | Propiedades: contactos de la bobina («Sin contactos asociados»), estado en Simular en solo lectura (calculado con el panel desplegado, una vez por cuadro), clic en Simular que acciona y selecciona, Parámetros oculta. ABBA: pasa a la primera | panel largo a 600 px | estado de bobina, contacto, protección, motor; humo: en Simular no se edita | ninguna (S4) |
| I4a (xhigh) **cerrada el 2026-12-04** (`plan-I4a.md`) | Pestañas, historial único, Comandos de hoja (agregar, renombrar, borrar, reordenar), `Cambio` con hoja, numeración por documento, sin el aviso viejo. Hasta I4b se simula la hoja activa («Simulando solo la hoja N»). ABBA: no pasó en la 1.ª (B5 2.º y B6 máx.), pasó en la repetición; S11a 52,8 y S11b 24,9; memoria D13 ×1,03 | deshacer en una hoja que no se ve; memoria | comandos al azar en 3 hojas, con deshacer y rehacer; `formato-v1` abre sin ese aviso; humo: cortar y recuperar con 3 hojas | S11 |
| I4b **SIM** (xhigh) **cerrada el 2026-12-04** (`plan-I4b.md`). I4b1: unión por nombre, avisos por documento, sesión única; ABBA: ninguna tanda pasa completa, ruido según Bruno; S12 13,5. I4b2: referencias entre hojas «(2: 10, 11)», Propiedades del contacto con su bobina, renombrar entre hojas, humo `i4b-redes`; ABBA: ninguna tanda pasa completa (B11, luego S12 no regresión), diagnóstico en Node: ruido; S12 14,8 | Netlist de todas las hojas, R2, R4, R5 y R10 por documento, renombrar y referencias entre hojas, sesión única; `compararRedes` con varias hojas | redes mal unidas; costo al editar (B10) | `inversion-potencia` partido en 2 hojas = mismas redes y mismos estados que en 1; con 1 hoja, netlist idéntica; humo: pulsar en la 1 y ver la 2 | S12 |
| I5a (alto) **cerrada el 2026-12-05** (`plan-I5a.md`) | Panel Componentes: carpetas Fuentes, Protección, Maniobra, Cargas, Sensores y Otros (tabla en el core), buscador (nombre, sinónimo, etiqueta), filtro Todos / Mando / Potencia, plegado recordado, canvas solo de carpetas abiertas. ABBA: no pasó en la 1.ª (B5 2.º), pasó en la repetición: ruido supuesto; P1 0,6 / 0,6 | humos que buscan la paleta vieja | humo `i5a-componentes`; ayudante en `cdp.mjs` | ninguna (P1) |
| I5b1 (alto) **cerrada el 2026-12-05** (`plan-I5b.md`, D-1 a D-6 A) | Menú superior en la app (Archivo, Editar, Ver, Insertar, Proyecto, Simulación; F10, Alt, Alt+letra) y barra de íconos por grupos (Lucide 20 px, trazo 1,5), sin Exportar PDF. Lienzo a 1024×600: 512 → 494. ABBA: no pasó en la 1.ª (B5 2.º), pasó en la repetición: ruido supuesto; P2 146,3 / 145,0 | P2 con el menú | humo `i5b1-menu-barra`; i1b y t14b ajustados | ninguna |
| I5b2 (alto) **cerrada el 2026-12-05** (`plan-I5b.md` §16–§18) | Reglas en mm (marcas cada 2,5 mm o más, espaciado mínimo 6 px; ocultables desde Ver › Reglas, recordado), barra de estado (X/Y en mm, cuadrícula 2,5 mm, ajuste, zoom) en un solo cuadro con las reglas, tema oscuro siempre con colores de la maqueta (claro por opción interna) y Cable fuera del panel. Lienzo a 1024×600: 494 → 478. ABBA: pasa a la primera; P2 146,7 / B 142,6; S13 0,1 ms, S14 1 por cuadro | costo de reglas por pan/zoom | humo `i5b2-reglas-estado`; 6 humos de tema por la opción interna; t08, t13, t14a, t40 con la cámara corrida | S13 y S14 |
| I5c (alto) **cerrada el 2026-12-05** (`plan-I5c.md`, D-1 a D-6) | IBM Plex Sans 400/600 empaquetada (npm `@ibm/plex-sans@2.0.0`, woff2 Latin1 + Greek sin modificar, 61 KB, OFL), `font-display: fallback` y precarga; sin Mono (cifras tabulares); lienzo sigue en Arial; piso 11 px y reglas 10 px; buscador sin recorte («Q…»). ABBA: 3 tandas, la 2.ª no pasa B1 2.º (ruido supuesto), 1.ª y 3.ª pasan; P2 A − B −2,6 / −7,6 / −4,4 | P2 con la letra | humo `i5c-tipografia`; `tests/fuentes.test.ts` | ninguna (P2) |
| I5d1 (alto) **cerrada el 2026-12-05** (`plan-I5d.md`, D-1 a D-8) | Herramientas › Configuración… y Ctrl+, (`bornera.config` en localStorage, versión 1, campo por campo, migra tema y reglas): tema, letra Plex / sistema, tamaño 100 / 110 / 125 % (`--letra`), cuadrícula y reglas visibles, paso 2,5 / 5 / 10 mm, ajuste, parpadeo, copia de recuperación 10 s / 60 s, 30 s / 2 min, 60 s / 5 min, modo liviano (pisa sin borrar). ABBA: no pasó en la 1.ª (B8 máx., S11b no regresión), pasó en la repetición: ruido supuesto; P2 139,5 / B 139,4; config 0,7 ms; liviano sin ahorro medible en la PC | letra 125 % a 1024×600 | humo `i5d1-configuracion`; `configuracion.test.ts`, `paso.test.ts` | ninguna |
| I5d2 (xhigh, core) **cerrada el 2026-12-05** (`plan-I5d.md`) | Etiquetado automático desactivable (vacías salvo fuentes, aviso R3) y «renumerar todo» (por hoja, x, y; desde 1 sin huecos; diálogo propio con cuántas cambian; un deshacer). Pendiente D-9 (Pulsador NC desde 0) | etiquetas repetidas o huecos | al azar con 3 hojas; humo `i5d2-etiquetado` | — |
| C1 (alto) **cerrada el 2026-12-06** (`plan-C1.md` §8) | ABBA final contra 0.1.7, netbook (filas nuevas, S6–S8, P2 final), docs. Pendiente de I2: en la netbook, con «Efectos de animación» apagado en Windows, que lo disparado no parpadee. Pendiente de I4b: S12 con el tope de la netbook (300 ms) y el +0,45 ms de la netlist en el desglose de S12 (WebView2, sin causa en Node) | — | humo completo a 1024×600 | todas |
| Cierre **2026-12-06** | **Fase Interfaz cerrada, sale en 0.1.8.** README al día, versión 0.1.8 (WiX 0.1.8.0); tag y publicación aparte, con autorización. Pendientes en `ideas.md`: B1 2.º y B16 en WebView2, P2 de la netbook | — | `npm test`, check, `cargo test` y humo completo | — |

**I5d1 cerrada (2026-12-05). Sigue I5d2 (etiquetado y renumerar) en sesión nueva.**

**C1 cerrada (2026-12-06):** netbook, memoria con 4 GB, ABBA contra 0.1.7 y humo; detalle en `docs/plan-C1.md` §8 y en `bench.md`. Sigue: docs de cierre de la fase y release 0.1.8 (con autorización).

**Fase Interfaz cerrada (2026-12-06), sale en 0.1.8.** El tag y la publicación, aparte, con autorización.

## 3. Medición (topes fijados antes de medir)
**Regla vigente** (`plan-fase6b.md` §3), con `--base-fase6b`. P2 en la PC: A ≤ B + máx(1 ms, 10 %); en la netbook informa.

**Filas nuevas,** juzgadas como S6: la mediana de las calientes ≤ tope; el máx. ≤ tope + máx(1 ms, 10 %) aparte; un pico aislado se repite una vez. La no regresión se juzga desde el ABBA siguiente. Si una no pasa: frenar y avisar.

| Fila | Qué | PC | Netbook | De dónde sale |
|---|---|---|---|---|
| S9 | Un Paso en la cadena de 100, con dibujo: cuadro / gesto | 6,0 / 18,2 | 33 / 100 | S4 |
| S10 | Animación de un disparo en la escena de S6: cada cuadro; 0 cuadros después de 1 s | 6,0 | 33 | S4 |
| S11a | Primera visita a una hoja de 2000 + cables, hasta nítido | 181,8 | 1000 | 1000 / K2 |
| S11b | Volver a esa hoja, hasta nítido | 54,5 | 300 | S1 |
| S12 | Entrar a Simular: escena de S6 en 4 hojas de 500 | 54,5 | 300 | S6 |

**D13:** además de la memoria de JavaScript, se mide la memoria privada del proceso de WebView2 (mediana de 3 aperturas, PC); la regla del +50 % vale para las dos.

**Memoria (I4a, ajuste 3):** se compara una hoja de 2000 + cables con esa misma escena partida en 4 hojas de 500, las 4 visitadas. Memoria de JavaScript tras liberar lo que no se usa, mediana de 3 aperturas, PC. Si con 4 hojas es **más de 50 %** mayor: **frenar y avisar** (D13 se vuelve a decidir).

**S7 y S8 (I1a, ajuste 4):** si en el ABBA de la PC alguna da «sube», se miden en la netbook **antes de I1b**: S7 ≤ 5 / 16 (máx. 6 / 17,6) y S8 ≤ 50 (máx. 55).

## 4. Decisiones

| # | Pregunta | A | B |
|---|---|---|---|
| D4 | ¿Con qué exe se mide la base (I0 y ABBA)? | `v0.1.7-alpha.1`: mismo código, cambia solo la versión. Pro: ya está. Contra: no es el publicado | Compilar la 0.1.7 con menú. Pro: su número. Contra: tampoco lo es |
| D5 (**B**) | Pulsador en Pausa | El clic lo deja apretado; otro lo suelta. Pro: permite dar Paso. Contra: distinto de Play | Como hoy (mantener o Mayús+clic). Pro: igual. Contra: al soltar se pierde |
| D6 | Corto en Pausa | La protección dispara en el mismo clic o paso. Pro: simple. Contra: no se ve el instante del corto | El disparo es otro Paso. Pro: se ve. Contra: un estado nuevo en el motor |
| D7 | Oscila yendo por Paso | Se detiene al repetirse el estado, como Play. Pro: ya se vio un ciclo. Contra: no sigue | Avisa y deja seguir. Pro: se mira más. Contra: dos conductas |
| D8 | Ver Propiedades en Simular | Clic izquierdo acciona y además selecciona. Pro: un solo gesto. Contra: el panel cambia al pulsar | Clic derecho selecciona. Pro: no mezcla. Contra: escondido |
| D9 | ¿Se puede entrar ya en Pausa? | Sí, con Pausa desde Editar. Pro: se ve el arranque. Contra: un camino más | No, solo después de Play. Pro: simple. Contra: ese arranque no se ve |
| D10 | Grupos de la barra | Fijos; lo que no se usa queda gris. Pro: nada se mueve. Contra: ocupa lugar | Se ocultan según el modo. Pro: más limpia. Contra: los botones saltan |
| D11 | Teclas | F5 Play/Detener, F6 Pausa, F8 Paso. Pro: rápido. Contra: dos teclas más | Solo botones y F5. Pro: simple. Contra: lento |
| D12 | Lo disparado | Color propio y trazo lleno; parpadea 3 veces en 0,6 s (6 redibujos). Pro: se ve en grises. Contra: un color más | Mismo color, trazo lleno, un destello. Pro: menos colores. Contra: se nota menos |
| D13 | Editores de hoja | Uno por hoja visitada, historial compartido. Pro: volver es rápido. Contra: más memoria | Uno solo que se rearma. Pro: menos memoria. Contra: cada cambio cuesta como abrir |
| D14 | Deshacer algo de otra hoja | Salta a esa hoja. Pro: se ve qué cambió. Contra: cambia la vista | Se queda. Pro: no se mueve. Contra: cambios invisibles |
| D15 | Hoja en las referencias | Número: `NA 13-14 (2: 10, 11)`, solo si está en otra hoja. Pro: corto. Contra: reordenar lo cambia | Nombre. Pro: claro. Contra: largo, se pisa con lo de al lado |

Se da por hecho: no se borra la última hoja; borrar una se deshace, sin preguntar (cambiado en I4a: con componentes pregunta, con diálogo propio, `plan-I4a.md`); el nombre no puede quedar vacío; el contador de avisos es de la hoja a la vista y «No se puede simular» nombra la hoja.

## 5. Ajustes de Bruno
1. **D5 B, confirmado:** Mayús+clic deja apretado el pulsador hasta otro clic (hay test y humo). En Pausa, igual. Con el botón mantenido, F8 da el Paso.
2. **D8:** en Simular, el clic selecciona pero **no abre** Propiedades si está plegado (I3).
3. **D13:** límite de memoria, §3.
4. **I1a:** S7 y S8 en la netbook, §3.
5. **D11, confirmado:** en WebView2 158 (PC, exe 0.1.7, teclas reales) F6 y F8 llegan a la app, no recargan y el foco no se mueve. En la netbook (157) se mira en C1.
6. **D12:** el color de lo disparado se ve bien en el tema claro y en el oscuro (humo en I2). No puede ser verde: es el de «espera el Paso» (`--sim-espera`, I1b).
