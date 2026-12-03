# Aktivnost & Baterija - mali widget za desnu stranu ekrana (Windows 10/11)
# Pokreni preko "Pokreni.bat". Desni klik na widget = meni. Lijevi klik i povuci = pomjeranje.

$ErrorActionPreference = 'SilentlyContinue'

# --- samo jedna kopija widgeta ---
$mutex = New-Object System.Threading.Mutex($false, 'Local\AktivnostWidget')
if (-not $mutex.WaitOne(0)) { exit }

Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public static class IdleInfo {
    [StructLayout(LayoutKind.Sequential)]
    struct LASTINPUTINFO { public uint cbSize; public uint dwTime; }
    [DllImport("user32.dll")] static extern bool GetLastInputInfo(ref LASTINPUTINFO plii);
    public static uint IdleSeconds() {
        LASTINPUTINFO l = new LASTINPUTINFO();
        l.cbSize = (uint)Marshal.SizeOf(l);
        if (!GetLastInputInfo(ref l)) return 0;
        return unchecked((uint)Environment.TickCount - l.dwTime) / 1000;
    }
}
"@

# --- podešavanja ---
$IdleLimitSec  = 60    # bez miša/tastature duže od ovoga = neaktivan
$BreakResetSec = 300   # pauza duža od 5 min resetuje "bez pauze"
$ScriptPath    = $PSCommandPath
$DataDir       = Join-Path $env:APPDATA 'AktivnostWidget'
$DataFile      = Join-Path $DataDir 'podaci.json'
$StartupLnk    = Join-Path ([Environment]::GetFolderPath('Startup')) 'AktivnostWidget.lnk'
New-Item -ItemType Directory -Path $DataDir -Force | Out-Null

$state = @{
    Date        = (Get-Date).ToString('yyyy-MM-dd')
    ActiveSec   = 0.0
    StreakSec   = 0.0
    LastTick    = Get-Date
    LastSave    = Get-Date
    LastSlow    = [datetime]::MinValue
    LastCpu     = @{}
    LastCpuTime = $null
    Cores       = [Environment]::ProcessorCount
    Watts       = New-Object System.Collections.ArrayList
    Left        = $null
    Top         = $null
}

if (Test-Path $DataFile) {
    $saved = Get-Content $DataFile -Raw | ConvertFrom-Json
    if ($saved) {
        if ($saved.Date -eq $state.Date) { $state.ActiveSec = [double]$saved.ActiveSec }
        if ($null -ne $saved.Left) { $state.Left = [double]$saved.Left; $state.Top = [double]$saved.Top }
    }
}

function Save-State {
    @{
        Date      = $state.Date
        ActiveSec = [math]::Round($state.ActiveSec)
        Left      = $state.Left
        Top       = $state.Top
    } | ConvertTo-Json | Set-Content -Path $DataFile -Encoding UTF8
}

function Format-Dur([double]$sec) {
    $t = [TimeSpan]::FromSeconds([math]::Floor([math]::Max(0, $sec)))
    if ($t.TotalHours -ge 1)   { return ('{0}h {1:00}m' -f [math]::Floor($t.TotalHours), $t.Minutes) }
    if ($t.TotalMinutes -ge 1) { return ('{0} min' -f $t.Minutes) }
    return ('{0} s' -f $t.Seconds)
}

