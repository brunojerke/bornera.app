# Netbook con Windows — cierre de la fase Interfaz (C1)

Para imprimir. Plan: `docs/plan-C1.md`. Cada fila tiene su **«Pasa si»**. Topes de la **netbook**, fijados antes de medir. Si algo no pasa: **frenar, anotar el dato y pasármelo**; no repetir sin acordarlo.

Fecha: ________ · Hora de inicio: ________ · Escala de Windows: ____ % · RAM: ____ GB

## Antes de empezar
1. ☐ En la PC (lo hago yo o vos con mi comando): correr `memoria-hojas.mjs` con el exe final; deja `memoria-una.brn` y `memoria-hojas.brn` en `%TEMP%\bornera-memoria-hojas`.
2. ☐ Al pendrive: `bornera-i5d2-final.exe`, esos dos `.brn`, `tests/circuitos/inversion-fases.brn` y esta hoja. Crear la carpeta `interfaz-netbook`.
3. ☐ Netbook **enchufada**, en **«Mejor rendimiento»** (Configuración › Sistema › Energía).
4. ☐ Cerrar todas las otras apps.

## Fila 0. El exe suelto
La 0.1.7 instalada **no se toca** (no se desinstala ni se instala nada). El exe usa el mismo perfil: «Abrir reciente», la configuración y las copias de recuperación son las mismas.
1. Copiar `bornera-i5d2-final.exe` a una carpeta nueva del Escritorio, `bornera-c1`.
2. Doble clic. Si sale «Windows protegió su PC»: **«Más información»** › **«Ejecutar de todas formas»**.
3. Si aparece «Bornera no se cerró bien»: **Descartar**.

| ☐ | Pasa si |
|---|---|
| ☐ | Abre y dice `0.1.8-alpha.1` |

> No guardar con este exe encima de `.brn` que uses con la 0.1.7.

## Fila 0b. Configuración por defecto
`bornera.config` se comparte con la 0.1.7. **Restablecer** la deja en los valores por defecto (no hace falta borrar el perfil, que se llevaría «Abrir reciente»).
1. Abrir el exe. Herramientas › Configuración… › **Restablecer** (si está gris, ya está por defecto). Cerrar el diálogo y la app con la X.
2. Abrir el exe otra vez › Herramientas › Configuración…: **Restablecer está gris**. Cerrar.
3. Una 3.ª vez, igual: sigue gris. Cerrar.

| ☐ | Pasa si |
|---|---|
| ☐ | En las dos aperturas de control, Restablecer está gris (tema oscuro, letra 100 %, sin modo liviano) |

## Fila 1. «Probar la fase Interfaz» (3 aperturas × fría + caliente)
En cada apertura N (1, 2, 3):
1. Abrir el exe. Menú de desarrollo (la llave) › «Cierre de fase» › **«Probar la fase Interfaz…»**. No tocar nada mientras corre (la 1.ª tarda más: calienta).
2. **«Copiar»**, pegar en el Bloc de notas y guardar en `interfaz-netbook` como `netbookN-fria.txt`. Cerrar el diálogo.
3. Otra vez, y guardar como `netbookN-caliente.txt`.
4. Cerrar con la X.

| Apertura | Fría | Caliente |
|---|---|---|
| 1 | ☐ | ☐ |
| 2 | ☐ | ☐ |
| 3 | ☐ | ☐ |

**Cómo se juzga:** de las 3 calientes, **mediana ≤ tope**; el **máx. ≤ tope + máx(1 ms, 10 %)** va aparte (un pico aislado: avisarme; dos: no pasa). Todo en ms. Lo juzgo yo con los textos; anotá solo si algo te llamó la atención.

| # | Qué mide | Tope | Máx. admitido |
|---|---|---|---|
| S6 | Entrar a Simular, potencia 2000 | 300 | 330 |
| P1 | Miniaturas de la paleta | 50 | 55 |
| S7 | Clic en un Q con M girando (mediana / máx. de 20) | 5 / 16 | 6 / 17,6 |
| S8 | Rearmar un Q sobre un puente | 50 | 55 |
| S9 | Un Paso en la cadena de 100 (cuadro / gesto) | 33 / 100 | 36,3 / 110 |
| S10 | Parpadeo de un disparo, cada cuadro | 33 | 36,3 |
| S11a | Primera visita a una hoja de 2000 | 1000 | 1100 |
| S11b | Volver a esa hoja | 300 | 330 |
| S12 | Entrar a Simular con 4 hojas de 500 | 300 | 330 |
| S13 | Redibujar las reglas por cuadro (mediana) | 5,5 | informa |
| S14 | Actualizaciones de la barra por cuadro (máx.) | 1 | — |
| P2, S1 | Arranque; Simular mando 2000 | informa | — |
| Desglose S12 | R4 · netlist · iniciar · cuadro (nota de S12 en el texto) | informa | — |

La marca de configuración (leer y aplicar, 0,7 ms en la PC) **no sale en el texto de «Probar»**: en la netbook no se mide (ver el plan).

