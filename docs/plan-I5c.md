# Plan I5c: tipografía

**Decidido por Bruno el 2026-12-05:** D-1 A (Plex Sans), D-2 B (sin Mono), D-3 A (lienzo en Arial), D-4 sí, D-5 sí, D-6 archivos oficiales. OK para programar el mismo día con 6 ajustes (§11). **Cerrada el 2026-12-05** (§12–§13). Base `32ab1bb`. No toca `.brn`, `sim/` ni el lienzo.

## 1. Inventario
- **Verificado (código):** interfaz `--fuente` system-ui/Segoe UI, `--fuente-mono` Cascadia/Consolas (`tema.css`); cuerpo 13 px, resto 10–15; pesos 400, 500 (1) y 600. Lienzo `FUENTE` Helvetica/Arial (`textos.ts`), cajas por estimación (0,7 y 1,05). Reglas `9px system-ui` (`reglas.ts`).
- **Maqueta (mirada):** todo en una sans tipo Segoe UI; números sin mono.

## 2. Fuente (decidido)
- IBM Plex Sans 400 y 600 (el 500 pasa a 600), OFL 1.1, nombre reservado «Plex»: se usan los archivos oficiales sin modificar. `LICENSE.txt` del paquete va junto a los woff2.
- Sin Mono: estado, Propiedades, zoom y paleta pasan a `--fuente` con `tabular-nums`. Diagnóstico y Rendimiento (desarrollo) siguen en la mono del sistema.

## 3. Empaquetado
- Paquete oficial `@ibm/plex-sans` (2.0.0 en unpkg; GitHub marca 1.3.6: se elige al programar), `fonts/split/woff2`. Se anotan versión y SHA-256. Sin npm, sin CDN: copiados a `static/fuentes/`.
- Latin1 (≈ 21 + 23 KB; trae ñ, tildes, °, µ, ±, ², ³) y Greek (≈ 9 + 9 KB; Ω U+03A9 y θ) con `unicode-range`: Greek se pide solo si aparece. Total ≈ 61 KB. Brotli no hace falta.
- Supuesto a verificar: `tnum` en los cortes (humo: «1111» y «0000» miden igual).

## 4. Carga y arranque
- `font-display: block` + `<link rel=preload>` de los dos Latin1 (se ven al abrir). Local: ms de espera, sin cambio de letra. Si falla, respaldo del sistema.
- El lienzo no espera (sigue en Arial). Las reglas (canvas, Plex 10 px): `document.fonts.load` y un redibujo si llega después del primer cuadro.
- **Tope P2 (D-4):** mediana A − mediana B ≤ 5 ms en ambas tandas. Excepción explícita al piso de 1 ms. Si falla: frenar y dar opciones.
- Acumulado de P2 en la fase, para C1: I5a +2, I5b1 +4, I5b2 +4 (≈ +10) + I5c.

## 5. Netbook (D-5)
- Piso 11 px (paleta 10 → 11), reglas 9 → 10 px. Sin cambiar alturas de barras.

## 6. Para I5d
- Familia y tamaños en variables CSS (`--fuente`) y una constante de reglas (`FUENTE_REGLAS` en `reglas.ts`; no hizo falta `--fuente-reglas`: el canvas no lee CSS).

## 7. Medición (fijo antes de medir)
- `npm run bench` + ABBA `--interfaz --base-interfaz`, B = exe de `32ab1bb`. Regla vigente, piso ≤ 1 ms (salvo P2), lentos ±1. Filas: P1, P2, S1, S6, S13 (y el resto del ABBA). Reglas visibles en A y B, lienzo igual ±1 px, sin `msedge` del humo.

## 8. Memoria (informa)
- KB de woff2 y `memoria-hojas.mjs` con A y con B.

## 9. Tests y humo (`i5c-tipografia`)
- `document.fonts.check` para 400 y 600, y con Ω, θ, µ, ±, °, ², ³, ñ, tildes; captura de esos glifos.
- Fuente real por CDP (`CSS.getPlatformFontsForNode`): Plex en menú, barra, pestañas, paleta, Propiedades y estado; 0 pedidos fuera del origen.
- Primer cuadro: en la marca de P2 `document.fonts.status` es «loaded» y las cajas de menú, barra y estado no se mueven 1 s después.
- Oscuro y claro; 1024×600 y 800 px sin desbordes ni recortes en menú, barra, pestañas, Propiedades y estado. Revisar humos de desborde (i1b, i5a, i5b1, i5b2, t11, t38).

## 10. Para C1
- Nitidez a 100 y 125 %, tamaños mínimos, P2 con 3 aperturas y el acumulado de la fase.

