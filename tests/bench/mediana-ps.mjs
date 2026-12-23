// La función `Mediana` de p2-arranque.ps1, sacada del script y corrida en
// PowerShell: la usa p2Mediana.test.ts. Sin chequeo de tipos: el proyecto no
// tiene los de Node (lo exportado lleva el suyo en el comentario).
// @ts-nocheck

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

/** @type {boolean} */
export const HAY_POWERSHELL = process.platform === "win32";

/**
 * La mediana de cada lista según el script; "nada" si no devuelve valor.
 * @param {readonly (readonly number[])[]} listas
 * @returns {string[]}
 */
export function medianasPs(listas) {
  const funcion = readFileSync(fileURLToPath(new URL("p2-arranque.ps1", import.meta.url)), "utf8")
    .split(/\r?\n/)
    .filter((l) => l.startsWith("function Mediana("));
  if (funcion.length !== 1) throw new Error("No encuentro la función Mediana en p2-arranque.ps1.");
  const pedidos = listas.map((v) => `$r = Mediana @(${v.join(",")}); if ($null -eq $r) { 'nada' } else { ([double]$r).ToString([Globalization.CultureInfo]::InvariantCulture) }`);
  return execFileSync("powershell.exe", ["-NoProfile", "-Command", [funcion[0], ...pedidos].join("\n")], { encoding: "utf8" }).trim().split(/\r?\n/);
}
