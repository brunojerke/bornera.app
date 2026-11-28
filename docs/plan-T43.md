# Plan T43 — Motor como carga

**Aprobado por Bruno el 2026-11-28** con 5 ajustes (incluidos). Base `bc1aa2d`. De `plan-fase6b.md` (fila T43; D-6b-2 A, D-6b-12 A, D-6b-13 A).

## 1. Hoy (verificado en `bc1aa2d`)
- `cargasDe` da vacío en `motor.trifasico` (U V W) y `motor.estrella_triangulo` (U1 V1 W1 / U2 V2 W2): no es carga ni conduce. Sus bornes cuentan en `otrosEnRed`: una red con un M nunca entra en «cargas en serie».
- El corto sale de contactos que unen redes con dos potenciales; una carga no une redes.
- Escena de S6: cada M va después de K1 y K2, abiertos al entrar: los 95 quedan quietos. K1 lleva (L1, L2, L3) a (U, V, W); K2, (L3, L2, L1).

## 2. Diseño
- **Netlist:** `motores`, en el orden de la hoja: componente, etiqueta, de 3 o de 6 bornes y la red de cada borne (−1 sin cable). No entran en `cargas`: sus bornes siguen como «otros» (sin «cargas en serie» nuevas; una lámpara en serie con un M sigue sin avisar). `motor.continua` no cambia (carga A1-A2).
- **Giro** (`Simulacion.giros`, por motor: 1 horario, −1 antihorario, 0 quieto), del último cálculo, como `encendidas`. Fases de U, V y W (U1, V1 y W1 en el de 6): tres fases distintas → gira; sentido por la paridad de las inversiones de sus índices de potencial (orden natural, L1 < L2 < L3): **par = horario**, impar = antihorario. IEC 60034-8: U1-V1-W1 en L1-L2-L3 gira en sentido horario mirando el eje del lado de accionamiento; las rotaciones cíclicas son la misma secuencia y cambiar dos fases la invierte.
- **Falta de fase:** 1 o 2 fases distintas (el neutro no cuenta) → quieto y «Falta de fase en M1» (sin etiqueta: «Falta de fase en un motor sin etiqueta»). **Ajuste 1:** avisa en cada paso de gira o quieto a falta, en estado estable (como serie), no una vez por entrada. Sin fases → quieto, sin aviso.
- **6 bornes** (D-6b-13 A), por grupos después de los contactos: estrella = U2, V2 y W2 en un grupo; triángulo = U1-W2, V1-U2 y W1-V2. Si no, quieto y sin aviso.
- **Flecha fija** solo en Simular: arco dentro del círculo, horaria; la antihoraria, espejada; con el componente espejado se usa la otra (horario en pantalla). Nada al `.brn` ni al historial. **Si no cabe a ≥ 0,1 de nombres y textos, se frena y se consulta.**
- **Fuentes mezcladas** (D-6b-12): se ordenan por nombre y pueden girar mal; limitación anotada en `ideas.md` hasta la 6c.

## 3. Tests
1. Pares → horario; impares → antihorario.
2. Sin «Cortocircuito» ni «Cargas en serie»: M de 3 en L1-L2-L3, estrella con centro flotante, triángulo, dos M en paralelo.
3. 1 fase, 2 fases, L1-L1-L2 y L1-L2-N (ajuste 2) → falta de fase; sin fases o solo N → quieto, sin aviso. Perder, recuperar y volver a perder una fase → dos avisos (ajuste 1).
4. Estrella y triángulo con la misma alimentación → mismo sentido; sin puentes o con 2 de 3 → quieto, sin aviso.
5. `inversion-potencia`: S1 horario, S2 antihorario; al salir, sin giro; documento e historial iguales.
6. `motor.continua` como antes: carga A1-A2, sin flecha ni aviso de fases (ajuste 4).
7. `rotulos.test.ts`: los 49 en las 8 orientaciones, también contra las flechas; caja del M como en `c516f44`. `formato-v1/` y `npm run circuito` iguales.
- Humo `t43-motor.mjs` (1024×600).

## 4. Banco (fijado antes de medir)
- ABBA `probar-webview2.mjs --fase6 --base-fase6` contra `bc1aa2d`, regla vigente (`plan-fase6b.md` §3).
- **S6, topes sin cambio:** mediana de las calientes ≤ 54,5 ms, máx. ≤ 60,0 aparte, no regresión A ≤ B + máx(1 ms, 10 %). Estimación: +0,2–0,5 ms (netlist y 95 M por cálculo; sin flechas al entrar).
- **Repetición:** si fallan solo B1 2.º o B4 2.º (ruido conocido), se repite el ABBA completo una vez y vale la 2.ª. Si falla otra fila, «no pasa». La regla no se cambia después de medir.
- **Ajuste 3:** una medición sin tope del cálculo de la escena de S6 con los 95 M girando (K1 cerrado), anotada en `docs/bench.md`. La controla S7 en T47.

## 5. Cierre (2026-11-28)
- `npm test` (2964), `npm run check`, `cargo test` y `npm run humo` (1280 de 1280, con `t43-motor.mjs`): pasan. Lento y azar al día: la simulación lenta calcula el giro por rotaciones y el lote al azar de T43 (semilla 43) cubre horario, antihorario, estrella, triángulo, 6 sin puentes y falta dos veces. La no regresión de T40 deja afuera solo lo que suma T43 (aviso y giros) y sigue igual.
- Flecha: a 0,271 de «M» y «3~» y a 0,287 del círculo; nombres de bornes, sin cambios (0,250 en el motor trifásico).
- **ABBA contra `bc1aa2d`: pasa a la primera** (S6 18,4 contra 19,1). Los 95 M girando: recálculo 0,07 ms (mediana). Detalle en `docs/bench.md`.
- `plan-fase6b.md`: «Sigue T44» (ajuste 5). Sin push, tag ni publicar.
