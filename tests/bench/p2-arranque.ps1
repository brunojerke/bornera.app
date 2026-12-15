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
# Desde la tarea P2 (docs/netbook-p2.md):
#   archivos      1 apertura de calentamiento + -Veces (5): archivo por archivo
#                 (Resource Timing) y el resumen de las hipótesis a y e.
#   abba          dos exes (-Exe = A, -ExeB = B): 1 de calentamiento de cada uno y
#                 3 bloques A B B A. Para la hipótesis b (con y sin compresión).
#   exclusiones   -Etapa antes | durante | despues, como administrador: solo LEE
#                 las exclusiones de Defender; las pone y las saca Bruno a mano.
#                 «despues» compara con lo guardado en «antes».
# -Etiqueta suma un nombre al .txt (por ejemplo, sin-exclusion).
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
  [Parameter(Mandatory)][ValidateSet('reinicio', 'puerto', 'perfil-vacio', 'defender', 'archivos', 'abba', 'exclusiones')][string]$Caso,
  [string]$Exe = "$env:ProgramFiles\Bornera\bornera.exe",
  [string]$ExeB = '',
  [ValidateSet('', 'antes', 'durante', 'despues')][string]$Etapa = '',
  [string]$Etiqueta = '',
  [int]$Veces = 5,
  [string]$Carpeta = $PSScriptRoot,
  [int]$Puerto = 9377
)
$ErrorActionPreference = 'Stop'
$PerfilReal = Join-Path $env:LOCALAPPDATA 'com.bornera.app'
$Salida = Join-Path $Carpeta "p2-$Equipo-$Caso$(if ($Etiqueta) { "-$Etiqueta" }).txt"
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
# Desde P2 también cada archivo (Resource Timing) y los cuadros largos (LoAF, si
# WebView2 los guarda desde el arranque; informan).
$Leer = @"
(async () => {
  const m = (n) => performance.getEntriesByName(n, 'mark')[0];
  const fin = m('bornera:primer-cuadro-nitido'), cfg = m('bornera:configuracion');
  if (!fin || !cfg) return '';
  const r = performance.getEntriesByType('resource'), nav = performance.getEntriesByType('navigation')[0];
  const ultimo = (re) => Math.max(0, ...r.filter((e) => re.test(e.name) && e.responseEnd <= cfg.startTime).map((e) => e.responseEnd));
  const archivos = r.map((e) => ({ n: new URL(e.name).pathname, i: e.startTime, q: e.requestStart, s: e.responseStart, e: e.responseEnd, kb: e.decodedBodySize / 1024 }));
  const loaf = await new Promise((listo) => {
    let o; try { o = new PerformanceObserver(() => {}); o.observe({ type: 'long-animation-frame', buffered: true }); } catch (x) { listo(null); return; }
    setTimeout(() => { const t = o.takeRecords().filter((f) => f.startTime < cfg.startTime); o.disconnect();
      listo({ cuadros: t.length, bloqueo: t.reduce((a, f) => a + f.blockingDuration, 0), largo: Math.max(0, ...t.map((f) => f.duration)) }); }, 50);
  });
  return JSON.stringify({ origen: performance.timeOrigin, html: nav.responseEnd, js: ultimo(/\.js$/), letras: ultimo(/\.woff2$/),
    config: cfg.startTime, nitido: fin.startTime, fuentes: fin.detail, navegador: navigator.userAgent, archivos, loaf });
})()
"@

