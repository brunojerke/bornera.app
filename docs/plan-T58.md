# T58: tiempo del KT en Propiedades (Temporizadores)

Base `1e5e5d1`. **Aprobado por Bruno (2026-12-16):** D-T58-1 a 3 A, 4 ajustes (incluidos).

## 1. Verificado
- No hay `CambiarParametro`: la etiqueta usa `CambiarEtiqueta(s)` (`comandos.ts:757`, `:798`) vía `Editor.cambiarEtiqueta` (`editor.ts:1094`) → `ejecutar` (`:1169`), un paso; `modificado` (`:1149`).
- Borrador del campo: `EdicionEtiqueta` (`edicionEtiqueta.ts:43`): Enter inválido sigue con error; salir inválido vuelve, sin paso. Panel: `disabled={soloLectura}` (`PanelPropiedades.svelte:270`).
- `tiempo` solo en la bobina (`paramsIniciales`, `tipos.ts:402`); `leerTiempo` (`tipos.ts:387`): coma o punto, 100 a 3 600 000 ms o null. Motor: `netlist.ts:613`, al entrar (`editor.ts:816`). R2 (`validaciones.ts:384`, texto `:606`).
- `.brn`: `params` mapa abierto (`serializar.ts:70`, `deserializar.ts:282`).

**Supuesto que falló:** el caché de avisos (`avisosHoja.ts:792`) solo mira tipo y etiqueta: suma el tiempo (R2). `Ubicacion` no trae id: el contacto busca su bobina por etiqueta en todas las hojas (una pasada por selección).

## 2. Pasos
1. `CambiarParametro(id, clave, valor)` en `comandos.ts`; `textoTiempo(ms)` en `tipos.ts`: «2.5».
2. `Editor.cambiarParametro`: falso en gesto, en Simular o sin cambio.
3. Resumen `tiempo`: bobina KT, el suyo; contacto 15-16-18, el de su bobina (sin bobina o repetida, «—»).
4. Campo «Tiempo (s)»: muestra con coma; confirma con `leerTiempo` y guarda `textoTiempo` (2,50 → «2.5»; ajuste 1: 1,2345 → «1.235», se ve «1,235»). `EdicionCampo` con reglas inyectadas.
5. Ajuste 2: el contacto sigue a su bobina en otra hoja, tras deshacer y Renumerar. Ajuste 3: `ideas.md`, el tiempo en el lienzo (fase Dibujo).

## 3. Decisiones (todas A)
- **D-T58-1:** se edita solo en la bobina; el contacto lo muestra («Se cambia en la bobina»). Descartada B: en los dos.
- **D-T58-2:** lo inválido no se aplica: Enter avisa «Va de 0,1 a 3600 s.» y sigue; salir vuelve. R2 queda para `.brn` a mano. Descartada B: guardar y simular con 5 s.
- **D-T58-3:** solo en Propiedades. Descartada B: «5 s» en el lienzo.

## 4. Simular
Campo deshabilitado; `cambiarParametro` también lo rechaza.

## 5. Tests
`cambiarParametro.test.ts`, `edicionTiempo.test.ts`, `editor/tiempoKT.test.ts`: coma, punto, bordes, inválidos, un paso, deshacer, guardar y abrir, otra hoja, Renumerar, Simular, KT de 2 s a 2000 ms. No regresión: ninguno. Humo `t58-tiempo.mjs`.

## 6. Medición (fijada)
`simular-node --base` (worktree `1e5e5d1`), ABBAAB 3×15: S6n–W2 y X1–X4, mediana A ≤ B + máx(1 ms, 10 %), el mismo criterio que T57 (ajuste 4); si no, frena. JS estable: freno +1,5 KB (si pasa, frena y A/B). A mano: cronómetro ±0,3 s.

## 7. Cierre (2026-12-16)
Hecho. Tests 3783, check, humo 2000/2000, ABBA pasan los 12 (`bench.md`). JS +3561 B (arranque igual): freno +1,5 KB superado por 2061 B, aceptado por Bruno (A). Cronómetro (Bruno, KT de 2 s): 2,2 / 2,1 / 2,04 s, dentro de ±0,3. Fuera: cuenta (T59), falta de fase (T60).
