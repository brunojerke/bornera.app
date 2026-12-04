# Plan I2 — Contorno y parpadeo de lo disparado

**Aprobado por Bruno el 2026-12-03:** A en D-I2-1 a 5 y 4 ajustes (§8). App base `5cd8845` (`f97e33c` solo arregla el banco). D12 A. No toca `sim/`, el `.brn` ni la versión.

## 1. Qué cambia
- Protección disparada o fusible fundido: contorno propio, **trazo lleno** (hoy: el fucsia a rayas de «oscila»). Lo abierto a mano sigue sin contorno. «Oscila» y «espera» no cambian.
- Al disparar, el clic dibuja el contorno. Después, cada 100 ms: **no, sí, no, sí, no, sí**. Son 3 parpadeos, 6 redibujos, 0,6 s; queda fijo.
- Debajo del 30 % de zoom no se ve, como hoy.

## 2. Qué toca
`tema.css`, `vista.ts` (color); `dibujoSimulacion.ts` (deja de marcar lo disparado); `parpadeo.ts` nuevo; `editor.ts`; `Lienzo.svelte` (da el reloj); S10 en `faseInterfaz.ts`, `medirInterfaz.ts` y el ABBA.
**Riesgos:** que quede un reloj andando; costo en Editar (B2, como en I1b): solo una comparación por cuadro.

## 3. Contar sin tiempo real
`Parpadeo` recibe `{ahora, programar, cancelar}`, como el autoguardado. Un solo `setTimeout` vivo. Sin reloj (bancos): contorno fijo.
Test con reloj falso y vista que cuenta pedidos:
- Disparar y avanzar a 600 ms: **6**, secuencia exacta.
- A 1 s y a 10 s: siguen 6 y hay **0** relojes pendientes.
- PC lenta: si llega tarde, saltea; nunca más de 6, y termina con contorno.
- Salir o Detener a mitad: reloj cancelado, 0 pedidos después.

## 4. Casos
- **Dos a la vez:** parpadean juntas. 6, no 12.
- **Dos separadas por menos de 0,6 s:** D-I2-3.
- **Pausa:** el corto dispara en el mismo clic (D6 A) y parpadea igual.
- **Paso o Play:** parpadea lo que disparó en esa operación. Si nada disparó, el parpadeo en curso sigue.
- **Rearmar a mitad:** esa se saca; si era la única, se cancela.
- **Rearmar y que vuelva a disparar, u otro polo fundido:** parpadea de nuevo (sale de los avisos).
- **Detenida:** termina y queda fijo.

## 5. Decisiones
**D-I2-1. Color** (distancia mínima 40)
- **A (recomendada): violeta** `#6d28d9` / `#a78bfa`. Pro: a 80 / 53 del azul de neutro. Contra: a 49 / 45 del fucsia de «oscila» (el trazo ayuda).
- **B: índigo** `#4338ca` / `#818cf8`. Pro: en oscuro, a 54 del fucsia. Contra: a 45 del azul (oscuro) y a 42 del fucsia (claro).

Turquesa (35 del verde) y marrón (33 del aviso) no llegan a 40.

**D-I2-2. ¿Dónde se dibuja?**
- **A (recomendada): capa de arriba**, como la selección. Pro: cada redibujo es 1 cuadro, sin rehacer el dibujo. Contra: se repinta al mover la vista.
- **B: capa fija**, como hoy. Pro: menos código. Contra: un redibujo puede llevar varios cuadros en la netbook.

**D-I2-3. Disparo durante otro parpadeo**
- **A (recomendada):** el viejo queda fijo y parpadea el nuevo. Pro: se ve cuál es. Contra: corta el viejo.
- **B:** arrancan todos de nuevo. Pro: se notan todos. Contra: no se sabe cuál fue el último.

Las dos: 6 redibujos desde el último.

**D-I2-4. Disparo al entrar a Simular**
- **A (recomendada):** parpadea. Pro: se nota. Contra: cae en el dibujo inicial.
- **B:** fijo. Pro: simple. Contra: no se nota.

**D-I2-5. Windows con animaciones apagadas**
- **A (recomendada):** sin parpadeo. Pro: respeta lo elegido. Contra: un caso más.
- **B:** parpadea siempre. Pro: simple. Contra: puede molestar.

## 6. Humo `i2-disparo.mjs`, 1024×600 y 800×480
Térmico, guardamotor, fusible y corto; Pausa, Paso y Detener. Reloj falso: 6. Reloj real: 0 cuadros entre 1 s y 2 s. Color a 40 o más en los dos temas; píxeles. 4 capturas: 2 temas × 2 tamaños, con «espera» y lo disparado juntos. Se adaptan t44–t46.

