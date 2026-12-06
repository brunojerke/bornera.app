# C1 de la fase Interfaz: netbook y pendientes

Base: HEAD `a492d4c`, exe `bornera-i5d2-final.exe`. Netbook base: C3 de 6b (0.1.7-alpha.1; P2 1226,2 / 1247,9 / 876,6). Topes fijos antes de medir; si algo falla, freno y paso el dato.

## 1. Pendientes (origen · tope o «informa»)
Netbook a mano, 1024×600 (pasa si se ve y se usa sin recorte):
- a1 Panel Propiedades con Estado (I3).
- a2 Pestañas con 10 hojas (I4a).
- a3 Panel Componentes: leer, scroll, colocar desde cada carpeta (I5a).
- a4 Menú, Alt, F10, Alt+F4; reglas y barra (I5b).
- a5 F6 y F8 no recargan ni mueven el foco (I1b, D11).
- a6 Nitidez de la letra con Windows al 100 % y 125 %; letra de la app al 125 % (I5c, I5d1).
- a7 Renumerar todo con el banco de 2000: cuántas cambian, un deshacer (I5d2) · informa el tiempo.
Netbook medido, 3 aperturas, mediana de las calientes ≤ tope; máx. ≤ tope + máx(1 ms, 10 %) aparte:
- b1 S6 300 · P1 50 · S7 5 / 16 · S8 50 (6b, regresión).
- b2 S9 33 / 100 (I1b) · S10 33 (I2) · S11a 1000 · S11b 300 (I4a) · S12 300 (I4b).
- b3 S13 ≤ 5,5 (D-2) · S14 máx. ≤ 1 por cuadro (I5b2).
- b4 Informan: P2 de las 3 aperturas; S1; desglose de S12 (netlist +0,45 ms en PC, I4b); marca de configuración (0,7 ms en PC, I5d1); liviano (I5d1).
- c Memoria con 2000 + cables en 4 hojas · informa; con 4 GB (msconfig): pasa si abre, simula y guarda sin error.
- d Efectos de animación apagados: lo disparado no parpadea (contorno fijo, I2).
- e PC el mismo día: P2 en 3 aperturas con el exe final · informa (acumulado ≈ +10 ms; no se investiga).
- f PC: ABBA final contra 0.1.7 y humo completo a 1024×600 (fila C1; D-3).
- g Informa de I5a: S1 de la tanda (R-A).

## 2. Exe para la netbook (verificado en código)
- `mostrarMenuDesarrollo` = dev o prerelease (`src/ui/version.ts:23`); versión `0.1.8-alpha.1` → el exe de release trae el menú y «Probar la fase Interfaz».
- Calienta: `probarInterfaz` → `medirFase4` → `medirConCalentamiento`; la 1.ª corrida de cada apertura hace una pasada sin medir (`probarFase3b.ts:65`).

## 3. Hoja `docs/netbook-interfaz.md` (≤ 8 KB, como la de 6b)
Antes: enchufada, Mejor rendimiento, sin otros programas, escala de Windows anotada. Filas: 0 exe, 1 «Probar la fase Interfaz» ×3 (textos `interfaz-netbookN-fria/caliente.txt` en `interfaz-netbook/` del pendrive), 2 a mano (a1–a7), 3 animaciones, 4 memoria, 5 4 GB, PC el mismo día (`interfaz-pcN.txt`).

## 4. Memoria y 4 GB
- Escena: `memoria-hojas.brn` (2000 + cables en 4 hojas), que deja `memoria-hojas.mjs` en `%TEMP%\bornera-memoria-hojas` al correrlo en la PC.
- Medida: Administrador de tareas › Procesos › «Bornera» desplegado, columna Memoria (Bornera + WebView2), con las 4 hojas visitadas y 10 s de espera.
- Antes de msconfig: Configuración › Privacidad y seguridad › Cifrado del dispositivo. Si está activo, suspender la protección de BitLocker y anotar la clave de recuperación.
- 4 GB: Win+R › `msconfig` › Arranque › Opciones avanzadas › «Cantidad máxima de memoria» 4096 › Aceptar › Reiniciar. Volver: destildar, reiniciar y ver 8 GB en el Administrador de tareas › Rendimiento › Memoria.

## 5. src-tauri
Cerrado: `cargo clean` borró `target/`; los 14,4 GB contaban dos veces los archivos enlazados.

## 6. Después de C1
Docs de cierre de la fase y release 0.1.8 (con autorización).

## 7. Decisiones (Bruno, 2026-12-06)
- D-1 A: exe suelto, sin tag ni push (comparte perfil con la 0.1.7).
- D-2 B: S13 en la netbook, mediana ≤ 5,5 ms (1 × K2); máx. informa.
- D-3 A: en la PC, ABBA `--interfaz` A = exe final, B = exe de `v0.1.7-alpha.1`; P2 solo informa (+10 ms conocido); el resto con la regla vigente; si falla otra fila, freno. Humo completo a 1024×600. En la netbook solo «Probar».
- D-4 A: 4.ª apertura con el modo liviano (S6, S10, S13 contra las calientes 1–3), informa.

## 8. Resultado (2026-12-06)
- Netbook: S6–S14 y P1 pasan sus topes; B10 informa; B12 en el borde (4,5); liviano informa, no comparable. Filas 0–6 de la hoja, sí.
- Memoria (8 GB, Detalles): 148,8 / 194,0 MB (una hoja) y 119,8 / 188,0 MB (4 hojas). Con 4 GB abre, simula y guarda.
- ABBA contra 0.1.7: pasa salvo B1 2.º y B16 por gesto, causa supuesta en la carga previa (GC), no en el código; igual que en I2 e I5c. Pendiente en `ideas.md`.
- Humo a 1024×600: 1829 de 1829. Tests 3535, check y `cargo test` bien.
- Limpieza: exe de 0.1.7 en `bornera-exes`; worktree `bornera-wt-017` borrado.
