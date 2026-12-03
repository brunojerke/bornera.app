# Plan fase 6b — Simular la potencia

**Aprobado por Bruno el 2026-11-28:** D-6b-1 a D-6b-5 A, la A en D-6b-6 a D-6b-17 (§4) y 5 ajustes (incluidos). Base `c516f44`. Sale en `0.1.7`. De `plan-fase6.md` §6 y de «6b» en `ideas.md`.

## 0. Alcance (D-6b-2 A)
- **Entra:** M gira con sentido (3 y 6 bornes, estrella o triángulo); falta de fase con aviso; abrir y cerrar a mano TM, diferenciales (D-6b-4), guardamotor y seccionador; térmico que dispara y se rearma; fusible (D-6b-5); corto que dispara la protección de aguas arriba; nuevos: relé de control de fases (falta de fase y secuencia, al instante) y de sobrecorriente (D-6b-3).
- **Fuera:** variador y arrancador (Automatización); fuga con PE; disparo por falta de fase (con retardo: temporizadores).
- **Solo de Simular** (ajuste 2): «abierta», «disparada» y «fundido» no van al `.brn` ni al historial; al salir se borran, como los pulsadores.
- **6c**, después de 6b y antes de temporizadores (plan aparte): sistemas por fuente, secundario condicionado al primario, AC/DC (sensor PNP en continua).
- **Pasa cuando:** en `inversion-potencia.brn` M1 gira en los dos sentidos y F2 disparado lo para; K1 y K2 sin enclavamiento disparan Q1 y sigue; un estrella-triángulo a mano pasa a triángulo con el mismo sentido; `npm run circuito` con base nueva; `formato-v1/` abre igual.

## 1. Estado en `c516f44`
**Verificado** (leído en el código):
- **Protecciones:** `proteccion`, un NA por polo sin accionamiento; el motor las da cerradas (modo 3); no son `pulsables`. Sin abierta ni disparada. Cerradas, con `primitivasAccionado`; fusibles y térmico, un dibujo. El clic busca por componente: sin zonas (polo, botón).
- **Térmico:** sus polos conducen siempre; 95-96 y 97-98 (`termico`) quedan en reposo (modo 2); R2 avisa el contacto sin su F.
- **Motor trifásico:** `carga` de 3 o 6 bornes; `cargasDe` da vacío: no es carga ni conduce; sus bornes son «otros» (sin falsas «cargas en serie»). Potenciales en orden natural (L1 < L2 < L3; T1.2U < T1.2V). `motor.continua`: carga A1-A2, como lámpara.
- **Corto:** un grupo con dos potenciales detiene en el estado en que aparece (M2-A), red en `--conflicto`, «Cortocircuito entre L1 y L2». No mira protecciones.
- **Falta:** estado por componente, clic y marca; disparo por etiqueta para 95-96/97-98; motores en la netlist (giro, conexión, falta de fase); abrir la protección que corta el corto.

**Supuesto:** el disparo cuesta un recálculo por protección candidata, solo con corto; los 95 M de S6 entran en la no regresión; un `.brn` con símbolos nuevos no abre en 0.1.6 (nota (d); se verifica en C1). *(29-nov, C1: verificado, `ideas.md`.)*

## 2. Tareas
Una por sesión; cierran con `bornera-cierre`, humo `tNN-*.mjs`, lento y azar al día y ABBA (§3) contra el commit anterior.

| Tarea | Qué | Opus |
|---|---|---|
| T41 | Rótulos de los 6 de la 0.1.6 (TM 1P–4P, guardamotor, M trifásico) sin mover bornes; fuera `EXCEPCIONES`. ABBA contra `c516f44` | medio |
| T42 | Ocios cortos de la copia por partes en WebView2: causa y, si hace falta, plazo propio (como el de `8ad3886`) | alto |
| T43 | Motor como carga: gira con tres fases distintas, sentido por paridad (D-6b-12); 6 bornes por los puentes (D-6b-13); «Falta de fase en M1»; flecha fija | xhigh |
| T44 | Protecciones a mano: estado en `Simulacion`; clic abre y cierra Q; diferencial (D-6b-9); fusible (D-6b-8); al entrar (D-6b-11). Térmico disparado: sus polos siguen cerrados, solo abre 95-96 y cierra 97-98 (corta por el mando); guardamotor disparado: abre sus polos (ajuste 1). Abierta: dibujo abierto; disparada: además contorno rojo y aviso (ajuste 3, D-6b-10) | xhigh |
| T45 | Corto con disparo (D-6b-6, 7 y 16): abre la que lo corta y sigue; «Q1 disparó: cortocircuito entre L1 y L2»; sin protección, se detiene. `.brn` de referencia: K1 y K2 sin enclavamiento | xhigh |
| T46 | Relé de control de fases (D-6b-14, secuencia de T43) y de sobrecorriente; los dos como D-6b-14: relé + contactos por la etiqueta (ajuste 4). Definición, bornes, rótulos, paleta | alto |
| T47 | Banco: «Probar la fase 6b», S7 y S8 (D-6b-15), `--fase6b` | alto |

