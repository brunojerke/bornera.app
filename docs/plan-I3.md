# Plan I3 — Propiedades: contactos de la bobina, estado en Simular, secciones

**Aprobado por Bruno el 2026-12-04:** D-I3-1 A y D-I3-2 A, y 4 ajustes (§7). App base `600a211` (código de I2, `225b8e4`). D2 A, D8 A, ajuste 2 de la fase. No toca `sim/`, el `.brn` ni la versión (`0.1.8-alpha.1`, sin tag).

## 1. Qué cambia
- **Contactos de la bobina:** el panel de una bobina de contactor lista sus contactos seguidores (auxiliares NA y NC, principales), uno por línea: clase, bornes y posición, `NA 13-14 · (10, 11)`. Son las mismas filas que se dibujan bajo la bobina (T18). Sin contactos: «Sin contactos asociados». Sin etiqueta: tampoco tiene (T18), igual texto. La hoja todavía no: llega con D15 en I4b.
- **Estado en Simular, solo lectura:** con un único componente seleccionado y el panel desplegado, una sección Estado: bobina con o sin tensión (y si espera el Paso, en Pausa), cada polo de un contacto cerrado o abierto, protección cerrada, abierta o disparada (y polos fundidos), motor quieto o girando con su sentido, carga encendida o apagada, válvula en reposo o accionada, relé de fases con o sin las fases bien. Un componente sin estado propio (una fuente): «Sin estado en la simulación». Uno sin cables sí tiene (cada borne suelto es una red propia: una lámpara suelta, apagada).
- **Clic en Simular (D8 A):** acciona como hoy y además selecciona el componente que tocó, sea clicable o no. Clic en vacío deselecciona (D-I3-2 A). No hay rectángulo ni Ctrl+clic. Con el panel plegado, no se abre (ajuste 2 de la fase).
- **Secciones:** General (lo de hoy), Contactos, Estado y Parámetros. Parámetros queda oculta (D-I3-1 A): un lugar en el componente para la 6c, sin datos ni lógica.

## 2. Qué toca
| Archivo | Cambio |
|---|---|
| `src/editor/referenciasHoja.ts` | Guarda las `FilaReferencia` de cada bobina además de las líneas; `filas(id)`. Mismo cálculo. |
| `src/editor/estadoComponente.ts` (nuevo) | Puro, sin DOM: `indiceEstado(netlist)` (comp → sus contactos, cargas, motor, protección, válvula, relé; una vez por sesión) y `estadoDe(sim, indice, comp)`. |
| `src/editor/editor.ts` | `ResumenSeleccion.unico.contactos` (filas, o null si no es bobina). `estadoSeleccionado()`: null si no se simula o no hay un único seleccionado; si no, `estadoDe` con el índice de la sesión. `presionarSimulacion` selecciona. |
| `src/ui/estadoPanel.ts` (nuevo) | `PedidoEstado`: junta los avisos de cambio en un `requestAnimationFrame` y calcula solo si el panel está desplegado y hay un único seleccionado (ajuste 1). Reloj inyectable, se prueba en Node. |
| `src/ui/propiedades.ts` | `textoContacto`, `SIN_CONTACTOS`, `lineasEstado`. `abrirAlSeleccionar` recibe si se simula: en Simular, false. |
| `src/ui/PanelPropiedades.svelte` | Secciones; prop `estado`. |
| `src/ui/Lienzo.svelte`, `Ventana.svelte` | Lienzo pide el estado con `PedidoEstado` (al cambiar la simulación, la selección o el panel) y lo manda a Ventana, que lo pasa al panel. |

## 3. Contactos auxiliares de protecciones (ajuste 4)
**No se muestran en la bobina, ni en I3 en la protección.** Lo leído en `biblioteca.ts`: la bobina de contactor (`elemento: "bobina"`, la única) tiene como seguidores los símbolos con `accionamiento: "bobina"`: auxiliar NA, auxiliar NC y principales. Los 95-96 y 97-98 del relé térmico tienen `accionamiento: "termico"` y siguen al térmico F, no a una bobina; el guardamotor no tiene auxiliares en la biblioteca. Los 11-14 y 11-12 de los relés de fases y de sobrecorriente (T46) siguen al relé, que no es bobina. Listar esos contactos en el panel de su protección o relé va en «Fuera de I3».

## 4. Tests
- `estadoComponente.test.ts`: bobina con y sin tensión; contacto NA y NC en reposo y accionado (por polo); protección cerrada, abierta, disparada y con un polo fundido; motor en los dos sentidos y quieto; lámpara; en Pausa, la bobina que espera; lámpara suelta apagada; fuente sin estado.
- `referenciasHoja.test.ts`: las filas dan las mismas líneas; no suma cálculos.
- `propiedades.test.ts`: textos; en Simular el panel plegado no se abre.
- `estadoPanel.test.ts` (ajuste 1): varios avisos en un cuadro → 1 cálculo; plegado → 0; 0 o 2 seleccionados → 0 (estado null); desplegar pide 1; cancelar al soltar.
- `editor.test.ts`: clic en pulsador acciona y selecciona; en bobina solo selecciona; en vacío deselecciona; ninguno da paso de deshacer ni «modificado»; **entrar a Simular conserva la selección** (ajuste 2); un Play que mueve varias bobinas avisa una sola vez (nunca por iteración, ajuste 1); `estadoSeleccionado` no pide el resumen de la hoja.
- Humo `tests/humo/i3-propiedades.mjs`, 1024×600: K1 con sus contactos y una bobina suelta con «Sin contactos asociados»; en Simular, clic en S2: K1 «Con tensión», su contacto cerrado; protección disparada; motor girando; campo, giro, espejar y «Etiquetar los vacíos» deshabilitados y R/M sin efecto; panel plegado no se abre al clic; **una bobina con 8 contactos: el panel hace scroll y el lienzo no cambia de tamaño** (ajuste 2).

