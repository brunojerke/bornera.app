# Plan T49 — Sistemas por fuente

Base `213af9d`. Fase 6c, D-6c-9 B. **Aprobado por Bruno el 2026-12-07:** D-T49-1 B, D-T49-2 B y 6 ajustes (incluidos).

## 1. Hoy (verificado)
- `armarNetlist`: potencial = papel + nombre («L1», «T1.2U1»); las redes de un potencial se unen: cada uno está en una sola red. `enCorto`: red con 2 potenciales.
- `calcular`: grupo con 2 potenciales = corto; carga con dos distintos y uno fase, sin mirar la fuente. `cortarCorto`, por grupo.
- `secuenciaDe`: paridad de todas las fuentes juntas. Es la nota (c) de 0.1.7 (`docs/ideas.md`, «Notas para la release 0.1.7»).
- No hay `simular-node.mjs`. De los 13 `.brn`, solo `biblioteca2` tiene G y T.

## 2. Modelo
- Sistema: la red es uno; cada G o T con etiqueta, otro. La netlist suma `sistemaDe` y `sistemas`.
- Corto por potenciales (union-find): un grupo equipara sus potenciales. Dos de sistemas no unidos los unen: no es corto. Dos distintos no equiparados del mismo sistema, o de dos ya unidos: corto de todo el lazo (D-T49-1 B). Ya equiparados: no es corto.
- Carga: dos potenciales no equiparados del mismo sistema o de uno unido, uno fase. El secundario solo alimenta: H1 en 2U1–2U2 enciende.
- M y relé de fases: tres fases de su propio sistema; si no, «Falta de fase». Resuelve (c); T50 ajusta al primario. Fase-fase entre sistemas: el grupo toma su fase menor. Ej.: L1 unida a T2.2U y M1 en L1, 2V y 2W de T2: «Falta de fase».

## 3. Pasos
1. `tests/bench/simular-node.mjs`, el mismo archivo para A y B: S6n y S8n (entrar y clic de S6 y S8); Y1 e Y2 (entrar y apretar los S1 de 200 celdas: T1 → T2, G conmutada, K1 y lámpara, sin uniones). `--brn`: los 13 `.brn` en A y B.
2. `netlist.ts` y `motor.ts`; oráculo y azar con la misma regla, con G, T y uniones.
3. `sistemas.test.ts`, cables en dos órdenes y `enCorto` = `calcular` (lazos solo de cables): 2U2–N no; más 2U1–L, corto y dispara su fusible; 2U2 a dos N; A–B–C, y C–A al ya equiparado (no) o a otro (sí); H1 en 2U1–2U2 sí, en L1–2U1 no; falta de fase mezclada y fase-fase. Se actualiza `fuentesPropias` (2U1 a L).
4. Humo `t49-sistemas.mjs`; tests, check, humo.

## 4. Medición (fijada antes de medir)
ABBA por proceso contra un worktree de `213af9d` (junction a `node_modules` si falta; si en 15 min no anda, se frena). Por ítem, mediana de 3 procesos: A ≤ B + máx(1 ms, 10 %). Si uno no pasa, decide Bruno. Fila en `bench.md`. Al cerrar, los 13 `.brn` dan lo mismo.

## 5. Fuera
T50 y T51. `.brn` sin cambio de formato.

## 6. Cierre (2026-12-07)
1.er ABBA: Y1 no pasó (A 9,54, B 8,09, tope 9,09) por ordenar 600 etiquetas de sistema. Opción A de Bruno: numerar por primera aparición en los potenciales (determinista; test con los cables en otro orden). 2.º ABBA: pasan los cuatro (`docs/bench.md`). Los 13 `.brn`, iguales.