**Avance.** **Sigue C5.**
- **C4 cerrada (2026-12-03).** Solo docs. `arquitectura.md`: nota de cierre de 6b (qué simula, 53 símbolos, C1–C3) y orden nuevo en «Hoja de ruta por fases». `ideas.md`: orden 6b → Interfaz → 6c → temporizadores → Fluídica → Automatización industrial → instrumentos y analógicos; «Fase interfaz» después de 6b y antes de 6c, con el orden aprobado (barra y botones de simular, Propiedades, varias hojas); entrada nueva «Fluídica (fase propia)»; nota (a) verificada. P2 de la netbook sigue pendiente.
- **C3 cerrada (2026-12-03).** Netbook y PC el mismo día: **pasa** (`docs/bench.md`). Netbook: S6 104,5, P1 3,8, S7 0,6 / 0,9, S8 44,0 (88 % del tope, la más justa). B10 129,5 informa (6a 118,6). Filas 2, 3a y 3b pasan (Bruno). Pendiente: P2 de la netbook subió 44 % (`ideas.md`).
- **C2 cerrada (2026-11-29).** Commit `622d66b` «Versión 0.1.7-alpha.1» (package.json, package-lock.json, Cargo.toml, Cargo.lock, tauri.conf.json; WiX `0.1.7.1`). Tests, check, `cargo test` y humo (1370) en verde. Hoja `docs/netbook-fase6b.md` (≤ 8 KB): fila 0 (`.msi` encima de la 0.1.6), fila 1 («Probar la fase 6b», S6, P1, S7, S8 con topes de la netbook), fila 2 (biblioteca 2), fila 3 (`inversion-fases.brn` y `inversion-corto.brn`), la PC el mismo día con sus topes. Con autorización de Bruno: push de main (`726f2de..5153d6d`, `tests.yml` en verde) y tag `v0.1.7-alpha.1` sobre `622d66b`; `release.yml` en verde, **borrador** (Draft, prerelease) con `Bornera_0.1.7-alpha.1_x64_en-US.msi`, `.deb` y `.AppImage`. **Sin publicar** (otra autorización, no es parte de C2).
- **C1 cerrada (2026-11-29)** (`docs/plan-C1-fase6b.md`, A en D-C1-1 a 4 y 7 ajustes). Base `inversion-fases` en `npm run circuito`: el `mano-fases.brn` de Bruno, dibujado desde cero, da la misma partición (21 redes, 63 bornes). Prueba a mano del §0: pasa (dos sentidos, F2 lo para, K1+K2 sin enclavamiento disparan Q1 y sigue, estrella → triángulo con la misma flecha). `formato-v1/` sin cambios y su test pasa. Nota (d) verificada en `v0.1.6` (y la (a)): `ideas.md`. Humo `c1-fase6b.mjs`. **ABBA final contra `c516f44`: pasa a la primera**; S6 18,5 contra 19,0, S7 0,2 / 0,4, S8 9,9 (`docs/bench.md`).
- **T47 cerrada (2026-11-29)** (`docs/plan-T47.md`, A en D-T47-1 a 3 y 6 ajustes). «Probar la fase 6b» = «Probar la fase 6» + S7 y S8 al final (solo el motor, escena de S6); `--fase6b` (A 6b, B 6) y `--base-fase6b` (las dos 6b, para C1); topes de la PC en `compararB.mjs` (`TOPES_S7S8_PC`, regla de S6). S8, el peor caso de T45: 191 candidatas por clic (contador de diagnóstico en el motor). Humo `t47-probar-fase6b.mjs`. AA `7d2e7bd` todo igual; repetición del ABBA de T46 (Bruno): falla B5 2.º; T46 aceptado como ruido en los máximos. S8 exploratoria pasa: **filtro de puentes no se hace**. **ABBA contra `ac518eb`: pasa a la primera**; S7 0,2 / 0,4 ms, S8 9,8 ms (máx. 11,5; tope 16,7), S6 18,1 contra 18,4. Netbook de S7 y S8: en C3.
- **T46 cerrada (2026-11-28)** (`docs/plan-T46.md`, opción 2 de contactos, 53 símbolos y 4 ajustes). Relé de control de fases (L1 L2 L3, sin N): no conduce ni es carga; accionado con tres fases distintas en secuencia directa (paridad de T43), su estado sale de cada cálculo e itera con las K en orden natural (un 11-12 que corta su medición: «Oscila: F3»); solo en `Simulacion.fases`. «Falta de fase en F3», «Secuencia invertida en F3», solo en el estado final. Relé de sobrecorriente: como el térmico (polos siempre cerrados, clic dispara y rearma, «F4 disparó (sobrecorriente)»), `corta: false`. Los dos con NA 11-14 y NC 11-12 por la etiqueta; cruzadas, reposo y R2. `.brn` de referencia `tests/circuitos/inversion-fases.brn`. Lento y lote T46 (semilla 46). Humo `t46-reles.mjs`. **ABBA contra `7d2e7bd`: no pasa** (1.ª: B1 2.º y S4 máx.; repetición en T47: B5 2.º; AA `7d2e7bd` todo igual): causa supuesta, ruido en los máximos; aceptado por Bruno el 29-nov (`docs/bench.md`). S6 18,0 contra 19,3; costo del relé en S6, dentro del ruido.
- **T45 cerrada (2026-11-28)** (`docs/plan-T45.md`, D-T45-1, 2 y 3 A y 6 ajustes). Donde un corto detendría (M2-A) dispara la protección que lo corta sola, la más lejana a la fuente (BFS); empate, todas; un grupo sin ninguna, se detiene como antes sin disparar. `corta` en la definición (TM, guardamotor, fusibles; seccionador, diferencial y térmico, false; los 49 iguales fuera de él); la netlist suma solo `tipo`. Fusible: las fases en corto. Estado de T44; tras disparar, sin `--conflicto` ni «Cortocircuito». Avisos «Q1 disparó: cortocircuito entre L1 y L3», «F1 fundido en L1 y L3: cortocircuito entre L1 y L3». `.brn` de referencia `tests/circuitos/inversion-corto.brn`. Lento y lote T45 (semilla 45). Humo `t45-corto.mjs`. ABBA contra `eb46c21`: pasa a la primera. Disparo en S6: 9,2–9,9 ms (estimado 0,3–0,8; 191 candidatas): filtro en `ideas.md`, antes de T47.
- **T44 cerrada (2026-11-28)** (`docs/plan-T44.md`, opción 1 para el guardamotor y 6 ajustes). Estado solo en `Simulacion` (`protecciones`, `fundidos`; no va al `.brn`, al historial ni a la netlist; al entrar, todo cerrado). TM y seccionador abren y cierran; diferencial: palanca y botón «T» dibujado; guardamotor: bloque de disparo y palanca; fusible: el polo tocado; térmico: clic en F o en 95-96/97-98, dispara sin abrir sus polos (corta el mando). Zonas en coordenadas del símbolo (`aLocal`, `zonaDisparo`). Disparada o fundida: dibujo abierto + contorno `--conflicto` + aviso («F2 disparó (sobrecarga)», «Q1 disparó (prueba)», «F1 fundido en L2»); rearmar o reponer borra el aviso. Humo `t44-protecciones.mjs`. ABBA contra `31a5949`: pasa a la primera; clic en un Q en S6, 0,15 ms (mediana, sin dibujo). Pendiente en `ideas.md`: dibujar el polo fundido.
- **T43 cerrada (2026-11-28)** (`docs/plan-T43.md`). El motor trifásico es carga aparte de la netlist (`motores`): gira con tres fases distintas, sentido por paridad (par = horario, IEC 60034-8), el de 6 solo en estrella o triángulo, «Falta de fase en M1» en cada paso a falta; flecha fija en Simular (espejado, la otra). Sin «Cortocircuito» ni «cargas en serie» nuevas (no regresión de T40 igual). Humo `t43-motor.mjs`. ABBA contra `bc1aa2d`: pasa a la primera. Limitación D-6b-12 en `ideas.md`.
- **T42 cerrada (2026-11-28)** (`docs/plan-T42.md`). No eran ocios cortos: en ~1 de cada 15 procesos de WebView2 el ocio casi no llega y cada paso esperaba el timeout de 1 s (2 de 30: 89 de 103 pasos por timeout, ~4 s por copia). Arreglo E (Bruno): `TIMEOUT_OCIO_MS` = 100. Tests con reloj inyectado (≤ 0,6 s simulados, ningún paso > 2 ms); humo `t42-ocio.mjs`. ABBA contra `8d21b77`: la 1.ª no pasa (B4 2.º 8,6 → 10,3), la 2.ª, con la regla fijada antes de repetir, pasa; control de 30 procesos con E: pasa (`docs/bench.md`, T42). Pendiente en `ideas.md`: causa del ocio que no llega y H2 (60 Hz).
- **T41 cerrada (2026-11-28).** Solo dibujo: `Borne.nombreAdentro` (opcional, por defecto 0,5; no va al `.brn` ni a la netlist), los 1-3-5-7 de las TM y el guardamotor entran 0,3 y la cruz de automático mide ±0,2; la W del motor trifásico, con `ladoNombre: "derecha"`. Bornes, ids y `.brn` sin cambios. Distancia final: TM 1P–4P y guardamotor 0,243; motor trifásico 0,250 (iguales en las 8 orientaciones, reposo y accionado). `rotulos.test.ts` sin `EXCEPCIONES`, con los 49 símbolos; caja de dibujo y referencias como en `c516f44` (test). Humo `t41-rotulos.mjs`. Prueba a mano de Bruno: pasa (Editar, Simular, girado y reflejado, `.brn` de 0.1.6). **ABBA no pasa, causa conocida: ruido del banco (AA c516f44 contra c516f44 da sube en B1 2.º)** (`docs/bench.md`, T41). Pendiente nuevo en `ideas.md`: ruido de B1 2.º y aperturas de ~230 s, antes de T47.

