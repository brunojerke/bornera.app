import { describe, expect, it } from "vitest";
import { descendientes, juzgarMemoria, msedgeDelHumo, privadaWebView2, TOPE_D13 } from "./memoriaD13.mjs";

const MB = 2 ** 20;

describe("juzgarMemoria (D13, I4a)", () => {
  const corridas = (hojasJs: number[], hojasPrivada: number[]) => [
    ...[100, 102, 98].map((js, i) => ({ escena: "una", js: js * MB, privada: [300, 310, 305][i]! * MB })),
    ...hojasJs.map((js, i) => ({ escena: "hojas", js: js * MB, privada: hojasPrivada[i]! * MB })),
  ];

  it("pasa con las dos medianas hasta 1,5 veces; justo en el tope, pasa", () => {
    const r = juzgarMemoria(corridas([150, 140, 160], [400, 450, 500]));
    expect(TOPE_D13).toBe(1.5);
    expect(r.filas.map((f) => [f.clave, f.una / MB, f.hojas / MB])).toEqual([
      ["js", 100, 150],
      ["privada", 305, 450],
    ]);
    expect(r.pasa).toBe(true);
  });

  it("frena si una sola de las dos pasa del 50 %", () => {
    const r = juzgarMemoria(corridas([120, 120, 120], [460, 470, 480]));
    expect(r.filas.map((f) => f.pasa)).toEqual([true, false]);
    expect(r.pasa).toBe(false);
  });

  it("decide la mediana, no un pico", () => {
    expect(juzgarMemoria(corridas([110, 400, 112], [310, 312, 900])).pasa).toBe(true);
  });

  it("sin corridas de una escena, tira", () => {
    expect(() => juzgarMemoria([{ escena: "una", js: 1, privada: 1 }])).toThrow(/Faltan/);
  });
});

describe("procesos de WebView2", () => {
  const procesos = [
    { pid: 10, padre: 1, nombre: "bornera.exe", privada: 50 },
    { pid: 11, padre: 10, nombre: "msedgewebview2.exe", privada: 100 },
    { pid: 12, padre: 11, nombre: "msedgewebview2.exe", privada: 200 },
    { pid: 13, padre: 11, nombre: "msedgewebview2.exe", privada: 30 },
    { pid: 14, padre: 10, nombre: "conhost.exe", privada: 5 },
    // De otra app: no cuenta.
    { pid: 20, padre: 2, nombre: "msedgewebview2.exe", privada: 999 },
    { pid: 21, padre: 20, nombre: "msedgewebview2.exe", privada: 999 },
    // Un pid que se apunta a sí mismo no cuelga.
    { pid: 0, padre: 0, nombre: "Idle", privada: 0 },
  ];

  it("descendientes: hijos y nietos, sin la raíz ni otros árboles", () => {
    expect([...descendientes(procesos, 10)].sort()).toEqual([11, 12, 13, 14]);
    expect(descendientes(procesos, 99).size).toBe(0);
  });

  it("privada: suma solo los msedgewebview2 del exe", () => {
    expect(privadaWebView2(procesos, 10)).toEqual({ bytes: 330, procesos: 3 });
    expect(privadaWebView2(procesos, 99)).toEqual({ bytes: 0, procesos: 0 });
  });

  it("msedge del humo: solo los headless", () => {
    const lista = [
      { pid: 1, nombre: "msedge.exe", linea: '"msedge.exe" --headless=new --remote-debugging-port=0' },
      { pid: 2, nombre: "msedge.exe", linea: '"msedge.exe" --profile-directory=Default' },
      { pid: 3, nombre: "msedgewebview2.exe", linea: "--headless" },
    ];
    expect(msedgeDelHumo(lista).map((p) => p.pid)).toEqual([1]);
  });
});
