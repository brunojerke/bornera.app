# Plan T51 — AC/DC

Base `15242f1`. Fase 6c, D-6c-2 A y D-6c-6 A. **Aprobado por Bruno el 2026-12-09:** D-T51-1 A y 5 ajustes (incluidos).

## 1. Hoy (verificado)
Ninguna definición tiene corriente (el signo de continua solo se dibuja). Una carga enciende con dos potenciales distintos de un sistema activo (o unido), uno fase (`calcular` y `encendida`). Red: sistema 0; G y T con etiqueta, uno cada uno.

## 2. Modelo
- `corrienteSalida` (con `salida`): continua en G continua, variable y conmutada; alterna en mono, variac y T 3F. Red: alterna, sin campo.
- `corriente` (lo que aceptan sus cargas; sin campo, las dos): continua en PNP y M de continua; alterna en entrada de mono y variac, primario 3F, M 3F y relé de fases.
- Llega la corriente de cada potencial fase de sus bornes (el neutro no aporta). No aceptada: apagada (un trafo así deja su secundario sin tensión).
- Aviso, como «Falta de fase» (cada paso a ese estado estable, barra de estado, sin relleno): «B1 es de continua: no anda con alterna»; mixta, «… con alterna y continua»; sin etiqueta, «Una carga sin etiqueta…». Con falta de fase a la vez (T 3F desde una G), solo «Falta de fase» (ajuste 3).
- D-T51-1 A, por fase: con M de G1 a N, L+–N es continua y L1–M alterna. Contra: con una unión fase-fase, el grupo toma su menor potencial (ejemplo en `ideas.md`).

## 3. Pasos
1. Ajuste 1: un test muestra que la huella de `no-regresion-T40` no ve los arreglos nuevos, antes del motor.
2. `tipos.ts`, `validar.ts`, `biblioteca.ts` (tabla en `biblioteca.test.ts`); `netlist.ts` (corriente por sistema y lo que acepta cada carga); `motor.ts` (sin cargas restringidas, sin costo).
3. Oráculo y azar (lote T51) con la misma regla.
4. Tests: M de continua en T1 no anda y avisa, en G1 anda; PNP en G2 conmutada enciende, en T1 no y avisa; lámpara y bobina en G1 y T1; mono desde G1; G unida; T 3F desde G1; avisos por paso y en Pausa.
5. Cambian: `motorTrifasico`, `sensoresValvulas` y `biblioteca2` (B1 apagado + aviso; el clic sigue encendiendo K1, Y1 y M1 hasta T52), `dibujoSimulacion` (sensor a G1), humo `t40` y `c1-biblioteca2`. `no-regresion-T40`: todos los que cambian, listados (ajuste 2). Humo `t51-corriente.mjs`. `ideas.md`: nota 0.1.9 (b) y el contra de A.

## 4. Medición (fijada antes de medir)
ABBA 3 × 15 (5 de calentamiento) contra un worktree de `15242f1`, misma sesión: S6n, S8n, Y1, Y2, Z1 y Z2, mediana de A ≤ B + máx(1 ms, 10 %). Si uno no pasa, se frena y decide Bruno. `--brn`: solo cambia `biblioteca2`.

## 5. Formato y fuera
`.brn` sin cambio; `formato-v1/` igual. Fuera: sensor alimentado (T52), final conmutado (T53), bobinas AC/DC.

## 6. Cierre (2026-12-09)
ABBA: 1.ª no pasa Y1 (netlist: campos en todas y arreglo por sistema), 2.ª no pasa Y2 (lista `rechazan`), 3.ª pasa los seis (`bench.md`, T51). Solo `biblioteca2` cambia; `.brn` sin cambio.
