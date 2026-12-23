#!/bin/bash
# Açılış Stüdyosu - Linux kurulumu.  Kullanım:  sudo ./kur.sh [--evet]
# İlk kurulumda yedek alır, açılış korumasını açar. Kurulu ise yalnızca temayı değiştirir.
# Herhangi bir adım hata verirse yaptığı her şeyi kendiliğinden geri alır.
set -Eeuo pipefail
export PATH=/usr/local/sbin:/usr/sbin:/usr/bin:/sbin:/bin LC_ALL=C.UTF-8
B="$(cd "$(dirname "$0")" && pwd)"; T="$B/tema"; S="$B/sistem"
AD=acilis-studyosu
PT=/usr/share/plymouth/themes/$AD; GT=/boot/grub/themes/$AD
V=/var/lib/$AD; Y=$V/yedek; BY=/boot/acilis-yedek; ENVF=/boot/grub/grubenv
EVET=0; [ "${1:-}" = "--evet" ] && EVET=1
# geri alma açıkken "false" ERR tuzağını tetikler: yapılanlar geri alınır
dur() { echo "DURDU: $*" >&2; if [ "${GERIAL:-0}" = 1 ]; then false; fi; exit 1; }
bilgi() { echo "==> $*"; }

[ "$(id -u)" = 0 ] || dur "yönetici olarak çalıştır: sudo ./kur.sh"
[ -f "$T/plymouth/$AD.script" ] && [ -f "$T/grub/theme.txt" ] || dur "paket eksik (tema klasörü bulunamadı)"
[ -f /etc/debian_version ] || dur "şimdilik yalnızca Debian tabanlı dağıtımlar destekleniyor (Debian, Ubuntu, Mint, MX, Pop!_OS, Zorin...)"
[ -d /sys/firmware/efi ] || [ -d /boot/grub ] || dur "GRUB bulunamadı"
command -v update-grub >/dev/null || dur "update-grub bulunamadı: bu sistem GRUB kullanmıyor olabilir"
[ -f /boot/grub/grub.cfg ] || dur "/boot/grub/grub.cfg yok"
for f in /etc/grub.d/??_*koruma*; do
  [ -e "$f" ] && [ "$f" != /etc/grub.d/07_acilis_koruma ] && dur "başka bir açılış teması aracı kurulu ($f). Önce onu kaldır."
done
if fuser /var/lib/dpkg/lock-frontend >/dev/null 2>&1 || fuser /var/lib/dpkg/lock >/dev/null 2>&1; then
  dur "sistem güncellemesi sürüyor, bitince tekrar dene"
fi

# Gerekli paketler
eksik=()
command -v plymouth-set-default-theme >/dev/null || eksik+=(plymouth)
[ -e /usr/lib/x86_64-linux-gnu/plymouth/script.so ] || ls /usr/lib/*/plymouth/script.so >/dev/null 2>&1 || eksik+=(plymouth-themes)
command -v grub-mkfont >/dev/null || eksik+=(grub-common)
if [ ${#eksik[@]} -gt 0 ]; then
  echo "Şu paketler gerekli: ${eksik[*]}"
  if [ $EVET = 0 ]; then read -r -p "Kurulsun mu? [e/H] " c; [[ "$c" =~ ^[eEyY] ]] || dur "paketler kurulmadı"; fi
  apt-get install -y "${eksik[@]}"
fi
INITRD_ARACI=""
if command -v update-initramfs >/dev/null; then INITRD_ARACI=initramfs-tools
elif command -v dracut >/dev/null; then INITRD_ARACI=dracut
else dur "update-initramfs ya da dracut bulunamadı"; fi

YENI="$(ls /boot/vmlinuz-* 2>/dev/null | sed 's#.*/vmlinuz-##' | sort -V | tail -1)"
CALISAN="$(uname -r)"; IMG="/boot/initrd.img-$YENI"
[ -n "$YENI" ] && [ -f "$IMG" ] || dur "çekirdek ya da initrd bulunamadı ($YENI)"
[ "$(df --output=avail -m / | tail -1)" -gt 1000 ] || dur "kök diskte yer az (1 GB gerekli)"

