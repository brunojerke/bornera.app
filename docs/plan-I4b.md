# Plan I4b — Redes entre hojas

**Aprobado por Bruno el 2026-12-04:** D-I4b-1 a 5 A y 3 ajustes (en 3, 7, 10 y 11). Base `c1cbacc`. Fase: fila I4b, D3 B, D15 A, S12. **SIM**.

1. **Hoy (leído):** `armarNetlist` y `redes` (`netlist.ts:307`, `redes.ts:75`) unen por ids, no por lugar; `entrarSimulacion(hoja)` (`motor.ts:1147`); sesión en el Editor activo (`editor.ts:789`); `bloqueado` traba pestañas; `validar`, `AvisosHoja`, `referenciasCruzadas` y `planRenombrarBobina`, por hoja; `CambiarEtiquetas` ya ve todas; `compararRedes` exige 1 hoja; ids únicos y cables de su hoja (`deserializar`); la escena ignora ids ajenos. **Supuestos, a probar:** contacto sin etiqueta en reposo (test); concatenar 4 × 500 < 0,5 ms (medido, en `bench.md`).
2. **Unión:** netlist de las hojas concatenadas en orden (1 hoja: la misma, idéntica). Une lo que ya une por nombre: fuentes (papel + etiqueta, L1–L3 y N, «G1.L+»), bobina y contactos, térmico y relés con auxiliares. Sin etiqueta no se asocia (test entre hojas, para I5d).
3. **Conflictos (I4b1):** R2, R4, R5 y R10 por documento (índice de etiquetas al día con cada cambio: B10 no sube). K1 bobina en 2 hojas: R4 error en las dos, nombra la otra hoja; no simula: «No se puede simular: K1 está repetida (hojas 1 y 2)». Contacto sin bobina en ninguna: R2 en su hoja; simula, en reposo. Titulares: mismas reglas que en una hoja.
4. **Sesión única** en `DocumentoAbierto`: Play, Pausa, Paso y Detener de todo. En Simular cambian las pestañas (no los comandos de hoja); la hoja que entra aplica el estado una vez; la oculta no dibuja (0 cuadros); se acciona lo visible. Sale «Simulando solo la hoja N». Disparo en hoja oculta: contorno fijo al verla y marca fija en su pestaña mientras siga disparada, hasta Detener.
5. **Referencias (I4b2):** `NA 13-14 (2: 10, 11)` si el contacto está en otra hoja. Derivadas: renombrar hoja no cambia; mover, borrar y deshacer recalculan. Renombrar bobina arrastra contactos de otras hojas (un Comando; los editores ocultos se ponen al día). Propiedades del contacto: hoja y lugar de su bobina.
6. **`.brn`:** versión 1 sin cambios. `formato-v1` y un 0.1.7 de 1 hoja: misma netlist y estados que `c1cbacc` (test). Con etiquetas compartidas entre hojas cambia, a propósito.
7. **Equivalencia:** `prueba-azar` partido en 2–4 hojas por islas de cables, mismo orden: misma netlist, estados y avisos por paso que en 1. Queda en `npm test` con 300 casos y semilla fija; 8000 una vez al cerrar, 0 diferencias. `inversion-potencia` en 2 hojas igual.
8. **Medición (fija):** ABBA `--interfaz --base-interfaz`, A = I4b, B = `c1cbacc`; B1–B16, S1–S11 y P2 con la regla de I4a. S12 con la de S6 (mediana ≤ 54,5; máx. ≤ 60,0) y, por D13, S12 ≤ 1,5 × S6 de A. `netlist-node`: máx. A ≤ B + máx(1 ms, 10 %); 5 ms informa. Sin `msedge`, otra Bornera ni servidor.
9. **Tests:** unión, conflictos, sin etiqueta, Simular con pestaña cambiada y 0 cuadros ocultos, marca de pestaña, 0.1.7. I4b2: referencias, renombrar entre hojas; humo `i4b-redes.mjs` (pulsar en la 1 y ver la 2, K1 doble).
10. **Partir:** I4b1 = 1–4, 6–8 (`sim/`, avisos, sesión); I4b2 = 5 y humo. Commit y ABBA cada una.
11. **Decidido:** hoja por número `2:` (D15); contacto sin texto en el lienzo; disparo oculto sin parpadeo.

