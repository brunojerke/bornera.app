# Plan I1b — Botones de Play, Pausa, Paso y Detener

**Cerrada el 2026-12-03.** ABBA: no pasó en la 1.ª (§7), pasó en la repetición (§9).

**Aprobado por Bruno el 2026-12-03:** D-I1b-1 C, D-I1b-2 A y 4 ajustes (§6). Base `07fc1bf`. El motor (`motor.ts`) no se toca. La versión queda en `0.1.8-alpha.1`.

## 1. Barra
«Editar | Simular» se reemplaza por 4 botones. Lo demás queda donde está.

| Estado | Play | Pausa | Paso | Detener |
|---|---|---|---|---|
| Editar | sí | sí (entra en Pausa) | gris | gris |
| Play | marcado | sí | gris | sí |
| Pausa | sí | marcado | solo si espera una bobina | sí |
| Detenida (corto, oscila) | gris | gris | gris | sí |

- **A 1024 (medido):** hoy sobran 278 px. Los 4 botones con texto y menos margen piden unos 110 más. En el escritorio, Recientes suma unos 20. Sobran unos 150.
- **A 800 (mínimo de la ventana):** con texto no entran. Debajo de 900 px quedan solo los iconos, con su nombre al pasar el mouse.
- «Exportar PDF» hoy no hace nada: queda gris.
- Humo a 1024×600 y a 800×480: ningún botón cortado ni encimado, y ninguno cambia de lugar entre estados.

**Teclas:** si se mantienen apretadas, cuentan una vez. Andan también escribiendo en Propiedades. No andan con un diálogo abierto ni durante un arrastre.

## 2. Textos
Barra de abajo, en Pausa: `Pausa · Espera K1 (entra)`. Después de un Paso: `Paso 1: entró K1 · Esperan K2 (entra) y K3 (cae)`. La primera es la que mueve el próximo Paso. Si son más de 3: «y 4 más». Sin bobinas: `Paso 2: entró K2 · Nada espera`. Un clic empieza la cuenta de nuevo. Los avisos siguen a la derecha.

## 3. Decisiones

**D-I1b-1. ¿Cómo se ve qué bobinas esperan?**
- **A:** solo el texto. Pro: nada nuevo en el dibujo. Contra: hay que mirar abajo.
- **B:** solo un contorno verde a rayas en cada una. Pro: se ve en el circuito. Contra: no dice cuál sigue ni muestra las de fuera de pantalla.
- **C (recomendada):** texto y contorno. Pro: se ve dónde y cuál sigue. Contra: un color más en el lienzo. No se confunde con «oscila» (fucsia): nunca salen juntos.
- **D:** dibujar la bobina apagada hasta el Paso. Pro: bobina y contactos cambian juntos. Contra: dibuja sin tensión una bobina que la tiene.

**D-I1b-2. Teclas estando en Pausa**
- **A (recomendada):** F5 detiene y F6 vuelve a Play. Pro: F5 siempre sale, como hoy. Contra: F6 hace dos cosas.
- **B:** F5 pasa a Play y F6 no hace nada. Pro: cada tecla, un botón. Contra: para salir hay que apretar F5 dos veces.

## 4. S9 y ABBA
- «Probar la fase Interfaz» = «Probar la fase 6b» + **S9** al final: la cadena de 100, 40 Pasos con dibujo (como los 40 gestos de S4) y antes una vuelta entera sin medir. Vale el máximo de cuadro y de gesto. Topes: PC 6,0 / 18,2; netbook 33 / 100.
- `--interfaz`: A corre la Interfaz y B la 6b. `--base-interfaz`, para I2: las dos la Interfaz.
- A = este árbol; B = `07fc1bf` en un worktree (trae menú). 3 bloques, fría y caliente. El worktree se borra como en I1a.
- **Juicio:** regla vigente, con P2. S9 solo por tope.
- **Repetición, fijada ahora:** si fallan solo B1 2.º o B4 2.º, o si S6, P1, S7, S8 o S9 dan «repetir», un ABBA más y vale ese. Otra cosa: no pasa, frenar.
- **Antes de medir:** compilo, cuento los `msedge` (tienen que ser 0) y te aviso. Mido con tu «listo».

**Encontrado hoy:** una corrida del humo dejó abierto su Edge oculto (9 procesos; los cerré). Creo que el primer proceso de Edge termina y el humo da por cerrado el resto; no está probado. Hay además 51 carpetas `bornera-humo-*` en la carpeta temporal. Propongo arreglar el cierre acá (`tests/navegador.mjs`) y no borrar las carpetas sin tu OK.

