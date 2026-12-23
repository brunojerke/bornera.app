// La única entrada de «Probar la fase 3b» a «Probar la escena G»
// (docs/plan-recorte-js.md): Ventana la trae con `import()` al tocar el ítem.
// Este archivo, las fases, sus mediciones y el banco (tests/bench/escenarios.ts)
// van en un solo trozo, fuera del JS estable, que baja entero antes de medir.
//
// El banco va acá adentro, y no con un `import()` propio, para que el arranque
// siga en 10 archivos: con dos trozos, lo que cada uno comparte con la ventana
// se parte en archivos de más. Lo cuida tests/arranque.test.ts sobre el build.

export { probarFase3b } from "./probarFase3b";
export { probarFase4 } from "./probarFase4";
export { probarFase5 } from "./probarFase5";
export { probarFase6 } from "./probarFase6";
export { probarFase6b } from "./probarFase6b";
export { probarInterfaz } from "./probarInterfaz";
export { probarG } from "./probarG";
