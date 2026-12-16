# T59 en la netbook de una vez (docs/plan-T59.md §4): el AA de CPU de T54 (piso),
# R12-0 sin cuenta y la cuenta regresiva del KT en segundos (cuenta decide con
# tope de +100 ms/s sobre chica; cien informa).
# Corre solo desde el pendrive: en la misma carpeta, este script,
# p2-arranque.ps1 y bornera-t59.exe (el exe de T59 con 0.1.9-t59.0, menú de
# desarrollo). Deja p2-netbook-reposo-t59.txt al lado: se copia a la PC.
#
# Antes: enchufada, con el plan de energía de siempre; cerrados Edge, el
# Administrador de tareas y Configuración; ninguna otra Bornera abierta. No
# tocar el mouse ni el teclado mientras corre (≈ 45 min). PowerShell NORMAL (no
# como administrador), en la carpeta del pendrive:
#   powershell -ExecutionPolicy Bypass -File .\t59-netbook.ps1
[CmdletBinding()]
param(
  [string]$Exe = ''
)
$ErrorActionPreference = 'Stop'
# La carpeta del script, en el cuerpo: en Windows PowerShell 5.1 con -File, la
# raíz del script llega vacía a los valores por defecto del param (netbook, T59).
$raiz = Split-Path -Parent $MyInvocation.MyCommand.Path
if (-not $Exe) { $Exe = Join-Path $raiz 'bornera-t59.exe' }
$script = Join-Path $raiz 'p2-arranque.ps1'
if (-not (Test-Path -LiteralPath $script)) { throw "Falta p2-arranque.ps1 al lado de este script ($raiz)." }
if (-not (Test-Path -LiteralPath $Exe)) { throw "Falta el exe de T59: $Exe" }
Write-Host 'T59 en la netbook: AA sin cuenta, R12-0 y las cuentas. No tocar nada hasta que diga «Listo».'
& $script -Equipo netbook -Caso reposo -T59 -Exe $Exe -Carpeta $raiz
Write-Host "Copiá $(Join-Path $raiz 'p2-netbook-reposo-t59.txt') a la PC."
