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
