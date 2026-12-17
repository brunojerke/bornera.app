# Plan fase Temporizadores

**Aprobado por Bruno el 2026-12-15:** D-TM-1 a D-TM-6 A, con 6 ajustes (incluidos). Base `f22a8cb`. Sale en `0.1.10`. Fuentes: `ideas.md`, `plan-fase6.md` §8, `plan-fase6c.md` y T53.

## 0. Alcance
- **Entra:** reloj; KT a la conexión y a la desconexión con tiempo en Propiedades y conmutado 15-16-18; falta de fase con retardo; reposo sin cuadros.
- **Fuera:** 51 por corriente, relé de fases con N, estrella-triángulo propio, multifunción, 25-26-28, KT a la desconexión con contacto de mando (`ideas.md`), vástago.
- **Pasa cuando:** a mano, un estrella-triángulo con KT1 pasa a triángulo a los 5 s y KT2 a la desconexión apaga H1 5 s después de S0 (D-C1-1 A) (±0,3 s con cronómetro); Pausa congela y Paso salta al vencimiento; M1 sin una fase dispara F1 a los 10 s; quieto sin cuenta, 0 cuadros. `npm run circuito` con base nueva.

## 1. Estado en `f22a8cb`
**Verificado:**
- `motor.ts` no lee reloj. Pausa (I1a): el clic se aplica y las bobinas esperan (`enCurso`); Paso mueve una; `reanudar`, el resto.
- Reloj inyectable: `RelojParpadeo` y `RelojSimulado` (I2), un turno vivo, ninguno al terminar.
- `Vista.invalidar` dibuja solo a pedido: no hay bucle. S10: netbook 3,3 ms.
- `conmutados` (T53): uno, solo a mano, 3 bornes. `Componente.params` va al `.brn` y se lee abierto; sin Comando.
- Falta de fase: avisa; las protecciones solo se disparan por clic (T44) o corto (T45).
- Hojas de datos de fabricantes: A1-A2 alimentación, 15-16-18 primer conmutado temporizado, 25-26-28 el segundo.

**Supuesto:** 15 común, 16 NC, 18 NA (cifras 5-6-8; anexo M de IEC 60947-5-1 no leído, es pago); dibujo IEC 60617 (T55; verificado a mano por Bruno el 2026-12-15); sin KT el estado nuevo no cuesta (rama aparte, como `conOtros`); en segundo plano un turno se demora ~1 s.

## 2. Modelo
- **Reloj (D-TM-1):** `Simulacion.tiempo` (ms). El núcleo da `proximo(sim)` y `avanzar(sim, hasta)`: vence en orden, cada uno con su recálculo; nunca lee la hora. La sesión recibe `RelojSim`: en Play, un turno al próximo vencimiento; un clic avanza antes. Pausa y detenida congelan; un turno tarde (GC) da el mismo estado.
- **KT:** bobina A1-A2 y un elemento más de la iteración (tras sensores): a la conexión, salida = con tensión hace T; a la desconexión, = con tensión o cayó hace menos de T, sin alimentación auxiliar (solo A1-A2). Cada vencimiento es otro recorrido: un intermitente no es «oscila».
- **Conmutado por bobina:** `conmutados` admite `temporizado` (sigue la salida del KT de su etiqueta). Contacto de un tipo con KT del otro: no entra a Simular (como R4).
- **Paso (D-TM-2):** mueve las que esperan; sin ninguna y con cuenta, salta al vencimiento: «Paso 3: venció KT1 · Esperan K2».
- **Falta de fase (D-TM-4):** un motor en falta estable cuenta 10 s fijos; al vencer dispara solo la protección de su camino más cercana al motor (el térmico antes que el guardamotor) y avisa «F1 disparó: falta de fase en M1». Sin ninguna: solo el aviso de hoy. Se congela en Pausa; se borra si sale de la falta y al Detener.
- **Tiempo (T58):** acepta «2,5» o «2.5» y guarda con punto; fuera de 0,1–3600 s no se aplica y avisa. Con Simular en marcha, bloqueado como el resto de la edición.
- **Ver (D-TM-5):** cuenta junto al KT (capa dinámica) mientras cuenta: solo segundos, a 1 Hz (D-T59-3 B; las décimas a 10 Hz no pasaron R12). Sin cuenta, ningún turno ni cuadro (test: `pendientes === 0`).

## 3. Tareas
Una por sesión; cierran con `bornera-cierre`, humo, oráculo y azar; detalle en `plan-TNN.md`.

