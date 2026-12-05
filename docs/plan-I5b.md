# Plan I5b: menú, barra, reglas, estado y tema CAD
**Aprobado por Bruno el 2026-12-05:** D-1 a D-6 A, con 5 ajustes:
1. Commit del plan solo; I5b1 en esta sesión, I5b2 en otra.
2. Íconos del tamaño y trazo de la maqueta, separadores entre grupos; PDF fuera de barra y menú; nada de dibujar líneas o texto.
3. ABBA de I5b1 contra `5f4f192`; el de I5b2 contra I5b1, con reglas visibles en A. Windows oscuro en A y B; al terminar, como estaba.
4. Oscuro siempre, claro sigue andando: los 4 humos de tema lo fuerzan por una opción interna y prueban los dos.
5. Alt+F4 cierra, Esc cierra el menú, F10 o Alt abren el primero. Reglas ocultas se recuerdan como las carpetas de I5a.

Base `5f4f192`. No toca `.brn` ni `sim/`. Opus alto. De la maqueta: menú, barra agrupada, reglas, estado, colores. No: Editar/Simular (van los 4 de I1b), su paleta, título propio, tipografía (I5c).

1. **Leído:** `BarraSuperior` (Lucide, 40 px, texto de Simular <900 px), `BarraEstado` (24 px, X/Y en unidades, cursor en cada `pointermove`), `tema.css` (claro; oscuro por `prefers-color-scheme`; `vista.ts` relee colores), `grilla.ts`, `camara.ts` (20 px/u), sin menú. Humos: `header.barra` 3, `.dato`/«Zoom N %» 3, emulan tema 5. **Supuesto:** los demás ubican por `getBoundingClientRect` del canvas.
2. **Menú (D-1):** Archivo, Editar, Ver, Insertar (Cable), Proyecto (hojas), Simulación. Sin Herramientas, Ventana ni Ayuda (vacíos). Atajos de `atajos.ts`/`archivo.ts`; Alt, flechas, Enter, Esc.
   - Archivo: Nuevo, Abrir, Recientes, Guardar, Guardar como, Exportar .brn.json · Editar: Deshacer, Rehacer, Cortar, Copiar, Pegar, Duplicar, Borrar, Girar ±, Espejar · Ver: zoom, Encuadrar, paneles · Proyecto: Nueva, Renombrar, Borrar hoja · Simulación: Play, Pausa, Paso, Detener.
