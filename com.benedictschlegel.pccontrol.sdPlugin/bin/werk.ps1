# PC Control: Fenster, Desktops, Wachhalten, Auswerfen. Aufruf: werk.ps1 <befehl> [argument]
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8

function Ende([hashtable]$obj) {
	$obj | ConvertTo-Json -Compress -Depth 5
	exit $(if ($obj.ok) { 0 } else { 1 })
}

$quelle = @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;

public static class WerkNative {
  const int GWL_EXSTYLE = -20;
  const int WS_EX_LAYERED = 0x80000;
  const int WS_EX_TRANSPARENT = 0x20;
  const int WS_EX_TOPMOST = 0x8;
  const uint LWA_ALPHA = 0x2;
  const uint SWP_NOMOVE = 0x1, SWP_NOSIZE = 0x2, SWP_NOZORDER = 0x4, SWP_NOACTIVATE = 0x10;
  const int DWMWA_CLOAKED = 14;
  delegate bool EnumProc(IntPtr hwnd, IntPtr lparam);
  delegate bool MonProc(IntPtr hMon, IntPtr hdc, IntPtr rect, IntPtr data);

  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
  [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc lp, IntPtr l);
  [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
  [DllImport("user32.dll")] static extern bool GetWindowPlacement(IntPtr hwnd, ref WINDOWPLACEMENT p);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int cmd);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder s, int n);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder s, int n);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
  [DllImport("user32.dll")] static extern bool SetLayeredWindowAttributes(IntPtr hwnd, uint key, byte alpha, uint flags);
  [DllImport("user32.dll")] static extern bool GetLayeredWindowAttributes(IntPtr hwnd, out uint key, out byte alpha, out uint flags);
  [DllImport("user32.dll", EntryPoint = "GetWindowLongPtr", SetLastError = true)] static extern IntPtr GetWindowLong64(IntPtr hwnd, int index);
  [DllImport("user32.dll", EntryPoint = "GetWindowLong", SetLastError = true)] static extern int GetWindowLong32(IntPtr hwnd, int index);
  [DllImport("user32.dll", EntryPoint = "SetWindowLongPtr", SetLastError = true)] static extern IntPtr SetWindowLong64(IntPtr hwnd, int index, IntPtr value);
  [DllImport("user32.dll", EntryPoint = "SetWindowLong", SetLastError = true)] static extern int SetWindowLong32(IntPtr hwnd, int index, int value);
  [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);
  [DllImport("user32.dll")] static extern bool EnumDisplayMonitors(IntPtr hdc, IntPtr clip, MonProc proc, IntPtr data);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr hMon, ref MONITORINFO info);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attr, out int value, int size);
  [DllImport("kernel32.dll")] static extern uint SetThreadExecutionState(uint flags);
  [DllImport("kernel32.dll", SetLastError = true)] static extern IntPtr OpenProcess(uint access, bool inherit, uint pid);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode)] static extern bool QueryFullProcessImageName(IntPtr process, int flags, StringBuilder name, ref int size);
  [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
  [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateFile(string name, uint access, uint share, IntPtr sec, uint disp, uint flags, IntPtr template);
  [DllImport("kernel32.dll", SetLastError = true)] static extern bool DeviceIoControl(IntPtr device, uint ioctl, IntPtr inBuf, uint inSize, IntPtr outBuf, uint outSize, out uint returned, IntPtr overlapped);

  static EnumProc fensterProc;
  static MonProc monitorProc;
  static readonly IntPtr TOPMOST = new IntPtr(-1);
  static readonly IntPtr NOTOPMOST = new IntPtr(-2);

  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left, Top, Right, Bottom; }
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X, Y; }
  [StructLayout(LayoutKind.Sequential)] public struct WINDOWPLACEMENT {
    public int length, flags, showCmd; public POINT min, max; public RECT normal;
  }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] public struct MONITORINFO {
    public int cbSize; public RECT rcMonitor, rcWork; public uint flags;
  }

  static long Ex(IntPtr hwnd) {
    return IntPtr.Size == 8 ? GetWindowLong64(hwnd, GWL_EXSTYLE).ToInt64() : GetWindowLong32(hwnd, GWL_EXSTYLE);
  }
  static void ExSetzen(IntPtr hwnd, long wert) {
    if (IntPtr.Size == 8) SetWindowLong64(hwnd, GWL_EXSTYLE, new IntPtr(wert));
    else SetWindowLong32(hwnd, GWL_EXSTYLE, (int)wert);
  }
  static IntPtr Hw(string id) {
    long n;
    if (!long.TryParse(id, out n) || n == 0) return IntPtr.Zero;
    var h = new IntPtr(n);
    return IsWindow(h) ? h : IntPtr.Zero;
  }
  static string Klasse(IntPtr hwnd) {
    var s = new StringBuilder(64);
    GetClassName(hwnd, s, s.Capacity);
    return s.ToString();
  }
  static string Prozess(IntPtr hwnd) {
    uint pid;
    GetWindowThreadProcessId(hwnd, out pid);
    var handle = OpenProcess(0x1000, false, pid);
    if (handle == IntPtr.Zero) return "";
    try {
      var name = new StringBuilder(520);
      int size = name.Capacity;
      if (!QueryFullProcessImageName(handle, 0, name, ref size)) return "";
      var pfad = name.ToString();
      var teile = pfad.Split('\\');
      var datei = teile[teile.Length - 1];
      if (datei.EndsWith(".exe", StringComparison.OrdinalIgnoreCase)) datei = datei.Substring(0, datei.Length - 4);
      return datei;
    } finally { CloseHandle(handle); }
  }
  static string Json(string s) {
    if (s == null) return "";
    return s.Replace("\\", "\\\\").Replace("\"", "\\\"").Replace("\r", " ").Replace("\n", " ").Replace("\t", " ");
  }
  public static int Naechste(int aktuell, int ziel) {
    int d = aktuell - ziel;
    if (d < 0) d = -d;
    return d <= 2 ? 255 : ziel;
  }
  static int Alpha(IntPtr hwnd) {
    uint key, flags; byte alpha;
    if (((Ex(hwnd) & WS_EX_LAYERED) == 0) || !GetLayeredWindowAttributes(hwnd, out key, out alpha, out flags)) return 255;
    return alpha;
  }
  static void AlphaSetzen(IntPtr hwnd, int alpha, bool durch) {
    long ex = Ex(hwnd);
    if (alpha >= 255 && !durch) {
      ExSetzen(hwnd, ex & ~(WS_EX_LAYERED | WS_EX_TRANSPARENT));
      return;
    }
    long neu = ex | WS_EX_LAYERED;
    if (durch) neu |= WS_EX_TRANSPARENT; else neu &= ~WS_EX_TRANSPARENT;
    ExSetzen(hwnd, neu);
    SetLayeredWindowAttributes(hwnd, 0, (byte)alpha, LWA_ALPHA);
  }

  public static string Vordergrund() {
    var hwnd = GetForegroundWindow();
    if (hwnd == IntPtr.Zero) return "";
    var klasse = Klasse(hwnd);
    if (klasse == "Progman" || klasse == "WorkerW" || klasse == "Shell_TrayWnd") return "";
    var titel = new StringBuilder(8);
    if (GetWindowText(hwnd, titel, titel.Capacity) == 0) return "";
    return hwnd.ToInt64().ToString();
  }
  public static string Oben() {
    var hwnd = Hw(Vordergrund());
    if (hwnd == IntPtr.Zero) return "kein-fenster";
    bool an = (Ex(hwnd) & WS_EX_TOPMOST) != 0;
    SetWindowPos(hwnd, an ? NOTOPMOST : TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    return an ? "aus" : "an";
  }
  public static string Deckkraft(int prozent) {
    var hwnd = Hw(Vordergrund());
    if (hwnd == IntPtr.Zero) return "kein-fenster";
    if (prozent < 10) prozent = 10;
    if (prozent > 100) prozent = 100;
    int ziel = (int)Math.Round(prozent / 100.0 * 255);
    bool durch = (Ex(hwnd) & WS_EX_TRANSPARENT) != 0;
    AlphaSetzen(hwnd, Naechste(Alpha(hwnd), ziel), durch);
    return "ok";
  }
  public static string Durch(int prozent) {
    var hwnd = Hw(Vordergrund());
    if (hwnd == IntPtr.Zero) return "kein-fenster";
    if (prozent < 10) prozent = 10;
    if (prozent > 100) prozent = 100;
    int ziel = (int)Math.Round(prozent / 100.0 * 255);
    bool an = (Ex(hwnd) & WS_EX_TRANSPARENT) != 0;
    if (an) {
      AlphaSetzen(hwnd, 255, false);
      SetWindowPos(hwnd, NOTOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
      return "aus";
    }
    SetWindowPos(hwnd, TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    AlphaSetzen(hwnd, ziel, true);
    return "an";
  }
  public static string Lesen() {
    var fenster = new List<string>();
    fensterProc = (hwnd, l) => {
      if (!IsWindowVisible(hwnd) || IsCloaked(hwnd)) return true;
      var klasse = Klasse(hwnd);
      if (klasse == "Progman" || klasse == "WorkerW" || klasse == "Shell_TrayWnd") return true;
      var titelSb = new StringBuilder(200);
      if (GetWindowText(hwnd, titelSb, titelSb.Capacity) == 0) return true;
      RECT rect;
      GetWindowRect(hwnd, out rect);
      var place = new WINDOWPLACEMENT();
      place.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));
      bool mini = IsIconic(hwnd);
      if (mini && GetWindowPlacement(hwnd, ref place)) rect = place.normal;
      int b = rect.Right - rect.Left, h = rect.Bottom - rect.Top;
      var titel = titelSb.ToString();
      if (titel.Length > 120) titel = titel.Substring(0, 120);
      fenster.Add("{\"hwnd\":\"" + hwnd.ToInt64() + "\",\"prozess\":\"" + Json(Prozess(hwnd)) + "\",\"titel\":\"" + Json(titel) + "\",\"x\":" + rect.Left + ",\"y\":" + rect.Top + ",\"b\":" + b + ",\"h\":" + h + ",\"mini\":" + (mini ? "true" : "false") + "}");
      return true;
    };
    EnumWindows(fensterProc, IntPtr.Zero);
    var monitore = new List<string>();
    monitorProc = (hMon, hdc, rect, data) => {
      var info = new MONITORINFO();
      info.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
      if (!GetMonitorInfo(hMon, ref info)) return true;
      var r = info.rcMonitor;
      monitore.Add("{\"x\":" + r.Left + ",\"y\":" + r.Top + ",\"b\":" + (r.Right - r.Left) + ",\"h\":" + (r.Bottom - r.Top) + "}");
      return true;
    };
    EnumDisplayMonitors(IntPtr.Zero, IntPtr.Zero, monitorProc, IntPtr.Zero);
    return "{\"ok\":true,\"fenster\":[" + string.Join(",", fenster) + "],\"monitore\":[" + string.Join(",", monitore) + "]}";
  }
  static bool IsCloaked(IntPtr hwnd) {
    int wert;
    return DwmGetWindowAttribute(hwnd, DWMWA_CLOAKED, out wert, 4) == 0 && wert != 0;
  }
  public static bool Setzen(string id, int x, int y, int b, int h, bool mini) {
    var hwnd = Hw(id);
    if (hwnd == IntPtr.Zero || b < 40 || h < 40) return false;
    if (mini) { ShowWindow(hwnd, 6); return true; }
    ShowWindow(hwnd, 9);
    return SetWindowPos(hwnd, IntPtr.Zero, x, y, b, h, SWP_NOZORDER | SWP_NOACTIVATE);
  }
  public static void Akkord(byte a, byte b, byte c) {
    keybd_event(a, 0, 0, UIntPtr.Zero);
    keybd_event(b, 0, 0, UIntPtr.Zero);
    keybd_event(c, 0, 0, UIntPtr.Zero);
    keybd_event(c, 0, 2, UIntPtr.Zero);
    keybd_event(b, 0, 2, UIntPtr.Zero);
    keybd_event(a, 0, 2, UIntPtr.Zero);
  }
  public static void Wach() {
    while (true) {
      SetThreadExecutionState(0x80000000 | 0x00000001 | 0x00000002);
      System.Threading.Thread.Sleep(30000);
    }
  }
  public static bool Fach(string laufwerk) {
    var name = "\\\\.\\" + laufwerk + ":";
    var handle = CreateFile(name, 0x80000000 | 0x40000000, 0x1 | 0x2, IntPtr.Zero, 3, 0, IntPtr.Zero);
    if (handle == IntPtr.Zero || handle.ToInt64() == -1) return false;
    try {
      uint returned;
      return DeviceIoControl(handle, 0x2D4808, IntPtr.Zero, 0, IntPtr.Zero, 0, out returned, IntPtr.Zero);
    } finally { CloseHandle(handle); }
  }
}
'@