## 3. Banco y cierre
- **Regla vigente** (`plan-fase6.md` §4): B1–B16 D6b-C; F y P1 por tope; S por tope y no regresión (S1, S4 solo tope); P2 A ≤ B + máx(1 ms, 10 %).
- **S7** (D-6b-15 A): clic en un Q con M girando, escena de S6, sin dibujo; mediana / máx. de 20: netbook ≤ 5 / 16, PC ≤ 1,7 / 5,3 (K1). **S8:** cerrar un Q sobre un puente entre fases; máx.: netbook ≤ 50, PC ≤ 16,7.
- **C1:** circuito a mano (§0), base de `npm run circuito`; verificar la nota (d) en 0.1.6; **ABBA final con la regla vigente contra `c516f44`** (o el commit de T42, si cambia el banco) (alto).
- **C2:** `0.1.7-alpha.1` sin publicar y `docs/netbook-fase6b.md` (alto). **C3:** medir la netbook con la 6b (y la biblioteca 2) y la PC el mismo día (Sonnet). **C4:** docs y Obsidian (Sonnet).
- **C5:** `0.1.7`; la release lleva las notas (a) a (d) de `ideas.md` (ajuste 5) (alto).

## 4. Decisiones nuevas (Bruno, 2026-11-28: A)
| # | Qué | A (elegida) | B (descartada) |
|---|---|---|---|
| D-6b-6 | Dos en serie | la más cercana al corto (de las que solas lo cortan); si ninguna, se detiene | todas las del camino |
| D-6b-7 | Cuáles cortan | TM, guardamotor, fusibles | también el diferencial |
| D-6b-8 | Fusible 3P | clic funde un polo; el corto, los de sus fases | clic funde los tres |
| D-6b-9 | Diferencial | clic abre y cierra; botón «T» dibujado dispara | clic dispara y rearma; sin «abierto» |
| D-6b-10 | Lo disparado | dibujo abierto + contorno rojo (`--conflicto`) + aviso | dibujo propio por estado |
| D-6b-11 | Al entrar | todo cerrado y rearmado | todo abierto |
| D-6b-12 | Sentido | orden natural de los nombres de fase | solo L1–L3 y secundario trifásico |
| D-6b-13 | 6 bornes sin puentes | quieto, sin aviso | «Conexión incompleta en M1» |
| D-6b-14 | Relé de fases | dos partes por etiqueta: relé + NA 11-14 y NC 11-12 | un símbolo con el conmutado |
| D-6b-15 | Banco | S7 y S8 nuevas | sin filas nuevas |
| D-6b-16 | Fase-neutro | dispara igual (F1 del mando) | solo entre fases |
| D-6b-17 | Resto de «6b» | sensor alimentado y M de continua, a 6c | en 6b |

## 5. Riesgos
- El M deja de ser «otro» en la red: cuidar «cargas en serie». Zonas de clic con la transformación del símbolo. El botón «T» toca rótulos y P1.
- Sesiones: 11 a 14. Push, tags y publicar, con autorización. Sin dependencias.
