# Límite de la grilla: símbolos y cables

Base `1cb3a20`. **Cerrada** (2026-12-23; medición en `bench.md`). Aprobado por Bruno: D1 A, D2 B, D3 A, L1, L2 y 5 ajustes (aj.).

## 1. Caminos (hoy ninguno revisa ±10 000)
| Camino | Se revisará en | Previa |
|---|---|---|
| Colocar | `colocar()`, antes del id | sí |
| Mover, Rotar, Espejar | `planear` (`seguir.ts`) | Mover sí; girar y espejar, ✕ |
| Cables que siguen y T que se corren | cada candidato, en `seguir.ts` | la de Mover |
| Cablear (W): inicio, codos, final | `prepararCable` y `cablear()` | sí |
| CambiarExtremo | `prepararCableExistente` | sí |
| Pegar, Duplicar | `problemasPegado` y `revisarRecorte` | sí |
| Borrar, Cortar | `Borrar`, antes de cambiar | no |

Con más de 40 cables que se acomodan, o de 160 pegados, se revisa al soltar, como hoy.

## 2. Qué se hace
- Regla única en `src/core/model/limite.ts`, con `RANGO_GRILLA`. Lector y motor no se tocan.
- Rechazo entero, antes de gastar ids. Deshacer no revisa.
- **Avisos:** «Un símbolo quedaría fuera de la grilla.» y «Un cable quedaría fuera de la grilla.», tras «No se puede mover acá: », «…colocar acá: », «…pegar acá: », «No se puede girar: » o «…espejar: ». W y reconectar, solos. Duplicar: su aviso de hoy y la previa con ✕.
- Costo: lo rígido, con una caja solo de lo que limita (posición, bornes y puntos guardados; aj. 2), sin recorrerlo por cuadro; lo demás, solo los cables que cambian.
- **Copia:** hoy queda una que no abre (probado). Se cierra para las nuevas; las ya escritas se exportan, como hoy.

## 3. Decisiones
- **D1 A:** posición y todos los bornes adentro.
- **D2 B:** el candidato que se sale se descarta como uno con conflicto; ni candidatos nuevos ni otro orden. Si no queda ninguno, el aviso del límite va solo si todos fallaron por eso; si no, el de hoy (aj. 4).
- **D3 A:** borrar un símbolo viejo y dejar un extremo afuera se rechaza: «No se puede borrar: un cable quedaría fuera de la grilla. Borrá también el cable o mové el símbolo hacia adentro.» Cortar, igual con «No se puede cortar: », sin cambiar el portapapeles ni la hoja (aj. 1).
- **L1:** 10 000 vale para el punto más afuera: una bobina derecha llega a y = 9998.
- **L2:** solo bornes: uno viejo afuera puede moverse si no queda más afuera que antes, borne por borne y lado por lado. La posición y lo guardado de un cable, siempre adentro (aj. 3). Dos bobinas viejas unidas por A2 se mueven juntas.

## 4. Tests
- Cada comando: 10 000 y 10 001, 4 lados, girado y espejado; codos, extremos, T; mezcla con dibujos; deshacer, rehacer, contadores.
- Viejos: abrir, mover, borrar. Lejos del borde, mismos recorridos.
- `comandosDibujo.test.ts`: el lector abre siempre. Humo: arrastrar, pegar, colocar; borrar y cortar una bobina vieja.

## 5. Medición (antes de medir)
- **ABBA WebView2** contra `1cb3a20`, `--interfaz --base-interfaz`, igualado, 3 bloques. Deciden B1, B2, B4, B5, B7, B10, B12, B13, B15, B16 y S1–S4: mediana A ≤ B + máx(1 ms, 10 %), lentos ±1. El resto, tope en A; B1 2.º, B4 2.º y B11 máx. informan.
- **`npm run bench`**, abbaabba: B no trae el arrastre con cables. Deciden arrastrar 40 y todo, soltar, girar, reconectar, cable en curso y previa de pegar, con 500 y 2000; misma regla. Las de 100 informan: ruido en T65b, T66 y T68 (aj. 5).
- Si falla, se repite todo una vez y decide esa. Si algo no pasa, frenar y mostrar, sin medir de nuevo. JS: aviso > +1,5 KB (supuesto: +1).
