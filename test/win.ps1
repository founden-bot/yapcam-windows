# What a person does and sees on this Windows desktop, for the checks: a real picture of the screen, a click, a shortcut.
param([string]$do, [string]$a, [string]$b)
Add-Type -AssemblyName System.Drawing, System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W {
  [DllImport("user32.dll")] public static extern bool SetProcessDPIAware();
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint f, uint x, uint y, uint d, IntPtr e);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, IntPtr e);
}
"@
[void][W]::SetProcessDPIAware()
switch ($do) {
  "shot" {
    $screen = [System.Windows.Forms.Screen]::PrimaryScreen.Bounds
    $picture = New-Object System.Drawing.Bitmap $screen.Width, $screen.Height
    [System.Drawing.Graphics]::FromImage($picture).CopyFromScreen($screen.Location, [System.Drawing.Point]::Empty, $screen.Size)
    $picture.Save([System.IO.Path]::GetFullPath("$pwd\$a"))
  }
  "click" {
    [void][W]::SetCursorPos([int]$a, [int]$b); Start-Sleep -Milliseconds 150
    [W]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 60; [W]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)
  }
  "move" { [void][W]::SetCursorPos([int]$a, [int]$b) }
  "pull" {
    # From where the pointer is, by a and b.
    $at = [System.Windows.Forms.Cursor]::Position
    [W]::mouse_event(2, 0, 0, 0, [IntPtr]::Zero); Start-Sleep -Milliseconds 120
    foreach ($i in 1..10) { [void][W]::SetCursorPos($at.X + [int]$a * $i / 10, $at.Y + [int]$b * $i / 10); Start-Sleep -Milliseconds 25 }
    Start-Sleep -Milliseconds 80; [W]::mouse_event(4, 0, 0, 0, [IntPtr]::Zero)
  }
  "keys" {
    # Alt+Shift+<a>, pressed the way a keyboard does it.
    $key = [byte][int]$a
    [W]::keybd_event(0x12, 0, 0, [IntPtr]::Zero); [W]::keybd_event(0x10, 0, 0, [IntPtr]::Zero); [W]::keybd_event($key, 0, 0, [IntPtr]::Zero)
    Start-Sleep -Milliseconds 60
    [W]::keybd_event($key, 0, 2, [IntPtr]::Zero); [W]::keybd_event(0x10, 0, 2, [IntPtr]::Zero); [W]::keybd_event(0x12, 0, 2, [IntPtr]::Zero)
  }
}
