# T53: final de carrera conmutado (fase 6c)

Base `e06924a` (T52). D-6c-8 A. **Aprobado por Bruno (2026-12-10):** D-T53-1 «A en lista», D-T53-2 A, 5 ajustes (incluidos).

## 1. Verificado
- `mando.final_na` (13-14) y `final_nc` (11-12): entrada arriba (0,−2), `elemento` por símbolo, `manual_momentaneo` (se mantiene con el botón; Mayús+clic fija), rodillo, 4×4, prefijo S, carpeta `sensores`.
- NA/NC: `netlist.ts` (`na = elemento !== "contacto_nc"`) lo copia por polo; motor, oráculo y dibujo leen `c.na` por polo.
- `validar.ts`: «Borne en dos polos»; ningún símbolo comparte un borne entre dos polos.
- `io/` igual a 0.1.8 (`7656c80`). Sensor alimentado: nota (b) de 0.1.9 (C1).

## 2. Modelo (D-T53-1)
`conmutados: { comun, nc, na }[]`. `polosDe` arma `[comun,nc]`, `[comun,na]` por elemento (en caché); `netlist` toma `na` por polo. `validar`: en T53, un solo elemento, solo en contacto a mano de 3 bornes, sin `polos` ni `cargas`, tres bornes distintos que existen. Sin el campo, las reglas no cambian. Descartadas: B (`polosNC` + comunes) y `elemento` nuevo.

## 3. Pasos
1. Tipos, `validar`, `polosDe`, `netlist`.
2. `mando.final_conmutado` 4×4: 11 arriba (0,−2), 12 abajo (1,2) con tope, 14 abajo (−1,2); cuchilla desde 11; rodillo; accionado: en 14. Carpeta `sensores`, prefijo S. **Dibujo (reposo y accionado): lo revisa Bruno a mano en C1.**
3. `motor.ts` sin cambio: los dos polos en modo 0, uno conduce.
4. Tests (§4), humo `t53-final.mjs`, `ideas.md` (Temporizadores: «contactos conmutados movidos por bobina (15-16-18): ampliar conmutados»).

## 4. Tests
- Bornes 11, 12, 14 (nombres, posiciones), 11 en los dos polos; `validar` rechaza común = NC, común = NA, un borne inexistente y el campo fuera de lugar; los otros símbolos siguen rechazando borne repetido o en dos polos.
- Motor: reposo H1 (NC) encendida y K1 (NA) apagada; pulsar, al revés; soltar vuelve; nunca los dos ni ninguno.
- Etiquetado: S, numeración compartida con los finales NA/NC; Renumerar lo incluye.
- Oráculo y lote `conT53` al final de `prueba-azar`. `no-regresion-T40`: ninguno cambia (supuesto). `biblioteca.test` 53 → 54.
- `.brn`: formato-v1 y los 13 iguales; nota (a) con el mismo `io/` y el tipo fuera de la biblioteca (mock): con cables no abre, sin cables «?». Con 0.1.8 real, C1.

## 5. Medición (fijada antes de medir)
`simular-node --base` (worktree `e06924a`), 3×15: S6n, S8n, Y1, Y2, Z1, Z2, W1, W2; mediana A ≤ B + máx(1 ms, 10 %). Si no pasa, frena. Sin escena nueva (B no conoce el tipo).

## 6. Fuera
Vástago, ISO 1219 en grupo, accionado por máquina.

## 7. Cierre (2026-12-10)
Hecho según §2–§4. Tests 3628, check y humo (1905/1905) bien. ABBA: pasan los ocho en la 1.ª; los 13 `.brn` iguales. Fuera del plan: conteos fijos de la paleta en tests y humos (53 → 54; Sensores 9 → 10). Pendiente C1: dibujo a mano y 0.1.8 real.
