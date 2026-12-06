# Plan I5d: configuración

**Aprobado por Bruno el 2026-12-05:** D-1 A, D-2 A, D-3 B, D-4 A, D-5 propuesta, D-6 A, D-7 A, D-8 A; partición I5d1 / I5d2; 8 ajustes (ya en el texto). Base `9ad0e17`. No cambia el `.brn` ni `sim/`.

## 1. Inventario
- **Verificado:** tema `data-tema` + `bornera.tema` (`tema.ts`); reglas `bornera.reglas` (`reglas.ts`); `MM_POR_UNIDAD` 2,5, `PX_POR_UNIDAD` 20; `--fuente` (`tema.css`), `FUENTE_REGLAS`; 39 `font-size` fijos de 11–15 px; grilla desde 1 unidad (`pasoGrilla`); ajuste `Math.round` a 1 unidad, «Ajuste: sí» fijo; parpadeo según `prefers-reduced-motion`; copia de recuperación 10 s / 60 s (`autoguardado.ts`); etiqueta inicial en `armarEtiquetas.ts`. El `.brn` exige coordenadas enteras.
- **Ctrl+,:** libre en la app (`atajos`, `archivo`, `hojas`, `menu`, `modo`); no está entre los aceleradores de WebView2 (supuesto): se prueba con tecla real en el exe.

## 2. Guardado (D-1 A)
- `localStorage`, clave `bornera.config` `{version:1,…}`. Campo roto o desconocido → su defecto; JSON roto → todo por defecto, sin colgarse. La primera vez toma `bornera.tema` y `bornera.reglas`.

## 3. Ventana
- Herramientas › Configuración… y Ctrl+,. En vivo; «Restablecer» y «Cerrar» (Esc). Apariencia, Lienzo, Edición, Rendimiento; ≤ 560 px de alto, con desplazamiento.

## 4. Opciones (defecto = hoy)
- Tema oscuro / claro. Letra Plex / sistema. Tamaño 100 / 110 / 125 %: los 39 `font-size` pasan a `calc(N px * var(--letra))`, sin `zoom`; piso de 11 px.
- Cuadrícula y reglas visibles: sí. Paso 2,5 / 5 / 10 mm: puntos y ajuste; el `.brn` sigue en unidades de 2,5 mm. El ajuste a borne manda sobre el paso (bornes en unidad impar). «Ajuste: no» = a 2,5 mm.
- Parpadeo: según Windows / sí / no.
- Copia de recuperación: 10 s / 60 s (hoy), 30 s / 2 min, 60 s / 5 min. Sale tras N s sin cambios y, si seguís editando, como mucho M después del primer cambio sin copia. Sin «apagada».
- Barra de estado con el paso y el ajuste reales.
- Modo liviano: sin parpadeo, grilla, reglas ni transiciones CSS. Pisa sin borrar: en gris con «(modo liviano)»; al apagarlo vuelven.

## 5. I5d2: etiquetado apagado
- Colocar y pegar dejan vacíos titulares y contactos; las fuentes siempre se etiquetan. R3 dice «…: escribila en Propiedades». Marca: el contorno de aviso.
- **Verificado:** vacía válida salvo en fuentes; R1, R3, R9 y contorno; netlist, referencias y redes entre hojas la ignoran. **Probado (exe 0.1.7-alpha.1, mismo `src/` que 0.1.7):** bobina, contacto y lámpara vacíos abren sin error, «3 avisos».

## 6. I5d2: renumerar todo
- Por hoja, x, y; cada prefijo desde 1, sin huecos. Ni fuentes ni vacías. Contactos y del térmico siguen a su titular. Un `CambiarEtiquetas`: un deshacer. Antes, diálogo propio con cuántas cambian. Con R4, frena con aviso.

## 7. Partición
- I5d1 (§2–§4, alto) en esta sesión; I5d2 (§5–§6, xhigh, core) en sesión nueva.

## 8. Medición (fijo antes de medir)
- `npm run bench` + ABBA `--interfaz --base-interfaz`, B = exe `9ad0e17`, A por defecto. Regla vigente (≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón). P1, P2, S1, S6, S13. Leer y aplicar la config ≤ 1 ms (marca propia, decide). Liviano: S6, S10, S13 (informa).
- Antes de cada tanda: sin `msedge` ocultos; borrar `bornera.config` (perfil compartido), `bornera.tema` y `bornera.reglas` como en B; verificar que A arranca por defecto.

