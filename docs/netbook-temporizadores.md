# Netbook con Windows — C2 de la fase Temporizadores

Para imprimir. Plan: `docs/plan-C2-temporizadores.md`. Topes de la **netbook**, fijados antes de medir (`netbook-fase6c.md`, `plan-fase-temporizadores.md` §4, planes de T59, T60 y C1). Si algo no pasa: **frenar, anotar el dato y pasármelo**; no repetir sin acordarlo.

Versión: `0.1.10-alpha.1` · Fecha: ________ · Hora: ________

## Antes de empezar
1. ☐ Pendrive: carpeta `temporizadores-netbook` con el `.msi`, `tests/bench/t59-netbook.ps1`, `tests/bench/p2-arranque.ps1` y `tests/circuitos/temporizadores.brn`. Y esta hoja.
2. ☐ Netbook **enchufada**, en **«Mejor rendimiento»** (Configuración › Sistema › Energía). Cerrados Edge, el Administrador de tareas, Configuración y las otras apps.

## Fila 0. Instalar la alpha.1 encima de la 0.1.9
Siempre el **`.msi`**; nunca el `.exe` (NSIS), que deja dos «Bornera».
1. En Configuración › Aplicaciones, Bornera tiene que decir **0.1.9**. Si no, instalar primero el `.msi` de la 0.1.9.
2. En la PC, GitHub, repo de Bornera › **Releases** › `Bornera v0.1.10-alpha.1`, que dice **«Draft»**. No publicarlo.
3. En **Assets**, bajar el que termina en **`.msi`** y copiarlo al pendrive.
4. En la netbook, **sin desinstalar** la 0.1.9, doble clic en el `.msi`.
5. Si sale «Windows protegió su PC» (SmartScreen): **«Más información»** › **«Ejecutar de todas formas»** (no está firmado).
6. Seguir hasta el final. Configuración › Aplicaciones: buscar «Bornera». Abrirla.

| Pasa si | ☐ |
|---|---|
| **Una sola** «Bornera» y la app dice `0.1.10-alpha.1` | ☐ |
| Está el menú de desarrollo (la llave) | ☐ |

> **Aviso:** un `.brn` con un **KT o sus contactos cableados no abre en la 0.1.9**. No guardar con esta versión encima de archivos que uses con la 0.1.9.

## Fila 1. «Probar la fase Interfaz» (3 aperturas × fría + caliente)
En cada apertura N (1, 2, 3):
1. Abrir Bornera. Si sale «Bornera no se cerró bien», **Esc**.
2. Menú de desarrollo (la llave) › «Cierre de fase» › **«Probar la fase Interfaz…»**. No tocar nada mientras corre.
3. **«Copiar»**, pegar en el Bloc de notas y guardar en `temporizadores-netbook` como `netbookN-fria.txt`. Cerrar el diálogo.
4. Otra vez: `netbookN-caliente.txt`. Cerrar con la X.

Textos: 1 ☐ `netbook1-fria.txt` ☐ `netbook1-caliente.txt` · 2 ☐ ☐ · 3 ☐ ☐

**Pasa si**, de las 3 calientes, la **mediana ≤ tope**; el **máx. ≤ máx. admitido** va aparte (uno aislado, avisarme; dos, no pasa). En ms. Lo juzgo yo con los textos.

| # | Qué mide | Tope | Máx. admitido |
|---|---|---|---|
| S6 | Entrar a Simular, potencia 2000 | 300 | 330 |
| P1 | Miniaturas de la paleta (54) | 50 | 55 |
| S7 | Clic en un Q con M girando (mediana / máx. de 20) | 5 / 16 | 6 / 17,6 |
| S8 | Rearmar un Q sobre un puente | 50 | 55 |
| S9 | Un Paso en la cadena de 100 (cuadro / gesto) | 33 / 100 | 36,3 / 110 |
| S10 | Parpadeo de un disparo | 33 | 36,3 |
| S11a / S11b | Primera visita a una hoja / volver | 1000 / 300 | 1100 / 330 |
| S12 | Entrar a Simular, 4 hojas | 300 | 330 |
| S13 | Reglas por cuadro (mediana) | 5,5 | informa |
| S14 | Barra de estado, veces por cuadro | 1 | — |
| S2–S5, F, B | Los topes que trae el texto | | |
| B10, S1, P2, Y1–W2 | **informan** | — | — |

