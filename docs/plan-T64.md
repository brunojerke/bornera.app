# T64: elegir, arrastrar, copiar y borrar dibujos

**Cerrada (2026-12-19).** D-T64-1, 2 y 3 en A, 7 ajustes (aj.). Base `08d6ab0`.

## 1. Verificado
- Clic: cable y después símbolo (`escenaEditable.ts:987`), 3 px, por índice espacial.
- El recuadro ya existe (`seleccionar.ts:144`); no ve dibujos. Ctrl+A no existe.
- `editor.ts:2256` no redibuja un cambio de solo dibujos; la previa de pegar no los dibuja.
- Simular: solo símbolos, sin atajos.
- `Ventana.svelte:197` borra sin preguntar con 0 componentes (solo dibujos o solo cables).

## 2. Qué se hace
- **Clic:** cable > símbolo > dibujo (gana el de arriba). Línea por el trazo, rectángulo por sus 4 lados, texto por su caja. Recorrido lineal.
- **Recuadro** (D1 A): a la derecha, entero adentro; a la izquierda, lo que toca (un rectángulo, por un lado).
- **Ctrl+A** y Editar › «Seleccionar todo»: toda la hoja activa, aunque parte no se vea (aj. 2). En un campo de texto hace lo del campo (aj. 1). Nada con herramienta o gesto.
- **Arrastrar, copiar, pegar, borrar:** comandos de T63, un paso; se invalida por lados. La previa de pegar dibuja los dibujos (aj. 3). R y M andan.
- **Ctrl+D:** ancho de la caja de toda la selección + 2, también mezclada (aj. 5); línea vertical y texto, 2.
- **Simular:** al entrar, los dibujos salen de la selección.
- **Panel:** solo la cuenta.
- **Borrar hoja** (D2 A): pregunta si hay componentes, cables o dibujos.
- **Aviso v2:** «Guardado. Este archivo ya no abre en Bornera 0.1.10 o anterior», una vez por documento abierto, en memoria (`OperacionesArchivo`). Abrir un v2 cuenta como avisado; un archivo nuevo con dibujos avisa (L1); Guardar como no repite; autoguardado y Exportar no avisan. Al cerrar o abrir otro, lo dice el diálogo «sin guardar» (D3 A).

## 3. Tests
Prioridad; borde sí, adentro no; recuadro; Ctrl+A; mezcla en un paso; Simular; hoja; aviso; previa. Redibujo por lados = completo, al mover y deshacer un rectángulo grande, y solo dibujos (aj. 4). Humo `t64-dibujos.mjs`.

## 4. Medición PC (fijada antes)
- **G2** (L2): clic en símbolo, dibujo y vacío; en cada uno, mediana con − sin ≤ 1 ms y con ≤ 1,7; el máximo informa. Si falla por el recorrido, índice espacial y se mide de nuevo (aj. 7).
- ABBA contra `08d6ab0`, `--interfaz --base-interfaz`, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B15, B16, S1–S4: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. El resto, tope en A; B1 2.º, B4 2.º, B11 máx., G1 y G3 informan.
- `npm run bench`, «Seleccionar», «Arrastrar» y «Soltar», misma regla: mismo script en los dos árboles, no en los exes (aj. 6).
- `simular-node` S6n–X4, misma regla.
- Ningún proceso ajeno > 10 %. Si algo falla, se repite una vez y decide esa.
- JS: aviso > +1,5 KB.
- **Resultado: pasa en la repetición** (`bench.md`). G2 ≤ 0,01 ms: sin índice. JS +6,6 KB (avisa). Falta la netbook (C1).