function Evaluar([string]$Url) {
  $ws = New-Object Net.WebSockets.ClientWebSocket
  $nada = [Threading.CancellationToken]::None
  try {
    if (-not $ws.ConnectAsync([Uri]$Url, $nada).Wait(5000)) { throw 'No conecta con la página.' }
    $pedido = @{ id = 1; method = 'Runtime.evaluate'; params = @{ expression = $Leer; returnByValue = $true; awaitPromise = $true } } | ConvertTo-Json -Depth 5 -Compress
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
function Abrir([string]$Ruta = $Exe) {
  Revisar-Cerrada
  $info = New-Object Diagnostics.ProcessStartInfo $Ruta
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
      html = $j.html; cfg = $j.config; archivos = @($j.archivos); loaf = $j.loaf; d = (Detalle $j)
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

# --- Tarea P2: archivo por archivo (docs/netbook-p2.md, «Reglas») ---
# Cuántos archivos están pedidos y sin terminar en el instante t.
function EnVuelo($xs, [double]$t) { return @($xs | Where-Object { $_.i -le $t -and $_.e -gt $t }).Count }
function Corto([string]$n) { return ($n -replace '^/_app/immutable/', '' -replace '^/', '') }
function MedianaDe($xs) { $v = @($xs | Where-Object { $null -ne $_ }); if ($v.Count -eq 0) { return $null }; return (Mediana $v) }

# Los tramos de las hipótesis a y e de una apertura (ms desde la página).
#   bajado   = fin del último .js pedido antes de la configuración («Página a JS bajado»).
#   cascada  = (a) inicio de nodes/2 - inicio del primer .js.
#   huecos   = (e, parte 1) tiempo entre el fin del HTML y «bajado» sin ningún archivo en vuelo.
#   jsConfig = (e, parte 2) configuración - «bajado» (compilar y correr lo que falta).
#   cpu      = huecos + jsConfig.
function Detalle($j) {
  $r = @($j.archivos | Where-Object { $_.n -notmatch '^/plugin|^/archivo_inicial' })
  $js = @($r | Where-Object { $_.n -match '\.js$' -and $_.e -le $j.config })
  if ($js.Count -eq 0) { return $null }
  $bajado = ($js | Measure-Object e -Maximum).Maximum
  $ini = ($js | Measure-Object i -Minimum).Minimum
  $n2 = @($js | Where-Object { $_.n -match '/nodes/2\.' })[0]
  $nucleo = @($js | Where-Object { $_.n -match '/chunks/' } | Sort-Object kb -Descending)[0]
  $antes = @($r | Where-Object { $_.i -lt $bajado })
  # Huecos: se recorre [html, bajado] por los bordes de los intervalos.
  $bordes = @($j.html, $bajado) + @($antes | ForEach-Object { $_.i; $_.e }) | Where-Object { $_ -ge $j.html -and $_ -le $bajado } | Sort-Object -Unique
  $huecos = 0.0
  for ($k = 0; $k -lt $bordes.Count - 1; $k++) {
    $medio = ($bordes[$k] + $bordes[$k + 1]) / 2
    if ((EnVuelo $antes $medio) -eq 0) { $huecos += $bordes[$k + 1] - $bordes[$k] }
  }
  $paralelo = ($antes | ForEach-Object { EnVuelo $antes ($_.i + 0.001) } | Measure-Object -Maximum).Maximum
  return [pscustomobject]@{
    # Ola 1: los .js pedidos antes de que llegara el primero (los pide el HTML).
    bajado = $bajado; ini = $ini; finOla1 = (@($js | Where-Object { $_.i -lt ($js | Measure-Object e -Minimum).Minimum } | Measure-Object e -Maximum).Maximum)
    n2 = $(if ($n2) { $n2.i } else { $null }); cascada = $(if ($n2) { $n2.i - $ini } else { $null })
    nucleo = $(if ($nucleo) { Corto $nucleo.n } else { '-' })
    huecos = $huecos; jsConfig = $j.config - $bajado; cpu = $huecos + $j.config - $bajado; paralelo = $paralelo
    chica = (MedianaDe @($js | Where-Object { $_.kb -lt 2 } | ForEach-Object { $_.e - $_.q }))
    grande = (MedianaDe @($js | Where-Object { $_.kb -gt 100 } | ForEach-Object { $_.e - $_.q }))
  }
}

function Tabla-Archivos($a) {
  $r = @($a.archivos | Where-Object { $_.i -lt $a.cfg } | Sort-Object i)
  Anotar '| Archivo | KB | Inicio | Pedido | Primer byte | Fin | Espera (fin - pedido) | En paralelo |'
  Anotar '|---|---:|---:|---:|---:|---:|---:|---:|'
  foreach ($f in $r) {
    $par = (@($r | Where-Object { $_.i -ge $f.i -and $_.i -lt $f.e } | ForEach-Object { EnVuelo $r ($_.i + 0.001) }) + 1 | Measure-Object -Maximum).Maximum
    Anotar ('| {0} | {1} | {2} | {3} | {4} | {5} | {6} | {7} |' -f (Corto $f.n), (Ms $f.kb), (Ms $f.i), (Ms $f.q), (Ms $f.s), (Ms $f.e), (Ms ($f.e - $f.q)), $par)
  }
  Anotar "HTML terminado: $(Ms $a.html) · configuración: $(Ms $a.cfg) · núcleo = $($a.d.nucleo)$(if ($a.loaf) { " · LoAF hasta la configuración: $($a.loaf.cuadros) cuadros, bloqueo $(Ms $a.loaf.bloqueo), el más largo $(Ms $a.loaf.largo)" })"
  Anotar ''
}

$EncabezadoDetalle = '| Apertura | HTML | Ola 1 (inicio-fin) | nodes/2 pide | **JS bajado** | (a) cascada | (e) huecos | (e) JS a config. | **(e) CPU** | Máx. en paralelo | Espera chica / grande | P2 |'
function Fila-Detalle([string]$Nombre, $a) {
  $d = $a.d
  Anotar ('| {0} | {1} | {2}-{3} | {4} | **{5}** | {6} | {7} | {8} | **{9}** | {10} | {11} / {12} | {13} |' -f $Nombre, (Ms $a.html), (Ms $d.ini), (Ms $d.finOla1), (Ms $d.n2), (Ms $d.bajado), (Ms $d.cascada), (Ms $d.huecos), (Ms $d.jsConfig), (Ms $d.cpu), $d.paralelo, (Ms $d.chica), (Ms $d.grande), (Ms $a.p2))
}
function Medianas-Detalle([string]$Que, $xs) {
  $d = @($xs | ForEach-Object { $_.d })
  $v = @($Que, $d.Count, (Ms (MedianaDe $d.bajado)), (Ms (MedianaDe $d.cascada)), (Ms (MedianaDe $d.cpu)), (Ms (MedianaDe $d.huecos)), (Ms (MedianaDe $d.jsConfig)), (Ms (MedianaDe $d.chica)), (Ms (MedianaDe $d.grande)), (MedianaDe $d.paralelo), (Ms (MedianaDe $xs.p2)))
  Anotar ("Medianas de {0} (n = {1}): JS bajado **{2}** · (a) cascada **{3}** · (e) CPU **{4}** (huecos {5} + JS a config. {6}) · espera chica / grande {7} / {8} · máx. en paralelo {9} · P2 {10} ms." -f $v)
}

# Exclusiones de Defender: solo se leen (Get-MpPreference pide administrador).
function Exclusiones {
  $p = Get-MpPreference
  return [pscustomobject]@{ carpetas = @($p.ExclusionPath | Where-Object { $_ } | Sort-Object); procesos = @($p.ExclusionProcess | Where-Object { $_ } | Sort-Object) }
}

Revisar-Cerrada
if (-not (Test-Path -LiteralPath $Exe)) { throw "No está $Exe. Con -Exe se indica otro." }
if ($Caso -eq 'abba' -and -not (Test-Path -LiteralPath $ExeB)) { throw "Con -Caso abba va -ExeB con el segundo exe (no está «$ExeB»)." }
if ($Caso -eq 'exclusiones' -and -not $Etapa) { throw 'Con -Caso exclusiones va -Etapa antes, durante o despues.' }
$yo = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
$esAdmin = $yo.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($Caso -in @('defender', 'exclusiones') -and -not $esAdmin) { throw 'Este caso va en una ventana de PowerShell como administrador.' }
if ($Caso -in @('archivos', 'abba') -and $esAdmin) { throw 'Este caso va en una ventana de PowerShell NORMAL (no como administrador).' }
$arranque = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
Anotar ''
Anotar "P2 por etapas - $Equipo - $Caso$(if ($Etiqueta) { " ($Etiqueta)" }) - $(Get-Date -Format 'yyyy-MM-dd HH:mm') - Bornera $((Get-Item -LiteralPath $Exe).VersionInfo.ProductVersion) - Windows encendido hace $([int]([DateTime]::Now - $arranque).TotalMinutes) min"
# Desde P2: enchufada, plan de energía y Defender en tiempo real (informan).
$bateria = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue)[0]
$plan = (& powercfg.exe /getactivescheme) -replace '^.*\((.*)\)\s*$', '$1'
# El «Modo de energía» de Configuración (Mejor rendimiento, etc.) va encima del plan
# y powercfg no lo muestra: se lee del registro (enchufada: Ac).
$modo = try { (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Power\User\PowerSchemes' -ErrorAction Stop).ActiveOverlayAcPowerScheme } catch { $null }
$plan = "$plan, modo $(switch ($modo) { 'ded574b5-45a0-4f42-8737-46345c09c238' { 'Mejor rendimiento' } '3af9b8d9-7c97-431d-ad78-34a8bfea439f' { 'Mejor rendimiento (intermedio)' } '961cc777-2547-4f9d-8174-7d86181b8a7a' { 'Mejor eficiencia' } '00000000-0000-0000-0000-000000000000' { 'Equilibrado' } $null { 'no se pudo leer' } default { $modo } })"
$tiempoReal = try { if ((Get-MpComputerStatus).RealTimeProtectionEnabled) { 'activa' } else { 'APAGADA' } } catch { 'no se pudo leer' }
Anotar "Enchufada: $(if (-not $bateria) { 'sin batería' } elseif ($bateria.BatteryStatus -eq 2) { 'sí' } else { 'NO' }) · plan de energía: $plan · Defender en tiempo real: $tiempoReal · usuario: $env:USERNAME"

if ($Caso -eq 'exclusiones') {
  $nuestras = @("$env:ProgramFiles\Bornera", $PerfilReal)
  $guardado = Join-Path $Carpeta "p2-$Equipo-exclusiones-antes.json"
  $x = Exclusiones
  Anotar "Etapa $($Etapa). Carpetas excluidas: $(if ($x.carpetas.Count) { $x.carpetas -join ' ; ' } else { 'ninguna' }). Procesos excluidos: $(if ($x.procesos.Count) { $x.procesos -join ' ; ' } else { 'ninguno' })."
  switch ($Etapa) {
    'antes' {
      if (@($x.carpetas | Where-Object { $_ -in $nuestras }).Count) { Anotar 'YA ESTABAN EXCLUIDAS carpetas de Bornera: frenar y avisar.'; return }
      [IO.File]::WriteAllText($guardado, ($x | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $true))
      Anotar "Guardado. Para excluir, en esta ventana: Add-MpPreference -ExclusionPath '$($nuestras[0])', '$($nuestras[1])'"
    }
    'durante' {
      $faltan = @($nuestras | Where-Object { $_ -notin $x.carpetas })
      Anotar $(if ($faltan.Count) { "FALTA excluir: $($faltan -join ' ; '). No medir todavía." } else { 'LISTO: las 2 carpetas de Bornera están excluidas. Medir con exclusión.' })
    }
    'despues' {
      if (-not (Test-Path -LiteralPath $guardado)) { throw "No está $guardado (se guarda en la etapa «antes»)." }
      $a = Get-Content -LiteralPath $guardado -Raw -Encoding UTF8 | ConvertFrom-Json
      $igual = ((@($a.carpetas) -join '|') -eq ($x.carpetas -join '|')) -and ((@($a.procesos) -join '|') -eq ($x.procesos -join '|'))
      Anotar $(if ($igual) { 'Exclusiones: IGUAL QUE ANTES. Defender quedó como estaba.' } else { "Exclusiones: DISTINTAS de antes ($(@($a.carpetas) -join ' ; ')). FRENAR y avisar." })
    }
  }
  return
}

if ($Caso -eq 'archivos') {
  Anotar "Calentamiento (no cuenta): $(Ms (Abrir).p2) ms de P2."
  $filas = @()
  for ($k = 1; $k -le $Veces; $k++) { $a = Abrir; $filas += $a; Anotar ''; Anotar "Apertura $k"; Tabla-Archivos $a }
  Anotar $EncabezadoDetalle
  Anotar '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
  for ($k = 0; $k -lt $filas.Count; $k++) { Fila-Detalle "$($k + 1)" $filas[$k] }
  Anotar ''
  Medianas-Detalle "las $Veces" $filas
  Write-Host "Listo: $Salida"
  return
}

if ($Caso -eq 'abba') {
  Anotar "A = $Exe ($((Get-Item -LiteralPath $Exe).Length) bytes) · B = $ExeB ($((Get-Item -LiteralPath $ExeB).Length) bytes)"
  Anotar "Calentamiento (no cuenta): A $(Ms (Abrir $Exe).p2) · B $(Ms (Abrir $ExeB).p2) ms de P2."
  Anotar $EncabezadoDetalle
  Anotar '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
  $deA = @(); $deB = @()
  for ($b = 1; $b -le 3; $b++) {
    foreach ($cual in 'A', 'B', 'B', 'A') {
      if ($cual -eq 'A') { $a = Abrir $Exe; $deA += $a } else { $a = Abrir $ExeB; $deB += $a }
      Fila-Detalle "bloque $b, $cual" $a
    }
  }
  Anotar ''
  Medianas-Detalle 'A' $deA
  Medianas-Detalle 'B' $deB
  Anotar "JS bajado, A - B (medianas): **$(Ms ((MedianaDe $deA.d.bajado) - (MedianaDe $deB.d.bajado)))** ms."
  Write-Host "Listo: $Salida"
  return
}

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
  $todas = @()
  for ($k = 1; $k -le $veces; $k++) {
    $a = Abrir; $todas += $a
    Fila $(if ($Caso -eq 'reinicio') { if ($k -eq 1) { '1, fría' } else { "$k, seguida" } } else { "$k" }) $a
    if ($Caso -ne 'reinicio' -or $k -gt 1) { $filas += $a }
  }
  Anotar ''
  if ($Caso -eq 'reinicio') {
    # Desde P2: los mismos tramos de las hipótesis, y la fría archivo por archivo.
    Anotar $EncabezadoDetalle
    Anotar '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|'
    for ($k = 0; $k -lt $todas.Count; $k++) { Fila-Detalle $(if ($k -eq 0) { '1, fría' } else { "$($k + 1), seguida" }) $todas[$k] }
    Anotar ''
    Anotar 'La fría, archivo por archivo:'
    Tabla-Archivos $todas[0]
    Medianas-Detalle 'las seguidas' $filas
    Anotar "JS bajado, fría - mediana de las seguidas: **$(Ms ($todas[0].d.bajado - (MedianaDe $filas.d.bajado)))** ms."
    Anotar ''
  }
}
$que = switch ($Caso) { 'reinicio' { 'las seguidas' } 'puerto' { 'las 3' } default { 'las 3 con perfil vacío' } }
Anotar "P2, mediana de $($que): $(Ms (Mediana $filas.p2)) ms. Total: $(Ms (Mediana $filas.total)) ms. WebView2 $($filas[0].webview)."
Write-Host "Listo: $Salida"