X1–X4 y FF1–FF4 (temporizadores) no están en «Probar»: se miden solo en la PC, con Node.

## Fila 2. R12 en reposo con la alpha (≈ 80 min, sin tocar nada)
**Abrir PowerShell:** Inicio › escribir «PowerShell» › **Windows PowerShell** (normal, **no** como administrador). Estas dos líneas (cambiar `E:` por la letra del pendrive):
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
cd E:\temporizadores-netbook
```
Con Bornera cerrada. Los scripts la abren y la cierran solos: **no tocar el mouse ni el teclado**. Los `.txt` quedan al lado.

**a) Cuenta regresiva (≈ 35 min):**
```powershell
.\t59-netbook.ps1 -Exe "C:\Program Files\Bornera\bornera.exe"
```
**b) Falta de fase (≈ 45 min; en la PC tardó 43):**
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso reposo -T60
```

| Texto | Pasa si dice **PASA** en | Informa | ☐ |
|---|---|---|---|
| `p2-netbook-reposo-t59.txt` | R12-0 (0 cuadros y 0 turnos), CPU (AA) y `cuenta` (≤ 10 cuadros/s, ≤ 11 turnos/s, CPU ≤ +100 ms/s sobre chica) | `cien` | ☐ |
| `p2-netbook-reposo-t60.txt` | R12-0 sin falta, CPU sin falta (AA) y `falta` (contando 0/0; vence − a mano ≤ 1 turno) | ventanas después del disparo | ☐ |

## Fila 3. `temporizadores.brn` a mano (cronómetro, ±0,3 s)
Abrir `temporizadores.brn` y **F5**.

| Hacer | Pasa si | ☐ |
|---|---|---|
| Clic en S1 | KM1 y KM3 entran; **a los 5 s** entra KM2 y cae KM3 | ☐ |
| Clic en S0 | KM1 cae; **H1 se apaga a los 5 s** | ☐ |
| Clic en S1; a los 2 s, **F6** (Pausa) | La cuenta junto a KT1 se congela | ☐ |
| **F6** otra vez | KT1 vence **3 s después** | ☐ |
| S0, S1, **F6** y **F8** (Paso) | La barra dice «Paso …: venció KT1» | ☐ |

## Fila 4. Falta de fase con M1 de 6 bornes
**F5** (a Editar). Borrar el cable de **L3** que sale de la alimentación trifásica.

**(i) Estrella.** Clic en KT1 › Propiedades › Tiempo **20**. **F5**, clic en S1 y cronómetro.

| Pasa si | Medido (s) | ☐ |
|---|---|---|
| **A los 10 s**, aviso «F1 disparó: falta de fase en M1», KM1 cae; Q1 no dispara | 10,1 | ☑ |

**(ii) Al pasar a triángulo — decide.** **F5**, KT1 › Tiempo **5**, **F5**, clic en S1 y cronómetro desde S1. Hacerlo **3 veces** (entre una y otra, F5 y F5).

| Pasa si | 1.ª (s) | 2.ª (s) | 3.ª (s) | ☐ |
|---|---|---|---|---|
| A los 5 s entra KM2 y cae KM3; **F1 dispara a los 10 s desde S1, no a los 15** (la cuenta sigue al cambiar a triángulo); Q1 no | 10,0 | 9,9 | 10,2 | ☑ |

Resultado (Bruno, 2026-12-17): filas 3 y 4 pasan, todas dentro de ±0,3 s. La fila 3 no lleva tiempos anotados; los de la fila 4 son los de arriba (en (ii), F1 desde S1).

Al terminar, cerrar **sin guardar**.

## La PC el mismo día
**Enchufada, «Mejor rendimiento», LegionSpace en Performance.** Cerrar el Administrador de tareas, Configuración y Edge. Sin msedge ocultos: esto no tiene que mostrar nada (si muestra, `Stop-Process -Name msedge`):
```powershell
Get-Process msedge -ErrorAction SilentlyContinue
```
1. El mismo `.msi`, fila 0 desde el paso 4.
2. Fila 1 como `pc1-fria.txt` … `pc3-caliente.txt`, en `C:\Users\jerke\Downloads\temporizadores-pc\`.
3. Copiar `temporizadores-netbook` a `C:\Users\jerke\Downloads\` y pasarme las dos carpetas.
