// Seçilen ayarlardan kurulum paketini üretir: Linux (GRUB + Plymouth) ve Windows (oturum animasyonu).
import { YAZI_TIPLERI, duzelt, type Ayarlar } from '../tasarim'
import { satirCiz, imlecCiz, yazmaAnlari, animasyonSuresi, type Satir } from './yazi'
import type { FotoSonuc } from './foto'
import { tarGz, zip, type Dosya } from './arsiv'
import betikSablonu from '../sablon/acilis.script?raw'

export const AD = 'acilis-studyosu'
export const ARALIK = 44            // fotoğraf ile yazı arası (1080p)

export interface Gorseller {
  acilis: Satir; kapanis: Satir; menu: Satir
  imlec: ReturnType<typeof imlecCiz>
  an: number[]; sure: number
  foto: FotoSonuc | null
}

const sigdir = (metin: string, a: Ayarlar, px: number, enCok: number, renk: string) => {
  let s = satirCiz(metin, a.yaziTipi, px, renk)
  if (s.en > enCok) s = satirCiz(metin, a.yaziTipi, Math.floor((px * enCok) / s.en), renk)
  return s
}

/** Yazı görsellerini çizer (yazı tipi önceden yüklenmiş olmalı) */
export function gorselleriCiz(a: Ayarlar, foto: FotoSonuc | null): Gorseller {
  const acilisM = duzelt(a.metin.acilis) || ' ', kapanisM = duzelt(a.metin.kapanis) || ' '
  const acilis = sigdir(acilisM, a, a.boyut, 1500, a.renk.yazi)
  const kapanis = sigdir(kapanisM, a, acilis.punto, 1600, a.renk.yazi)
  const menu = sigdir(duzelt(a.metin.menu) || ' ', a, 48, 760, a.renk.yazi)
  return {
    acilis, kapanis, menu,
    imlec: imlecCiz(a.imlec, acilis.punto, acilis.taban, a.renk.imlec),
    an: yazmaAnlari(acilisM, a.hiz), sure: animasyonSuresi(acilisM, a.hiz),
    foto,
  }
}

// ---------------- yardımcılar ----------------
const tuval = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c }
const png = (c: HTMLCanvasElement) => new Promise<Uint8Array>((ok, hata) =>
  c.toBlob((b) => (b ? b.arrayBuffer().then((x) => ok(new Uint8Array(x))) : hata(new Error('PNG üretilemedi'))), 'image/png'))
const metin = (s: string) => new TextEncoder().encode(s)
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const kesir = (hex: string) => rgb(hex).map((v) => (v / 255).toFixed(4))
async function getir(yol: string) {
  const r = await fetch(import.meta.env.BASE_URL + yol)
  if (!r.ok) throw new Error(`${yol} indirilemedi (${r.status})`)
  return new Uint8Array(await r.arrayBuffer())
}
function kutu(w: number, h: number, r: number, renk: string, s = 1) {
  const c = tuval(w * s, h * s), g = c.getContext('2d')!
  g.fillStyle = renk; g.beginPath(); g.roundRect(0, 0, w * s, h * s, r * s); g.fill(); return c
}

const ANIM_NO = { yok: 0, daktilo: 1, kayma: 2, belirme: 3 } as const

export function plymouthBetigi(a: Ayarlar, g: Gorseller): string {
  const z = kesir(a.renk.zemin), m = kesir(a.renk.menu), s = g.acilis
  const satirlar = [
    `ZEMIN_R = ${z[0]}; ZEMIN_G = ${z[1]}; ZEMIN_B = ${z[2]};`,
    `SOLUK_R = ${m[0]}; SOLUK_G = ${m[1]}; SOLUK_B = ${m[2]};`,
    `ANIM = ${ANIM_NO[a.animasyon]};          // 0 yok, 1 daktilo, 2 kayma, 3 belirme`,
    `SURE = ${g.sure};`,
    `FOTO = ${g.foto ? 1 : 0};`,
    `ARALIK = ${ARALIK};`,
    `IMLEC = ${g.imlec ? 1 : 0};`,
    `IMLEC_Y = ${g.imlec ? g.imlec.y : 0};`,
    `ACILIS_EN = ${s.en}; KAPANIS_EN = ${g.kapanis.en};`,
    `HARF = ${s.kes.length - 1};`,
    `KAPANIS_IMLEC = ${g.kapanis.yer[g.kapanis.yer.length - 1]};`,
    '// kes: i harf yazılmışken görünen en | yer: imlecin yeri | an: harfin yazıldığı an (1/50 sn)',
    ...s.kes.map((k, i) => `kes[${i}] = ${k}; yer[${i}] = ${s.yer[i]}; an[${i}] = ${g.an[i]};`),
  ]
  if (!betikSablonu.includes('//@VERI@')) throw new Error('betik şablonu bozuk')
  return betikSablonu.replace('//@VERI@', satirlar.join('\n'))
}

