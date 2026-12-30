param(
  [Parameter(Mandatory = $true)][int]$ProcessId,
  [int]$DurationMs = 500,
  [int]$Amplitude = 8,
  [int]$Cycles = 3
)

$ErrorActionPreference = 'Stop'

Add-Type @"
using System;
using System.Runtime.InteropServices;
public static class DshWindowShakeNative {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr hWnd, out RECT rect);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] public static extern bool IsZoomed(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern uint GetDpiForWindow(IntPtr hWnd);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
}
"@

try { [DshWindowShakeNative]::SetProcessDpiAwarenessContext([IntPtr](-4)) | Out-Null } catch {}

$DurationMs = [Math]::Max(100, [Math]::Min(2000, $DurationMs))
$Amplitude = [Math]::Max(1, [Math]::Min(32, $Amplitude))
$Cycles = [Math]::Max(1, [Math]::Min(6, $Cycles))

function Find-AncestorWindow([int]$StartPid) {
  # The DSH Desktop Host process is spawned directly by the Electron main
  # process that owns the visible BrowserWindow. Only that direct parent is
  # eligible: walking further up could reach an unrelated DSH window when a
  # web-mode host is launched from a terminal or subprocess.
  $self = Get-Process -Id $StartPid -ErrorAction SilentlyContinue
  if ($null -ne $self) {
    $self.Refresh()
    if ($self.MainWindowHandle -ne [IntPtr]::Zero) { return $self.MainWindowHandle }
  }
  $procInfo = Get-CimInstance Win32_Process -Filter "ProcessId=$StartPid" -ErrorAction SilentlyContinue
  if ($null -eq $procInfo) { return [IntPtr]::Zero }
  $parentId = [int]$procInfo.ParentProcessId
  if ($parentId -le 0) { return [IntPtr]::Zero }
  $parentInfo = Get-CimInstance Win32_Process -Filter "ProcessId=$parentId" -ErrorAction SilentlyContinue
  if ($null -eq $parentInfo -or $parentInfo.Name -ne 'DeepSeek Harness.exe') { return [IntPtr]::Zero }
  $candidate = Get-Process -Id $parentId -ErrorAction SilentlyContinue
  if ($null -ne $candidate) {
    $candidate.Refresh()
    if ($candidate.MainWindowHandle -ne [IntPtr]::Zero) { return $candidate.MainWindowHandle }
  }
  return [IntPtr]::Zero
}
$hwnd = Find-AncestorWindow -StartPid $ProcessId
if ($hwnd -eq [IntPtr]::Zero) {
  [Console]::Error.WriteLine('No DeepSeek Harness desktop window found at the direct parent process.')
  exit 2
}

$wasZoomed = [DshWindowShakeNative]::IsZoomed($hwnd)
if ($wasZoomed) {
  [DshWindowShakeNative]::ShowWindow($hwnd, 9) | Out-Null
  Start-Sleep -Milliseconds 35
}

$rect = New-Object DshWindowShakeNative+RECT
if (-not [DshWindowShakeNative]::GetWindowRect($hwnd, [ref]$rect)) { exit 3 }
$originX = $rect.Left
$originY = $rect.Top

$dpi = 96
try { $rawDpi = [DshWindowShakeNative]::GetDpiForWindow($hwnd); if ($rawDpi -gt 0) { $dpi = [int]$rawDpi } } catch {}
$scaledAmplitude = [Math]::Max(1, [int][Math]::Round($Amplitude * $dpi / 96.0))
$stepsPerCycle = 10
$totalSteps = $stepsPerCycle * $Cycles
$stepDelay = [Math]::Max(8, [int][Math]::Floor($DurationMs / $totalSteps))
$pattern = @(1.0, -1.0, 0.78, -0.78, 0.55, -0.55, 0.32, -0.32, 0.12, 0.0)
$flags = 0x0001 -bor 0x0004 -bor 0x0010

try {
  for ($cycle = 0; $cycle -lt $Cycles; $cycle++) {
    foreach ($factor in $pattern) {
      $dx = [int][Math]::Round($scaledAmplitude * $factor)
      [DshWindowShakeNative]::SetWindowPos($hwnd, [IntPtr]::Zero, $originX + $dx, $originY, 0, 0, $flags) | Out-Null
      Start-Sleep -Milliseconds $stepDelay
    }
  }
  [DshWindowShakeNative]::SetWindowPos($hwnd, [IntPtr]::Zero, $originX, $originY, 0, 0, $flags) | Out-Null
} finally {
  [DshWindowShakeNative]::SetWindowPos($hwnd, [IntPtr]::Zero, $originX, $originY, 0, 0, $flags) | Out-Null
  if ($wasZoomed) {
    Start-Sleep -Milliseconds 25
    [DshWindowShakeNative]::ShowWindow($hwnd, 3) | Out-Null
  }
}

Write-Output ("SHAKEN hwnd={0} x={1} y={2} amplitude={3} duration_ms={4} zoomed={5}" -f $hwnd, $originX, $originY, $scaledAmplitude, $DurationMs, $wasZoomed)
exit 0