## 12. I4b1, durante la tarea (2026-12-04)
- **Supuestos probados:** contacto sin etiqueta en reposo, también con una bobina sin etiqueta con tensión (`sim/hojas.test.ts`); unir 4 hojas de 500, mediana 0,05 ms y máx. 0,06 ms en Node (`netlist-node.mjs`, fila nueva que informa).
- `hojasUnidas` concatena componentes y cables en el orden de las hojas; con una sola devuelve la misma hoja: un archivo de una hoja (corpus `formato-v1` y los `.brn` de la 0.1.3 a la 0.1.7) simula exactamente como en `c1cbacc` (`tests/circuitos/hojas-v1.test.ts`).
- `EtiquetasDocumento`: guarda solo lo que cuenta entre hojas (bobinas, térmicos, relés, titulares y fases numeradas); cada cambio anota en las otras hojas las etiquetas tocadas, y la hoja que no se ve las recalcula al volver (`ponerAlDiaOtras`). Un comando de hoja lo rearma. 600 cambios al azar: igual que rearmado.
- R4 entre hojas nombra la hoja del otro: «Otra bobina de contactor ya se llama K1 en la hoja 2.» (aviso con `hoja`, contada desde 0).
- Prueba al azar (`hojas-azar.test.ts`, semilla 4402): `prueba-hojas.ts` corta las redes con una fuente y une cada parte con todas las fuentes de su red (si estaba en corto, la parte también); las demás redes van enteras a una hoja. R10 entre hojas no sale al azar (no hay Fase «L»): test explícito.
- La sesión pasa al editor que entra (`conectarSimulacion`); el que sale vuelve a su dibujo de Editar. Un disparo en otra hoja no pide cuadros ni parpadeo; al verla, contorno fijo. Ctrl+AvPág anda en Simular.
- S12 (`medirS12`): la escena de S6 en 4 hojas con celdas enteras (504, 504, 504 y 488; `potenciaEnHojas`), entrando desde la Hoja 1 con `medirEntrada`, como S6: unidas, la misma netlist que S6.
- Humo `i4a-hojas` §9: sin «Simulando solo», las pestañas andan en Simular y Ctrl+AvPág cambia de hoja con la misma sesión. Una corrida dio 1 MAL en §11 (no llegó `Inspector.targetCrashed`); la repetición, 55 de 55.

## 13. I4b1, ABBA contra `c1cbacc` (2026-12-04): ninguna tanda pasa completa; Bruno lo da por ruido
- A `e5c1f6a7…`, B `8bb4fdeb…` (worktree de `c1cbacc`). Detalle en `docs/bench.md`.
- **1.ª:** no pasa la no regresión de S6 (17,4 → 19,9; límite 19,2): suben los máximos con picos sueltos; las medianas de cada corrida, iguales. B2 2.º «sube» y por T37 solo informa.
- **Repetición:** S6 pasa (17,6 → 18,3); no pasa B5 2.º (2,3 → 3,5), que en la 1.ª dio 3,5 → 2,5.
- **S12 pasa en las dos:** 13,4 y 13,5 (tope 54,5); ≤ 1,5 × S6 de A. `netlist-node` pasa (A 5,58 y 5,75 contra B 7,93 y 6,79); unir 4 × 500, 0,05 ms.
- Por la regla (una repetición; si no pasa, frenar) decidió Bruno: «ABBA vs c1cbacc: ninguna tanda pasa completa (1.ª S6 máx, repetición B5 2.º); medianas iguales, B5 2.º fila ruidosa conocida (I4a), diff sin I4b en el camino de deshacer → causa supuesta: ruido (criterio I2)». Se cierra I4b1.
- **Verificado:** 8000 casos al azar, 0 diferencias (7902 con varias hojas, 4639 con corto entre hojas, 2485 con disparo entre hojas).
- **También verificado:** `npm test` 3392 (151 archivos), check sin errores, `cargo test` 7, acentos vacíos, humo 1585 de 1586: el MAL era la lista de filas de `i1b-probar-interfaz` sin S12 (arreglada, 13 de 13). `i4a-hojas` falló una vez en §11, cortar y recuperar (no llegó `Inspector.targetCrashed`); repetido, 55 de 55.

## 14. Cierre de I4b1 (2026-12-04)
- **Hecho:** puntos 1–4 y 6–8: unión por nombre entre hojas, R2, R4, R5 y R10 por documento (K1 repetida entre hojas no simula), sesión única con la marca fija en la pestaña con disparo (punto 4, D-I4b-5 A), `.brn` sin cambios, prueba al azar y S12.
- **Para I4b2:** referencias cruzadas entre hojas (punto 5), renombrar la bobina con contactos en otras hojas, humo `i4b-redes.mjs` (pulsar en la 1 y ver la 2, K1 doble, la marca de la pestaña) y su ABBA.
- **Pendiente para C1 (netbook):** S12 con el tope de la netbook (300 ms).
