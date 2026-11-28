# Plan T46 — Relé de fases y de sobrecorriente

**Aprobado por Bruno el 2026-11-28:** opción 2 de contactos, 53 símbolos y 4 ajustes (§1.10). Base `7d2e7bd`; D-6b-3, 14, ajuste 4.

## 1. Diseño
1. **Relé de fases** `rele.fases` (F): L1 L2 L3, sin N. `carga` con `cargas: []`, como el M de T43: no conduce ni es carga; bornes «otros» (sin «Cortocircuito» ni «cargas en serie» nuevos).
2. **Acciona** con tres fases distintas (N no cuenta) y paridad par (T43, límite D-6b-12); si no, 11-14 abierto y 11-12 cerrado. Aviso en cada paso, como el M: «Falta de fase en F3», «Secuencia invertida en F3»; sin etiqueta «… en un relé de fases sin etiqueta». Sin fases: reposo mudo.
3. **Estado:** sale de cada `calcular`, como el `deseado` de una bobina, e itera como una K más (orden natural; tope 2 × (K + relés) + 50). Solo en `Simulacion.fases`, como `tension`: ni `.brn` ni historial; al entrar, reposo. Netlist, lo fijo: `relesFases` (red de L1 L2 L3) y sus contactos por etiqueta (modo 5). Iterar detecta el lazo.
4. **Lazo:** su NC 11-12 en su L1: acciona, se corta, vuelve: «Oscila: F3» y se detiene. Su NA 11-14: reposo y «Falta de fase en F3». Un test cada uno.
5. **Sobrecorriente** `proteccion.sobrecorriente` (F, 3 polos, «I>»): conducen siempre; clase `sobrecorriente`, como el térmico (clic en él o en sus contactos dispara y rearma); estado en `protecciones`. «F4 disparó (sobrecorriente)».
6. **Corto:** `corta: false`: sin poder de corte, lo corta la TM o el fusible (D-6b-7); el motor no mide corriente.
7. **Contactos (opción 2, Bruno):** NA 11-14 y NC 11-12 (acc. `rele`), los mismos para los dos relés: siguen al relé de fases o al 51 de su etiqueta. Descartada la 1 (95-96/97-98 del térmico también para el 51: dibujo y nombre «del térmico»).
8. **Sin su relé:** R2, «No hay ningún relé F3 para este contacto.». Mismo F en térmico y 51: R4 (ya hoy).
9. **Símbolos 49 → 53** (relé, 11-14, 11-12, 51; confirmado). Definición, bornes, rótulos sin `EXCEPCIONES`, paleta, caja; los 49 iguales (instantánea en `7d2e7bd`); no regresión de T40 igual.
10. **Ajustes de Bruno:**
   - **Etiquetas cruzadas:** un 11-14/11-12 con la etiqueta de un térmico o de una K, o un 95-96/97-98 con la de un relé, da R2 y queda en reposo. Un test por caso.
   - **Accionado:** relé de fases, fases bien (11-14 cierra, 11-12 abre); sobrecorriente, disparado (11-12 abre, 11-14 cierra). Al entrar, el 51 rearmado (D-6b-11).
   - **Disparo a mano del 51:** como el térmico (zona de clic, contorno, el rearme borra el aviso); «F4 disparó (sobrecorriente)».
   - **Mientras oscila:** «Falta de fase en F3» y «Secuencia invertida en F3» no se repiten ni quedan colgados: los avisos son los del estado final.

## 2. Tests
1. Acciona; falta (1, 2, L1-L1-L2, L1-L2-N); invertida; sin fases.
2. Lazo NC y NA; relé y K en la iteración: orden y carrera.
3. 51: dispara, rearma, polos cerrados; un corto lo corta Q1.
4. R2, R4; `.brn`, historial y netlist sin estado; reentrar: reposo.
5. Lento y lote T46 (semilla 46); `formato-v1/` y `npm run circuito` iguales.
6. `tests/circuitos/inversion-fases.brn`: F3 tras Q1, 11-14 en el mando; S1 y S2 giran; L1-L2 cruzadas a la entrada: nada arranca, «Secuencia invertida en F3».
- Humo `t46-reles.mjs`.

## 3. Banco (fijado antes)
- ABBA `--exe=T46,7d2e7bd --fase6 --base-fase6`. Solo B1 2.º/B4 2.º: una repetición completa y vale; otra fila o 2.º fallo: no pasa, con causa.
- Costo (informa): S6 + un relé en la línea con su 11-14 en el mando; entrar y 20 pulsar, con y sin. Est. < 0,1 ms.

## 4. Cierre (2026-11-28)
- `npm test` (3163), `npm run check`, `cargo test` y `npm run humo` (con `t46-reles.mjs`, 29 comprobaciones): pasan. Tests nuevos: `src/core/sim/reles.test.ts` (24: acciona, falta, invertida, sin fases, sin etiqueta, sin corto ni serie, el lazo NC y NA, orden natural y carrera con las K, tope, 51, etiquetas cruzadas, estado fuera del documento), `src/core/symbols/reles.test.ts` (los 49 iguales a `7d2e7bd` por instantánea, bornes de los 4), `tests/circuitos/inversion-fases.test.ts`, editor (51 en las 8 orientaciones). Lento y lote T46 (semilla 46), con los otros siete iguales.
- **Expectativas cambiadas, por el alcance aprobado:** los conteos de 49 pasan a 53 (biblioteca, colocar, rótulos, paleta, miniaturas, `t07-colocar` y `t38-paleta`); las listas de prefijos, seguidores, contactos con dibujo accionado, `CLASE_PROTECCION`, los que no cortan y la netlist vacía suman lo de T46. La instantánea de `corta` (tomada en `eb46c21`) se compara con los 49 de antes; la no regresión de T40 deja afuera `inversion-fases.brn` (tipos nuevos), como `biblioteca2.brn`.
- Rótulos de los 53 sin `EXCEPCIONES` (reposo y accionado); `formato-v1/` y `npm run circuito` iguales.
- Relé de fases: `carga` de 3 bornes sin `cargas`, prefijo F, en Potencia › Protección. Sobrecorriente: 3 polos con «I>», prefijo F, `corta: false`, en Potencia › Protección. Contactos de relé NA 11-14 y NC 11-12 (`rele`), en Mando › Contactos.
- `.brn` de referencia `tests/circuitos/inversion-fases.brn` (de `inversionFases()`, `inversion-fases.mjs`): la de T36 con F3 tras Q1 (una T por fase) y su 11-14 entre F1 y el 95-96 (el mando baja 6).
- **ABBA contra `7d2e7bd`: no pasa, sin repetición** (fallan B1 2.º y S4 cuadro: dos filas, la regla no permite repetir). Causa: B1 2.º, el ruido conocido; S4, un máximo de 7,1 ms (tope 7,0) en una sola corrida, con las otras 11 en 2,1–2,6. T46 no toca el dibujo ni esas escenas. S6 18,0 contra 19,3. Costo del relé en S6: dentro del ruido. Detalle en `docs/bench.md`.
- `plan-fase6b.md`: «Sigue T47»; en T47, medir S8 primero y el filtro de puentes solo si S8 no pasa (Bruno, sobre T45). Sin push, tag ni publicar.
