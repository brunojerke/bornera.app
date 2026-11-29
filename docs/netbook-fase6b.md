# Netbook con Windows — cierre de 6b

Para imprimir. Plan: `docs/plan-fase6b.md` §3 (C2 arma esta hoja; C3 es el día de la netbook). Cada fila tiene su **«Pasa si»**. Los topes son los de la **netbook**, salvo en «La PC el mismo día».

Versión instalada: `0.1.7-alpha.____` · Fecha: ________ · Hora de inicio: ________

> **El mismo día, en la PC**, con el mismo `.msi` y el mismo protocolo (ver el final). Textos: **`netbook1-fria.txt`** en la netbook, **`pc1-fria.txt`** en la PC.

## Antes de empezar
1. ☐ Netbook **enchufada**, en **«Mejor rendimiento»** (Configuración › Sistema › Energía).
2. ☐ Cerrar todas las otras apps.
3. ☐ En el pendrive, de `tests/circuitos/` del repo: `biblioteca2.brn`, `inversion-fases.brn` e `inversion-corto.brn`. Y esta hoja.
4. ☐ Crear en el pendrive la carpeta `fase6b-netbook`.

## Fila 0. Instalar la alpha.1 encima de la 0.1.6

> **El `.msi` sale del borrador** que arma `release.yml` en GitHub cuando se sube el tag `v0.1.7-alpha.1` (no es público). El tag lo subo yo **solo con tu autorización escrita**.

**Regla:** la 0.1.6 se instaló con el `.msi`; esta también. **Nunca** el `.exe` (NSIS): deja dos «Bornera».

1. En GitHub, repo de Bornera: **Releases**. El borrador dice **«Draft»** y se llama `v0.1.7-alpha.1`.
2. Abrirlo. En **Assets**, bajar el archivo que termina en **`.msi`** y copiarlo al pendrive.
3. En la netbook, **sin desinstalar** la 0.1.6, doble clic en el `.msi`.
4. Si sale «Windows protegió su PC» (SmartScreen): **«Más información»** › **«Ejecutar de todas formas»** (no está firmado).
5. Seguir el instalador hasta el final.
6. Configuración › Aplicaciones › Aplicaciones instaladas: buscar «Bornera».
7. Abrir Bornera y mirar la versión.

| ☐ | Pasa si |
|---|---|
| ☐ | Hay **una sola** «Bornera» en la lista y la app dice `0.1.7-alpha.1` |

> **No volver a la 0.1.6 con estos archivos.** Un `.brn` guardado con la 0.1.7 puede **no abrir** en la 0.1.6 (con los relés nuevos o la biblioteca 2 cableados; nota (d) de `ideas.md`).

## Fila 1. «Probar la fase 6b» (3 aperturas × fría + caliente)

Cada **apertura**: abrir Bornera, correr la prueba dos veces y cerrarla. La **1.ª** es **fría** (solo informa); la **2.ª**, **caliente**, decide.

En las aperturas 1, 2 y 3 (el número del nombre es el de la apertura):
1. Abrir Bornera. Si aparece «Bornera no se cerró bien», **Descartar**.
2. En **Editar**: menú de desarrollo (la llave) › «Cierre de fase» › **«Probar la fase 6b…»**. No tocar nada mientras corre.
3. En el diálogo, **«Copiar»**, pegar en el Bloc de notas y guardar en `fase6b-netbook` como `netbook1-fria.txt`. Cerrar el diálogo.
4. Otra vez «Probar la fase 6b…», «Copiar» y guardar como `netbook1-caliente.txt`.
5. Cerrar Bornera con la X.

| Apertura | Fría | Caliente |
|---|---|---|
| 1 | ☐ `netbook1-fria.txt` | ☐ `netbook1-caliente.txt` |
| 2 | ☐ `netbook2-fria.txt` | ☐ `netbook2-caliente.txt` |
| 3 | ☐ `netbook3-fria.txt` | ☐ `netbook3-caliente.txt` |

**Cómo se juzga** (`plan-fase6b.md` §3, `plan-T47.md` §2): cada valor, de las 3 calientes. Pasa si la **mediana ≤ tope**; el **máx. ≤ tope + máx(1 ms, 10 %)** va aparte: un pico aislado → repetir una vez; dos → no pasa. S7 trae dos valores («mediana / máx. de 20»), cada uno con su tope.

| # | Qué mide | Tope | Máx. admitido | Cal. 1 | Cal. 2 | Cal. 3 | ☐ |
|---|---|---|---|---|---|---|---|
| S6 | Entrar a Simular, potencia 2000 al 31 %, hasta nítido | 300 | 330 | | | | ☐ |
| P1 | Miniaturas de la paleta (53) de cero | 50 | 55 | | | | ☐ |
| S7 med. | Clic en un Q con M girando (mediana de 20) | 5 | 6 | | | | ☐ |
| S7 máx. | Ídem (máx. de 20) | 16 | 17,6 | | | | ☐ |
| S8 | Rearmar un Q sobre un puente L1–L2 (vuelve a disparar), máx. | 50 | 55 | | | | ☐ |
| S1 | Entrar a Simular, mando 2000 | informa (300) | — | | | | — |
| P2 | Arranque hasta el primer cuadro nítido (una por apertura) | informa | — | | | | — |

