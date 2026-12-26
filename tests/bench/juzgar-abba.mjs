// node tests/bench/juzgar-abba.mjs CRUDO.json: el juicio de C1 de la fase
// Dibujo (juzgarAbba.mjs) sobre lo que guarda `probar-webview2.mjs --salida=`.
// No mide. Sale con 1 si no pasa.

import { readFileSync } from "node:fs";
import { juzgarAbba } from "./juzgarAbba.mjs";

const crudo = JSON.parse(readFileSync(process.argv[2] ?? "", "utf8"));
const j = juzgarAbba(crudo.aperturas);
for (const [titulo, filas] of /** @type {[string, import("./juzgarAbba.mjs").FilaAbba[]][]} */ ([["Contra B", j.contraB], ["Solo tope, en A", j.tope]])) {
  console.log(`\n${titulo}:`);
  for (const f of filas) console.log(`  ${f.pasa ? "pasa   " : "NO PASA"} ${f.id.padEnd(4)} ${f.que}: ${f.detalle}`);
}
console.log(`\nInforman:\n${j.informan.map((x) => `  ${x}`).join("\n")}`);
console.log(`\n${j.contraB.length} números contra B y ${j.tope.length} por tope. ${j.pasa ? "PASA." : `NO PASA: ${j.fallan.join("; ")}.`}`);
if (!j.pasa) process.exitCode = 1;
