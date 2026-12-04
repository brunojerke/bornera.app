# Plan I4a — Pestañas de hojas

**Aprobado por Bruno el 2026-12-04:** D-I4a-1 a 4 A, borrar hoja A y 5 ajustes (§4). Base `01e1b38`. D13 A y D14 A de la fase. No toca `sim/` ni el `.brn`; `0.1.8-alpha.1`, sin tag.

## 1. Qué cambia
- Un historial por documento (sale del Editor), un Editor por hoja visitada; `Cambio.hoja`. Deshacer y rehacer cambian a la hoja del cambio si no es la activa (ajuste 1). Avisos: los de la hoja a la vista.
- `core/model`: `AgregarHoja`, `RenombrarHoja`, `BorrarHoja`, `MoverHoja`. Guardan índices (se deshace en orden inverso); Borrar repone el mismo objeto `Hoja`.
- Numeración por documento: colocar, pegar y «Etiquetar los vacíos» miran todas las hojas. Hoja nueva: «Hoja N», el menor N libre.

## 2. Pedidos
1. `hojas[0]` (39): pasa a la hoja activa `Lienzo.svelte:262`; también los `hoja = 0` por defecto de `Editor`, `EtiquetasHoja`, `ReferenciasHoja`, `AvisosHoja` y `colocar`/`cablear`/`pegar`. Quedan (1 hoja): `core/circuitos/*`, bancos, `medir*`, `prueba-documentos`. A I4b: `compararRedes.ts` (3), `entrarSimulacion`, `referenciasCruzadas`.
2. `.brn`: versión 1, sin cambios. `nombre` ya es clave de la hoja en el formato 1 y en la 0.1.7: renombrar no suma claves (ajuste 2). Vista y hoja activa no se guardan (fase §1). Abre en la Hoja 1; cada hoja se encuadra en su 1.ª visita. Test, 3 hojas: guardar/abrir, recuperar la copia y abrir reciente dan el mismo documento.
3. Borrar: con 1 hoja, deshabilitado. Sin componentes, sin preguntar. Con componentes, diálogo propio como `DialogoSinGuardar` (cuántos componentes y cables; foco en Cancelar). Siempre se deshace: vuelve con nombre, posición y contenido. **Cambio a la fase §4** («sin preguntar»).
4. Renombrar (doble clic o menú): se recortan espacios; vacío o repetido (sin mirar mayúsculas) no entra: aviso en la barra y sigue editando; Esc deja el nombre. Un archivo con nombres así abre igual; el vacío se ve «(sin nombre)».
5. Simular: la hoja activa. Si otra hoja tiene componentes, la barra dice «Simulando solo la hoja N»; reemplaza a «solo se ve la primera», que sale (ajuste 5). En Simular las pestañas no cambian.
6. Pestañas: tira de 24 px bajo el lienzo, siempre; 72–160 px, con «…» y el nombre en el título. Desborde: ◀ ▶ y menú ▾ con todas, «+» fijo, la activa siempre a la vista. Reordenar: arrastrar, o «Mover a izquierda/derecha» en el menú. Atajos: Ctrl+AvPág y Ctrl+RePág (libres).
7. Reglas fijas: ABBA `--interfaz --base-interfaz`, A = exe de I4a, B = exe de `01e1b38`; B1–B16, S1–S10 y P2 con la regla de I3. S11a (≤ 181,8; máx. 200,0) con la regla de S6. S11b, cambiar de hoja: regla de S1 (ajuste 3): mediana de las calientes ≤ 54,5 y máx. ≤ 59,95, deciden las dos; contra S1 de B, informa. Memoria D13: 2000 + cables en 4 franjas de 500 contra las mismas franjas en 1 hoja (sin los cables entre franjas), 4 visitadas; JS tras GC (CDP) y memoria privada de los `msedgewebview2` del exe; mediana de 3 aperturas, PC; si una sube más de 50 %, frenar y avisar. Antes, sin `msedge` del humo. Pico aislado: una repetición; si no pasa, frenar y avisar.
8. Tests: comandos de hoja exactos; al azar en 3 hojas con deshacer y rehacer (documento como el de referencia, cada Editor como uno nuevo); `unirCambios` conserva la hoja; numeración; cambio de hoja al deshacer y rehacer; vista por hoja; `formato-v1` y un `.brn` de 0.1.7 de 1 hoja abren sin aviso; ida y vuelta del punto 2. Humo `i4a-hojas.mjs` a 1024×600 y 800 px con 10 hojas: agregar, renombrar, reordenar, borrar con diálogo y deshacer, atajos, desborde, vista por hoja, cortar y recuperar con 3 hojas.

## 3. Fuera
Redes, Simular y renombrar entre hojas, D15, S12 (I4b). Push, tag, release.

## 4. Ajustes de Bruno
1. Deshacer y rehacer cambian a la hoja del cambio. Test.
2. Renombrar sin clave nueva: verificado.
3. S11b con la regla de S1.
4. `tests/bench/memoria-hojas.mjs` en un commit aparte, antes del de I4a.
5. Humo a 1024×600 y 800 px con 10 hojas; «Simulando solo la hoja N».