initrd_yenile() {
  if [ $INITRD_ARACI = initramfs-tools ]; then update-initramfs -u -k "$1"
  else dracut -f "/boot/initrd.img-$1" "$1"; fi
}
initrd_icerik() {
  if command -v lsinitramfs >/dev/null; then lsinitramfs "$1"; else lsinitrd "$1"; fi
}
initrd_dogrula() {
  initrd_icerik "$IMG" > "$V/icerik"
  for f in "themes/$AD/$AD.script" "themes/$AD/hosgeldin.png" "plymouth/script.so"; do
    grep -q "$f" "$V/icerik" || dur "initrd içinde $f yok"
  done
}
menu_fontu() {
  local p; p=$(sed -n 's/^# acilis-font-boyu: *//p' "$GT/theme.txt"); p=${p:-22}
  if ! grub-mkfont -s "$p" -n Acilis -r 0x20-0x7e,0xa0-0x17f,0x2010-0x2026 -o "$GT/acilis.pf2" "$GT/menu.ttf"; then
    echo "uyarı: menü yazı tipi üretilemedi, GRUB'un kendi yazı tipi kullanılacak"
    sed -i 's/"Acilis Regular [0-9]*"/"Unifont Regular 16"/' "$GT/theme.txt"
  else
    # GRUB yazı tipini dosyanın içindeki adla tanır: adı oradan oku
    local ad; ad=$(grep -a -o -m1 "Acilis [A-Za-z ]* $p" <(head -c 300 "$GT/acilis.pf2") | head -1 || true)
    [ -n "$ad" ] && sed -i "s/\"Acilis Regular [0-9]*\"/\"$ad\"/" "$GT/theme.txt"
  fi
  rm -f "$GT/menu.ttf"
}
tema_kopyala() {
  rm -rf "$PT" "$GT"; mkdir -p "$PT" "$GT"
  cp -R --no-preserve=ownership,mode "$T/plymouth/." "$PT/"
  cp -R --no-preserve=ownership,mode "$T/grub/." "$GT/"
  menu_fontu
}

mkdir -p "$V"
if [ -f "$V/kurulu" ]; then
  # ---------------- GÜNCELLEME: yalnızca tema değişir ----------------
  bilgi "1/4 Şu anki tema yedekleniyor"
  O="$V/onceki-tema"; rm -rf "$O"; mkdir -p "$O"
  cp -a "$PT" "$O/plymouth"; cp -a "$GT" "$O/grub"; cp -p "$IMG" "$O/initrd.img"
  geri() {
    trap - ERR; echo "HATA: önceki tema geri konuyor" >&2
    rm -rf "$PT" "$GT"; cp -a "$O/plymouth" "$PT"; cp -a "$O/grub" "$GT"; cp -p "$O/initrd.img" "$IMG"
    echo "Önceki açılış aynen duruyor." >&2; exit 1
  }
  trap geri ERR; GERIAL=1
  bilgi "2/4 Yeni tema kopyalanıyor"; tema_kopyala
  bilgi "3/4 $YENI initrd'si yenileniyor"; initrd_yenile "$YENI"; initrd_dogrula
  bilgi "4/4 Açılış koruması yeniden kuruluyor"
  grep -q 07_acilis_koruma /boot/grub/grub.cfg && grub-editenv "$ENVF" set acilis_durum=yeni
  cp "$B/ayarlar.json" "$V/" 2>/dev/null || true
  echo; echo "GÜNCELLEME TAMAM. Görmek için bilgisayarı yeniden başlat."; exit 0
fi

# ---------------- İLK KURULUM ----------------
bilgi "1/7 Yedek alınıyor: $Y"
mkdir -p "$Y"
cp -p /etc/default/grub /boot/grub/grub.cfg "$Y/"
cp -p "$IMG" "$Y/initrd.img-$YENI"
if [ -f /etc/plymouth/plymouthd.conf ]; then cp -p /etc/plymouth/plymouthd.conf "$Y/"; else : > "$Y/plymouthd.conf.yoktu"; fi
plymouth-set-default-theme > "$Y/plymouth-tema" 2>/dev/null || echo text > "$Y/plymouth-tema"
echo "$INITRD_ARACI" > "$V/initrd-araci"

install -m755 "$S/acilis" /usr/local/sbin/acilis
trap 'echo "HATA (satır $LINENO): değişiklikler geri alınıyor" >&2; trap - ERR; /usr/local/sbin/acilis geri-al --sessiz; exit 1' ERR; GERIAL=1
: > "$V/kurulu"

bilgi "2/7 Açılış koruması hazırlanıyor"
KORUMA=1; neden=""
fs=$(grub-probe --target=fs /boot/grub 2>/dev/null || echo ?)
ab=$(grub-probe --target=abstraction /boot/grub 2>/dev/null || true)
case "$fs" in ext2|vfat|xfs) ;; *) KORUMA=0; neden="/boot dosya sistemi ($fs) GRUB'un yazmasına uygun değil";; esac
[ -n "$ab" ] && { KORUMA=0; neden="/boot şifreli ya da LVM/RAID üzerinde ($ab)"; }
gerek=$(( ( $(stat -c %s "/boot/vmlinuz-$CALISAN") + $(stat -c %s "/boot/initrd.img-$CALISAN") ) / 1048576 + 50 ))
[ "$(df --output=avail -m /boot | tail -1)" -gt "$gerek" ] || { KORUMA=0; neden="/boot bölümünde yer az"; }
[ -f "/boot/vmlinuz-$CALISAN" ] && [ -f "/boot/initrd.img-$CALISAN" ] || { KORUMA=0; neden="çalışan çekirdeğin dosyaları /boot'ta yok"; }
if [ $KORUMA = 1 ]; then
  mkdir -p "$BY"
  cp -p "/boot/vmlinuz-$CALISAN" "$BY/vmlinuz"; cp -p "/boot/initrd.img-$CALISAN" "$BY/initrd.img"
  ESKI_TEMA="$(. /etc/default/grub >/dev/null 2>&1; echo "${GRUB_THEME:-}")"
  { printf 'SURUM=%q\n' "$CALISAN"
    printf 'KOMUT=%q\n' "$(sed 's/^BOOT_IMAGE=[^ ]* //; s/ *acilis\.yedek=1//' /proc/cmdline)"
    printf 'ESKI_TEMA=%q\n' "$ESKI_TEMA"; } > "$BY/bilgi"
