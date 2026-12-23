# Açılış Stüdyosu - Windows kurulumu (yönetici izni gerekmez, sistem dosyalarına dokunmaz)
$ErrorActionPreference = 'Stop'
$Hedef = Join-Path $env:LOCALAPPDATA 'AcilisStudyosu'
$Kaynak = $PSScriptRoot
$Kabuk = New-Object -ComObject WScript.Shell
$PS = Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$Baslangic = [Environment]::GetFolderPath('Startup')
$Masaustu = [Environment]::GetFolderPath('Desktop')
$Menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Açılış Stüdyosu'

function Kisayol($yol, $arg, $ad, $simge) {
    $k = $Kabuk.CreateShortcut($yol)
    $k.TargetPath = $PS; $k.Arguments = $arg; $k.WorkingDirectory = $Hedef; $k.WindowStyle = 7
    $k.Description = $ad; $k.IconLocation = $simge; $k.Save()
}
try {
    Write-Host '==> Dosyalar kopyalanıyor:' $Hedef
    if (Test-Path $Hedef) { Remove-Item $Hedef -Recurse -Force }
    New-Item -ItemType Directory -Path $Hedef | Out-Null
    Copy-Item (Join-Path $Kaynak 'oynat.ps1'), (Join-Path $Kaynak 'kaldir.ps1') $Hedef
    Copy-Item (Join-Path $Kaynak 'tema') $Hedef -Recurse
    # internetten inen dosyaların "engellendi" işaretini kaldır
    Get-ChildItem $Hedef -Recurse -File | Unblock-File -ErrorAction SilentlyContinue
    $calistir = "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$Hedef\oynat.ps1`""

    Write-Host '==> Kısayollar oluşturuluyor'
    New-Item -ItemType Directory -Path $Menu -Force | Out-Null
    Kisayol (Join-Path $Baslangic 'Açılış Stüdyosu.lnk') "$calistir -Mod acilis" 'Oturum açılınca karşılama' "$env:SystemRoot\System32\shell32.dll,15"
    foreach ($yer in $Masaustu, $Menu) {
        Kisayol (Join-Path $yer 'Kapat.lnk') "$calistir -Mod kapanis -Kapat" 'Veda yazısını gösterip bilgisayarı kapatır' "$env:SystemRoot\System32\shell32.dll,27"
    }
    Kisayol (Join-Path $Menu 'Yeniden başlat.lnk') "$calistir -Mod kapanis -YenidenBaslat" 'Veda yazısını gösterip yeniden başlatır' "$env:SystemRoot\System32\shell32.dll,238"
    Kisayol (Join-Path $Menu 'Açılışı önizle.lnk') "$calistir -Mod acilis" 'Karşılama animasyonunu şimdi oynatır' "$env:SystemRoot\System32\shell32.dll,15"
    Kisayol (Join-Path $Menu 'Kaldır.lnk') "-NoProfile -ExecutionPolicy Bypass -File `"$Hedef\kaldir.ps1`"" 'Açılış Stüdyosu''nu kaldırır' "$env:SystemRoot\System32\shell32.dll,131"
} catch {
    Write-Host "HATA: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host 'Yapılanlar geri alınıyor...'
    & (Join-Path $Kaynak 'kaldir.ps1') -Sessiz
    exit 1
}
Write-Host ''
Write-Host 'KURULUM TAMAM.' -ForegroundColor Green
Write-Host '- Oturum açınca karşılama animasyonu oynar.'
Write-Host '- Masaüstündeki "Kapat" kısayolu veda yazısını gösterip bilgisayarı kapatır.'
Write-Host '- Kaldırmak için Başlat menüsü > Açılış Stüdyosu > Kaldır.'
$c = Read-Host 'Şimdi önizlemek ister misin? [e/H]'
if ($c -match '^[eEyY]') { & $PS -NoProfile -ExecutionPolicy Bypass -File "$Hedef\oynat.ps1" -Mod acilis }
