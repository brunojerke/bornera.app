# Tarea «Arreglo arranque», etapa 1 (docs/netbook-arranque.md): lo de la netbook,
# desde la carpeta Arranque (copiada a C:\Arranque), con Windows PowerShell NORMAL:
#
#   powershell -ExecutionPolicy Bypass -File .\arranque-netbook.ps1 -Paso exes
#   powershell -ExecutionPolicy Bypass -File .\arranque-netbook.ps1 -Paso reinicio -Etiqueta sin-exclusion-1
#
# Necesita al lado: p2-arranque.ps1 y E0\, E4\ con su bornera.exe. Los .txt y las
# trazas quedan en esta misma carpeta (se agregan; nada se pisa).
#   exes      1) varios: E0 E4 E4 E0, 3 bloques (decide, E4 contra E0: «página a
#                configuración» ≥ 87 ms Y P2 ≥ 87 ms, medianas); 2) 2 trazas de
#                E4 (informan; al final, porque la traza estorba).
#   reinicio  la Bornera INSTALADA: 1 apertura fría + 3 seguidas. Solo apenas
#             encendido Windows (o recién reinstalada): abrir 1 minuto después de
#             ver el escritorio. Con -Etiqueta (sin-exclusion-1, reinstalada...).
# El encabezado de cada .txt anota la CPU, los minutos desde el encendido, la
# versión de Bornera y si Defender en tiempo real está activo.
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('exes', 'reinicio')][string]$Paso,
  [string]$Etiqueta = '',
  [ValidateSet('netbook', 'pc')][string]$Equipo = 'netbook',
  [int]$Puerto = 9377
)
$ErrorActionPreference = 'Stop'
$aca = $PSScriptRoot
$medir = Join-Path $aca 'p2-arranque.ps1'
if (-not (Test-Path -LiteralPath $medir)) { throw "Falta $medir." }
if (Get-Process -Name 'bornera*' -ErrorAction SilentlyContinue) { throw 'Hay una Bornera abierta: cerrala (también desde el Administrador de tareas) y volvé a correr.' }
if (Get-Process -Name 'claude*' -ErrorAction SilentlyContinue) { throw 'Claude Code está abierto: cerralo mientras corre la medición y volvé a correr.' }
$esAdmin = ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($esAdmin) { throw 'Este script va en una ventana de PowerShell NORMAL (no como administrador).' }

$reloj = [Diagnostics.Stopwatch]::StartNew()
function Paso([string]$Que) { Write-Host ''; Write-Host "=== $Que (van $([int]$reloj.Elapsed.TotalMinutes) min) ===" -ForegroundColor Cyan }

if ($Paso -eq 'exes') {
  $exes = @('E0', 'E4') | ForEach-Object { Join-Path $aca "$_\bornera.exe" }
  foreach ($x in $exes) { if (-not (Test-Path -LiteralPath $x)) { throw "Falta $x." } }
  Write-Host 'Tiempo total estimado: unos 6 min (tope 30). Bornera se abre y se cierra sola 16 veces: no tocar la netbook.' -ForegroundColor Yellow
  Paso '1 de 2: E0 E4, 3 bloques de ida y vuelta (unos 4 min)'
  & $medir -Equipo $Equipo -Caso varios -Exes $exes -Nombres E0, E4 -Etiqueta arranque -Carpeta $aca -Puerto $Puerto
  Paso '2 de 2: 2 trazas de E4 (unos 2 min)'
  & $medir -Equipo $Equipo -Caso traza -Exe $exes[1] -Veces 2 -Etiqueta e4 -Carpeta $aca -Puerto $Puerto
} else {
  if (-not $Etiqueta) { throw 'Con -Paso reinicio va -Etiqueta (sin-exclusion-1, sin-exclusion-2, reinstalada, con-exclusion-1, con-exclusion-2).' }
  $encendido = [int]([DateTime]::Now - (Get-CimInstance Win32_OperatingSystem).LastBootUpTime).TotalMinutes
  if ($Etiqueta -ne 'reinstalada' -and $encendido -gt 15) { throw "Windows está encendido hace $encendido min: NO CUENTA como 1.ª apertura. Reiniciá, esperá 1 minuto desde el escritorio y volvé a correr." }
  Write-Host 'Tiempo total estimado: unos 2 min. Bornera se abre y se cierra sola 4 veces: no tocar la netbook.' -ForegroundColor Yellow
  Paso "1.ª apertura ($Etiqueta): 1 fría + 3 seguidas de la Bornera instalada"
  & $medir -Equipo $Equipo -Caso reinicio -Etiqueta $Etiqueta -Carpeta $aca -Puerto $Puerto
}

Write-Host ''
Write-Host "LISTO en $([int]$reloj.Elapsed.TotalMinutes) min. Archivos en $($aca):" -ForegroundColor Green
Get-ChildItem -LiteralPath $aca -File | Where-Object { $_.Name -like "p2-$Equipo-*" -or $_.Name -like "p2b-traza-$Equipo-*" } | ForEach-Object { Write-Host "  $($_.Name) ($([int]($_.Length / 1KB)) KB)" }