## 9. Tests y humo
- Unidad: versión, roto, campos, migración, paso con bornes impares (componente movido con paso 5 mm recibe cable).
- Humo `i5d1-configuracion`: Ctrl+,, cada opción, recargar, roto, ambos temas, 1024×600 y 800, 125 % a 1024×600 sin cortes ni desbordes, capturas.
- I5d2: al azar con 3 hojas (contactos, deshacer exacto, dos veces = una, fuentes intactas); humo `i5d2-etiquetado`; `.brn` igual byte a byte.

## 10. Para C1
- Netbook: letra 125 % a 1024×600, liviano (cuánto ahorra), P2.

## 11. Pendiente (I5d2)
- D-9: el Pulsador NC numera desde 0 (S0 parada, T27). A respetar `primerNumero` (S0, S1…) / B todo desde 1. Recomiendo A.

## 12. Hecho en I5d1
- `ui/configuracion.ts` (clave `bornera.config`, versión 1, campo por campo, migración, `efectiva` para el liviano, marca `bornera:configuracion`); `DialogoConfiguracion.svelte`; menú Herramientas (Alt+H); Ctrl+, (tecla `,` o `Comma`).
- Letra: 40 `font-size` (39 + cuerpo) a `calc(N px * var(--letra))`; paleta y Propiedades crecen con `--letra` (a 125 % el buscador se cortaba). Reglas a 10 px fijos, con la familia elegida.
- Grilla: `base` y `visible` en `Grilla` (mosaicos rehechos al cambiar). Ajuste: `ajuste` en el evento; colocar absoluto, pegar y arrastrar de a un paso desde la referencia (lo movido conserva su unidad impar); cable y reconectar siguen por unidad.
- Copia: `intervalos()` en `Autoguardado` y `cambiarIntervalos()`. Parpadeo: preferencia en `relojDeVentana`.
- Ver › Reglas pasa a la configuración; `reglas.ts` pierde su clave. S13 fuerza las reglas sin tocar la configuración.
- Tests: `configuracion.test.ts` (21), `herramientas/paso.test.ts` (4), 3 en `autoguardado.test.ts`, menú. Humo `i5d1-configuracion` (49); `i5b1` cuenta 7 menús; `i5b2` borra `bornera.config`.

## 13. Medición (2026-12-05, PC, WebView2 Edg/158)
- Exes: A `bornera-a-i5d1.exe`, B `bornera-b-9ad0e17.exe` (compilado de un worktree limpio en `9ad0e17`). Perfil preparado antes de cada tanda (sin `bornera.config`, `bornera.tema` ni `bornera.reglas`; A arranca por defecto). Sin `msedge` del humo. `npm run bench` pasa.
- ABBA 1.ª tanda: no pasa B8 máx. (3,9 → 5,5) ni la no regresión de S11b (26,0 → 31,8; límite 28,6); el último bloque fue lento en A y B (aperturas de 64–72 s contra ~50 s). Con paso 1, pegar y cambiar de hoja siguen el camino de antes: ruido supuesto. Repetición: pasa completa (nada sube; B8 4,1 / 3,5, S11b 25,1 / 24,8).
- En la repetición: P1 0,5 / B 0,5; P2 139,5 / B 139,4 (límite 153,3); S1 18,1 / B 18,0; S6 17,0 / B 16,9; S13 0,1 ms, S14 1 por cuadro.
- Leer y aplicar la config (marca `bornera:configuracion`) en el exe: 0,7 ms ≤ 1 ms: pasa. No suma a P2.
- Liviano (informa; A, D L L D, mediana de las calientes): S6 17,2 → 18,3, S10 1,4 → 1,2, S13 0,1 → 0,1 ms: sin ahorro medible (la grilla va en mosaicos y S13 fuerza las reglas). En la netbook se ve en C1.
- Ctrl+, con tecla real (`keybd_event`, Ctrl + VK_OEM_COMMA) en el exe: llega `,`/`Comma` con Ctrl, abre la configuración; Esc la cierra. WebView2 no lo toma.

