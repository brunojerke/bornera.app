# Tarea del banco: que un «no pasa» signifique algo

Base `7d24638`. Aprobado 2026-12-23: D1 B, D2 A, D3 A, D4 A, 7 ajustes y agregados A y B. Dibujo, motor y `.brn` no cambian.

## Cambios
- **Orden:** G1–G9 salen de cada corrida a un ítem propio, «Probar la escena G», dos veces tras la última caliente (decide la 2.ª). Hoy la fría termina en G9 y la caliente empieza en B15.
- **B15 máx.:** decide con las 6 frías, A ≤ B + máx(1 ms, 10 %); las calientes informan. Lentos, igual.
- **Bench:** juicio en el repo (`bench-abba.mjs`), por gesto, mediana de 8 por exe. Las 7 de 100 informan. **B:** «Soltar con todo» sale además por cuadro, informa; solo existe con 2000 + cables.
- **JS (aj. 6):** el ítem suma ≤ 300 B; el resto, al trozo de «Probar»; siguen 10 archivos. Pasos de la netbook para C1, con ese ítem.

## Verificado con lo guardado
- **Aj. 1:** las 60 eran 30 escenarios × 2 (por cuadro y por gesto). Salen los 7 de 100 (14 filas) y 23 «por cuadro»; las reemplaza el mismo escenario por gesto. Entran 11 (girar 3, reconectar 2, cable en curso, previa 5) = 34. Ninguno de 500 o 2000 queda sin vigilar.
- **Aj. 2:** B15, 17 ABBA: «no pasa» viejo 2 (T69), nuevo 0; frías altas, 37 de 204 (34 con la PC lenta). Bench, 12 tandas con 4 corridas: viejo 20 filas en 8 tandas, nuevo 12 en 6.
- **Aj. 7:** P2, P2b, E4 y C2 no cambian; el AA de T59 en la netbook (chica) no pasa: queda como se juzgó, con nota en `bench.md`.
- **Agregado A:** 4 uniones de 8 por exe, 0 fallan; el detalle, en `bench.md`.

## Prueba (reglas antes de medir)
1. **AA:** un exe contra sí mismo (ABBA, 3 bloques) y bench 8 + 8. Falla 0 de las que deciden: B1, B2 y B4 (1.º), B5, B7, B10, B12, B13, B15, B16, S1–S4; el resto por tope (`bornera-exes\banco\juzgar-abba.mjs`); bench, 34.
2. **G9 (aj. 3):** por apertura, en la caliente; cuenta si B1 1.º (mediana) < 56 ms. Mediana de B15 ≤ 7,5 ms. Con menos de 8 de 12: «sin dato», y gasta la repetición.
3. **Sensibilidad (aj. 4),** rama sin commit; ms:

| Tiene que fallar | B | Límite | Demora / margen |
|---|---:|---:|---|
| B15 (2 por cuadro de F) | 5,7 | 6,7 | 2 / 1,0 |
| Contornos 500 (4 en el 1.er cuadro) | 17,5 | 19,3 | 4 / 1,75 |
| Contornos 2000 (ídem) | 17,7 | 19,5 | 4 / 1,77 |

   Pueden fallar también: «Mover todo» 500 y 2000, «Arrastrar todo» y «Soltar con todo». Cualquier otra que decide = falla la prueba.
4. **Repetición (aj. 5):** una en total, de la parte entera (ABBA o bench). Si ahí falla cualquiera que decide, freno.
5. Al terminar se borran rama, worktree y exe de la demora.

## Comparabilidad
En `bench.md`. En C1, `cd8d6b6` no trae G: G va solo en A.

## Resultado (2026-12-23)
AA pasa (ABBA 2 de 2, bench); la demora se ve en B15 y contornos, y no falla nada más. **G9: sin dato las dos veces** (PC lenta, 1 de 12).

## Control de B1 1.º caliente (reglas antes de medir)
**Resultado: a), pasa** (V 48,3, N 48,0, límite 53,1 ms; 0 lentas). El de 4 **no había pasado** (V 53,6, N 73,9). De 8: V N N V N V V N, 60 s de pausa antes de cada una; viejo = `7d24638`. Antes, una de prueba con V: si da ≥ 56, reviso energía y procesos, 5 min y otra; se corre igual. Turbo: mediana de la corrida caliente (cada 5 s; B1 dura < 1 s). Procesos ajenos > 10 % de un núcleo. Lenta: ≥ 56 ms. La primera que corresponda:
- **a) Pasa:** mediana N ≤ mediana V + 10 %. Commit.
- **b) Es la PC:** hay lentas en los dos, alguna rápida, y toda lenta tuvo menos turbo que cualquier rápida. Commit con nota.
- **c) Otro caso:** freno sin commit, sin buscar la causa.
