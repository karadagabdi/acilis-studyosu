<p align="center"><img src="docs/logo-kucuk.png" alt="Açılış Stüdyosu" width="260"></p>

# Açılış Stüdyosu

Bilgisayarının açılış ekranını kendin tasarla: fotoğrafını koy, yazıları değiştir, renkleri, yazı tipini ve yazı animasyonunu seç. Sayfa sana kurulum paketi verir, paketi kurunca açılış değişir.

**Sayfa:** https://karadagabdi.github.io/acilis-studyosu/

![Açılış Stüdyosu](docs/studyo.png)

## Neler değişir

| | Linux | Windows |
|---|---|---|
| Açılıştaki sistem menüsü (GRUB) | Başlık, renkler, yazı tipi | Yok (Windows'ta bu menü yok) |
| Sistem yüklenirken | Fotoğraf ve yazı animasyonu (Plymouth) | Oturum açılınca tam ekran karşılama |
| Kapanırken | Veda yazısı | Masaüstündeki "Kapat" kısayoluyla veda yazısı |

Sayfada seçebileceklerin:

- **Fotoğraf:** arka planı yapay zekâyla ya da tek renkli arka planı silme, kesik/daire/yuvarlak köşe biçim, siyah-beyaz, kâğıt kenarı. İstersen yüze kendiliğinden oturan, parlamasız koyu camlı **güneş gözlüğü**: önizlemede sürükleyerek yerini, tekerlekle boyunu değiştirirsin.
- **Yazılar:** açılış, kapanış ve GRUB menüsü başlığı.
- **Animasyon:** daktilo (harf harf), kayma, belirme ya da hazır; hız; imleç biçimi (çizgi, blok, alt çizgi, yok).
- **Renkler:** 6 hazır palet ya da 5 rengin her biri ayrı ayrı.
- **Yazı tipi:** Anybody, Space Grotesk, Fraunces, JetBrains Mono (hepsinde Türkçe harfler tam).

Önizlemede gördüğün görseller pakete aynen girer. **Fotoğrafın hiçbir sunucuya gitmez:** arka plan silme ve yüz bulma tarayıcının içinde, sayfayla gelen modellerle yapılır.

## Kurulum

### Linux

Desteklenen: GRUB kullanan Debian tabanlı dağıtımlar (Debian, Ubuntu, Linux Mint, MX Linux, Pop!_OS, Zorin OS…), systemd ya da sysvinit.

1. Sayfada tasarla, **Linux paketini indir**'e bas.
2. Uçbirimi aç (Ctrl+Alt+T) ve şunları çalıştır:

```bash
cd "$(xdg-user-dir DOWNLOAD 2>/dev/null || echo ~/Downloads)"
tar xzf acilis-studyosu-linux.tar.gz
cd acilis-studyosu-linux
sudo ./kur.sh
```

3. Bilgisayarı yeniden başlat.

Eksik paket varsa (`plymouth`, `plymouth-themes`, `grub-common`) kurulum sorup kendisi kurar.

**Güvenlik önlemleri:**

- Kurulum önce GRUB ayarlarının, `grub.cfg`'nin, Plymouth ayarının ve initrd'nin yedeğini alır (`/var/lib/acilis-studyosu/yedek`).
- Bir adım bile hata verirse yaptığı her şeyi kendiliğinden geri alır.
- **Açılış koruması:** yeni temayla başlayan açılış masaüstüne ulaşamazsa (yarıda kalırsa, donarsa) bir sonraki açılışta GRUB kendiliğinden kurulum anındaki çekirdeği, initrd'yi ve eski temayı seçer. Menüde **"Eski açılış (yedek)"** satırı da hep durur.
- Yalnızca en yeni çekirdeğin initrd'si yenilenir; diğer çekirdeklere dokunulmaz.

Kurulumdan sonra:

```bash
acilis durum            # yeni açılış çalışıyor mu
sudo acilis dene        # yedek moda düştüyse yeni açılışı tekrar dene
sudo acilis geri-al     # her şeyi kurulumdan önceki hâline döndür
```

Temayı değiştirmek için sayfada yeni paket üretip aynı komutları çalıştırman yeter: yalnızca görünüm değişir, kendi yedeğini alır.

### Windows

Windows 10 ve 11. Yönetici izni gerekmez, sistem dosyalarına dokunmaz.

1. Sayfada **Windows**'u seç, **Windows paketini indir**'e bas.
2. Zip'i aç, içindeki **Kur.cmd** dosyasına çift tıkla. (Windows "bilinmeyen yayıncı" uyarısı gösterirse "Ek bilgi → Yine de çalıştır".)

Ya da PowerShell'de:

```powershell
cd "$env:USERPROFILE\Downloads"
Expand-Archive .\acilis-studyosu-windows.zip -DestinationPath . -Force
cd .\acilis-studyosu-windows
powershell -NoProfile -ExecutionPolicy Bypass -File .\kur.ps1
```

Kaldırmak için Başlat menüsü → Açılış Stüdyosu → Kaldır, ya da:

```powershell
powershell -ExecutionPolicy Bypass -File "$env:LOCALAPPDATA\AcilisStudyosu\kaldir.ps1"
```

Windows kendi açılış logosunun değiştirilmesine izin vermez (ancak imzasız önyükleyici yamalarıyla olur, bu da Güvenli Önyükleme'yi bozar). Bu yüzden paket karşılamayı oturum açılınca oynatır. Animasyon bir tuşa ya da tıklamaya basınca hemen kapanır.

## Geliştirme

```bash
cd studyo
npm install
npm run dev        # http://localhost:5173
npm run build      # studyo/dist
```

Sayfa tamamen durağandır (sunucu gerekmez); `main` dalına her gönderimde GitHub Actions betikleri denetler ve sayfayı GitHub Pages'e yayınlar.

### Yapı

```
paket/linux/            kur.sh, acilis komutu, GRUB koruma betikleri, onay servisi (systemd + sysvinit)
paket/windows/          Kur.cmd, kur.ps1, kaldir.ps1, oynat.ps1 (WPF tam ekran oynatıcı)
studyo/src/tasarim.ts   ayarlar, hazır paletler, varsayılanlar
studyo/src/uretim/      yazı görselleri, fotoğraf işleme, gözlük, tema ve paket üretimi, tar.gz/zip
studyo/src/sablon/      Plymouth betik şablonu
studyo/src/bilesen/     önizleme, kontroller, indirme
```

Paket tarayıcıda birleştirilir: `paket/` altındaki betikler + sayfada çizilen PNG'ler + üretilen `acilis-studyosu.script` ve `theme.txt` + `ayarlar.json`. `ayarlar.json`'u sayfadaki **Ayarları yükle** ile geri yükleyip tasarımı sonra değiştirebilirsin (fotoğrafı yeniden seçmen gerekir).

### Kullanılanlar

[React](https://react.dev), [Vite](https://vite.dev), [Tailwind CSS](https://tailwindcss.com), [Radix UI](https://www.radix-ui.com), [Motion](https://motion.dev), [MediaPipe Tasks Vision](https://ai.google.dev/edge/mediapipe) (kişi ayırma ve yüz bulma, Apache 2.0), [Lucide](https://lucide.dev) simgeleri. Yazı tipleri SIL Open Font License ile pakete girer.

## Lisans

MIT. Ayrıntı: [LICENSE](LICENSE).