3. **Barra:** Archivo · Historial · Cortar/Copiar/Pegar/Borrar · Girar/Espejar · Cable · Zoom/Encuadrar · Simular (der.). Lucide (ISC, ya está), trazo 1,5, tooltip con atajo. <1100 px Simular sin texto; <900 px sale el grupo Cortar…Borrar (queda en el menú).
4. **Escala (leído):** `MM_POR_UNIDAD` = 2,5. Puntos y ajuste cada 1 u = 2,5 mm; mayores cada 12,5 mm. No hay 5 mm (D-2).
5. **Reglas:** 2 canvas fuera del lienzo (no tocan `render/`), redibujo en rAF solo si cambia cámara, tamaño, dpr o tema; números cada 10/50/100 mm según zoom; mouse = línea movida por CSS.
6. **Estado:** X/Y «215,4 mm», cuadrícula 2,5 mm, ajuste sí, zoom %, modo. Cursor, regla y estado en un solo rAF por cuadro (hoy: por evento).
7. **Tema (D-3):** tokens de I5a, oscuro tipo maqueta (lienzo #0f1013). ΔE00 contra el lienzo en capturas, fijo: ≥ 30 en fase, neutro, espera, disparo, selección, borne, encendida; ≥ 15 entre pares (disparo/conflicto, encendida/borne).
8. **Alto en 1024×600:** hoy 512 (600−40−24−24). Con menú 24 + barra 34 + regla 16: 478 (−34). <8 % baja: D-4.
9. **Partir (D-5):** I5b1 = menú + barra; I5b2 = reglas + estado + tema.
10. **ABBA (fijo):** `--interfaz --base-interfaz`, B = exe de `5f4f192`. B1–B16, S1–S12, P1 (A ≤ B+1 ms), P2 (+máx(1 ms,10 %)), regla vigente, piso ≤1 ms, lentos ±1. Repetición como I5a. Antes: A con ventana +ΔW/+ΔH hasta lienzo igual a B (792×512, ±1 px) o frenar; Windows oscuro; sin `msedge`. Más `npm run bench`.
11. **Tests:** `menu.test.ts`, `reglas.test.ts`, `escala.test.ts`. Humo `i5b-interfaz.mjs`: Alt y flechas, atajos, mm, reglas tras pan/zoom, ambos temas, 1024×600 y 800×480. Arreglar cierre3b-inversion, t15, t38 (barra), fuentes-simbolos, i4a, t18 (`.dato`), i1b, i2, i5a, t19 (tema). Quedan `.modo`, `.avisos`, `.pista-herramienta` y los `aria-label`.
12. **C1:** menú, barra y reglas a 1024×600; ms por cuadro al mover el mouse; S1.

## 13. Decisiones (rec. = A)
| # | A | B |
|---|---|---|
| D-1 menú | En la app: sigue el tema, igual en Linux, humo lo ve. Contra: Alt a mano | Nativo Tauri: Alt gratis. Contra: no sigue el tema (supuesto), GTK, CDP no lo ve |
| D-2 escala | 2,5 mm como hoy. Contra: no es 5 mm | Mayores cada 4 u (10 mm). Contra: toca `grilla.ts` |
| D-3 tema | Oscuro siempre; selector en I5d | Sigue al sistema. Contra: claro si Windows es claro |
| D-4 espacio | Lo del punto 8 + Ver › Reglas | Solo punto 8 |
| D-5 sesiones | Partir en I5b1 e I5b2 | Una. Contra: no entra |
| D-6 PDF gris | Sale de la barra hasta que ande | Queda gris |

## 14. I5b1: ABBA contra `5f4f192` (2026-12-05): la 1.ª no pasa (B5 2.º); la repetición pasa: ruido supuesto
- **Antes (punto 10):** Windows ya estaba oscuro (apps y sistema): no se tocó nada. Sin `msedge`, otra Bornera ni servidor (6 `msedgewebview2` de otras apps). B `eec334ac…` (worktree de `5f4f192` sin editar, `node_modules` enlazado, `target` del repo). A `8027d813…` (árbol de I5b1) con `--config` de ventana 1024×617, solo para medir: con 618 daba 619 lógicos (dpr 1,25) y lienzo 513,2 (fuera de ±1 px). **Lienzo: A 792×511,6, B 792×512.**
- **Corrección del supuesto del punto 10:** B1–B16 y S1–S12 corren en lienzos fuera de pantalla de tamaño fijo (`probarFase3b.ts`, 1366×768): no dependen de la ventana. La que sí: P2 (primer cuadro nítido del lienzo real). Se igualó igual.
- **1.ª (11:25–11:34):** no pasa B5 2.º (2,5 → 4,0; rango A 2,2–7,5). Todo lo demás pasa. **Repetición (11:35–11:44): pasa completa** (B5 2.º 2,9 → 2,3; B2 2.º «sube» 10,3 → 11,4, informa: decide B2 1.º, igual). Por la regla: «ruido supuesto». Es la misma fila que en la 1.ª de I5a.
- **P1:** 0,5 / 0,6 y 0,5 / 0,5. **P2:** B 143,3 → A 146,3 (límite 157,7) y 140,3 → 145,0 (154,3): pasa; +3 a +5 ms con el menú (DOM), para mirar en C1. **S1 (informa):** 19,9 → 20,4 y 20,5 → 18,6. **S6:** 18,9 → 17,1 y 18,6 → 17,1. **S12:** 13,2 → 13,2 y 13,6 → 13,2.
- Detalle en `docs/bench.md`.

## 15. Cierre de I5b1 (2026-12-05)
- **Hecho:** `menu.ts` (estructura y teclado, puro) y `MenuPrincipal.svelte` (24 px): Archivo (con hasta 5 recientes en el escritorio), Editar, Ver, Insertar, Proyecto, Simulación; grises cuando no andan; F10 y Alt sola abren Archivo, Alt+letra el suyo, flechas saltean grises, Esc devuelve el foco y no deselecciona, Alt+F4 sigue de largo. Barra (34 px): Archivo · Historial · Edición · Girar y espejar · Cable · Zoom · Simular; Lucide 20 px con trazo de 1,5 px real (`absoluteStrokeWidth`): file-plus, folder-open, save, save-all, file-braces, undo-2, redo-2, scissors, copy, clipboard-paste, trash-2, rotate-cw, rotate-ccw, flip-horizontal-2, cable, zoom-out, zoom-in, scan; sin PDF ni «Bornera». <1100 px Simular sin texto; <900 px sin Edición.
- **Alto del lienzo a 1024×600:** 512 → 494 (−18). Reglas (−16) quedan para I5b2.
- **Humos cambiados (con motivo):** i1b: texto de Simular desde 1100 (antes 900) y «sin Exportar PDF» (antes «PDF gris»). t14b: las 5 T horizontales (480 px a 100 %) no entraban en 494 px; se leen en dos tandas de cámara, mismas comprobaciones. Nuevo `i5b1-menu-barra.mjs` (64).
- **Cable:** quedó también en la paleta («Cable (W)»); sacarlo de ahí, a decidir.
- **Verificado:** `npm test` 3444 (155 archivos), check sin errores, `cargo test` 7, `npm run bench` sin cuadros lentos, humo 1702 de 1702 (t14b corregido y vuelto a correr: 55 de 55), ABBA arriba.
- **Pendiente para C1 (netbook):** menú y barra a 1024×600 (Alt, F10, Alt+F4 en WebView2 157), P2 con el menú.

## 16. I5b2: lo fijado antes de medir (aprobado por Bruno el 2026-12-05)
- **Medición (fija):**
  - **S13 (reglas):** las filas B y S usan lienzos fuera de pantalla, así que no ven las reglas. S13 va en «Probar la fase Interfaz» sobre la ventana real: muestra la escena de 2000 + cables en el lienzo, hace 120 cuadros de pan y 120 de zoom (mitad acercando, mitad alejando), mide el tiempo de redibujar las dos reglas en cada cuadro y vuelve al documento. Mediana y máximo. **Tope en la PC: mediana ≤ 1 ms por cuadro** (decide); el máximo informa. B no tiene reglas: cuenta 0. En la netbook se mira en C1.
  - **S14 (barra de estado):** en los mismos cuadros, con 3 `pointermove` por cuadro sobre el lienzo, se cuentan las actualizaciones de la barra de estado por cuadro. **Máximo ≤ 1** (decide).
  - `probar-webview2.mjs --interfaz` juzga S13 y S14 si A las trae (como S10); en B no existen.
  - **ABBA:** `--interfaz --base-interfaz`, B = exe de `f3f62e9` compilado, con la ventana normal (1024×600); A con las reglas visibles y la ventana agrandada solo para igualar el lienzo de P2 (B 792×494, ±1 px). Windows en oscuro en A y B; al terminar, como estaba. Lo demás como el punto 10.
- **Menús y P2 (revisado sin medir):** los desplegables de `MenuPrincipal`, `MenuRecientes` y `MenuDesarrollo` ya se montan solo al abrirse (`{#if}`). Nada que cambiar. Las reglas se montan solo si están visibles. Supuesto: el +3 a +5 ms de P2 en I5b1 viene de los 18 íconos y los 6 títulos siempre presentes.
- **Guardar en Simular:** en `5f4f192`, `accionArchivo` cortaba todo en Simular salvo Exportar: Ctrl+S no guardaba. Guardar sigue gris en Simular.
- **Cable (decisión de Bruno):** sale del panel Componentes; queda en la barra, en Insertar y en W.
- **Ajustes al aprobar:**
  1. Colores de fondo, paneles, reglas y barra de estado tomados de la maqueta («Editor de esquemas eléctricos profesional.png»); el ΔE00 del punto 7 manda sobre ella.
  2. El cuadro único (rAF) es solo para mostrar (barra de estado y reglas). El cursor que usan el ajuste, el arrastre, la vista previa al colocar y el cable se sigue actualizando en cada evento; un humo lo comprueba.
  3. Espaciado mínimo fijo entre marcas en `reglas.ts`, con test en varios zooms.

## 17. I5b2: ABBA contra `f3f62e9` (2026-12-05, 12:20–12:30): pasa a la primera
- **Antes:** Windows en oscuro (apps y sistema), sin tocar. Sin `msedge`, otra Bornera ni servidor (6 `msedgewebview2` de otras apps). B `784b37f9…` (worktree de `f3f62e9` sin editar, `node_modules` enlazado, `target` del repo), ventana normal. A `ee305ebf…` (árbol de I5b2) con `--config` de ventana 1040×616 solo para medir. **Lienzo medido en los dos exes: A 792×494 (reglas a la vista), B 792×494**, dpr 1,25.
- **Resultado:** calientes «nada sube»; S, S6, P1, S7–S12 y no regresiones, todo pasa; ningún «repetir».
- **P2:** A 146,7 (mediana de 6 aperturas) / B 142,6, límite 156,9: pasa (+4,1 ms, como en I5b1). **P1:** 0,5 / 0,5. **S6:** 17,4 / 17,4. **S12:** 14,2 / 13,9. **S1 (informa):** 18,4 / 18,7.
- **S13 (reglas por cuadro, ventana real, 240 cuadros):** mediana 0,1 ms en las 6 calientes (tope 1 ms), máx. 0,4 (informa). B sin reglas = 0. **S14:** 1 actualización por cuadro como máximo en todas las corridas.
- `npm run bench` (Edge, software): 0 cuadros lentos; F1 2,8 ms. Detalle en `docs/bench.md`.

## 18. Cierre de I5b2 (2026-12-05)
- **Hecho:** `reglas.ts` (pasos y marcas, puro; espaciado mínimo fijo de **6 px** entre marcas y 48 px entre números: marcas cada 2,5 / 5 / 10 mm y números cada 10 / 50 / 100 mm según el zoom) y `Reglas.svelte` (dos canvas de 16 px, se redibujan solo si cambia cámara, tamaño, dpr o tema; la posición del mouse es una línea movida por CSS). Ver › Reglas, recordado en `localStorage` (`bornera.reglas`). `escala.ts`: barra de estado con «X 215,4 mm · Y 72,8 mm», «Cuadrícula: 2,5 mm», «Ajuste: sí» y zoom. Cursor, zoom y reglas se muestran en un solo rAF por cuadro; las herramientas siguen recibiendo cada evento (ajuste 2, comprobado en el humo). Tema oscuro siempre; el claro por `data-tema="claro"` (`tema.ts`; también `localStorage["bornera.tema"]`), que escuchan la vista y las miniaturas. Cable fuera del panel Componentes. S13 y S14 en «Probar la fase Interfaz» y en `--interfaz`.
- **Colores de la maqueta** (muestreados de la imagen): lienzo `#090b0e`, menú y fondo `#101216`, barra de íconos `#191c21`, paneles `#16181d`, buscador `#0f1115`, carpeta abierta (hover) `#1e2128`, bordes `#2c3039`, reglas `#0e1013` con marcas `#576570` y números `#b5c2cf`, barra de estado `#171a20`, acento `#3f8ffe`. El `#0f1013` del punto 7 era el de las reglas, no el del lienzo. Los colores del circuito no cambian. **ΔE00 contra el lienzo pintado:** fase 56,1, neutro 62,9, espera 73,7, disparo 54,5, selección 50,6, borne 62,1, encendida 55,3 (≥ 30); disparo/conflicto 21,2 y encendida/borne 18,6 (≥ 15).
- **Alto del lienzo a 1024×600:** 494 → 478 (y 792 → 776 de ancho), con las reglas.
- **Menús y P2 (punto 3):** sin cambios; ya se montaban al abrirse (§16).
- **Humos cambiados (con motivo):** i1b, i2, i5a, i5b1, t19, t38: el claro por la opción interna (`p.tema`) en vez de emular el sistema. t18 y cierre3b-inversion: coordenadas en mm. t13: el botón Cable de la barra. i1b-probar-interfaz: S13 y S14, y que la vista y las reglas vuelvan. t08, t13, t14a y t40: un punto quedaba fuera del lienzo 16 px más chico (cámara corrida o un punto más cerca). `correr.mjs` saltea `color.mjs` (ΔE00). Nuevo `i5b2-reglas-estado.mjs`.
- **Pendiente para C1 (netbook):** S13 y S14 en WebView2 157; reglas, menú y barra a 1024×600; P2 con menú y reglas.
