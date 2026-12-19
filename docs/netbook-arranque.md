# «Arreglo arranque», etapa 1: E4, 1.ª apertura y Defender

Solo se mide; la app no cambia. Sigue a `netbook-p2b.md`. Pasos: `netbook-arranque-pasos.txt`. Datos: `bornera-exes\arranque` (`netbook-txt`, `pc`).

## Reglas (Bruno, antes de medir)
- **E4** sirve si, contra E0 en la netbook (medianas, 3 bloques E0 E4 E4 E0), bajan **página a configuración ≥ 87 ms Y P2 ≥ 87 ms**. Antes, traza en la PC sin `GetAll` crítico.
- **1.ª apertura** «fría» si su P2 pasa de 2× la mediana de las seguidas del mismo caso.
- **Defender** es causa si excluir 2 carpetas y 2 procesos baja la 1.ª apertura o página a configuración ≥ 87 ms (mediana).

## Exes (`0.1.10-arr.0`, de 6c13db9; SHA-256 completos en `SHA256.txt` y `E5-dato\SHA256.txt`)
- E0 (`287fdb847837`): 0.1.10 recompilada. E4 (`b7e68ed8435e`): E0 + `sessionStorage` y `localStorage` en memoria desde `app.html`. `.msi` de la release: `91c27a7dc6b4`.
- E5 (`799dfce3ef82`): E4 + IndexedDB después del nítido. Dato de PC, no fue a la netbook.
- Código: `e4.patch` y `e5-sobre-e4.patch`, sobre 6c13db9.

## Resultados (netbook, 2026-12-19; ms)
**E4 no sirve:** P2 no llega a 87.

| Medianas (6 + 6) | Página a config. | P2 | Lanzar a nítido |
|---|---:|---:|---:|
| E0 | 589,5 | 696,4 | 2179,5 |
| E4 | 478,1 | 634,0 | 2046,5 |
| **Baja, bien calculada** | **111,4** | **62,4** | - |
| **Baja, la del script** | **99,0** | **49,4** | 133,0 |
| PC, 0x5 (informa): bien / script | 97,4 / 88,2 | 34,1 / 26,9 | - / 32,6 |

- **Dos valores:** con n par, el script toma el valor central de arriba en vez de promediar los dos del medio. **El veredicto no cambia.** No se tocó ahora (tarea de banco en `ideas.md`). «Lanzar a nítido» es la del script.
- T4 baja de 165,8 a 14,8, pero de configuración a nítido E0 tarda siempre 104–109 y E4 entre 107 y 281: la espera se muda en 3 de 6.
- En las trazas de E4, T1 (el HTML espera al servicio de red, que carga las cookies) es el 92–97 % de T1+T4.

**1.ª apertura: no es fría en ningún caso.** Los 2223,8 de C2 no se repitieron. C2 fue con Windows recién **encendido** y una versión **nueva**; acá, reinicios y el mismo `.msi`. La causa sigue sin saberse (se mide en el próximo C2: `ideas.md`).

| Caso | P2 1.ª | Seguidas | Veces |
|---|---:|---:|---:|
| Sin exclusión 1 / 2 | 764,8 / 640,2 | 690,8 / 670,3 | 1,11 / 0,96 |
| Reinstalada | 624,8 | 673,9 | 0,93 |
| Con exclusión 1 / 2 | 835,8 / 582,7 | 824,0 / 665,0 | 1,01 / 0,88 |

**Defender: sin efecto visible, poco firme: los 2 reinicios con exclusión difieren 157 ms, más que el umbral.** Con exclusión no baja nada (regla: descartado): 1.ª apertura 702,5 → 709,2; página a configuración (seguidas) 586,9 → 641,5. El grabador no muestra archivos de Bornera entre los más lentos; sí un análisis **programado** de 15 s en segundo plano. Exclusiones revertidas: «IGUAL QUE ANTES».

**Condiciones:** E0 y E4 corrieron desde `OneDrive\Documentos`, no desde `C:\Arranque` (igual para los dos).

## Por qué se muda (trazas de la PC, 0x5)
WebView2 arranca solo su `StorageService` (~195 ms después de la página en E5) y abre y bloquea archivos **aunque la página no toque DOM Storage ni IndexedDB**. E0 lo espera en el `GetAll`; E4 y E5 no, pero compite por los 2 núcleos. **Postergar IndexedDB no lo saca.** `Directory::` y `FileLock::`, sumados entre hilos:

| Traza 1 / 2 | Página a config. | Config. a nítido | Después (1 s) |
|---|---:|---:|---:|
| E0 (P2b) | 163,4 / 105,6 | 0 / 0 | 0 / 0 |
| E4 | 0 / 273,8 | 302,1 / 53,8 | 26,9 / 154,1 |
| E5 | 0 / 30,3 | 131,8 / 221,4 | 199,0 / 66,0 |
| E4, netbook | 0 / 253,2 | 0 / 66,6 | 94,2 / 0 |

## Opciones
**Elegida (Bruno, 2026-12-19): C, solo documentar.** La tarea queda cerrada; B y D, en `ideas.md`.
- **A1. Configuración, recientes y paleta a un archivo por Tauri.** Pro: ~60 ms de P2. Contra: no pasa la regla; migrar lo guardado; leer el archivo también cuesta (E4 no lo midió).
- **B. HTML sin esperar al servicio de red.** Pro: ataca T1, lo más grande que queda en P2. Contra: sin medir; depende de Tauri y WebView2.
- **C. Solo documentar.** Pro: sin riesgo. Contra: sigue en ~1,6 s de lanzar a nítido.
- **D. Postergar el almacenamiento desde WebView2 o Tauri.** Contra: no se sabe si se puede.

De esos ~1,6 s, ~0,9 pasan antes de que exista la página (Rust y WebView2) y ninguna opción los toca.
