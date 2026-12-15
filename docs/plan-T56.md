# T56: reloj en el motor (Temporizadores)

Base `7625a73`. **Aprobado por Bruno (2026-12-15):** D-T56-1 A, D-T56-2 B, 4 ajustes (incluidos).

## 1. Verificado
- Turno: `resolver` (`motor.ts:1428`) = `mirar` (1340; oscila por `tension`, 1389) y `mover` (1408) hasta estable; `cerrar` (1447), estable en 1453. Pausa 1437, `paso` 1672.
- El 15-16-18 sigue a `bobina` (`biblioteca.ts:1786`) → modo 1 (`motor.ts:488`): copia `tension` de KT1 (`netlist.ts:620`, sin tipo ni tiempo); el oráculo, igual (`prueba-motor.ts:392`).
- No es documento (`motor.ts:7`): entrar arma otra (`editor.ts:816`), salir la descarta (854).

## 2. Modelo
- `leerTiempo`: «5», «0,5», «0.5» → ms enteros, 100 a 3 600 000. Sin `tiempo`: 5 s.
- Netlist: la bobina KT lleva tipo y ms. Modo 7: el contacto sigue `salidas[kt]`. KT por id interno.
- `Simulacion`: `tiempo` (ms, 0 al entrar); `salidas`, `vencen` (−1 sin cuenta) por KT; `vencidos` de la operación.
- Al mover la bobina (iteración): conexión sin tensión → reposo; desconexión con tensión → 15-18. La clave de oscila suma las salidas.
- Cuentas solo en `cerrar` estable: falta (conexión: tensión sin salida; desconexión: salida sin tensión) y no hay → `tiempo + T`; no falta → −1.
- `proximo(sim)`: el menor `vence` o null. `avanzar(sim, hasta)` (entero ≥ `tiempo`): por cada momento ≤ `hasta`, los de ese ms juntos y un `resolver`; para si detiene; al final `tiempo = hasta`. En Pausa o detenida, nada.
- Paso (D-T56-2 B): en Pausa sin bobinas esperando y con cuenta, salta a `proximo` y mira; sin cuenta, como hoy. T57: botones y barra.
- Termina: una cuenta vence en `t + T ≥ t + 100 ms`. Intermitente: pulso y otra cuenta, no oscila. Nada al `.brn`.

## 3. Casos
| Bobina | Conexión | Desconexión |
|---|---|---|
| Energiza | cuenta | 15-18 ya; cancela |
| Vence | 15-18 | 15-16 |
| Desenergiza | 15-16 ya; cancela | cuenta |
| Cae y vuelve en la iteración | en 15-18: reposo y recuenta; contando: sigue | sigue |

## 4. Decisiones
D-T56-1 A: tiempo inválido, 5 s y R2 avisa. D-T56-2 B: Paso al vencimiento en T56.

## 5. Tests
`kt.test.ts` «cambia en T56» → retardo; tabla, cae y vuelve, cascada, simultáneos, cancelación, intermitente, 1 h, Pausa, Paso, detenida; reloj inyectado; `leerTiempo`; R2. Oráculo aparte (banderas e inicio). Azar: lote T55 con tiempos, `avanzar` y Paso. También: `editor/kt.test.ts:43`, humo `t55-kt.mjs:128`, `bancoTemporizadores.test.ts`. Humo `t56-reloj.mjs`.

## 6. Medición (fijada)
`simular-node --base` (worktree `7625a73`), 3×15: S6n–W2, mediana A ≤ B + máx(1 ms, 10 %); si no, frena. `--brn` iguales. X con KT, 5 s: X1 entrar, X2 200 S1, X3 vencer 100, X4 soltar y vencer; informan. JS: aviso sobre +2 KB.

## 7. Cierre
Hecho. ABBA: pasan los 8; `--brn` 14 iguales; X informa (`bench.md`). JS +2317 B (motor +2079, R12 +242; arranque igual): aviso +2 KB superado por 269 B. X: H2 en el 16 (sin R7). Humo `t56-reloj.mjs`.