## 5. Humo `i1b-barra.mjs`
1. Los 4 botones en los 4 estados (tabla de §1).
2. F5, F6 y F8: desde el lienzo, desde un campo y mantenidas. La página no recarga.
3. Entrar en Pausa desde Editar: nada se movió. Con etiqueta repetida no entra y avisa.
4. `oscilante.brn` con F8: entra, cae, «Oscila: K1», solo queda Detener.
5. Marcha y parada: S1 mantenido + F8 (D5 B); textos y contornos de cada paso.
6. El `.brn` y el deshacer no cambian. Los humos viejos que buscan «Editar» se adaptan.

Tests: estados de los botones, teclas, textos, contorno, juicio de S9.

## 6. Ajustes de Bruno
1. El contorno de «espera» es distinto de la tensión, de «oscila» y de lo disparado (I2), en los dos temas; una captura de cada tema antes de cerrar. El verde (`--sim-espera`) queda reservado.
2. El arreglo del Edge va en un commit aparte (`aa30070`): humo 1387 de 1387 antes y después, 0 `msedge`.
3. Se borraron 52 carpetas `bornera-humo-*`.
4. Debajo de 900 px, cada botón lleva un tooltip con su nombre y su tecla.

## 7. ABBA (2026-12-03, 18:32–18:40): NO pasa, decide Bruno
- **Falla B2 1.º (deshacer, mediana): B 10,25 → A 11,3 ms; el límite era 11,275.** B2 2.º también sube (10,3 → 11,8), pero solo informa.
- Calientes de B2 1.º: B 10,5 · 10,8 · 10,0 · 12,5 · 9,8 · 9,8; A 10,2 · 12,2 · 10,0 · 13,4 · 12,4 · 10,4. Frías: B 9,6–12,3; A 9,4–10,6.
- **S9 pasa:** 3,3 / 3,6 (tope 6,0 / 18,2). S7 0,3 / 0,4, S8 9,3, S6 18,1, P1 0,6, P2 148,4 contra 147,8: pasan. F1–F3, S1–S5 y el resto de B pasan.
- PC enchufada, «Mejor rendimiento», 0 `msedge`; Configuración oculta y suspendida (58 de 58 hilos).
- La regla de repetición (§4) no incluye B2 1.º: frenado, sin volver a medir.

## 8. La comparación en Editar: sí corría; se sacó
- `anotarEstado` (`escenaEditable.ts`) leía `espera` en cada componente agregado, cambiado o quitado, también al deshacer en Editar. Ahora es igual a `07fc1bf`: `espera` se anota solo en `estadoComponente`, que corre solo en Simular. Un test nuevo.
- Deshacer de B2 en Node, sin dibujo (mediana de 20, 3 procesos por versión, alternados con la base; solo informa):

| | Mediana (ms) | Base `07fc1bf` de la misma tanda |
|---|---|---|
| Antes | 13,55 · 11,98 · 11,81 | 13,03 · 12,54 · 12,89 |
| Después | 12,20 · 12,66 · 12,35 | 12,19 · 12,02 · 12,18 |

- En Node no se ve diferencia: el ruido entre procesos tapa el costo. No prueba que esa comparación causara la suba de B2.

## 9. ABBA, repetición (2026-12-03, 18:53–19:00): pasa todo
**No pasó en la 1.ª (B2 1.º 10,25 → 11,3), se sacó la comparación en Editar y pasó en la repetición.** Reglas fijadas por Bruno antes de repetir; el mismo exe B (sha256 `77d448f6…`) y A recompilado.

- B2 1.º: B 10,5 → A 10,4 (igual). Calientes: B 10,5 · 10,7 · 10,6 · 9,9 · 10,5 · 9,6; A 10,2 · 10,3 · 10,3 · 10,4 · 10,7 · 12,7. B2 2.º: 11,9 → 10,9.
- Ninguna otra fila de B sube.
- S9 3,2 / 3,4 (tope 6,0 / 18,2). S7 0,3 / 0,5, S8 9,7, S6 17,6, P1 0,6, P2 149,6 contra 145,8 (límite 160,3): pasan. F1–F3 y S1–S5 pasan.
- Mismas condiciones que la 1.ª; 0 `msedge` antes y después.
- La causa de la suba de la 1.ª no está probada: en Node el cambio no se nota (§8) y puede haber sido ruido.

## 10. Pendiente
- `npm run bench` no anda con este Edge: el proceso que se lanza termina enseguida (código 0) y `terminoAntes` (`tests/bench/correr.mjs`) lo toma como cierre. No estaba autorizado en I1b. Por eso no se corrió el banco; el dibujo lo midió el ABBA.
- S9 en la netbook (33 / 100), y F6 y F8 en WebView2 157: en C1.
