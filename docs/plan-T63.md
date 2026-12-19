# T63: comandos del núcleo para dibujos

**Cerrada (2026-12-19).** Base `3b2538e`. Aprobado con 5 ajustes (aj.): D-T63-1 A, 2 A, 3 B. Solo `src/core`; la interfaz, en T64–T67.

## 1. Verificado
- Una selección mezclada ya es **un** comando y un paso: `Transformar` (`comandos.ts:250`), `Borrar` (`:577`), `Pegar` (`portapapeles.ts:238`).
- Deshacer repone copias, no invierte (`comandos.ts:293`).
- Centro: caja de centros de símbolos y puntos de cables (`seguir.ts:658`), corregido ½ (`:149`).
- Pegar da ids al construir (`portapapeles.ts:318`) y no las repite tras deshacer (probado).
- Hoy un id de dibujo tira «No existe» y `recortar` lo ignora (probado).

## 2. Qué se hace
- `Mover`, `Rotar`, `Espejar`, `Borrar`, `recortar` y `Pegar` aceptan dibujos junto con lo demás. Con un `Grupo` aparte, cada parte giraría sobre su centro.
- Copiar es `recortar`: copia y no cambia la hoja; Cortar, además, borra (aj. 1).
- Nuevos: `colocarDibujo` y `CambiarDibujo` (campos del mismo tipo; T65–T67).
- La caja suma puntas, esquinas y anclas. Un rectángulo girado cambia ancho por alto.
- **Texto (1 A):** se mueve el ancla, queda derecho.
- **Inválido (2 A):** se rechaza entero: ni dibujos ni lo eléctrico, y al revés (aj. 3).
- **Nada cambia (3 B):** paso vacío, como hoy un cable libre.
- Ids `d` al construir, después de validar. Deshacer devuelve lugar y lista ausente; `contadores.d` no baja.
- `Cambio.dibujos`, solo si hay.

## 3. Tests
- Cada comando y tipo: hacer, deshacer, rehacer; 4 giros o 2 espejos dan lo mismo.
- **Mezcla al azar con semilla:** un paso; deshacer todo da las mismas hojas (JSON), rehacer también, y el lector lo abre.
- Caja de lado par e impar, con y sin la corrección ½: todo entero (aj. 2).
- Rechazos en ±10 000, sin largo, 11 líneas, 201: documento y contadores iguales; simétrico (aj. 3).
- Copiar → pegar: lo copiado no cambia, ids nuevos, otra hoja (aj. 1).
- Encima de un dibujo, y al revés, sin aviso; etiquetar y Renumerar no los tocan; netlist idéntica.
- Regla de imports; los tests de hoy, sin cambios.

## 4. Medición PC (fijada antes)
- Exes A y B (`3b2538e`, worktree), `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B16, B15 y S1–S4: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1, B9 mismo escalón. El resto, solo tope en A; B1 2.º, B4 2.º, B11 máx., G1 y G3 informan (aj. 4; G2, T64).
- `simular-node` S6n–W2 y X1–X4, misma regla. X: 200 KT; X1 entrar, X2 apretar los 200 S1, X3 vencen 100 a la vez, X4 soltar y vencen los otros 100.
- Ningún proceso ajeno > 10 % de un núcleo. Si algo falla, se repite todo una vez y decide esa.
- JS estable: aviso > +1,5 KB. Sin ítems dev.
- **Resultado: pasa a la 1.ª** (`bench.md`). JS +3,5 KB (avisa).

## 5. Pendiente
- T64: Ctrl+D de un texto corre solo 2 (la caja lleva el ancla).
- `ideas.md`: paso vacío; ±10 000 (aj. 5).
