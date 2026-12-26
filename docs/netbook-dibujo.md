# Netbook con Windows: C2 de Dibujo y documentación

Para imprimir. Plan: `plan-C2-dibujo.md`. Topes fijados antes de medir (`plan-C1-dibujo.md` §2 y §3, `netbook-temporizadores.md`). Si algo no pasa: **frenar, anotar el dato y pasármelo**. No repetir sin acordarlo.

Versión `0.1.11-alpha.1` · Fecha: ________ · Hora: ________ · Total: unos 80 min

> **Aviso.** Un archivo con dibujos, marco, cliente, plano n.º o revisión **no abre en la 0.1.10 o anterior**. No guardar encima de archivos que uses con la 0.1.10 o anterior: siempre con otro nombre.

## Antes de empezar
1. ☐ Copiar la carpeta `dibujo-netbook` del pendrive a **`C:\dibujo-netbook`**. Todo corre desde ahí, **nada desde el pendrive**. Los textos van a `C:\dibujo-netbook\textos`.
2. ☐ Comprobar que estén: el `.msi`, `node.exe`, `p2-arranque.ps1`, `marcha-parada.brn`, los dos `bornera-recorte-js-….exe`, y las carpetas `tests` y `textos`.
3. ☐ Enchufada, en **«Mejor rendimiento»** (Configuración › Sistema › Energía). Cerrar Edge y las otras apps.
4. ☐ Windows encendido hace **más de 10 minutos** (con el reloj). Desde acá, **no reiniciar**.

**PowerShell**, cuando se pida: Inicio › escribir «PowerShell» › **Windows PowerShell** (normal, **no** administrador). Al abrirlo, siempre estas dos líneas:
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
cd C:\dibujo-netbook
```

## Fila 0. Instalar y primera apertura (8 min)
La primera apertura la hace el script: **no abrir Bornera a mano** hasta el paso 6.
1. Configuración › Aplicaciones, buscar «Bornera». Versión de antes: **0.1.10** (figura como `0.1.10.0`).
2. Doble clic en `C:\dibujo-netbook\Bornera_0.1.11-alpha.1_x64_en-US.msi`, **sin desinstalar** la anterior. Nunca un `.exe` instalador. Si sale «Windows protegió su PC»: **«Más información»** › **«Ejecutar de todas formas»**.
3. Al terminar, si ofrece abrir Bornera, **destildarlo**.
4. Configuración › Aplicaciones: **una sola** «Bornera» y dice **`0.1.11.1`** (así figura ahí la `0.1.11-alpha.1`). Cerrar Configuración.
5. Esperar **1 minuto**. En PowerShell (abre y cierra Bornera 4 veces, no tocar nada):
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso reinicio -Etiqueta alpha-nueva -Carpeta C:\dibujo-netbook\textos
```
6. Ahora sí, abrir Bornera. La app no muestra su versión en la ventana: la dice la 1.ª línea del texto de «Probar» (fila 1, paso 3).

| Pasa si | ☐ |
|---|---|
| Hay **una sola** Bornera; el texto del script y el de `netbook1-fria.txt` dicen `Bornera 0.1.11-alpha.1` | ☐ |
| Está el menú de desarrollo (la llave) | ☐ |

La 1.ª apertura **informa**: mide «versión nueva». «Windows recién encendido» no se mide hoy.

## Fila 1. «Probar» (3 aperturas, 25 min) — decide
En cada apertura N (1, 2, 3):
1. Abrir Bornera. Si sale «Bornera no se cerró bien», **Esc**.
2. La llave › «Cierre de fase» › **«Probar la fase Interfaz…»**. No tocar nada mientras corre.
3. **«Copiar»**, pegar en el Bloc de notas y guardar en `textos` como `netbookN-fria.txt`. Cerrar el diálogo.
4. Otra vez: `netbookN-caliente.txt`.
5. Sin cerrar la app, **«Probar la escena G…»**: `netbookN-g1.txt`. Otra vez: `netbookN-g2.txt`. G va siempre al final, **nunca sola**: sin la fría y la caliente antes, no vale.
6. Cerrar con la X.

Textos: 1 ☐ fria ☐ caliente ☐ g1 ☐ g2 · 2 ☐ ☐ ☐ ☐ · 3 ☐ ☐ ☐ ☐

**Pasa si** la mediana de las 3 calientes ≤ tope. El máx. admitido va aparte: uno aislado, avisarme; dos, no pasa. En ms; lo juzgo yo con los textos.

