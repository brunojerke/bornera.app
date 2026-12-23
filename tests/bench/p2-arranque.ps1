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
#                 «despues» compara con lo guardado en «antes». Desde «Arreglo
#                 arranque»: 2 carpetas y 2 procesos (bornera.exe, msedgewebview2.exe).
# -Etiqueta suma un nombre al .txt (por ejemplo, sin-exclusion).
# Desde la tarea P2b (docs/netbook-p2b.md):
#   -AfinidadB    máscara en hex (0x5 = procesadores 0 y 2): con abba, B se abre
#                 limitado a esos procesadores (A sin límite). -Afinidad hace lo mismo
#                 con todas las aperturas de los otros casos. Bornera hereda la
#                 afinidad de este PowerShell y WebView2 de Bornera; se comprueba
#                 en cada msedgewebview2: si uno no la tiene, la apertura NO CUENTA.
#   varios        2 a 4 exes (-Exes, rotulados con -Nombres): 1 de calentamiento de
#                 cada uno y 3 bloques de ida y vuelta (A B C D D C B A). Decide
#                 «página a configuración»: un exe sirve si baja ≥ 87 ms contra el 1.º.
#                 Desde «Arreglo arranque», otra línea: además P2 baja ≥ 87 ms.
#   traza         -Veces (2) aperturas con --trace-startup de WebView2: guarda
#                 p2b-traza-<equipo>-<k>.json y su -pagina.json para
#                 tests/bench/p2b-traza.mjs. La traza estorba: esos tiempos no se
#                 comparan, solo las proporciones dentro de T1 y T4.
# Desde T54 (docs/plan-T54.md):
#   reposo        R12: Simular en Play y quieto, sin temporizadores. Con un exe de
#                 prerelease (menú de desarrollo, «Medir reposo (R12)»). 1 apertura de
#                 calentamiento y -Bloques (2) de A A' A' A con el mismo exe; en cada
#                 una, los casos chica, grande y clic, cada uno con 1 ventana de
#                 calentamiento y -Ventanas (3) de -SegundosReposo (10) s: cuadros y
#                 turnos de la página y CPU de Bornera y sus msedgewebview2 (ms/s).
#                 Ninguna llamada a la página durante la ventana. Sin mouse ni teclado.
#                 Desde T57, -Cuenta: solo el caso cuenta (X de 1 con KT1 de 60 s y S1
#                 fijado, contando), 1 apertura y -Ventanas seguidas; informa en qué
#                 ventana cayó el vencimiento (sin R12-0 ni AA). Agrega a ...-reposo-cuenta.txt.
#                 Desde T59 (docs/plan-T59.md), -T59: la cuenta regresiva del KT. Con -ExeB
#                 (PC): A B B A x -Bloques; sin él (netbook): A A' A' A, el AA de T54.
#                 Todas las aperturas: chica, grande y clic (R12-0 y CPU, A contra B o
#                 A'); las A además: cuenta (KT 3600 s; la cuenta en segundos, 1 Hz,
#                 D-T59-3 B) y cien (X de 200, 100 cuentas a 3600 s). cuenta decide:
#                 <= 10 cuadros/s, <= 11 turnos/s y CPU sobre chica <= 30 ms/s (PC) o
#                 100 (netbook); cien informa. Agrega a ...-reposo-t59.txt.
#                 Desde T60 (docs/plan-T60.md §4), -T60: la falta de fase con retardo. A
#                 y B (o A') como en -T59, chica, grande y clic (R12-0 y CPU, deciden);
#                 las A además falta (FF de 1 celda): al preparar mide 3 tramos con el
#                 contador de R12 (cuenta de 5 a 9,9 s: 0/0; vence; un disparo a mano
#                 del mismo F1) y decide cuenta 0/0 y turnos de vence − mano <= 1. Sus
#                 ventanas, después del disparo, informan. Agrega a ...-reposo-t60.txt.
#                 Con -SinFalta, solo chica, grande y clic (la repetición de R12-0 que
#                 pidió Bruno en T60); con -Etiqueta, otro .txt. R12-0 se informa
#                 también por exe (A con la apertura cal, y B).
# Tramos (desde P2b, en las tablas de detalle; ms desde la página):
#   T1 página -> HTML terminado · T2 HTML -> 1.er pedido · T3 ola 1 · T4 fin de
#   la ola 1 -> pedido de nodes/2 · T5 nodes/2 -> JS bajado · Config. = página ->
#   configuración leída.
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
  [Parameter(Mandatory)][ValidateSet('reinicio', 'puerto', 'perfil-vacio', 'defender', 'archivos', 'abba', 'exclusiones', 'varios', 'traza', 'reposo')][string]$Caso,
  [string]$Exe = "$env:ProgramFiles\Bornera\bornera.exe",
  [string]$ExeB = '',
  [string[]]$Exes = @(),
  [string[]]$Nombres = @('A', 'B', 'C', 'D'),
  [string]$Afinidad = '',
  [string]$AfinidadB = '',
  [ValidateSet('', 'antes', 'durante', 'despues')][string]$Etapa = '',
  [string]$Etiqueta = '',
  [int]$Veces = 5,
  [int]$Bloques = 2,
  [int]$Ventanas = 3,
  [int]$SegundosReposo = 10,
  [string]$Carpeta = '',
  [int]$Puerto = 9377,
  [switch]$Cuenta,
  [switch]$T59,
  [switch]$T60,
  [switch]$SinFalta
)
$ErrorActionPreference = 'Stop'
# Con «powershell -File», PowerShell 5.1 deja $PSScriptRoot vacío en los valores por
# defecto de param: la carpeta del script se toma acá.
if (-not $Carpeta) { $Carpeta = $PSScriptRoot }
$PerfilReal = Join-Path $env:LOCALAPPDATA 'com.bornera.app'
$Salida = Join-Path $Carpeta "p2-$Equipo-$Caso$(if ($Cuenta) { '-cuenta' })$(if ($T59) { '-t59' })$(if ($T60) { '-t60' })$(if ($Etiqueta) { "-$Etiqueta" }).txt"
$Cultura = [Globalization.CultureInfo]::GetCultureInfo('es-AR')
# Categorías de la traza de P2b: tareas de cada hilo (toplevel, con su tiempo de CPU),
# carga, V8 y mensajes entre procesos.
$Categorias = 'toplevel,blink,loading,devtools.timeline,v8,navigation,blink.user_timing,mojom,ipc,gpu,browser,renderer.scheduler,disabled-by-default-devtools.timeline'

function Anotar([string]$Linea) {
  Write-Host $Linea
  [IO.File]::AppendAllText($Salida, $Linea + "`r`n", (New-Object Text.UTF8Encoding $true))
}
function Ms($n) { if ($null -eq $n) { return '-' }; return ([double]$n).ToString('0.0', $Cultura) }
function Epoca([DateTime]$d) { return ($d.ToUniversalTime() - [DateTime]::new(1970, 1, 1, 0, 0, 0, [DateTimeKind]::Utc)).TotalMilliseconds }
# Con un número par, el promedio de los dos del medio. Hasta el 2026-12-23 daba el de
# arriba: los .txt anteriores con n par traen ese (docs/bench.md, «Tarea del banco»).
function Mediana($xs) { $o = @($xs | Sort-Object); $m = [Math]::Floor($o.Count / 2); if ($o.Count -eq 0 -or $o.Count % 2) { return $o[$m] }; return ($o[$m - 1] + $o[$m]) / 2 }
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

