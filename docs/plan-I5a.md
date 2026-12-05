# Plan I5a: panel «Componentes»
**Aprobado por Bruno el 2026-12-05:** D-I5a-1 B, 2 A, 3 A, 4 A, con 6 ajustes (ya sumados). Base `4413133`. No toca `.brn` ni `sim/`. Opus alto.

1. **Inventario (leído):** `Paleta.svelte`, `paleta.ts` (Mando/Potencia ← `SUBGRUPOS_PALETA`; el core guarda solo `subgrupo`), `miniaturas.ts` (monta las 53 tras el 1.er cuadro, también plegadas), `medirMiniaturas.ts` (P1). 17 humos buscan `.item` por texto; 7 miran «Grupo › Subgrupo» (t34–t36, t38–t40, t46). **Supuesto (se verifica, punto 10):** S1–S12 dependen del ancho del lienzo.
2. **Carpetas:** tabla en `core/symbols/carpetas.ts` (tipo → carpeta, etiqueta, sinónimos); `subgrupo` queda. Fuentes 10 · Protección 17 · Maniobra 9 · Cargas 7 · Sensores 9 · Otros 1 (tierra PE, ajuste 5). Sin fila → Otros y `carpetas.test.ts` falla con su nombre.
   - Dudosos: trafos y variac → Fuentes; fusible, térmico, relés de fases y sobrecorriente, y los contactos del térmico y de relé → Protección (el contacto va con quien lo acciona; los auxiliares de K, a Maniobra); finales de carrera → Sensores; lámpara, bocina, electroválvulas → Cargas; pulsadores, selector, seta → Maniobra.
3. **Filtro (B):** Todos / Mando / Potencia, con el grupo de hoy.
4. **Buscador:** nombre o sinónimo contiene el texto, o la etiqueta es igual (k, q, f, m); sin tildes ni mayúsculas; carpetas con resultados se abren y al borrar vuelve el plegado (D28-A). Sinónimos: contactor, relé, llave, disyuntor, piloto, luz, sirena, fin de carrera, emergencia, trafo.
5. **Grilla (A):** ícono 40 px, 4 por fila, nombre en tooltip y en un pie («Guardamotor · Q») al pasar o elegir. Clic y arrastrar, igual. Cable (W) queda hasta I5b.
6. **Plegado (A):** se recuerda en `localStorage`; la primera vez, todas cerradas. Beneficio: memoria y CPU en la netbook, no P2 (los canvas ya se montaban después del 1.er cuadro) (ajuste 4).
7. **Tamaño (A):** 200 px fijo y plegable; 1024×600 y 800×480 sin scroll horizontal.
8. **Rendimiento:** canvas solo de carpetas abiertas o con resultados, después del 1.er cuadro; plegar no desmonta. Al abrir: 0. P1 sigue en 53: «Probar» abre las 6 y restaura.
9. **Colores:** solo tokens de `tema.css`; capturas en claro y oscuro.
10. **Medición (fija):** ABBA `--interfaz --base-interfaz`, A = I5a, B = worktree de `4413133` (`tauri build --no-bundle`). Antes: anotar el ancho del lienzo en A y en B con la ventana del banco; si difiere, frenar (ajuste 3). B1–B16, S1–S12 y P2 con la regla vigente (criterio J-A: controles B15, S1–S4). P1: A ≤ B + 1 ms; 9,1 informa (ajuste 1). Repetición: pasa → «ruido supuesto»; falla la misma fila → frenar; falla otra → revisar el diff sin medir (criterio I2) y avisar (ajuste 2). Sin `msedge` (ni ocultos del humo), otra Bornera ni servidor.
11. **Tests y humo:** `carpetas.test.ts` (todos con carpeta, conteos, sin huérfanos); `paleta.test.ts` (carpetas, búsqueda por nombre, etiqueta, sinónimo y tildes, filtro, plegado recordado). Humo `i5a-componentes.mjs`: orden, búsquedas, plegar y recargar, colocar uno por carpeta (clic y arrastre), canvas al abrir = 0 y con una carpeta = su cantidad, 1024×600 y 800×480, capturas. Arreglar t34–t46 y t38.
    - Ayudante (ajuste 6): `cdp.mjs` abre todas las carpetas al cargar cada humo viejo; commit aparte, antes de I5a, con el humo completo pasando.
12. **Para C1 (netbook):** P1, P2 y el panel a 1024×600 (lectura, scroll, colocar desde cada carpeta).

## 13. ABBA contra `4413133` (2026-12-05): la 1.ª no pasa (B5 2.º); la repetición pasa: ruido supuesto
- **Antes (ajuste 3):** lienzo de 792 × 512 en A y en B (ventana del banco 1024 × 600, dpr 1,25, paleta 200). Supuesto del punto 1 verificado: las S son comparables. Sin `msedge`, otra Bornera ni servidor.
- A `983ee2a0…` (árbol de I5a), B `d3448b4f…` (worktree de `4413133` sin editar, `target` del repo). Detalle en `docs/bench.md`.
- **1.ª:** no pasa B5 2.º calientes (2,3 → 3,4; rango A 2,0–4,3). Todo lo demás pasa. **Repetición:** pasa completa (B5 2.º 2,3 → 2,2). Por el ajuste 2: «ruido supuesto».
- **P1 (ajuste 1):** A ≤ B + 1 ms: 0,6 / 0,6 y 0,5 / 0,5 (medianas); las 53 en cada corrida. **P2:** 144,2 / 142,2 y 142,6 / 142,3 (límites 156,4 y 156,5).
- **Informa (R-A):** S1 de A 20,3 contra B 18,4 y 17,9, en las dos tandas (por tope pasa: 54,5). I5a no toca `sim/` ni el lienzo; queda para mirar en C1.

## 14. Cierre de I5a (2026-12-05)
- **Hecho:** tabla de carpetas en el core (`carpetas.ts`), panel con carpetas, buscador (nombre, sinónimo, etiqueta), filtro Todos / Mando / Potencia, pie con nombre y etiqueta, plegado recordado (todas cerradas la primera vez), canvas solo de carpetas abiertas, P1 con las 53.
- **Humos:** ayudante en commit aparte (`2f22bb1`, humo 1615 de 1616 en `4413133`; la falla, un websocket de Vite en t32, no se repitió). Lugar → carpeta en t34–t36, t39, t40 y t46; t38 queda con miniaturas, tema, ancho y colocar (lo de grupos y búsqueda pasó a `i5a-componentes.mjs`; la marca de montadas ya no va antes de la de miniaturas: se monta al abrir). **Fuera del ajuste 6:** cierre3b, t17b y t27 tomaban la posición sin desplazar la lista; con todo abierto, los contactos y pulsadores quedan abajo: una línea que los trae a la vista. t12 chocaba con la clase `.nombre`: se renombró la del panel.
- **Verificado:** `npm test` 3428 (153 archivos), check sin errores, `cargo test` 7, humo 1641 de 1641. Sin `npm run bench` (no toca `render/`).
- **Pendiente para C1 (netbook):** P1, P2 y el panel a 1024 × 600 (lectura, scroll, colocar desde cada carpeta); S1 de la tanda informa.
