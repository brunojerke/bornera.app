# Plan T45 — Corto con disparo

**Aprobado por Bruno el 2026-11-28:** D-T45-1, 2 y 3 A y 6 ajustes (incluidos). Base `eb46c21`; D-6b-6, 7, 8 y 16 A.

## 1. Diseño
- **Cortan** (D-6b-7): TM, guardamotor, fusibles; `corta` en la definición del símbolo, no en el `.brn` ni en la netlist; seccionador, diferencial y térmico, false; los 49, iguales fuera de él (ajuste 4).
- **Cuándo** (M2-A): en `resolver`, donde hoy `calc.corto` detiene, con las mismas bobinas.
- **Candidatas** de cada grupo en corto G: las que cortan, cerradas, con un polo que conduce en G.
- **La corta sola:** abrir sus polos (TM y guardamotor: todos; fusible: los suyos en G, D-6b-8), recalcular: G sin dos potenciales. Abrir solo separa grupos.
- **Más cercana** (D-T45-1): BFS en G (contactos que conducen) desde las redes con potencial; polo: su red más cerca; protección: su polo más lejos; gana la más lejana (se prueban de lejos a cerca).
- **Ejemplo:** L1–L3 → Q1 → Q2 → K1 y K2 sin enclavamiento: Q1 a 0, Q2 a 1: dispara Q2; sin Q2, Q1.
- **Paralelo:** Q2 y Q3 hacia el corto: ninguna sola; dispara la de aguas arriba o se detiene. Sin protección o por cables: como hoy.
- **Dos grupos en corto** (D-T45-2): si uno no tiene quien lo corte, se detiene como hoy, sin disparar.
- **Oscila:** el disparo vacía los estados vistos y la carrera (estado = bobinas + protecciones, que solo abren); el tope cuenta solo bobinas.
- **Cascada:** cada disparo abre un polo más: disparos ≤ polos que cortan, cambios ≤ tope; termina.
- **Rearmar, reponer o cerrar sobre el corto:** dispara otra vez en esa llamada, sin lazo. Entrar con corto tras un Q: dispara al entrar.
- **Estado y dibujo:** los de T44; tras disparar, la red no queda en `--conflicto` ni sale «Cortocircuito…» (ajuste 2). **Avisos** (cada vez): «Q1 disparó: cortocircuito entre L1 y L3», «F1 fundido en L1 y L3: cortocircuito entre L1 y L3»; sin etiqueta, «Termomagnética sin…».
- **Costo:** sin corto, igual; con corto, BFS + ≤ 1 recálculo por candidata + 1.

## 2. Tests
1. Q1 → Q2: Q2; sin Q2, Q1; textos.
2. Paralelo y sin protección: se detiene (`corto.brn` igual).
3. Dispara en el estado del cambio; oscila y carrera después.
4. Cascada: dos disparos en un recálculo, en orden.
5. Rearmar, reponer y cerrar sobre el corto: dispara una vez.
6. Fusible 3P: L1 y L3, no L2; fase-neutro: solo ese polo (ajuste 3); F1 del mando L1–N (D-6b-16).
7. Diferencial, seccionador y térmico: no cortan.
8. `.brn`, historial y netlist iguales; salir y entrar: cerrado.
9. Lento y lote T45 (semilla 45). «TM entre L1 y L2» pasa a decir que dispara al entrar, con su aviso (ajuste 5).
10. `inversion-corto.brn` (sin NC): S1 y S2 disparan Q1 («…entre L1 y L3»), M1 se para, sigue; rearmar con los dos: vuelve a disparar. Humo `t45-corto.mjs` (ajuste 6).

## 3. Banco (fijado antes)
- ABBA `--exe=T45,eb46c21 --fase6 --base-fase6`, regla `plan-fase6.md` §4, PC. Solo B1 2.º y/o B4 2.º: una repetición igual, y vale; otra fila o falla otra vez: no pasa, se frena.
- Disparo en S6 (informa): Node, escena + cable L1–L2 tras el 1.er Q; 20 rearmar. Est. 0,3–0,8 ms.

## 4. Decisiones
- **D-T45-1:** A BFS (exacta en serie) · B menos redes sin tensión (dos en serie pueden empatar).
- **D-T45-2:** A se detiene sin disparar (como hoy) · B dispara las que puede y se detiene (más real; a `ideas.md`, ajuste 1).
- **D-T45-3** empate (1P en L1 y en L3): A todas (como el 3P) · B la de etiqueta menor.

## 5. Cierre (2026-11-28)
- `npm test` (3092), `npm run check`, `cargo test` y `npm run humo` (1317 de 1317, con `t45-corto.mjs`): pasan. Tests nuevos: `corto.test.ts` (25), `corta.test.ts` (instantánea de los 49 tomada en `eb46c21` antes del campo), `inversion-corto.test.ts`, editor (ajuste 2 y estado fuera del documento). Mutación a mano: sin vaciar los estados vistos o la carrera tras el disparo, falla un test cada una.
- **Netlist:** suma solo `tipo` a cada protección (dato fijo, como `comp`), para que el motor lea `corta` de la definición (ajuste 4); `corta` no está en la netlist.
- **Lento y azar:** la lenta dispara con su propio cálculo (distancias por relajación, prueba todas las candidatas y se queda con las de mayor distancia). Lote T45 (semilla 45): 23 TM, 5 guardamotores y 25 fusibles disparados, 42 fase-neutro, 10 que vuelven a disparar, 13 al entrar; los otros seis lotes, igual a la lenta.
- **Expectativas cambiadas, por el alcance aprobado:** «TM entre L1 y L2» dice que dispara al entrar (ajuste 5); el lote de T36 decía «las protecciones conducen siempre» y ahora «salvo las que disparó o fundió un corto»; la no regresión de T40 corre el motor sin disparo (ninguna protección corta) contra las instantáneas de `5aeec6a`, que no se regeneran, y suma que con disparo cada circuito cambia solo desde un paso que antes se detenía por corto (39 de 751); `inversion-corto.brn` queda afuera del corpus de `5aeec6a`, como `biblioteca2.brn`.
- `.brn` de referencia: `tests/circuitos/inversion-corto.brn` (de `inversionCorto()`, `inversion-corto.mjs`).
- **ABBA contra `eb46c21`: pasa a la primera** (S6 18,6 contra 18,5). **Disparo en S6: mediana 9,2–9,9 ms**, muy por encima de lo estimado (0,3–0,8): las barras con el mismo nombre son una red y hay 191 candidatas a distancia 0. Filtro exacto (puentes) en `ideas.md`, antes de T47. Detalle en `docs/bench.md`.
- `ideas.md`: D-T45-2 B (ajuste 1), el costo del disparo y la fase interfaz (animación al disparar, contorno distinto del de «oscila»). `plan-fase6b.md`: «Sigue T46». Sin push, tag ni publicar.