Add-Type -TypeDefinition $quelle -Language CSharp -ErrorAction Stop

function Schritt([scriptblock]$tun, [int]$mal) {
	for ($i = 0; $i -lt $mal; $i++) { & $tun }
}

function DesktopStand {
	$prop = Get-ItemProperty -Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\VirtualDesktops' -Name 'VirtualDesktopIDs' -ErrorAction SilentlyContinue
	if (-not $prop -or -not $prop.VirtualDesktopIDs) { return $null }
	$ids = [byte[]]$prop.VirtualDesktopIDs
	$guids = @()
	for ($i = 0; $i + 16 -le $ids.Length; $i += 16) {
		$teil = New-Object byte[] 16
		[Array]::Copy($ids, $i, $teil, 0, 16)
		$guids += [guid]::New($teil)
	}
	if ($guids.Count -lt 1) { return $null }
	$session = (Get-Process -Id $PID).SessionId
	$cur = Get-ItemProperty -Path "HKCU:\Software\Microsoft\Windows\CurrentVersion\Explorer\SessionInfo\$session\VirtualDesktops" -Name 'CurrentVirtualDesktop' -ErrorAction SilentlyContinue
	if (-not $cur) { return $null }
	$roh = $cur.CurrentVirtualDesktop
	if ($roh -is [byte[]]) { $jetzt = [guid]::New([byte[]]$roh) } else { $jetzt = [guid]$roh }
	$index = -1
	for ($i = 0; $i -lt $guids.Count; $i++) { if ($guids[$i] -eq $jetzt) { $index = $i } }
	if ($index -lt 0) { return $null }
	return @{ anzahl = $guids.Count; index = $index }
}

