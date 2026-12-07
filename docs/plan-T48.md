# Plan T48: la misma carga previa en B1–B16

Base `f34b39b`. Cambia solo `tests/bench/`; la app, no.

## 1. Estado
**Verificado:**
- «Probar la fase Interfaz» corre primero B1–B16 y después S1–S8, P1, S9–S12 y S13–S14 (en la ventana real).
- `probar-webview2`: 2 corridas por apertura en la misma página, la fría (con `calentado`) y la caliente, que juzga. Entre una y otra, 500 ms sin GC. Con `--interfaz`, la caliente de A viene después de S9–S14; la de B, después de la 6b.
- Entre corridas quedan vivos el JIT, `calentado` y la basura sin recoger. Las escenas son locales.
- `r11-tramos-node` usa un Editor nuevo por corrida y marca la GC cuando el heap baja.
- `HeapProfiler.collectGarbage` por CDP anda en WebView2 (`memoria-hojas.mjs`).

**Supuesto:** la carga previa explica B1 2.º y B16.

**WebView2:** desde afuera se puede elegir el ítem, forzar la GC y leer el heap por corrida. Sin tocar la app no se puede hacerlo por fila ni marcar la GC de cada paso.

## 2. Decisión (Bruno, 2026-12-07)
- **D-T48-1 A, «fría común»:** la fría corre en los dos exes el ítem de B. Antes de cada corrida: 2× `collectGarbage` y 1 s de espera; se informa el heap. Se pierden las frías de S9–S14 de A, que solo informaban.
- **B (descartada):** marcar la GC por fila con Tracing. No iguala la carga y el Tracing no está probado en WebView2.
- **D-T48-2 A:** se iguala siempre; `--sin-igualar` vuelve a lo de antes.

## 3. Pasos
1. `planCorridas(items, igualar)` en `compararB.mjs`, con tests en `compararB.test.ts`.
2. `probar-webview2.mjs`: GC, heap y `--sin-igualar`. Las filas mantienen nombre y juicio.
3. Humo `t48-banco-gc.mjs` en Chrome headless: `collectGarbage` y `getHeapUsage` responden.
4. `npm test`, `npm run check` y `npm run humo`.

## 4. AA en la PC (criterio fijado antes de medir)
Un exe X de `f34b39b`, con `0.1.8-t48.0` solo durante el build (para tener el menú de desarrollo). `--exe=X,X --interfaz`, 3 bloques: A corre Interfaz y B, la 6b, como en C1. M1 y después M2, en la misma sesión y con las mismas condiciones; se informan rangos y heap de las dos.
- **M1** (`--sin-igualar`, informa): ¿B1 2.º o B16 por gesto «sube»?
- **M2** (igualada, decide): pasa si ninguna B1–B16 sube con D6b-C (≤ 1 ms o ±10 %, lentos ±1, B9 mismo escalón). En este AA también se juzga B1 2.º; B4 2.º y B11 máx. informan.
- **M2 no pasa:** freno sin repetir y decidís vos.
- **M2 pasa:** si M1 subió, «causa supuesta con indicio (AA T48)»; si no, «supuesta, no confirmada».

## 5. Cierre
- `bench.md`: desde T48 se iguala por defecto; para comparar con filas anteriores, `--sin-igualar`.
- Después del build, `git diff` muestra las versiones restauradas.
- Commit local con el banco, el plan, `bench.md` e `ideas.md`. Sin push.

## 6. Resultado (2026-12-07)
M1: B1 2.º sube (50,9 → 59,2), B16 igual. M2: todo igual. **Causa supuesta con indicio (AA T48).** Versiones restauradas (`git diff` vacío). Detalle en `bench.md`.