| # | Qué mide | Tope | Máx. |
|---|---|---|---|
| S6 / S12 | Entrar a Simular: 2000 / 4 hojas | 300 | 330 |
| P1 | Miniaturas de la paleta | 50 | 55 |
| S7 | Clic en un Q (mediana / máx.) | 5 / 16 | 6 / 17,6 |
| S8 | Rearmar un Q | 50 | 55 |
| S9 | Un Paso (cuadro / gesto) | 33 / 100 | 36,3 / 110 |
| S10 | Parpadeo de un disparo | 33 | 36,3 |
| S11a / S11b | Primera visita a una hoja / volver | 1000 / 300 | 1100 / 330 |
| S13 / S14 | Reglas / barra de estado por cuadro | 5,5 / 1 vez | informa / — |
| S2–S5, F, B | Los topes que trae el texto | | |
| B15 | Con las 3 **frías** | 0 lentos | — |
| S1, B10, P2, Y1–W2 | **informan**, y el resto de las frías | — | — |

**Escena G:** mediana de las 3 `g2`; la `g1` calienta y no decide.

| # | Con − sin dibujos | Tope con dibujos |
|---|---|---|
| G1 | ≤ máx(1 ms, 25 %) | 300 |
| G2 | ≤ 1 ms | 5 |
| G3 guardar / abrir | ≤ máx(1 ms, 15 %) | 1000 / 3000 |
| G4 a G8 | ≤ 1 ms (G4: misma netlist) | — |
| G9 | ≤ máx(1 ms, 25 %) | — |

## Fila 2. R12, quieto (12 min) — decide
Con Bornera **cerrada**, en PowerShell. La abre y la cierra solo: **no tocar mouse ni teclado**.
```powershell
C:\dibujo-netbook\node.exe tests\bench\r12-quieto.mjs "--exe=C:\Program Files\Bornera\bornera.exe" --salida=textos\r12-netbook.json --capturas=textos\r12-capturas
```

| Pasa si la última línea dice «Pasa.» | ☐ |
|---|---|
| Quietos (marco y dibujos en Editar y Simular; KT «5 s» en Editar, Simular y Pausa; KT contando en Pausa): `0/0` en todas | ☐ |
| Controles (KT contando): **más de 0** cuadros en todas. Con 0, los `0/0` no valen | ☐ |

## Fila 3. A mano, touchpad, 1024×600 (15 min)
Bornera maximizada. Dos dedos arriba o abajo: zoom. Propiedades: panel de la derecha.

**a) Antes.** Ctrl+O, `C:\dibujo-netbook\marcha-parada.brn`. **F5** y probar:
1. **Mantener** apretado S1: K1 entra y H1 enciende.
2. Soltar S1: K1 y H1 **siguen** (retención).
3. Clic en S0: K1 y H1 caen y no vuelven al soltar. **F5** para volver a Editar.

**b) Dibujar.**
1. Sin nada elegido, Propiedades: Marco **A4 horiz.**; Autor, Cliente, Plano n.º y Revisión con cualquier dato.
2. **E** (Rectángulo): un recuadro alrededor de S1 y K1. **Esc**.
3. **T** (Texto): clic en un lugar vacío, escribir «Mando», Enter, «Marcha y parada», **Ctrl+Enter**.
4. **Ctrl+Mayús+S**: guardar en `textos` como **`marcha-parada-dibujada.brn`**. Avisa que ya no abre en la 0.1.10 o anterior.

**c) Después.** Cerrar Bornera, abrirla y abrir ese archivo. **F5** y repetir los 3 pasos de (a).

| Pasa si | ☐ |
|---|---|
| Abre igual: marco, rótulo, recuadro y texto como se dejaron | ☐ |
| Simula igual: los 3 pasos dan lo mismo que en (a) | ☐ |
| A ojo: texto y rótulo se leen, nada cortado | ☐ |

**d) Tirador (informa).** **F5** para volver a Editar. Zoom al **31 %** (barra de abajo; vale 30 a 33). Clic en el borde del recuadro y agarrar una esquina, 5 veces. Agarró **4** de 5. Cerrar **sin guardar**.

Resultado (Bruno, 2026-12-26, pasado en C3): la versión de antes y el tirador son los anotados arriba; el resto, en `bench.md`.

## Fila 4. P2 con los dos exes (5 min) — informa, sin regla
Bornera cerrada. En PowerShell, sin tocar nada:
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso abba -Exe C:\dibujo-netbook\bornera-recorte-js-a.exe -ExeB C:\dibujo-netbook\bornera-recorte-js-b-56122c4.exe -Etiqueta recorte-js -Carpeta C:\dibujo-netbook\textos
```

## Fila 5. «Soltar con todo seleccionado» (4 min) — informa
Abrir Bornera, la llave › **«Prueba automática…»**, no tocar nada. «Copiar» y guardar como `netbook-soltar.txt`. Cerrar.

## Al terminar
☐ Copiar `C:\dibujo-netbook\textos` entera al pendrive y pasármela con esta hoja.
