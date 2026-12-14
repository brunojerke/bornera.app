# P2 por etapas en WebView2 (C2 de la fase 6c; docs/plan-C2-fase6c.md, 4).
# Abre Bornera, lee las marcas de tiempo de la página por el puerto de
# depuración de WebView2 y la cierra con su botón. No hace falta Node ni el repo:
# en la netbook se corre desde el pendrive, con Windows PowerShell 5.1.
#
#   .\p2-arranque.ps1 -Equipo netbook -Caso reinicio
#
# Casos:
#   reinicio      4 aperturas seguidas, apenas se reinició Windows: la 1.ª es la fría.
#   puerto        3 aperturas, para comparar con el P2 de «Probar» (que no abre el puerto).
#   perfil-vacio  3 veces: carpeta temporal nueva, 2 aperturas con ella y se borra.
#   defender      graba 40 s con el grabador de Defender (pide administrador); Bornera
#                 la abre Bruno con doble clic. No cambia ninguna protección.
#
# El perfil real (%LOCALAPPDATA%\com.bornera.app: configuración, recientes y
# copias) no se borra ni se mueve. Con «perfil-vacio» ni siquiera se usa: va
# WEBVIEW2_USER_DATA_FOLDER en una carpeta temporal, y al final se comprueba que
# ningún archivo del real haya cambiado. En los otros casos la app lo usa como
# en cualquier apertura.
#
# Etapas (ms): lanzar -> proceso (Windows y Defender leen el exe) -> página
# (Rust y WebView2) -> JS bajado -> configuración leída (compilar y arrancar el
# JS) -> primer cuadro nítido. P2 = desde la página hasta el nítido, como «Probar».
# El texto va a la pantalla y a p2-<equipo>-<caso>.txt, al lado del script
# (agrega al final: nada se pisa).
[CmdletBinding()]
param(
  [Parameter(Mandatory)][ValidateSet('netbook', 'pc')][string]$Equipo,
  [Parameter(Mandatory)][ValidateSet('reinicio', 'puerto', 'perfil-vacio', 'defender')][string]$Caso,
  [string]$Exe = "$env:ProgramFiles\Bornera\bornera.exe",
  [string]$Carpeta = $PSScriptRoot,
  [int]$Puerto = 9377
)
$ErrorActionPreference = 'Stop'
$PerfilReal = Join-Path $env:LOCALAPPDATA 'com.bornera.app'
$Salida = Join-Path $Carpeta "p2-$Equipo-$Caso.txt"
$Cultura = [Globalization.CultureInfo]::GetCultureInfo('es-AR')

function Anotar([string]$Linea) {
  Write-Host $Linea
  [IO.File]::AppendAllText($Salida, $Linea + "`r`n", (New-Object Text.UTF8Encoding $true))
}
function Ms($n) { if ($null -eq $n) { return '-' }; return ([double]$n).ToString('0.0', $Cultura) }
function Epoca([DateTime]$d) { return ($d.ToUniversalTime() - [DateTime]::new(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)).TotalMilliseconds }
function Mediana($xs) { $o = @($xs | Sort-Object); return $o[[Math]::Floor($o.Count / 2)] }
function Revisar-Cerrada {
  if (Get-Process -Name 'bornera*' -ErrorAction SilentlyContinue) { throw 'Hay una Bornera abierta: cerrala y volvé a correr el script.' }
}

# Lo que se lee de la página, cuando ya está la marca del primer cuadro nítido.
$Leer = @"
(() => {
  const m = (n) => performance.getEntriesByName(n, 'mark')[0];
  const fin = m('bornera:primer-cuadro-nitido'), cfg = m('bornera:configuracion');
  if (!fin || !cfg) return '';
  const r = performance.getEntriesByType('resource'), nav = performance.getEntriesByType('navigation')[0];
  const ultimo = (re) => Math.max(0, ...r.filter((e) => re.test(e.name) && e.responseEnd <= cfg.startTime).map((e) => e.responseEnd));
  return JSON.stringify({ origen: performance.timeOrigin, html: nav.responseEnd, js: ultimo(/\.js$/), letras: ultimo(/\.woff2$/),
    config: cfg.startTime, nitido: fin.startTime, fuentes: fin.detail, navegador: navigator.userAgent });
})()
"@