## 7. Medición (topes fijados)
- **S10:** escena de S6, 31 %, dispara un F2; 5 disparos × 6 cuadros, uno antes sin medir. Máx. de cuadro: PC **6,0**, netbook **33** (C1). Regla de S6: mediana de las calientes ≤ 6,0; máx. ≤ 7,0 aparte. Un cuadro después de 1 s (reloj falso): no pasa.
- **ABBA** contra `5cd8845`, `--base-interfaz`: regla vigente, P2, S9 con no regresión, S10 solo por tope.
- **Repetición:** solo si fallan B1 2.º o B4 2.º, o S6–S10 o P1 dan «repetir». Una, y vale esa. Si no: frenar.
- Antes: 0 `msedge` y tu «listo».

## 8. Ajustes de Bruno
1. **Color:** violeta solo si en las capturas de los dos temas está a 40 o más de oscila, fase, neutro, «espera» y borne. Si en el oscuro no llega, índigo con la misma prueba; si ninguno, frenar.
2. **Relojes:** Detener, volver a Editar, abrir o cerrar un archivo a mitad cortan el parpadeo, sin reloj pendiente. Un test con reloj falso por caso.
3. **D-I2-5:** decir cómo se detecta; test con 0 parpadeos y contorno fijo.
4. **Medición:** el mismo exe B de `5cd8845`; S10 en `bench.md`; al cerrar, `npm run bench` completo y 0 `msedge`.

Aparte, no ahora: el banco tarda 10 min en cortar si Edge se cae a mitad.

## 9. Antes del ABBA (2026-12-03)
- **Color: queda el violeta.** Contorno medido en los píxeles del dibujo, sin diferencia con el color pedido. Distancias, claro / oscuro: oscila 49 / 45, fase 125 / 79, neutro 80 / 53, espera 152 / 129, borne 137 / 104. El mínimo contra cualquier otro es 66 (símbolo, oscuro). Seis capturas: 4 con «espera» y 2 con «oscila».
- **D-I2-5:** se lee `prefers-reduced-motion` (`src/ui/relojParpadeo.ts`) en cada disparo. Probado con test y con la preferencia simulada en Edge; falta apagar de verdad los efectos de Windows.
- **Verificado:** `npm test` 3254, check, `cargo test` 7, humo 1509 de 1509 y 0 `msedge`. El humo da 6 cuadros exactos con el reloj falso, 7 con el real (el del clic más 6) y 0 entre 1 s y 2 s.
- **Exes:** A `ea017d05…` (I2); B `e99b2b86…` (`5cd8845`, de un worktree sin editar).
- **Topes:** los de §7, sin cambios.

## 10. ABBA (2026-12-03, 21:48–21:56): NO pasa, decide Bruno
- **Falla una sola fila: B11 máx.** 8,9 (B) → 10,4 (A). El límite era 9,9. Calientes: B 8,8 · 8,9 · 8,8 · 9,0 · 8,9 · 8,9; A 11,2 · 11,6 · 12,0 · 9,1 · 9,7 · 8,9. Frías: B 10,7 · 11,4 · 8,9 · 9,0 · 9,0 · 9,7; A 9,1 · 9,9 · 8,9 · 10,1 · 8,9 · 9,2. Cuadros lentos: 0 en las dos.
- La regla de repetición (§7) no incluye B11: frenado, sin volver a medir ni commit.
- **S10 pasa:** 0,8, máx. 0,9 (tope 6,0 / 7,0). S9 3,5 / 3,7 contra 3,3 / 3,5: pasa. S7 0,2 / 0,3, S8 9,3, S6 17,7, P1 0,6, P2 149,5 contra 149,5: pasan. F1–F3, S1–S5 y el resto de B pasan.
- PC enchufada, «Mejor rendimiento», 0 `msedge` antes y después; Configuración suspendida (58 de 58 hilos).
- Worktree borrado (enlace primero); los dos exes se guardan. No se corrió el banco.
- **¿I2 toca el camino de B11 (rehacer en Editar)? No en forma directa.** Ese escenario no tiene capa de arriba (`escenarios.ts`, sin `dinamico`), y `capas.ts`, `canvas2d.ts`, `escenaEditable.ts` y `src/core` no cambiaron.
- **Indirecto, sin probar:** la corrida caliente empieza después del S10 de la fría, que B no tiene. En las frías, A no da más que B. También puede ser ruido: B11 subió igual en I1a (9,0 → 10,2) y bajó al repetir.

