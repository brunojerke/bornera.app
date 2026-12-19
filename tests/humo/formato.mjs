// Ayudante: comparar un `.brn` guardado con el documento en memoria (T61).
//
// Un circuito sin dibujos, plano ni rótulo nuevo se guarda en el formato 1
// (D-DD-7 C), y en memoria todo documento es del formato 2. Lo demás tiene que
// ser idéntico, campo por campo.

/** El JSON de un `.brn` sin nada del formato 2, como queda en memoria al abrirlo. Tira si el archivo no es del 1. */
export function enMemoria(texto) {
  const guardado = JSON.parse(texto);
  if (guardado.version !== 1) throw new Error(`se esperaba un archivo del formato 1 (es del ${guardado.version})`);
  return { ...guardado, version: 2 };
}
