param([int]$MinIdleSec = 90, [string]$Scenarios = 'inside,outside,target,covered,escape,alttab,ghost')
# THROWAWAY SPIKE driver (design 6.4). Real OS input via SendInput-family calls (mouse_event,
# keybd_event, SetCursorPos) - these enter the system input stream like a hardware device.
$ErrorActionPreference = 'Stop'
$root = 'C:\Users\Paratext\git-win\scratch\tabdrag-spike'
$exe = "$root\electron45\electron.exe"
$app = "$root\app"
$log = "$root\win.jsonl"
$coverLog = "$root\win-cover.jsonl"
$status = "$root\drive-status.txt"

Add-Type @"
using System; using System.Runtime.InteropServices;
public static class U {
  [StructLayout(LayoutKind.Sequential)] public struct LII { public uint cbSize; public uint dwTime; }
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }
  [DllImport("user32.dll")] public static extern bool GetLastInputInfo(ref LII p);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, IntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte vk, byte scan, uint f, IntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, System.Text.StringBuilder s, int n);
  public static uint IdleMs() { var l = new LII(); l.cbSize = 8; GetLastInputInfo(ref l); return (uint)Environment.TickCount - l.dwTime; }
  public static string Fg() { var s = new System.Text.StringBuilder(256); GetWindowText(GetForegroundWindow(), s, 256); return s.ToString(); }
}
"@
[void][U]::SetThreadDpiAwarenessContext([IntPtr](-4))  # per-monitor v2: physical pixels

$idle = [U]::IdleMs() / 1000
if ($idle -lt $MinIdleSec) { "USER-ACTIVE idle=$idle s; not driving the mouse" | Out-File $status; exit 2 }
"RUNNING idle=$idle s" | Out-File $status
Start-Sleep -Seconds 4  # let the person who started it take their hands off

function Mark($what) { Add-Content $log ('{"t":-1,"source":"driver","event":"' + $what + '","fg":"' + ([U]::Fg() -replace '"','') + '"}') }
function Ph($d) { [int][Math]::Round($d * $script:scale) }
function MoveTo($x, $y) { [void][U]::SetCursorPos((Ph $x), (Ph $y)); Start-Sleep -Milliseconds 25 }
function Path($x0, $y0, $x1, $y1, $n) { for ($i = 1; $i -le $n; $i++) { MoveTo ($x0 + ($x1 - $x0) * $i / $n) ($y0 + ($y1 - $y0) * $i / $n) } }
function Down { [U]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero) }
function Up { [U]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero) }
function Key($vk, $up) { [U]::keybd_event([byte]$vk, 0, $(if ($up) { 2 } else { 0 }), [IntPtr]::Zero) }

$saved = New-Object U+PT; [void][U]::GetCursorPos([ref]$saved)
Remove-Item $log, $coverLog -ErrorAction SilentlyContinue
$env:SPIKE_LOG = $log
$main = Start-Process $exe -ArgumentList "`"$app`"" -PassThru
$env:SPIKE_LOG = $coverLog
$env:SPIKE_COVER_BOUNDS = '100,420,1100,500'
$cover = Start-Process $exe -ArgumentList "`"$app`" --cover" -PassThru
for ($i = 0; $i -lt 40 -and -not ((Test-Path $log) -and ((Get-Content $log) -match 'main:target","event":"bounds')); $i++) { Start-Sleep -Milliseconds 250 }
Start-Sleep -Milliseconds 2500
$ready = (Get-Content $log | Where-Object { $_ -match '"event":"ready"' } | Select-Object -First 1) | ConvertFrom-Json
$script:scale = ($ready.displays | Where-Object { $_.bounds.x -eq 0 -and $_.bounds.y -eq 0 } | Select-Object -First 1).scale
$src = ((Get-Content $log | Where-Object { $_ -match 'main:source","event":"bounds' } | Select-Object -Last 1) | ConvertFrom-Json).cb
"scale=$scale source=$($src.x),$($src.y)" | Add-Content $status

# tab element at client (20..140, 20..58)
$tx = $src.x + 60; $ty = $src.y + 60
foreach ($s in $Scenarios.Split(',')) {
  Mark "begin-$s"
  MoveTo $tx $ty; Start-Sleep -Milliseconds 300; Down; Start-Sleep -Milliseconds 120
  switch ($s) {
    'inside'  { Path $tx $ty 400 300 10; Up }
    'outside' { Path $tx $ty 350 700 20; Start-Sleep -Milliseconds 300; Mark 'release'; Up }
    'target'  { Path $tx $ty 350 700 10; Path 350 700 950 250 20; Start-Sleep -Milliseconds 300; Mark 'release'; Up }
    'covered' { Path $tx $ty 350 700 10; Path 350 700 950 470 20; Start-Sleep -Milliseconds 300; Mark 'release'; Up }
    'escape'  { Path $tx $ty 350 700 15; Start-Sleep -Milliseconds 200; Mark 'escape'; Key 0x1B $false; Key 0x1B $true; Start-Sleep -Milliseconds 300; Path 350 700 380 720 3; Mark 'release'; Up }
    'alttab'  { Path $tx $ty 350 700 15; Start-Sleep -Milliseconds 200; Mark 'alttab'; Key 0x12 $false; Key 0x09 $false; Key 0x09 $true; Key 0x12 $true; Start-Sleep -Milliseconds 500; Mark 'after-alttab'; Path 350 700 380 720 3; Start-Sleep -Milliseconds 200; Mark 'release'; Up }
    'ghost'   { Path $tx $ty 350 700 20; Path 350 700 1500 300 80; Path 1500 300 350 700 80; Start-Sleep -Milliseconds 300
                Add-Type -AssemblyName System.Drawing
                $bmp = New-Object System.Drawing.Bitmap 600, 300; $g = [System.Drawing.Graphics]::FromImage($bmp)
                $g.CopyFromScreen((Ph 150), (Ph 600), 0, 0, $bmp.Size); $bmp.Save("$root\ghost.png"); Mark 'screenshot'; Up }
  }
  Start-Sleep -Milliseconds 700
  Mark "end-$s"
}
[void][U]::SetCursorPos($saved.X, $saved.Y)
Start-Sleep -Milliseconds 500
taskkill /pid $main.Id /t /f | Out-Null
taskkill /pid $cover.Id /t /f | Out-Null
"DONE" | Add-Content $status