export function grubTemasi(a: Ayarlar, g: Gorseller): string {
  const r = a.renk, isimEn = g.menu.en
  return `# Açılış Stüdyosu - GRUB teması
# acilis-font-boyu: 22
title-text: ""
desktop-image: "zemin.png"
desktop-color: "${r.zemin}"
terminal-font: "Unifont Regular 16"
terminal-left: "10%"
terminal-top: "10%"
terminal-width: "80%"
terminal-height: "80%"
terminal-border: "0"

+ image {
    left = 50%-${Math.round(isimEn / 2)}
    top  = 30%
    file = "isim.png"
}

+ boot_menu {
    left   = 50%-400
    top    = 46%
    width  = 800
    height = 34%
    item_font           = "Acilis Regular 22"
    selected_item_font  = "Acilis Regular 22"
    item_color          = "${r.menu}"
    selected_item_color = "${r.yazi}"
    selected_item_pixmap_style = "secili_*.png"
    item_height  = 36
    item_padding = 12
    item_spacing = 20
    icon_width   = 0
    icon_height  = 0
    item_icon_space = 0
    scrollbar = false
}

+ progress_bar {
    id     = "__timeout__"
    left   = 50%-380
    top    = 86%
    width  = 760
    height = 28
    show_text = false
    bar_style       = "sure_*.png"
    highlight_style = "dolu_*.png"
}
`
}

function oynaticiVerisi(a: Ayarlar, g: Gorseller) {
  const satir = (s: Satir, dosya: string, an: number[]) => ({ dosya2x: dosya, en: s.en, boy: s.boy, kes: s.kes, yer: s.yer, an })
  return {
    zemin: a.renk.zemin,
    foto: g.foto ? { en: g.foto.en, boy: g.foto.boy } : null,
    aralik: ARALIK,
    animasyon: a.animasyon,
    sure: g.sure,
    imlec: g.imlec ? { var: true, en: g.imlec.en, boy: g.imlec.boy, renk: a.renk.imlec, y: g.imlec.y } : { var: false, en: 0, boy: 0, renk: a.renk.imlec, y: 0 },
    acilis: satir(g.acilis, 'hosgeldin@2x.png', g.an),
    kapanis: satir(g.kapanis, 'ayrilis@2x.png', g.kapanis.kes.map(() => 0)),
  }
}

const BENIOKU_LINUX = `AÇILIŞ STÜDYOSU - LINUX KURULUMU

Kurmak (bu klasörün içinde, uçbirimde):
    sudo ./kur.sh

Sonra bilgisayarı yeniden başlat. Kurulum önce her şeyin yedeğini alır.
Yeni açılış bir kez bile yarıda kalırsa bir sonraki açılışta GRUB kendiliğinden
eski açılışa döner; menüde "Eski açılış (yedek)" satırı da hep durur.

Durumu görmek:        acilis durum
Tamamen eski hâline:  sudo acilis geri-al
Temayı değiştirmek:   sayfada yeni paket üret, o paketin içinde yine sudo ./kur.sh

Destek: Debian tabanlı dağıtımlar (Debian, Ubuntu, Mint, MX, Pop!_OS, Zorin...), GRUB ile.
`
const BENIOKU_WINDOWS = `AÇILIŞ STÜDYOSU - WINDOWS KURULUMU

Kurmak: Kur.cmd dosyasına çift tıkla (yönetici izni gerekmez).
Windows "bilinmeyen yayıncı" uyarısı gösterirse "Yine de çalıştır" de.

Ne değişir:
- Oturum açınca karşılama animasyonu tam ekran oynar (tuşa basınca kapanır).
- Masaüstüne "Kapat" kısayolu gelir: veda yazısını gösterip bilgisayarı kapatır.
- Başlat menüsünde "Açılış Stüdyosu" klasörü: önizleme, yeniden başlatma, kaldırma.

Windows'un kendi açılış logosu ve sistem dosyaları değişmez.
Kaldırmak: Başlat menüsü > Açılış Stüdyosu > Kaldır.
`