# --- izgled ---
[xml]$xaml = @'
<Window xmlns="http://schemas.microsoft.com/winfx/2006/xaml/presentation"
        xmlns:x="http://schemas.microsoft.com/winfx/2006/xaml"
        Title="Aktivnost i baterija" Width="240" SizeToContent="Height"
        WindowStyle="None" AllowsTransparency="True" Background="Transparent"
        Topmost="True" ShowInTaskbar="False" ResizeMode="NoResize"
        FontFamily="Segoe UI" UseLayoutRounding="True">
  <Border x:Name="Card" CornerRadius="14" Background="#EB1B1D24" BorderBrush="#26FFFFFF"
          BorderThickness="1" Padding="16,14,16,16" Margin="8">
    <Border.Effect>
      <DropShadowEffect BlurRadius="16" ShadowDepth="2" Opacity="0.45"/>
    </Border.Effect>
    <StackPanel>
      <Grid>
        <TextBlock Text="AKTIVNOST DANAS" Foreground="#8B90A0" FontSize="10.5" FontWeight="SemiBold"/>
        <Ellipse x:Name="Dot" Width="8" Height="8" Fill="#3DDC84"
                 HorizontalAlignment="Right" VerticalAlignment="Center"/>
      </Grid>
      <TextBlock x:Name="ActiveToday" Text="0 s" Foreground="White" FontSize="30"
                 FontWeight="SemiBold" Margin="0,2,0,0"/>
      <TextBlock x:Name="Status" Text="Aktivan sada" Foreground="#3DDC84" FontSize="12"/>
      <TextBlock x:Name="Streak" Text="Bez pauze: 0 s" Foreground="#B5B9C6" FontSize="12" Margin="0,2,0,0"/>

      <Border Height="1" Background="#22FFFFFF" Margin="0,12"/>

      <Grid>
        <TextBlock Text="BATERIJA" Foreground="#8B90A0" FontSize="10.5" FontWeight="SemiBold"/>
        <TextBlock x:Name="BatState" Text="" Foreground="#8B90A0" FontSize="10.5"
                   HorizontalAlignment="Right"/>
      </Grid>
      <TextBlock x:Name="BatPct" Text="--%" Foreground="White" FontSize="30"
                 FontWeight="SemiBold" Margin="0,2,0,0"/>
      <Grid x:Name="BarTrack" Height="6" Margin="0,4,0,8">
        <Border CornerRadius="3" Background="#2AFFFFFF"/>
        <Border x:Name="BarFill" CornerRadius="3" Background="#3DDC84"
                HorizontalAlignment="Left" Width="0"/>
      </Grid>
      <TextBlock x:Name="Watts" Text="Troši: --" Foreground="#E6E8EE" FontSize="12.5"/>
      <TextBlock x:Name="Remaining" Text="" Foreground="#B5B9C6" FontSize="12" Margin="0,2,0,0"/>
      <TextBlock x:Name="TopApp" Text="Najviše troši: ..." Foreground="#B5B9C6" FontSize="12"
                 Margin="0,2,0,0" TextTrimming="CharacterEllipsis"/>
    </StackPanel>
  </Border>
</Window>
'@

$win = [Windows.Markup.XamlReader]::Load((New-Object System.Xml.XmlNodeReader $xaml))
$ui = @{}
foreach ($n in 'Card','Dot','ActiveToday','Status','Streak','BatState','BatPct','BarTrack','BarFill','Watts','Remaining','TopApp') {
    $ui[$n] = $win.FindName($n)
}

$bc = New-Object System.Windows.Media.BrushConverter
$C = @{
    Green  = $bc.ConvertFromString('#3DDC84')
    Yellow = $bc.ConvertFromString('#F5C542')
    Red    = $bc.ConvertFromString('#FF5C5C')
    Blue   = $bc.ConvertFromString('#4DA3FF')
    Gray   = $bc.ConvertFromString('#8B90A0')
}

# --- pozicija: desna strana ekrana (ili zadnja zapamćena) ---
$wa = [System.Windows.SystemParameters]::WorkArea
if ($null -ne $state.Left -and $state.Left -ge $wa.Left -and $state.Left -lt $wa.Right - 50 -and
    $state.Top -ge $wa.Top -and $state.Top -lt $wa.Bottom - 50) {
    $win.Left = $state.Left; $win.Top = $state.Top
} else {
    $win.Left = $wa.Right - $win.Width - 8
    $win.Top  = $wa.Top + 100
}

$win.Add_MouseLeftButtonDown({ try { $win.DragMove() } catch {} })
$win.Add_LocationChanged({ $state.Left = $win.Left; $state.Top = $win.Top })

# --- desni klik meni ---
$menu = New-Object System.Windows.Controls.ContextMenu

$miTop = New-Object System.Windows.Controls.MenuItem
$miTop.Header = 'Uvijek na vrhu'; $miTop.IsCheckable = $true; $miTop.IsChecked = $true
$miTop.Add_Click({ $win.Topmost = $miTop.IsChecked })
[void]$menu.Items.Add($miTop)