else
  echo "uyarı: açılış koruması kapalı: $neden. Tema yine kurulacak; sorun olursa GRUB menüsünden eski çekirdeği seçebilirsin."
fi

bilgi "3/7 Temalar kopyalanıyor"
tema_kopyala

bilgi "4/7 Ayarlar yazılıyor"
plymouth-set-default-theme "$AD"
[ "$(plymouth-set-default-theme)" = "$AD" ] || dur "Plymouth teması seçilemedi"
G=/etc/default/grub
if grep -q '^GRUB_THEME=' $G; then sed -i "s#^GRUB_THEME=.*#GRUB_THEME=\"$GT/theme.txt\"#" $G; else echo "GRUB_THEME=\"$GT/theme.txt\"" >> $G; fi
# menü ekranın kendi çözünürlüğünde açılsın (bulunamazsa GRUB kendisi seçer)
EKRAN=""
for c in /sys/class/drm/card*-*; do
  if [ "$(cat "$c/status" 2>/dev/null)" = connected ]; then EKRAN=$(head -1 "$c/modes" 2>/dev/null || true); break; fi
done
if [[ "$EKRAN" =~ ^[0-9]{3,5}x[0-9]{3,5}$ ]]; then GM="$EKRAN,auto"; else GM=auto; fi
if grep -q '^GRUB_GFXMODE=' $G; then sed -i "s#^GRUB_GFXMODE=.*#GRUB_GFXMODE=$GM#" $G; else echo "GRUB_GFXMODE=$GM" >> $G; fi
if ! grep -q '^GRUB_CMDLINE_LINUX_DEFAULT=.*splash' $G; then
  if grep -q '^GRUB_CMDLINE_LINUX_DEFAULT=' $G; then sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT="\(.*\)"/GRUB_CMDLINE_LINUX_DEFAULT="\1 splash"/' $G
  else echo 'GRUB_CMDLINE_LINUX_DEFAULT="quiet splash"' >> $G; fi
fi
grep -q "$GT/theme.txt" $G || dur "GRUB_THEME yazılamadı"
grep -q '^GRUB_CMDLINE_LINUX_DEFAULT=.*splash' $G || dur "splash eklenemedi"
if [ $KORUMA = 1 ]; then
  install -m755 "$S/07_acilis_koruma" "$S/42_acilis_yedek" /etc/grub.d/
  if [ -d /run/systemd/system ]; then
    install -m644 "$S/acilis-onay.service" /etc/systemd/system/
    systemctl daemon-reload; systemctl enable acilis-onay.service
  else
    install -m755 "$S/acilis-onay.init" /etc/init.d/acilis-onay
    update-rc.d acilis-onay defaults
  fi
fi

bilgi "5/7 Yalnızca $YENI çekirdeğinin initrd'si yenileniyor"
initrd_yenile "$YENI"
initrd_dogrula

bilgi "6/7 GRUB menüsü oluşturuluyor"
update-grub
grub-script-check /boot/grub/grub.cfg
grep -q "themes/$AD/theme.txt" /boot/grub/grub.cfg || dur "grub.cfg temayı göstermiyor"
[ $KORUMA = 0 ] || grep -q -- '--id acilis-yedek' /boot/grub/grub.cfg || dur "yedek menü satırı oluşmadı"

bilgi "7/7 Bitiriliyor"
[ $KORUMA = 0 ] || grub-editenv "$ENVF" set acilis_durum=yeni
cp "$B/ayarlar.json" "$V/" 2>/dev/null || true
trap - ERR
echo
echo "KURULUM TAMAM. Görmek için bilgisayarı yeniden başlat."
grep -qE '^GRUB_TIMEOUT_STYLE=hidden|^GRUB_TIMEOUT=0' $G && echo "not: GRUB menün gizli ayarlanmış; menü ekranını görmek için açılışta Shift'e (BIOS) ya da Esc'ye (UEFI) bas."
grep -qE '^GRUB_TERMINAL(_OUTPUT)?=.*console' $G && echo "not: GRUB yazı modunda (GRUB_TERMINAL=console); menü teması görünmez, açılış animasyonu çalışır."
echo "Durum: acilis durum   |   Geri almak için: sudo acilis geri-al"
