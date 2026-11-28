# Plan T42 — Ocios cortos de la copia por partes

**Aprobado por Bruno el 2026-11-28** con 6 ajustes. Base `8d21b77`. Arreglo elegido después de medir: **E**.

## 1. Hoy (verificado)
- `pedirOcio` (`src/ui/copiaPorPartes.ts`): `requestIdleCallback` con `timeout` de 1 s. Plazo por paso: `min(2 ms, timeRemaining())`; por timeout, 2 ms. Reloj cada 8 piezas.

## 2. Hipótesis
- **H1:** `timeRemaining` ≈ 0 deja 8 piezas por paso (~630 pasos, ~4,4 s). **H2** (144 Hz): no se mide, pendiente en `ideas.md`. **H3:** estado del proceso al arrancar. **H4:** fondo o primer plano. **H5:** nuestro código pide cuadros.

## 3. Medición (reglas fijas antes de medir)
- Registro temporal en memoria, publicado al terminar cada copia. Exe de release sin commit; 10 copias por partes y 0 de una vez; **30 procesos**. Apertura > 60 s o error: aparte.
- **Lento:** mediana por copia > 1 s. **H1** confirmada si todos los lentos tienen ≤ 16 piezas por paso y `timeRemaining` < 0,5 ms y ningún normal; descartada si algún lento > 100 piezas por paso. **H3:** ≥ 90 % de copias lentas desde la 1.ª. **H4** descartada si visibilidad y foco iguales. **H5:** > 1 `requestAnimationFrame` cada 100 ms.

## 4. Resultado (2026-11-28, 12:38–12:42)
- 2 lentos de 30 (medianas 4062 y 4070 ms; normales 20–118 ms). Aperturas 2,5–2,8 s.
- **H1 descartada** (~900 piezas por paso). **H3 confirmada** (10 de 10). **H4 y H5 descartadas.**
- Causa: el ocio casi no llega. Lentos: 89 de 103 pasos por timeout, intervalo mediano 1008 ms; normales: 0 de 1252, máx. 66,8 ms.

## 5. Arreglo E (Bruno)
- `TIMEOUT_OCIO_MS` = 100 (era 1000). Otros plazos sin tocar: `PLAZO_DE_UNA_VEZ_MS` (1 s) y `REINTENTO_OCUPADO_MS` (1 s, `setTimeout`).
- Test con reloj inyectado: todos los ocios por timeout, ~5000 piezas en ≤ 0,6 s simulados (reemplaza al del ajuste 5).
- **ABBA** contra `8d21b77`, regla vigente; A y B con versión temporal (menú de desarrollo), `package.json` revertido.
- **Control** (30 procesos con E): normales con mediana ≤ 120 ms; si hay procesos con pasos por timeout, mediana ≤ 700 ms; informar cuántos (0 no es falla).
- Plan y arreglo se commitean juntos al cierre.

## 6. Cierre (2026-11-28)
- Tests: ≤ 0,6 s simulados y ningún paso > 2 ms, con un costo fijo por pieza (1/512 ms). Humo `t42-ocio.mjs`.
- ABBA: la 1.ª no pasa (B4 2.º 8,6 → 10,3); la 2.ª (regla fijada antes) pasa. Control: 0 de 30 con timeouts, peor mediana 72,4 ms. Detalle en `docs/bench.md`.
