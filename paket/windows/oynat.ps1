# Açılış Stüdyosu - Windows oynatıcısı
#   -Mod acilis   : oturum açılınca karşılama animasyonu (Başlangıç klasöründen çalışır)
#   -Mod kapanis  : veda yazısı; -Kapat ile ardından bilgisayarı kapatır, -YenidenBaslat ile yeniden başlatır
param([ValidateSet('acilis','kapanis')][string]$Mod='acilis', [switch]$Kapat, [switch]$YenidenBaslat)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName PresentationFramework, PresentationCore, WindowsBase
$D = Join-Path $PSScriptRoot 'tema'
$A = Get-Content (Join-Path $D 'oynatici.json') -Raw -Encoding UTF8 | ConvertFrom-Json

function Renk($hex) { [Windows.Media.BrushConverter]::new().ConvertFromString($hex) }
function Resim($ad) {
    $b = [Windows.Media.Imaging.BitmapImage]::new()
    $b.BeginInit(); $b.CacheOption = 'OnLoad'; $b.UriSource = [Uri](Join-Path $D $ad); $b.EndInit(); $b.Freeze(); $b
}
$kapanis = $Mod -eq 'kapanis'
$Y = if ($kapanis) { $A.kapanis } else { $A.acilis }

$W = [Windows.SystemParameters]::PrimaryScreenWidth
$H = [Windows.SystemParameters]::PrimaryScreenHeight
$oran = [Math]::Min($H / 1080, $W * 0.85 / $Y.en)

$pencere = [Windows.Window]::new()
$pencere.WindowStyle = 'None'          # saydamlık yalnızca çerçevesiz pencerede olur: önce bu
$pencere.AllowsTransparency = $true
$pencere.ResizeMode = 'NoResize'; $pencere.Topmost = $true; $pencere.ShowInTaskbar = $false
$pencere.WindowStartupLocation = 'Manual'; $pencere.Left = 0; $pencere.Top = 0; $pencere.Width = $W; $pencere.Height = $H
$pencere.Background = Renk $A.zemin; $pencere.Cursor = [Windows.Input.Cursors]::None; $pencere.Opacity = 0
$tuval = [Windows.Controls.Canvas]::new(); $pencere.Content = $tuval

$fotoY = 0; $fotoH = 0
if ($A.foto) {
    $foto = [Windows.Controls.Image]@{ Source = (Resim 'foto@2x.png'); Width = $A.foto.en * $oran; Height = $A.foto.boy * $oran; Opacity = 0 }
    [Windows.Media.RenderOptions]::SetBitmapScalingMode($foto, 'HighQuality')
    $fotoH = $foto.Height; $fotoY = [Math]::Round($H * 0.41 - $fotoH / 2)
    [Windows.Controls.Canvas]::SetLeft($foto, [Math]::Round(($W - $foto.Width) / 2)); [Windows.Controls.Canvas]::SetTop($foto, $fotoY)
    [void]$tuval.Children.Add($foto)
}
$yazi = [Windows.Controls.Image]@{ Source = (Resim $Y.dosya2x); Width = $Y.en * $oran; Height = $Y.boy * $oran }
[Windows.Media.RenderOptions]::SetBitmapScalingMode($yazi, 'HighQuality')
$yaziX = [Math]::Round(($W - $yazi.Width) / 2)
$yaziY = if ($A.foto) { $fotoY + $fotoH + $A.aralik * $oran } else { [Math]::Round(($H - $yazi.Height) / 2) }
[Windows.Controls.Canvas]::SetLeft($yazi, $yaziX); [Windows.Controls.Canvas]::SetTop($yazi, $yaziY)
$kirp = [Windows.Media.RectangleGeometry]::new([Windows.Rect]::new(0, 0, 0, $yazi.Height)); $yazi.Clip = $kirp
[void]$tuval.Children.Add($yazi)