## 11. Ajustes de Bruno al dar el OK (2026-12-05)
1. Los `font-weight: 500` pasan a 600 en el CSS, sin archivo nuevo.
2. `font-display: fallback` en lugar de `block` (§4): si tarda o falta un archivo, se ve la del sistema y no texto invisible. El humo sigue pidiendo la letra cargada en la marca de P2.
3. Greek: en el humo, `document.fonts.load` con Ω y θ antes de `document.fonts.check`.
4. Cifras tabulares, regla fija: si «1111» y «0000» no miden igual, frenar y dar opciones (no resolverlo solo).
5. Versión fija de npm; URL de origen, versión y SHA-256 de cada woff2; archivos sin modificar.
6. `OFL.txt` junto a los woff2 y una línea en el README (fuentes de terceros).

## 12. Hecho
- **Archivos:** `static/fuentes/`, de npm `@ibm/plex-sans@2.0.0` (`https://registry.npmjs.org/@ibm/plex-sans/-/plex-sans-2.0.0.tgz`, sha1 `ebf105b7…`), `fonts/split/woff2`, sin modificar. Regular-Latin1 21 300 B `bdb53f2a…`, SemiBold-Latin1 22 736 B `8251b7fc…`, Regular-Greek 8 576 B `4bf076fe…`, SemiBold-Greek 8 892 B `6c5134b0…` (61 504 B en total; hashes completos en `tests/fuentes.test.ts`). `OFL.txt` = `LICENSE.txt` del paquete; línea en el README.
- **CSS:** 4 `@font-face` (400/600 × Latin1/Greek) con `unicode-range` del paquete y `font-display: fallback`; `--fuente` empieza por Plex. Precarga de los dos Latin1 en `app.html`. 500 → 600 (contador de carpetas, que pasa de 10 a 11 px). Estado, zoom, pie de la paleta y Propiedades: `tabular-nums` (Plex ya trae cifras tabulares: «1111» = «0000» = 96 px a 40 px, en 400 y 600).
- **Reglas:** `FUENTE_REGLAS` 10 px Plex; si la letra no está al montar, `document.fonts.load` y un redibujo.
- **Marca de P2:** `detail` con `normal`, `negrita` y las caras en «loading». El humo juzga por las caras: `document.fonts.status` puede seguir en «loading» un instante con Plex ya cargada.
- **Buscador:** «Buscar: nombre o K, Q…» se cortaba en «Q.» porque la × de `type=search` guarda lugar aunque no se vea, también en B con Segoe (recorte de antes, desde I5a). Arreglo: relleno 7 px, campo sin relleno y la × oculta mientras está vacío (`:placeholder-shown`). El humo lo mide por CDP contra el área de texto real (sin el arreglo da MAL).
- **Tests:** `tests/fuentes.test.ts` (5: SHA-256, OFL, 4 caras, `--fuente`, precarga). Humo `i5c-tipografia` (16). Revisados los 500 → 600 a la vista: bien.

## 13. Medición (2026-12-05)
- **Exes:** B `460ab27b…` (`32ab1bb`, worktree limpio); A `0f4b33d9…` (tandas 1 y 2) y A `5402b5ad…` (tanda 3, con el arreglo del buscador). `tauri build --no-bundle`, Edge 158. Lienzo A y B 776 × 478 (dpr 1,25). Sin `msedge` headless ni otra Bornera.
- **ABBA** (B / A): P2 146,9 / 144,3 · 145,4 / 137,8 · 144,3 / 139,9 (A − B = −2,6 · −7,6 · −4,4: pasa el tope de +5 ms en las tres). P1 0,5 / 0,5; S6 17,1 / 16,9 · 16,9 / 16,7 · 17,4 / 16,7; S12 13,4 / 13,5 · 13,3 / 13,2 · 13,4 / 13,4; S13 0,1; S14 1; S1 (R-A) 18,0 / 17,6 · 18,0 / 17,8 · 19,6 / 18,8.
- **Calientes:** tanda 1 «nada sube»; tanda 2 no pasa B1 2.º («Duplicar todo», núcleo, sin letra de interfaz: 53,1 → 60,0, rangos 48,8–56,0 / 52,5–67,4); tanda 3, con el exe final, «nada sube». Ruido supuesto, como en I5a e I5b1.
- **Acumulado de P2 en la fase (para C1):** I5a +2, I5b1 +4, I5b2 +4, I5c sin costo medible (A − B negativo en las tres tandas; no se resta): ≈ +10 ms.
- **`npm run bench`:** 0 cuadros lentos; F1 3,0 ms. **Memoria D13:** A JS 12,1 / 12,5 MB, privada 210,2 / 211,6 MB; B 12,0 / 12,5 MB, 210,2 / 211,6 MB (1 / 4 hojas). Letra: 61 504 B en el exe.
