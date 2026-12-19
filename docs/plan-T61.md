# T61: formato 2 (Dibujo y documentación)

Base `a8af81e` (`src` = `v0.1.10`). **Aprobado por Bruno (2026-12-19):** D-T61-1 A, 2 A, 3 A y 6 ajustes (aj.).

## 1. Verificado
- Escriben `serializar.ts`, `porPartes.ts` (copias) y `porLineas.ts`; lee `deserializar.ts`, estricto. 0.1.10 rechaza un v2 («versión más nueva») y un v1 con `dibujos` («sobra»), sin borrar nada.
- `Meta` v1: título, autor, fecha. El rótulo (T67, T68) pide además cliente o escuela (`arquitectura.md:325`), número de plano y revisión: entran en v2 (aj. 2). «Hoja N de M» se calcula. Hasta publicar, v2 puede sumar campos sin pasar a 3.

## 2. Formato 2
- `meta`: + `cliente`, `numero`, `revision` (textos). Hoja: + `plano` (null o {tamano: a4/a3, orientacion: horizontal/vertical, x, y}) y `dibujos`.
- `linea` {id, tipo, x1, y1, x2, y2, trazo}; `rectangulo` {id, tipo, x, y, ancho, alto, trazo}; `texto` {id, tipo, x, y, texto, tamano}. Ids `d1`….
- Listas cerradas (aj. 3): `trazo` continuo/rayas; `tamano` chico/medio/grande.
- Toda coordenada, entera en ±10 000 (también la esquina opuesta del rectángulo); ancho y alto enteros > 0.
- Texto: 1 a 200 (`length`, con saltos), hasta 10 líneas, no en blanco, sin `\r` (aj. 6). Línea con largo.
- En v2 van siempre todas las claves (D-T61-1). En memoria son opcionales: vacío = ausente.
- `versionParaGuardar`, en los tres escritores: 2 si algo de lo nuevo tiene contenido; si no, 1. Un v1 abre sin diálogo.
- Migración 1→2: agrega los vacíos; un v1 que ya traiga esas claves se rechaza.
- `problemasDibujo` y `problemasPlano` (`model/dibujos.ts`): los usan el lector y los Comandos (T63, T68).
- Un v2 vaciado sale en v1 y conserva `contadores.d`.

## 3. Tests
- Corpus v1: los tres escritores, igual que `a8af81e` (aj. 1).
- Azar con semilla (aj. 4): lo que escriben los tres lo acepta el lector y vuelve igual; y `problemasDibujo` acepta lo mismo que el lector.
- Sin dibujos nunca, sin `contadores.d` (aj. 5). Vaciado → v1; revisión vacía; plano null; 10/11 líneas, 200/201; `\r`; cada rechazo con su ruta.
- Netlist, ruteo, avisos y Renumerar iguales con y sin dibujos (1 y 3 hojas).
- Corpus `formato-v2/` (`.brn.json`, sha256); lector de `a8af81e` con v1 vaciado y v2; humo `t61-formato.mjs`.

## 4. Medición PC (fijada antes)
- Worktree `a8af81e`, ABBAAB, 1 proceso por turno. `abrir-node` (4 pasos) y `netlist-node` (`redes`, `armarNetlist`): mediana A ≤ B + máx(1 ms, 10 %); máximos y tope de 5 ms informan. Mismos caracteres.
- Si una fila falla, se repite todo una vez y decide esa.
- `simular-node`: `--brn`, los 15 iguales; S6n–W2 y X1–X4, misma regla.
- JS estable: aviso > +1,5 KB.

## 5. Estado: cerrada (2026-12-19)
- Hecho: §2 y §3. Tabla en `docs/bench.md`.
- La 1.ª medición no pasó por Y1 (SolidWorks abierto); la repetición, entera. **Aviso:** JS estable +6258 B.
- t15, t15a, t17b y t21 comparaban la versión del archivo con la de memoria: ahora exigen 1 en el archivo.
- Sin probar: netbook; un v2 en el exe 0.1.10 (sí con su código).