# --- Tarea P2b: afinidad ---
# La máscara de un proceso con acceso limitado (los renderers de WebView2 van en
# una caja de arena y no dejan abrirse con más).
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class P2bAfinidad {
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint acceso, bool heredar, int pid);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool GetProcessAffinityMask(IntPtr h, out UIntPtr proceso, out UIntPtr sistema);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  public static long Leer(int pid) {
    IntPtr h = OpenProcess(0x1000, false, pid);
    if (h == IntPtr.Zero) return -1;
    try { UIntPtr p, s; return GetProcessAffinityMask(h, out p, out s) ? (long)p.ToUInt64() : -1; } finally { CloseHandle(h); }
  }
}
'@
function Mascara([string]$Hex) { if (-not $Hex) { return 0 }; return [Convert]::ToInt64(($Hex -replace '^0x', ''), 16) }
# Los descendientes de un proceso (Bornera -> msedgewebview2 -> renderers, GPU, red...).
function Descendientes([int]$Raiz) {
  $todos = @(Get-CimInstance Win32_Process -Property ProcessId, ParentProcessId, Name)
  $ids = @($Raiz); $salida = @(); $nuevo = $true
  while ($nuevo) {
    $nuevo = $false
    foreach ($q in $todos) { if ($q.ParentProcessId -in $ids -and $q.ProcessId -notin $ids) { $ids += $q.ProcessId; $salida += $q; $nuevo = $true } }
  }
  return $salida
}