## 5. Medición (reglas fijadas antes de medir)
Toca la actualización por paso de simulación (el estado del panel) y el clic en Simular (resaltado en la capa dinámica). No toca el motor ni la capa estática. Filas nuevas: ninguna.
- ABBA `probar-webview2.mjs --interfaz --base-interfaz`, A = exe de I3, B = exe de `600a211`.
- B1–B16: calientes ≤ 1 ms o ±10 %; lentos ±1; B9 mismo escalón.
- S1–S10 por tope con la regla de S6; no regresión: mediana de A ≤ la de B + máx(1 ms, 10 %).
- Un pico aislado se repite una vez. Si sigue sin pasar: frenar y avisar.
- Se miran S4, S9, S1 y S10. El banco pulsa por id, sin selección: el costo del panel con selección lo cubren los tests del ajuste 1.

## 6. Fuera de I3
- Editar parámetros y lógica de la 6c (la sección queda oculta).
- La hoja en las referencias (D15) y contactos de otras hojas (I4b).
- Contactos de protecciones y relés (95-96, 97-98, 11-14, 11-12) en el panel de su protección o relé (§3).
- Selección múltiple o con rectángulo en Simular.
- Pestañas (I4a), I5a–d. Push, tag y release.

## 7. Ajustes de Bruno
1. `estadoSeleccionado` solo con el panel desplegado y un único seleccionado, como máximo una vez por cuadro (`requestAnimationFrame`), nunca por iteración del motor. Con test.
2. Dos supuestos pasan a test: entrar a Simular conserva la selección (`editor.test.ts`) y la bobina con 8 contactos hace scroll a 1024×600 (humo).
3. Bobina sin contactos: «Sin contactos asociados».
4. Auxiliares de protecciones: §3.

## 8. Durante la tarea (2026-12-04)
- **Sin cables sí se simula:** un componente suelto está en la netlist (cada borne suelto es una red propia), así que una lámpara suelta dice «Apagada». «Sin estado en la simulación» queda para lo que no tiene estado propio (una fuente). §1 y §4 corregidos.
- **Tres humos viejos esperaban que el clic en Simular no seleccionara**, y D8 A lo cambia. Se ajustaron sin cambiar lo que comprueba cada uno:
  - `simular.mjs`: el clic sobre K1 lo selecciona; el rectángulo no selecciona; arrastrar no mueve nada.
  - `t33-dibujo-estado.mjs`: antes de comparar el lienzo al volver a Editar, se deselecciona S0 (lo dejó seleccionado su clic).
  - `i2-disparo.mjs`: antes de la sección 2 se deselecciona F2. Lo dejó seleccionado el clic de la sección 1, y su recuadro pisaba 2 de los 195 píxeles del contorno.
- **8 contactos a 1024×600:** entran sin scroll (panel 536 de 536 px). A 800×480 el panel desborda, hace scroll y llega a la última línea (humo).

## 9. ABBA (2026-12-04, 10:56–11:04): pasa a la primera
- A `5e668b42…` (árbol de I3), B `b2b699c7…` (`600a211`, de un worktree sin editar, ya borrado). Los dos con `tauri build --no-bundle`, `0.1.8-alpha.1`. Edge 158, enchufada, «Mejor rendimiento» (`ded574b5…`), sin `msedge` ni otra Bornera (6 `msedgewebview2` de otras apps). 3 bloques, fría y caliente.
- **B1–B16: nada sube.**
- **S1–S10, P1, P2, S6–S8, F1–F3: pasan.** Las que se miraban, B → A: S4 cuadro 2,3 → 2,1 y gesto 2,6 → 2,3; S9 cuadro 3,3 → 3,1 y gesto 3,5 → 3,3; S10 1,6 → 1,6; S1 18,1 → 18,0. S6 17,1 → 17,3 (límite 18,9). P2 140,7 → 143,5 (límite 154,8).
- `npm run bench` no se corrió: I3 no cambia `render/` ni la capa estática, y B1–B16 dan igual.

## 10. Cierre (2026-12-04)
- **Verificado:** `npm test` 3272 (139 archivos), check sin errores, `cargo test` 7, humo 1531 de 1531 (con los 3 humos ajustados, §8), acentos vacíos y 0 `msedge`.
- **Pendiente para C1 (netbook):** mirar el panel con Estado a 1024×600 en la netbook.