Todo en ms. También: ☐ el encabezado dice **«con disco»** (si dice «sin disco», anotarlo).

**El resto de la tabla** (B1–B16, F1–F3, S2–S5 y lo demás) se copia igual con «Copiar», en los mismos textos; se juzga en C3 con los topes vigentes (`plan-fase6.md` §4). Las frías solo informan.

## Fila 2. Biblioteca 2

A 1024×600, Bornera maximizada, hoja nueva.

1. Bajar por la paleta: **Mando** (Alimentación, Entradas, Sensores, Contactos, Bobinas, Actuadores, Señalización) y **Potencia** (Protección, Maniobra, Cargas, Fuentes, Transformación).
2. Plegar y desplegar un subgrupo. Pasar el mouse por algunas miniaturas.
3. Buscar **«relé»**. Borrar la búsqueda.
4. Abrir `biblioteca2.brn`. **F5**. Clic en **B1** (sensor). Mantener **B2** (presostato NC) y soltar. Otro clic en B1. **F5**.

| ☐ | Pasa si |
|---|---|
| ☐ | **53 miniaturas** en 12 subgrupos, nítidas, con tooltip; plegar oculta y desplegar las devuelve |
| ☐ | Con «relé» aparecen el **Relé de control de fases** y el **de sobrecorriente**; al borrar, vuelve toda |
| ☐ | `biblioteca2.brn` abre sin avisos; en reposo, nada encendido |
| ☐ | Clic en B1 enciende **K1, Y1 y M1**, sin avisos |
| ☐ | Mantener B2 apaga los tres; al soltarlo vuelven. Otro clic en B1 apaga todo |

## Fila 3. Potencia simulada

**a) `inversion-fases.brn`.** **F5**. Mantener **S1** y soltar. Clic en **F2** (térmico). Otro clic en F2. Mantener S1 y soltar. Mantener **S0** y soltar. Mantener **S2** y soltar. Mantener S0 y soltar. **F5**.

| ☐ | Pasa si |
|---|---|
| ☐ | Al entrar, sin avisos (F3 accionado: fases bien) |
| ☐ | S1: M1 gira **horario**; S0 lo para; S2: **antihorario** |
| ☐ | Clic en F2: «F2 disparó (sobrecarga)», contorno rojo, K1 cae y **M1 se para** |
| ☐ | Otro clic en F2 lo rearma y borra el aviso; S1 de nuevo: **gira** |

**b) `inversion-corto.brn`** (la inversión sin enclavamiento). **F5**. **Mayús+clic** en S1 (queda fijado). Mayús+clic en S2. Mayús+clic en S1 y en S2 (se sueltan). Mantener S0 y soltar. Clic en **Q1**. **F5**.

| ☐ | Pasa si |
|---|---|
| ☐ | S1 fijado: M1 gira |
| ☐ | S2 fijado: «Q1 disparó: cortocircuito entre L1 y L3», Q1 abierto con contorno rojo, M1 quieto, **la simulación sigue** (sin «Simulación detenida») |
| ☐ | Soltar los dos y S0: K1 y K2 caen; clic en Q1: cerrado, sin aviso nuevo |
| ☐ | Al salir con F5, el título **no** tiene «•» |

## Al terminar
1. ☐ Abrir Bornera; si aparece «Bornera no se cerró bien», **Descartar** cada copia. Cerrar.
2. ☐ Traer la carpeta `fase6b-netbook` con los **6 textos** y esta hoja anotada.

## La PC el mismo día

> **El mismo día que la netbook**, con el **`.msi` del mismo tag**, **el mismo protocolo** y en las condiciones del banco: **enchufada, «Mejor rendimiento», LegionSpace en Performance**; cerrar el Administrador de tareas, Configuración y Edge (LegionSpace y el overlay de NVIDIA quedan); sin otra Bornera abierta.

1. Instalar el mismo `.msi` **encima de la 0.1.6** (fila 0, pasos 3 a 7). Pasa si: **una sola** «Bornera» y `0.1.7-alpha.1`.
2. Fila 1 entera, guardando en `C:\Users\jerke\Downloads\fase6b-pc\` como `pc1-fria.txt`, `pc1-caliente.txt` … `pc3-caliente.txt` (fuera del repo).
3. Copiar `fase6b-netbook` del pendrive a `C:\Users\jerke\Downloads\fase6b-netbook\`.
4. Pasarme las dos carpetas. K no se recalcula (K1 = 3, K2 = 5,5).

Topes de la PC, con la misma regla (mediana ≤ tope; máx. ≤ tope + máx(1 ms, 10 %) aparte), en ms:

| # | Tope | Máx. admitido | Cal. 1 | Cal. 2 | Cal. 3 | ☐ |
|---|---|---|---|---|---|---|
| S6 | 54,5 | 60,0 | | | | ☐ |
| P1 | 9,1 | 10,1 | | | | ☐ |
| S7 med. | 1,7 | 2,7 | | | | ☐ |
| S7 máx. | 5,3 | 6,3 | | | | ☐ |
| S8 | 16,7 | 18,4 | | | | ☐ |

## Resultados (para pasarme)
- Una sola Bornera ☐ netbook ☐ PC · Filas 2 ☐ 3a ☐ 3b ☐
- Frías fuera del rango: ______________________
- Sorpresas: ____________________________________________
