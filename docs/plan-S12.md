# S12: ¿T68 la hizo más lenta?

**Cerrada sin medir (Bruno, 2026-12-23).** Base `53a6955`. Solo documentos. Tabla de lo guardado, en `bench.md`.

## Conclusión
**Sin evidencia de regresión: la vuelta típica y las frías dan igual; la frecuencia de los picos queda sin probar.**

**Lo juzgado no cambia:** en la tanda 2 de T68, S12 no pasa la no regresión (B 13,2 · A 16,8, límite 14,5). Se cierra como **«no pasa, ruido con dato»**. Por tope (54,5) pasa.

## El dato
1. **Principal:** el control de 8 del banco, con código posterior a T68 y la PC rápida: calientes 12,9 (`7d24638`) y 13,0 (banco). La base dio 12,9 y 13,2.
2. Vuelta típica (mediana de 5), base y T68: 12,7 / 12,5 y 12,7 / 12,8 ms.
3. Frías, antes de toda escena G: 13,6 / 13,6 y 20,2 / 20,0.
4. Picos (> 15 ms): la comparación directa es solo la de las dos tandas de T68, **4 de 12 en la base y 6 de 12 en T68**; no alcanza para distinguirlos. El 15 de 30 de T68 suma tres tandas de T69 sin la base: no se compara con 4 de 12.
5. Un mismo exe contra sí mismo se separó 3,4 y 4,6 ms (PC lenta).

## Exes (`bornera-exes\t68`)
- T68: `bornera-t68-a.exe`, `9adc986d`; mismo JS que `2e60f9a`.
- Base: `bornera-t68-b-93949b2.exe`, `fc30f57f`; el commit, por el nombre y `bench.md`.

## Para el plan de C1
Dos puntos en la fila C1 de `plan-fase-dibujo.md`: la regla de S12 y las 2 aperturas de prueba. Acá no se cambia ninguna regla.