$imlec = $null
if ($A.imlec.var) {
    $imlec = [Windows.Shapes.Rectangle]@{ Width = $A.imlec.en * $oran; Height = $A.imlec.boy * $oran; Fill = (Renk $A.imlec.renk) }
    [void]$tuval.Children.Add($imlec)
}
function ImlecYeri($x) {
    if ($script:imlec) {
        [Windows.Controls.Canvas]::SetLeft($script:imlec, $yaziX + $x * $oran)
        [Windows.Controls.Canvas]::SetTop($script:imlec, $yaziY + $A.imlec.y * $oran)
    }
}
function Goster($en) { $script:kirp.Rect = [Windows.Rect]::new(0, 0, [Math]::Max(0, $en * $oran), $yazi.Height) }

# Plymouth ile aynı zamanlama: saniyede 50 tık
$tur = if ($kapanis) { 'yok' } else { $A.animasyon }
$HARF = $Y.kes.Count - 1; $tik = 0; $yazilan = 0; $sonTus = 0; $bitti = -1
$SURE = [int]$A.sure; $BEKLE = 75
if ($tur -eq 'yok') { Goster $Y.en; ImlecYeri $Y.yer[$HARF]; $yazilan = $HARF; $bitti = 0 }
else { Goster 0; ImlecYeri 0 }

$saat = [Windows.Threading.DispatcherTimer]::new(); $saat.Interval = [TimeSpan]::FromMilliseconds(20)
$saat.Add_Tick({
    $script:tik++
    $t = $script:tik
    if ($pencere.Opacity -lt 1) { $pencere.Opacity = [Math]::Min(1, $t / 10) }
    if ($A.foto -and -not $kapanis -and $t -le 20) { $foto.Opacity = $t / 20 } elseif ($A.foto) { $foto.Opacity = 1 }
    switch ($tur) {
        'daktilo' {
            while ($script:yazilan -lt $HARF -and $t -ge $Y.an[$script:yazilan + 1]) {
                $script:yazilan++; $script:sonTus = $t
                if ($script:yazilan -eq $HARF) { Goster $Y.en } else { Goster $Y.kes[$script:yazilan] }
                ImlecYeri $Y.yer[$script:yazilan]
            }
            if ($script:yazilan -eq $HARF -and $script:bitti -lt 0) { $script:bitti = $t }
        }
        'kayma' {
            $k = [Math]::Min(1, [Math]::Max(0, ($t - 22) / $SURE)); $k = 1 - [Math]::Pow(1 - $k, 3)
            Goster ($Y.en * $k); ImlecYeri ($Y.yer[$HARF] * $k); $script:sonTus = $t
            if ($k -ge 1 -and $script:bitti -lt 0) { $script:bitti = $t }
        }
        'belirme' {
            Goster $Y.en; ImlecYeri $Y.yer[$HARF]
            $k = [Math]::Min(1, [Math]::Max(0, ($t - 22) / $SURE)); $yazi.Opacity = $k; $script:sonTus = $t
            if ($k -ge 1 -and $script:bitti -lt 0) { $script:bitti = $t }
        }
    }
    if ($imlec) { $imlec.Opacity = if ([Math]::Floor(($t - $script:sonTus) / 27) % 2 -eq 0) { 1 } else { 0 } }
    $kalis = if ($kapanis) { 140 } else { $BEKLE }
    if ($script:bitti -ge 0 -and $t -gt $script:bitti + $kalis) {
        $pencere.Opacity = [Math]::Max(0, 1 - ($t - $script:bitti - $kalis) / 15)
        if ($pencere.Opacity -le 0) { $saat.Stop(); $pencere.Close() }
    }
})
if (-not $kapanis) { $pencere.Add_KeyDown({ $saat.Stop(); $pencere.Close() }); $pencere.Add_MouseDown({ $saat.Stop(); $pencere.Close() }) }
$pencere.Add_ContentRendered({ $pencere.Activate() | Out-Null; $saat.Start() })
[void]$pencere.ShowDialog()

if ($Kapat) { Stop-Computer -Force }
elseif ($YenidenBaslat) { Restart-Computer -Force }