$miStart = New-Object System.Windows.Controls.MenuItem
$miStart.Header = 'Pokreći sa Windowsom'; $miStart.IsCheckable = $true
$miStart.IsChecked = Test-Path $StartupLnk
$miStart.Add_Click({
    if ($miStart.IsChecked) {
        $ws = New-Object -ComObject WScript.Shell
        $sc = $ws.CreateShortcut($StartupLnk)
        $sc.TargetPath = "$env:WINDIR\System32\WindowsPowerShell\v1.0\powershell.exe"
        $sc.Arguments  = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -STA -File `"$ScriptPath`""
        $sc.WindowStyle = 7
        $sc.Save()
    } else {
        Remove-Item $StartupLnk -Force
    }
})
[void]$menu.Items.Add($miStart)

$miReset = New-Object System.Windows.Controls.MenuItem
$miReset.Header = 'Resetuj današnje vrijeme'
$miReset.Add_Click({ $state.ActiveSec = 0; $state.StreakSec = 0; Save-State })
[void]$menu.Items.Add($miReset)

[void]$menu.Items.Add((New-Object System.Windows.Controls.Separator))

$miClose = New-Object System.Windows.Controls.MenuItem
$miClose.Header = 'Zatvori'
$miClose.Add_Click({ $win.Close() })
[void]$menu.Items.Add($miClose)

$ui.Card.ContextMenu = $menu

# --- baterija ---
function Update-Battery {
    $b = Get-CimInstance -ClassName Win32_Battery | Select-Object -First 1
    if (-not $b) {
        $ui.BatPct.Text = '—'
        $ui.BatState.Text = ''
        $ui.Watts.Text = 'Nema baterije (desktop PC)'
        $ui.Remaining.Text = ''
        $ui.BarFill.Width = 0
        return
    }

    $pct = [double]$b.EstimatedChargeRemaining
    $onAC = ($b.BatteryStatus -ne 1)
    $charging = ($b.BatteryStatus -in 6,7,8,9)

    $s    = Get-CimInstance -Namespace root/wmi -ClassName BatteryStatus | Select-Object -First 1
    $full = (Get-CimInstance -Namespace root/wmi -ClassName BatteryFullChargedCapacity | Select-Object -First 1).FullChargedCapacity

    $watts = $null; $minutes = $null
    if ($s) {
        $onAC = [bool]$s.PowerOnline
        $charging = [bool]$s.Charging
        $remain = [double]$s.RemainingCapacity
        if ($full -gt 0 -and $remain -gt 0) { $pct = [math]::Min(100, $remain * 100 / $full) }

        $dis = [math]::Abs([double]$s.DischargeRate)
        $chg = [math]::Abs([double]$s.ChargeRate)
        if (-not $onAC -and $dis -gt 0) {
            $watts = $dis / 1000
            $minutes = $remain / $dis * 60
        } elseif ($charging -and $chg -gt 0) {
            $watts = -($chg / 1000)    # negativno = puni se
            if ($full -gt 0) { $minutes = ($full - $remain) / $chg * 60 }
        }
    }
    if ($null -eq $minutes -and -not $onAC -and $b.EstimatedRunTime -gt 0 -and $b.EstimatedRunTime -lt 10000) {
        $minutes = [double]$b.EstimatedRunTime
    }

    # procenat i traka
    $ui.BatPct.Text = ('{0:0}%' -f $pct)
    $w = $ui.BarTrack.ActualWidth
    if ($w -gt 0) { $ui.BarFill.Width = [math]::Max(0, $w * $pct / 100) }
    if ($charging)      { $ui.BarFill.Background = $C.Blue }
    elseif ($pct -le 20) { $ui.BarFill.Background = $C.Red }
    elseif ($pct -le 50) { $ui.BarFill.Background = $C.Yellow }
    else                 { $ui.BarFill.Background = $C.Green }

    if ($charging)  { $ui.BatState.Text = 'PUNI SE' }
    elseif ($onAC)  { $ui.BatState.Text = 'NA STRUJI' }
    else            { $ui.BatState.Text = 'NA BATERIJI' }

    # potrošnja (prosjek zadnjih ~30 s da ne skače)
    if ($null -ne $watts -and $watts -gt 0) {
        [void]$state.Watts.Add($watts)
        while ($state.Watts.Count -gt 6) { $state.Watts.RemoveAt(0) }
        $avg = ($state.Watts | Measure-Object -Average).Average
        $ui.Watts.Text = ('Troši: {0:0.0} W' -f $avg)
    } elseif ($null -ne $watts -and $watts -lt 0) {
        $state.Watts.Clear()
        $ui.Watts.Text = ('Puni se: {0:0.0} W' -f (-$watts))
    } else {
        $state.Watts.Clear()
        if ($onAC) { $ui.Watts.Text = 'Troši: na struji' } else { $ui.Watts.Text = 'Troši: nepoznato' }
    }

    if ($null -ne $minutes -and $minutes -gt 0 -and $minutes -lt 6000) {
        if ($charging) { $ui.Remaining.Text = 'Do punog: ~' + (Format-Dur ($minutes * 60)) }
        else           { $ui.Remaining.Text = 'Preostalo: ~' + (Format-Dur ($minutes * 60)) }
    } else {
        $ui.Remaining.Text = ''
    }
}

