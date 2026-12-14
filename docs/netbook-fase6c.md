# Netbook con Windows — C2 de la fase 6c

Para imprimir. Plan: `docs/plan-C2-fase6c.md`. Topes de la **netbook**, fijados antes de medir. Si algo no pasa: **frenar, anotar el dato y pasármelo**; no repetir sin acordarlo.

Versión: `0.1.9-alpha.____` · Fecha: ________ · Hora: ________

## Antes de empezar
1. ☐ Pendrive: carpeta `fase6c-netbook` con el `.msi`, `tests/bench/p2-arranque.ps1` y `tests/circuitos/sistemas.brn`. Y esta hoja.
2. ☐ Netbook **enchufada**, en **«Mejor rendimiento»** (Configuración › Sistema › Energía). Las otras apps, cerradas.
3. ☐ Abrir Bornera y anotar, para la fila 3b: los 3 primeros de «Abrir reciente» ______________________ · Herramientas › Configuración: tema ________ · letra ____ %. Cerrar con la X.

## Fila 0. Instalar la alpha.1 encima de la 0.1.8
Siempre el **`.msi`**; nunca el `.exe` (NSIS), que deja dos «Bornera».
1. En Configuración › Aplicaciones, Bornera tiene que decir **0.1.8**. Si no, instalar primero el `.msi` de la 0.1.8.
2. En la PC, GitHub, repo de Bornera › **Releases** › `Bornera v0.1.9-alpha.1`, que dice **«Draft»**. No publicarlo.
3. En **Assets**, bajar el que termina en **`.msi`** y copiarlo al pendrive.
4. En la netbook, **sin desinstalar** la 0.1.8, doble clic en el `.msi`.
5. Si sale «Windows protegió su PC» (SmartScreen): **«Más información»** › **«Ejecutar de todas formas»** (no está firmado).
6. Seguir hasta el final. Configuración › Aplicaciones: buscar «Bornera». Abrirla.

| Pasa si | ☐ |
|---|---|
| **Una sola** «Bornera» y la app dice `0.1.9-alpha.1` | ☐ |

> **Aviso:** un `.brn` con el **final conmutado** cableado **no abre en la 0.1.8**. No guardar con esta versión encima de archivos que uses con la 0.1.8.

## Fila 1. «Probar la fase Interfaz» (3 aperturas × fría + caliente)
En cada apertura N (1, 2, 3):
1. Abrir Bornera. Si sale «Bornera no se cerró bien», **Esc**.
2. Menú de desarrollo (la llave) › «Cierre de fase» › **«Probar la fase Interfaz…»**. No tocar nada mientras corre.
3. **«Copiar»**, pegar en el Bloc de notas y guardar en `fase6c-netbook` como `netbookN-fria.txt`. Cerrar el diálogo.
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
| B10, S1, P2, netlist (desglose de S12) | **informan** | — | — |

**Las 6 nuevas informan: no fallan.** Si una mediana de la netbook pasa de **16,7 ms** (un cuadro a 60 FPS), va **«revisar»**: es una alerta. La columna N/PC la completo yo.

| # | Qué mide | Mediana (ms) | N/PC | Revisar |
|---|---|---|---|---|
| Y1 / Y2 | «Sistemas»: entrar / 200 S1 | 18,0 / 31,7 | 3,0 / 3,7 | ☒ / ☒ |
| Z1 / Z2 | «Trifásica»: entrar / 200 S1 | 21,8 / 52,9 | 3,2 / 3,7 | ☒ / ☒ |
| W1 / W2 | «Sensores»: entrar / 200 B | 7,0 / 21,6 | 3,0 / 3,8 | ☐ / ☒ |

## Fila 2. `sistemas.brn`
Abrir `sistemas.brn` y **F5**.

| Hacer | Pasa si | ☐ |
|---|---|---|
| Nada | T2 relleno, H1 encendida, M1 quieto, sin avisos | ☐ |
| Clic en B1 | K1 entra y M1 gira **horario**; otro clic lo suelta | ☐ |
| Mantener S1 (final conmutado) | K1 entra, M1 gira y **H1 se apaga**; al soltar, vuelve | ☐ |
| Clic en B1 y clic en Q1 | T2 sin relleno y M1 quieto; otro clic en Q1 y gira | ☐ |
| F5 | Vuelve a Editar; el título sin «•» | ☐ |

## Fila 3. P2 por etapas (informa)
**Abrir PowerShell:** Inicio › escribir «PowerShell» › **Windows PowerShell**. En **cada ventana nueva**, estas dos líneas (la política vale solo para esa ventana; cambiar `E:` por la letra del pendrive):
```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass -Force
cd E:\fase6c-netbook
```
Con Bornera cerrada. El script la abre y la cierra solo: no tocar nada. Los `.txt` quedan al lado.

**a) Con el puerto de depuración** (3 aperturas; las 3 sin él son los P2 de la fila 1). Si difieren más de 5 %, lo anoto con la causa.
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso puerto
```
**b) Perfil vacío**, en una carpeta temporal que se borra sola. El real no se toca.
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso perfil-vacio
```

| Pasa si | ☐ |
|---|---|
| El texto dice «Perfil real: **SIN CAMBIOS**» | ☐ |
| Al abrir Bornera, los 3 recientes, el tema y la letra son los anotados al empezar | ☐ |

**c) Defender.** Inicio › «PowerShell» › clic derecho en Windows PowerShell › **Ejecutar como administrador** › Sí. Las dos líneas de arriba y después la de abajo. Cuando avise, abrir Bornera **una vez** con doble clic y esperar. Solo graba: no baja ninguna protección. Cerrar Bornera y esa ventana.
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso defender
```
**d) Tras reiniciar, 3 veces** ☐ ☐ ☐: Inicio › **Reiniciar** (no «Apagar»); entrar, esperar **2 minutos** sin abrir nada; PowerShell, las dos líneas y:
```powershell
.\p2-arranque.ps1 -Equipo netbook -Caso reinicio
```

## La PC el mismo día
**Enchufada, «Mejor rendimiento», LegionSpace en Performance.** Cerrar el Administrador de tareas, Configuración y Edge. Sin msedge ocultos: esto no tiene que mostrar nada (si muestra, `Stop-Process -Name msedge`):
```powershell
Get-Process msedge -ErrorAction SilentlyContinue
```
1. El mismo `.msi`, fila 0 desde el paso 4.
2. Fila 1 como `pc1-fria.txt` … `pc3-caliente.txt`, en `C:\Users\jerke\Downloads\fase6c-pc\`. Copiar ahí `p2-arranque.ps1` y hacer la fila 3 desde esa carpeta (`cd`), con `-Equipo pc`.
3. Copiar `fase6c-netbook` a `C:\Users\jerke\Downloads\` y pasarme las dos carpetas.

## Resultados (2026-12-14, detalle en `docs/bench.md`)
- **Fila 1:** pasa en la netbook y en la PC. S8 con un máx. aislado (71,8; admitido 55; mediana 32,4).
- **Fila 3:** a, b y d hechas en las dos; b dice «SIN CAMBIOS» en las dos. c (Defender), salteada. P2: la demora está en bajar el JS.
- **Falta que Bruno confirme:** fila 0 ☐ netbook ☐ PC · fila 2 ☐ · recientes, tema y letra de la 3b ☐