export async function paketDosyalari(a: Ayarlar, g: Gorseller, hedef: 'linux' | 'windows'): Promise<Dosya[]> {
  const liste: { yol: string; calisir: boolean }[] = JSON.parse(new TextDecoder().decode(await getir('paket/liste.json')))
  const dosyalar: Dosya[] = []
  for (const d of liste.filter((x) => x.yol.startsWith(hedef + '/')))
    dosyalar.push({ yol: d.yol.slice(hedef.length + 1), veri: await getir('paket/' + d.yol), calisir: d.calisir })
  const ayar = metin(JSON.stringify({ ...a, uretildi: new Date().toISOString() }, null, 2) + '\n')
  dosyalar.push({ yol: 'ayarlar.json', veri: ayar })

  if (hedef === 'windows') {
    dosyalar.push(
      { yol: 'BENIOKU.txt', veri: metin(BENIOKU_WINDOWS.replace(/\n/g, '\r\n')) },
      { yol: 'tema/oynatici.json', veri: metin(JSON.stringify(oynaticiVerisi(a, g))) },
      { yol: 'tema/hosgeldin@2x.png', veri: await png(g.acilis.x2) },
      { yol: 'tema/ayrilis@2x.png', veri: await png(g.kapanis.x2) },
    )
    if (g.foto) dosyalar.push({ yol: 'tema/foto@2x.png', veri: await png(g.foto.x2) })
    return dosyalar
  }

  const P = 'tema/plymouth/', G = 'tema/grub/', r = a.renk
  dosyalar.push({ yol: 'BENIOKU.txt', veri: metin(BENIOKU_LINUX) })
  dosyalar.push(
    { yol: P + AD + '.plymouth', veri: metin(`[Plymouth Theme]\nName=Açılış Stüdyosu\nDescription=${duzelt(a.metin.acilis)}\nModuleName=script\n\n[script]\nImageDir=/usr/share/plymouth/themes/${AD}\nScriptFile=/usr/share/plymouth/themes/${AD}/${AD}.script\n`) },
    { yol: P + AD + '.script', veri: metin(plymouthBetigi(a, g)) },
    { yol: P + 'hosgeldin.png', veri: await png(g.acilis.x1) },
    { yol: P + 'hosgeldin@2x.png', veri: await png(g.acilis.x2) },
    { yol: P + 'ayrilis.png', veri: await png(g.kapanis.x1) },
    { yol: P + 'ayrilis@2x.png', veri: await png(g.kapanis.x2) },
    { yol: P + 'parola.png', veri: await png(kutu(420, 52, 8, r.vurgu)) },
    { yol: P + 'nokta.png', veri: await png(kutu(12, 12, 6, r.yazi)) },
  )
  if (g.imlec) dosyalar.push({ yol: P + 'imlec.png', veri: await png(g.imlec.x1) }, { yol: P + 'imlec@2x.png', veri: await png(g.imlec.x2) })
  if (g.foto) dosyalar.push({ yol: P + 'foto.png', veri: await png(g.foto.x1) }, { yol: P + 'foto@2x.png', veri: await png(g.foto.x2) })

  // GRUB: zemin, isim, seçili satır kutusu (9 parça), süre çubuğu
  const zemin = tuval(32, 18), zg = zemin.getContext('2d')!; zg.fillStyle = r.zemin; zg.fillRect(0, 0, 32, 18)
  dosyalar.push({ yol: G + 'theme.txt', veri: metin(grubTemasi(a, g)) }, { yol: G + 'zemin.png', veri: await png(zemin) }, { yol: G + 'isim.png', veri: await png(g.menu.x1) })
  const R = 8, s = 4, b = kutu(3 * R, 3 * R, R, r.vurgu, s), b1 = tuval(3 * R, 3 * R)
  const g1 = b1.getContext('2d')!; g1.imageSmoothingQuality = 'high'; g1.drawImage(b, 0, 0, 3 * R, 3 * R)
  const parca = { nw: [0, 0], n: [1, 0], ne: [2, 0], w: [0, 1], c: [1, 1], e: [2, 1], sw: [0, 2], s: [1, 2], se: [2, 2] } as const
  for (const [ad, [i, j]] of Object.entries(parca)) {
    const c = tuval(R, R); c.getContext('2d')!.drawImage(b1, i * R, j * R, R, R, 0, 0, R, R)
    dosyalar.push({ yol: `${G}secili_${ad}.png`, veri: await png(c) })
  }
  for (const [ad, renk] of [['sure', r.vurgu], ['dolu', r.yazi]] as const) {
    // GRUB çubuğu en az 28px yükseklikte çizer: yalnızca ortadaki 4px boyalı
    const c = tuval(4, 28), cg = c.getContext('2d')!; cg.fillStyle = renk; cg.fillRect(0, 12, 4, 4)
    dosyalar.push({ yol: `${G}${ad}_c.png`, veri: await png(c) })
  }
  const yt = YAZI_TIPLERI[a.yaziTipi]
  dosyalar.push({ yol: G + 'menu.ttf', veri: await getir(`fontlar/${yt.dosya}.ttf`) }, { yol: G + 'OFL.txt', veri: await getir(`fontlar/${yt.lisans}`) })
  return dosyalar
}

export async function paketUret(a: Ayarlar, g: Gorseller, hedef: 'linux' | 'windows'): Promise<{ blob: Blob; ad: string }> {
  const d = await paketDosyalari(a, g, hedef)
  const kok = `${AD}-${hedef}`
  if (hedef === 'linux') return { blob: await tarGz(d, kok), ad: `${kok}.tar.gz` }
  return { blob: zip(d, kok), ad: `${kok}.zip` }
}
