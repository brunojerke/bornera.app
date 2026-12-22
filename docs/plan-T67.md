# T67: datos del documento, fecha local y trazo

**Aprobado (2026-12-22)** con L1, D1–D3 en A y 6 ajustes (§7). Base `9c4dca1`.

## 1. Verificado
- `Meta` (`documento.ts:24`) y `Hoja.nombre` (`:83`). Título, autor, fecha, cliente, número y revisión no se editan; el nombre, solo en la pestaña (`PestanasHojas.svelte:288`, tope 60).
- **Lector:** en `meta` y nombre solo pide texto (`deserializar.ts:185`): sin tope, y acepta `\n` y `\r` (el corpus v1 trae títulos con `\n`). Rechaza `\r` solo en textos de dibujo (`dibujos.ts:116`).
- **Rayas:** se guardan y dibujan desde T62, 1 unidad (`render/dibujos.ts:24`, `:315`). Falta elegirlas.
- **Sin nada elegido:** «Nada seleccionado», pista y «Etiquetar los vacíos» (`PanelPropiedades.svelte:519`).
- **UTC:** `editor.ts:479` y `Lienzo.svelte:337` (diagnóstico). El resto es local.
- El portapapeles es interno: no entra `\r`.
- **Supuesto:** el `input` saca los saltos; el armado del rótulo es de T68.

## 2. Lectura (frena)
**L1:** en un campo de una línea, `\r\n`, `\r` y `\n` pasan a un espacio, no a `\n`. Lo ya guardado no se toca hasta editarlo.

## 3. Qué se hace
- `CambiarMeta` (núcleo), un campo por paso; vacío = ausente. Del documento, como Renumerar: deshacer no cambia de hoja ni redibuja. El nombre usa `RenombrarHoja`.
- `FichaDocumento.svelte`: una lista de campos con `EdicionCampo`. Enter o salir confirman, Esc cancela; Ctrl+Z es del campo.
- **Topes** al escribir: título 60, cliente 40, autor 40, número 20, revisión 10, hoja 60. Entran en 72 unidades a 0,7 por letra. Uno más largo de un archivo se conserva.
- El título cambia también la ventana y el nombre sugerido al guardar.
- Simular: los mismos datos, deshabilitados, con «Solo lectura en Simular».
- `fechaLocal(reloj)` en los dos lugares UTC.
- Trazo: 2 botones, `CambiarDibujo`; no toca `render/dibujos.ts`. Las herramientas siguen en continuo.

## 4. Decisiones
- **D1** A dos secciones, Documento y Hoja (se ve qué es de cada una; 2 títulos más) / B una (más corta; confunde). **A.**
- **D2** Fecha: A a mano, `input` de fecha nativo (plano viejo; una fecha no ISO se ve vacía y se conserva) / B fija (menos código; no se corrige). **A.**
- **D3** Varios: A botones sin marcar si hay mezcla; elegir cambia todas las líneas y rectángulos en un paso, aunque haya símbolos / B solo con uno (menos código; de a uno). **A.**

## 5. Tests
Los 10 del pedido; v1 con título, autor y fecha, v2 con cada uno de los otros, y v1 al vaciarlos; aviso de T64 una vez; 21 h en Argentina; 0 cuadros al editar un dato; deshacer desde otra hoja. Humo `t67-datos.mjs`, 1024×600, dos temas.

## 6. Medición y JS
- Sin medición: no se toca `render/dibujos.ts`. Si hiciera falta, freno; regla: G1 con rayas, con − sin ≤ máx(1 ms, 25 %).
- JS: estimo +3 a +5 KB; **pasa el aviso de +1,5**. Se achica con una lista de campos y `EdicionCampo`.

## 7. Ajustes de Bruno
1. Un campo guardado con saltos se muestra con espacios; entrar y salir no da paso ni cambia el archivo. Test con el corpus.
2. Deshacer y rehacer el título actualizan la ventana y el nombre sugerido. Test.
3. Fecha vaciada: `""` y v1. Una no ISO no se pierde al entrar y salir. Tests.
4. Fila de T68: el rótulo recorta lo que no entra.
5. JS aceptado entre +3 y +5 KB; a `ideas.md` con el total de la fase.
6. Humo: la hoja renombrada se ve en la pestaña; en Simular, campos deshabilitados.

## 8. Cierre (2026-12-22)
- **Hecho:** §3, L1, D1–D3 en A y los 6 ajustes. 40 tests nuevos (`meta`, `fecha`, `ficha`, `trazo`); humo `t67-datos.mjs` 26/26.
- **Ajuste 1:** `formato-v1/textos-raros.brn.json`. Un nombre de hoja viejo con saltos tampoco da paso desde la pestaña.
- **Fecha:** escrita a medias se trata como error (salir vuelve a la de antes). Una no ISO se lee al lado: «Guardada: «12/11/2026»».
- **Panel:** sin nada elegido se fueron el ícono y la pista, para que la ficha entre a 1024×600.
- **Visto, sin tocar:** el resaltado de lo elegido es continuo (T64) y tapa el trazo: al pasar a rayas, el lienzo lo muestra recién al soltar la figura.
- **Sin medición:** no se tocó `render/`.
- **JS estable:** +4984 bytes (739 667 contra 734 683).
- **Pendiente:** netbook (C1).
