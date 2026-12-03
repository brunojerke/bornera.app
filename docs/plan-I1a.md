# Plan I1a — Pausa y paso en el motor (sin botones)

**Cerrada el 2026-12-03** (ABBA: §7 y §9).
**Aprobado por Bruno el 2026-12-03:** D-I1a-1 A y 4 ajustes (§6). Base `85a2cf5`. Toca `motor.ts` y `simulacion.ts`. Versión `0.1.8-alpha.1` (con los dos lock y WiX `0.1.8.1`), sin tag.

## 1. Motor
El bucle de `resolver` se corta en dos funciones, sin cambiar el orden de nada:
- **`mirar`**: recalcula y ve qué bobinas quieren cambiar, carrera, corto (dispara y vuelve a mirar), estable, oscila, tope.
- **`mover`**: cambia la bobina de etiqueta menor.

Una **vuelta** es `mover` + `mirar`.

| Operación | Hace |
|---|---|
| Entrar o clic en Play | `mirar` y vueltas hasta que nada cambie |
| Entrar o clic en Pausa | solo `mirar`: el clic se aplica, las bobinas esperan |
| Paso | una vuelta |
| Volver a Play | las vueltas que faltan |

Play hace `mirar, mover, mirar, mover…`, igual que hoy. Mirar al final del Paso cumple D6 (la protección dispara en ese Paso) y D7 (se detiene en el Paso que repite el estado).

**Los 5 datos** van juntos en `Simulacion.enCurso`:
- Hay valor solo en Pausa con bobinas pendientes; si no, `null`. No va al `.brn`.
- `anteriores` y `cambiada` ya dicen qué bobina sigue: no hace falta un sexto dato.
- Paso los copia, así la simulación anterior queda intacta. Play no copia nada.

**Nuevo:** `pausada` en `Simulacion`; `pausar`, `reanudar` y `paso`; opción `pausada` al entrar (D9). La sesión suma lo mismo. El Editor no cambia (I1b).

**Con bobinas pendientes** no salen los avisos que hoy piden estado estable (falta de fase, relé de fases, serie, dos bobinas) y la válvula biestable no se mueve. Sin esto, Paso y Play darían avisos distintos.

## 2. Tests
**Play igual que hoy:**
- Los 8 lotes al azar y los circuitos de referencia, sin tocar.
- Prueba temporal contra el `motor.ts` de `85a2cf5`: 8 lotes × 1000 circuitos, semillas nuevas, se comparan todos los campos. **Resultado: 8000 circuitos, 168 000 operaciones, 0 diferencias** (con 208 carreras, 176 oscila, 98 tope, 991 disparos por corto y 5146 detenciones por corto). Control: 7 errores puestos a propósito, los 7 dan diferencias (154 a 35 125). Borrada.

**Al azar (quedan):**
1. 8 lotes × 200: mismos clics en Play y en Pausa, con pasos hasta el final. Mismo estado y mismos avisos, en el mismo orden.
2. Igual, con algunos pasos y después volver a Play.
3. Clics con bobinas pendientes: Play no sirve de guía. Se compara cada paso con el cálculo lento, que suma pausa escrita aparte.
4. Se exige que aparezcan carrera, oscila, tope, corto que dispara, corto que detiene y clic con pendientes.

**Casos fijos:**
- `cadena`, `carrera` y `oscilante` paso a paso, con la lista escrita a mano. Después de oscilar, Paso no hace nada.
- Corto: con protección dispara en el mismo clic o Paso; sin protección se detiene ahí.
- Entrar en Pausa: ninguna bobina se movió; los pasos llegan a lo mismo que Play.
- Mayús+clic: queda apretado, un Paso, otro clic lo suelta. Botón mantenido: un Paso y soltar.
- Paso dos veces desde la misma simulación da lo mismo.

**Humo** `i1a-pausa.mjs`: en la app, por `bornera.simulacion()`: oscilante y marcha-parada por pasos; no cambian el `.brn` ni el historial.

## 3. ABBA contra `85a2cf5`
`node tests/bench/probar-webview2.mjs --exe=A,B --base-fase6b` (3 bloques, fría + caliente).
- **A:** este árbol. Ya es prerelease: se compila sin cambios temporales.
- **B:** `v0.1.7-alpha.1` (D4), en un worktree, sin editar nada. Verificado: `src`, `src-tauri/src` y `tests` son iguales a `85a2cf5`; solo cambian versión, README y `docs`.
- Los dos con `tauri build --no-bundle`, mismas dependencias y mismo directorio de Rust. Después se quita el worktree.
- **Regla vigente** (`plan-fase6.md` §4); P2: A ≤ B + máx(1 ms, 10 %).
- **Repetición:** si fallan solo B1 2.º o B4 2.º, o S6, P1, S7 o S8 dan «repetir» (pico aislado): un ABBA más y vale ese. Otra fila, o falla de nuevo: no pasa, frenar.

