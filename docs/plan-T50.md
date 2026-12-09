# Plan T50 — Secundario condicionado y primario trifásico

Base `f54853f`. Fase 6c, D-6c-7 A. **Aprobado por Bruno el 2026-12-09:** D-T50-1 A, D-T50-2 A y 4 ajustes (incluidos).

## 1. Hoy (verificado)
- La salida de G y T da potencial fijo (`potRed` en `preparar`): con el primario suelto el secundario tiene tensión.
- La entrada de mono, variac y conmutada es carga (se rellena) y no condiciona; el trifásico no tiene carga (D-B11).
- Sentido: paridad dentro del sistema, sin signo. De los 13 `.brn`, solo `biblioteca2` tiene T (primario directo a L1-N).

## 2. Modelo
- Activo, por cálculo: red, continua y variable siempre. Mono, variac y conmutada con la entrada encendida: dos bornes en potenciales distintos de un mismo sistema activo (o unidos), uno fase (dos en la misma fase: apagado). Trifásico: tres fases de un sistema en 1U-1V-1W (regla del M). Inactivo: sus potenciales no existen.
- Cola: las de entrada fija por cables se encienden en `preparar`. En el cálculo, al encenderse un sistema se revisan solo los T cuya entrada puede tocar (por cables y contactos). Con un corto o una unión fase-fase (no monótonos), pasadas desde apagado, como el oráculo.
- Signo (D-6c-7): red +1; trifásico, secuencia del primario × signo de su sistema. M y relé de fases: paridad × signo.
- Primario 3F: lista como `motores`; alimentado se rellena; con 1 o 2 fases, «Falta de fase en T1» (D-T50-1 A: secundario sin tensión).
- D-T50-2 A: el corto en un secundario va a `ideas.md`.

## 3. Tests que cambian a propósito
- `fuentesPropias`: «una carga en la salida enciende sin tensión en la entrada» (D-B2 A) → T1, T2, T3 y G3 apagadas sin entrada; G1 y G2 igual.
- `sistemas`: los cuatro de «M y relé de fases…» (T2 sin primario) llevan el primario a L1-L2-L3.
- `motor-azar` (lote T49: T2 con primario) y `no-regresion-T40` (los que cambien, listados).

## 4. Pasos
1. `simular-node`: escena Z (200 celdas: trifásica → Q → T 3F → T 3F → KM → M, mando en el 2.º); Z1 entrar, Z2 apretar los 200 S1.
2. `netlist.ts`, `motor.ts` (`diagnosticoSistemas`: pasadas y encolados); oráculo por pasadas; azar con un lote T50.
3. Tests: horario; dos fases cruzadas → antihorario; encadenados; sin primario → M quieta; falta; misma fase; mono por pulsador; corto en secundario apagado; cadena de 50 T (tiempo informado).
4. Relleno del 3F; humo `t50-*.mjs` (con los encolados de Z); `ideas.md` (nota 0.1.9).

## 5. Medición (fijada antes de medir)
ABBA de 3 procesos × 15 vueltas (5 de calentamiento) contra un worktree de `f54853f`, misma sesión. S6n, S8n, Y1, Y2, Z1 y Z2: mediana de A ≤ B + máx(1 ms, 10 %). Si uno no pasa, se frena y decide Bruno. `--brn`: los 13 iguales o listados.

## 6. Fuera
AC/DC (T51), sensor (T52). `.brn` sin cambio de formato.

## 7. Cierre (2026-12-09)
Z2 no pasa (17,69 / 11,87 ms, tope 13,06): causa conocida, opción C de Bruno (`bench.md`, T50). El resto pasa; 13 `.brn` iguales.
