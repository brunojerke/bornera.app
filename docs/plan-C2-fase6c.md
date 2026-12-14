# Plan C2 de la fase 6c: 0.1.9-alpha.1, hoja y P2

Base `3b0db5c`. **Aprobado por Bruno el 2026-12-14:** A en D-C2-1, 2 y 3, y 6 ajustes (incluidos). Regla: solo banco; si hay que tocar código de la app, freno.

## 1. C2a: Y, Z y W en «Probar»
- `src/editor/bancoSistemas.ts`: las 3 escenas, movidas de `simular-node.mjs` (las toma siempre de A). Mismo JSON y conteos antes y después; si no, freno.
- `src/ui/fase6c.ts` (filas) y `medirFase6c.ts`: Y1, Y2, Z1, Z2, W1, W2, mismos nombres; mediana de 15 (+5 sin medir); «se anota».
- `probarInterfaz.ts`: van al final; lo anterior, igual. Con `import()`: nada en el JS de arranque; si el principal crece, freno.
- «Probar» ya sale en una prerelease (`version.ts`); test con `0.1.9-alpha.1`.
- Tests: escenas, filas, `compararB` las ignora. Humos `i1b` y `t50`.
- `tests/bench/p2-arranque.ps1`. `CLAUDE.md`.

## 2. Versión
- `package.json`, `Cargo.toml`, `tauri.conf.json` (WiX `0.1.9.1`) y los 2 lockfiles, como `622d66b`.

## 3. Hoja `docs/netbook-fase6c.md` (≤ 8 KB)
- Fila 0: `.msi` del borrador sobre la 0.1.8, pasos completos; una sola Bornera.
- Fila 1: «Probar la fase Interfaz», 3 × fría + caliente. Topes de `netbook-interfaz.md`; informan B10, S1, P2, netlist (desglose de S12) y las 6 nuevas: «revisar» si una mediana pasa de 16,7 ms (alerta, no falla), y cociente netbook/PC.
- Fila 2: `sistemas.brn`: pasos de `c1-fase6c.mjs`. Aviso: no abre en 0.1.8.
- Fila 3: P2. Después, la PC el mismo día.

## 4. P2 (diagnóstico)
- **Verificado en la PC:** P2 (~145 ms) empieza al cargar la página; antes hay ~400–470 ms que no cuenta (proceso y WebView2). Las miniaturas van después.
- Etapas: lanzar → proceso → página → JS bajado → configuración → nítido; y fuentes.
- Casos: 1.ª tras reiniciar y 3 seguidas (×3); perfil vacío, solo en carpeta temporal, 2 (×3); Defender con su grabador. El perfil real no se toca.
- Puerto: 3 aperturas con él (script) y 3 sin él (P2 de la fila 1); si difieren más de 5 %, se anota con la causa.
- Bruno corre el script y pasa los `.txt`; Code compara y anota en `bench.md`.
- Causa: la etapa con más de la mitad de la diferencia fría − caliente y netbook − PC; si ninguna, «repartido».

## 5. Orden
Commit del plan → C2a → commit → versión → tests, check, cargo, humo → commit → hoja → commit → freno. Push (A) y tag (B), con autorización; el borrador no se publica.

## 6. Decisiones
D-C2-1 A (no ítem nuevo, que toca 3 `.svelte`); D-C2-2 A, script externo (no nota en «Probar»); D-C2-3 A, grabador de Defender (no exclusión temporal).

## 7. Avance
- **C2a (2026-12-14, `3a7a613`):** el JS de arranque no crece (principal 262 451 → 261 532; para eso, las filas de S13 y S14 pasaron al trozo de «Probar», mismo texto). Escenas y conteos iguales (`bench.md`).
- **Versión y hoja:** hechas. Tests 3652, check, `cargo test` 7 y humo 1921/1921.
- **Push, tag y borrador (A y B):** hechos; sin publicar.
- **Medido (2026-12-14, `bench.md`):** la fila 1 pasa (S8, un máx. aislado). P2: la causa es «Página a JS bajado» (78 %). Defender, salteado.
- **C2 cerrada (2026-12-14):** filas 0 y 2 y la 3b, bien a mano (Bruno). Sigue C3.