| Tarea | Qué | Opus | ABBA |
|---|---|---|---|
| T54 | R12 antes de tocar nada: cuadros y turnos en la app, caso `reposo` de `p2-arranque.ps1` (CPU). **Cerrada 2026-12-15, solo PC:** R12-0 pasa (108 ventanas, 0/0), AA pasa, piso 0,02 ms/s | alto | AA |
| T55 | Símbolos: KT de cada tipo y su 15-16-18; `conmutados` con `temporizado`; test de bornes; en Simular, reposo hasta T56 | alto | sí |
| T56 | Reloj en el motor: cuentas, `proximo`, `avanzar`, Pausa y Paso; oráculo y azar; escena X | xhigh | sí |
| T57 | Reloj en la app: `RelojSim`, un turno, el clic avanza antes, barra de Paso. **Cerrada 2026-12-15, PC:** ABBA pasa (12), R12-0 pasa, con cuenta 1/1; atrasados con tope de 50 ms por turno (D-T57-1 A); JS +3335 B; cronómetro a mano pendiente | xhigh | sí |
| T58 | Tiempo en Propiedades: Comando `CambiarParametro`, coma o punto, rango y aviso, tiempo junto al KT | alto | sí |
| T59 | Cuenta regresiva (D-TM-5); R12 con una cuenta y con 100; AA de CPU de la netbook (de T54), en la misma sesión que su ABBA | alto | sí |
| T60 | Falta de fase con retardo: cuenta por motor, protección más cercana, aviso | xhigh | sí |
| C1 | Circuito a mano, base `temporizadores`; ABBA contra `f22a8cb`; 0.1.9 y el `.brn`; R12 en PC | alto | sí |
| C2 | `0.1.10-alpha.1` sin publicar, hoja; netbook con calentamiento. **2026-12-16:** versión (`aa0c025`) y hoja `netbook-temporizadores.md`; X y FF solo en Node (D-C2T-1 B: en «Probar», +162 B al arranque). Push y tag `v0.1.10-alpha.1` (borrador sin publicar). **2026-12-17: netbook y PC pasan todo** (`bench.md`). **C2 cerrada; sigue C3** | alto | sí |
| C3 | `0.1.10` con notas y docs | alto | no |
| Cierre **2026-12-17** | **Fase Temporizadores cerrada, sale en 0.1.10.** README al día, versión 0.1.10 (WiX 0.1.10.0); tiempos de las filas 3 y 4 en `netbook-temporizadores.md`; tag y publicación aparte, con autorización; el borrador de la alpha.1 queda (Bruno) | — | — |
| Publicada **2026-12-17** | **0.1.10 publicada** como Latest, con autorización de Bruno en cada paso: A, push de main (`1d99ed4..57ffdf4`, `tests.yml` en verde); B, tag anotado `v0.1.10` sobre `57ffdf4` (`release.yml` en verde, borrador con `.msi`, `.deb` y `.AppImage`, `isPrerelease` false); C, el `.msi` encima de la alpha.1 en la PC (Bruno): pasa; D, publicada con el texto revisado por Bruno (copia en `bornera-exes/release-0.1.10.md`); E, el borrador `v0.1.10-alpha.1` queda. **Sigue la tarea «Arreglo arranque»** (`docs/ideas.md`) | — | — |

## 4. Banco (fijado antes de medir)
- ABBA contra el commit anterior, misma sesión; piso ≤ 1 ms (lentos ±1). J-A: B15 y S1–S4 control; el resto, tope en A; A − B informa. En la PC, B1 2.º, B4 2.º y B11 máx. informan. Sin topes absolutos con GC. Netbook con calentamiento.
- **`simular-node`:** S6n–W2 sin regresión (mediana A ≤ B + máx(1 ms, 10 %)). Escena X (200 celdas S1 → KT1 → 15-18 → K1 → H1, mitad de cada tipo): X1 entrar, X2 apretar los 200 S1, X3 vencer 100 a la vez, X4 soltar y vencer los otros. En T56 informan (B no conoce el tipo); desde T57, con regla.
- **R12 reposo** (escena X, Simular en Play, 10 s, GC forzada antes; con GC en la ventana, se repite): **sin cuenta**, 0 cuadros y 0 turnos (exacto, decide) y CPU A ≤ B + máx(1 ms/s, 10 %); **con una cuenta** (KT de 3600 s), ≤ 10 cuadros/s y ≤ 11 turnos/s (decide) y CPU sobre la de sin cuenta ≤ 30 ms/s PC y ≤ 100 ms/s netbook (estimado 33 por S10); **con 100 a la vez** (X3 antes de vencer), cuadros/s y CPU solo informan (T59 y C2). CPU: `TotalProcessorTime` de `bornera` y `msedgewebview2` (PowerShell).

## 5. Formato y release
- Formato sigue en 1: `params.tiempo` en segundos con punto («5», «2.5»); 4 tipos nuevos. Sin KT, el `.brn` abre igual en 0.1.9.
- **En 0.1.9:** KT o contactos temporizados cableados, no abre; sueltos, «?» con aviso.
- **Notas 0.1.10:** lista única en `docs/ideas.md`, «Notas para la release 0.1.10» (a y b, C1).

## 6. Decisiones (Bruno, 2026-12-15)
| # | Elegida | Descartada |
|---|---|---|
| D-TM-1 | A: tiempo propio inyectable, Pausa congela | B `setTimeout` real |
| D-TM-2 | A: Paso salta al vencimiento y dice cuál | B tiempo fijo |
| D-TM-3 | A: conexión y desconexión | B solo conexión; C estrella-triángulo |
| D-TM-4 | A: tiempo fijo, sin corriente | B afuera |
| D-TM-5 | A: cuenta junto al KT | B Propiedades; C nada |
| D-TM-6 | A: sale `0.1.10` | B sin release |

## 7. Riesgos
Vencimientos a la misma hora (por etiqueta); varias hojas (un reloj por sesión); la protección más cercana; S1 y S8. 10 sesiones. Push y publicar, con autorización.