# Una apertura: lanza el exe, espera el cuadro nítido, lee y cierra.
# -Mascara: limita Bornera (y lo que ella lance) a esos procesadores.
# -Traza: archivo de --trace-startup (caso traza).
function Abrir([string]$Ruta = $Exe, [string]$Mascara = $Afinidad, [string]$Traza = '') {
  Revisar-Cerrada
  $info = New-Object Diagnostics.ProcessStartInfo $Ruta
  $info.UseShellExecute = $false
  $args2 = "--remote-debugging-port=$Puerto"
  if ($Traza) { $args2 += " --trace-startup=$Categorias --trace-startup-file=`"$Traza`" --trace-startup-duration=6 --trace-startup-format=json" }
  $info.EnvironmentVariables['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = $args2
  if ($script:PerfilTemporal) { $info.EnvironmentVariables['WEBVIEW2_USER_DATA_FOLDER'] = $script:PerfilTemporal }
  $yoMismo = [Diagnostics.Process]::GetCurrentProcess()
  $mio = $yoMismo.ProcessorAffinity
  $m = Mascara $Mascara
  # Bornera hereda la afinidad de este proceso al nacer: se pone, se lanza y se repone.
  if ($m) { $yoMismo.ProcessorAffinity = [IntPtr]$m }
  $t0 = [DateTime]::Now
  try { $p = [Diagnostics.Process]::Start($info) } finally { if ($m) { $yoMismo.ProcessorAffinity = $mio } }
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
    # Afinidad: Bornera y cada proceso que cuelga de ella (con la ventana abierta).
    $afin = ''; $cuenta = $true
    if ($m) {
      $hijos = @(Descendientes $p.Id)
      $mal = @(@([pscustomobject]@{ ProcessId = $p.Id; Name = 'bornera.exe' }) + $hijos | ForEach-Object { $v = [P2bAfinidad]::Leer([int]$_.ProcessId); if ($v -ne $m) { "$($_.Name) $($_.ProcessId) = $(if ($v -lt 0) { 'no se pudo leer' } else { '0x{0:X}' -f $v })" } })
      $web = @($hijos | Where-Object { $_.Name -eq 'msedgewebview2.exe' }).Count
      $cuenta = ($mal.Count -eq 0) -and ($web -gt 0)
      $afin = if ($cuenta) { "afinidad 0x{0:X} en Bornera y {1} msedgewebview2" -f $m, $web } else { "NO CUENTA: $(if ($web -eq 0) { 'sin msedgewebview2' } else { $mal -join ', ' })" }
    }
    if ($Traza) {
      # WebView2 escribe la traza al terminar los 6 s; se espera a que el archivo deje de crecer.
      $limite = [DateTime]::Now.AddSeconds(40); $antes = -1
      while ([DateTime]::Now -lt $limite) {
        Start-Sleep -Seconds 1
        $largo = if (Test-Path -LiteralPath $Traza) { (Get-Item -LiteralPath $Traza).Length } else { -1 }
        if ($largo -gt 0 -and $largo -eq $antes) { break }
        $antes = $largo
      }
    }
    return [pscustomobject]@{
      afin = $afin; cuenta = $cuenta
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
  $fin1 = (@($js | Where-Object { $_.i -lt ($js | Measure-Object e -Minimum).Minimum } | Measure-Object e -Maximum).Maximum)
  # Tramos de P2b; T4 y T5 solo si nodes/2 se pide después de la ola 1 (no en E1 ni E2).
  $conN2 = $n2 -and $n2.i -ge $fin1
  return [pscustomobject]@{
    t1 = $j.html; t2 = $ini - $j.html; t3 = $fin1 - $ini
    t4 = $(if ($conN2) { $n2.i - $fin1 } else { $null }); t5 = $(if ($conN2) { $bajado - $n2.i } else { $null })
    t14 = $(if ($conN2) { $j.html + $n2.i - $fin1 } else { $null }); cfg = $j.config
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

$EncabezadoDetalle = '| Apertura | HTML | Ola 1 (inicio-fin) | nodes/2 pide | **JS bajado** | (a) cascada | (e) huecos | (e) JS a config. | **(e) CPU** | Máx. en paralelo | Espera chica / grande | P2 | T1 | T2 | T3 | T4 | T5 | **T1+T4** | **Config.** | Afinidad |'
$RayaDetalle = '|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|'
function Fila-Detalle([string]$Nombre, $a) {
  $d = $a.d
  Anotar ('| {0} | {1} | {2}-{3} | {4} | **{5}** | {6} | {7} | {8} | **{9}** | {10} | {11} / {12} | {13} | {14} | {15} | {16} | {17} | {18} | **{19}** | **{20}** | {21} |' -f $Nombre, (Ms $a.html), (Ms $d.ini), (Ms $d.finOla1), (Ms $d.n2), (Ms $d.bajado), (Ms $d.cascada), (Ms $d.huecos), (Ms $d.jsConfig), (Ms $d.cpu), $d.paralelo, (Ms $d.chica), (Ms $d.grande), (Ms $a.p2),
    (Ms $d.t1), (Ms $d.t2), (Ms $d.t3), (Ms $d.t4), (Ms $d.t5), (Ms $d.t14), (Ms $d.cfg), $(if ($a.afin) { $a.afin } else { '-' }))
}
# Solo las aperturas que cuentan (con afinidad, las que la tenían en todos los procesos).
function Medianas-Detalle([string]$Que, $xs) {
  $fuera = @($xs | Where-Object { -not $_.cuenta }).Count
  $xs = @($xs | Where-Object { $_.cuenta })
  $d = @($xs | ForEach-Object { $_.d })
  $v = @($Que, $d.Count, (Ms (MedianaDe $d.bajado)), (Ms (MedianaDe $d.cascada)), (Ms (MedianaDe $d.cpu)), (Ms (MedianaDe $d.huecos)), (Ms (MedianaDe $d.jsConfig)), (Ms (MedianaDe $d.chica)), (Ms (MedianaDe $d.grande)), (MedianaDe $d.paralelo), (Ms (MedianaDe $xs.p2)))
  Anotar ("Medianas de {0} (n = {1}): JS bajado **{2}** · (a) cascada **{3}** · (e) CPU **{4}** (huecos {5} + JS a config. {6}) · espera chica / grande {7} / {8} · máx. en paralelo {9} · P2 {10} ms." -f $v)
  Anotar ("  Tramos de {0}: T1 {1} · T2 {2} · T3 {3} · T4 {4} · T5 {5} · **T1+T4 {6}** · **página a configuración {7}** · lanzar a nítido {9} ms.{8}" -f $Que, (Ms (MedianaDe $d.t1)), (Ms (MedianaDe $d.t2)), (Ms (MedianaDe $d.t3)), (Ms (MedianaDe $d.t4)), (Ms (MedianaDe $d.t5)), (Ms (MedianaDe $d.t14)), (Ms (MedianaDe $d.cfg)), $(if ($fuera) { " FUERA por afinidad: $fuera." } else { '' }), (Ms (MedianaDe $xs.total)))
}
# Para las comparaciones: mediana de una propiedad de d, solo de las que cuentan.
function Med($xs, [string]$Prop) { return MedianaDe @($xs | Where-Object { $_.cuenta } | ForEach-Object { $_.d.$Prop }) }

# Exclusiones de Defender: solo se leen (Get-MpPreference pide administrador).
function Exclusiones {
  $p = Get-MpPreference
  return [pscustomobject]@{ carpetas = @($p.ExclusionPath | Where-Object { $_ } | Sort-Object); procesos = @($p.ExclusionProcess | Where-Object { $_ } | Sort-Object) }
}

# --- Tarea T54: R12 reposo (docs/plan-T54.md) ---
# CPU de un proceso con acceso limitado (los renderers van en una caja de arena),
# y la ventana de Bornera: minimizada, al frente. La CPU sale de los ciclos
# (QueryProcessCycleTime, exactos) pasados a ms con la frecuencia nominal:
# GetProcessTimes (TotalProcessorTime) va de a 15,6 ms, 1,56 ms/s en 10 s, más
# grueso que el 1 ms/s de la regla. Los ticks se informan aparte.
Add-Type -TypeDefinition @'
using System; using System.Runtime.InteropServices;
public static class T54Reposo {
  [DllImport("kernel32.dll")] static extern IntPtr OpenProcess(uint acceso, bool heredar, int pid);
  [DllImport("kernel32.dll")] static extern bool GetProcessTimes(IntPtr h, out long c, out long e, out long k, out long u);
  [DllImport("kernel32.dll")] static extern bool QueryProcessCycleTime(IntPtr h, out ulong ciclos);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr h);
  [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
  [DllImport("user32.dll")] public static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] static extern bool BringWindowToTop(IntPtr h);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int cmd);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, IntPtr pid);
  [DllImport("user32.dll")] static extern bool AttachThreadInput(uint a, uint b, bool unir);
  public static double CpuMs(int pid) {
    IntPtr h = OpenProcess(0x1000, false, pid);
    if (h == IntPtr.Zero) return -1;
    try { long c, e, k, u; return GetProcessTimes(h, out c, out e, out k, out u) ? (k + u) / 10000.0 : -1; } finally { CloseHandle(h); }
  }
  public static double Ciclos(int pid) {
    IntPtr h = OpenProcess(0x1000, false, pid);
    if (h == IntPtr.Zero) return -1;
    try { ulong x; return QueryProcessCycleTime(h, out x) ? (double)x : -1; } finally { CloseHandle(h); }
  }
  public static bool AlFrente(IntPtr h) {
    if (IsIconic(h)) ShowWindow(h, 9);
    uint fg = GetWindowThreadProcessId(GetForegroundWindow(), IntPtr.Zero), yo = GetCurrentThreadId();
    bool unido = fg != 0 && fg != yo && AttachThreadInput(yo, fg, true);
    try { BringWindowToTop(h); return SetForegroundWindow(h); } finally { if (unido) AttachThreadInput(yo, fg, false); }
  }
}
'@

# Una llamada por el puerto de depuración: abre la conexión, pide, espera la
# respuesta y la cierra. Durante los 10 s no queda ninguna abierta.
function Cdp([string]$Url, [string]$Metodo, $Parametros = @{}, [int]$EsperaS = 10) {
  $ws = New-Object Net.WebSockets.ClientWebSocket
  $nada = [Threading.CancellationToken]::None
  try {
    if (-not $ws.ConnectAsync([Uri]$Url, $nada).Wait(5000)) { throw 'No conecta con la página.' }
    $pedido = @{ id = 1; method = $Metodo; params = $Parametros } | ConvertTo-Json -Depth 5 -Compress
    $bytes = [Text.Encoding]::UTF8.GetBytes($pedido)
    $null = $ws.SendAsync((New-Object ArraySegment[byte] (, $bytes)), 'Text', $true, $nada).Wait(5000)
    $buf = New-Object byte[] 65536
    do {
      $todo = New-Object IO.MemoryStream
      do {
        $t = $ws.ReceiveAsync((New-Object ArraySegment[byte] (, $buf)), $nada)
        if (-not $t.Wait($EsperaS * 1000)) { throw "La página no contesta $Metodo en $EsperaS s." }
        $todo.Write($buf, 0, $t.Result.Count)
      } until ($t.Result.EndOfMessage)
      $r = [Text.Encoding]::UTF8.GetString($todo.ToArray()) | ConvertFrom-Json
    } until ($r.id -eq 1)
    if ($r.error) { throw "${Metodo}: $($r.error.message)" }
    return $r.result
  } finally { $ws.Dispose() }
}
function Js([string]$Url, [string]$Expresion, [int]$EsperaS = 10) {
  $r = Cdp $Url 'Runtime.evaluate' @{ expression = $Expresion; returnByValue = $true; awaitPromise = $true } $EsperaS
  if ($r.exceptionDetails) { throw "En la página: $($r.exceptionDetails.exception.description)" }
  return $r.result.value
}

# Bornera y sus msedgewebview2, con su clase (bornera, browser, renderer, gpu, utility...).
function Procesos-Reposo([int]$Raiz) {
  $hijos = @(Descendientes $Raiz | ForEach-Object { [int]$_.ProcessId })
  $lineas = @{}
  foreach ($q in @(Get-CimInstance Win32_Process -Property ProcessId, CommandLine)) { $lineas[[int]$q.ProcessId] = $q.CommandLine }
  $xs = @([pscustomobject]@{ id = $Raiz; tipo = 'bornera' })
  foreach ($h in $hijos) {
    $tipo = [regex]::Match([string]$lineas[$h], '--type=([\w-]+)').Groups[1].Value
    $xs += [pscustomobject]@{ id = $h; tipo = $(if ($tipo) { $tipo -replace '-process$', '' } else { 'browser' }) }
  }
  return $xs
}
$MhzNominal = [double](@(Get-CimInstance Win32_Processor)[0].MaxClockSpeed)
function Cpu-De($xs) { $o = @{}; foreach ($x in $xs) { $o[$x.id] = [pscustomobject]@{ ciclos = [T54Reposo]::Ciclos($x.id); ticks = [T54Reposo]::CpuMs($x.id) } }; return $o }
# Sin minimizar, al frente, y la página visible.
function Frente-Bien($p) {
  $p.Refresh(); $h = $p.MainWindowHandle
  return ($h -ne [IntPtr]::Zero) -and -not [T54Reposo]::IsIconic($h) -and ([T54Reposo]::GetForegroundWindow() -eq $h)
}

# Una ventana de R12: GC (2 veces + 1 s), heap, abrir, CPU, $SegundosReposo s sin
# llamadas, CPU, cerrar, heap. Válida sin GC (el heap no baja), la página visible
# y la ventana sin minimizar y al frente, al empezar y al terminar.
function Ventana-Reposo($p, [string]$Url, [int]$Segundos = $SegundosReposo) {
  if (-not (Frente-Bien $p)) { $null = [T54Reposo]::AlFrente($p.MainWindowHandle); Start-Sleep -Seconds 2 }
  $xs = Procesos-Reposo $p.Id
  $null = Cdp $Url 'HeapProfiler.collectGarbage'; $null = Cdp $Url 'HeapProfiler.collectGarbage'
  Start-Sleep -Seconds 1
  $heap0 = (Cdp $Url 'Runtime.getHeapUsage').usedSize
  $frente0 = Frente-Bien $p
  $ab = Js $Url 'borneraR12.abrir()' | ConvertFrom-Json
  $c0 = Cpu-De $xs; $reloj = [Diagnostics.Stopwatch]::StartNew()
  Start-Sleep -Seconds $Segundos
  $c1 = Cpu-De $xs; $s = $reloj.Elapsed.TotalSeconds
  $frente1 = Frente-Bien $p
  $ce = Js $Url 'borneraR12.cerrar()' | ConvertFrom-Json
  $heap1 = (Cdp $Url 'Runtime.getHeapUsage').usedSize
  $por = [ordered]@{}; $total = 0; $ticks = 0; $leidos = $true
  foreach ($x in $xs) {
    $a = $c0[$x.id]; $b = $c1[$x.id]
    if ($a.ciclos -lt 0 -or $b.ciclos -lt 0 -or $a.ticks -lt 0 -or $b.ticks -lt 0) { $leidos = $false; continue }
    $d = ($b.ciclos - $a.ciclos) / ($MhzNominal * 1000) / $s
    $total += $d; $ticks += ($b.ticks - $a.ticks) / $s
    $por[$x.tipo] = $(if ($por.Contains($x.tipo)) { $por[$x.tipo] } else { 0 }) + $d
  }
  $motivos = @()
  if ($heap1 -lt $heap0) { $motivos += 'GC' }
  if ($ab.visible -ne 'visible' -or $ce.visible -ne 'visible') { $motivos += 'oculta' }
  if (-not ($frente0 -and $frente1)) { $motivos += 'no al frente' }
  if (-not $leidos) { $motivos += 'CPU sin leer' }
  return [pscustomobject]@{ valida = ($motivos.Count -eq 0); motivos = ($motivos -join ', '); cuadros = $ce.cuadros; turnos = $ce.turnos; corridas = $ce.corridas
    cpu = $total; ticks = $ticks; por = $por; s = $s; heap0 = $heap0; heap1 = $heap1 }
}

# Una apertura de R12: los tres casos, cada uno con 1 ventana de calentamiento y $Ventanas.
function Abrir-Reposo([string]$Rotulo, [int]$N, [string]$Ruta = $Exe, [string[]]$Casos = @()) {
  Revisar-Cerrada
  $info = New-Object Diagnostics.ProcessStartInfo $Ruta
  $info.UseShellExecute = $false
  $info.EnvironmentVariables['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = "--remote-debugging-port=$Puerto"
  $p = [Diagnostics.Process]::Start($info)
  $filas = @()
  try {
    $url = $null
    $limite = [DateTime]::Now.AddSeconds(60)
    while (-not $url) {
      if ([DateTime]::Now -gt $limite) { throw 'En 60 s no llegó al primer cuadro nítido.' }
      Start-Sleep -Milliseconds 500
      try {
        $pg = @(Invoke-RestMethod "http://127.0.0.1:$Puerto/json" -TimeoutSec 2 | ForEach-Object { $_ } | Where-Object { $_.type -eq 'page' })[0]
        if ($pg -and (Js $pg.webSocketDebuggerUrl "performance.getEntriesByName('bornera:primer-cuadro-nitido', 'mark').length > 0")) { $url = $pg.webSocketDebuggerUrl }
      } catch { $url = $null }
    }
    Start-Sleep -Seconds 3
    $null = [T54Reposo]::AlFrente($p.MainWindowHandle)
    $hay = Js $url @"
(async () => { const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  document.querySelector('[aria-label="Menú de desarrollo"]')?.click(); await espera(150);
  const b = [...document.querySelectorAll('[role="menuitem"]')].find((x) => x.textContent.trim() === 'Medir reposo (R12)');
  if (!b) return false; b.click();
  for (let i = 0; i < 100 && !globalThis.borneraR12; i++) await espera(100);
  return !!globalThis.borneraR12; })()
"@ 20
    if (-not $hay) { throw 'No está «Medir reposo (R12)» en el menú de desarrollo: hace falta un exe de prerelease (0.1.9-t54.0).' }
    foreach ($esc in $(if ($Casos.Count) { $Casos } elseif ($Cuenta) { @('cuenta') } else { @('chica', 'grande', 'clic') })) {
      $prep = Js $url "borneraR12.preparar('$esc')" 120 | ConvertFrom-Json
      # T59: con cuentas corriendo, quieto es null (no se espera).
      if ($prep.quieto -eq $false) { Anotar "  $Rotulo $N $($esc): NO quedó quieto en $($prep.esperaS) s antes de las ventanas." }
      # T60: los tres tramos de falta (cuadros/turnos).
      if ($prep.falta) { Anotar "  $Rotulo $N falta: cuenta $($prep.falta.cuenta.cuadros)/$($prep.falta.cuenta.turnos) · vence $($prep.falta.vence.cuadros)/$($prep.falta.vence.turnos) · mano $($prep.falta.mano.cuadros)/$($prep.falta.mano.turnos) (cuadros/turnos)" }
      for ($v = 0; $v -le $Ventanas; $v++) {
        $intentos = 0
        do { $intentos++; $m = Ventana-Reposo $p $url } until ($m.valida -or $intentos -ge 3)
        $m | Add-Member -NotePropertyMembers @{ rotulo = $Rotulo; n = $N; caso = $esc; v = $v; intentos = $intentos; simbolos = $prep.componentes; falta = $(if ($v -eq 0) { $prep.falta } else { $null }) }
        $filas += $m
        $porTexto = ($m.por.GetEnumerator() | ForEach-Object { "$($_.Key) $($_.Value.ToString('0.00', $Cultura))" }) -join ' · '
        Anotar ('| {0} | {1} | {2} | {3} | {4} | {5} | {6} | {7} | {8} | {9} |' -f $Rotulo, $N, $esc, $(if ($v -eq 0) { 'cal.' } else { $v }), $m.cuadros, $m.turnos, ($m.cpu.ToString('0.00', $Cultura)), (Ms $m.ticks), $porTexto, $(if ($m.valida) { "sí$(if ($intentos -gt 1) { " (intento $intentos)" })" } else { "NO: $($m.motivos)" }))
      }
    }
    $null = Js $url 'borneraR12.salir()' 30
  } finally {
    $null = $p.CloseMainWindow()
    if (-not $p.WaitForExit(8000)) { $null = & taskkill.exe /PID $p.Id /T /F }
    Start-Sleep -Seconds 4
  }
  return $filas
}

Revisar-Cerrada
if ($Caso -ne 'varios' -and -not (Test-Path -LiteralPath $Exe)) { throw "No está $Exe. Con -Exe se indica otro." }
if ($Caso -eq 'abba' -and -not (Test-Path -LiteralPath $ExeB)) { throw "Con -Caso abba va -ExeB con el segundo exe (no está «$ExeB»)." }
if ($Caso -eq 'exclusiones' -and -not $Etapa) { throw 'Con -Caso exclusiones va -Etapa antes, durante o despues.' }
if ($Caso -eq 'varios' -and ($Exes.Count -lt 2 -or $Exes.Count -gt 4 -or @($Exes | Where-Object { -not (Test-Path -LiteralPath $_) }).Count)) { throw 'Con -Caso varios van -Exes con 2 a 4 exes que existan (y -Nombres para rotularlos).' }
if ($Caso -eq 'abba' -and $Afinidad) { throw 'Con abba, la afinidad va en -AfinidadB (A se abre sin límite).' }
$yo = New-Object Security.Principal.WindowsPrincipal ([Security.Principal.WindowsIdentity]::GetCurrent())
$esAdmin = $yo.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)
if ($Caso -in @('defender', 'exclusiones') -and -not $esAdmin) { throw 'Este caso va en una ventana de PowerShell como administrador.' }
if ($Caso -in @('archivos', 'abba', 'varios', 'traza', 'reposo') -and $esAdmin) { throw 'Este caso va en una ventana de PowerShell NORMAL (no como administrador).' }
$arranque = (Get-CimInstance Win32_OperatingSystem).LastBootUpTime
Anotar ''
Anotar "P2 por etapas - $Equipo - $Caso$(if ($Etiqueta) { " ($Etiqueta)" }) - $(Get-Date -Format 'yyyy-MM-dd HH:mm') - Bornera $((Get-Item -LiteralPath $(if ($Caso -eq 'varios') { $Exes[0] } else { $Exe })).VersionInfo.ProductVersion) - Windows encendido hace $([int]([DateTime]::Now - $arranque).TotalMinutes) min"
# Desde P2b: la CPU (núcleos, hilos, GHz) y la afinidad pedida.
$cpu = @(Get-CimInstance Win32_Processor)
Anotar "CPU: $(($cpu | ForEach-Object { $_.Name.Trim() }) -join ' + ') · $(($cpu | Measure-Object NumberOfCores -Sum).Sum) núcleos, $(($cpu | Measure-Object NumberOfLogicalProcessors -Sum).Sum) hilos · $((($cpu[0].MaxClockSpeed) / 1000).ToString('0.00', $Cultura)) GHz máx. (ahora $((($cpu[0].CurrentClockSpeed) / 1000).ToString('0.00', $Cultura)))$(if ($Afinidad) { " · afinidad $Afinidad" })$(if ($AfinidadB) { " · afinidad de B $AfinidadB" })"
# Desde P2: enchufada, plan de energía y Defender en tiempo real (informan).
$bateria = @(Get-CimInstance Win32_Battery -ErrorAction SilentlyContinue)[0]
$plan = (& powercfg.exe /getactivescheme) -replace '^.*\((.*)\)\s*$', '$1'
# El «Modo de energía» de Configuración (Mejor rendimiento, etc.) va encima del plan
# y powercfg no lo muestra: se lee del registro (enchufada: Ac).
$modo = try { (Get-ItemProperty 'HKLM:\SYSTEM\CurrentControlSet\Control\Power\User\PowerSchemes' -ErrorAction Stop).ActiveOverlayAcPowerScheme } catch { $null }
$plan = "$plan, modo $(switch ($modo) { 'ded574b5-45a0-4f42-8737-46345c09c238' { 'Mejor rendimiento' } '3af9b8d9-7c97-431d-ad78-34a8bfea439f' { 'Mejor rendimiento (intermedio)' } '961cc777-2547-4f9d-8174-7d86181b8a7a' { 'Mejor eficiencia' } '00000000-0000-0000-0000-000000000000' { 'Equilibrado' } $null { 'no se pudo leer' } default { $modo } })"
$tiempoReal = try { if ((Get-MpComputerStatus).RealTimeProtectionEnabled) { 'activa' } else { 'APAGADA' } } catch { 'no se pudo leer' }
Anotar "Enchufada: $(if (-not $bateria) { 'sin batería' } elseif ($bateria.BatteryStatus -eq 2) { 'sí' } else { 'NO' }) · plan de energía: $plan · Defender en tiempo real: $tiempoReal · usuario: $env:USERNAME"
if ($Caso -eq 'reposo') {
  function M2($n) { return ([double]$n).ToString('0.00', $Cultura) }
  # T54: R12 en reposo (docs/plan-T54.md). Condiciones que estorban (informan).
  $estorban = @(Get-Process -Name 'msedge', 'Taskmgr', 'SystemSettings' -ErrorAction SilentlyContinue | Group-Object Name | ForEach-Object { "$($_.Name) $($_.Count)" })
  Anotar "Abiertos que estorban: $(if ($estorban.Count) { $estorban -join ', ' } else { 'ninguno' })."
  if ($T60) {
    # T60 (docs/plan-T60.md §4): reglas fijadas antes de medir.
    $conB = [bool]$ExeB
    if ($conB -and -not (Test-Path -LiteralPath $ExeB)) { throw "No está -ExeB «$ExeB»." }
    $sin = @('chica', 'grande', 'clic'); $con = @(if (-not $SinFalta) { 'falta' })
    $orden = @('cal') + @(1..$Bloques | ForEach-Object { if ($conB) { 'A', 'B', 'B', 'A' } else { 'A', "A'", "A'", 'A' } })
    $otro = if ($conB) { 'B' } else { "A'" }
    Anotar "R12 de T60: A = $Exe$(if ($conB) { " · B = $ExeB" } else { " (A' = el mismo exe)" }). Aperturas: $($orden -join ' '). Todas: $($sin -join ', ')$(if ($con.Count) { '; las A además: falta' } else { ' (sin falta, -SinFalta)' }). Por caso, 1 ventana de calentamiento + $Ventanas de $SegundosReposo s. Sin mouse ni teclado."
    Anotar "CPU en ms/s: ciclos / $MhzNominal MHz (nominal); ticks (de a 15,6 ms) informan. falta: tramos medidos al preparar (cuenta de 5 a 9,9 s, vence de 9,9 a 15 s, mano 5,1 s)."
    Anotar '| Exe | Apertura | Caso | Ventana | Cuadros | Turnos | CPU ms/s | Ticks ms/s | Por proceso (ciclos) | Válida |'
    Anotar '|---|---:|---|---|---:|---:|---:|---:|---|---|'
    $todas = @()
    for ($k = 0; $k -lt $orden.Count; $k++) {
      $r = $orden[$k]
      $todas += Abrir-Reposo $r $k $(if ($r -eq 'B') { $ExeB } else { $Exe }) $(if ($r -eq 'A') { $sin + $con } else { $sin })
    }
    $validas = @($todas | Where-Object { $_.valida })
    $de = { param($r, $c) @($validas | Where-Object { $_.rotulo -eq $r -and $_.caso -eq $c -and $_.v -gt 0 }) }
    Anotar ''
    # R12-0 sin falta (decide): cada ventana válida de chica, grande y clic, 0 cuadros y 0 turnos.
    $vs = @($validas | Where-Object { $_.caso -in $sin }); $malas = @($vs | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
    $r12 = $malas.Count -eq 0 -and $vs.Count -gt 0
    Anotar "**R12-0 sin falta: $(if ($r12) { 'PASA' } else { 'NO PASA' })**: $($vs.Count) ventanas válidas, $($malas.Count) con cuadros o turnos$(if ($malas.Count) { " ($(($malas | ForEach-Object { "$($_.rotulo) $($_.n) $($_.caso) $($_.v): $($_.cuadros)/$($_.turnos)" }) -join '; '))" }); $(@($todas | Where-Object { -not $_.valida }).Count) sin validar tras 3 intentos."
    # Por exe: A (con la apertura cal, que abre A) y B.
    foreach ($par in @(@('A', @('cal', 'A')), @($otro, @($otro)))) {
      $xs = @($vs | Where-Object { $_.rotulo -in $par[1] }); $m = @($xs | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
      Anotar "  R12-0 de $($par[0]): $(if ($xs.Count -and -not $m.Count) { 'pasa' } else { 'NO PASA' }), $($xs.Count) ventanas válidas, $($m.Count) con cuadros o turnos."
    }
    # CPU sin falta (decide): A <= B + máx(1 ms/s, 10 %); sin B, el AA de T54.
    Anotar ''
    Anotar "| Caso | A ms/s | $otro ms/s | Diferencia | Admitida | $(if ($conB) { 'A <= B' } else { 'AA' }) |"
    Anotar '|---|---:|---:|---:|---:|---|'
    $cpuPasa = $true
    foreach ($c in $sin) {
      $a = @(& $de 'A' $c | ForEach-Object { $_.cpu }); $b = @(& $de $otro $c | ForEach-Object { $_.cpu })
      if (-not $a.Count -or -not $b.Count) { Anotar "| $c | - | - | - | - | sin datos |"; $cpuPasa = $false; continue }
      $ma = Mediana $a; $mb = Mediana $b
      if ($conB) { $dif = $ma - $mb; $adm = [Math]::Max(1, 0.1 * $mb) } else { $dif = [Math]::Abs($ma - $mb); $adm = [Math]::Max(1, 0.1 * [Math]::Min($ma, $mb)) }
      $pasa = $dif -le $adm; if (-not $pasa) { $cpuPasa = $false }
      Anotar ('| {0} | {1} (n = {2}) | {3} (n = {4}) | {5} | {6} | {7} |' -f $c, (M2 $ma), $a.Count, (M2 $mb), $b.Count, (M2 $dif), (M2 $adm), $(if ($pasa) { 'pasa' } else { '**NO PASA**' }))
    }
    Anotar ''
    Anotar "**CPU sin falta: $(if ($cpuPasa) { 'PASA' } else { 'NO PASA' })**."
    if (-not $con.Count) { Write-Host "Listo: $Salida"; return }
    # falta (decide): por apertura de A, cuenta 0/0 y turnos de vence − mano <= 1.
    Anotar ''
    Anotar '| Apertura | Cuenta (c/t) | Vence (c/t) | Mano (c/t) | Turnos vence − mano | Juicio |'
    Anotar '|---:|---|---|---|---:|---|'
    $fs = @($todas | Where-Object { $_.caso -eq 'falta' -and $_.falta })
    $faltaPasa = $fs.Count -gt 0
    foreach ($x in $fs) {
      $f = $x.falta; $dt = $f.vence.turnos - $f.mano.turnos
      $pasa = $f.cuenta.cuadros -eq 0 -and $f.cuenta.turnos -eq 0 -and $dt -le 1; if (-not $pasa) { $faltaPasa = $false }
      Anotar ('| {0} | {1}/{2} | {3}/{4} | {5}/{6} | {7} | {8} |' -f $x.n, $f.cuenta.cuadros, $f.cuenta.turnos, $f.vence.cuadros, $f.vence.turnos, $f.mano.cuadros, $f.mano.turnos, $dt, $(if ($pasa) { 'pasa' } else { '**NO PASA**' }))
    }
    $despues = @(& $de 'A' 'falta'); $conAlgo = @($despues | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
    Anotar ''
    Anotar "**falta: $(if ($faltaPasa) { 'PASA' } else { 'NO PASA' })** ($($fs.Count) aperturas). Ventanas después del disparo (informan): $($despues.Count) válidas, $($conAlgo.Count) con cuadros o turnos; CPU mediana $(if ($despues.Count) { M2 (Mediana @($despues.cpu)) } else { '-' }) ms/s."
    Write-Host "Listo: $Salida"
    return
  }
  if ($T59) {
    # T59 (docs/plan-T59.md §4): reglas fijadas antes de medir.
    $conB = [bool]$ExeB
    if ($conB -and -not (Test-Path -LiteralPath $ExeB)) { throw "No está -ExeB «$ExeB»." }
    $tope = if ($Equipo -eq 'netbook') { 100 } else { 30 }
    $sin = @('chica', 'grande', 'clic'); $con = @('cuenta', 'cien')
    $orden = @('cal') + @(1..$Bloques | ForEach-Object { if ($conB) { 'A', 'B', 'B', 'A' } else { 'A', "A'", "A'", 'A' } })
    $otro = if ($conB) { 'B' } else { "A'" }
    Anotar "R12 de T59: A = $Exe$(if ($conB) { " · B = $ExeB" } else { " (A' = el mismo exe)" }). Aperturas: $($orden -join ' '). Todas: $($sin -join ', '); las A además: $($con -join ', '). Por caso, 1 ventana de calentamiento + $Ventanas de $SegundosReposo s; la ventana abre sin tocar nada. Sin mouse ni teclado."
    Anotar "CPU en ms/s: ciclos / $MhzNominal MHz (nominal); ticks (de a 15,6 ms) informan. Tope de la cuenta sobre chica: $tope ms/s ($Equipo)."
    Anotar '| Exe | Apertura | Caso | Ventana | Cuadros | Turnos | CPU ms/s | Ticks ms/s | Por proceso (ciclos) | Válida |'
    Anotar '|---|---:|---|---|---:|---:|---:|---:|---|---|'
    $todas = @()
    for ($k = 0; $k -lt $orden.Count; $k++) {
      $r = $orden[$k]
      $todas += Abrir-Reposo $r $k $(if ($r -eq 'B') { $ExeB } else { $Exe }) $(if ($r -eq 'A') { $sin + $con } else { $sin })
    }
    $validas = @($todas | Where-Object { $_.valida })
    $de = { param($r, $c) @($validas | Where-Object { $_.rotulo -eq $r -and $_.caso -eq $c -and $_.v -gt 0 }) }
    Anotar ''
    # R12-0 sin cuenta (decide): cada ventana válida de chica, grande y clic, 0 cuadros y 0 turnos.
    $vs = @($validas | Where-Object { $_.caso -in $sin }); $malas = @($vs | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
    $r12 = $malas.Count -eq 0 -and $vs.Count -gt 0
    Anotar "**R12-0 sin cuenta: $(if ($r12) { 'PASA' } else { 'NO PASA' })**: $($vs.Count) ventanas válidas, $($malas.Count) con cuadros o turnos$(if ($malas.Count) { " ($(($malas | ForEach-Object { "$($_.rotulo) $($_.n) $($_.caso) $($_.v): $($_.cuadros)/$($_.turnos)" }) -join '; '))" }); $(@($todas | Where-Object { -not $_.valida }).Count) sin validar tras 3 intentos."
    # CPU sin cuenta (decide): A <= B + máx(1 ms/s, 10 %); sin B, el AA de T54 (|A - A'| <= máx(1, 10 % del menor)) y el piso.
    Anotar ''
    Anotar "| Caso | A ms/s | $otro ms/s | Diferencia | Admitida | $(if ($conB) { 'A <= B' } else { 'AA' }) |"
    Anotar '|---|---:|---:|---:|---:|---|'
    $cpuPasa = $true; $piso = 0; $medianas = @{}
    foreach ($c in $sin) {
      $a = @(& $de 'A' $c | ForEach-Object { $_.cpu }); $b = @(& $de $otro $c | ForEach-Object { $_.cpu })
      if (-not $a.Count -or -not $b.Count) { Anotar "| $c | - | - | - | - | sin datos |"; $cpuPasa = $false; continue }
      $ma = Mediana $a; $mb = Mediana $b; $medianas[$c] = $ma
      if ($conB) { $dif = $ma - $mb; $adm = [Math]::Max(1, 0.1 * $mb) } else { $dif = [Math]::Abs($ma - $mb); $adm = [Math]::Max(1, 0.1 * [Math]::Min($ma, $mb)); if ($dif -gt $piso) { $piso = $dif } }
      $pasa = $dif -le $adm; if (-not $pasa) { $cpuPasa = $false }
      Anotar ('| {0} | {1} (n = {2}) | {3} (n = {4}) | {5} | {6} | {7} |' -f $c, (M2 $ma), $a.Count, (M2 $mb), $b.Count, (M2 $dif), (M2 $adm), $(if ($pasa) { 'pasa' } else { '**NO PASA**' }))
    }
    Anotar ''
    Anotar "**CPU sin cuenta: $(if ($cpuPasa) { 'PASA' } else { 'NO PASA' })**.$(if (-not $conB) { " Piso (mayor diferencia de medianas): **$(M2 $piso) ms/s**." })"
    # Con cuentas, solo las A: medianas de cuadros/s, turnos/s y CPU; la CPU sobre la de su escena sin cuenta (chica o grande).
    Anotar ''
    Anotar '| Caso | Cuadros/s | Turnos/s | CPU ms/s | Sobre | CPU sobre | Juicio |'
    Anotar '|---|---:|---:|---:|---|---:|---|'
    $cuentaPasa = $true
    foreach ($c in $con) {
      $xs = @(& $de 'A' $c)
      $base = if ($c -eq 'cuenta') { 'chica' } else { 'grande' }
      if (-not $xs.Count -or -not $medianas.Contains($base)) { Anotar "| $c | - | - | - | $base | - | sin datos |"; if ($c -eq 'cuenta') { $cuentaPasa = $false }; continue }
      $cs = Mediana @($xs | ForEach-Object { $_.cuadros / $_.s }); $ts = Mediana @($xs | ForEach-Object { $_.turnos / $_.s }); $cpu = Mediana @($xs | ForEach-Object { $_.cpu })
      $sobre = $cpu - $medianas[$base]
      if ($c -eq 'cuenta') {
        $pasa = $cs -le 10 -and $ts -le 11 -and $sobre -le $tope; if (-not $pasa) { $cuentaPasa = $false }
        $juicio = if ($pasa) { 'pasa' } else { '**NO PASA**' }
      } else { $juicio = 'informa' }
      Anotar ('| {0} (n = {1}) | {2} | {3} | {4} | {5} | {6} | {7} |' -f $c, $xs.Count, (M2 $cs), (M2 $ts), (M2 $cpu), $base, (M2 $sobre), $juicio)
    }
    Anotar ''
    Anotar "**Con una cuenta: $(if ($cuentaPasa) { 'PASA' } else { 'NO PASA' })**."
    foreach ($c in $sin + $con) {
      $xs = @($validas | Where-Object { $_.rotulo -ne 'cal' -and $_.caso -eq $c -and $_.v -gt 0 })
      if (-not $xs.Count) { continue }
      $tipos = @($xs | ForEach-Object { $_.por.Keys } | Sort-Object -Unique)
      Anotar "  $c, por proceso (mediana, ms/s): $(($tipos | ForEach-Object { $t = $_; "$t $(M2 (Mediana @($xs | ForEach-Object { if ($_.por.Contains($t)) { $_.por[$t] } else { 0 } })))" }) -join ' · ') · total $(M2 (Mediana @($xs.cpu)))"
    }
    Write-Host "Listo: $Salida"
    return
  }
  $orden = if ($Cuenta) { @('A') } else { @('cal') + @(1..$Bloques | ForEach-Object { 'A', "A'", "A'", 'A' }) }
  if ($Cuenta) {
    # T57 (ajuste 4, informa): una apertura, el caso cuenta y -Ventanas seguidas.
    Anotar "R12 con una cuenta: $SegundosReposo s por ventana; 1 apertura; X de 1 celda con KT1 de 3600 s (desde T59) y S1 fijado, contando desde que termina de preparar; 1 de calentamiento + $Ventanas ventanas. Sin mouse ni teclado."
    Anotar '| Exe | Apertura | Caso | Ventana | Cuadros | Turnos | CPU ms/s | Ticks ms/s | Por proceso (ciclos) | Válida |'
    Anotar '|---|---:|---|---|---:|---:|---:|---:|---|---|'
    $todas = @(Abrir-Reposo 'A' 1)
    $con = @($todas | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
    Anotar ''
    Anotar "**Cuenta (informa):** $($todas.Count) ventanas; total $(($todas | Measure-Object cuadros -Sum).Sum) cuadros y $(($todas | Measure-Object turnos -Sum).Sum) turnos; con algo: $(if ($con.Count) { ($con | ForEach-Object { "ventana $($_.v): $($_.cuadros)/$($_.turnos)" }) -join '; ' } else { 'ninguna (el vencimiento cayó fuera de las ventanas)' })."
    Write-Host "Listo: $Salida"
    return
  }
  Anotar "R12: $SegundosReposo s por ventana; por caso y apertura, 1 de calentamiento + $Ventanas; casos chica (X de 1 celda), grande (X de 200) y clic (X de 1, tras S1 y soltar). Aperturas: $($orden -join ' ') (A y A' = el mismo exe). Sin mouse ni teclado."
  Anotar ''
  Anotar "CPU en ms/s: ciclos / $MhzNominal MHz (nominal); ticks (de a 15,6 ms) informan."
  Anotar '| Exe | Apertura | Caso | Ventana | Cuadros | Turnos | CPU ms/s | Ticks ms/s | Por proceso (ciclos) | Válida |'
  Anotar '|---|---:|---|---|---:|---:|---:|---:|---|---|'
  $todas = @()
  for ($k = 0; $k -lt $orden.Count; $k++) { $todas += Abrir-Reposo $orden[$k] $k }
  Anotar ''
  # R12-0: cada ventana válida, 0 cuadros y 0 turnos (también las de calentamiento).
  $validas = @($todas | Where-Object { $_.valida })
  $malas = @($validas | Where-Object { $_.cuadros -ne 0 -or $_.turnos -ne 0 })
  $sinValidar = @($todas | Where-Object { -not $_.valida })
  Anotar "**R12-0: $(if ($malas.Count -eq 0 -and $validas.Count) { 'PASA' } else { 'NO PASA' })**: $($validas.Count) ventanas válidas, $($malas.Count) con cuadros o turnos$(if ($malas.Count) { " ($(($malas | ForEach-Object { "$($_.rotulo) $($_.n) $($_.caso) $($_.v): $($_.cuadros)/$($_.turnos)" }) -join '; '))" }); $($sinValidar.Count) sin validar tras 3 intentos."
  # AA de CPU: medianas de A y A' por caso (sin la apertura de calentamiento ni las ventanas de calentamiento).
  Anotar ''
  Anotar "| Caso | A ms/s | A' ms/s | Diferencia | Admitida | AA |"
  Anotar '|---|---:|---:|---:|---:|---|'
  $piso = 0; $todasPasan = $true
  foreach ($esc in 'chica', 'grande', 'clic') {
    $de = { param($r) @($validas | Where-Object { $_.rotulo -eq $r -and $_.caso -eq $esc -and $_.v -gt 0 } | ForEach-Object { $_.cpu }) }
    $a = & $de 'A'; $b = & $de "A'"
    if (-not $a.Count -or -not $b.Count) { Anotar "| $esc | - | - | - | - | sin datos |"; $todasPasan = $false; continue }
    $ma = Mediana $a; $mb = Mediana $b; $dif = [Math]::Abs($ma - $mb); $adm = [Math]::Max(1, 0.1 * [Math]::Min($ma, $mb))
    $pasa = $dif -le $adm; if (-not $pasa) { $todasPasan = $false }; if ($dif -gt $piso) { $piso = $dif }
    Anotar ('| {0} | {1} (n = {2}) | {3} (n = {4}) | {5} | {6} | {7} |' -f $esc, (M2 $ma), $a.Count, (M2 $mb), $b.Count, (M2 $dif), (M2 $adm), $(if ($pasa) { 'pasa' } else { '**NO PASA**' }))
  }
  Anotar ''
  Anotar "**AA de CPU: $(if ($todasPasan) { 'PASA' } else { 'NO PASA' })**. Piso (mayor diferencia de medianas): **$(M2 $piso) ms/s**."
  # Por proceso (informa): medianas de todas las válidas de A y A', sin calentamiento.
  foreach ($esc in 'chica', 'grande', 'clic') {
    $xs = @($validas | Where-Object { $_.rotulo -ne 'cal' -and $_.caso -eq $esc -and $_.v -gt 0 })
    if (-not $xs.Count) { continue }
    $tipos = @($xs | ForEach-Object { $_.por.Keys } | Sort-Object -Unique)
    Anotar "  $esc, por proceso (mediana, ms/s): $(($tipos | ForEach-Object { $t = $_; "$t $(M2 (Mediana @($xs | ForEach-Object { if ($_.por.Contains($t)) { $_.por[$t] } else { 0 } })))" }) -join ' · ') · total $(M2 (Mediana @($xs.cpu))) · ticks $(M2 (Mediana @($xs.ticks)))"
  }
  Write-Host "Listo: $Salida"
  return
}

if ($Caso -eq 'exclusiones') {
  $nuestras = @("$env:ProgramFiles\Bornera", $PerfilReal)
  # Desde «Arreglo arranque» (docs/netbook-arranque.md): también por proceso.
  $procesos = @('bornera.exe', 'msedgewebview2.exe')
  $guardado = Join-Path $Carpeta "p2-$Equipo-exclusiones-antes.json"
  $x = Exclusiones
  Anotar "Etapa $($Etapa). Carpetas excluidas: $(if ($x.carpetas.Count) { $x.carpetas -join ' ; ' } else { 'ninguna' }). Procesos excluidos: $(if ($x.procesos.Count) { $x.procesos -join ' ; ' } else { 'ninguno' })."
  switch ($Etapa) {
    'antes' {
      if (@($x.carpetas | Where-Object { $_ -in $nuestras }).Count -or @($x.procesos | Where-Object { $_ -in $procesos }).Count) { Anotar 'YA ESTABAN EXCLUIDAS carpetas o procesos de Bornera: frenar y avisar.'; return }
      [IO.File]::WriteAllText($guardado, ($x | ConvertTo-Json -Compress), (New-Object Text.UTF8Encoding $true))
      Anotar "Guardado. Para excluir, en esta ventana: Add-MpPreference -ExclusionPath '$($nuestras[0])', '$($nuestras[1])' -ExclusionProcess '$($procesos[0])', '$($procesos[1])'"
      Anotar "Para revertir (al terminar): Remove-MpPreference -ExclusionPath '$($nuestras[0])', '$($nuestras[1])' -ExclusionProcess '$($procesos[0])', '$($procesos[1])'"
    }
    'durante' {
      $faltan = @($nuestras | Where-Object { $_ -notin $x.carpetas }) + @($procesos | Where-Object { $_ -notin $x.procesos })
      Anotar $(if ($faltan.Count) { "FALTA excluir: $($faltan -join ' ; '). No medir todavía." } else { 'LISTO: las 2 carpetas y los 2 procesos de Bornera están excluidos. Medir con exclusión.' })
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
  Anotar $RayaDetalle
  for ($k = 0; $k -lt $filas.Count; $k++) { Fila-Detalle "$($k + 1)" $filas[$k] }
  Anotar ''
  Medianas-Detalle "las $Veces" $filas
  Write-Host "Listo: $Salida"
  return
}

if ($Caso -eq 'abba') {
  Anotar "A = $Exe ($((Get-Item -LiteralPath $Exe).Length) bytes) · B = $ExeB ($((Get-Item -LiteralPath $ExeB).Length) bytes)"
  Anotar "Calentamiento (no cuenta): A $(Ms (Abrir $Exe '').p2) · B $(Ms (Abrir $ExeB $AfinidadB).p2) ms de P2."
  Anotar $EncabezadoDetalle
  Anotar $RayaDetalle
  $deA = @(); $deB = @()
  for ($b = 1; $b -le 3; $b++) {
    foreach ($cual in 'A', 'B', 'B', 'A') {
      if ($cual -eq 'A') { $a = Abrir $Exe ''; $deA += $a } else { $a = Abrir $ExeB $AfinidadB; $deB += $a }
      Fila-Detalle "bloque $b, $cual" $a
    }
  }
  Anotar ''
  Medianas-Detalle 'A' $deA
  Medianas-Detalle 'B' $deB
  Anotar "JS bajado, A - B (medianas): **$(Ms ((Med $deA 'bajado') - (Med $deB 'bajado')))** ms. Página a configuración, A - B: **$(Ms ((Med $deA 'cfg') - (Med $deB 'cfg')))** ms."
  $r14 = (Med $deB 't14') / (Med $deA 't14')
  Anotar "T1+T4, B / A (medianas): **$($r14.ToString('0.00', $Cultura))×** (T1 $(((Med $deB 't1') / (Med $deA 't1')).ToString('0.00', $Cultura))×, T4 $(((Med $deB 't4') / (Med $deA 't4')).ToString('0.00', $Cultura))×)."
  Write-Host "Listo: $Salida"
  return
}

if ($Caso -eq 'varios') {
  $lista = [ordered]@{}
  for ($i = 0; $i -lt $Exes.Count; $i++) { $lista[$Nombres[$i]] = $Exes[$i] }
  $orden = @($lista.Keys) + @(@($lista.Keys)[($lista.Count - 1)..0])
  $base = @($lista.Keys)[0]
  foreach ($k in $lista.Keys) { Anotar "$k = $($lista[$k]) ($((Get-Item -LiteralPath $lista[$k]).Length) bytes, $((Get-Item -LiteralPath $lista[$k]).VersionInfo.ProductVersion))" }
  Anotar "Orden de cada bloque: $($orden -join ' ')"
  Anotar "Calentamiento (no cuenta): $((@($lista.Keys) | ForEach-Object { "$_ $(Ms (Abrir $lista[$_]).p2)" }) -join ' · ') ms de P2."
  Anotar $EncabezadoDetalle
  Anotar $RayaDetalle
  $de = @{}; foreach ($k in $lista.Keys) { $de[$k] = @() }
  for ($b = 1; $b -le 3; $b++) {
    foreach ($cual in $orden) {
      $a = Abrir $lista[$cual]; $de[$cual] += $a
      Fila-Detalle "bloque $b, $cual" $a
    }
  }
  Anotar ''
  foreach ($k in $lista.Keys) { Medianas-Detalle $k $de[$k] }
  foreach ($k in @($lista.Keys)[1..($lista.Count - 1)]) {
    $baja = (Med $de[$base] 'cfg') - (Med $de[$k] 'cfg')
    Anotar "$base - $k (medianas): **página a configuración $(Ms $baja)** ($(if ($baja -ge 87) { 'baja ≥ 87: SIRVE' } else { 'baja < 87: no sirve' })) · JS bajado $(Ms ((Med $de[$base] 'bajado') - (Med $de[$k] 'bajado'))) · P2 $(Ms ((MedianaDe $de[$base].p2) - (MedianaDe $de[$k].p2))) · lanzar a nítido $(Ms ((MedianaDe $de[$base].total) - (MedianaDe $de[$k].total))) ms (positivo = $k más rápido; decide solo página a configuración, regla de P2b)."
    # Desde «Arreglo arranque» (D2 A): además P2 tiene que bajar ≥ 87 ms (que la espera no se mude).
    $bajaP2 = (MedianaDe $de[$base].p2) - (MedianaDe $de[$k].p2)
    Anotar "  Regla de Arreglo arranque (página a configuración ≥ 87 Y P2 ≥ 87): **$(if ($baja -ge 87 -and $bajaP2 -ge 87) { 'SIRVE' } else { 'no sirve' })** (${k}: página a configuración $(Ms $baja), P2 $(Ms $bajaP2))."
  }
  Write-Host "Listo: $Salida"
  return
}

if ($Caso -eq 'traza') {
  for ($k = 1; $k -le $Veces; $k++) {
    $base = Join-Path $Carpeta "p2b-traza-$Equipo$(if ($Etiqueta) { "-$Etiqueta" })-$k"
    foreach ($f in "$base.json", "$base-pagina.json") { if (Test-Path -LiteralPath $f) { throw "Ya está $f; con -Etiqueta se usa otro nombre." } }
    $a = Abrir $Exe $Afinidad "$base.json"
    if (-not (Test-Path -LiteralPath "$base.json")) { Anotar "FRENAR: WebView2 no dejó el archivo de traza ($base.json)."; return }
    $pag = [ordered]@{ equipo = $Equipo; exe = $Exe; afinidad = $Afinidad; afin = $a.afin; cuenta = $a.cuenta; p2 = $a.p2; d = $a.d }
    [IO.File]::WriteAllText("$base-pagina.json", ($pag | ConvertTo-Json -Depth 4 -Compress), (New-Object Text.UTF8Encoding $false))
    Anotar "Traza $($k): $(((Get-Item -LiteralPath "$base.json").Length / 1MB).ToString('0.0', $Cultura)) MB · T1 $(Ms $a.d.t1) · T4 $(Ms $a.d.t4) · página a configuración $(Ms $a.d.cfg) ms (con la traza puesta: no se comparan) $(if ($a.afin) { "· $($a.afin)" })"
  }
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
    Anotar $RayaDetalle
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
