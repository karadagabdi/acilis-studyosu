# Açılış Stüdyosu - Windows kaldırma
param([switch]$Sessiz)
$ErrorActionPreference = 'SilentlyContinue'
$Hedef = Join-Path $env:LOCALAPPDATA 'AcilisStudyosu'
Remove-Item (Join-Path ([Environment]::GetFolderPath('Startup')) 'Açılış Stüdyosu.lnk') -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath('Desktop')) 'Kapat.lnk') -Force
Remove-Item (Join-Path ([Environment]::GetFolderPath('Programs')) 'Açılış Stüdyosu') -Recurse -Force
# Kaldır kısayolu bu klasörden çalışıyor olabilir: klasörü kısa bir gecikmeyle sil
Start-Process -WindowStyle Hidden cmd.exe "/c timeout /t 2 >nul & rmdir /s /q `"$Hedef`""
if (-not $Sessiz) { Write-Host 'Açılış Stüdyosu kaldırıldı. Windows eski hâlinde.'; Start-Sleep 3 }
