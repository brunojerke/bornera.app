# Tarea P2b: la causa del arranque lento en la netbook

Solo diagnóstico; la app no cambia. Sigue a P2 (`netbook-p2.md`: T1 y T4, el 80–95 % del exceso). Pasos: `netbook-p2b-pasos.txt`. Banco: `p2-arranque.ps1` (`-AfinidadB`, `varios`, `traza`), `p2b-traza.mjs`, `p2b-netbook.ps1`. Netbook: Celeron N4020, 2 núcleos / 2 hilos, 1,1 GHz.

## Reglas (Bruno, 2026-12-15, antes de medir)
- **Pocos núcleos:** PC con 2 núcleos físicos (0x5: núcleo 0 = 0x3, núcleo 1 = 0xC) contra PC normal, ABBA 6 + 6. T1+T4 ≥ 3× → confirmado. Sin 0x5 en algún `msedgewebview2`, la apertura no cuenta.
- **Traza** (`--trace-startup`, corridas aparte): una actividad del camino crítico > ½ de T1+T4 es causa. Decide la netbook.
- **Exes** (`0.1.9-p2b.0`, fuera del repo): E1 = modulepreload de `nodes/2` y núcleo; E2 = `bundleStrategy: 'single'`. Sirve si baja **página a configuración** ≥ 87 ms contra E0 (3 bloques E0 E1 E2 E2 E1 E0).

## Verificado
- **alpha.1 = 0.1.9 salvo versión:** el build de las dos tags difiere solo en el texto de la versión, la marca de tiempo y el global `__sveltekit_*`.
- **T4:** SvelteKit 2.70.4 lee `sessionStorage` al cargar `entry/start.js` (`client.js:82`). Es un `StorageArea::GetAll` sincrónico: la página espera a que WebView2 abra su almacenamiento.
- **T1:** el HTML espera al **servicio de red de WebView2**. En la netbook arranca ya navegando (`NetworkService::Initialize` 156–189 ms), carga las cookies y las cabeceras llegan 15 ms después. En la PC normal todo eso termina 50–75 ms antes de navegar.
- **E3 no va** (`sessionStorage` en memoria): la espera se muda a la 1.ª lectura de `localStorage` de la app (0,2 → 109–151 ms con 2 núcleos). Cuesta abrir el almacenamiento la 1.ª vez, lo toque quien lo toque.

## Resultados (2026-12-15; medianas, ms)
**PC, normal contra 2 núcleos (todas cuentan):** T1+T4 46,2 → 161,9 = **3,50×** → **«pocos núcleos» confirmado**. Con 1 procesador: 7,21×.

**Netbook, E0 E1 E2 (6 + 6 + 6):**

| | T1 | T4 | Página a config. | Contra E0 | Lanzar a nítido |
|---|---:|---:|---:|---:|---:|
| E0 | 150,2 | 214,5 | 548,6 | — | 1664,7 |
| E1 | 194,6 | - | 653,4 | +104,8 | 1749,3 |
| E2 | 259,9 | - | 608,0 | +59,4 | 1710,2 |

**E1 y E2 no sirven: empeoran.** Netbook con 1 procesador contra 2: T1+T4 450,2 → 791,9 = 1,76× (informa).

**Trazas, % de T1+T4 en el camino crítico (con la traza puesta):**

| Traza | T1+T4 | `GetAll` en `start.js` (T4) | Cabeceras del HTML (T1) |
|---|---:|---:|---:|
| Netbook 1 / 2 | 491,9 / 620,0 | **49,5 % / 52 %** (juntas 50,9 %) | 43 % / 42 % |
| PC 2 núcleos 1 / 2 | 181,1 / 215,6 | 61 % / 81 % | 30 % / 13 % |
| PC normal 1 / 2 | 49,0 / 43,3 | 45 % / 46 % | 29 % / 29 % |

## Causa
**Según la regla, `GetAll` de `sessionStorage` es causa, en el límite:** 52 % en una traza, 49,5 % en la otra y 50,9 % juntas. Junto con la espera del servicio de red (T1), suman el 92–94 % de T1+T4. Las dos son **WebView2 arrancando sus servicios (red, almacenamiento) a la vez que la página**, en 2 núcleos lentos. La página queda parada en las dos: el HTML espera la red, y `start.js` espera el almacenamiento. En la netbook, T4 son ~215 ms de ~1665 ms de lanzar a nítido (≈ 13 %). Lo que escala normal (bajar y compilar el JS) no es el problema. Precargar o juntar el JS empeora en la netbook: más trabajo junto en los mismos núcleos.

## Opciones (elige Bruno; se programa en otra tarea)
- **A. Sacar el almacenamiento DOM del arranque.** `sessionStorage` de SvelteKit en memoria y la configuración, los recientes y la paleta de `localStorage` a un archivo por Tauri. Pro: ataca la mayor (~215–320 ms en la netbook). Contra: E3 mostró que sacar solo una no alcanza (hay que sacar las dos); migrar lo guardado en `localStorage`. **Primero medir E4 = E3 + `localStorage` en memoria** (solo para medir) en la netbook, con la misma regla de ≥ 87 ms.
- **B. Que el HTML no espere al servicio de red.** Probar esquema propio de WebView2 en vez de `http://tauri.localhost`, o arrancar WebView2 antes. Pro: ataca T1 (~42 %). Contra: depende de cómo WebView2 y Tauri sirven los pedidos; sin medir si saltea el servicio de red; menos control.
- **C. No arreglar, solo documentar.** Pro: sin riesgo ni migración. Contra: la netbook sigue en ~1,7 s de lanzar a nítido; T4 es ~13 % de eso.
- **Recomendación: A, empezando por medir E4.** Es la mayor, la controla Bornera y E4 se mide con el mismo script. B queda después, con su propia traza.