function Neu { [WerkNative]::Akkord(0x5B, 0x11, 0x44); Start-Sleep -Milliseconds 220 }
function Zu { [WerkNative]::Akkord(0x5B, 0x11, 0x73); Start-Sleep -Milliseconds 280 }
function Links { [WerkNative]::Akkord(0x5B, 0x11, 0x25); Start-Sleep -Milliseconds 180 }
function Rechts { [WerkNative]::Akkord(0x5B, 0x11, 0x27); Start-Sleep -Milliseconds 180 }

function Auswerfen([string]$buchstabe) {
	$platten = @(Get-CimInstance Win32_LogicalDisk | Where-Object { $_.DriveType -eq 5 -or $_.DriveType -eq 2 })
	$ziel = $null
	if ($buchstabe) { $ziel = $platten | Where-Object { $_.DeviceID.StartsWith($buchstabe) } | Select-Object -First 1 }
	else { $ziel = @($platten | Where-Object { $_.DriveType -eq 5 } | Select-Object -First 1)[0]; if (-not $ziel) { $ziel = $platten | Select-Object -First 1 } }
	if (-not $ziel) { return $false }
	$letter = $ziel.DeviceID.Substring(0, 1)
	$shell = New-Object -ComObject Shell.Application
	$item = $shell.NameSpace(17).ParseName($ziel.DeviceID + '\')
	$erledigt = $false
	if ($item) {
		foreach ($verb in @($item.Verbs())) {
			$n = $verb.Name -replace '&', ''
			if ($n -match 'ject|auswerf') { $verb.DoIt(); $erledigt = $true; break }
		}
	}
	if (-not $erledigt -and $ziel.DriveType -eq 5) { $erledigt = [WerkNative]::Fach($letter) }
	return $erledigt
}

$befehl = if ($args.Count -gt 0) { [string]$args[0] } else { '' }
try {
	switch ($befehl) {
		'oben' { $r = [WerkNative]::Oben(); if ($r -eq 'kein-fenster') { Ende @{ ok = $false; fehler = $r } } else { Ende @{ ok = $true; zustand = $r } } }
		'deckkraft' { $r = [WerkNative]::Deckkraft([int]$args[1]); if ($r -eq 'ok') { Ende @{ ok = $true } } else { Ende @{ ok = $false; fehler = $r } } }
		'durch' { $r = [WerkNative]::Durch([int]$args[1]); if ($r -eq 'kein-fenster') { Ende @{ ok = $false; fehler = $r } } else { Ende @{ ok = $true; zustand = $r } } }
		'lesen' { [Console]::Out.WriteLine([WerkNative]::Lesen()); exit 0 }
		'setzen' {
			$daten = Get-Content -Raw -Encoding UTF8 -Path ([string]$args[1]) | ConvertFrom-Json
			$zuege = @($daten.zuege)
			$n = 0
			foreach ($z in $zuege) {
				if ([WerkNative]::Setzen([string]$z.hwnd, [int]$z.x, [int]$z.y, [int]$z.b, [int]$z.h, [bool]$z.mini)) { $n++ }
			}
			Ende @{ ok = ($n -gt 0); gesetzt = $n; fehler = $(if ($n -gt 0) { '' } else { 'nichts-offen' }) }
		}
		'wach' { [WerkNative]::Wach() }
		'auswerfen' {
			if (-not (Auswerfen ([string]$args[1]))) { Ende @{ ok = $false; fehler = 'kein-laufwerk' } }
			Ende @{ ok = $true }
		}
		'desktop' {
			switch ([string]$args[1]) {
				'neu' { Neu; Ende @{ ok = $true } }
				'zu' { Zu; Ende @{ ok = $true } }
				'andere' {
					$stand = DesktopStand
					if (-not $stand) { Ende @{ ok = $false; fehler = 'desktop-unbekannt' } }
					if ($stand.anzahl -lt 2) { Ende @{ ok = $true; hinweis = 'nur-einer' } }
					$rechts = $stand.anzahl - 1 - $stand.index
					Schritt ${function:Rechts} $rechts
					Schritt ${function:Zu} $rechts
					Schritt ${function:Links} $stand.index
					Schritt ${function:Zu} $stand.index
					Ende @{ ok = $true }
				}
				default { Ende @{ ok = $false; fehler = 'desktop-unbekannt' } }
			}
		}
		'winget' {
			$exe = Join-Path $env:LOCALAPPDATA 'Microsoft\WindowsApps\winget.exe'
			if (-not (Test-Path $exe)) { $cmd = Get-Command winget -ErrorAction SilentlyContinue; if ($cmd) { $exe = $cmd.Source } }
			if (-not $exe -or -not (Test-Path $exe)) { Ende @{ ok = $false; fehler = 'winget-fehlt' } }
			Start-Process -FilePath $exe -ArgumentList @('upgrade', '--all', '--include-unknown', '--disable-interactivity', '--accept-source-agreements', '--accept-package-agreements')
			Ende @{ ok = $true }
		}
		default { Ende @{ ok = $false; fehler = 'skript' } }
	}
} catch {
	@{ ok = $false; fehler = 'skript'; detail = "$_".Substring(0, [Math]::Min(180, "$_".Length)) } | ConvertTo-Json -Compress
	exit 1
}
