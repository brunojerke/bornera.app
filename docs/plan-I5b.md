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