# --- program koji najviše opterećuje procesor (= najviše troši) ---
function Update-TopApp {
    $now = Get-Date
    $cur = @{}
    foreach ($p in Get-Process) {
        if ($p.Id -eq 0) { continue }
        $c = $p.CPU
        if ($null -ne $c) { $cur[$p.ProcessName] = [double]$cur[$p.ProcessName] + [double]$c }
    }
    if ($state.LastCpuTime) {
        $elapsed = ($now - $state.LastCpuTime).TotalSeconds
        $best = $null; $bestVal = 0
        foreach ($k in $cur.Keys) {
            if ($state.LastCpu.ContainsKey($k)) {
                $d = $cur[$k] - $state.LastCpu[$k]
                if ($d -gt $bestVal) { $bestVal = $d; $best = $k }
            }
        }
        if ($best -and $elapsed -gt 0) {
            $cpuPct = $bestVal / $elapsed / $state.Cores * 100
            $name = (Get-Process -Name $best | Select-Object -First 1).Description
            if ([string]::IsNullOrWhiteSpace($name)) { $name = $best }
            $ui.TopApp.Text = ('Najviše troši: {0} ({1:0}% CPU)' -f $name, $cpuPct)
            $ui.TopApp.ToolTip = $best
        } else {
            $ui.TopApp.Text = 'Najviše troši: ništa posebno'
        }
    }
    $state.LastCpu = $cur
    $state.LastCpuTime = $now
}

# --- glavna petlja (svake sekunde) ---
$timer = New-Object System.Windows.Threading.DispatcherTimer
$timer.Interval = [TimeSpan]::FromSeconds(1)
$timer.Add_Tick({
    try {
        $now = Get-Date
        $delta = ($now - $state.LastTick).TotalSeconds
        $state.LastTick = $now
        if ($delta -lt 0 -or $delta -gt 5) { $delta = 0 }   # računar je spavao

        $today = $now.ToString('yyyy-MM-dd')
        if ($today -ne $state.Date) { $state.Date = $today; $state.ActiveSec = 0; $state.StreakSec = 0 }

        $idle = [IdleInfo]::IdleSeconds()
        if ($idle -lt $IdleLimitSec) {
            $state.ActiveSec += $delta
            $state.StreakSec += $delta
            $ui.Status.Text = 'Aktivan sada'
            $ui.Status.Foreground = $C.Green
            $ui.Dot.Fill = $C.Green
        } else {
            if ($idle -ge $BreakResetSec) { $state.StreakSec = 0 }
            $ui.Status.Text = 'Neaktivan ' + (Format-Dur $idle)
            $ui.Status.Foreground = $C.Gray
            $ui.Dot.Fill = $C.Gray
        }
        $ui.ActiveToday.Text = Format-Dur $state.ActiveSec
        $ui.Streak.Text = 'Bez pauze: ' + (Format-Dur $state.StreakSec)

        if (($now - $state.LastSlow).TotalSeconds -ge 5) {
            $state.LastSlow = $now
            Update-Battery
            Update-TopApp
        }
        if (($now - $state.LastSave).TotalSeconds -ge 30) {
            $state.LastSave = $now
            Save-State
        }
    } catch {}
})

$win.Add_ContentRendered({ Update-Battery; Update-TopApp })
$win.Add_Closing({ $timer.Stop(); Save-State })

$timer.Start()
[void]$win.ShowDialog()
$mutex.ReleaseMutex()
