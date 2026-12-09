# Plan T52 — Sensor alimentado

Base `d7923da`. Fase 6c, D-6c-6 A. **Aprobado por Bruno el 2026-12-09:** D-T52-1 B, D-T52-2 A, D-T52-3 A y 5 ajustes (incluidos).

## 1. Hoy (verificado)
PNP = contacto `manual_enclavado` (modo 0, `pulsados`) + carga BN-BU (`enPolo`), de continua; «límite» conmuta sin BU. El relé de fases itera tras las bobinas (modo 5). Dibujo accionado: de `conducen`. Sin PNP en `no-regresion-T40` ni en `simular-node`; el lote T40 solo tiene la red (alterna, sin G); de los 13 `.brn`, solo `biblioteca2` (B1 en T1).

## 2. Modelo
- Modo 6: un elemento por sensor tras bobinas y relés, «conduce» = accionado y BN-BU encendida (T50/T51: dos potenciales distintos de un sistema con tensión o unido, uno fase, corriente aceptada). Orden natural; tope 2 × (B + F + S) + 50.
- Continua (ajuste 2): el + (L+, V+, +V) es fase y el − neutro. El PNP pide BN en fase y BU en neutro: al revés no enciende ni conmuta. Las otras cargas, igual.
- D-T52-2 A: al clic toma la alimentación del último cálculo y conmuta ahí; al soltar, abre.
- Lazo: solo por su BK no arranca; con S1 en paralelo, queda. BU por un NC de K1 que él activa: «Oscila: B1 y K1».
- Aviso (al pasar, estable, barra): «B1 no conmuta: sin alimentación». En alterna, solo el de T51 (D-T52-3 A).
- D-T52-1 B: accionado sin conducir, contacto abierto y contorno de `marcado`. No choca: lo disparado (I2) y su parpadeo son de protecciones; con espera de Pausa, solo espera; con contorno de aviso (R3, R5) va encima, como la oscilación.

## 3. Pasos
1. `simular-node`: escena W (200: G → PNP con BU a M → K1; NA de K1 a H1); los 200 conmutan en A y en B (comprobado). W1 entrar, W2 apretar los 200 B1. Script copiado al worktree.
2. `motor.ts`, oráculo y lote T52 al azar (G y T, al revés, BU suelto o por un NC; Play y Pausa).
3. Tests: G conmuta; al revés, sin BU y en T1 (un solo aviso, el de T51) no conmuta; soltar vuelve; sin alimentación con el clic abre y al volver cierra; lazos; Pausa.
4. Cambian: `sensoresValvulas` (prueba, presostato, «límite», serie), `biblioteca2.test.ts`, humo `t40` y `c1-biblioteca2` (B1 sin `accionado`, con `marcado`); el lote T40, por el oráculo. Los de `dibujoSimulacion` no cambian (suma el caso B). `no-regresion-T40`: ninguno.
5. Humo `t52-sensor.mjs`; `ideas.md`, `CLAUDE.md`, `bench.md`.

## 4. Medición (fijada antes de medir)
ABBA 3 × 15 (5 de calentamiento) contra un worktree de `d7923da`, misma sesión: S6n, S8n, Y1, Y2, Z1, Z2, W1 y W2; mediana de A ≤ B + máx(1 ms, 10 %). Si uno no pasa, freno y decide Bruno. `--brn`: solo `biblioteca2`.

## 5. Formato y fuera
`.brn` sin cambio; el estado del sensor no va. `formato-v1/` igual; `biblioteca2`: el clic en B1 no enciende K1, Y1 ni M1. Fuera: final conmutado (T53).

## 6. Cierre (2026-12-09)
Hecho. ABBA: siete pasan; W2 +1,02 ms (5,1 µs × 201 cálculos), causa conocida, solo informa (Bruno), tras `porRango` (opción A). `--brn`: solo `biblioteca2`. Ver `docs/bench.md`.