function Evaluar([string]$Url) {
  $ws = New-Object Net.WebSockets.ClientWebSocket
  $nada = [Threading.CancellationToken]::None
  try {
    if (-not $ws.ConnectAsync([Uri]$Url, $nada).Wait(5000)) { throw 'No conecta con la página.' }
    $pedido = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $Leer; returnByValue = $true } } | ConvertTo-Json -Depth 5 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($pedido)
    $null = $ws.SendAsync((New-Object ArraySegment[byte] (, $bytes)), 'Text', $true, $nada).Wait(5000)
    $buf = New-Object byte[] 65536
    $todo = New-Object IO.MemoryStream
    do {
      $t = $ws.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), $nada)
      if (-not $t.Wait(5000)) { throw 'La página no contesta.' }
      $todo.Write($buf, 0, $t.Result.Count)
    } until ($t.Result.EndOfMessage)
    return ([Text.Encoding]::UTF8.GetString($todo.ToArray()) | ConvertFrom-Json).result.result.value
  } finally { $ws.Dispose() }
}

# Una apertura: lanza el exe, espera el cuadro nítido, lee y cierra.
function Abrir {
  Revisar-Cerrada
  $info = New-Object Diagnostics.ProcessStartInfo $Exe
  $info.UseShellExecute = $false
  $info.EnvironmentVariables['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = "--remote-debugging-port=$Puerto"
  if ($script:PerfilTemporal) { $info.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER'] = $script:PerfilTemporal }
  $t0 = [DateTime]::Now
  $p = [Diagnostics.Process]::Start($info)
  try {
    $texto = ''
    $limite = [DateTime]::Now.AddSeconds(60)
    while (-not $texto) {
      if ([DateTime]::Now -gt $limite) { throw 'En 60 s no llegó al primer cuadro nítido.' }
      Start-Sleep -Milliseconds 500
      try {
        $pagina = @(Invoke-RestMethod "http://127.0.0.1:$Puerto/json" -TimeoutSec 2 | ForEach-Object { $_ } | Where-Object { $_.type -eq 'page' })[0]
        if ($pagina) { $texto = Evaluar $pagina.webSocketDebuggerUrl }
      } catch { $texto = '' }
    }
    $j = $texto | ConvertFrom-Json
    $inicio = Epoca $p.StartTime
    return [pscustomobject]@{
      proceso = $inicio - (Epoca $t0); pagina = $j.origen - $inicio; js = $j.js; config = $j.config - $j.js; nitido = $j.nitido - $j.config
      p2 = $j.nitido; total = $j.origen + $j.nitido - (Epoca $t0); letras = $j.letras; fuentes = $j.fuentes
      webview = ([regex]::Match($j.navegador, 'Edg/([\d.]+)').Groups[1].Value)
    }
  } finally {
    # Con su botón de cerrar, como una persona; solo si no cierra se corta.
    $null = $p.CloseMainWindow()
    if (-not $p.WaitForExit(8000)) { $null = & taskkill.exe /PID $p.Id /T /F }
    Start-Sleep -Seconds 4
  }
}

function Fila([string]$Nombre, $a) {
  $f = if ($a.fuentes) { "$(if ($a.fuentes.normal -and $a.fuentes.negrita) { 'sí' } else { 'NO' }) ($(Ms $a.letras))" } else { '-' }
  Anotar ('| {0} | {1} | {2} | {3} | {4} | {5} | **{6}** | {7} | {8} |' -f $Nombre, (Ms $a.proceso), (Ms $a.pagina), (Ms $a.js), (Ms $a.config), (Ms $a.nitido), (Ms $a.p2), (Ms $a.total), $f)
}

# El archivo más nuevo y cuántos hay: para ver que el perfil real no cambió.
function Huella-PerfilReal {
  if (-not (Test-Path -LiteralPath $PerfilReal)) { return 'no existe' }
  $x = @(Get-ChildItem -LiteralPath $PerfilReal -Recurse -File -Force -ErrorAction SilentlyContinue)
  return "$($x.Count) archivos, $(($x | Measure-Object Length -Sum).Sum) bytes, último cambio $(($x | Sort-Object LastWriteTimeUtc | Select-Object -Last 1).LastWriteTime.ToString('yyyy-MM-dd HH:mm:ss'))"
}

Revisar-Cerrada
if (-not (Test-Path -LiteralPath $Exe)) { throw "No está $Exe. Con -Exe se indica otro." }
if ($Caso -eq 'defender') {
  $yo = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
  if (-not $yo.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) { throw 'Este caso va en una ventana de PowerShell como administrador.' }
}
$arranque = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
Anotar ''
Anotar "P2 por etapas - $Equipo - $Caso - $(Get-Date -Format 'yyyy-MM-dd HH:mm') - Bornera $((Get-Item -LiteralPath $Exe).VersionInfo.ProductVersion) - Windows encendido hace $([int]([DateTime]::Now - $arranque).TotalMinutes) min"

if ($Caso -eq 'defender') {
  $etl = Join-Path $env:TEMP "bornera-defender-$([Guid]::NewGuid().ToString('N')).etl"
  Write-Host '>>> Cuando empiece a grabar, abrí Bornera UNA vez con doble clic desde Inicio y dejala abierta (40 s).' -ForegroundColor Yellow
  New-MpPerformanceRecording -RecordTo $etl -Seconds 40
  $informe = Get-MpPerformanceReport -Path $etl -Overview -TopProcesses 10 -TopScansPerProcess 3 -TopFiles 15 | Out-String -Width 220
  Anotar $informe
  Remove-Item -LiteralPath $etl -Confirm:$false
  Write-Host "Listo: $Salida. Ya podés cerrar Bornera."
  return
}

Anotar '| Apertura | Lanzar a proceso | Proceso a página | Página a JS bajado | JS a configuración | Configuración a nítido | P2 | Total | Letras listas (ms) |'
Anotar '|---|---|---|---|---|---|---|---|---|'
$filas = @()
if ($Caso -eq 'perfil-vacio') {
  $antes = Huella-PerfilReal
  for ($k = 1; $k -le 3; $k++) {
    $script:PerfilTemporal = Join-Path $env:TEMP "bornera-p2-$([Guid]::NewGuid().ToString('N'))"
    $null = New-Item -ItemType Directory -Path $script:PerfilTemporal
    try {
      $a = Abrir; Fila "$k, perfil vacío" $a; $filas += $a
      $b = Abrir; Fila "$k, 2.ª con ese perfil" $b
    } finally {
      # Solo la carpeta temporal recién creada; si WebView2 todavía la tiene, se reintenta.
      for ($i = 0; $i -lt 10 -and (Test-Path -LiteralPath $script:PerfilTemporal); $i++) {
        try { Remove-Item -LiteralPath $script:PerfilTemporal -Recurse -Force -Confirm:$false -ErrorAction Stop } catch { Start-Sleep -Seconds 1 }
      }
    }
  }
  $script:PerfilTemporal = $null
  $despues = Huella-PerfilReal
  Anotar ''
  Anotar "Perfil real antes:   $antes"
  Anotar "Perfil real después: $despues"
  Anotar $(if ($antes -eq $despues) { 'Perfil real: SIN CAMBIOS.' } else { 'Perfil real: CAMBIÓ. Avisar antes de seguir.' })
} else {
  $veces = if ($Caso -eq 'reinicio') { 4 } else { 3 }
  for ($k = 1; $k -le $veces; $k++) {
    $a = Abrir
    Fila $(if ($Caso -eq 'reinicio') { if ($k -eq 1) { '1, fría' } else { "$k, seguida" } } else { "$k" }) $a
    if ($Caso -ne 'reinicio' -or $k -gt 1) { $filas += $a }
  }
  Anotar ''
}
$que = switch ($Caso) { 'reinicio' { 'las seguidas' } 'puerto' { 'las 3' } default { 'las 3 con perfil vacío' } }
Anotar "P2, mediana de $($que): $(Ms (Mediana $filas.p2)) ms. Total: $(Ms (Mediana $filas.total)) ms. WebView2 $($filas[0].webview)."
Write-Host "Listo: $Salida"
