# T55: símbolos KT (fase Temporizadores)

Base `ee216a8`. **Aprobado por Bruno (2026-12-15):** D-T55-1 a 4 A, 5 ajustes (incluidos).

## 1. Verificado
- K: bobina y contactos aparte, por etiqueta (`tipos.ts:93`, `motor.ts:488`, `prueba-motor.ts:392`, `referencias.ts:110`).
- `conmutados` (`tipos.ts:199`): lo leen `polosDe`/`esPoloNC`; `validar.ts:170`: uno, a mano, 3 bornes.
- Simular frena solo con R4 (`motor.ts:1837`). Ningún prefijo de 2 letras. Maniobra (`carpetas.ts:70`): K y auxiliares.
- `io/` igual a 0.1.9: sirve el mock de T53. `params` es `Record<string, string>`: `tiempo` va como texto («5»).
- IEC 60617: 07-15-08 operación lenta, 07-15-07 liberación lenta, 07-05-01 a 04 contactos retardados. 15/16/18: Siemens 3RP.

**Supuesto:** dibujo (IEC dio 403): conexión, recuadro con cruz junto a la bobina; desconexión, relleno; contacto, el de T53 con el arco de 07-05-01/03. IEC 61810 y 60947-5-1 no leídas. Revisa Bruno en C1.

## 2. Pasos
1. `temporizador?: "conexion" | "desconexion"`; `validar`: `conmutados` también en un seguidor de bobina con temporizador. `conmutados[]` sin cambio.
2. `kt.bobina_conexion`/`_desconexion` (A1-A2, prefijo KT) y `kt.conmutado_conexion`/`_desconexion` (15 arriba, 16 NC y 18 NA abajo, 4×4), en Maniobra.
3. R2 de **error**: el temporizador del contacto no es el de su bobina («sin» cuenta: 13-14 o 21-22 con KT, 15-16-18 con K); dos 15-16-18 con la misma etiqueta. Simular lo mira con R4. R6 no mira conmutados.
4. KT en `NOMBRES_PREFIJO`; fila «15-16-18» en las referencias; `colocar` pone `tiempo: "5"`; `ideas.md` (11-12-14 instantáneo).

## 3. Decisiones
D-T55-1 A: 4 tipos. D-T55-2 A: `accionamiento: "bobina"` + `temporizador`. D-T55-3 A: sin reloj, relé instantáneo (test «cambia en T56»). D-T55-4 A: `tiempo` en el `.brn` al colocar.

## 4. Tests
Bornes A1/A2 y 15/16/18, 15 en dos polos; reposo 15-16, con tensión 15-18, nunca los dos ni ninguno; R2 de los dos desajustes y del repetido; K1 y KT1 juntos: etiquetado, Renumerar y referencias no los mezclan; el final de T53 valida igual; los demás siguen rechazando bornes repetidos; oráculo y lote `conT55`; `.brn` con cables no abre, suelto «?» (0.1.9 real en C1). Conteos: biblioteca 54 → 58, Maniobra 9 → 13. `no-regresion-T40`: ninguno. Humo `t55-kt.mjs`.

## 5. Medición (fijada)
`simular-node --base` (worktree `ee216a8`), 3×15: S6n, S8n, Y1, Y2, Z1, Z2, W1, W2; mediana A ≤ B + máx(1 ms, 10 %). Si no pasa, frena. Sin escena nueva (la X con KT es de T56). JS estable: +2 KB estimado, freno si pasa de +3 KB.

## 6. Fuera
Reloj, Propiedades del tiempo, cuenta, falta de fase, 25-26-28.

## 7. Cierre (2026-12-15)
Hecho según §1–§4. ABBA: pasan los 8 a la 1.ª; `--brn`: 14 iguales (`docs/bench.md`). JS +3301 B (gzip +703; arranque igual): freno +3 KB superado por 301 B, aceptado por Bruno (estable, en trozos diferidos). Snapshot de relés y de corta: sin cambios (los 4 nuevos quedan fuera; ninguna definición vieja cambió). Falta: abrir en 0.1.9 real, en C1. Dibujo contra la norma: verificado a mano por Bruno (`tauri dev`, 2026-12-15), correcto.
