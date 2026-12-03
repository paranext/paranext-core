# THROWAWAY SPIKE: show the ghost window (no input is sent) and report what Windows thinks of it:
# extended styles, whether it took the foreground, and where it sits in z-order relative to another
# application's always-on-top window. Read-only apart from starting two Electron processes.
$ErrorActionPreference = 'Stop'
$root = 'C:\Users\Paratext\git-win\scratch\tabdrag-spike'
$exe = "$root\electron45\electron.exe"
$app = "$root\app"
$out = "$root\ghost-styles.txt"
Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices;
public static class G {
  public delegate bool EnumProc(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumProc cb, IntPtr l);
  [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h, int i);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  public static string Title(IntPtr h) { var s = new StringBuilder(256); GetWindowText(h, s, 256); return s.ToString(); }
  // Top-level windows in z-order, topmost first, as "title|exstyle"
  public static string ZOrder() {
    var sb = new StringBuilder();
    EnumWindows((h, l) => { if (IsWindowVisible(h)) { var t = Title(h); if (t.Length > 0) sb.AppendLine(t + "|0x" + GetWindowLong(h, -20).ToString("X8")); } return true; }, IntPtr.Zero);
    return sb.ToString();
  }
}
"@
"fg-before: $([G]::Title([G]::GetForegroundWindow()))" | Out-File $out
# Another application's always-on-top window, created first, overlapping the ghost's spot
$env:SPIKE_LOG = "$root\ghost-cover.jsonl"; $env:SPIKE_COVER_BOUNDS = '250,250,400,200'
$cover = Start-Process $exe -ArgumentList "`"$app`" --cover" -PassThru
Start-Sleep -Seconds 3
$env:SPIKE_LOG = "$root\ghost-main.jsonl"; $env:SPIKE_GHOST_ONLY = '1'
$main = Start-Process $exe -ArgumentList "`"$app`"" -PassThru
Start-Sleep -Seconds 5
"fg-after: $([G]::Title([G]::GetForegroundWindow()))" | Add-Content $out
"z-order (top first), title|exstyle  [0x8=TOPMOST 0x80=TOOLWINDOW 0x40000=APPWINDOW 0x8000000=NOACTIVATE]:" | Add-Content $out
([G]::ZOrder() -split "`n" | Select-Object -First 12) | Add-Content $out
taskkill /pid $main.Id /t /f | Out-Null
taskkill /pid $cover.Id /t /f | Out-Null
"DONE" | Add-Content $out