## 11. Repetición (decidida por Bruno el 2026-12-04, fuera de la regla; escrito antes de medir)
Los mismos dos exes (A `ea017d05…`, B `e99b2b86…`), `--base-interfaz`, 3 bloques, fría y caliente.
1. Pasa todo: se cierra con «no pasó en la 1.ª (B11 máx. 8,9 → 10,4), pasó en la repetición; causa no probada».
2. Falla cualquier fila, B11 incluida, o S6–S10 o P1 dan «repetir»: frenar sin cerrar; decide Bruno (la opción B es medir A sin S10).

## 12. Repetición (2026-12-04, 07:33–07:41): NO pasa, decide Bruno
- **B11 pasa ahora:** 8,8 → 9,3. **Falla B16 por gesto:** 8,7 → 9,9 (límite 9,7). Calientes: B 8,6 · 8,4 · 8,5 · 8,8 · 10,2 · 9,6; A 9,4 · 10,8 · 9,6 · 12,0 · 10,2 · 9,5. Regla 2 de §11: frenado.
- El resto pasa: S10 1,6 / 1,7, S9 3,5 / 3,8, S6 17,4, S7 0,3 / 0,4, S8 9,4, P1 0,6, P2 142,4 contra 142,6, F1–F3, S1–S5. Mismas condiciones; 0 `msedge` antes y después.
- **En las dos tandas, B11 y B16 suben solo en las calientes:**

| Mediana (ms) | B11 fría B → A | B11 caliente B → A | B16 fría B → A | B16 caliente B → A |
|---|---|---|---|---|
| 1.ª tanda | 9,35 → 9,15 | 8,9 → 10,4 | 9,85 → 9,55 | 9,75 → 9,75 |
| Repetición | 8,9 → 8,9 | 8,8 → 9,3 | 9,0 → 9,25 | 8,7 → 9,9 |

- En la fría, A da lo mismo que B: lo que cambia en Editar no lo hace más lento. La caliente corre después de S10, la única medición que B no tiene. Además, B11 caliente lleva un cuadro más en A (37 contra 36, en las dos tandas).
- **Hipótesis, sin probar:** lo que deja S10 (un Editor de 2000 y sus mosaicos, sin liberar) cuesta en la corrida siguiente. S4, S6 y S9 tampoco liberan los suyos, pero B también los tiene.

## 13. Opción B (decidida por Bruno el 2026-12-04; escrito antes del ABBA)
**Punto 1, al final de S10** (`node estado-s10.mjs` del scratchpad, por CDP, sin tocar la app; una apertura por exe; S10 es lo último de la corrida):

| Al terminar «Probar la fase Interfaz» | A I2 (`ea017d05…`) antes | A con `soltar()` (`fbdd4a6e…`) después | B `5cd8845` (sin S10), referencia |
|---|---|---|---|
| Relojes pendientes, al terminar / a 1,5 s | 0 / 0 | 0 / 0 | 0 / 0 |
| Cuadros (`requestAnimationFrame`) pendientes | 0 / 0 | 0 / 0 | 0 / 0 |
| Heap JS sin GC, usado / total | 35,9 / 104,0 MB | 35,2 / 93,8 MB | 43,8 / 116,5 MB |
| Heap JS después del GC (al abrir: 3,1) | 7,5 MB | 7,6 MB | 7,5 MB |
| Canvas vivos después del GC (al abrir: 55) | 55 | 55 | 55 |

- **Regla 4: no aplica.** Ningún reloj pendiente después de 1 s.
- **El punto 1 no prueba la hipótesis.** S10 no deja nada vivo en JS que sobreviva al GC, y B sin S10 termina con más basura sin recolectar que A. Lo que suelta `soltar()` es memoria de canvas (mosaicos con ancho 0), que está fuera del heap JS. Y el conteo de canvas fuerza un GC, así que no ve los que todavía no se recolectaron.
- **Arreglo** (commit `01c7afc`, solo banco): `lienzoAl31` devuelve `soltar()` (`liberarCache`, sin escena ni capa dinámica, lienzo 0×0). Al terminar, S10 llama a `desconectar`, comprueba que no quedan parpadeo ni relojes, dibuja hasta que no queda ningún cuadro pendiente y suelta. La llamada va con el código de I2.

**ABBA nuevo** (uno solo): A `fbdd4a6e…` contra el mismo B `e99b2b86…`, `--base-interfaz`, 3 bloques, fría y caliente. Topes de §7, sin cambios. «B11 caliente vuelve a 36»: la mediana de los cuadros de B11 en las calientes de A (la del banco: la 4.ª de 6) es 36, como en B. En las tandas anteriores fue 37 (A: 37 · 37 · 37 · 38 · 37 · 36 y 37 · 36 · 37 · 36 · 37 · 37; B siempre 36).
1. Pasa todo y vuelve a 36: se cierra I2 con /bornera-cierre.
2. Pasa todo y sigue en 37: frenar y avisar.
3. Falla alguna fila: frenar; después, medir I2 sin S10 (opción A).