## Fila 1b. Apertura 4 con el modo liviano (informa)
1. Abrir el exe. Herramientas › Configuración… › tildar **Modo liviano** › cerrar.
2. Fila 1, pasos 1–4, como `netbook4-fria.txt` y `netbook4-caliente.txt`.
3. Abrir el exe, **destildar** Modo liviano y cerrar.
4. ☐ **Modo liviano apagado** (Configuración: Restablecer gris).

## Fila 2. A mano, a 1024×600, maximizada
1. **Componentes:** recorrer las carpetas con scroll, colocar un símbolo de cada una, buscar «relé» y borrar.
2. **Menú:** Alt (subraya letras), F10 (abre Archivo), Alt+letra, Esc. Reglas y barra de estado visibles. Al final de la fila: **Alt+F4**.
3. **F6 y F8:** `inversion-fases.brn`, F5, F6 (Pausa), F8 (Paso), F6 (sigue), F5.
4. **Pestañas:** agregar hojas hasta tener 10; pasar por todas; renombrar una.
5. **Panel Estado (Propiedades en Simular):** `inversion-fases.brn`, F5, clic en K1: se ve su estado sin recorte; Parámetros oculto.
6. **Renumerar:** abrir `memoria-una.brn`. Herramientas › Renumerar todo: anotar cuántas cambian; Renumerar; Ctrl+Z vuelve todo de una vez.
7. **Letra 125 %:** Configuración › Tamaño 125 %: menú, paleta y Propiedades sin recorte. Volver a 100 %.

| # | Pasa si | ☐ |
|---|---|---|
| 1 | Carpetas legibles, scroll suave, se coloca de todas | ☐ |
| 2 | Menú y teclas responden; Alt+F4 cierra la app sin pedir nada raro | ☐ |
| 3 | F6 pausa y F8 da un paso; la app no se recarga y el foco no se va | ☐ |
| 4 | 10 pestañas usables (scroll o recorte prolijo) | ☐ |
| 5 | Estado legible en el panel | ☐ |
| 6 | Cambian: ______ · un solo deshacer | ☐ |
| 7 | Nada cortado a 125 % | ☐ |

## Fila 3. Nitidez de la letra (escala de Windows)
Configuración › Sistema › Pantalla › Escala: **100 %**, mirar menú, paleta y reglas; después **125 %**, mirar lo mismo; volver a la de siempre.

| ☐ | Pasa si |
|---|---|
| ☐ | A 100 % y 125 % la letra se ve nítida, no borrosa ni con bordes de color |

## Fila 4. Efectos de animación apagados
1. Configuración › Accesibilidad › Efectos visuales › **Efectos de animación: Desactivado**.
2. Abrir el exe, `inversion-fases.brn`, **F5**, clic en **F2** (dispara).

| ☐ | Pasa si |
|---|---|
| ☐ | F2 queda con el contorno **fijo**: no parpadea ni se mueve nada |

3. ☐ Después de mirarlo: **volver a activar** «Efectos de animación».

## Fila 5. Memoria (informa)
1. Abrir el exe, abrir `memoria-hojas.brn`, pasar por las 4 hojas, esperar 10 s.
2. Ctrl+Mayús+Esc › Procesos › desplegar «Bornera»: anotar la Memoria de la fila «Bornera» (suma Bornera + WebView2).

Memoria: ______ MB

## Fila 6. Con 4 GB
1. Configuración › Privacidad y seguridad › **Cifrado del dispositivo**. Si está **activo**: Panel de control › BitLocker › **Suspender protección**, y anotar la **clave de recuperación** (aka.ms/myrecoverykey).
2. Win+R › `msconfig` › Arranque › **Opciones avanzadas** › tildar **«Cantidad máxima de memoria»** › **4096** › Aceptar › Aceptar › **Reiniciar**.
3. Administrador de tareas › Rendimiento › Memoria: dice 4 GB.
4. Fila 5 otra vez. Después F5, apretar algo, Ctrl+S con otro nombre.
5. Volver: `msconfig` › Opciones avanzadas › **destildar** › Aceptar › Reiniciar. Administrador de tareas: **8 GB**. Si suspendiste BitLocker: **Reanudar protección**.

| ☐ | Pasa si |
|---|---|
| ☐ | Con 4 GB abre, simula y guarda sin error. Memoria: ______ MB |
| ☐ | Al final, 8 GB y BitLocker como estaba |

## La PC el mismo día
Enchufada, «Mejor rendimiento», LegionSpace en Performance, sin otra Bornera.
1. Fila 1 con `bornera-i5d2-final.exe`, guardando en `C:\Users\jerke\Downloads\interfaz-pc\` como `pcN-fria.txt` / `pcN-caliente.txt` (fuera del repo). P2 **informa** (la fase sumó ≈ +10 ms).
2. Copiar `interfaz-netbook` del pendrive a `C:\Users\jerke\Downloads\interfaz-netbook\` y pasarme las dos carpetas.
3. Antes del ABBA: borrar `bornera.config` (y `bornera.tema`, `bornera.reglas`) del perfil y confirmar **0 `msedge`** abiertos (`Get-Process msedge`). Lo hago yo.
4. El ABBA contra 0.1.7 (`--interfaz`) y el humo completo los corro yo en la PC.
