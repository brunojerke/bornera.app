# Tarea P2b (docs/netbook-p2b.md): todo lo de la netbook en una corrida, desde
# la carpeta P2b del pendrive, con Windows PowerShell NORMAL (no administrador):
#
#   powershell -ExecutionPolicy Bypass -File .\p2b-netbook.ps1
#
# Necesita al lado: p2-arranque.ps1 y E0\, E1\, E2\ con su bornera.exe.
# Los .txt y las trazas quedan en esta misma carpeta. No instala nada, no toca la
# Bornera instalada ni su perfil más allá de abrirla como cualquier apertura.
#   1. varios: E0 E1 E2 E2 E1 E0, 3 bloques (decide «página a configuración»;
#      un exe sirve si baja ≥ 87 ms contra E0).
#   2. abba: E0 normal (A) contra E0 limitado a 1 procesador (B, máscara 0x1).
#   3. traza: 2 aperturas de E0 con la traza de arranque de WebView2 (al final,
#      porque la traza estorba; no se mezcla con las de tiempo).
[CmdletBinding()]
param([ValidateSet('netbook', 'pc')][string]$Equipo = 'netbook', [int]$Puerto = 9377)
$ErrorActionPreference = 'Stop'
$aca = $PSScriptRoot
$medir = Join-Path $aca 'p2-arranque.ps1'
$exes = @('E0', 'E1', 'E2') | ForEach-Object { Join-Path $aca "$_\bornera.exe" }
foreach ($x in @($medir) + $exes) { if (-not (Test-Path -LiteralPath $x)) { throw "Falta $x." } }
if (Get-Process -Name 'bornera*' -ErrorAction SilentlyContinue) { throw 'Hay una Bornera abierta: cerrala y volvé a correr.' }

$reloj = [Diagnostics.Stopwatch]::StartNew()
function Paso([string]$Que) { Write-Host ''; Write-Host "=== $Que (van $([int]$reloj.Elapsed.TotalMinutes) min) ===" -ForegroundColor Cyan }

Paso '1 de 3: E0 E1 E2, 3 bloques de ida y vuelta (unos 4 min)'
& $medir -Equipo $Equipo -Caso varios -Exes $exes -Nombres E0, E1, E2 -Etiqueta p2b -Carpeta $aca -Puerto $Puerto

Paso '2 de 3: E0 normal contra E0 con 1 procesador (unos 3 min)'
& $medir -Equipo $Equipo -Caso abba -Exe $exes[0] -ExeB $exes[0] -AfinidadB 0x1 -Etiqueta 1nucleo -Carpeta $aca -Puerto $Puerto

Paso '3 de 3: 2 trazas de E0 (unos 2 min)'
& $medir -Equipo $Equipo -Caso traza -Exe $exes[0] -Veces 2 -Etiqueta e0 -Carpeta $aca -Puerto $Puerto

Write-Host ''
Write-Host "LISTO en $([int]$reloj.Elapsed.TotalMinutes) min. Archivos nuevos en $($aca):" -ForegroundColor Green
Get-ChildItem -LiteralPath $aca -File | Where-Object { $_.Name -like "p2-$Equipo-*" -or $_.Name -like "p2b-traza-$Equipo-*" } | ForEach-Object { Write-Host "  $($_.Name) ($([int]($_.Length / 1KB)) KB)" }