## 4. Si S7 o S8 dan «sube»
«Sube» = mediana de A > mediana de B + máx(1 ms, 10 %). Lo decide este ABBA (ajuste 1). Solo de referencia, con lo de C1: más de 1,2 / 1,4 en S7 o de 10,9 en S8.
Entonces: freno, no cierro y te paso el exe A. Netbook, 3 aperturas: S7 ≤ 5 / 16 (máx. 6 / 17,6), S8 ≤ 50 (máx. 55). I1b espera.

## 5. Decisión (Bruno: A)
**D-I1a-1:** clic en Pausa con bobinas pendientes, ¿qué pasa con la memoria de oscila y carrera?
- **A (recomendada):** empieza de cero, como con cada clic en Play. Pro: no mezcla dos circuitos. Contra: si se hace clic en cada vuelta, «oscila» no sale.
- **B:** sigue. Pro: sale antes. Contra: puede avisar una carrera u oscilación falsa.

## 6. Ajustes de Bruno
1. «Sube» en S7 o S8 lo decide el ABBA contra B en esta sesión, con la regla vigente.
2. La prueba temporal contra `85a2cf5` se borra antes del commit; su resultado va acá (tiene que dar 0 diferencias).
3. El worktree se borra al terminar el ABBA: primero la junction con `cmd /c rmdir`, y se verifica que el `node_modules` del repo sigue entero.
4. Antes del commit, `git restore` del snapshot de `corta.test.ts` si cambió solo el fin de línea.

## 7. ABBA (2026-12-03, 16:33–16:41): NO pasa, decide Bruno
- **Falla una sola fila: B11 máx.** 9,0 (B) → 10,2 ms (A). El límite era 10,0. Calientes: B 9,4 · 11,3 · 8,7 · 9,0 · 9,0 · 9,0; A 11,8 · 12,9 · 10,1 · 9,0 · 10,3 · 8,7. Frías iguales (A 8,8–9,1; B 8,8–10,5). Cero cuadros lentos en las dos.
- B11 mide rehacer en Editar; I1a solo cambia Simular. En T27 pasó lo mismo (9,1 → 10,2, «causa conocida: máximos sueltos», `bench.md`).
- **S7 y S8 no suben:** S7 0,3 / 0,5 → 0,2 / 0,3; S8 9,4 → 9,5 (límite 10,4), 191 candidatas. No hace falta la netbook.
- El resto pasa: F1–F3, S1–S6, P1 (0,6) y P2 (145,8 contra 147,1).
- PC enchufada, «Mejor rendimiento». Configuración suspendida. Quedaba un Edge sin ventana de las 14:19, anterior a la sesión, en 0 ms de procesador.
- Worktree borrado (junction primero). `node_modules` entero: 59 carpetas, 14 paquetes, los tests corren.

## 8. Repetición del ABBA (decidida por Bruno, fuera de la regla; escrito antes de medir)
**¿I1a toca el camino de B11 (rehacer en Editar)? No, en forma directa.** Según `git diff` contra `85a2cf5`:
- Código de la app que cambió: `motor.ts` y `simulacion.ts`. El resto son tests, docs y la versión.
- `editor.ts`, el dibujo y el historial no cambiaron. El Editor crea la sesión solo en `entrarSimulacion`, y B11 no entra a Simular.
- Quedan dos caminos indirectos, sin prueba a favor ni en contra: el programa es 512 bytes más grande, y en la corrida caliente (la 2.ª de cada apertura) el motor ya corrió en la 1.ª (S1–S8 van después de B11). En las frías B11 corre antes que el motor, y ahí A y B dan igual.

**Reglas, fijadas por Bruno antes de medir:**
1. Pasa todo: se cierra con «no pasó en la 1.ª (B11 máx. 9,0 → 10,2), pasó en la repetición; causa supuesta: ruido en los máximos».
2. Falla solo B11: frenar. Se anota «causa conocida: ruido de B11» (el camino directo no se toca) y decide Bruno.
3. Falla otra fila, o S7 o S8 suben: frenar y avisar.

**Condiciones:** enchufada, «Mejor rendimiento»; Edge, Configuración y Administrador de tareas cerrados; los mismos dos exes.

## 9. Resultado de la repetición (16:57–17:05): pasa
- **I1a no pasó en la 1.ª (B11 máx. 9,0 → 10,2), pasó en la repetición; causa supuesta: ruido en los máximos.**
- B11 máx. 9,0 → 9,3. No sube ninguna fila; B2 1.º baja (11,6 → 10,1).
- S7 0,2 / 0,4 → 0,2 / 0,3; S8 9,5 → 9,3 (límite 10,5). S6 17,6 → 17,8. P1 0,5 → 0,6. P2 145,6 → 144,2. F1–F3 y S1–S5 pasan.
- Condiciones: las de §8, salvo que Configuración seguía como proceso oculto y suspendido (58 de 58 hilos), igual que en la 1.ª. El Edge oculto se cerró antes (Bruno).
- Cierre: tests, tipos, Rust y humo en el resumen de `bench.md` y Obsidian. Sigue I1b; la netbook no hace falta (S7 y S8 no suben).
