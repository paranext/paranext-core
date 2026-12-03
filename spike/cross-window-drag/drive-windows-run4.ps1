# THROWAWAY SPIKE driver, run 4 (design 6.4 q2 + q5): target on the second display, and two
# slow sweeps with the ghost label — drag 2 moved by main's cursor polling, drag 3 by the source
# renderer's mousemove. Real OS input (SetCursorPos / mouse_event).
$ErrorActionPreference = 'Stop'
$root = 'C:\Users\Paratext\git-win\scratch\tabdrag-spike'
$exe = "$root\electron45\electron.exe"
$app = "$root\app"
$log = "$root\win4.jsonl"
$coverLog = "$root\win4-cover.jsonl"
$status = "$root\drive2-status.txt"

Add-Type @"
using System; using System.Runtime.InteropServices;
public static class U {
  [StructLayout(LayoutKind.Sequential)] public struct PT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct RC { public int L; public int T; public int R; public int B; }
  [StructLayout(LayoutKind.Sequential)] public struct MI { public int cbSize; public RC rcMonitor; public RC rcWork; public uint dwFlags; }
  public delegate bool MonEnum(IntPtr h, IntPtr dc, ref RC r, IntPtr d);
  [DllImport("user32.dll")] public static extern bool EnumDisplayMonitors(IntPtr dc, IntPtr clip, MonEnum cb, IntPtr d);
  [DllImport("user32.dll")] public static extern bool GetMonitorInfo(IntPtr h, ref MI mi);
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out PT p);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, int dx, int dy, uint d, IntPtr e);
  [DllImport("user32.dll")] public static extern IntPtr SetThreadDpiAwarenessContext(IntPtr c);
  public static System.Collections.Generic.List<MI> Monitors() {
    var l = new System.Collections.Generic.List<MI>();
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, (IntPtr h, IntPtr dc, ref RC r, IntPtr d) => { var mi = new MI(); mi.cbSize = 40; GetMonitorInfo(h, ref mi); l.Add(mi); return true; }, IntPtr.Zero);
    return l;
  }
}
"@
[void][U]::SetThreadDpiAwarenessContext([IntPtr](-4))  # per-monitor v2: physical pixels
"RUNNING" | Out-File $status
Start-Sleep -Seconds 4

function Mark($what) { Add-Content $log ('{"t":-1,"source":"driver","event":"' + $what + '"}') }
function MoveTo($x, $y) { [void][U]::SetCursorPos([int]$x, [int]$y); Start-Sleep -Milliseconds 25 }
function Path($x0, $y0, $x1, $y1, $n) { for ($i = 1; $i -le $n; $i++) { MoveTo ($x0 + ($x1 - $x0) * $i / $n) ($y0 + ($y1 - $y0) * $i / $n) } }
function Down { [U]::mouse_event(0x0002, 0, 0, 0, [IntPtr]::Zero) }
function Up { [U]::mouse_event(0x0004, 0, 0, 0, [IntPtr]::Zero) }
function Shot($name, $x, $y) {
  Add-Type -AssemblyName System.Drawing
  $bmp = New-Object System.Drawing.Bitmap 400, 200; $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen([int]($x - 100), [int]($y - 60), 0, 0, $bmp.Size); $bmp.Save("$root\$name.png"); Mark "shot-$name"
}

$mons = [U]::Monitors()
$prim = $mons | Where-Object { ($_.dwFlags -band 1) -eq 1 } | Select-Object -First 1
$sec = $mons | Where-Object { ($_.dwFlags -band 1) -eq 0 } | Select-Object -First 1
$secCx = [int](($sec.rcWork.L + $sec.rcWork.R) / 2); $secCy = [int](($sec.rcWork.T + $sec.rcWork.B) / 2)
Add-Content $status "physical: primary $($prim.rcMonitor.L),$($prim.rcMonitor.T)-$($prim.rcMonitor.R),$($prim.rcMonitor.B) second $($sec.rcMonitor.L),$($sec.rcMonitor.T)-$($sec.rcMonitor.R),$($sec.rcMonitor.B) secCenter $secCx,$secCy"

$saved = New-Object U+PT; [void][U]::GetCursorPos([ref]$saved)
Remove-Item $log, $coverLog -ErrorAction SilentlyContinue
$env:SPIKE_LOG = $log
$env:SPIKE_TARGET_ON_SECOND = '1'
$env:SPIKE_RENDERER_GHOST_DRAGS = '3'
$main = Start-Process $exe -ArgumentList "`"$app`"" -PassThru
$env:SPIKE_LOG = $coverLog
$env:SPIKE_COVER_BOUNDS = '100,420,1100,500'
$cover = Start-Process $exe -ArgumentList "`"$app`" --cover" -PassThru
for ($i = 0; $i -lt 40 -and -not ((Test-Path $log) -and ((Get-Content $log) -match 'main:target","event":"bounds')); $i++) { Start-Sleep -Milliseconds 250 }
Start-Sleep -Milliseconds 2500
$ready = (Get-Content $log | Where-Object { $_ -match '"event":"ready"' } | Select-Object -First 1) | ConvertFrom-Json
$pscale = ($ready.displays | Where-Object { $_.bounds.x -eq 0 -and $_.bounds.y -eq 0 } | Select-Object -First 1).scale
$src = ((Get-Content $log | Where-Object { $_ -match 'main:source","event":"bounds' } | Select-Object -Last 1) | ConvertFrom-Json).cb
$tx = [int](($src.x + 60) * $pscale); $ty = [int](($src.y + 60) * $pscale)
function P($d) { [int]($d * $pscale) }  # primary-display DIP -> physical

# 1. release over the target on the second display
Mark 'begin-second'
MoveTo $tx $ty; Start-Sleep -Milliseconds 300; Down; Start-Sleep -Milliseconds 120
Path $tx $ty (P 350) (P 700) 10; Path (P 350) (P 700) 5 (P 700) 15; Path 5 (P 700) $secCx $secCy 25
Start-Sleep -Milliseconds 300; Mark 'release'; Up; Start-Sleep -Milliseconds 700; Mark 'end-second'

# 2 and 3. slow sweeps over the cover window: ghost moved by polling, then by renderer events
foreach ($s in 'ghostpoll', 'ghostrenderer') {
  Mark "begin-$s"
  MoveTo $tx $ty; Start-Sleep -Milliseconds 300; Down; Start-Sleep -Milliseconds 120
  Path $tx $ty (P 200) (P 600) 15
  Path (P 200) (P 600) (P 1100) (P 850) 90
  Shot $s (P 1100) (P 850)
  Path (P 1100) (P 850) (P 200) (P 600) 90
  Start-Sleep -Milliseconds 300; Mark 'release'; Up; Start-Sleep -Milliseconds 700; Mark "end-$s"
}
[void][U]::SetCursorPos($saved.X, $saved.Y)
Start-Sleep -Milliseconds 500
taskkill /pid $main.Id /t /f | Out-Null
taskkill /pid $cover.Id /t /f | Out-Null
"DONE" | Add-Content $status