## 14. I5d2: medición (reglas fijadas el 2026-12-06, antes de medir)
- `npm run bench` (informa: 0 lentos; F1 con su tope de 9 ms). ABBA en WebView2: `probar-webview2.mjs --exe=A,B --interfaz --base-interfaz`, 3 bloques, fría + caliente. A = exe del árbol de I5d2; B = exe de `ec7626f` (worktree limpio, `node_modules` enlazado, `target` propio).
- Regla vigente, la del script, sin cambios: B1–B16 y S1–S14 (calientes ≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón; S1 y S4 por tope, su no regresión informa). Filas que se informan: P1, P2, S1, S6, S12, S13. P1: A ≤ B + 1 ms. P2: A ≤ B + máx(1 ms, 10 %). S6: mediana ≤ 54,5 (máx. ≤ 60,0 aparte). S12: mediana ≤ 54,5 y máx. ≤ 60,0, S12 ≤ 1,5 × S6 de A, y no regresión contra B. S13: mediana ≤ 1 ms por cuadro.
- Antes de cada tanda: borrar `bornera.config`, `bornera.tema` y `bornera.reglas` del perfil (compartido por A y B); 0 `msedge` ocultos; A arranca por defecto (etiquetado encendido).
- Si la 1.ª tanda no pasa: una sola repetición con las mismas reglas. Si vuelve a fallar, frenar y avisar. Las reglas no se cambian después de medir.
- Renumerar 2000 (`tests/bench/renumerar-node.mjs`): informa.

### 14.1 Resultados (2026-12-06, PC, WebView2 Edg/158)
- `npm test` 3535 pasan; `npm run check` 0 errores. `npm run humo` completo: 1828 de 1829; la que no pasó fue «marca de la configuración ≤ 1 ms» de I5d1 (1,1 ms con todo el humo corriendo); sola, 3 veces: 0,5–0,6 ms, pasa. No se tocó el tope: se anota como ruido de carga. `i5d2-etiquetado.mjs`: 24 de 24.
- `npm run bench`: 0 lentos; F1 2,9 ms (tope 9).
- Exes: A `bornera-a-i5d2.exe` (árbol de I5d2), B `bornera-b-ec7626f.exe` (worktree limpio en `ec7626f`, `target` propio, borrado después junto con el worktree). Perfil preparado antes de la tanda (sin `bornera.config`, `bornera.tema` ni `bornera.reglas`); 0 `msedge`; los únicos `msedgewebview2` abiertos eran de la búsqueda de Windows.
- ABBA 1.ª tanda: pasa completa (calientes: nada sube; aperturas de 50–51 s parejas). No hizo falta repetir.
  | Fila | A (I5d2) | B (ec7626f) | Regla | Juicio |
  |---|---:|---:|---|---|
  | P1 | 0,5 | 0,5 | A ≤ B + 1 ms | pasa |
  | P2 | 139,6 | 139,3 | límite 153,2 | pasa |
  | S1 | 18,1 (máx. 24,0) | 19,0 | tope 54,5 / 60,0 | pasa |
  | S6 | 17,6 (máx. 20,0) | 17,1 | 54,5 / 60,0; no regresión 18,9 | pasa |
  | S12 | 13,2 (máx. 14,7) | 13,8 | 54,5 / 60,0; ≤ 1,5 × S6 = 26,5; no regresión 15,2 | pasa |
  | S13 | 0,1 ms (máx. 8,2, informa) | (la trae; no se juzga contra B) | mediana ≤ 1 ms | pasa |
- Lo demás de la tanda también pasa: S2–S5, S7–S11, S14 1 por cuadro; F1 2,9 / F2 ≤ 63,2 / F3 ≤ 81,7 ms (C1 en la PC).
- Renumerar 2000 (Node, informa; plan + aplicar, mediana / máx.): 1 hoja 2,1 / 3,0 ms (2000 + cables; cambian ~1126 titulares y 88 contactos); 4 hojas de 500: 2,5 / 2,8 ms.
- Queda para C1 (netbook): el mismo ABBA y «Renumerar todo» a mano con el banco de 2000.
