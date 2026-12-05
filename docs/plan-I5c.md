# Plan I5c: tipografía

**Decidido por Bruno el 2026-12-05:** D-1 A (Plex Sans), D-2 B (sin Mono), D-3 A (lienzo en Arial), D-4 sí, D-5 sí, D-6 archivos oficiales. Falta el OK para programar. Base `32ab1bb`. No toca `.brn`, `sim/` ni el lienzo.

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
- Familia y tamaños en variables CSS (`--fuente`, `--fuente-reglas`) y una constante de reglas.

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