## 14. ABBA nuevo (2026-12-04, 09:48–09:57): NO pasa, decide Bruno
- **Fallan B1 2.º, B2 2.º y B8 máx.** B2 2.º no cuenta (regla de B2, `plan-T37.md`), pero quedan dos filas. Regla 3 de §13: frenado, sin cerrar ni commit de I2. Lo que sigue es la opción A (medir I2 sin S10).
  - B1 2.º 51,9 → 57,1. Calientes: B 58,2 · 51,7 · 48,7 · 52,1 · 48,9 · 54,0; A 61,7 · 53,0 · 49,6 · 49,6 · 65,1 · 61,3. Frías: B 70,4 · 50,2 · 65,4 · 53,5 · 51,6 · 53,9; A 53,2 · 61,4 · 49,5 · 52,7 · 55,3 · 51,7.
  - B8 máx. 3,5 → 4,7. Calientes: B 3,5 · 3,2 · 6,6 · 3,1 · 6,1 · 3,4; A 6,3 · 4,7 · 3,9 · 4,7 · 4,0 · 7,8. Frías: B 3,2 · 3,2 · 3,4 · 3,1 · 3,6 · 3,2; A 3,3 · 5,5 · 3,4 · 3,2 · 3,7 · 3,6.
  - B2 2.º (informa) 10,5 → 11,7. Calientes: B 10,4 · 10,6 · 13,1 · 10,2 · 12,8 · 10,4; A 10,0 · 10,5 · 13,2 · 12,9 · 13,2 · 10,4.
- **Ahora pasan B11 y B16:** B11 máx. 10,3 → 8,9 (baja); B16 por gesto 8,7 → 9,3. **B11 caliente vuelve a 36 cuadros:** A 36 · 36 · 36 · 36 · 43 · 36 (B 36 · 36 · 37 · 36 · 37 · 37). En §13 escribí «la 4.ª de 6», pero el script usa el promedio de las dos del medio; A da 36 con las dos.
- El resto pasa: S10 1,6 / 1,7, S9 3,4 / 3,6, S6 17,5, S7 0,3 / 0,4, S8 9,4, P1 0,6, S1–S5 y el cierre de S. 0 `msedge` antes y después.
- **Lectura, sin probar:** en esta tanda B también tuvo picos (B1 fría 70,4, B11 caliente 12,0, B8 caliente 6,6), y cada tanda falla en otras filas: 1.ª B11, 2.ª B16, 3.ª B1 2.º y B8. La subida de B11 y B16 en las calientes desapareció con `soltar()`, pero la tanda no pasa.

## 15. Revisión del diff en Editar (Bruno, 2026-12-04): se cierra sin medir más
¿I2 suma trabajo en cada cuadro de Editar (B1, B8, B11, B16)? **No.**
- `src/editor/editor.ts:1814`, `dibujarDinamico`: una comparación, `this._disparados.length > 0`. En Editar es `SIN_DISPAROS` (vacío), así que corta ahí: no busca disparados, no recorre componentes ni pide capas.
- `editor.ts:481–487`: dos objetos por Editor al construirlo (`Parpadeo` y `ocultaParpadeo`), no por cuadro.
- `anotarDisparos` (`editor.ts:796`) y `dibujoDe` (`dibujoSimulacion.ts`) corren solo en Simular (entrar y cada operación). `salirSimulacion` corta el parpadeo.
- `vista.ts`: lee `--sim-disparo` junto con los otros colores, al crear la Vista y al cambiar el tema.
- `Lienzo.svelte`: `relojDeVentana(window)` una vez al conectar el editor.
- `resaltado.ts`, `escena.ts`: solo se usan con lo disparado (Simular).

Veredicto (Bruno): **ABBA no pasa en 3 tandas, cada vez en una fila distinta, en frío igual; causa supuesta: ruido de la PC** (mismo criterio que T46). Se cierra I2 con `soltar()` de S10 (`01c7afc`).

## 16. Cierre (2026-12-04)
- **Verificado:** `npm test` 3254, check sin errores, `cargo test` 7, humo 1509 de 1509, `npm run bench` completo sin cuadros lentos (F1 3,3 ms), acentos vacíos y 0 `msedge`.
- **Pendiente:** S10 en la netbook (tope 33 ms) va en C1, con S9 y F6/F8. D-I2-5 está probado con test y con la preferencia simulada en Edge, pero falta apagar de verdad «Efectos de animación» en Windows y mirar que no parpadee: va en C1, en la netbook (`plan-fase-interfaz.md`).
- **Aparte, no ahora:** el banco tarda 10 min en cortar si Edge se cae a mitad.
